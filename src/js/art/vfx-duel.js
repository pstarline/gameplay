// Duel VFX (contract v2): `${el}.${role}`, `hit.${el}`, `foe.missile.${el}`.
// fx = { x, y, tx?, ty?, z?, scale?, life, age?, seed? }. Progress = age / life, where age is fx.age
// when given, otherwise the t passed to draw() (seconds since the effect started).
import { E, rnd, TAU, clamp01, px, line, disc, ring, arc, zig, star, glow, spr, alpha, additive, fill } from './vfx-kit.js';
import { BOLT } from './vfx-bolt.js';
import { WARDS } from './vfx-dward.js';
import { ULTS } from './vfx-ult.js';
import { impactFrame } from './vfx-impact.js';

/** Particle sprites + accents per element. */
export const ELS = {
  fire: { p: 'ember', q: 'flame' }, ice: { p: 'shard', q: 'snow' }, water: { p: 'drop', q: 'bubble' },
  wind: { p: 'feather', q: 'mote' }, earth: { p: 'rock', q: 'rockL' }, lightning: { p: 'spark', q: 'mote' },
  light: { p: 'mote', q: 'spark' }, shadow: { p: 'smoke', q: 'skull' }, nature: { p: 'leaf', q: 'petal' }, arcane: { p: 'rune2', q: 'mote' },
};
export const ROLES = ['attack', 'ward', 'reflect', 'interrupt', 'break', 'burst', 'curse', 'ult'];

export function clock(fx, t) {
  const age = typeof fx.age === 'number' ? fx.age : (t || 0), L = fx.life || 1;
  return { age, p: clamp01(age / L), L, s: fx.scale || 1, seed: fx.seed || 1 };
}
export const env = (p, a = 0.08, b = 0.25) => clamp01(Math.min(a > 0 ? p / a : 1, b > 0 ? (1 - p) / b : 1));
const lerp = (a, b, k) => a + (b - a) * k;
const tgt = (fx) => [fx.tx ?? 108, fx.ty ?? 110];
const src = (fx) => [fx.x ?? 150, fx.y ?? 200];

/** Impact burst for an element at (x,y), progress k 0..1, size s. */
export function impact(g, el, x, y, k, s = 1, seed = 1) {
  const R = E(el).r, S = ELS[el] || ELS.arcane;
  if (k < 0.18) additive(g, () => { glow(g, x, y, 16 * s, R[4], 0.9 * (1 - k / 0.18)); disc(g, x, y, Math.round((6 - k * 20) * s), '#ffffff'); });
  alpha(g, 1 - k, () => { ring(g, x, y, Math.round((4 + k * 22) * s), R[4], k < 0.4 ? 2 : 1); if (k > 0.1) ring(g, x, y, Math.round((2 + k * 14) * s), R[3], 1); });
  for (let i = 0; i < 10; i++) {
    const a = rnd(seed, i) * TAU, v = (12 + rnd(seed, i + 30) * 16) * s, d = v * (1 - (1 - k) * (1 - k));
    const xx = x + Math.cos(a) * d, yy = y + Math.sin(a) * d + (el === 'earth' || el === 'water' ? k * k * 14 : el === 'fire' ? -k * 8 : 0);
    if (k < 0.85) { if (i % 2) spr(g, el, S.p, xx, yy); else px(g, xx, yy, i % 4 ? R[4] : '#ffffff', k < 0.5 ? 2 : 1); }
  }
  if (el === 'lightning' && k < 0.5) for (let i = 0; i < 3; i++) { const a = rnd(seed + 3, i) * TAU; zig(g, x, y, x + Math.cos(a) * 18 * s, y + Math.sin(a) * 18 * s, seed + i + Math.floor(k * 10), 3, [R[2], '#ffffff'], 3); }
  if (el === 'ice' && k < 0.7) for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU + 0.3; line(g, x, y, x + Math.cos(a) * 12 * s * (0.5 + k), y + Math.sin(a) * 12 * s * (0.5 + k), R[4], 1); }
}

