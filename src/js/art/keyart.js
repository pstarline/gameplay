// Title key art: keyArt(ctx, w, h, t) — a robed wizard seen from behind, staff raised, facing the
// looming star_eater across a burning rune circle under a starry tower sky. The sky plate is baked once
// per size; the rune circle, foe, cape, staff glow and embers animate.
import { Pix, C, mix, toCanvas } from './pix.js';
import { Fig, limb, plate, orb } from './fig.js';
import { dither } from './arena.js';
import { glow, additive, alpha, px, disc, line, rnd, star, TAU } from './vfx-kit.js';

const ROBE = ['#0a0a24', '#141640', '#1e2460', '#2c3684', '#4050a8'];
const HAT = ['#0a0a20', '#14163a', '#20265a', '#30387c'];
const TRIM = ['#4a2a08', '#9a6a14', '#e0b030', '#fff0a0'];
const SKIN = ['#7a3442', '#c46a5a', '#f2a786', '#ffd6b8'];
const WOODS = ['#2e1810', '#5a3220', '#8a5a32', '#b8844a'];
const GLOW = ['#5a1a8a', '#b04fe0', '#ffa8ff', '#ffffff'];

/** Wizard from behind (96×140 frame), k (0..2) = cape/hat flutter. */
function wizard(k) {
  const W = 96, H = 140, f = new Fig(W, H), P = (x, h) => [48 + x, 136 - h], fl = [0, 2, 4][k];
  f.part((p) => plate(p, [P(-16, 82), P(16, 82), P(30 + fl, 4), P(14 + fl, 0), P(-2, 4), P(-24 + fl * 0.3, 0), P(-28, 6)], ROBE));
  f.part((p) => { for (const x of [-14, -4, 8, 18]) for (let h = 76; h > 6; h--) p.over(...P(x + (x / 14) * (80 - h) * 0.15 + fl * (1 - h / 80), h), ROBE[0]); for (let x = -26; x <= 28 + fl; x++) p.over(...P(x, 6 + (x > 14 ? 0 : 1)), TRIM[1]); });
  f.part((p) => limb(p, ...P(28, 76), ...P(24, 134), 1.8, 1.6, WOODS));
  f.part((p) => { limb(p, ...P(14, 78), ...P(24, 96), 5.5, 4.5, ROBE); limb(p, ...P(24, 96), ...P(26, 110), 4.5, 3.6, ROBE); orb(p, ...P(26, 111), 3.4, 3.2, SKIN); });
  f.part((p) => { limb(p, ...P(-14, 78), ...P(-30, 80), 5.5, 4.5, ROBE); limb(p, ...P(-30, 80), ...P(-40, 90), 4.5, 3.6, ROBE); orb(p, ...P(-41, 91), 3.4, 3.2, SKIN); });
  f.part((p) => { orb(p, ...P(0, 78), 17, 9, ROBE); orb(p, ...P(0, 87), 10, 8, ROBE); });
  f.part((p) => {
    for (let i = -20; i <= 20; i++) { p.set(...P(i, 91), HAT[0]); p.set(...P(i, 92), HAT[1]); p.set(...P(i, 93), HAT[2]); }
    for (let q = 0; q < 30; q++) { const w = Math.max(0, 10 - q * 0.36), bend = q > 18 ? (q - 18) * (0.8 + fl * 0.12) : 0; for (let i = -w; i <= w; i++) p.set(...P(i + bend, 93 + q), i < -w + 2 ? HAT[3] : i > w - 2 ? HAT[0] : HAT[2]); }
    for (let i = -10; i <= 10; i++) { p.set(...P(i, 95), TRIM[2]); p.set(...P(i, 96), TRIM[1]); }
  });
  f.finish('#8aa0ff');
  return { c: toCanvas(f.p), W, H, staff: P(24, 135), hand: P(-41, 91) };
}

