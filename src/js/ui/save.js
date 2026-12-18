// Persistent save: settings, quiz result, records (contract "Save (UI)"), achievements, tutorial flag,
// the run checkpoint (resume) and small UI flags. v2 key; settings and the quiz result carry over from v1 once.
import { ELEMENTS } from '../contract.js';

const SAVE_KEY = 'rune-caster.save.v2';
const V1_KEY = 'rune-caster.save.v1';

export const DEFAULT_SETTINGS = Object.freeze({
  sfx: 0.8, music: 0.6, haptics: true, lefty: false, reduceMotion: false, alwaysIntent: false, textSize: 'normal',
});

function blankRecords() {
  return {
    duels: 0, wins: 0, bestCombo: 0, parries: 0, bestTime: 0,
    runs: 0, runWins: 0, bestFloor: 0, ascensionUnlocked: 0, bestRunTime: 0,
    perfectReflects: 0, perfectInterrupts: 0, relicsFound: 0, dailyWins: 0, dailyPlayed: 0,
    daily: null, // {date: 'YYYYMMDD', result: {won, floor, duel, time, element, accuracy}}
    perElement: {}, // el → {runs, wins, bestFloor}
  };
}

function blank() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    quiz: null, // {top, runnerUp, reasons, scores, at}
    records: blankRecords(),
    achievements: {}, // id → true (or unlock time)
    tutorialDone: false,
    lastElement: null,
    lastAscension: 0,
    easy: null, // 견습 모드 preference (null = not chosen yet: suggested ON for the first run)
    hintSeen: false,
    sigilUses: {}, // shape → successful casts (dotted sigil help for the first 3)
    run: null, // checkpoint of the run in progress: {mode, element, ascension, seed, cp, at}
  };
}

function read(key) {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; }
}
function write(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; }
}

function clamp01(v, d) { const n = Number(v); return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : d; }
const bool = (v, d) => (v === undefined ? d : !!v);
const num = (v, max = 1e9) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.min(max, n) : 0; };

/** Validates whatever is in storage (it may be old or hand-edited) and merges it over defaults. */
export function sanitize(raw) {
  const b = blank();
  if (!raw || typeof raw !== 'object') return b;
  const s = raw.settings || {};
  b.settings = {
    sfx: clamp01(s.sfx, b.settings.sfx), music: clamp01(s.music, b.settings.music),
    haptics: bool(s.haptics, true), lefty: bool(s.lefty, false), reduceMotion: bool(s.reduceMotion, false),
    alwaysIntent: bool(s.alwaysIntent, false), textSize: s.textSize === 'large' ? 'large' : 'normal',
  };
  if (raw.quiz && typeof raw.quiz.top === 'string') b.quiz = raw.quiz;
  const r = raw.records || {};
  for (const k of Object.keys(b.records)) if (typeof b.records[k] === 'number') b.records[k] = num(r[k]);
  b.records.ascensionUnlocked = Math.min(5, Math.floor(b.records.ascensionUnlocked));
  if (r.daily && typeof r.daily === 'object' && /^\d{8}$/.test(String(r.daily.date))) {
    const res = r.daily.result && typeof r.daily.result === 'object' ? r.daily.result : null;
    b.records.daily = { date: String(r.daily.date), result: res ? { won: !!res.won, floor: num(res.floor, 3), duel: num(res.duel, 4),
      time: num(res.time), element: typeof res.element === 'string' ? res.element : null, accuracy: num(res.accuracy, 1), pending: !!res.pending } : null };
  }
  if (r.perElement && typeof r.perElement === 'object') {
    for (const el of ELEMENTS) {
      const p = r.perElement[el];
      if (p && typeof p === 'object') b.records.perElement[el] = { runs: num(p.runs), wins: num(p.wins), bestFloor: num(p.bestFloor, 3) };
    }
  }
  if (raw.achievements && typeof raw.achievements === 'object') {
    for (const [k, v] of Object.entries(raw.achievements)) if (/^[\w.-]{1,40}$/.test(k) && v) b.achievements[k] = typeof v === 'number' ? v : true;
  }
  b.tutorialDone = !!raw.tutorialDone;
  if (typeof raw.lastElement === 'string' && ELEMENTS.includes(raw.lastElement)) b.lastElement = raw.lastElement;
  b.lastAscension = Math.min(5, Math.floor(num(raw.lastAscension)));
  b.easy = raw.easy == null ? null : !!raw.easy;
  b.hintSeen = !!raw.hintSeen;
  if (raw.sigilUses && typeof raw.sigilUses === 'object') {
    for (const [k, v] of Object.entries(raw.sigilUses)) { const n = Number(v); if (/^[a-z]+$/.test(k) && Number.isFinite(n) && n >= 0) b.sigilUses[k] = Math.min(99, n); }
  }
  const run = raw.run;
  if (run && typeof run === 'object' && run.cp && typeof run.cp === 'object' && ELEMENTS.includes(run.element) && (run.mode === 'run' || run.mode === 'daily')) {
    b.run = { mode: run.mode, element: run.element, ascension: Math.min(5, Math.floor(num(run.ascension))), seed: num(run.seed), easy: !!run.easy, cp: run.cp, at: num(run.at), date: run.date || null, ui: run.ui && typeof run.ui === 'object' ? run.ui : null };
  }
  return b;
}