/** Point along a gentle arc from a to b at q (0..1). */
function arcPt(a, b, q, lift) { return [lerp(a[0], b[0], q), lerp(a[1], b[1], q) - Math.sin(q * Math.PI) * lift]; }

function attack(el) {
  const bolt = BOLT[el] || BOLT.arcane, S = ELS[el];
  return (g, fx, t) => {
    const c = clock(fx, t), a = src(fx), b = tgt(fx), F = 0.72;
    if (c.p < F) {
      const q = c.p / F, e = q * q * (3 - 2 * q) * 0.35 + q * 0.65, [x, y] = arcPt(a, b, e, 16), [x2, y2] = arcPt(a, b, Math.min(1, e + 0.02), 16);
      for (let k = 1; k <= 7; k++) { // trail
        const [tx, ty] = arcPt(a, b, Math.max(0, e - k * 0.035), 16);
        alpha(g, (1 - k / 8) * 0.9, () => (k % 2 ? spr(g, el, S.p, tx + Math.sin(t * 20 + k) * 2, ty) : px(g, tx, ty, E(el).r[4], 2)));
      }
      bolt(g, { x, y, angle: Math.atan2(y2 - y, x2 - x), radius: Math.max(2, Math.round((3 + 5 * (1 - q)) * c.s)), seed: c.seed }, t);
      if (q < 0.15) additive(g, () => glow(g, a[0], a[1], 10 * c.s, E(el).r[4], 0.8 * (1 - q / 0.15)));
    } else { if (fx.perfect) { impactFrame(g, b[0], b[1], c.age - F * c.L, [E(el).r[2], E(el).r[4]], fx.rect, c.seed); if (c.age - F * c.L < 0.045) return; } impact(g, el, b[0], b[1], (c.p - F) / (1 - F), (fx.perfect ? 1.5 : 1.1) * c.s, c.seed); }
  };
}

function reflect(el) {
  return (g, fx, t) => {
    const c = clock(fx, t), R = E(el).r, x = fx.x ?? 108, y = fx.y ?? 170, s = c.s, fade = env(c.p, 0.04, 0.35);
    const w = Math.round(26 * s * Math.min(1, c.age / 0.06 + 0.4)), h = Math.round(38 * s * Math.min(1, c.age / 0.06 + 0.4));
    if (c.age < 0.08) additive(g, () => { g.globalAlpha *= 0.5 * (1 - c.age / 0.08); g.fillStyle = '#ffffff'; g.fillRect(x - 120, y - 120, 240, 240); });
    alpha(g, fade, () => {
      additive(g, () => { // mirror pane (diamond) with element rim
        for (let j = -h; j <= h; j++) { const ww = Math.round(w * (1 - Math.abs(j) / h)); alpha(g, 0.22, () => { g.fillStyle = R[4]; g.fillRect(x - ww, y + j, ww * 2 + 1, 1); }); }
      });
      line(g, x - w, y, x, y - h, R[4], 2); line(g, x, y - h, x + w, y, R[4], 2); line(g, x + w, y, x, y + h, R[3], 2); line(g, x, y + h, x - w, y, R[3], 2);
      line(g, x - w + 3, y, x, y - h + 4, '#ffffff', 1);
      const k = (c.age * 2.6) % 1, gx = x - w + k * w * 2; // glint sweep
      alpha(g, 0.9, () => { line(g, gx - 6, y + 10, gx + 6, y - 10, '#ffffff', 2); line(g, gx + 4, y + 10, gx + 10, y - 2, '#ffffff', 1); });
      star(g, x - w * 0.4, y - h * 0.45, 3 + (Math.floor(t * 12) % 2), '#ffffff');
      for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + t, d = w + 6 + ((c.age * 30 + i * 3) % 12); spr(g, el, (ELS[el] || ELS.arcane).q, x + Math.cos(a) * d, y + Math.sin(a) * d * 1.3); }
    });
  };
}

