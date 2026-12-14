/* ==========================================================
   Aaryavart  |  memory.js
   Chandani ki yaaddasht: chhota note (kam token), poori history nahi.
   - note: aapka naam, level, goal, baar baar hone wali galtiyan, kaun se topic hue
   - next: "pichhli baar hum kahan ruke the"
   Phone mein save (localStorage). Naya note Gemini 8 baaton ke baad ya session khatam hone par banata hai (sirf 1 model, sasta).
   ========================================================== */
const KEY = 'chandani_mem_v1';
const blank = () => ({note:'', name:'', covered:'', next:'', last:0, n:0, pend:0, recent:[]});
const load = () => {try{return {...blank(), ...JSON.parse(localStorage.getItem(KEY) || '{}')}}catch{return blank()}};
let M = load(), busy = false;
const save = () => {try{localStorage.setItem(KEY, JSON.stringify(M))}catch{}};
const ago = ms => {const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5); return d >= 1 ? d + (d === 1 ? ' day' : ' days') + ' ago' : h >= 1 ? h + ' hours ago' : ''};

export const mem = {
  get data(){return M},
  /* Chandani ke instructions mein judne wala chhota hissa (~150 token) */
  block(){
    if (!M.note) return '';
    const when = M.last ? ago(Date.now() - M.last) : '';
    return `\nYour private notes about this learner (use them naturally like a real teacher who remembers: mention at most one detail at a time, never recite or list them, and ask instead of assuming): ${M.note}${M.next ? ' Where you stopped: ' + M.next + '.' : ''}${when ? ' Last session: ' + when + '.' : ''}`;
  },
  /* har baat ke baad */
  turn(role, text){
    M.recent.push({r: role, t: String(text || '').slice(0, 200)}); if (M.recent.length > 8) M.recent.shift();
    M.pend++; M.last = Date.now(); save();
  },
  /* lautne par pehla message (Gemini ke bina, bilkul muft) */
  welcome(hi){
    if (!M.next || !M.last || Date.now() - M.last < 6 * 36e5) return '';
    const who = M.name ? ', ' + M.name : '', c = M.covered || (hi ? 'pichhla topic' : 'our last topic');
    return hi ? `Welcome back${who}! Mujhe lagta hai pichhli class mein aapne ${c} cover kar liya hoga aur achhe se samajh bhi gaye honge. Hum ${M.next} se aage badh sakte hain. Chaho to purani cheezein puchh lo, nahi to main aage continue karti hoon.`
              : `Welcome back${who}! I think you covered ${c} in the last class and understood it well. We can continue with ${M.next}. If you like, you can ask me about the older topics, otherwise I'll carry on from here.`;
  },


  /* note update: ask = app ka Gemini function; force = session khatam */
  async consolidate(ask, force){
    if (busy || M.pend < (force ? 3 : 8)) return; busy = true;
    const turns = M.recent.slice(-Math.min(M.pend, 8)).map(x => (x.r === 'u' ? 'Learner: ' : 'Teacher: ') + x.t).join('\n');
    try{
      const t = await ask("You keep a teacher's private notes about one English learner. Return only JSON.", [{role:'user', parts:[{text:
        `Old notes: ${M.note || '(none)'}\nNew conversation:\n${turns}\n\nUpdate the notes. JSON: {"note": string, max 90 words (learner's name, English level, goals, mistakes that repeat, topics covered, confidence or mood, what worked), "name": string or "", "covered": string, max 8 words, the last topic they finished, "next": string, max 10 words, what to teach next}. Keep only learning-related facts and the name, no private or sensitive details. Keep old facts that still matter, drop outdated ones.`}]}], true, true);
      const j = JSON.parse(t.replace(/```json|```/g, '').trim());
      if (typeof j.note === 'string' && j.note.trim()){M.note = j.note.trim().slice(0, 700); M.name = String(j.name || M.name || '').slice(0, 30); M.covered = String(j.covered || M.covered || '').slice(0, 80); M.next = String(j.next || '').slice(0, 100); M.pend = 0; M.n++; save()}
    }catch{} finally{busy = false}
  },
  forget(){M = blank(); save()}
};
