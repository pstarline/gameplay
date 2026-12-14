// Shared painters for 16×16 tiles (seamless: mortar only on right/bottom edges).
import { Pix, rng } from './pix.js';
import { OUT } from './palette.js';

/** One stone block with bevel: top/left lit, bottom/right shaded, speckles. ramp = [dark, mid, main, light, hi]. */
export function stone(p, x, y, w, h, ramp, r, opts = {}) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let c = ramp[2];
    const n = r();
    if (n < 0.12) c = ramp[1]; else if (n > 0.93) c = ramp[3];
    if (j === 0 || i === 0) c = ramp[3];
    if (j === 0 && i === 0) c = ramp[4] ?? ramp[3];
    if (j === h - 1 || i === w - 1) c = ramp[1];
    if (opts.round && ((i === 0 || i === w - 1) && (j === 0 || j === h - 1))) continue;
    p.set(x + i, y + j, c);
  }
}

/** Flagstone floor: list of rects [x,y,w,h] inside a 16×16 tile with mortar colour. */
export function flags(rects, ramp, mortar, seed, opts) {
  const p = new Pix(16, 16), r = rng(seed);
  p.rect(0, 0, 16, 16, mortar);
  for (const [x, y, w, h] of rects) stone(p, x, y, w - 1, h - 1, ramp, r, opts);
  return p;
}

export function crack(p, x, y, len, c, seed) {
  const r = rng(seed);
  let cx = x, cy = y;
  for (let i = 0; i < len; i++) {
    p.set(cx, cy, c);
    if (r() < 0.5) cx += r() < 0.5 ? -1 : 1; else cy += 1;
    if (r() < 0.3) cx += 1;
  }
}

/** Sprinkle a few pixels of colours cs. */
export function speck(p, n, cs, seed, area = [0, 0, 16, 16], onlyOver = false) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = area[0] + Math.floor(r() * area[2]), y = area[1] + Math.floor(r() * area[3]);
    const c = cs[Math.floor(r() * cs.length)];
    if (onlyOver) p.over(x, y, c); else p.set(x, y, c);
  }
}

/** Running-bond brick rows on a front wall face (h rows of bricks of height bh). */
export function bricks(p, y0, h, bh, bw, ramp, mortar, seed) {
  const r = rng(seed);
  for (let y = y0; y < y0 + h; y++) for (let x = 0; x < 16; x++) p.set(x, y, mortar);
  let row = 0;
  for (let y = y0; y < y0 + h; y += bh, row++) {
    const off = row % 2 ? bw >> 1 : 0;
    for (let x = -off; x < 16; x += bw) {
      const x0 = Math.max(0, x), x1 = Math.min(16, x + bw - 1);
      const hh = Math.min(bh - 1, y0 + h - y);
      for (let j = 0; j < hh; j++) for (let i = x0; i < x1; i++) {
        let c = ramp[2];
        const n = r();
        if (n < 0.1) c = ramp[1]; else if (n > 0.94) c = ramp[3];
        if (j === 0) c = ramp[3];
        if (j === hh - 1) c = ramp[1];
        p.set(i, y + j, c);
      }
    }
  }
}

/** Small outlined object painted from a pixel map (decorations) — outline added automatically. */
export function deco(rows, legend, x = 0, y = 0, w = 16, h = 16) {
  const p = new Pix(w, h);
  p.map(x, y, rows, legend);
  return p.outline(OUT);
}

/** Overlay q onto p. */
export function over(p, q, x = 0, y = 0) { p.stamp(q, x, y); return p; }