function sky(w, h) {
  const p = new Pix(w, h), hz = Math.round(h * 0.6);
  const top = ['#05030e', '#0a0620', '#140a34', '#22104a', '#361a5e', '#4a2470'], ground = ['#06040c', '#0c0818', '#141028', '#1e1838'];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let c;
    if (y < hz) { const v = Math.pow(y / hz, 1.4) * (top.length - 1) + dither(x, y) - 0.5; c = top[Math.max(0, Math.min(top.length - 1, Math.round(v)))]; }
    else { const d = Math.abs(x - w / 2) / w + (y - hz) / h, v = (1 - d * 1.6) * (ground.length - 1) + dither(x, y) - 0.5; c = ground[Math.max(0, Math.min(ground.length - 1, Math.round(v)))]; }
    p.d[y * w + x] = C(c);
  }
  for (let i = 0; i < w * h * 0.004; i++) { const x = Math.floor(rnd(71, i) * w), y = Math.floor(rnd(72, i) * hz * 0.85); p.d[y * w + x] = C(i % 7 ? '#8a80c0' : '#ffffff'); }
  // a vast pale moon behind where the foe looms
  const mx = w * 0.5, my = h * 0.27, mr = Math.min(w, h) * 0.26;
  for (let y = Math.floor(my - mr); y <= my + mr; y++) for (let x = Math.floor(mx - mr); x <= mx + mr; x++) {
    const d = Math.hypot(x - mx, y - my) / mr; if (d > 1 || x < 0 || y < 0 || x >= w || y >= hz) continue;
    const crater = Math.hypot(x - mx + mr * 0.35, y - my + mr * 0.2) < mr * 0.22 || Math.hypot(x - mx - mr * 0.4, y - my - mr * 0.3) < mr * 0.14 ? -0.15 : 0;
    p.d[y * w + x] = C(mix('#2a1a5a', '#c8b8f0', Math.max(0, Math.min(1, (1 - d * 0.55 + crater) * 0.8 + (dither(x, y) - 0.5) * 0.15))));
  }
  // distant tower spires on the horizon
  const sil = C('#0a0716'), rim = C('#3a2660');
  const spire = (cx, bw, th) => { for (let y = hz - th; y < hz; y++) { const k = (y - (hz - th)) / th, ww = Math.max(1, Math.round(bw * (0.25 + 0.75 * Math.min(1, k * 2.2)))); for (let x = cx - ww; x <= cx + ww; x++) if (x >= 0 && x < w) p.d[y * w + x] = x === cx - ww ? rim : sil; } };
  spire(Math.round(w * 0.1), 7, Math.round(h * 0.24)); spire(Math.round(w * 0.24), 4, Math.round(h * 0.14)); spire(Math.round(w * 0.84), 9, Math.round(h * 0.3)); spire(Math.round(w * 0.95), 5, Math.round(h * 0.16));
  return { c: toCanvas(p), hz };
}