/** Local date as YYYYMMDD (daily seed). */
export function todayKey(d = new Date()) {
  return `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
}

export function createSave() {
  let raw = read(SAVE_KEY);
  if (!raw) { const old = read(V1_KEY); if (old) raw = { settings: old.settings, quiz: old.quiz, lastElement: old.lastElement }; }
  const data = sanitize(raw);
  let timer = 0;
  const api = {
    data,
    flush() { clearTimeout(timer); timer = 0; write(SAVE_KEY, data); },
    commit() { if (!timer) timer = setTimeout(() => api.flush(), 250); },
    setSetting(k, v) { data.settings[k] = v; api.flush(); },
    /** A single duel (practice / M1). Practice never touches the run records. */
    recordDuel(stats, won) {
      const r = data.records;
      r.duels++; if (won) r.wins++;
      r.bestCombo = Math.max(r.bestCombo, stats.bestCombo || 0);
      r.parries += stats.parries || 0;
      if (won && stats.time && (!r.bestTime || stats.time < r.bestTime)) r.bestTime = stats.time;
      api.flush();
    },
    /**
     * End of a run (mode 'run' | 'daily'). summary = {won, floor, duel, time, accuracy, bestCombo, parries,
     * perfectReflects, perfectInterrupts, relics:[id], element, ascension, duelsWon}.
     */
    recordRun(mode, s) {
      const r = data.records;
      r.runs++; if (s.won) r.runWins++;
      const floor = s.won ? 3 : Math.max(1, s.floor || 1);
      r.bestFloor = Math.max(r.bestFloor, floor);
      r.duels += (s.duelsWon || 0) + (s.won ? 0 : 1); r.wins += s.duelsWon || 0;
      r.bestCombo = Math.max(r.bestCombo, s.bestCombo || 0);
      r.parries += s.parries || 0; r.perfectReflects += s.perfectReflects || 0; r.perfectInterrupts += s.perfectInterrupts || 0;
      r.relicsFound += (s.relics || []).length;
      if (s.won && s.time && (!r.bestRunTime || s.time < r.bestRunTime)) r.bestRunTime = s.time;
      if (s.won && mode === 'run') r.ascensionUnlocked = Math.min(5, Math.max(r.ascensionUnlocked, (s.ascension || 0) + 1));
      if (s.element) {
        const p = r.perElement[s.element] || (r.perElement[s.element] = { runs: 0, wins: 0, bestFloor: 0 });
        p.runs++; if (s.won) p.wins++; p.bestFloor = Math.max(p.bestFloor, floor);
      }
      if (mode === 'daily') {
        r.dailyPlayed++; if (s.won) r.dailyWins++;
        r.daily = { date: s.date || todayKey(), result: { won: !!s.won, floor, duel: s.duel || 1, time: s.time || 0, element: s.element || null, accuracy: s.accuracy || 0 } };
      }
      data.run = null;
      api.flush();
    },
    /** Marks today's daily as started (one attempt per day, even if the app is closed mid-run). */
    startDaily(element) {
      data.records.daily = { date: todayKey(), result: { won: false, floor: 1, duel: 1, time: 0, element, accuracy: 0, pending: true } };
      api.flush();
    },
    dailyDone() { const d = data.records.daily; return !!(d && d.date === todayKey()); },
    unlock(id) { if (data.achievements[id]) return false; data.achievements[id] = Date.now(); api.commit(); return true; },
    reset() {
      const fresh = blank();
      fresh.settings = { ...data.settings };
      Object.keys(data).forEach((k) => delete data[k]);
      Object.assign(data, fresh);
      api.flush();
    },
  };
  return api;
}
