// ward (circle around x,y with radius) and trap (floor glyph) for all 10 elements.
import { E, rnd, TAU, px, line, disc, ring, arc, zig, star, glow, spr, alpha, env, additive, fill } from './vfx-kit.js';

const R0 = (fx, d = 14) => fx.radius || d;
const pulse = (t, k = 6) => (Math.sin(t * k) + 1) / 2;

export const WARD = {
  fire(g, fx, t, p) { // flame curtain
    const R = E('fire').r, r = R0(fx);
    alpha(g, env(p, 0.1, 0.15), () => {
      fill(g, fx.x, fx.y, r, R[2], 0.25);
      ring(g, fx.x, fx.y, r, R[2], 2);
      const n = Math.max(8, Math.round(r * 0.9));
      for (let i = 0; i < n; i++) { const a = i / n * TAU + t * 0.8, x = fx.x + Math.cos(a) * r, y = fx.y + Math.sin(a) * r, h = 3 + Math.round(pulse(t * 3 + i, 7) * 4); line(g, x, y, x, y - h, R[3], 2); px(g, x, y - h - 1, R[4]); }
    });
  },
  ice(g, fx, t, p) { // ring of crystal shards
    const R = E('ice').r, r = R0(fx), grow = Math.min(1, p / 0.12);
    alpha(g, env(p, 0, 0.15), () => {
      fill(g, fx.x, fx.y, r, R[3], 0.2);
      ring(g, fx.x, fx.y, r, R[4], 1);
      const n = Math.max(6, Math.round(r / 2.5));
      for (let i = 0; i < n; i++) { const a = i / n * TAU, x = fx.x + Math.cos(a) * r, y = fx.y + Math.sin(a) * r, h = Math.round((5 + (i % 3) * 2) * grow); line(g, x - 1, y, x, y - h, R[4], 2); line(g, x + 1, y, x, y - h, R[2], 1); px(g, x, y - h, '#ffffff'); }
    });
  },
  water(g, fx, t, p) { // bubble film
    const R = E('water').r, r = R0(fx) + Math.round(Math.sin(t * 5));
    alpha(g, env(p, 0.1, 0.15), () => {
      fill(g, fx.x, fx.y, r, R[3], 0.22);
      ring(g, fx.x, fx.y, r, R[4], 1); ring(g, fx.x, fx.y, r - 2, R[3], 1);
      arc(g, fx.x, fx.y, r - 3, 3.6, 4.6, '#ffffff', 2); px(g, fx.x + r * 0.5, fx.y + r * 0.5, '#ffffff', 2);
      for (let i = 0; i < 3; i++) { const ph = (t * 0.7 + i / 3) % 1; alpha(g, 1 - ph, () => ring(g, fx.x, fx.y, r + ph * 6, R[4], 1)); }
    });
  },
  wind(g, fx, t, p) { // whirlwind barrier
    const R = E('wind').r, r = R0(fx);
    alpha(g, env(p, 0.1, 0.15), () => {
      for (let k = 0; k < 4; k++) { const a = t * 9 + k * TAU / 4; arc(g, fx.x, fx.y, r - (k % 2) * 3, a, a + 1.4, k % 2 ? R[3] : R[4], 2); }
      for (let i = 0; i < 6; i++) { const a = -t * 6 + i; spr(g, 'wind', 'feather', fx.x + Math.cos(a) * (r + 2), fx.y + Math.sin(a) * (r + 2)); }
    });
  },
  earth(g, fx, t, p) { // ring of standing stones
    const R = E('earth').r, r = R0(fx), rise = Math.min(1, p / 0.1);
    alpha(g, env(p, 0, 0.12), () => {
      const n = Math.max(6, Math.round(r / 3));
      for (let i = 0; i < n; i++) { const a = i / n * TAU, x = fx.x + Math.cos(a) * r, y = fx.y + Math.sin(a) * r + (1 - rise) * 6; spr(g, 'earth', i % 2 ? 'rockL' : 'rock', x, y); }
    });
  },
  lightning(g, fx, t, p) { // static field
    const R = E('lightning').r, r = R0(fx), s = Math.floor(t * 20);
    alpha(g, env(p, 0.1, 0.15), () => {
      fill(g, fx.x, fx.y, r, R[3], 0.15);
      ring(g, fx.x, fx.y, r, R[3], 1);
      for (let i = 0; i < 4; i++) { const a = rnd(s, i) * TAU, b = a + 0.6 + rnd(s, i + 4); zig(g, fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r, fx.x + Math.cos(b) * r, fx.y + Math.sin(b) * r, s + i, 2, [null, R[5]], 3); }
    });
  },
  light(g, fx, t, p) { // sanctuary
    const R = E('light').r, r = R0(fx);
    alpha(g, env(p, 0.1, 0.15), () => {
      glow(g, fx.x, fx.y, r, R[3], 0.3);
      ring(g, fx.x, fx.y, r, R[2], 2); ring(g, fx.x, fx.y, r - 4, R[3], 1);
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + t * 0.6; star(g, fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r, 2, R[4]); }
      for (let i = 0; i < 5; i++) { const ph = (t * 0.8 + rnd(fx.seed, i)) % 1; px(g, fx.x + (rnd(fx.seed, i + 9) - 0.5) * r * 1.4, fx.y + r * 0.5 - ph * r * 1.5, R[4], 1 + (i % 2)); }
    });
  },
  shadow(g, fx, t, p) { // shadow clone swirl
    const R = E('shadow').r, r = R0(fx, 10);
    alpha(g, env(p, 0.1, 0.2), () => {
      alpha(g, 0.45, () => disc(g, fx.x, fx.y, r, R[0]));
      for (let k = 0; k < 3; k++) { const a = -t * 5 + k * TAU / 3; arc(g, fx.x, fx.y, r - k * 2, a, a + 2, R[3 + (k % 2)], 1); }
      for (let i = 0; i < 4; i++) { const ph = (t + i / 4) % 1; alpha(g, 1 - ph, () => spr(g, 'shadow', 'smoke', fx.x + (rnd(fx.seed, i) - 0.5) * r * 2, fx.y - ph * 10)); }
    });
  },
  nature(g, fx, t, p) { // wooden shield ring with leaves
    const R = E('nature').r, r = R0(fx);
    alpha(g, env(p, 0.08, 0.15), () => {
      ring(g, fx.x, fx.y, r, '#5a3220', 3); ring(g, fx.x, fx.y, r, '#8a5a32', 1);
      const n = Math.max(6, Math.round(r / 2.5));
      for (let i = 0; i < n; i++) { const a = i / n * TAU + Math.sin(t * 2) * 0.05; spr(g, 'nature', 'leaf', fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r - 1); }
      fill(g, fx.x, fx.y, r - 2, R[3], 0.18);
    });
  },
  arcane(g, fx, t, p) { // time-stop barrier: clock glyph
    const R = E('arcane'), r = R0(fx);
    alpha(g, env(p, 0.1, 0.15), () => {
      fill(g, fx.x, fx.y, r, R.r[1], 0.2);
      ring(g, fx.x, fx.y, r, R.r[3], 1); ring(g, fx.x, fx.y, r - 3, R.acc[1], 1);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; px(g, fx.x + Math.cos(a) * (r - 1.5), fx.y + Math.sin(a) * (r - 1.5), i % 3 ? R.r[4] : '#ffffff', i % 3 ? 1 : 2); }
      const h = t * 0.5; line(g, fx.x, fx.y, fx.x + Math.cos(h) * (r - 5), fx.y + Math.sin(h) * (r - 5), R.acc[2], 1);
      line(g, fx.x, fx.y, fx.x + Math.cos(h * 12) * (r - 8), fx.y + Math.sin(h * 12) * (r - 8), R.r[4], 1);
    });
  },
};