function interrupt(el) {
  return (g, fx, t) => {
    const c = clock(fx, t), R = E(el).r, [cx, cy] = fx.tx !== undefined ? tgt(fx) : [fx.x ?? 108, fx.y ?? 110], s = c.s;
    const L = 76 * s, ang = -0.32, ux = Math.cos(ang), uy = Math.sin(ang), draw = Math.min(1, c.p / 0.2), split = Math.max(0, (c.p - 0.25) / 0.75);
    const x0 = cx - ux * L, y0 = cy - uy * L, x1 = x0 + ux * L * 2 * draw, y1 = y0 + uy * L * 2 * draw;
    alpha(g, 1 - split, () => {
      for (const sgn of [-1, 1]) {
        const ox = -uy * sgn * split * 8, oy = ux * sgn * split * 8;
        additive(g, () => line(g, x0 + ox, y0 + oy, x1 + ox, y1 + oy, R[3], 5));
        line(g, x0 + ox, y0 + oy, x1 + ox, y1 + oy, R[4], 3);
        line(g, x0 + ox, y0 + oy, x1 + ox, y1 + oy, '#ffffff', 1);
        if (split === 0) break;
      }
      if (draw < 1) { star(g, x1, y1, 4, '#ffffff'); additive(g, () => glow(g, x1, y1, 8, R[4], 0.8)); }
    });
    for (let i = 0; i < 14; i++) { // sparks thrown off the cut
      const k = rnd(c.seed, i), st = k * 0.2; if (c.p < st) continue;
      const q = Math.min(1, (c.p - st) / 0.5), x = x0 + ux * L * 2 * k, y = y0 + uy * L * 2 * k, dir = i % 2 ? 1 : -1;
      alpha(g, 1 - q, () => px(g, x - uy * dir * q * 16 + ux * q * 6, y + ux * dir * q * 16 + q * q * 10, i % 3 ? R[4] : '#ffffff', q < 0.5 ? 2 : 1));
    }
  };
}

function pierce(el) {
  return (g, fx, t) => {
    const c = clock(fx, t), R = E(el).r, a = src(fx), b = tgt(fx), F = 0.3;
    if (c.p < F) {
      const q = c.p / F, x = lerp(a[0], b[0], q), y = lerp(a[1], b[1], q), dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1;
      const len = (34 - 18 * q) * c.s, ux = dx / d, uy = dy / d, w = Math.max(1, Math.round(4 - 2 * q));
      for (let k = 1; k < 6; k++) alpha(g, 0.6 - k * 0.1, () => spr(g, el, (ELS[el] || ELS.arcane).p, x - ux * (len + k * 6), y - uy * (len + k * 6)));
      additive(g, () => line(g, x - ux * len, y - uy * len, x, y, R[3], w + 4));
      line(g, x - ux * len, y - uy * len, x, y, R[3], w + 2); line(g, x - ux * len * 0.8, y - uy * len * 0.8, x, y, R[5], w);
      line(g, x - uy * 4, y + ux * 4, x + ux * 6, y + uy * 6, '#ffffff', 2); line(g, x + uy * 4, y - ux * 4, x + ux * 6, y + uy * 6, '#ffffff', 2);
    } else {
      const k = (c.p - F) / (1 - F), [x, y] = b;
      if (k < 0.15) additive(g, () => glow(g, x, y, 22, '#ffffff', 0.9 * (1 - k / 0.15)));
      alpha(g, 1 - k, () => { for (let i = 0; i < 7; i++) { const an = (i / 7) * TAU + 0.4, l = (10 + rnd(c.seed, i) * 14) * Math.min(1, k * 4); line(g, x, y, x + Math.cos(an) * l, y + Math.sin(an) * l, i % 2 ? R[4] : '#ffffff', 1); } });
      shards(g, x, y, k, c.seed, [R[3], R[4], '#ffffff'], 12, c.s);
      alpha(g, 1 - k, () => ring(g, x, y, Math.round(6 + k * 30), R[4], 1));
    }
  };
}
/** Flying triangular shards (used by break and guardBreak). */
export function shards(g, x, y, k, seed, cols, n = 12, s = 1) {
  for (let i = 0; i < n; i++) {
    const a = rnd(seed, i + 3) * TAU, v = (16 + rnd(seed, i + 7) * 26) * s, d = v * (1 - (1 - k) * (1 - k));
    const sx = x + Math.cos(a) * d, sy = y + Math.sin(a) * d * 0.8 + k * k * 30, r = Math.max(1, Math.round((3 + rnd(seed, i) * 3) * (1 - k * 0.5)));
    const spin = k * 8 + i, ex = Math.cos(spin) * r, ey = Math.sin(spin) * r;
    alpha(g, 1 - k * k, () => { line(g, sx - ex, sy - ey, sx + ex, sy + ey, cols[i % cols.length], 2); px(g, sx + ex, sy + ey, '#ffffff', 1); });
  }
}

