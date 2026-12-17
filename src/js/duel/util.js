// Duel engine helpers: clamp, seeded RNG, isolated event emitter. No allocation in hot paths.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** Deterministic seeded RNG (mulberry32) with serialisable state. */
export function makeRng(seed) {
  let s = (seed >>> 0) || 0x9e3779b9;
  const rng = {
    next() {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    },
    range(a, b) { return a + (b - a) * rng.next(); },
    int(a, b) { return a + Math.floor(rng.next() * (b - a + 1)); },
    pick(arr) { return arr[Math.floor(rng.next() * arr.length)]; },
    chance(p) { return rng.next() < p; },
    /** Standard normal (Box–Muller). */
    gauss() { const u = Math.max(1e-9, rng.next()); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * rng.next()); },
    /** Weighted pick from {key: weight}; returns null when all weights are 0. */
    weighted(w) {
      let tot = 0;
      for (const k in w) tot += Math.max(0, w[k]);
      if (tot <= 0) return null;
      let r = rng.next() * tot;
      for (const k in w) { r -= Math.max(0, w[k]); if (r < 0) return k; }
      return null;
    },
    get state() { return s; },
    set state(v) { s = v >>> 0; },
  };
  return rng;
}

/** Minimal event emitter; listener errors are isolated so one bad HUD handler cannot stop the game. */
export function createEmitter() {
  const map = new Map();
  return {
    on(ev, fn) { if (!map.has(ev)) map.set(ev, []); map.get(ev).push(fn); },
    off(ev, fn) {
      const l = map.get(ev); if (!l) return;
      const i = l.indexOf(fn); if (i >= 0) l.splice(i, 1);
    },
    emit(ev, a, b, c) {
      const l = map.get(ev); if (!l || l.length === 0) return;
      for (let i = 0; i < l.length; i++) {
        try { l[i](a, b, c); } catch (err) { if (typeof console !== 'undefined') console.error('[duel event ' + ev + ']', err); }
      }
    },
  };
}
