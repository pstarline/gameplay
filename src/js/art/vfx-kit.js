// Runtime pixel-VFX toolkit: integer-snapped primitives, cached discs/rings, particle sprites.
import { Pix, makeCanvas, ctx2d, toCanvas } from './pix.js';
import { OUT, RAMPS, rgba } from './palette.js';

const RND = (seed, i) => { let h = Math.imul((seed | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(i + 1, 0xc2b2ae35); h ^= h >>> 13; h = Math.imul(h, 0x27d4eb2f); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
export const rnd = RND;
export const TAU = Math.PI * 2;
export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const E = (el) => RAMPS[el] || RAMPS.arcane;
export const prog = (fx) => clamp01((fx.age || 0) / (fx.life || 1));
/** Fade envelope: ramps in over `a`, out over the last `b` of progress. */
export const env = (p, a = 0.1, b = 0.25) => Math.min(1, a > 0 ? p / a : 1, b > 0 ? (1 - p) / b : 1);

export function px(g, x, y, c, s = 1) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), s, s); }
export function rect(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

/** Bresenham line with square brush w. */
export function line(g, x0, y0, x1, y1, c, w = 1) {
  g.fillStyle = c;
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, o = (w - 1) >> 1;
  let e = dx + dy, n = 0;
  for (;;) {
    g.fillRect(x0 - o, y0 - o, w, w);
    if ((x0 === x1 && y0 === y1) || ++n > 2000) break;
    const e2 = 2 * e;
    if (e2 >= dy) { e += dy; x0 += sx; }
    if (e2 <= dx) { e += dx; y0 += sy; }
  }
}

const discCache = new Map();
function discCanvas(r, c, th) {
  const k = r + '|' + c + '|' + th;
  let cv = discCache.get(k);
  if (!cv) {
    const s = r * 2 + 1;
    const p = new Pix(s, s);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const d = Math.hypot(x - r, y - r);
      if (d <= r + 0.35 && (th === 0 || d > r - th + 0.35)) p.set(x, y, c);
    }
    cv = toCanvas(p);
    if (discCache.size > 600) discCache.clear();
    discCache.set(k, cv);
  }
  return cv;
}
/** Filled pixel disc (cached). c must be '#rrggbb'. */
export function disc(g, x, y, r, c) {
  r = Math.max(0, Math.round(r));
  if (r === 0) return px(g, x, y, c);
  if (r > 140) r = 140;
  g.drawImage(discCanvas(r, c, 0), Math.round(x) - r, Math.round(y) - r);
}
/** Pixel ring of thickness th (cached). */
export function ring(g, x, y, r, c, th = 1) {
  r = Math.round(r);
  if (r <= 0) return;
  if (r > 140) r = 140;
  g.drawImage(discCanvas(r, c, th), Math.round(x) - r, Math.round(y) - r);
}
/** Arc made of pixels from angle a0 to a1. */
export function arc(g, x, y, r, a0, a1, c, w = 1) {
  const steps = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r));
  g.fillStyle = c;
  const o = (w - 1) >> 1;
  for (let i = 0; i <= steps; i++) {
    const a = a0 + (a1 - a0) * i / steps;
    g.fillRect(Math.round(x + Math.cos(a) * r) - o, Math.round(y + Math.sin(a) * r) - o, w, w);
  }
}
/** Jagged lightning polyline from (x0,y0) to (x1,y1); returns the points. */
export function zig(g, x0, y0, x1, y1, seed, amp, cols, segs) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, n = segs || Math.max(3, Math.round(len / 7));
  const nx = -(y1 - y0) / len, ny = (x1 - x0) / len, pts = [[x0, y0]];
  for (let i = 1; i < n; i++) { const t = i / n, o = (RND(seed, i) - 0.5) * 2 * amp; pts.push([x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o]); }
  pts.push([x1, y1]);
  if (cols[0]) for (let i = 1; i < pts.length; i++) line(g, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], cols[0], 3);
  for (let i = 1; i < pts.length; i++) line(g, pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], cols[1], 1);
  return pts;
}
/** 4-point sparkle. */
export function star(g, x, y, s, c, core = '#ffffff') {
  x = Math.round(x); y = Math.round(y);
  g.fillStyle = c;
  g.fillRect(x - s, y, s * 2 + 1, 1); g.fillRect(x, y - s, 1, s * 2 + 1);
  g.fillStyle = core; g.fillRect(x, y, 1, 1);
}
/** Soft additive glow made of stacked pixel discs. */
export function glow(g, x, y, r, c, a = 0.35) {
  const ga = g.globalAlpha, op = g.globalCompositeOperation;
  g.globalCompositeOperation = 'lighter';
  for (let k = 3; k >= 1; k--) { g.globalAlpha = ga * a * (0.45 / k + 0.1); disc(g, x, y, r * k / 3, c); }
  g.globalAlpha = ga; g.globalCompositeOperation = op;
}
/** Additive translucent disc (brightens whatever is below). */
export function fill(g, x, y, r, c, a = 0.18) { const ga = g.globalAlpha, op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; g.globalAlpha = ga * a; disc(g, x, y, r, c); g.globalAlpha = ga; g.globalCompositeOperation = op; }
export function alpha(g, a, fn) { const ga = g.globalAlpha; g.globalAlpha = ga * clamp01(a); fn(); g.globalAlpha = ga; }
export function additive(g, fn) { const op = g.globalCompositeOperation; g.globalCompositeOperation = 'lighter'; fn(); g.globalCompositeOperation = op; }

