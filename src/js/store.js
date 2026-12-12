// Persistent progress in localStorage. All access is wrapped in try/catch.
//
// KEY 'deep-angler-v1':
//   { caught: { [fishId]: { count, firstAt, bestSec, maxSize, firstTry } },
//     deepestZone,                 // deepest zone unlocked as a starting point
//     seen:     { [fishId]: at },  // species met but lost (log shows a silhouette + hint)
//     attempts: { [fishId]: n },   // fights started per species
//     pity:     { [zone]: n },     // casts in a zone since the last rare-or-better
//     practice: n }                // catches left on the practice line (first run)
// RUN_KEY 'deep-angler-run-v1': the run in progress (see run.js serializeRun).

export const KEY = 'deep-angler-v1';
export const RUN_KEY = 'deep-angler-run-v1';
export const OLD_KEY = 'fish-dex';            // prototype: JSON array of fish ids
const OLD_ID_ALIAS = { octo: 'octopus' };     // prototype ids that were renamed
const MAX_ZONE = 10;
export const PRACTICE_FISH = 3;

function empty() { return { caught: {}, deepestZone: 1, seen: {}, attempts: {}, pity: {}, practice: PRACTICE_FISH }; }

function storage() {
  try {
    const ls = globalThis.localStorage;
    if (!ls) return null;
    ls.setItem('deep-angler-probe', '1'); ls.removeItem('deep-angler-probe');
    return ls;
  } catch { return null; }
}

/** False when the browser blocks storage: progress will not survive a reload. */
export const isPersistent = () => storage() !== null;

const okId = id => typeof id === 'string' && id.length > 0 && id.length <= 64;
const pos = v => { const x = Number(v); return x > 0 && isFinite(x) ? x : null; };
const int = v => Math.max(0, Math.floor(Number(v)) || 0);

function cleanMap(raw, fn) {
  const out = {};
  if (raw && typeof raw === 'object') for (const [k, v] of Object.entries(raw)) { if (okId(k)) { const c = fn(v); if (c != null) out[k] = c; } }
  return out;
}

function clean(raw) {
  const out = empty();
  if (!raw || typeof raw !== 'object') return out;
  const z = Math.floor(Number(raw.deepestZone));
  out.deepestZone = z >= 1 && z <= MAX_ZONE ? z : 1;
  out.caught = cleanMap(raw.caught, e => {
    if (!e || typeof e !== 'object' || !int(e.count)) return null;
    return { count: int(e.count), firstAt: pos(e.firstAt), bestSec: pos(e.bestSec), maxSize: pos(e.maxSize), firstTry: pos(e.firstTry) };
  });
  out.seen = cleanMap(raw.seen, v => pos(v));
  out.attempts = cleanMap(raw.attempts, v => int(v) || null);
  out.pity = cleanMap(raw.pity, v => int(v));
  out.practice = raw.practice == null ? (Object.keys(out.caught).length ? 0 : PRACTICE_FISH) : Math.min(PRACTICE_FISH, int(raw.practice));
  return out;
}

function migrate(ls) {
  let ids;
  try { ids = JSON.parse(ls.getItem(OLD_KEY) || 'null'); } catch { ids = null; }
  if (!Array.isArray(ids)) return null;
  const data = empty();
  const now = Date.now();
  for (const raw of ids) {
    if (!okId(raw)) continue;
    data.caught[OLD_ID_ALIAS[raw] || raw] = { count: 1, firstAt: now, bestSec: null, maxSize: null, firstTry: null };
  }
  if (Object.keys(data.caught).length) data.practice = 0; // returning player
  return data;
}

/** Loads (and on first run migrates) progress. Never throws. */
export function createStore() {
  const ls = storage();
  let data = empty();

  function write() {
    try { if (!ls) return false; ls.setItem(KEY, JSON.stringify(data)); return true; } catch { return false; }
  }

  try {
    const raw = ls && ls.getItem(KEY);
    if (raw) data = clean(JSON.parse(raw));
    else if (ls) {
      const old = migrate(ls);
      if (old) {
        data = old;
        if (write()) { try { ls.removeItem(OLD_KEY); } catch { /* keep old key */ } }
      }
    }
  } catch { data = empty(); }

  return {
    get data() { return data; },
    save: write,
    entry(id) { return data.caught[id] || null; },
    isCaught(id) { return !!data.caught[id]; },
    isSeen(id) { return !!data.seen[id]; },
    /** Counts caught ids that exist in `fish` (so stale ids do not inflate it). */
    caughtCount(fish) { return fish.filter(f => data.caught[f.id]).length; },
    /** A fight against this species started. */
    attempt(id) { data.attempts[id] = (data.attempts[id] || 0) + 1; write(); },
    /** Records a catch and saves at once. Returns true if it was the first. */
    recordCatch(id, sec, size) {
      const e = data.caught[id];
      const s = Math.round(sec * 10) / 10;
      let first = false;
      if (!e) {
        data.caught[id] = { count: 1, firstAt: Date.now(), bestSec: s, maxSize: size || null, firstTry: data.attempts[id] || 1 };
        first = true;
      } else {
        e.count += 1;
        if (!e.bestSec || s < e.bestSec) e.bestSec = s;
        if (size && (!e.maxSize || size > e.maxSize)) e.maxSize = size;
      }
      if (data.practice > 0) data.practice -= 1;
      write();
      return first;
    },
    /** A species got away; the log shows it as seen if it was never caught. */
    recordLoss(id) { if (!data.caught[id] && !data.seen[id]) { data.seen[id] = Date.now(); write(); } },
    /** Unlocks zone z as a starting point. Returns true if it was new. */
    unlockZone(z) {
      if (!(z > data.deepestZone && z <= MAX_ZONE)) return false;
      data.deepestZone = z; write(); return true;
    },
    pity(z) { return data.pity[z] || 0; },
    setPity(z, n) { data.pity[z] = Math.max(0, n | 0); write(); },
    /** Practice line ends with the player's first run. */
    endPractice() { if (data.practice) { data.practice = 0; write(); } },

    // ---- run in progress ----
    saveRun(obj) { try { if (ls) ls.setItem(RUN_KEY, JSON.stringify(obj)); } catch { /* full or blocked */ } },
    loadRun() {
      try { const r = ls && JSON.parse(ls.getItem(RUN_KEY) || 'null'); return r && typeof r === 'object' ? r : null; } catch { return null; }
    },
    clearRun() { try { if (ls) ls.removeItem(RUN_KEY); } catch { /* ignore */ } },
  };
}
