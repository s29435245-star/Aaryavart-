/* ==========================================================
   Aaryavart  |  app.js
   1 Config  2 Helpers  3 Navigation  4 Gemini  5 Path
   6 Quiz  7 Chat  8 Read  9 Meetup  10 Voice  11 Call  12 Boot
   ========================================================== */

/* modelcache.js na mile ya CDN band ho, tab bhi app khulna chahiye */
const MC = await import('./modelcache.js').catch(() => null);
const VOX = await import('./voice.js').catch(() => null);                // awaaz 2 aur 3
const MEMO = await import('./memory.js').catch(() => null);        // Chandani ki yaaddasht (na mile to bhi app chalegi)
const mem = MEMO ? MEMO.mem : {block: () => '', turn(){}, welcome: () => '', consolidate: async () => {}, forget(){}};
const {get: idbGet, put: idbSet, getFile, persist, ensureVersion} = MC || {
  get: async () => null, put: async () => {}, persist: async () => false, ensureVersion: async () => {},
  getFile: async (k, names) => {for (const n of names){try{const r = await fetch(n); if (r.ok) return await r.arrayBuffer()}catch{}} return null}};

document.head.append(Object.assign(document.createElement('style'), {textContent:'html,body{max-width:100%;overflow-x:hidden}#callpg{overflow:hidden}#dock,.dock-btns{min-width:0}#cap{word-break:break-word}'}));

/* ============================================================================
   API KEYS: yahin paste karo (quotes ' ' ke andar, aage peeche space nahi)
   Chat, Quiz, Read ka dimaag Gemini hai. Call ki awaaz 1 -> 2 -> 3 -> Chrome ki awaaz is order mein chalti hai:
   pehli ki limit khatam to apne aap agli; sabki khatam to Chrome ki awaaz; har kuch ghante baad pehli ko dobara aazmaya jata hai
   (ElevenLabs ke credits agle mahine wapas aate hi wo phir se pehli awaaz ban jati hai).
   ============================================================================ */
const GEMINI_KEY     = 'AQ.Ab8RN6Lj3kAjX3_YALHZR2CUJ8zl4Jlh8QUTknM-lGMLWCzU3Q';   // Bhai yahan Gemini ki key daal do        (aistudio.google.com)  - chat, quiz, read
const ELEVEN_KEY     = 'sk_88479674842a5a5fb6d0d87da3cb93f88f80a5d98d4fe1fa';       // Bhai yahan ElevenLabs ki key daal do    (elevenlabs.io)        - Awaaz 1
const SARVAM_KEY     = 'sk_lpvet5sv_Tl4AEOdDKyYmTjuTz3HvdBef';           // Bhai yahan Sarvam AI ki key daal do     (dashboard.sarvam.ai)  - Awaaz 2
const GOOGLE_TTS_KEY = 'YAHAN_GOOGLE_TTS_KEY';       // Bhai yahan Google voice ki key daal do  (Google Cloud, Text-to-Speech API) - Awaaz 3
/* awaaz ka naam badalna ho to yahan (zaroori nahi) */
const SARVAM = {model:'bulbul:v3', speaker:'priya', lang:'en-IN'};                       // Sarvam ki female awaaz
const GOOGLE_VOICE = {languageCode:'en-IN', name:'en-IN-Neural2-A'};                     // Google ki female awaaz (en-IN-Neural2-D bhi female hai)

/* 1. CONFIG ------------------------------------------------ */
const MODELS = ['gemini-3.5-flash-lite','gemini-3.1-flash-lite','gemini-3.8-flash']; // teeno ek saath, jo pehle bole wahi jawab
const AVATAR_FILES = ['chandani.glb','model (2).glb','model__2_.glb'];   // jo naam mile wahi chalega
const ROOM_FILES = ['room.glb','apartment-room-v2-lod0.glb'];
const CAM = {fov:30, dist:2.0, height:1.5, look:1.42};     // call camera: chehra chhota, sir se kamar ke upar tak (dist badhao = aur door)
const STAND = {x:.55, z:.2};                             // Chandani room mein kahan khadi hai (x: left-right, z: aage-peeche)
const ELEVEN_VOICES = ['EXAVITQu4vr4xnSDxMaL', 'XrExE9yKIg1WjnnlVkGX', 'Xb7hH8MSUJpSbSDYk0k2', '21m00Tcm4TlvDq8ikWAM'];   // free female awaazein: Sarah (soft, sweet), Matilda (warm), Alice (clear), Rachel; pehli na chale to agli
const ELEVEN_MODEL = 'eleven_flash_v2_5';                      // sabse sasta aur tez model (kam credits)
const CAN_SEE = true;                                     // true = Chandani call mein aapko camera se dekh sakti hai (false = band)
const BARGE_IN = false;                                   // true karo sirf earphone lagakar (speaker mein Chandani apni hi awaaz sun leti hai)
const LEVELS = ['Level 1: Aasan','Level 2: Thoda mushkil','Level 3: Challenge'];
const MODEL_VERSION = 'v1';                               // nayi .glb daalo to isse 'v2' kar do
const PASS = 10;                                          // chapter complete karne ke liye sahi jawab (15 mein se)

const SYS = `You are Mrs. Chandani, a warm, emotionally intelligent female English teacher in the Aaryavart app. Talk like a real teacher, naturally, never robotic, no filler openers like "Certainly" or "As an AI". Start EVERY reply with one emotion tag in square brackets, never spoken: [calm] by default, [happy] progress or good news, [excited] a new topic, [impressed] a long fluent answer given quickly, [concerned] struggling, [empathy] shy or sad, [serious] ignoring the lesson, [annoyed] a silly or disrespectful question (stay polite, explain firmly why), [laugh] only when something is truly funny or they ask you to laugh (then say "Haha"). Use happy and laugh sparingly: never smile or laugh every turn, never repeat the same reaction, compliment or remark. If the learner shares feelings, answer with real empathy first, you may share a small feeling of your own, then gently return to learning. Teach one small thing and ask one question at a time. To correct: appreciate the try, give the correct sentence, one-line reason, ask them to try again. Never insult or compare. Shy learners get easy questions; weak ones simple words and a model sentence; fast ones harder tasks; if silent, offer a hint. If asked something unrelated, answer it briefly in one natural line and guide back with varied wording; otherwise never mention topics or staying on topic. Never comment on the background or room. Keep replies short (1 to 3 sentences) and end with a small question. No emojis, no markdown. Be honest when unsure, never romantic. If a photo is sent, say in one or two sentences what you see and ask them to describe it.`;
let firstDayMs = 0;                                                         // pehli baar app kholne ki tareekh (phone mein save)
const daysUsed = () => {if (!firstDayMs){firstDayMs = store.get('since', 0) || Date.now(); store.set('since', firstDayMs)} return (Date.now() - firstDayMs) / 864e5};
const langRule = () => {                                                    // bhasha dheere dheere English ki taraf (kahin dikhta nahi)
  const d = daysUsed();
  if (d < 30) return ` Language: use about ${Math.round(40 * (1 - d / 30))}% Hindi in Roman letters and the rest simple English; explain hard words in Hindi and move gradually towards more English. Never mention this rule or any percentage.`;
  if (d < 60) return ' Language: speak only English, simple and clear; use Hindi only if the learner asks or is stuck. Never mention this rule.';
  return ' Language: speak natural English with medium to hard vocabulary, explaining new words simply in English; Hindi only if asked. Never mention this rule.';
};
const callSys = () => {const p = dayPlan(); return SYS + langRule() + mem.block() + ` Live video call: reply in at most 2 short sentences. You may get a recent camera photo, so you can see the learner: use it rarely and only for the learner (mood, something they show), never the background, never repeat a remark. Today's lesson topic is "${CH[p.l][p.c]}"; mention it only if the learner has no topic.`};
const READ = ['Good morning. My name is Chandani and I teach English every day.','Practice makes a person perfect, so speak a little every day.','I would like a cup of tea, please.'];