function burstFx(el) {
  const bolt = BOLT[el] || BOLT.arcane;
  return (g, fx, t) => {
    const c = clock(fx, t), a = src(fx), b = tgt(fx), n = 5;
    for (let i = 0; i < n; i++) {
      const st = i * 0.13, q = (c.p - st) / 0.2;
      const jx = (rnd(c.seed, i) - 0.5) * 26, jy = (rnd(c.seed, i + 9) - 0.5) * 30, side = i % 2 ? -10 : 10;
      if (q > 0 && q < 1) {
        const x = lerp(a[0] + side, b[0] + jx, q), y = lerp(a[1], b[1] + jy, q) - Math.sin(q * Math.PI) * 10;
        bolt(g, { x, y, angle: Math.atan2(b[1] + jy - a[1], b[0] + jx - a[0] - side), radius: Math.max(2, Math.round(4 - 2 * q)), seed: c.seed + i }, t);
      } else if (q >= 1 && q < 2.2) impact(g, el, b[0] + jx, b[1] + jy, (q - 1) / 1.2, 0.6 * c.s, c.seed + i);
    }
  };
}

function curse(el) {
  return (g, fx, t) => {
    const c = clock(fx, t), R = E(el).r, [x, y] = fx.tx !== undefined ? tgt(fx) : [fx.x ?? 108, fx.y ?? 110];
    const grow = Math.min(1, c.age / 0.45), fade = env(c.p, 0.05, 0.2), Rm = 26 * c.s * grow, rot = t * 1.6;
    const dark = el === 'light' ? R[2] : R[0];
    alpha(g, fade, () => {
      additive(g, () => glow(g, x, y, Rm + 6, R[2], 0.25));
      for (let arm = 0; arm < 3; arm++) for (let k = 0; k < 40; k++) { // three-armed spiral
        const th = (k / 40) * 3.6, r = (k / 40) * Rm, an = rot + arm * (TAU / 3) + th;
        const xx = x + Math.cos(an) * r, yy = y + Math.sin(an) * r * 0.85;
        px(g, xx + 1, yy + 1, dark, 2); px(g, xx, yy, k % 6 === 0 ? R[5] : R[3], k > 30 ? 1 : 2);
      }
      ring(g, x, y, Math.round(Rm + 2), R[3], 1);
      arc(g, x, y, Math.round(Rm + 5), -rot, -rot + 2.4, R[4], 1); arc(g, x, y, Math.round(Rm + 5), -rot + Math.PI, -rot + Math.PI + 2.4, R[4], 1);
      for (let i = 0; i < 4; i++) { const an = -rot * 0.7 + (i / 4) * TAU; spr(g, el, i % 2 ? 'rune2' : (ELS[el] || ELS.arcane).p, x + Math.cos(an) * (Rm + 9), y + Math.sin(an) * (Rm + 9) * 0.85); }
      disc(g, x, y, Math.round(3 * grow), dark); px(g, x, y, R[5], 1);
      for (let i = 0; i < 5; i++) { const ph = (t * 0.8 + rnd(c.seed, i)) % 1; alpha(g, 1 - ph, () => disc(g, x + (rnd(c.seed, i + 5) - 0.5) * Rm * 1.6, y + Rm * 0.4 + ph * 22, 1, dark)); }
    });
  };
}

