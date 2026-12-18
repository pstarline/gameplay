// First-person arena backdrops: a static, lit, dithered plate built once per theme + size,
// plus cheap animated layers (torch/candle flames, flicker, dust motes, stars, lightning).
import { Pix, C, mix, toCanvas } from './pix.js';
import { disc, px, glow, additive, alpha, rnd, star } from './vfx-kit.js';
import { THEMES as BASE } from './arena-themes.js';
import { bossThemes } from './arena-boss.js';

/** Floor themes + their boss-arena variants ('crypt_boss', 'library_boss', 'tower_boss'). */
export const THEMES = { ...BASE, ...bossThemes(BASE) };

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
export const dither = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];

/**
 * Scene description → pixels. A theme provides:
 *   mat(x, y, S) → [rampName, level 0..1, flags] (geometry + texture), lights [{x,y,r,k,warm}],
 *   ramps {name: [hex…]}, warm '#hex', anim(g, t, S) for the live layer.
 */
function bake(theme, w, h) {
  const T = THEMES[theme] || THEMES.crypt, S = T.setup(w, h), p = new Pix(w, h);
  const ramps = {}, warmed = {};
  for (const [k, r] of Object.entries(T.ramps)) { ramps[k] = r.map(C); warmed[k] = r.map((c) => C(mix(c, T.warm, 0.28))); }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const m = T.mat(x, y, S); if (!m) continue;
    let light = m[1];
    let warm = 0;
    for (const L of S.lights) {
      const dx = (x - L.x) / L.r, dy = (y - L.y) / (L.r * (L.ry || 1)), f = L.k / (1 + (dx * dx + dy * dy) * 3);
      light += f; if (L.warm) warm += f;
    }
    const r = ramps[m[0]], n = r.length;
    const v = Math.max(0, Math.min(n - 1, Math.floor(light * (n - 1) + dither(x, y))));
    p.d[y * w + x] = warm > 0.32 && v > 0 ? warmed[m[0]][v] : r[v];
  }
  if (T.decorate) T.decorate(p, S);
  return { canvas: toCanvas(p), S };
}

const cache = new Map();
export function arenaPlate(theme, w, h) {
  const k = theme + ':' + w + 'x' + h;
  let v = cache.get(k);
  if (!v) { v = bake(THEMES[theme] ? theme : 'crypt', w, h); cache.set(k, v); }
  return v;
}

export function drawArena(ctx, theme, t, rect) {
  const R = rect || { x: 0, y: 20, w: 216, h: 212 };
  const w = Math.max(8, Math.round(R.w)), h = Math.max(8, Math.round(R.h));
  const th = THEMES[theme] ? theme : 'crypt', P = arenaPlate(th, w, h);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.beginPath(); ctx.rect(R.x, R.y, w, h); ctx.clip();
  ctx.drawImage(P.canvas, Math.round(R.x), Math.round(R.y));
  ctx.translate(Math.round(R.x), Math.round(R.y));
  try { THEMES[th].anim(ctx, t || 0, P.S); } catch (e) { /* the backdrop never throws */ }
  ctx.restore();
}

// ── shared live-layer helpers ──
/** A pixel flame (3 tongues) of height hgt at (x, y = base). */
export function flame(g, x, y, hgt, t, seed, cols) {
  const f = Math.floor(t * 12 + seed * 3);
  additive(g, () => glow(g, x, y - hgt * 0.45, hgt * 1.6, cols[1], 0.35 + 0.1 * Math.sin(t * 9 + seed)));
  for (let k = 0; k < 3; k++) {
    const hh = Math.round(hgt * (k === 1 ? 1 : 0.62) + ((f + k) % 3 === 0 ? 1 : 0)), xx = x + (k - 1) * Math.max(1, Math.round(hgt / 5));
    for (let j = 0; j < hh; j++) {
      const ww = Math.max(1, Math.round((hgt / 3.2) * (1 - j / hh) * (k === 1 ? 1 : 0.7))), sway = Math.round(Math.sin(t * 10 + j * 0.5 + seed + k) * (j / hh) * 1.5);
      g.fillStyle = j < hh * 0.25 ? cols[2] : j < hh * 0.6 ? cols[1] : cols[0];
      g.fillRect(Math.round(xx - ww / 2) + sway, y - j, ww, 1);
    }
  }
  px(g, x, y - Math.round(hgt * 0.25), cols[3], 1);
}
/** Slow dust motes drifting through light. */
export function motes(g, t, S, n, col, area) {
  const [x0, y0, x1, y1] = area || [0, 0, S.w, S.h];
  for (let i = 0; i < n; i++) {
    const sp = 3 + rnd(21, i) * 5, x = x0 + ((rnd(22, i) * (x1 - x0) + Math.sin(t * 0.4 + i) * 6 + t * sp * 0.6) % (x1 - x0));
    const y = y0 + ((rnd(23, i) * (y1 - y0) - t * sp * 0.35) % (y1 - y0) + (y1 - y0)) % (y1 - y0);
    alpha(g, 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2 + i * 1.7)), () => px(g, x, y, col, 1));
  }
}
export { disc, glow, additive, alpha, rnd, star, px };