// ───────── particle sprites (built once) ─────────
const SPR = {};
const L = (el) => { const R = E(el); return { 0: R.r[0], 1: R.r[1], 2: R.r[2], 3: R.r[3], 4: R.r[4], 5: R.r[5], w: '#ffffff', k: OUT, g: R.glow, a: R.acc[0], b: R.acc[1], c: R.acc[2] }; };
const MAPS = {
  ember: ['.4.', '453', '.3.'],
  flame: ['..4..', '.444.', '.454.', '44543', '.333.'],
  snow: ['.w.w.', '..4..', 'w454w', '..4..', '.w.w.'],
  shard: ['..5', '.43', '43.', '3..'],
  drop: ['.4.', '454', '434', '.3.'],
  feather: ['...5', '..54', '.54.', '43..'],
  rock: ['.34.', '3443', '2332', '.22.'],
  rockL: ['..344.', '.34443', '334432', '233321', '.2221.'],
  spark: ['5..', '.5.', '.55', '..5'],
  mote: ['.4.', '454', '.4.'],
  smoke: ['.33.', '3443', '3333', '.22.'],
  leaf: ['..44', '.453', '453.', '3...'],
  petal: ['.b.', 'bcb', '.b.'],
  rune: ['44444', '4...4', '4.4.4', '4...4', '44444'],
  rune2: ['..4..', '.4.4.', '4.5.4', '.4.4.', '..4..'],
  thorn: ['..3.', '.33.', '3433', '.32.'],
  skull: ['.444.', '45454', '44444', '.4.4.'],
  bubble: ['.33.', '3w.3', '3..3', '.33.'],
};
const OUTLINED = new Set(['rock', 'rockL', 'leaf', 'thorn', 'shard', 'skull', 'drop', 'flame']);
const builtEl = new Set();
function buildElementParticles(el) {
  builtEl.add(el);
  {
    const lg = L(el);
    for (const [name, rows] of Object.entries(MAPS)) {
      const w = rows[0].length + 2, h = rows.length + 2, p = new Pix(w, h);
      p.map(1, 1, rows, lg);
      if (OUTLINED.has(name)) p.outline(OUT);
      SPR[el + '.' + name] = toCanvas(p);
    }
  }
}
/** Particle sprites are built per element on first use; prebuild a few eagerly. */
export function buildParticles(els = []) { for (const el of els) if (!builtEl.has(el)) buildElementParticles(el); }
/** Draw particle sprite centred on (x,y). */
export function spr(g, el, name, x, y) {
  if (!builtEl.has(el) && RAMPS[el]) buildElementParticles(el);
  const c = SPR[el + '.' + name] || SPR['arcane.mote'];
  if (c) g.drawImage(c, Math.round(x - (c.width >> 1)), Math.round(y - (c.height >> 1)));
}
/** Generic radial burst of sprites/pixels (one-shot), progress p. */
export function burst(g, fx, el, p, n, speed, name, opts = {}) {
  const R = E(el), s = fx.seed || 0;
  for (let i = 0; i < n; i++) {
    const a = RND(s, i) * TAU, v = speed * (0.5 + RND(s, i + 50) * 0.7), d = v * (1 - (1 - p) * (1 - p));
    const x = fx.x + Math.cos(a) * d, y = fx.y + Math.sin(a) * d * (opts.flat || 1) + (opts.grav || 0) * p * p;
    if (name) spr(g, el, name, x, y);
    else px(g, x, y, i % 3 === 0 ? '#ffffff' : R.r[3 + (i % 2)], p < 0.5 ? 2 : 1);
  }
}
export { rgba, makeCanvas, ctx2d };
