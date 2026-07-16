/* =========================================================================
   betterjoshua — app.js
   -------------------------------------------------------------------------
   This is the shared "brain" of the site. Every page loads this file
   before its own inline <script>, so any function defined here (e.g.
   getEntry, saveEntry, computeScore) is available on every page.

   HOW DATA IS STORED
   -------------------------------------------------------------------------
   There is no backend/server — everything lives in the browser's
   localStorage, under a couple of keys (see CONFIG below). That means:
     - Data is per-browser, per-device. It will NOT sync between your
       phone and your laptop automatically.
     - Clearing your browser data / using private browsing will erase it.
     - Use Settings → "Export data" regularly to back up a JSON file,
       and "Import data" to restore it (or move it to another device).
   This keeps the site a plain static site (perfect for Netlify), with
   zero setup. If you outgrow it later, everything reads/writes through
   the functions below, so swapping localStorage for a real database
   later only means editing THIS file, not every page.

   DATA SHAPE
   -------------------------------------------------------------------------
   entries = {
     "2026-07-09": {
       sleep:    { hours: 7.5, quality: 4 },       // quality is 1-5
       exercise: { did: true, type: "Run", minutes: 30, notes: "" },
       mood:     7,                                  // 1-10
       habits:   { "water": true, "read": false },   // habit id -> done?
       activities: "Walked the dog, tidied the garage",
       notes:    "Free-write diary text for the day...",
       photos:   [ { id, dataUrl, caption } ]
     },
     ...
   }
   ========================================================================= */


/* -------------------------------------------------------------------------
   1. CONFIG — edit these to change defaults
   ------------------------------------------------------------------------- */
const CONFIG = {
  storageKeyEntries: 'betterjoshua:entries:v1',
  storageKeyHabits:  'betterjoshua:habits:v1',

  // The habit list shown on Day 1, before the user customises it on the
  // Settings page. Each habit needs a unique id (lowercase, no spaces).
  defaultHabits: [
    { id: 'water',    name: 'Drank enough water' },
    { id: 'read',     name: 'Read' },
    { id: 'meditate', name: 'Meditated' },
    { id: 'nojunk',   name: 'No junk food' },
    { id: 'journal',  name: 'Journaled' },
  ],

  // How much each area contributes to the 0-100 daily colour score.
  // These four weights should add up to 100.
  scoreWeights: {
    mood: 40,      // out of a 1-10 mood rating
    habits: 30,    // out of % of habits completed
    sleep: 20,     // out of a 1-5 sleep quality rating
    exercise: 10,  // flat bonus if you logged exercise
  },
};


/* -------------------------------------------------------------------------
   2. STORAGE HELPERS
   ------------------------------------------------------------------------- */

/** Read the full entries object ({ "YYYY-MM-DD": {...} }) from storage. */
function loadAllEntries() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKeyEntries);
    return raw ? JSON.parse(raw) : {};
  } catch (e) {
    console.error('betterjoshua: could not read entries, resetting.', e);
    return {};
  }
}

/** Overwrite the full entries object in storage. */
function saveAllEntries(entries) {
  localStorage.setItem(CONFIG.storageKeyEntries, JSON.stringify(entries));
}

/** Get one day's entry (or null if nothing saved yet for that date). */
function getEntry(dateStr) {
  const entries = loadAllEntries();
  return entries[dateStr] || null;
}

/** Save/replace one day's entry. */
function saveEntry(dateStr, entry) {
  const entries = loadAllEntries();
  entries[dateStr] = entry;
  saveAllEntries(entries);
}

/** Read the habit list (falls back to CONFIG.defaultHabits the first time). */
function loadHabits() {
  try {
    const raw = localStorage.getItem(CONFIG.storageKeyHabits);
    return raw ? JSON.parse(raw) : CONFIG.defaultHabits.slice();
  } catch (e) {
    return CONFIG.defaultHabits.slice();
  }
}

/** Save the habit list. */
function saveHabits(habits) {
  localStorage.setItem(CONFIG.storageKeyHabits, JSON.stringify(habits));
}

/** Build a brand-new empty entry object for a day that has no data yet. */
function blankEntry() {
  return {
    sleep: { hours: null, quality: null },
    exercise: { did: false, type: '', minutes: null, notes: '' },
    mood: null,
    habits: {},
    activities: '',
    notes: '',
    photos: [],
  };
}


/* -------------------------------------------------------------------------
   3. SCORE + COLOUR LOGIC
   This is what powers the colour-score calendar. computeScore() turns one
   day's entry into a 0-100 number; getScoreColor() turns that number into
   a colour along the coral -> amber -> green gradient.
   ------------------------------------------------------------------------- */

/**
 * Returns a 0-100 score for a day, or null if the entry is empty/missing
 * (so we can draw an empty stamp on the calendar instead of a false 0).
 */
