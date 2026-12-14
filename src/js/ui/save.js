// Persistent save (contract keys): settings, quiz result, codex, records + run checkpoint.
const SAVE_KEY = 'rune-caster.save.v1';
const RUN_KEY = 'rune-caster.run.v1';

export const DEFAULT_SETTINGS = Object.freeze({ sfx: 0.8, music: 0.6, haptics: true, lefty: false, reduceMotion: false, showPreview: true });

function blank() {
  return {
    settings: { ...DEFAULT_SETTINGS },
    quiz: null, // {top, runnerUp, reasons, scores, at}
    codex: { spells: [], enemies: [], reactions: [], combos: [] },
    records: { runs: 0, wins: 0, bestFloor: 0, bestRoom: 0, bestCombo: 0, bestTime: 0, bestAccuracy: 0, perfects: 0, kills: 0 },
    lastElement: null,
    tutorialDone: false,
  };
}

function read(key) {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : null; } catch { return null; }
}
function write(key, v) {
  try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch { return false; }
}

function clamp01(v, d) { const n = Number(v); return Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : d; }

/** Validates whatever is in storage (it may be old or hand-edited) and merges it over defaults. */
function sanitize(raw) {
  const b = blank();
  if (!raw || typeof raw !== 'object') return b;
  const s = raw.settings || {};
  b.settings = {
    sfx: clamp01(s.sfx, b.settings.sfx), music: clamp01(s.music, b.settings.music),
    haptics: s.haptics !== undefined ? !!s.haptics : true, lefty: !!s.lefty,
    reduceMotion: !!s.reduceMotion, showPreview: s.showPreview !== undefined ? !!s.showPreview : true,
  };
  if (raw.quiz && typeof raw.quiz.top === 'string') b.quiz = raw.quiz;
  const c = raw.codex || {};
  for (const k of Object.keys(b.codex)) if (Array.isArray(c[k])) b.codex[k] = c[k].filter((x) => typeof x === 'string');
  const r = raw.records || {};
  for (const k of Object.keys(b.records)) { const n = Number(r[k]); if (Number.isFinite(n) && n >= 0) b.records[k] = n; }
  if (typeof raw.lastElement === 'string') b.lastElement = raw.lastElement;
  b.tutorialDone = !!raw.tutorialDone;
  return b;
}

export function createSave() {
  const data = sanitize(read(SAVE_KEY));
  let timer = 0;
  const api = {
    data,
    flush() { clearTimeout(timer); timer = 0; write(SAVE_KEY, data); },
    commit() { if (!timer) timer = setTimeout(() => api.flush(), 250); },
    setSetting(k, v) { data.settings[k] = v; api.flush(); },
    /** Adds ids to a codex list; returns true if anything new. */
    discover(list, id) {
      if (!id || !data.codex[list] || data.codex[list].includes(id)) return false;
      data.codex[list].push(id); api.commit(); return true;
    },
    recordRun(stats, won) {
      const r = data.records;
      r.runs++; if (won) r.wins++;
      const floor = stats.floor || 1;
      if (floor > r.bestFloor || (floor === r.bestFloor && (stats.rooms || 0) > r.bestRoom)) { r.bestFloor = floor; r.bestRoom = stats.rooms || 0; }
      r.bestCombo = Math.max(r.bestCombo, stats.bestCombo || 0);
      r.bestAccuracy = Math.max(r.bestAccuracy, stats.accuracy || 0);
      if (won && stats.time && (!r.bestTime || stats.time < r.bestTime)) r.bestTime = stats.time;
      r.perfects += stats.perfect || 0; r.kills += stats.kills || 0;
      api.flush();
    },
    reset() {
      const fresh = blank();
      fresh.settings = { ...data.settings };
      Object.keys(data).forEach((k) => delete data[k]);
      Object.assign(data, fresh);
      try { localStorage.removeItem(RUN_KEY); } catch { /* storage unavailable */ }
      api.flush();
    },
    // run checkpoint: {element, sub, seed, checkpoint, at}
    getRun() { const r = read(RUN_KEY); return r && typeof r.element === 'string' && r.checkpoint ? r : null; },
    setRun(run) { write(RUN_KEY, { ...run, at: Date.now() }); },
    clearRun() { try { localStorage.removeItem(RUN_KEY); } catch { /* storage unavailable */ } },
  };
  return api;
}
