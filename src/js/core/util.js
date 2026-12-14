// Small math, RNG and event helpers shared by the engine. No allocation in hot paths.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

/** Squared distance from point p to segment a→b. */
export function segDist2(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const l2 = vx * vx + vy * vy;
  let t = l2 > 0 ? ((px - ax) * vx + (py - ay) * vy) / l2 : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const qx = ax + vx * t - px, qy = ay + vy * t - py;
  return qx * qx + qy * qy;
}

/** Writes the unit vector of (x,y) into out (or {x:1,y:0} for a zero vector). */
export function norm(x, y, out) {
  const l = Math.hypot(x, y);
  if (l < 1e-6) { out.x = 1; out.y = 0; return 0; }
  out.x = x / l; out.y = y / l;
  return l;
}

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
    emit(ev, a, b, c, d) {
      const l = map.get(ev); if (!l || l.length === 0) return;
      for (let i = 0; i < l.length; i++) {
        try { l[i](a, b, c, d); } catch (err) { if (typeof console !== 'undefined') console.error('[game event ' + ev + ']', err); }
      }
    },
  };
}

const FALLBACK_COLORS = {
  fire: '#ff6a2a', ice: '#8fe3ff', water: '#3a8dff', wind: '#9df2c4', earth: '#b0844a',
  lightning: '#ffe14a', light: '#fff4b0', shadow: '#8a4ad8', nature: '#5ccf4a', arcane: '#d05cff',
};
/** Element main colour (data palette when present). */
export function elColor(G, el) {
  const d = G.data.ELEMENT_DATA && G.data.ELEMENT_DATA[el];
  return (d && d.colors && d.colors.main) || FALLBACK_COLORS[el] || '#ffffff';
}
