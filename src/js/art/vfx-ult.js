// Duel ultimates: a full-arena spectacle per element. Signature (g, fx, c, t, R, el).
// Area = fx.rect or the ARENA; focus = (tx,ty) or (x,y) (the foe). Phases: flash → main → fade.
import { rnd, TAU, px, line, disc, ring, zig, star, glow, spr, alpha, additive } from './vfx-kit.js';
import { BOLT } from './vfx-bolt.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const AREA = { x: 0, y: 20, w: 216, h: 212 };

/** Shared frame: clip to the arena, tint wash, opening flash, closing fade. */
function frame(g, fx, c, tint, body, dark = false) {
  const A = fx.rect || AREA, fx0 = fx.tx ?? fx.x ?? A.x + A.w / 2, fy0 = fx.ty ?? fx.y ?? A.y + A.h * 0.45;
  const fade = clamp01((1 - c.p) / 0.15);
  g.beginPath(); g.rect(A.x, A.y, A.w, A.h); g.clip();
  alpha(g, fade * (dark ? 0.4 : 0.2), () => { if (dark) { g.fillStyle = tint; g.fillRect(A.x, A.y, A.w, A.h); } else additive(g, () => { g.fillStyle = tint; g.fillRect(A.x, A.y, A.w, A.h); }); });
  // element seal: a giant rune circle sweeps out across the whole arena, and the edges burn in the element colour
  const R = fx._ramp, sp = phase(c.p, 0.02, 0.3);
  if (R && sp > 0 && sp < 1) alpha(g, (1 - sp) * 0.9, () => additive(g, () => { const rr = 10 + sp * A.w * 0.9; ring(g, fx0, fy0, Math.round(rr), R[4], 2); ring(g, fx0, fy0, Math.round(rr * 0.8), R[3], 1); for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + sp * 2; star(g, fx0 + Math.cos(a) * rr * 0.9, fy0 + Math.sin(a) * rr * 0.9, 2, R[5]); } }));
  if (R) for (let i = 0; i < 10; i++) { const a = fade * 0.35 * (1 - i / 10) ** 1.5; alpha(g, a, () => additive(g, () => { g.fillStyle = R[3]; g.fillRect(A.x + i, A.y + i, A.w - i * 2, 1); g.fillRect(A.x + i, A.y + A.h - 1 - i, A.w - i * 2, 1); g.fillRect(A.x + i, A.y + i, 1, A.h - i * 2); g.fillRect(A.x + A.w - 1 - i, A.y + i, 1, A.h - i * 2); })); }
  alpha(g, fade, () => body(A, fx0, fy0, c.p));
  if (c.p < 0.1) alpha(g, (1 - c.p / 0.1) * 0.85, () => { g.fillStyle = '#ffffff'; g.fillRect(A.x, A.y, A.w, A.h); });
}
const phase = (p, a, b) => clamp01((p - a) / (b - a));