/** Floor rune circle shared by traps (armed → brighter + pulsing). */
function sigil(g, fx, t, col, col2, sides) {
  const r = R0(fx, 10), armed = fx.armed ?? true, a = armed ? 0.6 + pulse(t, 8) * 0.4 : 0.35;
  alpha(g, a, () => {
    ring(g, fx.x, fx.y, r, col, 1);
    const rot = t * 0.8;
    for (let i = 0; i < sides; i++) {
      const a0 = rot + i / sides * TAU, a1 = rot + (i + 2) / sides * TAU;
      line(g, fx.x + Math.cos(a0) * (r - 2), fx.y + Math.sin(a0) * (r - 2), fx.x + Math.cos(a1) * (r - 2), fx.y + Math.sin(a1) * (r - 2), col2, 1);
    }
  });
  return r;
}

export const TRAP = {
  fire(g, fx, t) { const R = E('fire').r, r = sigil(g, fx, t, R[2], R[3], 5); glow(g, fx.x, fx.y, 6, R[3], 0.5); disc(g, fx.x, fx.y, 3, R[1]); disc(g, fx.x, fx.y - 1, 2, R[3] ); px(g, fx.x, fx.y - 1, R[5]); spr(g, 'fire', 'ember', fx.x + Math.sin(t * 5) * 2, fx.y - 5 - (t * 8) % 5); void r; },
  ice(g, fx, t) { const R = E('ice').r, r = sigil(g, fx, t, R[3], R[4], 6); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; line(g, fx.x, fx.y, fx.x + Math.cos(a) * r * 0.6, fx.y + Math.sin(a) * r * 0.6, R[4], 1); } spr(g, 'ice', 'snow', fx.x, fx.y); },
  water(g, fx, t) { const R = E('water').r, r = R0(fx, 10); fill(g, fx.x, fx.y, r, R[2], 0.35); for (let k = 0; k < 3; k++) arc(g, fx.x, fx.y, r - k * 3, t * 4 + k * 2, t * 4 + k * 2 + 3, k % 2 ? R[4] : R[3], 1); px(g, fx.x, fx.y, '#ffffff', 2); },
  wind(g, fx, t) { const R = E('wind').r, r = R0(fx, 10); for (let k = 0; k < 3; k++) { const a = t * 8 + k * TAU / 3; arc(g, fx.x, fx.y, r * (0.4 + k * 0.25), a, a + 2.2, k % 2 ? R[3] : R[4], 1); } px(g, fx.x, fx.y, R[5], 2); },
  earth(g, fx, t) { const R = E('earth').r, r = sigil(g, fx, t, R[2], R[3], 4); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.3, x = fx.x + Math.cos(a) * r * 0.55, y = fx.y + Math.sin(a) * r * 0.55; line(g, x - 1, y + 1, x, y - 3, R[3], 2); px(g, x, y - 3, R[5]); } },
  lightning(g, fx, t) { const R = E('lightning').r, r = sigil(g, fx, t, R[2], R[3], 3), s = Math.floor(t * 16); line(g, fx.x, fx.y, fx.x, fx.y - 12, '#9aa0b0', 2); disc(g, fx.x, fx.y - 13, 2, R[4]); if (s % 3 === 0) zig(g, fx.x, fx.y - 13, fx.x + (rnd(s, 1) - 0.5) * r * 2, fx.y + (rnd(s, 2) - 0.5) * r, s, 2, [null, R[5]], 3); },
  light(g, fx, t) { const R = E('light').r; sigil(g, fx, t, R[2], R[3], 4); glow(g, fx.x, fx.y - 6, 7, R[3], 0.5); spr(g, 'light', 'mote', fx.x, fx.y - 6 - Math.round(Math.sin(t * 4))); star(g, fx.x, fx.y - 6, 3, R[4]); },
  shadow(g, fx, t) { // shadow hand rising from a puddle
    const R = E('shadow').r, r = R0(fx, 10), up = pulse(t, 3);
    fill(g, fx.x, fx.y, r * 0.7, R[0], 0.6);
    ring(g, fx.x, fx.y, Math.round(r * 0.7), R[4], 1);
    const h = 4 + Math.round(up * 4);
    for (let f = -2; f <= 2; f++) line(g, fx.x + f * 1.5, fx.y - 2, fx.x + f * 2, fx.y - h - (2 - Math.abs(f)), R[3], 1);
    px(g, fx.x - 1, fx.y - h + 1, R[5]); px(g, fx.x + 2, fx.y - h, R[5]);
  },
  nature(g, fx, t) { const R = E('nature').r, r = sigil(g, fx, t, R[2], R[3], 5); for (let i = 0; i < 5; i++) { const a = i / 5 * TAU - t * 0.5; spr(g, 'nature', 'leaf', fx.x + Math.cos(a) * r * 0.7, fx.y + Math.sin(a) * r * 0.7); } spr(g, 'nature', 'petal', fx.x, fx.y); },
  arcane(g, fx, t) { const R = E('arcane'), r = sigil(g, fx, t, R.r[3], R.acc[1], 6); additive(g, () => spr(g, 'arcane', 'rune', fx.x, fx.y)); ring(g, fx.x, fx.y, Math.round(r * 0.4 + pulse(t, 9) * 2), R.r[4], 1); },
};
