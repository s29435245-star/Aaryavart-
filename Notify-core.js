/* ====================================================================
   Aaryavart  |  notify-core.js
   Streak (kitne din), miss kiye din, aur Duolingo jaise yaad dilane wale messages.
   Ye file page (notify.js) aur service worker (sw.js) DONO chalate hain, isliye module nahi, seedha script hai.
   Data phone ke IndexedDB mein ('aarya-notify'), taaki app band hone par bhi service worker padh sake.
   ==================================================================== */
(function (g) {
  'use strict';
  const DB = 'aarya-notify', ST = 'kv', KEY = 'state', MILESTONES = [3, 7, 14, 30, 50, 100, 200, 365];

  /* ---------- storage ---------- */
  const open = () => new Promise((ok, no) => {const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(ST); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error)});
  const tx = async (mode, fn) => {const d = await open(); return new Promise((ok, no) => {const t = d.transaction(ST, mode), q = fn(t.objectStore(ST)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error)})};
  const blank = () => ({days: [], best: 0, on: false, at: '19:00', quiet: ['23:00', '06:00'], max: 2, name: '', shownDay: '', shownN: 0});
  async function load() {let v = null; try {v = await tx('readonly', s => s.get(KEY))} catch (e) {} return Object.assign(blank(), v || {})}
  async function save(st) {st.days = [...new Set(st.days)].sort().slice(-400); try {await tx('readwrite', s => s.put(st, KEY))} catch (e) {} return st}

  /* ---------- tareekh aur streak ---------- */
  const ymd = d => (d || new Date()).toLocaleDateString('en-CA');
  const shift = (s, n) => {const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return ymd(d)};
  const diff = (a, b) => Math.round((new Date(a + 'T12:00:00') - new Date(b + 'T12:00:00')) / 864e5);
  const mins = t => {const p = String(t).split(':').map(Number); return (p[0] || 0) * 60 + (p[1] || 0)};
  function streakOf(days, today) {const set = new Set(days); let d = set.has(today) ? today : shift(today, -1), n = 0; while (set.has(d)) {n++; d = shift(d, -1)} return n}
  function status(st, now) {
    now = now || new Date();
    const today = ymd(now), done = st.days.includes(today), last = st.days.length ? st.days[st.days.length - 1] : '';
    const away = last ? diff(today, last) : -1;                       // -1 kabhi nahi khela, 0 aaj, 1 kal, 2 parso...
    return {today, done, streak: streakOf(st.days, today), away, missed: away >= 2 ? away - 1 : 0, hour: now.getHours(), min: now.getMinutes()};
  }

  /* ---------- Duolingo jaise messages (har category ke kai roop, roz alag) ---------- */
  const V = {
    new:   [['Chandani aapka intezaar kar rahi hai', '{n}Aaj pehla chapter shuru karein? Sirf 5 minute, aur spoken English ka safar shuru.'],
            ['Pehla kadam aaj hi', '{n}Chandani ek chhoti si baat-cheet ke liye taiyaar hai. Aao shuru karein?']],
    daily: [['Aaj ki practice ka time', '{n}Chandani aapka intezaar kar rahi hai. Ek chhota chapter, ek chhoti baat-cheet.'],
            ['Thoda bolein aaj?', '{n}Roz thoda bolo, confidence apne aap aayega. Chandani yahin hai.']],
    keep:  [['{s} din ka streak', '{n}Aaj ki practice karke streak badhao. Chandani ko aapse baat karni hai.'],
            ['Streak chal raha hai: {s} din', '{n}Aaj bhi 5 minute dedo, aur record banta rahe.']],
    risk:  [['{s} din ka streak khatre mein!', '{n}Raat se pehle sirf 5 minute. Streak mat todo, Chandani intezaar kar rahi hai.'],
            ['Aaj ka din abhi baaki hai', '{n}{s} din ki mehnat bekaar na jaye. Ek chhota chapter kar lo.']],
    lost:  [['Aapne {m} din miss kiye', '{n}Streak toot gaya, par koi baat nahi. Aaj se naya streak shuru karein? Chandani aapko miss kar rahi hai.'],
            ['Chandani ne aapko miss kiya', '{n}{m} din ho gaye. Chalo aaj ek aasaan chapter se wapas shuru karte hain.']],
    long:  [['Chandani ne aapko bahut miss kiya', '{n}{a} din ho gaye. Bilkul aaram se, ek aasaan chapter se wapas shuru karte hain.'],
            ['Sab theek hai?', '{n}{a} din se mulaqat nahi hui. Do minute ki baat-cheet se shuru karein?']],
    done:  [['Aaj ki practice ho gayi', '{n}{s} din ka streak. Kal phir milte hain!']]
  };
  const hash = s => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  function message(st, s) {
    const cat = s.done ? 'done' : !st.days.length ? 'new' : s.away >= 7 ? 'long' : s.away >= 2 ? 'lost' : s.streak >= 1 ? (s.hour >= 17 ? 'risk' : 'keep') : 'daily';
    const list = V[cat], v = list[hash(s.today + cat) % list.length];
    const fill = t => t.replace('{n}', st.name ? st.name + ', ' : '').replace(/\{s\}/g, s.streak).replace(/\{m\}/g, s.missed).replace(/\{a\}/g, s.away);
    return {cat, title: fill(v[0]), body: fill(v[1])};
  }

  /* ---------- kab dikhana hai ---------- */
  function should(st, now, force) {
    const s = status(st, now); if (s.done && !force) return null;
    const cur = s.hour * 60 + s.min, qa = mins(st.quiet[0]), qb = mins(st.quiet[1]);
    const quiet = qa > qb ? (cur >= qa || cur < qb) : (cur >= qa && cur < qb);          // raat ko chain se sone do
    if (force) return {s, n: 0};
    if (!st.on || quiet) return null;
    const n = st.shownDay === s.today ? st.shownN : 0; if (n >= st.max) return null;
    const at = mins(st.at);
    if (n === 0 && cur < at) return null;                                              // pehla yaad: aapke chune waqt par
    if (n === 1 && !(s.streak >= 1 && cur >= Math.max(at + 120, 21 * 60))) return null; // doosra sirf streak bachane ke liye, shaam ko
    return {s, n};
  }
  async function show(reg, st, m, s) {
    await reg.showNotification(m.title, {body: m.body, icon: 'icon-192.png', badge: 'icon-192.png', tag: 'aarya-daily', renotify: false,
      vibrate: [90, 40, 90], data: {url: './index.html'}, actions: [{action: 'open', title: 'Practice karo'}]});
    st.shownN = (st.shownDay === s.today ? st.shownN : 0) + 1; st.shownDay = s.today; await save(st);
  }
  /* page ya service worker dono yahi chalate hain. force = server push ya test */
  async function tick(reg, force, now) {
    const st = await load(), r = should(st, now, force); if (!r) return false;
    await show(reg, st, message(st, r.s), r.s); return true;
  }

  /* ---------- aaj ki practice hui ---------- */
  function practice(st, now) {
    const before = status(st, now), first = !before.done;
    if (first) st.days.push(before.today);
    st.days = [...new Set(st.days)].sort();
    const s = status(st, now); st.best = Math.max(st.best, s.streak);
    return {first, streak: s.streak, best: st.best, milestone: first && MILESTONES.indexOf(s.streak) >= 0, missed: first ? before.missed : 0, away: before.away};
  }

  g.AaryaNotify = {load, save, status, message, should, show, tick, practice, ymd, MILESTONES};
})(typeof self !== 'undefined' ? self : globalThis);
