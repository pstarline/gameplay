// Persistent save: settings, quiz result, duel records, first-duel hint flag.
// v2 key; settings and the quiz result carry over from the v1 save once.
const SAVE_KEY = 'rune-caster.save.v2';
const V1_KEY = 'rune-caster.save.v1';

export const DEFAULT_SETTINGS = Object.freeze({ sfx: 0.8, music: 0.6, haptics: true, lefty: false, reduceMotion: false, alwaysIntent: false });

function blank() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    quiz: null, // {top, runnerUp, reasons, scores, at}
    records: { duels: 0, wins: 0, bestCombo: 0, parries: 0, bestTime: 0 },
    lastElement: null,
    hintSeen: false,
    sigilUses: {}, // shape → successful casts (dotted sigil help for the first 3)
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

/** Validates whatever is in storage (it may be old or hand-edited) and merges it over defaults. */
export function sanitize(raw) {
  const b = blank();
  if (!raw || typeof raw !== 'object') return b;
  const s = raw.settings || {};
  b.settings = {
    sfx: clamp01(s.sfx, b.settings.sfx), music: clamp01(s.music, b.settings.music),
    haptics: bool(s.haptics, true), lefty: bool(s.lefty, false), reduceMotion: bool(s.reduceMotion, false),
    alwaysIntent: bool(s.alwaysIntent, false),
  };
  if (raw.quiz && typeof raw.quiz.top === 'string') b.quiz = raw.quiz;
  const r = raw.records || {};
  for (const k of Object.keys(b.records)) { const n = Number(r[k]); if (Number.isFinite(n) && n >= 0) b.records[k] = n; }
  if (typeof raw.lastElement === 'string') b.lastElement = raw.lastElement;
  b.hintSeen = !!raw.hintSeen;
  if (raw.sigilUses && typeof raw.sigilUses === 'object') {
    for (const [k, v] of Object.entries(raw.sigilUses)) { const n = Number(v); if (/^[a-z]+$/.test(k) && Number.isFinite(n) && n >= 0) b.sigilUses[k] = Math.min(99, n); }
  }
  return b;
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
    recordDuel(stats, won) {
      const r = data.records;
      r.duels++; if (won) r.wins++;
      r.bestCombo = Math.max(r.bestCombo, stats.bestCombo || 0);
      r.parries += stats.parries || 0;
      if (won && stats.time && (!r.bestTime || stats.time < r.bestTime)) r.bestTime = stats.time;
      api.flush();
    },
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
