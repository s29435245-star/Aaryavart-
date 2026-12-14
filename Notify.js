/* ====================================================================
   Aaryavart  |  notify.js
   Page ka hissa: streak ka chip (upar), "Roz yaad dilana" card (Home par), badhai wala toast, notification ki permission.
   Dimaag notify-core.js mein hai. Reminder app band hone par sw.js se aata hai (Periodic Background Sync / Push).
   ==================================================================== */
import './notify-core.js';
const N = globalThis.AaryaNotify;
const $ = s => document.querySelector(s);
const FLAME = '<svg class="nt-flame" viewBox="0 0 64 64"><path d="M32 4c4 10 16 16 16 32a16 16 0 01-32 0c0-8 5-12 8-18 2 6 6 8 8 6-2-6-2-12 0-20z" fill="#FF9F1C" stroke="#C94F00" stroke-width="3" stroke-linejoin="round"/><path d="M32 30c2 5 8 8 8 15a8 8 0 01-16 0c0-4 3-6 5-9 1 3 3 4 4 3z" fill="#FFD23F"/></svg>';
let st = null, reg = null, cfg = {}, getName = () => '', marked = '', toastTimer = 0;

function css() {
  const e = document.createElement('style');
  e.textContent = `#streakchip{display:flex;align-items:center;gap:4px;margin-left:8px;padding:6px 10px;border-radius:20px;background:#fff;font-weight:900;box-shadow:0 3px 0 var(--amber)}
#streakchip.off{filter:grayscale(1);opacity:.75}.nt-flame{width:22px;height:22px}
#notifycard{margin-top:14px;padding:16px 16px 16px 20px}#notifycard h3{font-size:17px}#notifycard p{margin:6px 0;font-size:14px}
#notifycard .nt-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}#notifycard input[type=time]{flex:0 0 auto;min-width:130px;min-height:44px}
#notifycard .nt-stats{display:flex;gap:14px;font-weight:800;font-size:14px;margin-top:6px}#notifycard .nt-stats span{display:flex;align-items:center;gap:4px}
#ntoast{position:fixed;left:12px;right:12px;bottom:calc(14px + env(safe-area-inset-bottom,0px));z-index:70;display:flex;gap:12px;align-items:center;padding:14px 16px;border-radius:18px;background:var(--ink);color:var(--lemon);font-weight:700;box-shadow:0 8px 24px rgba(0,0,0,.3);transform:translateY(150%);transition:transform .35s}
#ntoast.on{transform:none}#ntoast .nt-flame{width:40px;height:40px;flex:none}`;
  document.head.append(e);
}
const hhmm = t => {const [h, m] = t.split(':').map(Number), ap = h >= 12 ? 'PM' : 'AM'; return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${ap}`};

function toast(msg) {
  let t = $('#ntoast'); if (!t) {t = document.createElement('div'); t.id = 'ntoast'; t.onclick = () => t.classList.remove('on'); document.body.append(t)}
  t.innerHTML = FLAME + `<span>${msg}</span>`; requestAnimationFrame(() => t.classList.add('on'));
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 6500);
}
function renderChip() {
  const s = N.status(st); let c = $('#streakchip');
  if (!c) {c = document.createElement('div'); c.id = 'streakchip'; c.setAttribute('aria-label', 'Streak'); ($('#coins') || $('.brand'))?.after(c)}
  c.innerHTML = FLAME + `<b>${s.streak}</b>`; c.classList.toggle('off', !s.done);
}
function renderCard() {
  const s = N.status(st), supported = 'Notification' in window; let c = $('#notifycard');
  if (!c) {c = document.createElement('section'); c.id = 'notifycard'; c.className = 'card'; ($('#home .hero') || $('#home'))?.after(c)}
  const perm = supported ? Notification.permission : 'unsupported', on = st.on && perm === 'granted';
  c.innerHTML = `<h3>Roz yaad dilana</h3>
    <div class="nt-stats"><span>${FLAME} Streak: ${s.streak} din</span><span>Sabse lamba: ${st.best}</span><span>Aaj: ${s.done ? 'Ho gaya' : 'Baaki'}</span></div>
    ${s.missed ? `<p>Aapne ${s.missed} din miss kiye. Aaj se naya streak shuru karein.</p>` : ''}
    ${!supported ? '<p>Is browser mein notification nahi chalti. App ko Chrome mein kholo.</p>'
      : perm === 'denied' ? '<p>Notification band hai. Chrome ki site settings mein Notifications allow karo.</p>'
      : `<p>${on ? 'Chalu hai: roz ' + hhmm(st.at) + ' par Chandani yaad dilayegi.' : 'Chalu karo, to Chandani roz aapke waqt par yaad dilayegi aur streak bachayegi.'}</p>
         <div class="nt-row"><input id="nt-time" type="time" value="${st.at}" aria-label="Yaad dilane ka waqt">
         <button class="btn sm" id="nt-on">${on ? 'Waqt badlo' : 'Chalu karo'}</button>${on ? '<button class="btn sm light" id="nt-off">Band karo</button>' : ''}</div>`}`;
  $('#nt-on')?.addEventListener('click', enable); $('#nt-off')?.addEventListener('click', disable);
}
async function ensureReg() {if (!reg) try {reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(no, 4000))])} catch (e) {} return reg}
async function enable() {
  const t = $('#nt-time')?.value || '19:00'; let p = Notification.permission;
  if (p === 'default') p = await Notification.requestPermission();
  if (p !== 'granted') return renderCard();
  st = await N.load(); st.on = true; st.at = t; st.name = getName() || st.name; await N.save(st);
  await ensureReg(); await background(); renderCard();
  try {reg && await reg.showNotification('Notifications chalu ho gayi', {body: 'Roz ' + hhmm(t) + ' par Chandani yaad dilayegi.', icon: 'icon-192.png', tag: 'aarya-test'})} catch (e) {}
}
async function disable() {st = await N.load(); st.on = false; await N.save(st); try {await reg?.periodicSync?.unregister('chandani-remind')} catch (e) {} renderCard()}
async function background() {                                           // app band hone par bhi (Chrome ke bharose; installed app par)
  try {
    const ps = await navigator.permissions.query({name: 'periodic-background-sync'});
    if (ps.state === 'granted' && reg?.periodicSync) await reg.periodicSync.register('chandani-remind', {minInterval: 12 * 36e5});
  } catch (e) {}
  if (cfg.pushServer && cfg.vapidKey && reg?.pushManager) try {                // optional: asli push (server ke saath)
    const key = Uint8Array.from(atob(cfg.vapidKey.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const sub = await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: key});
    await fetch(cfg.pushServer, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({sub, at: st.at})});
  } catch (e) {}
}
async function tickNow() {                                              // app khula ho to har 30 second mein dekho
  if (!st?.on || !('Notification' in window) || Notification.permission !== 'granted' || !(await ensureReg())) return;
  const n = getName(); if (n && n !== st.name) {st.name = n; await N.save(st)}
  await N.tick(reg); st = await N.load();
}

export async function init(o = {}) {
  if (!N) return; cfg = o.cfg || {}; getName = o.getName || getName;
  st = await N.load();
  if (cfg.defaultTime && !st.days.length && st.at === '19:00') st.at = cfg.defaultTime;
  if (cfg.quietFrom && cfg.quietTo) st.quiet = [cfg.quietFrom, cfg.quietTo];
  if (cfg.maxPerDay) st.max = cfg.maxPerDay;
  await N.save(st); css(); renderChip(); renderCard();
  const s = N.status(st), seen = localStorage.getItem('nt_welcome');                 // wapas aane par din aur miss kiye din batao (roz ek baar)
  if (st.days.length && !s.done && seen !== s.today) {
    localStorage.setItem('nt_welcome', s.today);
    setTimeout(() => toast(s.missed ? `Welcome back! Aapne ${s.missed} din miss kiye. Aaj naya streak shuru karte hain.` : s.streak ? `${s.streak} din ka streak chal raha hai. Aaj ki practice baaki hai.` : 'Welcome back! Chandani aapka intezaar kar rahi thi.'), 2800);
  }
  ensureReg().then(() => st.on && background());
  setInterval(tickNow, 30000); document.addEventListener('visibilitychange', () => {if (!document.hidden) {tickNow(); N.load().then(x => {st = x; renderChip(); renderCard()})}});
  tickNow();
}
export async function practice(kind) {                                  // app har practice par ye bulati hai (din mein pehli baar hi kuch karta hai)
  if (!N || marked === N.ymd()) return;
  st = await N.load(); const r = N.practice(st); await N.save(st); marked = N.ymd();
  renderChip(); renderCard();
  if (r.first) {
    toast(r.milestone ? `${r.streak} din ka streak! Aap kamaal kar rahe ho.` : r.streak > 1 ? `Din ${r.streak}: streak badh gaya!` : (r.away >= 2 ? 'Wapas aane ka shukriya! Naya streak shuru ho gaya.' : 'Pehla din! Streak shuru ho gaya.'));
    try {const old = await (await ensureReg())?.getNotifications({tag: 'aarya-daily'}); old?.forEach(n => n.close())} catch (e) {}
  }
}
