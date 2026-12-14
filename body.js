
/* ============================================================
   AARYAVART — CHANDANI PROFESSIONAL BODY ENGINE
   Compatible with:
   makeBody(A, THREE)
   body.update(time, deltaTime, { speaking, pulse })

   Features:
   - Natural upper-body posture
   - Professional teaching gestures
   - Smooth arm / elbow / wrist motion
   - Finger articulation
   - Breathing and subtle body sway
   - Speech-aware gesture timing
   - Safe handling of missing bones

   Voice, audio, facial morphs and lip-sync are untouched.
   ============================================================ */

export function makeBody(A, THREE) {
  const {
    Vector3,
    Quaternion
  } = THREE;

  const V = Vector3;
  const Q = Quaternion;

  const X = new V(1, 0, 0);
  const Y = new V(0, 1, 0);
  const Z = new V(0, 0, 1);

  const qTemp = new Q();
  const qInv = new Q();
  const vTemp = new V();
  const vA = new V();
  const vB = new V();

  const find = name => {
    let result = null;
    A.traverse(o => {
      if (o.name === name) result = o;
    });
    return result;
  };

  A.updateMatrixWorld(true);

  const worldPos = bone => {
    return bone.getWorldPosition(new V());
  };

  const worldQuat = bone => {
    return bone.getWorldQuaternion(new Q());
  };

  // Convert a world-space direction into bone-local space.
  function localAxis(bone, worldDirection) {
    const q = worldQuat(bone).invert();
    return worldDirection.clone()
      .normalize()
      .applyQuaternion(q)
      .normalize();
  }

  // Save the original pose and precompute movement axes.
  function makeBone(bone) {
    if (!bone) return null;

    return {
      bone,
      rest: bone.quaternion.clone(),
      ax: localAxis(bone, X),
      ay: localAxis(bone, Y),
      az: localAxis(bone, Z)
    };
  }

  const sides = ['Left', 'Right'].map((side, index) => {
    const sign = index === 0 ? 1 : -1;

    const shoulder = makeBone(find(side + 'Shoulder'));
    const upper = makeBone(find(side + 'Arm'));
    const fore = makeBone(find(side + 'ForeArm'));
    const hand = makeBone(find(side + 'Hand'));

    if (!upper || !fore || !hand) return null;

    const handBone = hand.bone;

    const indexBase = find(side + 'HandIndex1');
    const pinkyBase = find(side + 'HandPinky1');

    // Estimate palm normal from the actual hand geometry.
    let palmNormal = new V(0, 0, 1);

    if (indexBase && pinkyBase) {
      const p0 = worldPos(handBone);
      const pi = worldPos(indexBase);
      const pp = worldPos(pinkyBase);

      palmNormal.copy(pi.sub(p0).cross(pp.sub(p0)));

      if (palmNormal.lengthSq() > 0.00001) {
        palmNormal.normalize();
      } else {
        palmNormal.set(0, 0, 1);
      }
    }

    const fingerNames = [
      'Index',
      'Middle',
      'Ring',
      'Pinky',
      'Thumb'
    ];

    const fingers = fingerNames.map((finger, fi) => {
      const segments = [];

      for (let j = 1; j <= 3; j++) {
        const bone = find(`${side}Hand${finger}${j}`);
        if (!bone) {
          segments.push(null);
          continue;
        }

        const next = find(`${side}Hand${finger}${j + 1}`);
        const previous = j > 1
          ? find(`${side}Hand${finger}${j - 1}`)
          : handBone;

        const p = worldPos(bone);

        let direction;

        if (next) {
          direction = worldPos(next).sub(p);
        } else {
          direction = p.sub(worldPos(previous));
        }

        if (direction.lengthSq() < 0.00001) {
          direction = new V(1, 0, 0);
        }

        direction.normalize();

        // Finger bending axis from the actual finger direction.
        const bendWorld = direction.clone()
          .cross(palmNormal)
          .normalize();

        if (bendWorld.lengthSq() < 0.00001) {
          bendWorld.set(1, 0, 0);
        }

        segments.push({
          bone,
          rest: bone.quaternion.clone(),
          axis: localAxis(bone, bendWorld),
          finger: fi,
          joint: j - 1
        });
      }

      return segments;
    });

    return {
      sign,
      shoulder,
      upper,
      fore,
      hand,
      fingers
    };
  });

  // Do not control Spine2: app.js already animates it.
  const spine = ['Spine', 'Spine1']
    .map(name => makeBone(find(name)))
    .filter(Boolean);

  // Optional pelvis movement.
  const hips = makeBone(find('Hips'));

  // Slightly different finger resting curves.
  const FINGER_REST = [
    [0.12, 0.17, 0.12], // index
    [0.14, 0.19, 0.14], // middle
    [0.17, 0.21, 0.15], // ring
    [0.19, 0.22, 0.16], // pinky
    [0.10, 0.15, 0.12]  // thumb
  ];

  const gesture = {
    start: 0,
    next: 3.2,
    type: 0,
    previous: 0,
    strength: 0
  };

  let speechTime = 0;
  let speechBlend = 0;
  let breath = 0;
  let sway = 0;
  let pulseSmooth = 0;

  const smooth = (current, target, speed, dt) => {
    return current + (target - current) *
      (1 - Math.exp(-speed * dt));
  };

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  // Apply rotations relative to the original model pose.
  function applyPose(item, rotations) {
    if (!item) return;

    const bone = item.bone || item;
    const rest = item.rest;

    bone.quaternion.copy(rest);

    for (const [axis, angle] of rotations) {
      if (!axis || !Number.isFinite(angle)) continue;

      qTemp.setFromAxisAngle(axis, angle);
      bone.quaternion.multiply(qTemp);
    }
  }

  // Gesture pattern changes naturally instead of repeating
  // the same arm movement on every spoken word.
  function chooseGesture(t) {
    gesture.previous = gesture.type;

    const choices = [0, 1, 2, 3];
    let next = choices[Math.floor(Math.random() * choices.length)];

    if (next === gesture.previous) {
      next = (next + 1) % choices.length;
    }

    gesture.type = next;
    gesture.start = t;
    gesture.strength = 0.65 + Math.random() * 0.35;
    gesture.next = t + 3.2 + Math.random() * 2.8;
  }

  function gestureEnvelope(t) {
    const age = t - gesture.start;

    if (age < 0 || age > 2.5) return 0;

    const attack = clamp(age / 0.35, 0, 1);
    const release = clamp((2.5 - age) / 0.65, 0, 1);

    return attack * release * gesture.strength;
  }

  // Different professional teaching gesture styles.
  function gesturePose(type, amount, side) {
    const s = side;
    const a = amount;

    switch (type) {
      case 0:
        // Open palm: explaining an idea.
        return {
          shoulder: 0.035 * a,
          upperX: -0.13 * a,
          upperY: s * 0.055 * a,
          upperZ: s * 0.10 * a,
          elbow: 0.22 * a,
          wrist: -0.035 * a,
          fingers: 0.80
        };

      case 1:
        // Gentle emphasis.
        return {
          shoulder: 0.025 * a,
          upperX: -0.19 * a,
          upperY: s * 0.025 * a,
          upperZ: s * 0.06 * a,
          elbow: 0.34 * a,
          wrist: 0.035 * a,
          fingers: 0.90
        };

      case 2:
        // Welcoming / inviting gesture.
        return {
          shoulder: 0.04 * a,
          upperX: -0.16 * a,
          upperY: s * 0.08 * a,
          upperZ: s * 0.13 * a,
          elbow: 0.26 * a,
          wrist: -0.06 * a,
          fingers: 0.55
        };

      default:
        // Reflective, calm explanation.
        return {
          shoulder: 0.018 * a,
          upperX: -0.09 * a,
          upperY: s * 0.035 * a,
          upperZ: s * 0.045 * a,
          elbow: 0.18 * a,
          wrist: 0.015 * a,
          fingers: 0.95
        };
    }
  }

  function updateSide(S, index, t, dt, speech, amount, pulse) {
    if (!S) return;

    const side = S.sign;
    const rightSide = side === -1;

    // Alternate gestures gently; avoid both arms moving equally.
    const participation = rightSide ? 1 : 0.72;
    const gestureAmount = amount * participation;

    const pose = gesturePose(
      gesture.type,
      gestureAmount,
      side
    );

    // Small natural idle movement.
    const phase = t * 0.85 + index * 1.7;
    const idle = Math.sin(phase);

    const emphasis = speech
      ? clamp(pulse * 0.45, 0, 0.32)
      : 0;

    const shoulderMove =
      pose.shoulder + 0.009 * idle;

    const upperForward =
      pose.upperX + emphasis * 0.22;

    const upperSide =
      pose.upperY + 0.009 * Math.sin(t * 0.65 + index);

    const upperTwist =
      pose.upperZ + 0.008 * idle;

    applyPose(S.shoulder, [
      [S.shoulder?.ax, shoulderMove]
    ]);

    applyPose(S.upper, [
      [S.upper.ax, upperForward],
      [S.upper.ay, upperSide],
      [S.upper.az, upperTwist]
    ]);

    // Elbow bend stays soft, never sharply robotic.
    const elbow =
      0.035 +
      pose.elbow +
      emphasis * 0.12;

    applyPose(S.fore, [
      [S.fore.ax, elbow],
      [S.fore.ay, side * 0.018 * Math.sin(t * 0.7 + index)]
    ]);

    applyPose(S.hand, [
      [S.hand.ax, pose.wrist],
      [S.hand.ay, side * 0.025 * Math.sin(t * 0.9 + index)]
    ]);

    // Fingers: each joint has its own small movement.
    S.fingers.forEach((segments, fi) => {
      segments.forEach((segment, ji) => {
        if (!segment) return;

        const base = FINGER_REST[fi][ji];

        const openAmount = pose.fingers;
        const wave = Math.sin(
          t * 1.1 + fi * 0.8 + ji * 0.45 + index
        );

        const curl =
          base * openAmount +
          0.018 * wave +
          emphasis * 0.025;

        applyPose(segment, [
          [segment.axis, curl]
        ]);
      });
    });
  }

  // Public interface used by app.js.
  return {
    force: null,

    update(t, dt, state = {}) {
      if (this.force) state = this.force;

      dt = clamp(Number(dt) || 0, 0, 0.05);

      const speaking = !!state.speaking;
      const pulse = clamp(Number(state.pulse) || 0, 0, 1);

      speechBlend = smooth(
        speechBlend,
        speaking ? 1 : 0,
        speaking ? 2.8 : 3.8,
        dt
      );

      pulseSmooth = smooth(
        pulseSmooth,
        speaking ? pulse : 0,
        9,
        dt
      );

      if (speaking) {
        speechTime += dt;

        if (t >= gesture.next) {
          chooseGesture(t);
        }
      } else {
        speechTime = Math.max(0, speechTime - dt * 1.5);
      }

      const envelope = gestureEnvelope(t);
      const gesturePower = envelope * speechBlend;

      // Breathing: very subtle, continuous and smooth.
      breath = smooth(
        breath,
        Math.sin(t * 1.35) * 0.5 + 0.5,
        2.2,
        dt
      );

      // Natural upper-body sway.
      const slowSway =
        Math.sin(t * 0.42) * 0.012 +
        Math.sin(t * 0.73 + 1.2) * 0.006;

      sway = smooth(sway, slowSway, 2.0, dt);

      // Arms and hands.
      sides.forEach((S, i) => {
        updateSide(
          S,
          i,
          t,
          dt,
          speaking,
          gesturePower,
          pulseSmooth
        );
      });

      // Gentle spine posture.
      const spineShare = 1 / Math.max(1, spine.length);

      spine.forEach((item, i) => {
        const weight = i === 0 ? 0.65 : 0.35;

        applyPose(item, [
          [
            item.ax,
            (0.006 + breath * 0.009 + sway) *
            weight
          ],
          [
            item.ay,
            Math.sin(t * 0.34 + i) * 0.008 * weight
          ],
          [
            item.az,
            Math.sin(t * 0.29 + i * 0.7) * 0.006 * weight
          ]
        ]);
      });

      // Very small weight-shift effect.
      if (hips) {
        applyPose(hips, [
          [hips.ay, sway * 0.35],
          [hips.az, Math.sin(t * 0.31) * 0.004]
        ]);
      }
    }
  };
}
