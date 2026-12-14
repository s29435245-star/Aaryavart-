/* =====================================================================
   Aaryavart  |  config.js   -   SAARI SETTINGS EK HI JAGAH
   Kuch badalna ho (key, model, awaaz, camera, din) to sirf yahi file kholo, value badlo, Commit karo.
   Quotes ' ' aur commas , ko mat chhedna. Is file mein galti ho to app apni default settings se khulti hai.
   Ye file app.js ke saath ek hi folder mein rakhni hai.
   ===================================================================== */
export const CONFIG = {

  /* ---------- 1. API KEYS (quotes ke andar, aage peeche space nahi) ---------- */
  keys: {
    gemini: 'YAHAN_APNI_API_KEY_DALO',   // Bhai yahan Gemini ki key daal do       (aistudio.google.com)    chat, quiz, read
    eleven: 'YAHAN_ELEVENLABS_KEY',       // Bhai yahan ElevenLabs ki key daal do   (elevenlabs.io)          Call ki Awaaz 1
    sarvam: 'YAHAN_SARVAM_KEY',           // Bhai yahan Sarvam AI ki key daal do    (dashboard.sarvam.ai)    Call ki Awaaz 2
    google: 'YAHAN_GOOGLE_TTS_KEY'        // Bhai yahan Google voice ki key daal do (Google Cloud, Text-to-Speech API)  Call ki Awaaz 3
  },
  /* Awaaz ka order: 1 -> 2 -> 3 -> Chrome ki awaaz. Pehli ki limit khatam to apne aap agli, aur har kuch ghante baad pehli ko dobara aazmaya jata hai. */

  /* ---------- 2. MODELS ---------- */
  models: {
    gemini: ['gemini-3.5-flash-lite', 'gemini-3.1-flash-lite', 'gemini-3.8-flash'],   // teeno ek saath, jo pehle bole wahi jawab
    eleven: 'eleven_multilingual_v2'                                                  // sabse natural. Credits bachane ho to 'eleven_flash_v2_5'
  },

  /* ---------- 3. AWAAZEN (female) ---------- */
  voices: {
    elevenIds: ['EXAVITQu4vr4xnSDxMaL', 'XrExE9yKIg1WjnnlVkGX', 'Xb7hH8MSUJpSbSDYk0k2', '21m00Tcm4TlvDq8ikWAM'],   // Sarah, Matilda, Alice, Rachel (pehli na chale to agli)
    sarvam: {model: 'bulbul:v3', speaker: 'priya', lang: 'en-IN'},
    google: {languageCode: 'en-IN', name: 'en-IN-Neural2-A'}                                                      // en-IN-Neural2-D bhi female hai
  },

  /* ---------- 4. 3D CHANDANI AUR CAMERA ---------- */
  avatar: {
    files: ['chandani.glb', 'model (2).glb', 'model__2_.glb'],        // jo naam mile wahi chalega
    roomFiles: ['room.glb', 'apartment-room-v2-lod0.glb'],
    version: 'v1'                                                       // nayi .glb daalo to 'v2' kar do, purani saved file hat jayegi
  },
  camera: {fov: 30, dist: 2.0, height: 1.5, look: 1.42},                // dist badhao = Chandani aur door
  stand: {x: 0.55, z: 0.2},              ¹                               // room mein kahan khadi hai (x: left-right, z: aage-peeche)

  /* ---------- 5. BHASHA AUR PADHAI ---------- */
  language: {
    startHindiPercent: 40,        // pehle din kitni Hindi
    hindiTillDay: 30,             // itne din mein Hindi dheere dheere 0 (phir poori English)
    englishTillDay: 60,           // iske baad medium aur mushkil shabd
    hinglishGreetingDays: 15      // itne din tak pehla swagat Hinglish mein
  },
  learning: {
    passMark: 10,                 // chapter complete karne ke liye 15 mein se sahi jawab
    levels: ['Level 1: Aasan', 'Level 2: Thoda mushkil', 'Level 3: Challenge']
  },

  /* ---------- 6. FEATURES ---------- */
  features: {
    canSee: true,                 // true = Chandani call mein camera se dekh sakti hai
    bargeIn: false                // true sirf earphone ke saath (speaker mein wo apni awaaz sun leti hai)
  }
};
