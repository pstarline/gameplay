// 주문서: the parchment drawing pad. Aged paper between two rolled ends (wooden rods with brass caps),
// a faint guide grid and small ink corner ornaments. The writing area stays light and quiet so
// ink strokes read clearly. Edges are uniform along their length (9-slice friendly).
import { Pix, toCanvas, mix } from './pix.js';
import { OUT } from './palette.js';
import { dither } from './arena.js';

const PAPER = ['#a88a5c', '#c8ae7e', '#dcc79a', '#e8d8b0', '#f1e5c4', '#f8f0da'];
const ROLL = ['#4a3018', '#7a5630', '#a8844e', '#d0b07a', '#ecd6a4', '#fbf0d0'];
const WOODR = ['#24140c', '#462a18', '#6a4424', '#906034'];
const BRASS = ['#4a2a10', '#9a6a1c', '#e0b040', '#fff0a0'];
const INK = '#5a4632';
export const PAD_INSET = 11; // rows used by each roll (top/bottom)

const hash = (x, y) => { let h = Math.imul(x * 73856093 ^ y * 19349663, 0x85ebca6b); h ^= h >>> 13; return ((h >>> 0) % 1000) / 1000; };
function noise(x, y) { // cheap value noise, 2 octaves
  const n = (s) => { const xi = Math.floor(x / s), yi = Math.floor(y / s), fx = x / s - xi, fy = y / s - yi; const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
  return n(17) * 0.65 + n(6) * 0.35;
}

function build(w, h) {
  const p = new Pix(w, h), I = PAD_INSET, top = I - 2, bot = h - I + 1;
  // paper with stains, darker burnt margins, brighter centre
  for (let y = top; y < bot; y++) for (let x = 2; x < w - 2; x++) {
    const ex = Math.min(x - 2, w - 3 - x), ey = Math.min(y - top, bot - 1 - y), e = Math.min(ex, ey * 1.6);
    const wob = (hash(x >> 1, 7) + hash(y >> 1, 11)) * 2;
    if (ex < 1.2 + hash(0, y) * 1.5) continue; // ragged side edge
    let v = 0.78 + (noise(x, y) - 0.5) * 0.16;
    const cxn = (x - w / 2) / (w / 2), cyn = (y - h / 2) / (h / 2);
    v += 0.06 * (1 - (cxn * cxn + cyn * cyn) * 0.6);
    if (e < 6 + wob) v -= (6 + wob - e) * 0.055;
    if (e < 2.2) v -= 0.18;
    const n = PAPER.length - 1;
    p.set(x, y, PAPER[Math.max(0, Math.min(n, Math.floor(v * n + dither(x, y) - 0.25)))]);
  }
  // faint guide grid: dotted lines every 16 px inside the writing area
  const gx0 = 12, gy0 = I + 6, gx1 = w - 12, gy1 = h - I - 6;
  for (let x = gx0 + 8; x < gx1; x += 16) for (let y = gy0; y < gy1; y += 3) p.over(x, y, mix(PAPER[4], PAPER[2], 0.55));
  for (let y = gy0 + 6; y < gy1; y += 16) for (let x = gx0; x < gx1; x += 3) p.over(x, y, mix(PAPER[4], PAPER[2], 0.55));
  // corner ornaments: inked bracket with a curl and a dot
  const corner = (cx, cy, sx, sy) => {
    for (let k = 0; k < 13; k++) { p.set(cx + sx * k, cy, k > 9 ? mix(INK, PAPER[3], 0.4) : INK); p.set(cx, cy + sy * k, k > 9 ? mix(INK, PAPER[3], 0.4) : INK); }
    for (let k = 0; k < 6; k++) { p.set(cx + sx * (2 + k), cy + sy * 2, mix(INK, PAPER[3], 0.35)); p.set(cx + sx * 2, cy + sy * (2 + k), mix(INK, PAPER[3], 0.35)); }
    for (let a = 0; a < 5.2; a += 0.35) p.set(Math.round(cx + sx * (5 + Math.cos(a) * 2)), Math.round(cy + sy * (5 + Math.sin(a) * 2)), INK);
    p.set(cx + sx * 15, cy, INK); p.set(cx, cy + sy * 15, INK);
    p.set(cx + sx * 4, cy + sy * 9, '#a07a3a'); p.set(cx + sx * 9, cy + sy * 4, '#a07a3a');
  };
  corner(6, I + 2, 1, 1); corner(w - 7, I + 2, -1, 1); corner(6, h - I - 3, 1, -1); corner(w - 7, h - I - 3, -1, -1);
  // small seal stamp mark at the bottom centre edge (decorative, outside the grid)
  // rolled ends (top + bottom): parchment curl over a wooden rod with brass caps
  roll(p, w, 0, false); roll(p, w, h - I, true);
  return toCanvas(p);
}

function roll(p, w, y0, flip) {
  const I = PAD_INSET;
  for (let y = 0; y < I; y++) {
    const yy = flip ? y0 + y : y0 + y, k = flip ? y / (I - 1) : 1 - y / (I - 1); // k: 0 at paper side → 1 outside
    const ang = (y / (I - 1)) * Math.PI, lit = Math.max(0, Math.min(0.99, Math.cos(ang - 0.75) * 0.62 + 0.42));
    for (let x = 0; x < w; x++) {
      const inRod = x < 7 || x >= w - 7;
      if (inRod) {
        const cap = x < 3 || x >= w - 3;
        const rr = cap ? BRASS : WOODR, v = Math.max(0, Math.min(rr.length - 1, Math.floor(lit * rr.length + dither(x, yy) - 0.3)));
        if (y < 2 || y > I - 3) { if (!cap) continue; if ((x === 0 || x === w - 1)) continue; }
        p.set(x, yy, rr[v]);
      } else {
        const v = Math.max(0, Math.min(ROLL.length - 1, Math.floor(lit * ROLL.length + dither(x, yy) - 0.2)));
        p.set(x, yy, ROLL[v]);
        if (y === 3 && hash(x >> 2, 5) > 0.55) p.set(x, yy, ROLL[4]);
      }
    }
    void k;
  }
  // outline the roll
  for (let x = 7; x < w - 7; x++) { p.set(x, y0, OUT); p.set(x, y0 + I - 1, OUT); }
  for (let y = y0 + 1; y < y0 + I - 1; y++) { p.set(7, y, OUT); p.set(w - 8, y, OUT); }
  for (let y = y0 + 1; y < y0 + I - 1; y++) { if (y > y0 + 1 && y < y0 + I - 2) { p.set(0, y, OUT); p.set(w - 1, y, OUT); } }
  // the paper tucks under the roll: shadow line
  const sy = flip ? y0 - 1 : y0 + I;
  for (let x = 4; x < w - 4; x++) if (p.get(x, sy)) p.set(x, sy, PAPER[0]);
}

const cache = new Map();
/** padArt(w, h) → canvas (cached per size). */
export function padArt(w = 200, h = 128) {
  w = Math.max(32, Math.round(w) || 200); h = Math.max(32, Math.round(h) || 128);
  const k = w + 'x' + h;
  let c = cache.get(k);
  if (!c) { c = build(w, h); cache.set(k, c); }
  return c;
}
