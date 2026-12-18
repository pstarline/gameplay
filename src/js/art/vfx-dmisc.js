// Element-free duel VFX: clash, parry, reflect, interrupt, guardBreak, hurt, channel, smear, fizzle, stamp.
import { rnd, TAU, px, line, disc, ring, star, glow, alpha, additive } from './vfx-kit.js';
import { clock, env, shards } from './vfx-duel.js';
import { impactFrame } from './vfx-impact.js';

const AREA = { x: 0, y: 20, w: 216, h: 212 };
const C = (fx, dx = 108, dy = 120) => [fx.x ?? dx, fx.y ?? dy];
const INK = ['#05030a', '#140a22', '#2c1640', '#5a3a7a'];

export const DMISC = {
  perfect(g, fx, t) { // generic perfect-cast punctuation (fx.x/y = where it landed)
    const c = clock(fx, t), [x, y] = C(fx, 108, 110);
    impactFrame(g, x, y, c.age, ['#d0a030', '#fff4b0'], fx.rect, c.seed);
    if (c.age >= 0.045) alpha(g, 1 - c.p, () => { ring(g, x, y, Math.round(10 + c.p * 50), '#fff4b0', 2); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU, d = 12 + c.p * 40; star(g, x + Math.cos(a) * d, y + Math.sin(a) * d, 2, '#ffffff'); } });
  },
  clash(g, fx, t) { // two forces meet: white-gold starburst, ring, sparks
    const c = clock(fx, t), [x, y] = C(fx), k = c.p, s = c.s;
    if (k < 0.2) additive(g, () => glow(g, x, y, 26 * s, '#ffe080', 0.9 * (1 - k / 0.2)));
    alpha(g, 1 - k, () => {
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, l = (i % 2 ? 10 : 22) * s * (0.4 + k); line(g, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, i % 2 ? '#ffd040' : '#ffffff', i % 2 ? 1 : 2); }
      ring(g, x, y, Math.round((4 + k * 30) * s), '#ffe8a0', k < 0.3 ? 2 : 1);
    });
    for (let i = 0; i < 14; i++) { const a = rnd(c.seed, i) * TAU, d = (10 + rnd(c.seed, i + 20) * 30) * s * (1 - (1 - k) ** 2); alpha(g, 1 - k, () => px(g, x + Math.cos(a) * d, y + Math.sin(a) * d + k * k * 12, i % 3 ? '#ffd040' : '#ffffff', k < 0.4 ? 2 : 1)); }
  },
  parry(g, fx, t) { // bright spark ring
    const c = clock(fx, t), [x, y] = C(fx, 108, 170), k = c.p, s = c.s;
    impactFrame(g, x, y, c.age, ['#4a8ad0', '#c8e8ff'], fx.rect, c.seed);
    if (c.age < 0.11) return;
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5, l = (30 + 40 * k) * s; alpha(g, (1 - k) * 0.9, () => line(g, x + Math.cos(a) * l * 0.4, y + Math.sin(a) * l * 0.4, x + Math.cos(a) * l, y + Math.sin(a) * l, '#ffffff', 2)); }
    additive(g, () => glow(g, x, y, (14 + k * 20) * s, '#c8e8ff', 0.8 * (1 - k)));
    alpha(g, 1 - k, () => { ring(g, x, y, Math.round((8 + k * 44) * s), '#ffffff', k < 0.3 ? 3 : 2); ring(g, x, y, Math.round((4 + k * 30) * s), '#9ad0ff', 1); });
    for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = (8 + k * 48) * s; alpha(g, 1 - k, () => star(g, x + Math.cos(a) * d, y + Math.sin(a) * d, i % 2 ? 1 : 2, i % 4 ? '#ffffff' : '#ffe060')); }
    star(g, x, y, Math.round(8 * (1 - k)) + 1, '#ffffff');
  },
  reflect(g, fx, t) { // silver mirror flash
    const c = clock(fx, t), [x, y] = C(fx, 108, 170), f = env(c.p, 0.03, 0.4), w = 28 * c.s, h = 40 * c.s;
    alpha(g, f, () => {
      additive(g, () => { glow(g, x, y, 30 * c.s, '#e8f4ff', 0.6); for (let j = -h; j <= h; j++) { const ww = Math.round(w * (1 - Math.abs(j) / h)); alpha(g, 0.25, () => { g.fillStyle = '#e8f4ff'; g.fillRect(x - ww, y + j, ww * 2 + 1, 1); }); } });
      line(g, x - w, y, x, y - h, '#ffffff', 2); line(g, x, y - h, x + w, y, '#ffffff', 2); line(g, x + w, y, x, y + h, '#a8c8e8', 2); line(g, x, y + h, x - w, y, '#a8c8e8', 2);
      const k = (c.age * 3) % 1, gx = x - w + k * w * 2; line(g, gx - 6, y + 10, gx + 6, y - 10, '#ffffff', 2);
      star(g, x - w * 0.35, y - h * 0.4, 4, '#ffffff');
    });
  },
  interrupt(g, fx, t) { // white slicing line across the foe
    const c = clock(fx, t), [cx, cy] = C(fx, 108, 110), L = 80 * c.s, d = Math.min(1, c.p / 0.18), sp = Math.max(0, (c.p - 0.25) / 0.75);
    const x0 = cx - L, y0 = cy + 24, x1 = x0 + 2 * L * d, y1 = y0 - 48 * d;
    alpha(g, 1 - sp, () => { for (const o of sp ? [-1, 1] : [0]) { line(g, x0, y0 + o * sp * 8, x1, y1 + o * sp * 8, '#c8d8ff', 4); line(g, x0, y0 + o * sp * 8, x1, y1 + o * sp * 8, '#ffffff', 2); } if (d < 1) star(g, x1, y1, 4, '#ffffff'); });
  },
  guardBreak(g, fx, t) { // shield shards + crack flash
    const c = clock(fx, t), [x, y] = C(fx, 108, 110), k = c.p;
    impactFrame(g, x, y, c.age, ['#c49446', '#fff0c0'], fx.rect, c.seed, 1.2);
    if (c.age < 0.045) return;
    if (k < 0.15) additive(g, () => glow(g, x, y, 28 * c.s, '#ffffff', 0.9 * (1 - k / 0.15)));
    alpha(g, Math.max(0, 1 - k * 2), () => { for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.3; let px0 = x, py0 = y; for (let s = 1; s <= 3; s++) { const nx = x + Math.cos(a + (rnd(c.seed, i * 3 + s) - 0.5) * 0.6) * s * 9 * c.s, ny = y + Math.sin(a + (rnd(c.seed, i * 3 + s) - 0.5) * 0.6) * s * 9 * c.s; line(g, px0, py0, nx, ny, '#ffffff', 1); px0 = nx; py0 = ny; } } });
    shards(g, x, y, k, c.seed, ['#a8b6c8', '#6a7890', '#e6f0f8', '#c49446'], 16, 1.2 * c.s);
    alpha(g, 1 - k, () => ring(g, x, y, Math.round(8 + k * 40), '#e6f0f8', 1));
  },
  hurt(g, fx, t) { // red vignette at the arena edges
    const c = clock(fx, t), A = fx.rect || AREA, k = env(c.p, 0.02, 0.7), th = Math.round(14 * (fx.scale || 1));
    for (let i = 0; i < th; i++) {
      const a = k * 0.55 * (1 - i / th) ** 1.6; if (a <= 0.01) continue;
      alpha(g, a, () => { g.fillStyle = i < 2 ? '#7a0010' : '#c01020'; g.fillRect(A.x + i, A.y + i, A.w - i * 2, 1); g.fillRect(A.x + i, A.y + A.h - 1 - i, A.w - i * 2, 1); g.fillRect(A.x + i, A.y + i, 1, A.h - i * 2); g.fillRect(A.x + A.w - 1 - i, A.y + i, 1, A.h - i * 2); });
    }
    if (c.p < 0.1) alpha(g, 0.25 * (1 - c.p / 0.1), () => { g.fillStyle = '#ff2030'; g.fillRect(A.x, A.y, A.w, A.h); });
  },
  channel(g, fx, t) { // enemy charge ring: fills with fx.p (or progress), rising light
    const c = clock(fx, t), [x, y] = C(fx, 108, 110), k = typeof fx.p === 'number' ? Math.max(0, Math.min(1, fx.p)) : c.p, r = Math.round(22 * c.s);
    ring(g, x, y, r, '#2a1a4a', 3);
    g.fillStyle = k > 0.7 ? '#ff6a8a' : '#c070ff';
    for (let i = 0, n = Math.round(80 * k); i < n; i++) { const a = -Math.PI / 2 + (i / 80) * TAU; g.fillRect(Math.round(x + Math.cos(a) * r) - 1, Math.round(y + Math.sin(a) * r) - 1, 2, 2); }
    additive(g, () => glow(g, x, y, r * (0.6 + k * 0.6), k > 0.7 ? '#ff4a6a' : '#a040ff', 0.25 + k * 0.3));
    for (let i = 0; i < 8; i++) { const ph = (t * 1.2 + i / 8) % 1, a = (i / 8) * TAU; alpha(g, 1 - ph, () => px(g, x + Math.cos(a) * r * (1 - ph), y + Math.sin(a) * r * (1 - ph), '#e0b0ff', 1)); }
  },
  smear(g, fx, t) { // ink blot that splats onto the pad
    const c = clock(fx, t), [x, y] = C(fx, 108, 314), s = c.s, grow = Math.min(1, c.age / 0.12), f = env(c.p, 0.01, 0.2), R0 = 18 * s * grow;
    alpha(g, f, () => {
      for (let i = 0; i < 9; i++) { const a = rnd(c.seed, i) * TAU, d = R0 * (0.3 + rnd(c.seed, i + 9) * 0.5); disc(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, R0 * (0.35 + rnd(c.seed, i + 3) * 0.3), INK[1]); }
      disc(g, x, y, R0 * 0.75, INK[1]); disc(g, x - R0 * 0.2, y - R0 * 0.2, R0 * 0.35, INK[2]);
      for (let i = 0; i < 7; i++) { const a = rnd(c.seed, i + 30) * TAU, d = R0 * (1.1 + rnd(c.seed, i + 40) * 0.5); disc(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 1 + rnd(c.seed, i) * 2 * s, INK[1]); }
      for (let i = 0; i < 4; i++) { const dx = (rnd(c.seed, i + 50) - 0.5) * R0 * 1.2, len = Math.min(1, c.age / 1.5) * (6 + rnd(c.seed, i + 60) * 10) * s; line(g, x + dx, y, x + dx, y + R0 * 0.5 + len, INK[1], 2); disc(g, x + dx, y + R0 * 0.5 + len, 1.5, INK[1]); }
      px(g, x - R0 * 0.35, y - R0 * 0.35, INK[3], 2);
    });
  },
  fizzle(g, fx, t) { // grey puff + a few dying sparks
    const c = clock(fx, t), [x, y] = C(fx, 108, 314), k = c.p;
    for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + rnd(c.seed, i), d = 4 + k * 12; alpha(g, (1 - k) * 0.8, () => { disc(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6 - k * 8, 4 - k * 2, '#6a6470'); disc(g, x + Math.cos(a) * d - 1, y + Math.sin(a) * d * 0.6 - k * 8 - 1, 2.5 - k * 1.5, '#9a94a0'); }); }
    for (let i = 0; i < 5; i++) { const a = rnd(c.seed, i + 7) * TAU; alpha(g, 1 - k, () => px(g, x + Math.cos(a) * k * 16, y + Math.sin(a) * k * 10 + k * k * 10, '#c8b8a0', 1)); }
  },
  stamp(g, fx, t) { // seal thump: shrinking square flash + ink/gold dust ring
    const c = clock(fx, t), [x, y] = C(fx, 108, 314), k = c.p, s = c.s;
    if (k < 0.25) { const q = k / 0.25, h = Math.round((20 + (1 - q) * 14) * s); alpha(g, 1 - q, () => { g.strokeStyle = '#ffffff'; g.lineWidth = 2; g.strokeRect(x - h, y - h * 0.6, h * 2, h * 1.2); }); }
    alpha(g, 1 - k, () => { for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, d = (18 + k * 22) * s; px(g, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.6, i % 2 ? '#c49446' : '#5a4632', 2); } });
  },
};
