// Persistent progress in localStorage under a versioned key.
// Shape: { caught: { [fishId]: { count, firstAt, bestSec } }, deepestZone }
// deepestZone = deepest zone unlocked as a starting point (1 = only the first).

export const KEY = 'deep-angler-v1';
export const OLD_KEY = 'fish-dex';            // prototype: JSON array of fish ids
const OLD_ID_ALIAS = { octo: 'octopus' };     // prototype ids that were renamed
const MAX_ZONE = 10;

function empty() { return { caught: {}, deepestZone: 1 }; }

function storage() {
  try { return globalThis.localStorage || null; } catch { return null; }
}

function clean(raw) {
  const out = empty();
  if (!raw || typeof raw !== 'object') return out;
  const z = Math.floor(Number(raw.deepestZone));
  out.deepestZone = z >= 1 && z <= MAX_ZONE ? z : 1;
  if (raw.caught && typeof raw.caught === 'object') {
    for (const [id, e] of Object.entries(raw.caught)) {
      if (typeof id !== 'string' || id.length > 64 || !e || typeof e !== 'object') continue;
      const count = Math.max(0, Math.floor(Number(e.count)) || 0);
      if (!count) continue;
      const firstAt = Number(e.firstAt) || null;
      const best = Number(e.bestSec);
      out.caught[id] = { count, firstAt, bestSec: best > 0 ? best : null };
    }
  }
  return out;
}

function migrate(ls) {
  const data = empty();
  let ids;
  try { ids = JSON.parse(ls.getItem(OLD_KEY) || 'null'); } catch { ids = null; }
  if (!Array.isArray(ids)) return null;
  const now = Date.now();
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const id = OLD_ID_ALIAS[raw] || raw;
    data.caught[id] = { count: 1, firstAt: now, bestSec: null };
  }
  return data;
}

/** Loads (and on first run migrates) progress. Never throws. */
export function createStore() {
  const ls = storage();
  let data = empty();
  try {
    const raw = ls && ls.getItem(KEY);
    if (raw) data = clean(JSON.parse(raw));
    else if (ls) {
      const old = migrate(ls);
      if (old) {
        data = old;
        if (write(data)) { try { ls.removeItem(OLD_KEY); } catch { /* keep old key */ } }
      }
    }
  } catch { data = empty(); }

  function write(d) {
    try { if (!ls) return false; ls.setItem(KEY, JSON.stringify(d)); return true; } catch { return false; }
  }

  return {
    get data() { return data; },
    save() { return write(data); },
    entry(id) { return data.caught[id] || null; },
    isCaught(id) { return !!data.caught[id]; },
    /** Counts caught ids that exist in `fish` (so stale ids do not inflate it). */
    caughtCount(fish) { return fish.filter(f => data.caught[f.id]).length; },
    /** Returns true if this was the first catch of that fish. */
    recordCatch(id, sec) {
      const e = data.caught[id];
      const s = Math.round(sec * 10) / 10;
      if (!e) { data.caught[id] = { count: 1, firstAt: Date.now(), bestSec: s }; write(data); return true; }
      e.count += 1;
      if (!e.bestSec || s < e.bestSec) e.bestSec = s;
      write(data);
      return false;
    },
    /** Unlocks zone z as a starting point. Returns true if it was new. */
    unlockZone(z) {
      if (!(z > data.deepestZone && z <= MAX_ZONE)) return false;
      data.deepestZone = z; write(data); return true;
    },
  };
}