export const ULTS = {
  fire(g, fx, c, t, R) { // meteor rain
    frame(g, fx, c, R[1], (A, X, Y, p) => {
      for (let i = 0; i < 9; i++) {
        const st = 0.05 + i * 0.08, q = phase(p, st, st + 0.22), tx = X + (rnd(c.seed, i) - 0.5) * A.w * 0.8, ty = Y + (rnd(c.seed, i + 5) - 0.5) * 50;
        if (q > 0 && q < 1) { const x = tx - 90 * (1 - q), y = ty - 160 * (1 - q); BOLT.fire(g, { x, y, angle: Math.atan2(160, 90), radius: 6, seed: i }, t); }
        else if (q >= 1) { const k = phase(p, st + 0.22, st + 0.5); if (k < 1) { alpha(g, 1 - k, () => { additive(g, () => glow(g, tx, ty, 22, R[3], 0.8)); ring(g, tx, ty, 6 + k * 26, R[4], 2); }); for (let j = 0; j < 6; j++) spr(g, 'fire', 'flame', tx + Math.cos(j) * k * 18, ty - k * 14 + Math.sin(j) * 6); } }
      }
      for (let x = A.x; x < A.x + A.w; x += 6) { const h = 8 + (Math.sin(t * 12 + x) + 1) * 6 * phase(p, 0.2, 0.4); line(g, x, A.y + A.h, x + Math.sin(t * 8 + x) * 2, A.y + A.h - h, R[3], 4); line(g, x, A.y + A.h, x, A.y + A.h - h * 0.6, R[4], 2); }
    });
  },
  ice(g, fx, c, t, R) { // crystal spikes erupt across the floor + blizzard
    frame(g, fx, c, R[2], (A, X, Y, p) => {
      for (let i = 0; i < 11; i++) {
        const q = phase(p, 0.08 + Math.abs(i - 5) * 0.04, 0.3 + Math.abs(i - 5) * 0.04), bx = A.x + (i + 0.5) * A.w / 11, by = Y + 34 + Math.abs(i - 5) * 4, h = (40 + rnd(c.seed, i) * 50) * q, w = 7 + rnd(c.seed, i + 3) * 5;
        if (h < 1) continue;
        g.fillStyle = '#1a2040'; g.beginPath(); g.moveTo(bx - w - 1, by + 1); g.lineTo(bx, by - h - 2); g.lineTo(bx + w + 1, by + 1); g.fill();
        g.fillStyle = R[2]; g.beginPath(); g.moveTo(bx - w, by); g.lineTo(bx, by - h); g.lineTo(bx + w, by); g.fill();
        g.fillStyle = R[4]; g.beginPath(); g.moveTo(bx - w * 0.6, by); g.lineTo(bx, by - h); g.lineTo(bx - 1, by); g.fill();
        line(g, bx, by - h, bx, by - h * 0.4, '#ffffff', 1);
      }
      for (let i = 0; i < 40; i++) { const ph = (t * 0.7 + rnd(c.seed, i + 20)) % 1; spr(g, 'ice', i % 3 ? 'snow' : 'shard', A.x + ((rnd(c.seed, i) * A.w + ph * 80) % A.w), A.y + ph * A.h); }
    });
  },
  water(g, fx, c, t, R) { // tidal wave sweeping across
    frame(g, fx, c, R[2], (A, X, Y, p) => {
      const front = A.x - 40 + phase(p, 0.08, 0.7) * (A.w + 80);
      for (let x = A.x; x < Math.min(A.x + A.w, front); x += 2) {
        const crest = Y - 30 + Math.sin(x * 0.07 + t * 6) * 8 - Math.max(0, 30 - (front - x)) * 0.8;
        g.fillStyle = R[1]; g.fillRect(x, crest + 6, 2, A.y + A.h - crest);
        g.fillStyle = R[2]; g.fillRect(x, crest + 2, 2, 8); g.fillStyle = R[4]; g.fillRect(x, crest, 2, 2);
        if ((x + Math.floor(t * 20)) % 9 === 0) px(g, x, crest - 2, '#ffffff', 2);
      }
      for (let i = 0; i < 14; i++) { const ph = (t * 0.9 + rnd(c.seed, i)) % 1; if (A.x + rnd(c.seed, i + 3) * A.w < front) spr(g, 'water', 'bubble', A.x + rnd(c.seed, i + 3) * A.w, A.y + A.h - ph * A.h * 0.5); }
    });
  },
  wind(g, fx, c, t, R) { // tornado on the foe
    frame(g, fx, c, R[3], (A, X, Y, p) => {
      const grow = phase(p, 0.05, 0.3);
      for (let k = 0; k < 16; k++) { const yy = Y + 40 - k * 9, rr = (8 + k * 3.2) * grow, a = t * 9 + k * 0.6; for (let j = 0; j < 3; j++) { const aa = a + j * 2.1; arc(g, X + Math.sin(t * 3 + k * 0.3) * 4, yy, rr, aa, aa + 1.6, j ? R[4] : R[5], 1); } }
      for (let i = 0; i < 12; i++) { const a = t * 6 + i * 0.52, rr = 20 + (i % 4) * 10, yy = Y + 30 - ((t * 40 + i * 13) % 120); spr(g, 'wind', i % 2 ? 'feather' : 'mote', X + Math.cos(a) * rr * grow, yy); }
      for (let i = 0; i < 10; i++) { const ph = (t * 2 + rnd(c.seed, i)) % 1, y = A.y + rnd(c.seed, i + 4) * A.h; alpha(g, 0.6, () => line(g, A.x + ph * A.w, y, A.x + ph * A.w - 24, y, R[5], 1)); }
    });
  },
  earth(g, fx, c, t, R) { // boulders + cracks + rising pillars
    frame(g, fx, c, R[2], (A, X, Y, p) => {
      const cr = phase(p, 0.1, 0.3);
      for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI + 0.2; zig(g, X, Y + 40, X + Math.cos(a) * 110 * cr, Y + 40 + Math.sin(a) * 20 * cr, c.seed + i, 3, [R[0], R[4]], 6); }
      for (let i = 0; i < 6; i++) {
        const st = 0.15 + i * 0.1, q = phase(p, st, st + 0.18), tx = X + (rnd(c.seed, i) - 0.5) * 140, ty = Y + (rnd(c.seed, i + 2) - 0.5) * 40;
        if (q > 0 && q < 1) { const y = ty - 150 * (1 - q), r = 8 + (i % 3) * 3; disc(g, tx, y, r + 1, '#1a1008'); disc(g, tx, y, r, R[2]); disc(g, tx - 2, y - 2, r - 3, R[3]); px(g, tx - r * 0.4, y - r * 0.5, R[4], 2); }
        else if (q >= 1) { const k = phase(p, st + 0.18, st + 0.45); if (k < 1) for (let j = 0; j < 8; j++) spr(g, 'earth', 'rock', tx + Math.cos(j * 0.8) * k * 26, ty - Math.sin(j * 0.8) * k * 20 + k * k * 20); }
      }
    });
  },
  lightning(g, fx, c, t, R) { // bolts from the sky
    frame(g, fx, c, R[3], (A, X, Y, p) => {
      for (let i = 0; i < 6; i++) {
        const st = 0.06 + i * 0.12, k = phase(p, st, st + 0.12);
        if (k <= 0 || k >= 1) continue;
        const tx = X + (i === 5 ? 0 : (rnd(c.seed, i) - 0.5) * 120), ty = Y + (i === 5 ? 0 : 30);
        alpha(g, 1 - k, () => { zig(g, tx + (rnd(c.seed, i + 7) - 0.5) * 40, A.y, tx, ty, c.seed + i, 10, [R[3], '#ffffff'], 9); additive(g, () => glow(g, tx, ty, 24, R[4], 0.9)); });
        if (k < 0.3) alpha(g, 0.3, () => { g.fillStyle = '#ffffff'; g.fillRect(A.x, A.y, A.w, A.h); });
      }
      for (let i = 0; i < 16; i++) star(g, A.x + rnd(Math.floor(t * 12), i) * A.w, A.y + rnd(Math.floor(t * 12), i + 40) * A.h, 1, R[5]);
    });
  },
  light(g, fx, c, t, R) { // pillar of light from above
    frame(g, fx, c, R[3], (A, X, Y, p) => {
      const w = 34 * phase(p, 0.05, 0.25) * (1 + 0.08 * Math.sin(t * 20));
      additive(g, () => { for (let k = 3; k >= 1; k--) alpha(g, 0.25 * k, () => { g.fillStyle = k === 1 ? '#ffffff' : R[3]; g.fillRect(Math.round(X - w * k / 3), A.y, Math.round(w * k / 1.5), Y + 40 - A.y); }); });
      for (let k = 0; k < 3; k++) { const ph = (t * 0.8 + k / 3) % 1; alpha(g, 1 - ph, () => ring(g, X, Y + 30, 10 + ph * 70, R[4], 1)); }
      for (let i = 0; i < 18; i++) { const ph = (t * 0.6 + rnd(c.seed, i)) % 1; spr(g, 'light', 'mote', X + (rnd(c.seed, i + 3) - 0.5) * 120, Y + 40 - ph * 160); }
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + t * 0.4; line(g, X + Math.cos(a) * 30, Y + Math.sin(a) * 30, X + Math.cos(a) * 60, Y + Math.sin(a) * 60, R[4], 1); }
    });
  },
  shadow(g, fx, c, t, R) { // darkness closes in, three giant claw slashes
    frame(g, fx, c, R[0], (A, X, Y, p) => {
      const close = phase(p, 0.05, 0.3);
      g.fillStyle = R[0];
      for (let y = A.y; y < A.y + A.h; y += 2) { const e = 70 * close + Math.sin(y * 0.2 + t * 5) * 6; g.fillRect(A.x, y, e, 2); g.fillRect(A.x + A.w - e, y, e, 2); }
      for (let i = 0; i < 3; i++) {
        const k = phase(p, 0.3 + i * 0.12, 0.45 + i * 0.12); if (k <= 0) continue;
        const ox = (i - 1) * 22, x0 = X + ox - 40, y0 = Y - 60, x1 = X + ox + 40, y1 = Y + 60, e = Math.min(1, k * 2);
        alpha(g, 1 - Math.max(0, k - 0.5) * 2, () => { line(g, x0, y0, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, R[1], 7); line(g, x0, y0, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, R[4], 3); line(g, x0, y0, x0 + (x1 - x0) * e, y0 + (y1 - y0) * e, '#ffd8ff', 1); });
      }
      if (p > 0.2) for (const s of [-1, 1]) { px(g, X + s * 30 - 1, Y - 70, '#ff4a8a', 3); px(g, X + s * 30, Y - 70, '#ffffff', 1); }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t; spr(g, 'shadow', 'smoke', X + Math.cos(a) * 70 * (1 - close * 0.5), Y + Math.sin(a) * 60); }
    }, true);
  },
  nature(g, fx, c, t, R) { // thorn vines rise and bind, petal storm
    frame(g, fx, c, R[2], (A, X, Y, p) => {
      const grow = phase(p, 0.05, 0.5);
      for (let v = 0; v < 6; v++) {
        const bx = A.x + (v + 0.5) * A.w / 6, pts = [];
        for (let j = 0; j <= 20; j++) { const k = (j / 20) * grow, y = A.y + A.h - k * (A.y + A.h - Y + 20), x = bx + (X - bx) * k * 0.8 + Math.sin(k * 9 + v) * 10; pts.push([x, y]); }
        for (let j = 1; j < pts.length; j++) { line(g, pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1], R[1], 5); line(g, pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1], R[3], 2); if (j % 4 === 0) spr(g, 'nature', j % 8 ? 'thorn' : 'leaf', pts[j][0] + 3, pts[j][1]); }
      }
      for (let i = 0; i < 30; i++) { const ph = (t * 0.5 + rnd(c.seed, i)) % 1; spr(g, 'nature', 'petal', A.x + ((rnd(c.seed, i + 2) * A.w + ph * 120) % A.w), A.y + ph * A.h); }
    });
  },
  arcane(g, fx, c, t, R, el) { // giant rune circle + star beams
    frame(g, fx, c, R[2], (A, X, Y, p) => {
      const grow = phase(p, 0.05, 0.3), rr = 64 * grow;
      ring(g, X, Y, rr, R[4], 2); ring(g, X, Y, rr * 0.78, R[3], 1);
      for (let i = 0; i < 12; i++) { const a = t * 0.8 + (i / 12) * TAU; spr(g, el || 'arcane', 'rune2', X + Math.cos(a) * rr * 0.89, Y + Math.sin(a) * rr * 0.89); }
      for (let i = 0; i < 5; i++) { const a0 = -t * 0.5 + (i / 5) * TAU, a1 = -t * 0.5 + ((i + 2) / 5) * TAU; line(g, X + Math.cos(a0) * rr * 0.75, Y + Math.sin(a0) * rr * 0.75, X + Math.cos(a1) * rr * 0.75, Y + Math.sin(a1) * rr * 0.75, R[4], 1); }
      const k = phase(p, 0.45, 0.75);
      if (k > 0) { for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; alpha(g, 1 - k, () => line(g, X, Y, X + Math.cos(a) * 150 * k, Y + Math.sin(a) * 150 * k, '#ffffff', 2)); } additive(g, () => glow(g, X, Y, 40 * (1 - k) + 10, R[4], 0.9)); }
    });
  },
};
/** Flattened arc (tornado rings). */
function arc(g, x, y, r, a0, a1, c, w = 1) { g.fillStyle = c; const n = Math.max(4, Math.ceil(Math.abs(a1 - a0) * r)); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; g.fillRect(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r * 0.35), w, w); } }