function computeScore(entry) {
  if (!entry) return null;

  const w = CONFIG.scoreWeights;
  let scored = 0;
  let possible = 0;

  if (typeof entry.mood === 'number') {
    scored += (entry.mood / 10) * w.mood;
    possible += w.mood;
  }

  const habitEntries = Object.values(entry.habits || {});
  if (habitEntries.length > 0) {
    const done = habitEntries.filter(Boolean).length;
    scored += (done / habitEntries.length) * w.habits;
    possible += w.habits;
  }

  if (entry.sleep && typeof entry.sleep.quality === 'number') {
    scored += (entry.sleep.quality / 5) * w.sleep;
    possible += w.sleep;
  }

  if (entry.exercise && entry.exercise.did) {
    scored += w.exercise;
    possible += w.exercise;
  }

  // Nothing at all was filled in -> treat as "no entry", not a 0 score.
  if (possible === 0) return null;

  // Scale up to 0-100 based on what was actually filled in, so a day
  // where you only logged mood isn't unfairly dragged down.
  return Math.round((scored / possible) * 100);
}

/**
 * Turns a 0-100 score into a colour string, interpolating through
 * coral (low) -> amber (mid) -> green (high). Returns a hex-ish CSS
 * colour usable directly as a --stamp-color value.
 */
function getScoreColor(score) {
  if (score === null || score === undefined) return null;

  const coral = [226, 102, 90];   // low
  const amber = [232, 163, 61];   // mid
  const green = [124, 199, 155];  // high

  let from, to, t;
  if (score <= 50) {
    from = coral; to = amber; t = score / 50;
  } else {
    from = amber; to = green; t = (score - 50) / 50;
  }

  const mix = from.map((c, i) => Math.round(c + (to[i] - c) * t));
  return `rgb(${mix[0]}, ${mix[1]}, ${mix[2]})`;
}

/**
 * A tiny deterministic "randomness" so each calendar stamp gets a
 * consistent (not re-randomised on every reload) slight tilt — part of
 * the hand-stamped logbook look. Same date always gives the same tilt.
 */
function hashRotation(dateStr) {
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash << 5) - hash + dateStr.charCodeAt(i);
    hash |= 0;
  }
  const degrees = (hash % 300) / 100 - 1.5; // range roughly -1.5deg to +1.5deg
  return `${degrees.toFixed(2)}deg`;
}


/* -------------------------------------------------------------------------
   4. DATE HELPERS
   ------------------------------------------------------------------------- */

/** Today as "YYYY-MM-DD" in the browser's local timezone. */
function todayStr() {
  return toDateStr(new Date());
}

function toDateStr(d) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Human-friendly label, e.g. "Thursday, 9 July 2026". */
function friendlyDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

/** Read a query-string param, e.g. getParam('date'). */
function getParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}


/* -------------------------------------------------------------------------
   5. STREAKS + STATS (used on the Progress page)
   ------------------------------------------------------------------------- */

/**
 * Current streak = consecutive days up to today with a score at/above
 * `threshold`. Counts backwards from today until it hits a gap.
 */
function currentStreak(entries, threshold = 50) {
  let streak = 0;
  let cursor = new Date();
  while (true) {
    const ds = toDateStr(cursor);
    const score = computeScore(entries[ds]);
    if (score !== null && score >= threshold) {
      streak++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

/** Longest-ever streak of consecutive days scoring at/above `threshold`. */
function longestStreak(entries, threshold = 50) {
  const dates = Object.keys(entries).sort();
  if (dates.length === 0) return 0;
  let longest = 0, current = 0, prevDate = null;

  dates.forEach(ds => {
    const score = computeScore(entries[ds]);
    if (score === null || score < threshold) { current = 0; prevDate = ds; return; }
    const d = new Date(ds + 'T00:00:00');
    if (prevDate) {
      const prev = new Date(prevDate + 'T00:00:00');
      const diffDays = Math.round((d - prev) / 86400000);
      current = (diffDays === 1) ? current + 1 : 1;
    } else {
      current = 1;
    }
    longest = Math.max(longest, current);
    prevDate = ds;
  });
  return longest;
}

/** Average mood over the last N days that actually have a mood logged. */
function averageMood(entries, days = 30) {
  const vals = [];
  let cursor = new Date();
  for (let i = 0; i < days; i++) {
    const ds = toDateStr(cursor);
    const e = entries[ds];
    if (e && typeof e.mood === 'number') vals.push(e.mood);
    cursor.setDate(cursor.getDate() - 1);
  }
  if (vals.length === 0) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}


/* -------------------------------------------------------------------------
   6. EXPORT / IMPORT (Settings page uses these for backups)
   ------------------------------------------------------------------------- */

function exportAllData() {
  const payload = {
    exportedAt: new Date().toISOString(),
    entries: loadAllEntries(),
    habits: loadHabits(),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `betterjoshua-backup-${todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importAllData(file, onDone) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const payload = JSON.parse(reader.result);
      if (payload.entries) saveAllEntries(payload.entries);
      if (payload.habits) saveHabits(payload.habits);
      onDone(true);
    } catch (e) {
      console.error('betterjoshua: import failed', e);
      onDone(false);
    }
  };
  reader.readAsText(file);
}


/* -------------------------------------------------------------------------
   7. NAV ACTIVE-STATE
   Marks the current page's nav link as active. Each page's <body> should
   have data-page="today|calendar|progress|settings" and each nav link
   should have a matching data-nav="..." attribute.
   ------------------------------------------------------------------------- */
document.addEventListener('DOMContentLoaded', () => {
  const current = document.body.dataset.page;
  document.querySelectorAll('[data-nav]').forEach(link => {
    if (link.dataset.nav === current) link.classList.add('active');
  });
});