const cache = new Map();
let wiz = null;
export function keyArt(ctx, w, h, t, foes) {
  if (!ctx) return;
  w = Math.max(32, Math.round(w || 216)); h = Math.max(32, Math.round(h || 384)); t = +t || 0;
  let bg = cache.get(w + 'x' + h); if (!bg) { bg = sky(w, h); if (cache.size > 6) cache.clear(); cache.set(w + 'x' + h, bg); }
  if (!wiz) wiz = [0, 1, 2].map(wizard);
  const hz = bg.hz, cx = w / 2;
  ctx.save(); ctx.imageSmoothingEnabled = false;
  ctx.beginPath(); ctx.rect(0, 0, w, h); ctx.clip();
  ctx.drawImage(bg.c, 0, 0);
  // the looming foe, silhouetted against the moon, eyes burning; it breathes slowly
  const sc = Math.max(0.6, Math.min(1.6, Math.min(w / 216, h / 300) * 1.15)), bob = Math.round(Math.sin(t * 0.9) * 2);
  if (foes) foes.draw(ctx, 'star_eater', 'idle', t, Math.round(cx), Math.round(hz + 10 + bob), { scale: sc, tint: '#0c0618' });
  additive(ctx, () => glow(ctx, cx, hz - 50 * sc, 80 * sc, '#5a1a8a', 0.14 + 0.05 * Math.sin(t * 2)));
  // rune circle on the ground between them
  const ry = h * 0.07, rx = w * 0.44, ccy = Math.round(hz + (h - hz) * 0.45);
  additive(ctx, () => {
    for (const [r, a, c] of [[1, 0.9, GLOW[2]], [0.82, 0.6, GLOW[1]], [0.55, 0.45, GLOW[2]]]) alpha(ctx, a, () => { const n = Math.round(rx * 4); for (let i = 0; i < n; i++) { const q = (i / n) * TAU; px(ctx, cx + Math.cos(q) * rx * r, ccy + Math.sin(q) * ry * r, c, 1); } });
    for (let i = 0; i < 12; i++) { const q = t * 0.4 + (i / 12) * TAU, x = cx + Math.cos(q) * rx * 0.91, y = ccy + Math.sin(q) * ry * 0.91; alpha(ctx, 0.6 + 0.4 * Math.sin(t * 3 + i), () => { line(ctx, x - 1, y - 2, x + 1, y + 2, GLOW[3], 1); px(ctx, x - 2, y, GLOW[2], 1); }); }
    for (let i = 0; i < 5; i++) { const a0 = -Math.PI / 2 + i * 4 * Math.PI / 5 + t * 0.15, a1 = a0 + 4 * Math.PI / 5; alpha(ctx, 0.5, () => line(ctx, cx + Math.cos(a0) * rx * 0.55, ccy + Math.sin(a0) * ry * 0.55, cx + Math.cos(a1) * rx * 0.55, ccy + Math.sin(a1) * ry * 0.55, GLOW[1], 1)); }
    glow(ctx, cx, ccy, rx * 0.5, GLOW[0], 0.25);
    for (let i = 0; i < 8; i++) { const q = (i / 8) * TAU + 0.3, x = cx + Math.cos(q) * rx * 0.95, y = ccy + Math.sin(q) * ry * 0.95, hh = 10 + 14 * (0.5 + 0.5 * Math.sin(t * 2 + i)); for (let k = 0; k < hh; k += 2) alpha(ctx, (1 - k / hh) * 0.5, () => px(ctx, x, y - k, GLOW[2], 1)); }
  });
  // embers / motes rising through the scene
  additive(ctx, () => { for (let i = 0; i < 44; i++) { const ph = (t * (0.08 + rnd(81, i) * 0.1) + rnd(82, i)) % 1, x = rnd(83, i) * w + Math.sin(ph * 9 + i) * 4, y = h - ph * h * 1.1; alpha(ctx, Math.sin(ph * Math.PI), () => px(ctx, x, y, i % 3 ? GLOW[2] : '#ffd08a', i % 5 ? 1 : 2)); } });
  // the wizard from behind, in the foreground; the cape flutters
  const Wz = wiz[Math.floor(t * 4) % 3], ws = Math.max(1, Math.floor(Math.min(w / 216, h / 384) + 0.001));
  const wx = Math.round(cx - Wz.W * ws * 0.55), wy = Math.round(h - Wz.H * ws + 2 * ws);
  ctx.drawImage(Wz.c, wx, wy, Wz.W * ws, Wz.H * ws);
  const sx = wx + Wz.staff[0] * ws, sy = wy + Wz.staff[1] * ws, pul = 0.7 + 0.3 * Math.sin(t * 4);
  additive(ctx, () => { glow(ctx, sx, sy, 16 * pul, GLOW[1], 0.6); glow(ctx, wx + Wz.hand[0] * ws, wy + Wz.hand[1] * ws, 7, GLOW[1], 0.5); });
  disc(ctx, sx, sy, 4, GLOW[1]); disc(ctx, sx - 1, sy - 1, 2, GLOW[3]); star(ctx, sx, sy, 3 + (Math.floor(t * 8) % 2) * 2, GLOW[2]);
  for (let i = 0; i < 6; i++) { const q = t * 2 + (i / 6) * TAU; px(ctx, sx + Math.cos(q) * 9, sy + Math.sin(q) * 4, GLOW[2], 1); }
  ctx.restore();
}