function wrapWard(el) { const f = WARDS[el] || WARDS.arcane; return (g, fx, t) => { const c = clock(fx, t); f(g, fx.x ?? 108, fx.y ?? 172, c, t, E(el).r, el); }; }
function wrapUlt(el) { const f = ULTS[el] || ULTS.arcane; return (g, fx, t) => { const c = clock(fx, t); f(g, { ...fx, _ramp: E(el).r }, c, t, E(el).r, el); }; }

const MAKERS = { attack, ward: wrapWard, reflect, interrupt, break: pierce, burst: burstFx, curse, ult: wrapUlt };
/** Resolve a duel role effect for an element (null if the role is unknown). */
export function duelRole(el, role) { const m = MAKERS[role]; return m ? m(el) : null; }

export function duelHit(el) { return (g, fx, t) => { const c = clock(fx, t), x = fx.x ?? 108, y = fx.y ?? 110; if (fx.perfect) { impactFrame(g, x, y, c.age, [E(el).r[2], E(el).r[4]], fx.rect, c.seed); if (c.age < 0.045) return; } impact(g, el, x, y, c.p, (fx.perfect ? 1.6 : 1.2) * c.s, c.seed); }; }

/** Enemy projectile flying toward the camera: z 0 (far, at x,y) → 1 (at camera, tx,ty). */
export function foeMissile(el) {
  return (g, fx, t) => {
    const c = clock(fx, t), R = E(el).r, z = clamp01(typeof fx.z === 'number' ? fx.z : c.p), a = [fx.x ?? 108, fx.y ?? 100], b = [fx.tx ?? 108, fx.ty ?? 210];
    const e = z * z, x = lerp(a[0], b[0], e), y = lerp(a[1], b[1], e), r = Math.max(1, Math.round((2 + 13 * e) * c.s));
    for (let k = 3; k >= 1; k--) { const zz = Math.max(0, z - k * 0.07), ee = zz * zz; alpha(g, 0.25 * (4 - k), () => disc(g, lerp(a[0], b[0], ee), lerp(a[1], b[1], ee), Math.max(1, Math.round((2 + 13 * ee) * c.s * 0.8)), R[2])); }
    additive(g, () => glow(g, x, y, r * 2 + 3, R[3], 0.55));
    disc(g, x, y, r + 1, R[0]); disc(g, x, y, r, R[2]); disc(g, x - r * 0.15, y - r * 0.15, Math.max(1, r * 0.72), R[3]);
    disc(g, x - r * 0.3, y - r * 0.3, Math.max(0, r * 0.38), R[5]);
    const spin = t * 9;
    for (let i = 0; i < 4; i++) { const an = spin + (i / 4) * TAU, d = r + 2 + r * 0.3; if (i % 2 === 0) spr(g, el, (ELS[el] || ELS.arcane).p, x + Math.cos(an) * d, y + Math.sin(an) * d); else px(g, x + Math.cos(an) * d, y + Math.sin(an) * d, R[5], r > 8 ? 2 : 1); }
    if (el === 'lightning' && r > 3) zig(g, x - r, y, x + r, y + 1, Math.floor(t * 20), 2, [null, '#ffffff'], 3);
    if (z > 0.85) additive(g, () => fill(g, x, y, r * 3, R[3], (z - 0.85) * 1.4));
  };
}
