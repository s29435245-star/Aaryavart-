/* ==========================================================
   Aaryavart  |  modelcache.js
   3D model files ek baar download hoti hain, phir phone mein
   (IndexedDB) hamesha ke liye save rehti hain. Agli baar turant.
   ========================================================== */
const open = () => new Promise((ok, no) => {
  const r = indexedDB.open('aarya', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('f');
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
const tx = async (mode, fn) => {
  const d = await open();
  return new Promise((ok, no) => {const t = d.transaction('f', mode), q = fn(t.objectStore('f')); t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error)});
};
const valid = b => b && b.byteLength > 1000 && new TextDecoder().decode(new Uint8Array(b, 0, 4)) === 'glTF';

export const get = k => tx('readonly', s => s.get(k)).catch(() => null);
export const put = (k, v) => tx('readwrite', s => s.put(v, k));
export const del = k => tx('readwrite', s => s.delete(k)).catch(() => {});

/* Browser ko bolo: ye data mat hatana (storage kam hone par bhi) */
export const persist = async () => {try{return !!(await navigator.storage?.persist?.())}catch{return false}};

/* Naya model daalna ho to app.js mein MODEL_VERSION badal do, purani saved file hat jayegi */
export async function ensureVersion(v){
  if ((await get('ver')) !== v){await del('avatar'); await del('room'); await put('ver', v)}
}

/* Pehle saved file, nahi to server se ek baar download karke save */
export async function getFile(key, names){
  const hit = await get(key);
  if (valid(hit)) return hit;
  if (hit) await del(key);                                  // kharab file ho to hata do
  for (const n of names){
    try{
      const r = await fetch(n); if (!r.ok) continue;
      const b = await r.arrayBuffer(); if (!valid(b)) continue;
      await put(key, b).catch(() => {}); return b;
    }catch{}
  }
  return null;
}
