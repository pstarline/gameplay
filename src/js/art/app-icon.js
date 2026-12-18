// App / PWA icon: a pointed wizard hat with burning eyes under the brim, in front of a glowing gold
// rune circle on a violet night tile. Drawn at native pixel resolution (≈64 px) and integer-scaled.
// appIcon(size, mode): mode 'any' = rounded tile with transparent corners, 'full' = full bleed
// (apple-touch / favicon), 'mask' = full bleed with the motif inside the 80 % maskable safe zone.
import { Pix, C, hexOf, mix, makeCanvas, ctx2d, toCanvas } from './pix.js';
import { OUT, GOLD } from './palette.js';

const NIGHT = ['#0a0418', '#120828', '#1c0c3a', '#2a1250', '#3a1a66', '#4c2480'];
const HAT = ['#0c0a26', '#1a1a4a', '#28307a', '#3c4aa8'];
const ROBE = ['#120f36', '#1e2260', '#2c3688', '#4050b0'];
const MAG = ['#5a1a8a', '#b04fe0', '#ff9af0', '#ffffff'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const dith = (x, y) => (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16;

function blend(p, x, y, hex, a) {
  const c = p.get(x, y); if (!c || a <= 0) return;
  p.set(x, y, mix(hexOf(c), hex, Math.min(1, a)));
}

/** Native-resolution icon Pix (n×n). */
export function appIconPix(n, mode = 'any') {
  const S = n / 64, z = mode === 'mask' ? 0.8 : 1, small = n < 40;
  const X = (u) => (32 + (u - 32) * z) * S, L = (r) => r * z * S;
  const p = new Pix(n, n);
  const inTile = (x, y) => {
    if (mode !== 'any') return true;
    const u = (x + 0.5) / S, v = (y + 0.5) / S, m = 1.5, r = 12;
    const qx = Math.max(m + r - u, 0, u - (64 - m - r)), qy = Math.max(m + r - v, 0, v - (64 - m - r));
    return qx * qx + qy * qy <= r * r && u >= m && v >= m && u <= 64 - m && v <= 64 - m;
  };
  // night tile: a radial glow behind the circle, dithered into a limited ramp
  const cx = X(32), cy = X(29);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    if (!inTile(x, y)) continue;
    const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.1) / (40 * S);
    const v = (1 - d) * (NIGHT.length - 1) + dith(x, y) - 0.5;
    p.d[y * n + x] = C(NIGHT[Math.max(0, Math.min(NIGHT.length - 1, Math.round(v)))]);
  }
  for (const [u, v, c] of [[9, 11, '#ffffff'], [55, 8, '#9adfff'], [57, 27, '#ffffff'], [6, 33, '#9adfff'], [13, 22, '#c8a0ff'], [51, 46, '#c8a0ff']]) {
    const x = Math.round(u * S), y = Math.round(v * S); if (small || !inTile(x, y)) continue;
    p.set(x, y, c); if (S >= 0.9) { blend(p, x - 1, y, c, 0.4); blend(p, x + 1, y, c, 0.4); blend(p, x, y - 1, c, 0.4); blend(p, x, y + 1, c, 0.4); }
  }
  // rune circle: magenta glow, a pentagram, two gold rings and rune ticks between them
  const R0 = L(23), R1 = L(18.5);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const r = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    blend(p, x, y, MAG[1], 0.45 * Math.max(0, 1 - Math.abs(r - (R0 + R1) / 2) / L(7)));
    blend(p, x, y, MAG[0], 0.35 * Math.max(0, 1 - r / R1));
  }
  const pt = (a, r) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
  if (!small) for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5; p.thick(...pt(a, R1 - 0.5), ...pt(a + 4 * Math.PI / 5, R1 - 0.5), Math.max(0.35, L(0.45)), MAG[2]); }
  const ring = (r, w, c) => { const st = 0.35 / Math.max(1, r); for (let a = 0; a < 6.3; a += st) p.thick(...pt(a, r), ...pt(a, r), w, c); };
  ring(R0, Math.max(0.5, L(1.1)), GOLD[2]); ring(R0 - L(0.6), Math.max(0.35, L(0.4)), GOLD[3]); ring(R1, Math.max(0.35, L(0.5)), GOLD[2]);
  for (let i = 0; i < (small ? 0 : 12); i++) {
    const a = (i / 12) * Math.PI * 2 + 0.13, rm = (R0 + R1) / 2, [x0, y0] = pt(a, rm - L(1.6)), [x1, y1] = pt(a, rm + L(1.6));
    p.thick(x0, y0, x1, y1, Math.max(0.35, L(0.4)), i % 3 ? GOLD[4] : MAG[2]);
    if (S >= 0.9) { const [tx, ty] = pt(a + 0.07, rm); p.set(tx, ty, GOLD[3]); }
  }
  // the caster: robe shoulders, shadowed face with burning eyes, hat cone with a gold band, brim
  const f = new Pix(n, n), P = (pts) => pts.map(([u, v]) => [X(u), X(v)]);
  f.poly(P([[8, 66], [14, 55], [23, 50.5], [41, 50.5], [50, 55], [56, 66]]), ROBE[2]);
  f.each((c, x) => { const u = (x / S - 32) / z + 32; return C(u < 22 ? ROBE[3] : u > 43 ? ROBE[1] : ROBE[2]); });
  f.thick(X(24), X(51), X(32), X(60), Math.max(0.4, L(0.8)), GOLD[2]); f.thick(X(40), X(51), X(32), X(60), Math.max(0.4, L(0.8)), GOLD[1]);
  f.ell(X(32), X(59), Math.max(0.6, L(1.6)), Math.max(0.6, L(1.6)), MAG[1]); f.set(X(31.5), X(58.4), MAG[3]);
  f.ell(X(32), X(48), L(10.5), L(6), '#07040f');
  const ew = Math.max(2, Math.round(L(3.4))), eh = Math.max(1, Math.round(L(2.2)));
  for (const u of [26.6, 34.4]) { const ex = Math.round(X(u)), ey = Math.round(X(46.6)); f.rect(ex, ey, ew, eh, GOLD[3]); f.set(ex + (u < 32 ? ew - 1 : 0), ey, GOLD[4]); if (eh > 1) f.rect(ex, ey + eh - 1, ew, 1, GOLD[2]); }
  const cone = new Pix(n, n);
  cone.poly(P([[20.5, 41], [29.5, 22], [35.5, 13.5], [47.5, 9.5], [41.5, 17], [38.5, 24], [43.5, 41]]), HAT[2]);
  for (let y = 0; y < n; y++) {
    let xl = -1, xr = -1; for (let x = 0; x < n; x++) if (cone.d[y * n + x]) { if (xl < 0) xl = x; xr = x; }
    if (xl < 0) continue;
    for (let x = xl; x <= xr; x++) if (cone.d[y * n + x]) { const k = xr > xl ? (x - xl) / (xr - xl) : 0.5; cone.d[y * n + x] = C(k < 0.24 ? HAT[3] : k < 0.68 ? HAT[2] : HAT[1]); }
  }
  for (let y = Math.round(X(35)); y <= Math.round(X(38.6)); y++) for (let x = 0; x < n; x++) {
    if (!cone.d[y * n + x]) continue;
    cone.d[y * n + x] = C(y === Math.round(X(35)) ? GOLD[3] : y >= Math.round(X(38.6)) ? GOLD[1] : GOLD[2]);
  }
  cone.ell(X(32), X(36.8), Math.max(0.8, L(1.9)), Math.max(0.8, L(1.9)), MAG[1]); cone.set(X(31.4), X(36.2), MAG[3]);
  for (const [u, v] of [[31, 29], [35.5, 20.5], [27.5, 33]]) cone.set(X(u), X(v), GOLD[3]);
  f.stamp(cone, 0, 0);
  f.ball(X(32), X(41), L(22.5), L(4.6), HAT, { hi: false, ly: -1.2 });
  // a magenta rim where the circle light catches the right edge, then the dark outline
  const rim = [];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (f.d[y * n + x] && !f.get(x + 1, y) && f.get(x - 1, y)) rim.push([x, y]);
  for (const [x, y] of rim) blend(f, x, y, MAG[2], 0.55);
  f.outline(OUT);
  p.stamp(f, 0, 0);
  // tip sparkle
  const sx = Math.round(X(48.5)), sy = Math.round(X(9)), sr = Math.max(1, Math.round(L(2.6)));
  for (let i = -sr; i <= sr; i++) { p.set(sx + i, sy, i === 0 ? MAG[3] : MAG[2]); p.set(sx, sy + i, i === 0 ? MAG[3] : MAG[2]); }
  if (mode === 'any') {
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!inTile(x, y)) p.d[y * n + x] = 0;
    const edge = [];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (p.d[y * n + x] && (!p.get(x - 1, y) || !p.get(x + 1, y) || !p.get(x, y - 1) || !p.get(x, y + 1))) edge.push(y * n + x);
    for (const i of edge) p.d[i] = C(OUT);
  }
  return p;
}

/** size×size canvas: rendered at ≈64 px (or natively when small) and integer-scaled with no smoothing. */
export function appIcon(size, mode = 'any') {
  size = Math.max(16, Math.round(size || 192));
  const k = size <= 48 ? 1 : Math.max(1, Math.round(size / 64)), n = Math.ceil(size / k);
  const src = toCanvas(appIconPix(n, mode)), out = makeCanvas(size, size), g = ctx2d(out);
  if (g) { g.imageSmoothingEnabled = false; const o = -Math.floor((n * k - size) / 2); g.drawImage(src, o, o, n * k, n * k); }
  return out;
}
