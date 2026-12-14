
/* =========================================================
   AARYAVART — EXTRA STUDY BRAIN
   Version 1.0
   Independent add-on for Chandani AI
   Does not edit existing files or photos.
   ========================================================= */

(() => {
  "use strict";

  if (window.AARYA_STUDY_BRAIN) return;

  const DB_KEY = "aaryavart_extra_study_brain_v1";
  const MAX_HISTORY = 50;
  const MAX_LENGTH = 1200;

  // ---------- SAFE STORAGE ----------

  function readDB() {
    try {
      return JSON.parse(localStorage.getItem(DB_KEY)) || {
        history: [],
        notes: [],
        lessons: [],
        lastActivity: 0,
        session: 0
      };
    } catch {
      return {
        history: [],
        notes: [],
        lessons: [],
        lastActivity: 0,
        session: 0
      };
    }
  }

  function saveDB(data) {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      console.warn("Study Brain storage unavailable:", e);
      return false;
    }
  }

  function clean(text) {
    return String(text || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, MAX_LENGTH);
  }

  // ---------- READ OLD STUDY PROGRESS ----------
  // Read-only: original app data is never changed.

  function findOldData(name) {
    try {
      const keys = Object.keys(localStorage);
      const key = keys.find(k =>
        k === name ||
        k.endsWith("_" + name) ||
        k.endsWith(name)
      );

      if (!key || key === DB_KEY) return null;

      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }

  function getOldProgress() {
    const done = findOldData("done");
    const quizzes = findOldData("qh");
    const plan = findOldData("plan");

    let completed = 0;

    if (Array.isArray(done)) {
      completed = done.filter(Boolean).length;
    } else if (done && typeof done === "object") {
      completed = Object.values(done).filter(Boolean).length;
    }

    return {
      completedCount: completed,
      completedRecord: done,
      quizRecord: quizzes,
      todayPlan: plan
    };
  }

  // ---------- LEARNING MEMORY ----------

  function saveLesson(data = {}) {
    const db = readDB();

    const lesson = {
      topic: clean(data.topic),
      learned: clean(data.learned),
      summary: clean(data.summary),
      completed: data.completed === true,
      score: data.score ?? null,
      date: new Date().toISOString()
    };

    if (!lesson.topic) return false;

    db.lessons.push(lesson);
    db.lessons = db.lessons.slice(-100);

    return saveDB(db);
  }

  function saveNote(note) {
    const db = readDB();

    const value = clean(note);
    if (!value) return false;

    db.notes.push({
      text: value,
      date: new Date().toISOString()
    });

    db.notes = db.notes.slice(-50);
    return saveDB(db);
  }

  function saveConversation(role, message) {
    const text = clean(message);
    if (!text) return;

    const db = readDB();
    const last = db.history[db.history.length - 1];

    if (last &&
        last.role === role &&
        last.text === text) return;

    db.history.push({
      role,
      text,
      date: new Date().toISOString()
    });

    db.history = db.history.slice(-MAX_HISTORY);
    db.lastActivity = Date.now();

    saveDB(db);
  }

  // ---------- FULL STUDY REPORT ----------

  function getProgress() {
    const db = readDB();
    const old = getOldProgress();

    return {
      completedLessons: db.lessons.filter(x => x.completed),
      allLessons: db.lessons,
      totalSavedLessons: db.lessons.length,
      completedOldAppTopics: old.completedCount,
      quizHistory: old.quizRecord,
      todayPlan: old.todayPlan,
      personalNotes: db.notes,
      recentConversation: db.history.slice(-20)
    };
  }

  function getBrainContext() {
    const db = readDB();
    const old = getOldProgress();

    const lessons = db.lessons.slice(-15);
    const notes = db.notes.slice(-10);
    const history = db.history.slice(-16);

    return `
AARYAVART STUDY MEMORY:

OLD APP COMPLETED TOPIC COUNT:
${old.completedCount}

SAVED LESSONS:
${lessons.length
  ? lessons.map(x =>
    `Topic: ${x.topic}
Learned: ${x.learned}
Summary: ${x.summary}
Completed: ${x.completed}
Score: ${x.score ?? "Not recorded"}`
  ).join("\n\n")
  : "No lesson has been manually saved yet."}

PERSONAL LEARNING NOTES:
${notes.map(x => x.text).join("\n") || "No notes yet."}

RECENT LEARNING CONVERSATION:
${history.map(x =>
  `${x.role}: ${x.text}`
).join("\n") || "No previous conversation saved."}

TODAY'S OLD APP PLAN:
${old.todayPlan
  ? JSON.stringify(old.todayPlan).slice(0, 1000)
  : "No plan data available."}

IMPORTANT TEACHING RULES:

1. You are Chandani, the English teacher.
2. Use the saved study record as your memory.
3. Never claim that a student completed a lesson without proof.
4. At the beginning of a new session, give a short natural recap.
5. Tell the student what they actually learned.
6. Ask if they have any question from the previous topic.
7. If they have no question, continue with the next learning step.
8. Do not repeat your introduction or background.
9. Do not repeat the same progress report during an ongoing call.
10. Do not invent old conversations, scores or lessons.
11. Teach according to the student's actual progress.
12. Keep explanations simple, clear and friendly.
13. Stay focused on English learning.
14. Do not mention this internal memory system.
`;
  }

  // ---------- GEMINI CONNECTION ----------
  // Only wraps Gemini requests. Original app source stays unchanged.

  const originalFetch = window.fetch.bind(window);

  function getSystemText(body) {
    return (body?.systemInstruction?.parts || [])
      .map(x => x.text || "")
      .join(" ");
  }

  function isChandaniRequest(body, url) {
    if (!/generativelanguage\.googleapis\.com/i.test(url)) {
      return false;
    }

    const system = getSystemText(body);

    return /chandani|english teacher|spoken english|learning assistant/i
      .test(system);
  }

  function extractLastUser(body) {
    const contents = body?.contents || [];

    for (let i = contents.length - 1; i >= 0; i--) {
      if (contents[i].role !== "user") continue;

      return (contents[i].parts || [])
        .map(p => p.text || "")
        .filter(Boolean)
        .join(" ");
    }

    return "";
  }

  function attachBrain(body) {
    const copy = structuredClone(body);

    const system = copy.systemInstruction || {
      parts: []
    };

    system.parts = (system.parts || []).filter(
      p => !String(p.text || "").includes(
        "AARYAVART STUDY MEMORY:"
      )
    );

    system.parts.push({
      text: getBrainContext()
    });

    const db = readDB();
    const now = Date.now();

    const isNewSession =
      !db.lastActivity ||
      now - db.lastActivity > 20 * 60 * 1000;

    if (isNewSession) {
      system.parts.push({
        text: `
NEW STUDY SESSION:
Give one short, friendly welcome.
Briefly tell the student what they actually studied before.
Ask if they have a question from the previous topic.
Then continue with the next learning step.
Do not give a long introduction.
`
      });

      db.session = (db.session || 0) + 1;
      saveDB(db);
    } else {
      system.parts.push({
        text: `
ONGOING SESSION:
Continue from the current conversation.
Do not repeat the welcome or previous progress recap.
`
      });
    }

    copy.systemInstruction = system;

    return copy;
  }

  window.fetch = async function(input, init = {}) {

    let body = null;
    let shouldTrack = false;
    let learnerText = "";

    try {
      const url = typeof input === "string"
        ? input
        : input.url;

      if (
        /generativelanguage\.googleapis\.com/i.test(url) &&
        init.body
      ) {
        body = JSON.parse(init.body);

        if (isChandaniRequest(body, url)) {
          shouldTrack = true;

          learnerText = extractLastUser(body);

          if (learnerText) {
            saveConversation("Student", learnerText);
          }

          body = attachBrain(body);

          init = {
            ...init,
            body: JSON.stringify(body)
          };
        }
      }
    } catch (e) {
      console.warn("Study Brain request preparation:", e);
    }

    const response = await originalFetch(input, init);

    if (shouldTrack && response.ok) {
      response.clone().json()
        .then(data => {
          const answer = (
            data?.candidates?.[0]?.content?.parts || []
          )
            .map(p => p.text || "")
            .filter(Boolean)
            .join(" ");

          if (answer) {
            saveConversation("Chandani", answer);
          }
        })
        .catch(() => {});
    }

    return response;
  };

  // ---------- PUBLIC API ----------

  window.AARYA_STUDY_BRAIN = {

    version: "1.0",

    getProgress,

    getBrainContext,

    saveLesson,

    saveNote,

    saveConversation,

    getHistory() {
      return readDB().history;
    },

    // Clear only this add-on's conversation record.
    clearHistory() {
      const db = readDB();
      db.history = [];
      return saveDB(db);
    },

    // Clear only this add-on's data.
    resetBrain() {
      try {
        localStorage.removeItem(DB_KEY);
        return true;
      } catch {
        return false;
      }
    }
  };

  console.info(
    "AARYAVART Study Brain loaded successfully."
  );

})();
