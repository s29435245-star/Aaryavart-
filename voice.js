/* ==========================================================
   Aaryavart  |  voice.js
   1) humanize(): jawab ko insaan jaisa bolne layak banata hai: ruk ruk kar, narm, kabhi kabhi "Hmm / Ohh / Aah" jaisi aawaz,
      "haha" nahi (uski jagah narm saans), chillana nahi.
   2) Awaaz 2 (Sarvam AI) aur Awaaz 3 (Google Cloud Text-to-Speech). Awaaz 1 (ElevenLabs) app.js mein hai.
   Har awaaz function {audio, track} deta hai, ya error jisme .wait = kitni der baad dobara aazmana hai (milli second).
   ========================================================== */
const MIN = 6e4, HR = 36e5;
const fail = (msg, wait) => Object.assign(new Error(msg), {wait});
const b64 = s => {const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u.buffer};
const esc = t => t.replace(/[&<>"]/g, c => ({'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;'}[c]));

/* ---------- 1. insaan jaisi boli ---------- */
const FILL = {                                    // feeling ke hisaab se narm aawaz (kabhi kabhi, har baar nahi)
  calm:['Hmm, ', 'Okay... ', 'Alright, '], happy:['Ahh, ', 'Ohh, '], excited:['Ohh! ', 'Ahh, '], impressed:['Ohh... ', 'Ahh, '],
  concerned:['Hmm... ', 'Aah, '], empathy:['Aah, ', 'Hmm, '], serious:['Okay. ', 'Now, '], annoyed:['Hmm. ', 'Okay. '], laugh:['Ahh, ']};
const hist = {n:0, lastFill:-9, lastWord:''};
export function humanize(text, emo){
  let t = String(text).replace(/\s+/g, ' ').trim(); if (!t) return t;
  t = t.replace(/\b(?:ha[\s-]?){2,}h?a?\b|\bhe(?:he)+\b/gi, 'Ahh,');                              // "haha" ki jagah narm saans
  if (emo !== 'excited') t = t.replace(/!+/g, '.');                                              // chillana nahi
  hist.n++;
  const own = /^(hmm+|oh+|ah+|aah+|ahh+|okay|alright|well|now)\b/i.test(t);
  if (!own && FILL[emo] && t.length > 30 && hist.n - hist.lastFill >= 3){                       // 3 jawab mein ek baar, aur wahi shabd dobara nahi
    const opts = FILL[emo].filter(f => f !== hist.lastWord), f = opts[Math.floor(Math.random() * opts.length)] || FILL[emo][0];
    hist.lastFill = hist.n; hist.lastWord = f;
    t = f + (/, $/.test(f) && !/^I\b/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
  }
  let pauses = 0;                                                                                // viram: vakya ke beech, zyada nahi (max 3)
  t = t.replace(/([.?])\s+(?=[A-Za-z])/g, (m, p) => ++pauses <= 3 ? `${p} [[${p === '?' ? 450 : 380}]] ` : m);
  return t;
}
export const forEleven = t => t.replace(/\s*\[\[(\d+)\]\]\s*/g, (m, ms) => ` <break time="${(ms / 1000).toFixed(2)}s" /> `);
export const forPlain = t => t.replace(/\s*\[\[\d+\]\]\s*/g, ' ').replace(/\s+/g, ' ').trim();
const ssml = (t, emo) => {                                                                       // Google ke liye: halki aawaz, muskurahat mein thoda oonchi
  const pitch = {happy:1.5, laugh:1.5, impressed:1.5, excited:2, concerned:-1, empathy:-.5, serious:-1, annoyed:-1}[emo] || 0, rate = {excited:100, happy:95, serious:92}[emo] || 90;
  return `<speak><prosody rate="${rate}%" pitch="${pitch}st">${esc(t).replace(/\[\[(\d+)\]\]/g, '<break time="$1ms"/>')}</prosody></speak>`;
};

/* ---------- 2. Awaaz 2: Sarvam AI (Bulbul). Hindi + English milakar bolne mein bahut achhi ---------- */
export async function sarvamTTS(text, emo, key, cfg){
  const pace = {calm:.9, happy:.95, excited:1, concerned:.88, serious:.9, empathy:.86, laugh:.93, annoyed:.9, impressed:.95}[emo] || .9;
  const r = await fetch('https://api.sarvam.ai/text-to-speech', {method:'POST', headers:{'api-subscription-key':key, 'Content-Type':'application/json'},
    body:JSON.stringify({text:text.slice(0, 2500), language_code:cfg.lang, model:cfg.model, speaker:cfg.speaker, pace, speech_sample_rate:24000})});
  if (!r.ok) throw fail('Sarvam voice ' + r.status, r.status === 429 ? 30 * MIN : r.status === 403 ? 24 * HR : r.status >= 500 ? 3 * MIN : 6 * HR);
  const j = await r.json(); if (!j.audios?.[0]) throw fail('Sarvam voice empty', 3 * MIN);
  return {audio:b64(j.audios[0]), track:null};
}

/* ---------- 3. Awaaz 3: Google Cloud Text-to-Speech ---------- */
export async function googleTTS(text, emo, key, cfg){
  const r = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize?key=' + encodeURIComponent(key), {method:'POST', headers:{'Content-Type':'application/json'},
    body:JSON.stringify({input:{ssml:ssml(text, emo)}, voice:{languageCode:cfg.languageCode, name:cfg.name}, audioConfig:{audioEncoding:'MP3'}})});
  if (!r.ok) throw fail('Google voice ' + r.status, r.status === 429 ? 6 * HR : r.status >= 500 ? 3 * MIN : 24 * HR);
  const j = await r.json(); if (!j.audioContent) throw fail('Google voice empty', 3 * MIN);
  return {audio:b64(j.audioContent), track:null};
}