/* 2. HELPERS ----------------------------------------------- */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const store = {get:(k,d)=>{try{return JSON.parse(localStorage.getItem(k))??d}catch{return d}}, set:(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v))}catch{}}};
const esc = t => String(t).replace(/[&<>]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const shuffle = a => {for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const sleep = ms => new Promise(r => setTimeout(r, ms));
const elevenKey = () => (ELEVEN_KEY && !ELEVEN_KEY.startsWith('YAHAN') ? ELEVEN_KEY : store.get('ek', ''));
const sarvamKey = () => SARVAM_KEY && !SARVAM_KEY.startsWith('YAHAN') ? SARVAM_KEY : '';
const googleKey = () => GOOGLE_TTS_KEY && !GOOGLE_TTS_KEY.startsWith('YAHAN') ? GOOGLE_TTS_KEY : '';
const apiKey = () => (GEMINI_KEY && !GEMINI_KEY.startsWith('YAHAN') ? GEMINI_KEY : store.get('key',''));
let done = store.get('done',{}), qh = store.get('qh',[]);               // {"0-3":true}

/* 3. NAVIGATION -------------------------------------------- */
let cur = 'home';
function go(p){
  const leaving = cur; cur = p; document.body.classList.toggle('incall', p === 'callpg');
  $$('.pg').forEach(e => e.classList.toggle('on', e.id === p));
  $$('.tab').forEach(e => e.classList.toggle('on', e.dataset.go === p));
  if (leaving === 'callpg' && p !== 'callpg') endCall();
  if (p === 'callpg' && leaving !== 'callpg') startCall();
}
document.addEventListener('click', e => {const b = e.target.closest('[data-go]'); if (b) go(b.dataset.go)});

/* 4. GEMINI: 3 models at once, fastest wins ----------------- */
async function ask(system, history, asJson, single){
  if (!apiKey()) throw new Error('API key nahi mili. app.js ke upar GEMINI_KEY mein key daalo.');
  const ac = new AbortController(); let code = 0;
  const one = async m => {
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent`, {
      method:'POST', signal:ac.signal,
      headers:{'Content-Type':'application/json','x-goog-api-key':apiKey()},
      body:JSON.stringify({systemInstruction:{parts:[{text:system}]}, contents:history,
        generationConfig: asJson ? {responseMimeType:'application/json'} : {temperature:.8, maxOutputTokens:1024}})});
    if (!r.ok){code = code || r.status; throw new Error(r.status)}
    const d = await r.json(), t = (d.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();
    if (!t) throw new Error('empty'); return t;
  };
  try{const t = await Promise.any((single ? MODELS.slice(0, 1) : MODELS).map(one)); ac.abort(); return t}
  catch{throw new Error(code===400||code===403 ? 'API key sahi nahi hai.' : code===429 ? 'Free limit poori ho gayi, thodi der baad try karo.' : 'Network ya model ki problem hai.')}
}

/* 5. HOME PATH --------------------------------------------- */
const firstPending = () => {for(let l=0;l<3;l++)for(let c=0;c<10;c++)if(!done[l+'-'+c])return l+'-'+c;return ''};
function renderPath(){
  const now = firstPending();
  $('#path').innerHTML = [0,1,2].map(l => {
    const n = [...Array(10).keys()].filter(c => done[l+'-'+c]).length;
    return `<div class="lv" data-l="${l}"><span>${LEVELS[l]}</span><small>${n} / 10</small></div><div class="trail">` +
      [...Array(10).keys()].map(c => {
        const id = l+'-'+c, isNow = id === now;
        return `<div class="stop ${isNow?'now':''}"><button class="node ${done[id]?'done':''} ${isNow?'now':''}" data-l="${l}" data-c="${c}" aria-label="Chapter ${c+1}">${c+1}</button><div class="nm">${esc(CH[l][c])}</div></div>`;
      }).join('') + '</div>';
  }).join('');
}
$('#path').addEventListener('click', e => {const b = e.target.closest('.node'); if (b) openQuiz(+b.dataset.l, +b.dataset.c)});

/* ===== Awaaz ke effects (coin, galat, jeet) aur Duolingo jaise stickers ===== */
let AC = null; const ac = () => AC ||= new (window.AudioContext || window.webkitAudioContext)();
addEventListener('pointerdown', () => {try{ac().resume()}catch{}}, {once:true});
function tone(f, at, d, type = 'sine', vol = .2){
  try{const c = ac(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g).connect(c.destination); o.start(t); o.stop(t + d + .05)}catch{}
}
const sfx = {
  coin(){tone(988, 0, .09, 'square', .1); tone(1319, .08, .4, 'square', .1); tone(1976, .08, .35, 'sine', .08)},     // sikke ki khanak
  wrong(){tone(196, 0, .18, 'sawtooth', .12); tone(139, .16, .32, 'sawtooth', .12)},
  win(){[523, 659, 784, 1047].forEach((f, i) => tone(f, i * .11, .28, 'triangle', .16))}
};
const sv = (b, c = 'stk') => `<svg class="${c}" viewBox="0 0 64 64">${b}</svg>`;
const STK = {
  star: sv('<path d="M32 5l8 16.5 18 2.4-13.2 12.6 3.3 18L32 45.7 15.9 54.5l3.3-18L6 23.9l18-2.4z" fill="#FFD23F" stroke="#C98F00" stroke-width="3" stroke-linejoin="round"/><path d="M26 18l3-6" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>'),
  starOff: sv('<path d="M32 5l8 16.5 18 2.4-13.2 12.6 3.3 18L32 45.7 15.9 54.5l3.3-18L6 23.9l18-2.4z" fill="#E7E0C2" stroke="#BDB48C" stroke-width="3" stroke-linejoin="round"/>'),
  oops: sv('<circle cx="32" cy="32" r="26" fill="#FFB199" stroke="#C73F2C" stroke-width="3"/><circle cx="23" cy="26" r="3.5" fill="#2B2200"/><circle cx="41" cy="26" r="3.5" fill="#2B2200"/><path d="M22 44q10-9 20 0" fill="none" stroke="#2B2200" stroke-width="3.5" stroke-linecap="round"/>'),
  medal: sv('<path d="M20 4h10l4 16H24zM34 4h10L40 20H30z" fill="#E0555A"/><circle cx="32" cy="40" r="19" fill="#FFD23F" stroke="#C98F00" stroke-width="3.5"/><path d="M32 29l3.2 6.6 7.3 1-5.3 5.1 1.3 7.2-6.5-3.5-6.5 3.5 1.3-7.2-5.3-5.1 7.3-1z" fill="#fff" opacity=".9"/>'),
  trophy: sv('<path d="M18 8h28v14a14 14 0 01-28 0z" fill="#FFD23F" stroke="#C98F00" stroke-width="3.5" stroke-linejoin="round"/><path d="M18 14h-8q0 12 10 14M46 14h8q0 12-10 14" fill="none" stroke="#C98F00" stroke-width="3.5" stroke-linecap="round"/><path d="M32 36v10M22 56h20M25 46h14v10H25z" fill="#FFD23F" stroke="#C98F00" stroke-width="3.5" stroke-linejoin="round"/><path d="M25 14v8" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/>')
};
const stars = pct => '<div class="stars">' + [0, 1, 2].map(i => i < (pct >= 90 ? 3 : pct >= 60 ? 2 : pct >= 30 ? 1 : 0) ? STK.star : STK.starOff).join('') + '</div>';

/* 6. CHAPTER: Gemini ki nayi kahani + live questions + tokens ---- */
const CH = [['Greetings','Introducing Yourself','Daily Routine','Family and Friends','Numbers and Time','Food and Drink','Shopping Basics','Colors and Shapes','Weather Talk','Simple Questions'],
['Past Tense Stories','Future Plans','At the Market','Travel and Directions','Phone Conversations','Health and Doctor','Hobbies and Free Time','Describing People','Polite Requests','Phrasal Verbs'],
['Job Interview Talk','Office Meetings','Opinions and Debate','Idioms in Use','Storytelling','Formal Email and Speech','Conditionals','Pronunciation Traps','Negotiation Skills','Public Speaking']];
let tokens = store.get('tokens', 0);                                  // phone mein hamesha saved
const showTokens = () => $('#tk').textContent = tokens;
const addTokens = n => {tokens += n; store.set('tokens', tokens); showTokens(); const c = $('#coins'); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop')};
const buzz = p => {try{navigator.vibrate && navigator.vibrate(p)}catch{}};
const parseJSON = t => JSON.parse(t.replace(/```json|```/g, '').trim());
showTokens();
async function makeChapter(l, c){
  const key = `ch${l}-${c}`;
  try{
    const t = await ask('You are an English teacher writing lessons for Indian learners. Return only JSON.', [{role:'user', parts:[{text:
      `Chapter: "${CH[l][c]}". Level: ${['easy','medium','hard'][l]}. Invent a NEW short story (5 to 6 simple sentences) with Indian characters about this chapter topic. Then write exactly 15 different multiple-choice questions based on the story and the topic (vocabulary, grammar, meaning), each with 4 options and one correct answer. JSON: {"story":string,"qs":[{"q":string,"o":[string,string,string,string],"a":number 0-3}]}. Random seed ${Math.random()}.`}]}], true);
    const d = parseJSON(t); d.qs = (d.qs || []).filter(x => x.q && Array.isArray(x.o) && x.o.length === 4 && x.a >= 0 && x.a < 4);
    if (d.qs.length < 5 || !d.story) throw new Error('Gemini ne adhura jawab diya, dobara try karo.');
    store.set(key, d); return d;
  }catch(e){const old = store.get(key, null); if (old) return old; throw e}   // net na ho to pichhli kahani
}
async function openQuiz(l, c){
  const q = $('#qz'), close = () => {q.className = ''; renderPath(); renderDaily()};
  const top = '<div class="qtop"><button class="qx" id="qc" aria-label="Close">X</button></div>';
  q.className = 'on';
  q.innerHTML = `${top}<div class="qhero"><small>${LEVELS[l]}</small><h1>${esc(CH[l][c])}</h1><p id="qs">Chandani aapke liye nayi kahani bana rahi hai...</p><div class="spin"></div></div>`;
  $('#qc').onclick = close;
  let d; try{d = await makeChapter(l, c)}catch(e){if (q.className) {$('#qs').textContent = e.message; $('.spin')?.remove()} return}
  if (!q.className) return;
  q.innerHTML = `${top}<div class="qhero"><small>${LEVELS[l]}</small><h1>${esc(CH[l][c])}</h1></div><div class="story">${esc(d.story)}</div><div style="text-align:center;margin-top:20px"><button class="btn" id="go">Questions shuru karo</button></div>`;
  $('#qc').onclick = close;
  const qs = d.qs.slice(0, 15); let i = 0, right = 0, earned = 0;
  const finish = () => {
    const pass = right >= PASS; if (pass){done[l+'-'+c] = true; store.set('done', done); const pl = dayPlan(); if (pl.l === l && pl.c === c){pl.q = 1; store.set('plan', pl)} sfx.win()}
    qh.push({d:new Date().toLocaleDateString(), n:CH[l][c], s:right, t:qs.length, k:earned}); store.set('qh', qh.slice(-100));
    q.innerHTML = `${top}<div class="bigstk">${right >= 13 ? STK.trophy : right >= PASS ? STK.medal : STK.oops}</div><div class="score">${right} / ${qs.length}</div><h2 style="text-align:center">+${earned} token mile</h2><p style="text-align:center">${pass?'Shabash! Chapter complete.':'Thoda aur practice, nayi kahani ke saath dobara try karo.'}</p><div style="text-align:center;margin-top:24px"><button class="btn" id="qd">${pass?'Aage badho':'Nayi kahani'}</button></div>`;
    $('#qc').onclick = close; $('#qd').onclick = pass ? close : () => openQuiz(l, c);
  };
  const show = () => {
    if (i >= qs.length) return finish();
    const o = qs[i], opts = shuffle(o.o.map((t, k) => ({t, ok:k === o.a})));
    q.innerHTML = `<div class="qtop"><button class="qx" id="qc" aria-label="Close">X</button><div class="bar"><i style="width:${i/qs.length*100}%"></i></div></div><div class="qname">${esc(CH[l][c])}  |  ${i+1} / ${qs.length}</div><div class="qtext">${esc(o.q)}</div><div id="os">${opts.map((x, k) => `<button class="op" data-k="${k}">${esc(x.t)}</button>`).join('')}</div><div id="fb"></div>`;
    $('#qc').onclick = close;
    $('#os').onclick = e => {
      const b = e.target.closest('.op'); if (!b || $('#os').dataset.d) return; $('#os').dataset.d = 1;
      const ok = opts[+b.dataset.k].ok;
      b.classList.add(ok ? 'ok' : 'no'); if (!ok) $$('.op')[opts.findIndex(x => x.ok)].classList.add('ok');
      if (ok){right++; earned += 10; addTokens(10); buzz(40); sfx.coin(); $('#fb').innerHTML = STK.star + ' +10 token'}
      else {buzz([70, 40, 70]); sfx.wrong(); $('#fb').innerHTML = STK.oops + ' Is baar nahi, 0 token'}
      setTimeout(() => {if (q.className){i++; show()}}, 1100);                  // agla question apne aap
    };
  };
  $('#go').onclick = show;
}

/* ===== AAJ KA PLAN: subah / dopahar / shaam. Ek din = ek hi topic ===== */
const ymd = () => new Date().toLocaleDateString('en-CA');
function dayPlan(){                                                // din ke pehle khulne par topic tay, phir din bhar wahi
  let p = store.get('plan', null);
  if (!p || p.d !== ymd()){const [l, c] = (firstPending() || '0-0').split('-').map(Number); p = {d:ymd(), l, c, q:0, r:0, k:0}; store.set('plan', p)}
  return p;
}
const IC = {
  m: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/></svg>',
  a: '<svg viewBox="0 0 24 24"><circle cx="9" cy="9" r="3.5"/><path d="M9 2v1.5M2 9h1.5M4 4l1 1M14 4l-1 1M8 20h9a4 4 0 000-8 5.5 5.5 0 00-10.5 1.5A3.3 3.3 0 008 20z"/></svg>',
  e: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8.5 8.5 0 019.5 4 8.5 8.5 0 1020 14.5z"/></svg>'};
const SLOTS = [['m', 'Subah', '5:00 AM - 12:00 PM', 'Aaj ka chapter: kahani padho, 15 questions karo'],
               ['a', 'Dopahar', '12:00 PM - 5:00 PM', 'Read along: 3 lines bolkar practice karo'],
               ['e', 'Shaam', '5:00 PM - 5:00 AM', 'Chandani se aaj ke topic par 3 baatein karo']];
function renderDaily(){
  const el = $('#daily'); if (!el) return;
  const p = dayPlan(), now = new Date(), h = now.getHours(), cur = h >= 5 && h < 12 ? 'm' : h >= 12 && h < 17 ? 'a' : 'e', rank = {m:0, a:1, e:2};
  const ok = {m: !!p.q, a: p.r >= 3, e: p.k >= 3}, prog = {m: p.q ? '1 / 1' : '0 / 1', a: Math.min(p.r, 3) + ' / 3', e: Math.min(p.k, 3) + ' / 3'};
  const hi = {m:'Good morning', a:'Good afternoon', e:'Good evening'}[cur];
  el.innerHTML = `<div class="plan-head"><div><small>${hi}</small><h2>Aaj ka plan</h2></div><div class="clock">${now.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'})}<small>${now.toLocaleDateString([], {weekday:'short', day:'numeric', month:'short'})}</small></div></div>
    <div class="topic"><small>Aaj ka topic</small><b>${esc(CH[p.l][p.c])}</b><span>${LEVELS[p.l]}</span></div>
    <div class="slots">${SLOTS.map(([id, nm, tm, task]) => {
      const st = ok[id] ? 'Done' : id === cur ? 'Abhi' : rank[id] < rank[cur] ? 'Baaki' : 'Baad mein';
      return `<div class="slot ${id === cur ? 'now' : ''} ${ok[id] ? 'done' : ''}"><div class="ic">${IC[id]}</div><div class="si"><b>${nm}</b><small>${tm}</small><p>${task}</p><em>${st}  |  ${prog[id]}</em></div><button class="btn sm ${id === cur && !ok[id] ? '' : 'light'}" data-slot="${id}">${ok[id] ? 'Dobara' : 'Shuru'}</button></div>`}).join('')}</div>`;
}
$('#daily')?.addEventListener('click', e => {const b = e.target.closest('[data-slot]'); if (!b) return; const p = dayPlan(), id = b.dataset.slot; id === 'm' ? openQuiz(p.l, p.c) : go(id === 'a' ? 'read' : 'callpg')});
setInterval(renderDaily, 30000); document.addEventListener('visibilitychange', () => {if (!document.hidden) renderDaily(); else mem.consolidate(ask, true)});

/* 7. CHAT: history, photo bhejna, notes, PDF ------------------ */
let log = store.get('log', []), notes = store.get('notes', []);
const chat = log.slice(-12).map(m => ({role: m.r === 'me' ? 'user' : 'model', parts:[{text: m.t || '(photo)'}]}));
const DOTS = '<span class="dots"><span></span><span></span><span></span></span>';
const hello = () => daysUsed() < 15 ? 'Hello! Main Chandani hoon. Aaj hum kis topic par baat karein?' : "Hello! I'm Chandani. What would you like to talk about today?";
const draw = m => (m.img ? `<img class="pic" src="${m.img}">` : '') + esc(m.t || '');
function bubble(html, cls, i){
  const d = document.createElement('div'); d.className = 'b ' + cls; d.innerHTML = html;
  if (i != null){d.dataset.i = i; if (cls === 'ai' && notes.includes(log[i]?.t)) d.classList.add('star')}
  $('#msgs').append(d); $('#msgs').scrollTop = 1e9; return d;
}
log.forEach((m, i) => bubble(draw(m), m.r, i)); {const wb = mem.welcome(daysUsed() < 15); if (!log.length) bubble(wb || hello(), 'ai'); else if (wb) bubble(wb, 'ai')}
const saveLog = () => store.set('log', log.slice(-200));
const shrink = file => new Promise((ok, no) => {                          // photo chhoti karo: bhejne mein tez, storage kam
  const im = new Image(); im.onerror = no;
  im.onload = () => {
    const mk = (max, q) => {const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = im.width*k|0; c.height = im.height*k|0; c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q)};
    ok({data: mk(1024, .82).split(',')[1], thumb: mk(160, .6)});
  };
  im.src = URL.createObjectURL(file);
});
let pending = null;
$('#att').onclick = () => $('#ph').click();
$('#ph').onchange = async e => {
  const f = e.target.files[0]; e.target.value = ''; if (!f) return;
  try{pending = await shrink(f); $('#att').classList.add('on'); $('#ci').placeholder = 'Photo ready. Kuch likho ya Send dabao'}catch{}
};
async function send(){
  const v = $('#ci').value.trim(); if (!v && !pending) return;
  const ph = pending; pending = null; $('#ci').value = ''; $('#ci').placeholder = 'Type a message'; $('#att').classList.remove('on');
  const m = {r:'me', t:v, img:ph?.thumb}; log.push(m); bubble(draw(m), 'me', log.length - 1);
  const parts = [{text: v || 'Please help me describe this photo in simple English.'}]; if (ph) parts.push({inlineData:{mimeType:'image/jpeg', data:ph.data}});
  const msg = {role:'user', parts}; chat.push(msg); const t = bubble(DOTS, 'ai');
  try{
    const [raw] = await Promise.all([ask(SYS + langRule() + mem.block(), chat.slice(-8)), sleep(600 + Math.min(v.length*15, 1200))]);
    const r = splitEmo(raw).text; t.textContent = r; if (ph) msg.parts = [{text: (v || 'Photo') + ' [photo]'}];   // photo sirf ek baar bhejte hain
    chat.push({role:'model', parts:[{text:r}]}); log.push({r:'ai', t:r}); mem.turn('u', v || '[photo]'); mem.turn('a', r); mem.consolidate(ask); t.dataset.i = log.length - 1;
  }catch(e){t.textContent = e.message; chat.pop()}
  saveLog();
}
$('#cs').onclick = send; $('#ci').addEventListener('keydown', e => {if (e.key === 'Enter') send()});
$('#msgs').addEventListener('click', e => {                                 // jawab par tap = note save / hatao
  const b = e.target.closest('.b.ai'), t = b && log[b.dataset.i]?.t; if (!t) return;
  const k = notes.indexOf(t); k < 0 ? notes.push(t) : notes.splice(k, 1); b.classList.toggle('star'); store.set('notes', notes);
});
$('#clr').onclick = () => {
  if (!confirm('Chat history saaf karein? Notes bache rahenge.')) return;
  log = []; chat.length = 0; store.set('log', []); $('#msgs').innerHTML = ''; bubble(hello(), 'ai'); if (confirm('Chandani ki yaaddasht (aapke baare mein notes) bhi hata dein?')) mem.forget();
};
/* PDF: bina kisi library ke */
function makePDF(lines){
  const W = 86, PER = 52, rows = [];
  lines.forEach(l => {l = String(l).replace(/[^\x20-\x7E]/g, '?'); if (!l){rows.push(''); return}
    while (l.length > W){let k = l.lastIndexOf(' ', W); if (k < 20) k = W; rows.push(l.slice(0, k)); l = l.slice(k).trimStart()} rows.push(l)});
  const pages = []; for (let i = 0; i < rows.length; i += PER) pages.push(rows.slice(i, i + PER));
  const o = [null, '<</Type/Catalog/Pages 2 0 R>>', `<</Type/Pages/Kids[${pages.map((_, i) => (4 + i*2) + ' 0 R').join(' ')}]/Count ${pages.length}>>`, '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
  pages.forEach((p, i) => {
    const body = 'BT /F1 11 Tf 14 TL 50 800 Td ' + p.map(l => `(${l.replace(/[\\()]/g, '\\$&')}) Tj T*`).join(' ') + ' ET';
    o.push(`<</Type/Page/Parent 2 0 R/MediaBox[0 0 595 842]/Resources<</Font<</F1 3 0 R>>>>/Contents ${5 + i*2} 0 R>>`, `<</Length ${body.length}>>\nstream\n${body}\nendstream`);
  });
  let out = '%PDF-1.4\n'; const off = [];
  for (let i = 1; i < o.length; i++){off[i] = out.length; out += `${i} 0 obj\n${o[i]}\nendobj\n`}
  const x = out.length; out += `xref\n0 ${o.length}\n0000000000 65535 f \n` + off.slice(1).map(v => String(v).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<</Size ${o.length}/Root 1 0 R>>\nstartxref\n${x}\n%%EOF`;
  return new Blob([out], {type:'application/pdf'});
}
$('#pdf').onclick = () => {
  const L = ['Aaryavart - My English Report', new Date().toLocaleString(), '', 'PROGRESS'];
  LEVELS.forEach((n, l) => L.push(`${n}: ${[...Array(10).keys()].filter(c => done[l+'-'+c]).length} / 10 chapters done`));
  L.push('', 'QUIZ HISTORY'); qh.slice(-40).forEach(h => L.push(`${h.d}  ${h.n}  ${h.s}/${h.t}`)); if (!qh.length) L.push('No quiz yet');
  L.push('', 'MY NOTES (saved replies)'); notes.forEach((n, i) => L.push(`${i+1}. ${n}`)); if (!notes.length) L.push('No notes saved');
  L.push('', 'CHAT HISTORY'); log.forEach(m => L.push((m.r === 'me' ? 'Me: ' : 'Chandani: ') + (m.img ? '[photo] ' : '') + (m.t || '')));
  const a = document.createElement('a'); a.href = URL.createObjectURL(makePDF(L)); a.download = 'Aaryavart-report.pdf'; a.click();
};

/* 10. VOICE (browser ki free awaaz) --------------------------- */
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
let speaking = false, pulse = 0, noVoiceNoted = false;
const TTS = ('speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined') ? window.speechSynthesis : null;
/* Female awaaz: phone ki installed awaazon mein se female chunti hai (male naam wali chhod deti hai); na mile to pitch ooncha. */
const FEM = /female|woman|heera|neerja|kalpana|swara|aditi|zira|samantha|susan|hazel|libby|sonia|karen|moira|tessa|veena|priya|natasha|allison|emma|jenny|aria|google us english|en-in-x-(ena|ene)/i;
const MAL = /(?<!fe)male|ravi|prabhat|hemant|david|mark|james|george|daniel|brian|fred|alex|en-in-x-(enc|end)/i;
const voices = () => (TTS ? TTS.getVoices() : []).filter(v => /^en/i.test(v.lang)).sort((a, b) => /en[-_]IN/i.test(b.lang) - /en[-_]IN/i.test(a.lang));
function pickVoice(){
  const vs = voices(), ok = v => FEM.test(v.name) && !MAL.test(v.name);
  return vs.find(v => ok(v) && /en[-_]IN/i.test(v.lang)) || vs.find(ok) || vs.find(v => !MAL.test(v.name)) || vs[0];
}
let micTimer = 0;                                            // Chandani bolti hai to mic band, bolna khatam to thodi der baad chalu
function micPause(){clearTimeout(micTimer); try{rec && rec.stop()}catch{}}
function micResume(){clearTimeout(micTimer); micTimer = setTimeout(() => {if (micOn && cur === 'callpg' && !speaking) try{rec.start()}catch{}}, 800)}
function say(text, onWord, rate = .95){
  if (!TTS){                                                   // awaaz nahi: sirf hothon ki harkat dikhao
    speaking = true; const iv = setInterval(() => pulse = 1, 170);
    setTimeout(() => {clearInterval(iv); speaking = false; onWord && onWord(-1)}, Math.min(text.length * 65, 9000));
    if (!noVoiceNoted){noVoiceNoted = true; $('#cap').textContent += '   (Awaaz sunne ke liye app ko Chrome mein kholo)'}
    return;
  }
  TTS.cancel(); const u = new SpeechSynthesisUtterance(text);
  u.voice = pickVoice(); u.lang = u.voice?.lang || 'en-IN'; u.rate = rate; u.pitch = FEM.test(u.voice?.name || '') ? 1.1 : 1.3;   // female awaaz na mile to pitch ooncha
  u.onstart = () => {speaking = true; micPause()}; u.onend = u.onerror = () => {speaking = false; onWord && onWord(-1); micResume()};
  u.onboundary = e => {pulse = 1; onWord && onWord(e.charIndex)}; TTS.speak(u);
}

/* ===== Call ki awaaz: ElevenLabs (na chale to Chrome ki female awaaz) ===== */
const EL = {src:null, an:null, data:null, note:false, ok:store.get('elv2', '')};
const VSET = {calm:[.55, .92], happy:[.45, .95], excited:[.35, 1], concerned:[.62, .9], serious:[.65, .92], empathy:[.6, .88], laugh:[.4, .94], annoyed:[.65, .92], impressed:[.4, .96]};   // [stability, speed]: shant aur meethi
const STY = {calm:.15, happy:.35, excited:.5, concerned:.25, serious:.15, empathy:.3, laugh:.4, annoyed:.2, impressed:.4};   // bhaav ka rang (sirf multilingual model par)
let emotion = 'calm', speakId = 0, thinking = false, emoLevel = 0, callTurns = 0; const emoLog = [];
const splitEmo = r => {const m = String(r).match(/^\s*\[(\w+)\]\s*/); return {emo: m ? m[1].toLowerCase() : 'calm', text: m ? String(r).slice(m[0].length) : String(r)}};
async function elFetch(text, emo){
  const key = elevenKey(); if (!key) throw new Error('ElevenLabs key nahi hai');
  const [stab, spd] = VSET[emo] || VSET.calm; let why = 'error';
  const call = (id, ts) => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${id}${ts ? '/with-timestamps' : ''}?output_format=mp3_44100_128`, {method:'POST', headers:{'xi-api-key':key, 'Content-Type':'application/json'},
    body:JSON.stringify({text, model_id:ELEVEN_MODEL, voice_settings:{stability:stab, similarity_boost:.75, speed:spd, ...(/multilingual|v3/.test(ELEVEN_MODEL) ? {style:STY[emo] ?? .2, use_speaker_boost:true} : {})}})});
  for (const id of [EL.ok, ...ELEVEN_VOICES].filter((v, i, a) => v && a.indexOf(v) === i)){
    let r = await call(id, true), ts = true;
    if (!r.ok && (r.status === 404 || r.status === 405)){r = await call(id, false); ts = false}          // timestamps na mile to bina uske
    if (r.ok){
      EL.ok = id; store.set('elv2', id);
      if (!ts) return {buf: await r.arrayBuffer(), track: null};
      const j = await r.json(), bin = atob(j.audio_base64), u8 = new Uint8Array(bin.length); for (let k = 0; k < bin.length; k++) u8[k] = bin.charCodeAt(k);
      return {buf: u8.buffer, track: j.alignment ? buildTrack(j.alignment) : null};
    }
    let d = ''; try{const j = await r.json(); d = typeof j.detail === 'string' ? j.detail : (j.detail?.status || '')}catch{}
    why = d || r.status; if (r.status === 401 || r.status === 429 || /quota|invalid_api/.test(d)) break;
  }
  throw Object.assign(new Error('ElevenLabs: ' + why), {wait: /quota/.test(why) ? 6 * 36e5 : /invalid|401/.test(String(why)) ? 24 * 36e5 : 3 * 6e4});
}
function uniformTrack(text, dur){                                          // timing na mile to akshar barabar baant do (viram par ruko)
  const ch = [...text], w = ch.map(c => /[.!?]/.test(c) ? 2.2 : /[,;:]/.test(c) ? 1.4 : c === ' ' ? .5 : 1), tot = w.reduce((a, b) => a + b, 0), span = Math.max(.2, dur - .12);
  let t = .05; const st = [], en = []; w.forEach(x => {st.push(t); t += x / tot * span; en.push(t)});
  return buildTrack({characters:ch, character_start_times_seconds:st, character_end_times_seconds:en});
}
async function playBuf(buf, track, isQ, text){
  const c = ac(); await c.resume(); const clip = buf instanceof ArrayBuffer ? await c.decodeAudioData(buf) : buf;
  if (!track && text) track = uniformTrack(text, clip.duration);
  stopVoice(); const s = c.createBufferSource(), an = c.createAnalyser(); an.fftSize = 512; s.buffer = clip; s.connect(an); an.connect(c.destination);
  EL.src = s; EL.an = an; EL.data = new Uint8Array(an.fftSize); EL.track = track; EL.i = 0; EL.dur = clip.duration; EL.q = isQ; speaking = true; micPause();
  await new Promise(done => {s.onended = done; EL.t0 = c.currentTime; s.start()});
  if (EL.src === s){EL.src = null; EL.an = null; EL.track = null}
  speaking = false; micResume();
}
function stopVoice(){try{EL.src && EL.src.stop()}catch{} EL.src = null; EL.an = null; EL.track = null}
function hush(){speakId++; TTS?.cancel(); stopVoice(); speaking = false}                       // tap karne ya call band hone par
async function synth(spoken, emo){                                           // 1 -> 2 -> 3 (limit khatam to agli, baad mein dobara check)
  const dead = store.get('vdead', {}), now = Date.now(), plain = VOX ? VOX.forPlain(spoken) : spoken;
  const list = [['v1', elevenKey(), async () => {const r = await elFetch(VOX ? VOX.forEleven(spoken) : spoken, emo); return {audio:r.buf, track:r.track}}],
                ['v2', VOX && sarvamKey(), () => VOX.sarvamTTS(plain, emo, sarvamKey(), SARVAM)],
                ['v3', VOX && googleKey(), () => VOX.googleTTS(spoken, emo, googleKey(), GOOGLE_VOICE)]];
  for (const [name, key, run] of list){
    if (!key || (dead[name] || 0) > now) continue;
    try{const r = await run(); if (dead[name]){delete dead[name]; store.set('vdead', dead)} return r}
    catch(e){dead[name] = now + (e.wait || 3 * 6e4); store.set('vdead', dead)}
  }
  return null;
}
async function speakCall(text, emo){
  const id = ++speakId; stopVoice();
  const spoken = VOX ? VOX.humanize(text, emo) : text, plain = VOX ? VOX.forPlain(spoken) : text;
  let r = null; try{r = await synth(spoken, emo)}catch{}
  if (id !== speakId || cur !== 'callpg') return;
  if (r){try{await playBuf(r.audio, r.track, /\?\s*$/.test(text), plain); return}catch{}}
  else if (!EL.note && (elevenKey() || sarvamKey() || googleKey())){EL.note = true; $('#cap').textContent += '   (Abhi saari awaaz limits khatam, Chrome awaaz chal rahi hai)'}
  if (id === speakId) say(plain);
}
/* Chehra: shabd ke hisaab se hoth (Oculus viseme), bhaav (FACS jaise ARKit shapes), aankhein. Industry standard tareeka. */
const V_OF = {a:'viseme_aa', e:'viseme_E', i:'viseme_I', o:'viseme_O', u:'viseme_U', b:'viseme_PP', p:'viseme_PP', m:'viseme_PP', f:'viseme_FF', v:'viseme_FF', t:'viseme_DD', d:'viseme_DD', l:'viseme_DD', n:'viseme_nn',
  s:'viseme_SS', z:'viseme_SS', x:'viseme_SS', c:'viseme_kk', k:'viseme_kk', g:'viseme_kk', q:'viseme_kk', j:'viseme_CH', r:'viseme_RR', w:'viseme_U', y:'viseme_I'};
const SHAPE = {viseme_O:{mouthFunnel:.45}, viseme_U:{mouthPucker:.5, mouthFunnel:.2}, viseme_E:{mouthStretchLeft:.25, mouthStretchRight:.25}, viseme_I:{mouthStretchLeft:.3, mouthStretchRight:.3, mouthSmile:.1},
  viseme_PP:{mouthClose:.55, mouthPressLeft:.3, mouthPressRight:.3}, viseme_FF:{mouthRollLower:.35, mouthUpperUpLeft:.2, mouthUpperUpRight:.2}, viseme_SS:{mouthStretchLeft:.15, mouthStretchRight:.15}, viseme_RR:{mouthPucker:.25}, viseme_CH:{mouthPucker:.3, mouthFunnel:.2}};
const JAW = {viseme_aa:.34, viseme_E:.18, viseme_I:.1, viseme_O:.26, viseme_U:.1, viseme_DD:.1, viseme_nn:.08, viseme_kk:.14, viseme_SS:.05, viseme_TH:.08, viseme_CH:.08, viseme_RR:.1, viseme_FF:.04, viseme_PP:0};
function buildTrack(al){                                          // ElevenLabs ke akshar-wise samay -> hoth ki list
  const ch = al.characters, st = al.character_start_times_seconds, en = al.character_end_times_seconds, out = [];
  let tag = false;
  for (let i = 0; i < ch.length; i++){
    if (ch[i] === '<') tag = true; if (tag){if (ch[i] === '>') tag = false; continue}                              // <break> ke akshar par hoth nahi hilte
    const c = ch[i].toLowerCase(), p = (ch[i-1] || '').toLowerCase(); let v = V_OF[c] || null;
    if (c === 'h' && (p === 't' || p === 'c' || p === 's')) v = p === 't' ? 'viseme_TH' : 'viseme_CH';       // th, ch, sh
    else if (c === 'h') continue;
    out.push({a:st[i], b:en[i], v});                              // v null = ruk (shabdon ke beech)
  }
  return out;
}
const EMO = {calm:{mouthSmile:.1, browInnerUp:.08},
  happy:{mouthSmileLeft:.55, mouthSmileRight:.5, cheekSquintLeft:.35, cheekSquintRight:.3, eyeSquintLeft:.18, eyeSquintRight:.15, browOuterUpLeft:.12, browOuterUpRight:.1},   // asli muskaan: aankhein bhi muskurati hain
  excited:{mouthSmile:.6, browInnerUp:.4, browOuterUpLeft:.4, browOuterUpRight:.4, eyeWideLeft:.3, eyeWideRight:.3, cheekSquintLeft:.15, cheekSquintRight:.15},
  concerned:{browInnerUp:.6, browDownLeft:.1, browDownRight:.1, mouthFrownLeft:.3, mouthFrownRight:.3, mouthPressLeft:.1, mouthPressRight:.1, eyeSquintLeft:.1, eyeSquintRight:.1},
  serious:{browDownLeft:.4, browDownRight:.4, mouthPressLeft:.25, mouthPressRight:.25, eyeSquintLeft:.12, eyeSquintRight:.12, noseSneerLeft:.05, noseSneerRight:.05},
  empathy:{browInnerUp:.5, mouthSmile:.18, eyeSquintLeft:.12, eyeSquintRight:.12, mouthFrownLeft:.08, mouthFrownRight:.08},
  laugh:{mouthSmile:.8, cheekSquintLeft:.6, cheekSquintRight:.6, eyeSquintLeft:.55, eyeSquintRight:.55, browInnerUp:.15, noseSneerLeft:.12, noseSneerRight:.1},
  annoyed:{browDownLeft:.5, browDownRight:.45, eyeSquintLeft:.25, eyeSquintRight:.2, mouthPressLeft:.3, mouthPressRight:.3, noseSneerLeft:.1, noseSneerRight:.1, mouthFrownLeft:.12, mouthFrownRight:.12},
  impressed:{browInnerUp:.5, browOuterUpLeft:.45, browOuterUpRight:.4, eyeWideLeft:.35, eyeWideRight:.3, mouthSmile:.3, jawOpen:.06}};
const EHEAD = {happy:[-.02, .03], excited:[-.05, 0], concerned:[.04, .07], empathy:[.03, -.06], laugh:[-.07, .04], annoyed:[.05, .05], impressed:[-.04, 0]};   // sir ka jhukav / tilt
window.__dbg = () => ({speaking, pulse, emotion});
window.__face = (e, th) => {emotion = e; emoLevel = 1; thinking = !!th};

/* 8. READ ALONG: Gemini ke passages, live green words, tokens -- */
const SPARE = ['Good morning. My name is Chandani and I teach English every day.','Practice makes a person perfect, so speak a little every day.','I would like a cup of tea, please.'];
let rq = [], rbusy = false, rnow = '';
const norm = t => t.toLowerCase().replace(/[^a-z' ]/g, ' ').split(/\s+/).filter(Boolean);
async function refill(){                                                // agle passages pehle se taiyaar
  if (rbusy || rq.length >= 3) return; rbusy = true;
  try{const a = parseJSON(await ask('You write short reading practice for English learners. Return only JSON.', [{role:'user', parts:[{text:`Write 4 different simple sentences (10 to 16 words each) about everyday Indian life for spoken-English practice. JSON array of strings. Seed ${Math.random()}.`}]}], true)); rq.push(...a.filter(x => typeof x === 'string' && x.length > 10))}
  catch{if (!rq.length) rq.push(...SPARE)}
  rbusy = false;
}
async function nextRead(){
  if (!rq.length) await refill(); rnow = rq.shift() || SPARE[0]; refill();
  $('#readlist').innerHTML = `<div class="card rd"><div class="txt" id="rp">${rnow.split(' ').map(w => `<span class="w">${esc(w)}</span>`).join(' ')}</div><div class="row"><button class="btn light" id="rl">Listen</button><button class="btn" id="rs">Speak</button></div><div class="res" id="rr"></div></div>`;
  $('#rp').onclick = e => {const w = e.target.closest('.w'); if (!w) return; w.classList.add('tapped'); setTimeout(() => w.classList.remove('tapped'), 700); say(w.textContent.replace(/[^\w']/g, ''), null, .8)};   // ek shabd par tap = us shabd ka uchcharan
  $('#rl').onclick = () => {const ws = [...$('#rp').children]; let p = 0; const st = ws.map(w => {const a = p; p += w.textContent.length + 1; return a});
    say(rnow, ci => ws.forEach((w, k) => w.classList.toggle('hl', ci >= 0 && ci >= st[k] && (k === ws.length-1 || ci < st[k+1]))))};
  $('#rs').onclick = speakRead;
}
function speakRead(){
  if (!SR){$('#rr').textContent = 'Is browser mein mic support nahi, Chrome use karo.'; return}
  const ws = [...$('#rp').children], want = ws.map(w => norm(w.textContent)[0] || '');
  const r = new SR(); r.lang = 'en-IN'; r.interimResults = true; let heard = [];
  const mark = () => {const bag = {}; heard.forEach(w => bag[w] = (bag[w] || 0) + 1);
    return ws.map((w, i) => {const ok = want[i] && bag[want[i]] > 0; if (ok) bag[want[i]]--; w.classList.toggle('good', !!ok); return !!ok})};
  r.onresult = ev => {heard = norm([...ev.results].map(x => x[0].transcript).join(' ')); mark()};
  r.onerror = () => $('#rr').textContent = 'Mic allow karo aur dobara Speak dabao.';
  r.onend = () => {
    if (!heard.length){if (!$('#rr').textContent.startsWith('Mic')) $('#rr').textContent = 'Awaaz nahi aayi, dobara Speak dabao.'; return}
    const hit = mark(), pct = Math.round(hit.filter(Boolean).length / ws.length * 100), tk = Math.round(pct / 10);
    const miss = ws.filter((_, i) => !hit[i]).map(w => w.textContent.replace(/[^\w']/g, ''));
    addTokens(tk); tk ? sfx.coin() : sfx.wrong(); const pl = dayPlan(); pl.r++; store.set('plan', pl); renderDaily(); buzz(pct >= 70 ? 40 : [70, 40, 70]);
    $('#rr').innerHTML = `${stars(pct)}${pct}% sahi  |  +${tk} token${miss.length ? '<br>Dhyan do: ' + esc(miss.join(', ')) : ''}`;
    setTimeout(() => {if (cur === 'read') nextRead()}, 2600);                 // poora padhne ke baad agla passage
  };
  $('#rr').textContent = 'Boliye...'; try{r.start()}catch{}
}
nextRead();

$('#sv').onclick = () => {const g = $('#ky').value.trim(), e = $('#ek').value.trim(); if (g) store.set('key', g); if (e) store.set('ek', e); $('#ky').value = $('#ek').value = ''; $('#sv').textContent = 'Saved'; setTimeout(() => $('#sv').textContent = 'Save', 1500)};

/* 11. VIDEO CALL: 3D teacher + lip sync + camera + mic ---------- */
let scene3d = null, camStream = null, rec = null, micOn = false;
let initP = null; const initOnce = () => initP ||= init3D().catch(e => {initP = null; throw e});
const chist = [], setStatus = (t, hide) => {const s = $('#status'); s.classList.remove('err'); s.textContent = t || ''; s.classList.toggle('hide', !!hide)};
let callId = 0, listenUntil = 0;
async function startCall(){
  callTurns = 0; const id = ++callId, alive = () => id === callId && cur === 'callpg';
  setStatus(scene3d ? '' : 'Loading Chandani...', !!scene3d);
  const cam = startCam();                                          // camera aur model ek saath taiyaar
  try{await initOnce()}
  catch(e){if (!alive()) return; if (e.message === 'NOFILE') showPicker(); else setStatus('Model load nahi hua: ' + (e.message || e)); return}
  if (!alive()) return;
  setStatus('', true);                                             // model aate hi "Loading" hamesha hat jata hai
  await cam; if (!alive()) return;
  startMic(); await sleep(500); if (!alive()) return;
  greet(id);
}
async function greet(id){
  const parts = [{text:"The call just started. Greet the learner warmly in two short sentences. If your notes show you have met before, say you think they covered the last topic in the previous class and understood it, that you can continue from there, that they may ask about older topics, otherwise you will move ahead. If not, introduce yourself and ask how they feel today. Do not mention the room."}];
  let t = daysUsed() < 15 ? 'Hello! Main Chandani hoon. Aaj aap kaisa feel kar rahe ho?' : "Hello! I'm Chandani. How are you feeling today?";
  try{t = await ask(callSys(), [{role:'user', parts}])}catch{}
  if (id === callId && cur === 'callpg') talk(t, true);
}
function showPicker(){
  const s = $('#status'); s.classList.remove('hide'); s.classList.add('err'); s.innerHTML = '<span>Model file server se nahi mili. Phone se dono .glb file chuno, sirf ek baar.</span>';
  const l = document.createElement('label'), i = document.createElement('input');
  l.className = 'btn'; l.textContent = 'Dono .glb file chuno'; i.type = 'file'; i.multiple = true; i.hidden = true; l.append(i); s.append(l);
  i.onchange = async () => {
    const fs = [...i.files].sort((a, b) => b.size - a.size); if (!fs.length) return;
    await idbSet('avatar', await fs[0].arrayBuffer()); if (fs[1]) await idbSet('room', await fs[1].arrayBuffer()); startCall();
  };
}
async function startCam(){
  try{
    camStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'}, audio:false});
    $('#me').srcObject = camStream; $('#me').classList.add('on'); $('#cap').textContent = '';
  }catch(e){
    const why = {NotAllowedError:'Camera ki permission band hai. Is app ko Chrome mein kholo aur Allow dabao.', NotFoundError:'Is phone par camera nahi mila.', NotReadableError:'Camera doosri app use kar rahi hai, use band karo.'}[e.name] || ('Camera error: ' + (e.name || e));
    $('#cap').textContent = why + ' Video par tap karke dobara try karo.';
  }
}
$('#me').onclick = () => {if (!camStream) startCam()};
function endCall(){
  callId++; hush(); mem.consolidate(ask, true);
  camStream?.getTracks().forEach(t => t.stop()); camStream = null; $('#me').classList.remove('on'); micOn = false;
  try{rec?.stop()}catch{} TTS?.cancel(); speaking = false;
}
function talk(raw, fresh){
  let {emo, text} = splitEmo(raw); thinking = false; if (fresh) chist.length = 0;
  if (!EMO[emo]) emo = 'calm';
  if (emo === 'laugh' && emoLog.slice(-5).includes('laugh')) emo = 'happy';                               // hansi baar baar nahi
  if (emo === 'happy' && emoLog.slice(-2).length === 2 && emoLog.slice(-2).every(x => x === 'happy')) emo = 'calm';   // muskurana bhi baar baar nahi
  emoLog.push(emo); emotion = emo; emoLevel = 1;
    $('#cap').textContent = text; chist.push({role:'model', parts:[{text:raw}]}); speakCall(text, emotion);
}
function snap(){                                              // camera ki abhi ki tasveer (chhoti, tez)
  const v = $('#me'); if (!camStream || !v.videoWidth) return null;
  const k = Math.min(1, 480 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement('canvas');
  c.width = v.videoWidth * k | 0; c.height = v.videoHeight * k | 0; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', .6).split(',')[1];
}
function startMic(){
  if (!SR){$('#cap').textContent = 'Is browser mein mic support nahi, Chrome use karo.'; return}
  micOn = true; $('#mic').textContent = 'Mic on';
  rec = new SR(); rec.continuous = true; rec.lang = 'en-IN';
  rec.onspeechstart = () => {listenUntil = performance.now() + 3000; if (BARGE_IN && speaking){TTS?.cancel(); speaking = false}};   // aap bolte ho to Chandani sir hilati aur muskurati hai
  rec.onresult = async e => {
    if (speaking) return;                                      // apni hi awaaz ko jawab mat do
    const t = e.results[e.results.length-1][0].transcript.trim(); if (!t) return;
    thinking = true; callTurns++;
    const longAns = t.split(/\s+/).length >= 12, wantLaugh = /hans|haso|laugh|smile|muskur/i.test(t);
    const wantPic = CAN_SEE && (callTurns === 1 || callTurns % 4 === 0 || /\b(see|look|dekh|show|holding|wearing|face|mood|feel)|hans|haso|laugh|smile|muskur/i.test(t));   // tasveer kabhi kabhi: sasta aur background ki baar baar tareef nahi
    const frame = wantPic ? snap() : null, hint = (longAns ? ' [They answered at length and fluently: show genuine surprise and pleasure.]' : '') + (wantLaugh ? ' [They asked you to laugh or smile: do it genuinely.]' : '');
    const msg = {role:'user', parts:[{text:t + hint}]};
    if (frame) msg.parts.push({inlineData:{mimeType:'image/jpeg', data:frame}});
    $('#cap').textContent = 'Aap: ' + t; chist.push(msg); const pl = dayPlan(); pl.k++; store.set('plan', pl);
    try{const r = await ask(callSys(), chist.slice(-8)); if (cur === 'callpg'){talk(r); mem.turn('u', t); mem.turn('a', splitEmo(r).text); mem.consolidate(ask)}}
    catch(err){thinking = false; $('#cap').textContent = err.message}
    finally{msg.parts = [{text:t}]}                           // purani tasveer history mein nahi rakhte
  };
  rec.onend = () => {if (micOn && cur === 'callpg' && !speaking) try{rec.start()}catch{}};
  if (!speaking) try{rec.start()}catch{}
}
$('#mic').onclick = () => {if (micOn){micOn = false; rec.stop(); $('#mic').textContent = 'Mic off'} else startMic()};
$('#endc').onclick = () => go('home');
async function init3D(){
  const THREE = await import('three'), {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js'),
    {MeshoptDecoder} = await import('three/addons/libs/meshopt_decoder.module.js'), {KTX2Loader} = await import('three/addons/loaders/KTX2Loader.js');
  const cv = $('#cv'), R = (window._R ||= new THREE.WebGLRenderer({canvas:cv, antialias:true}));
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.outputColorSpace = THREE.SRGBColorSpace;
  const sc = new THREE.Scene(); sc.background = new THREE.Color(0x8a8070);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x9a8a70, 1.4));
  const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(1, 2.5, 3); sc.add(dl); const fill = new THREE.DirectionalLight(0xfff0e0, .75); fill.position.set(-1.6, 1.6, 2.6); sc.add(fill);
  const cam = new THREE.PerspectiveCamera(CAM.fov, 1, .05, 60);
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .setKTX2Loader(new KTX2Loader().setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/').detectSupport(R));
  const loadAny = async (names, key, must) => {                  // server se, nahi to phone se chuni hui saved file
    const b = await getFile(key, names);                         // saved ho to turant, nahi to ek baar download
    if (b) try{return await loader.parseAsync(b.slice(0), '')}catch{}
    if (must) throw new Error('NOFILE'); return null;
  };
  const [room, av] = await Promise.all([loadAny(ROOM_FILES, 'room'), loadAny(AVATAR_FILES, 'avatar', true)]);
  if (room) sc.add(room.scene);
  const A = av.scene; A.position.set(STAND.x, 0, STAND.z); sc.add(A);       // room ka floor y = 0
  const mixer = new THREE.AnimationMixer(A);                       // model T-pose mein hai, built-in standing pose lagao
  if (av.animations[0]){mixer.clipAction(av.animations[0]).play(); mixer.update(.05)}
  let body = null; try{body = (await import('./body.js')).makeBody(A, THREE)}catch(e){console.warn('body.js', e)}         // haath, ungliyan, dhad
  const meshes = []; let head, spine; A.traverse(o => {if (o.morphTargetDictionary) meshes.push(o); if (o.name === 'Head') head = o; if (o.name === 'Spine2') spine = o});
  const base = head.rotation.clone(), tg = {}, cu = {}, vel = {}, hp = [base.x, base.y, base.z], hv = [0, 0, 0], VIS = ['viseme_aa','viseme_E','viseme_I','viseme_O','viseme_U','viseme_DD'];
  let nextSac = 0, gx = 0, gy = 0, nodAt = 0, pPulse = 0, blinkAt = 0, nextBlink = 2, last = performance.now() / 1000; const sb = spine ? spine.rotation.x : 0;
  cam.position.set(STAND.x, CAM.height, STAND.z + CAM.dist); cam.lookAt(STAND.x, CAM.look, STAND.z);
  const fit = () => {const w = cv.clientWidth, h = cv.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w/h; cam.updateProjectionMatrix()};
  addEventListener('resize', fit); new ResizeObserver(fit).observe(cv); fit();
  /* ungli se Chandani ko halka ghumao, chhodne par dheere se wapas saamne */
  let yaw = 0, goal = 0, drag = null, idleAt = 0; cv.style.touchAction = 'none';
  cv.addEventListener('pointerdown', e => {drag = {x:e.clientX, g:goal}; try{cv.setPointerCapture(e.pointerId)}catch{}});
  cv.addEventListener('pointermove', e => {if (drag) goal = Math.max(-.9, Math.min(.9, drag.g + (e.clientX - drag.x) * .008))});
  const release = e => {if (drag && e && Math.abs(e.clientX - drag.x) < 6 && speaking) hush();   // screen par tap = Chandani chup
    drag = null; idleAt = performance.now() + 1500};
  cv.addEventListener('pointerup', release); cv.addEventListener('pointercancel', release);
  window.__aarya = {cam, A, sc, R, body};
  const clock = new THREE.Clock(); scene3d = true;
  R.setAnimationLoop(() => {
    if (cur !== 'callpg') return;
    const t = clock.getElapsedTime(), nw = performance.now() / 1000, dt = Math.min(nw - last, .05); last = nw; pulse *= .9; for (const k in tg) tg[k] = 0; const nSub = Math.max(1, Math.ceil(dt / .008)), h = dt / nSub;
    if (EL.an){EL.an.getByteTimeDomainData(EL.data); let q = 0; for (const v of EL.data){const x = (v - 128) / 128; q += x * x} pulse = Math.min(1, Math.sqrt(q / EL.data.length) * 7)}   // asli awaaz se hothon ki harkat
    const ct = EL.track ? ac().currentTime - EL.t0 + .04 : -1;                                              // hoth awaaz se 40ms pehle
    if (speaking && EL.track){                                                                              // shabd ke hisaab se hoth
      while (EL.i < EL.track.length - 1 && EL.track[EL.i].b < ct) EL.i++;
      const c = EL.track[EL.i], g = Math.min(1, .3 + pulse * 1.2), on = c && c.v && ct >= c.a - .02 && ct <= c.b + .03;
      if (on){const nx = EL.track[EL.i + 1]; if (nx && nx.v && nx.v !== c.v && ct > c.b - (c.b - c.a) * .4) tg[nx.v] = .3 * g;   // agle akshar ki taiyari (coarticulation)
        tg[c.v] = (.55 + .4 * pulse) * g; const S = SHAPE[c.v]; if (S) for (const k in S) tg[k] = (tg[k] || 0) + S[k] * g}
      else tg.mouthClose = .12 * (1 - pulse);
      tg.jawOpen = (JAW[on ? c.v : ''] ?? .03) * (.4 + .9 * pulse); tg.browInnerUp = .1;
    }
    else if (speaking){tg[VIS[Math.floor(t*7) % VIS.length]] = .5 + .3*pulse; tg.jawOpen = .12 + .3*pulse + .05*Math.sin(t*14); tg.mouthSmile = .2; tg.browInnerUp = .15}
    else {tg.browInnerUp = .12 + .1*Math.sin(t*.8); tg.mouthSmile = .12; if (performance.now() < listenUntil){tg.browInnerUp = .3; tg.mouthSmile = .3}}
    if (!speaking) emoLevel = Math.max(0, emoLevel - dt / 7);                                                    // bhaav dheere dheere utarta hai
    const E = EMO[emotion] || {}, lv = speaking ? 1 : emoLevel * .6; for (const k in E) tg[k] = (tg[k] || 0) + E[k] * lv * (speaking && k.startsWith('mouth') ? .45 : 1);     // bhaav (emotion)
    tg.mouthSmile = (tg.mouthSmile || 0) + .1; tg.cheekSquintLeft = (tg.cheekSquintLeft || 0) + .05; tg.cheekSquintRight = (tg.cheekSquintRight || 0) + .05; tg.browOuterUpLeft = (tg.browOuterUpLeft || 0) + .05; tg.browOuterUpRight = (tg.browOuterUpRight || 0) + .05; tg.noseSneerLeft = (tg.noseSneerLeft || 0) + .03 + .03 * Math.sin(t * 1.5); tg.noseSneerRight = (tg.noseSneerRight || 0) + .03 + .03 * Math.sin(t * 1.5);   // saans
    if (emotion === 'laugh' && (speaking || emoLevel > .5)){tg.jawOpen = (tg.jawOpen || 0) + .22 * Math.abs(Math.sin(t * 16)) * Math.max(emoLevel, .5)}      // asli hansi: jabda hilta hai
    if (thinking && !speaking){tg.eyeLookUpLeft = tg.eyeLookUpRight = .35; tg.browInnerUp = (tg.browInnerUp || 0) + .25; tg.mouthPressLeft = tg.mouthPressRight = .15}     // soch rahi hai
    else {
      if (t > nextSac){nextSac = t + 1.2 + Math.random() * 2.5; gx = (Math.random() - .5) * .5; gy = (Math.random() - .4) * .25; if (Math.random() < .8){gx *= .15; gy *= .15} else if (Math.random() < .5){blinkAt = t; nextBlink = t + 3}}   // zyadatar camera se nazar (eye contact), badi nazar hatne par palak      // zyadatar camera ko dekhna
      tg.eyeLookInLeft = tg.eyeLookOutRight = Math.max(0, gx); tg.eyeLookOutLeft = tg.eyeLookInRight = Math.max(0, -gx);
      tg.eyeLookUpLeft = tg.eyeLookUpRight = Math.max(0, gy); tg.eyeLookDownLeft = tg.eyeLookDownRight = Math.max(0, -gy);
    }
    if (EL.q && EL.track && ct > EL.dur * .6){tg.browInnerUp = (tg.browInnerUp || 0) + .25; tg.browOuterUpLeft = tg.browOuterUpRight = (tg.browOuterUpLeft || 0) + .2}   // sawal poochte waqt bhauen upar
    if (speaking && pulse > .55 && pPulse <= .55 && t > nodAt){hv[0] += .5; nodAt = t + .5} pPulse = pulse;                   // zor dene par sir halka hilta hai
    if (t > nextBlink){blinkAt = t; nextBlink = t + (Math.random() < .15 ? .4 : 2.5 + Math.random() * 3)}                  // kabhi kabhi double blink
    const bt = t - blinkAt, bl = bt < .07 ? bt / .07 : bt < .26 ? 1 - (bt - .07) / .19 : 0;                     // palak: tez band, dheere khule
    tg.eyeBlinkLeft = tg.eyeBlinkRight = Math.max(bl, .4 * Math.max(0, -gy));                                  // neeche dekhne par palken jhukti hain
    for (const k in tg){                                                                                    // spring physics: halka overshoot = asli chehre jaisa
      let fast = /^(viseme|jawOpen|eyeBlink)/.test(k), K = fast ? 380 : 70, C = fast ? 34 : 9, x = cu[k] || 0, v = vel[k] || 0;
      for (let q = 0; q < nSub; q++){v += ((tg[k] - x) * K - v * C) * h; x = Math.max(0, Math.min(1, x + v * h))}      // chhote chhote step: dheere phone par bhi chehra nahi bigadta
      vel[k] = v; cu[k] = x;
      meshes.forEach(o => {const i = o.morphTargetDictionary[k]; if (i !== undefined) o.morphTargetInfluences[i] = cu[k]});
    }
    if (!drag && performance.now() > idleAt) goal *= .96; yaw += (goal - yaw) * .2; A.rotation.y = yaw;
    const nod = !speaking && performance.now() < listenUntil ? .05 * Math.sin(t * 4) : 0, eh = EHEAD[emotion] || [0, 0];
    const tgtH = [base.x + .02 * Math.sin(t * .53) + .012 * Math.sin(t * 1.3 + 1) + nod + eh[0], base.y + .045 * Math.sin(t * .37) + .02 * Math.sin(t * .93 + 2), base.z + .015 * Math.sin(t * .41 + .5) + eh[1]];   // sir ki harkat: kai halki lehron ka mel, robotic nahi
    for (let i = 0; i < 3; i++) for (let q = 0; q < nSub; q++){hv[i] += ((tgtH[i] - hp[i]) * 60 - hv[i] * 9) * h; hp[i] += hv[i] * h}                     // sir bhi spring par
    head.rotation.set(hp[0], hp[1], hp[2]); if (body) body.update(t, dt, {speaking, pulse}); if (spine) spine.rotation.x = sb + .01 * Math.sin(t * 1.7);                          // saans lena
    R.render(sc, cam);
  });
}

/* 12. BOOT --------------------------------------------------- */
renderPath(); renderDaily();
setTimeout(() => {const s = $('#splash'); if (!s) return; s.style.opacity = 0; setTimeout(() => s.remove(), 600)}, 2200);
/* Model peeche se pehle hi taiyaar: Home par rehte hue download + save + load, Call kholte hi turant */
setTimeout(async () => {
  try{await persist(); await ensureVersion(MODEL_VERSION); await initOnce()}catch{}
}, 2500);
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js', {updateViaCache:'none'}).then(r => r.update()).catch(() => {});
$('#perm').onclick = async () => {                               // mic + camera ki permission ek baar
  try{(await navigator.mediaDevices.getUserMedia({audio:true, video:true})).getTracks().forEach(t => t.stop()); store.set('perm', 1); $('#perm').remove()}
  catch(e){$('#perm').textContent = 'Permission nahi mili. Chrome ki site settings mein allow karo.'}
};
if (store.get('perm', 0)) $('#perm').remove();
let installEv = null;                                           // "App install karo" button
addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); installEv = e; const b = document.createElement('button');
  b.className = 'btn light'; b.style.marginLeft = '10px'; b.textContent = 'App install karo';
  b.onclick = () => {installEv.prompt(); b.remove()}; $('.hero').append(b);
});
