// field (lingering zone, radius) and ult (big room effect) for all 10 elements.
import { E, rnd, TAU, px, line, disc, ring, arc, zig, star, glow, spr, alpha, env, burst, rect, fill } from './vfx-kit.js';

const RF = (fx) => fx.radius || 24;
/** Deterministic point inside the disc. */
function inDisc(fx, i, r, salt = 0) { const a = rnd(fx.seed, i + salt) * TAU, d = Math.sqrt(rnd(fx.seed, i + 77 + salt)) * r; return [fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d]; }

export const FIELD = {
  fire(g, fx, t, p) { const R = E('fire').r, r = RF(fx); alpha(g, env(p, 0.08, 0.15), () => { fill(g, fx.x, fx.y, r, R[1], 0.25); ring(g, fx.x, fx.y, r, R[2], 1); for (let i = 0; i < Math.round(r / 2); i++) { const [x, y] = inDisc(fx, i, r - 3), h = 2 + Math.round((Math.sin(t * 12 + i * 2.1) + 1) * 2.5); line(g, x, y, x, y - h, R[3], 2); px(g, x, y - h - 1, R[4]); } }); },
  ice(g, fx, t, p) { const R = E('ice').r, r = RF(fx); alpha(g, env(p, 0.08, 0.15), () => { fill(g, fx.x, fx.y, r, R[4], 0.18); for (let i = 0; i < Math.round(r / 1.5); i++) { const a = rnd(fx.seed, i) * TAU + t * 2.5, d = rnd(fx.seed, i + 5) * r; const x = fx.x + Math.cos(a) * d, y = fx.y + Math.sin(a) * d; line(g, x, y, x - Math.sin(a) * 4, y + Math.cos(a) * 4, i % 3 ? R[4] : '#ffffff', 1); } ring(g, fx.x, fx.y, r, R[3], 1); }); },
  water(g, fx, t, p) { const R = E('water').r, r = RF(fx); alpha(g, env(p, 0.08, 0.15), () => { fill(g, fx.x, fx.y, r, R[3], 0.22); for (let i = 0; i < Math.round(r / 2); i++) { const [x, y0] = inDisc(fx, i, r), ph = (t * 1.6 + rnd(fx.seed, i + 3)) % 1, y = y0 - 14 + ph * 14; alpha(g, 0.8, () => line(g, x, y, x, y + 2, R[4], 1)); if (ph > 0.9) ring(g, x, y0, 2, R[4], 1); } ring(g, fx.x, fx.y, r, R[4], 1); for (let i = 0; i < 3; i++) star(g, ...inDisc(fx, i + 40, r * 0.7), 1, '#b8fff0'); }); },
  wind(g, fx, t, p) { const R = E('wind').r, r = RF(fx); alpha(g, env(p, 0.08, 0.15), () => { for (let k = 0; k < 7; k++) { const rr = r * (0.3 + k * 0.1), a = t * (9 - k) + k * 1.7; arc(g, fx.x, fx.y, rr, a, a + 1.6, k % 2 ? R[3] : R[4], 1); } for (let i = 0; i < 4; i++) { const a = -t * 4 + i * 1.6; spr(g, 'wind', 'feather', fx.x + Math.cos(a) * r * 0.8, fx.y + Math.sin(a) * r * 0.8); } }); },
  earth(g, fx, t, p) { const R = E('earth').r, r = RF(fx); alpha(g, env(p, 0.08, 0.15), () => { alpha(g, 0.5, () => disc(g, fx.x, fx.y, r, '#3a2a18')); ring(g, fx.x, fx.y, r, R[3], 1); for (let i = 0; i < Math.round(r / 3); i++) { const [x, y] = inDisc(fx, i, r - 3), ph = (t * 0.8 + rnd(fx.seed, i)) % 1; ring(g, x, y, Math.round(ph * 3), ph > 0.7 ? R[2] : '#6a5a30', 1); } }); },
  lightning(g, fx, t, p) { const R = E('lightning').r, r = RF(fx), s = Math.floor(t * 8); alpha(g, env(p, 0.08, 0.15), () => { alpha(g, 0.18, () => disc(g, fx.x, fx.y, r, '#2a2a50')); for (let i = 0; i < 5; i++) disc(g, fx.x - r * 0.6 + i * r * 0.3, fx.y - r - 6 + (i % 2) * 2, 5 + (i % 2) * 2, i % 2 ? '#4a4a78' : '#5e5e90'); const [x, y] = inDisc(fx, s, r); if (s % 2 === 0) { zig(g, x, fx.y - r - 4, x, y, s, 3, [R[2], '#ffffff']); star(g, x, y, 3, R[4]); } ring(g, fx.x, fx.y, r, R[2], 1); }); },
  light(g, fx, t, p) { const R = E('light').r, r = RF(fx); alpha(g, env(p, 0.08, 0.15), () => { glow(g, fx.x, fx.y, r, R[3], 0.35); alpha(g, 0.35, () => rect(g, fx.x - r * 0.5, fx.y - r * 3, r, r * 3, R[3])); alpha(g, 0.5, () => rect(g, fx.x - r * 0.25, fx.y - r * 3, r * 0.5, r * 3, '#ffffff')); ring(g, fx.x, fx.y, r, R[2], 1); for (let i = 0; i < 6; i++) { const ph = (t * 0.9 + rnd(fx.seed, i)) % 1; star(g, fx.x + (rnd(fx.seed, i + 4) - 0.5) * r, fx.y - ph * r * 2, 1, R[4]); } }); },
  shadow(g, fx, t, p) { const R = E('shadow').r, r = RF(fx); alpha(g, env(p, 0.08, 0.15), () => { for (let i = 0; i < Math.round(r / 2.5); i++) { const [x, y] = inDisc(fx, i, r - 4); const d = Math.round(Math.sin(t * 3 + i) * 2); alpha(g, 0.55, () => disc(g, x + d, y, 5 + (i % 3), i % 2 ? R[1] : R[2])); } for (let i = 0; i < 3; i++) { const [x, y] = inDisc(fx, i + 30, r * 0.7); if (Math.sin(t * 2 + i * 2) > 0.6) { px(g, x, y, '#ff5a6a'); px(g, x + 3, y, '#ff5a6a'); } } }); },
  nature(g, fx, t, p) { const R = E('nature').r, r = RF(fx); alpha(g, env(p, 0.08, 0.15), () => { alpha(g, 0.4, () => disc(g, fx.x, fx.y, r, '#3a5a1a')); ring(g, fx.x, fx.y, r, R[2], 1); for (let i = 0; i < Math.round(r / 2.5); i++) { const [x, y] = inDisc(fx, i, r - 3), ph = (t * 0.7 + rnd(fx.seed, i)) % 1; alpha(g, 1 - ph, () => ring(g, x, y - ph * 6, 1 + Math.round(ph * 2), '#b0f040', 1)); } }); },
  arcane(g, fx, t, p) { const R = E('arcane'), r = RF(fx); alpha(g, env(p, 0.08, 0.15), () => { fill(g, fx.x, fx.y, r, R.r[1], 0.2); for (let i = 0; i < 12; i++) { const ph = (t * 0.6 + i / 12) % 1, a = i * 2.4 + ph * 4, d = r * (1 - ph); px(g, fx.x + Math.cos(a) * d, fx.y + Math.sin(a) * d, i % 2 ? R.r[4] : R.acc[1], 2); } ring(g, fx.x, fx.y, r, R.r[3], 1); ring(g, fx.x, fx.y, Math.round(r * 0.3 + Math.sin(t * 6)), R.r[4], 1); disc(g, fx.x, fx.y, 2, '#0c0418'); }); },
};

const RU = (fx) => fx.radius || 260;
export const ULT = {
  fire(g, fx, t, p) { // sun fall
    const R = E('fire').r, fall = Math.min(1, p / 0.35), y = fx.y - 120 * (1 - fall);
    if (p < 0.35) { glow(g, fx.x, y, 26, R[3], 0.6); disc(g, fx.x, y, 16, R[2]); disc(g, fx.x, y, 13, R[3]); disc(g, fx.x - 3, y - 3, 8, R[4]); disc(g, fx.x - 4, y - 4, 4, R[5]); for (let k = 1; k < 6; k++) disc(g, fx.x, y - k * 9, 12 - k * 2, R[2 + (k % 2)]); }
    else { const q = (p - 0.35) / 0.65, rr = Math.min(RU(fx), 200) * Math.sqrt(q); alpha(g, 1 - q, () => { glow(g, fx.x, fx.y, rr, R[3], 0.6); disc(g, fx.x, fx.y, rr * 0.6, R[3]); ring(g, fx.x, fx.y, rr, R[4], 3); disc(g, fx.x, fx.y, rr * 0.3, R[5]); }); burst(g, fx, 'fire', q, 24, 90, 'flame'); }
  },
  ice(g, fx, t, p) { // absolute zero
    const R = E('ice').r, rr = Math.min(RU(fx), 220) * Math.min(1, p * 2);
    alpha(g, env(p, 0.05, 0.3) * 0.35, () => disc(g, fx.x, fx.y, rr, R[4]));
    alpha(g, env(p, 0.05, 0.3), () => { ring(g, fx.x, fx.y, rr, '#ffffff', 2); for (let i = 0; i < 24; i++) { const a = rnd(fx.seed, i) * TAU, d = rnd(fx.seed, i + 3) * rr; const x = fx.x + Math.cos(a) * d, y = fx.y + Math.sin(a) * d, h = 6 + (i % 4) * 3; line(g, x - 2, y, x, y - h, R[4], 2); line(g, x + 2, y, x, y - h, R[2], 2); px(g, x, y - h, '#ffffff'); } });
  },
  water(g, fx, t, p) { // deluge: a wall of water sweeps across
    const R = E('water').r, w = Math.min(RU(fx), 220), x = fx.x - w + p * w * 2;
    alpha(g, env(p, 0.05, 0.2), () => { for (let y = -w * 0.6; y < w * 0.6; y += 4) { const xx = x + Math.sin(y * 0.15 + t * 8) * 6; line(g, xx - 30, fx.y + y, xx, fx.y + y, R[2], 4); line(g, xx - 4, fx.y + y, xx, fx.y + y, R[4], 4); px(g, xx + 1, fx.y + y, '#ffffff', 2); } alpha(g, 0.3, () => rect(g, x - 120, fx.y - w * 0.6, 90, w * 1.2, R[1])); });
  },
  wind(g, fx, t, p) { // hurricane
    const R = E('wind').r, rr = Math.min(RU(fx), 150);
    alpha(g, env(p, 0.1, 0.25), () => { for (let k = 0; k < 14; k++) { const r = rr * (0.15 + k * 0.06), a = t * (12 - k * 0.6) + k; arc(g, fx.x, fx.y, r, a, a + 1.8, k % 3 ? R[3] : '#ffffff', 2); } for (let i = 0; i < 10; i++) { const a = -t * 5 + i * 0.63; spr(g, 'wind', 'feather', fx.x + Math.cos(a) * rr * 0.7, fx.y + Math.sin(a) * rr * 0.7); } });
  },
  earth(g, fx, t, p) { // titan stomp: giant stone fist slam
    const R = E('earth').r, fall = Math.min(1, p / 0.3), y = fx.y - 90 * (1 - fall * fall);
    if (p < 0.3) { disc(g, fx.x, y, 18, R[1]); disc(g, fx.x - 2, y - 2, 15, R[2]); disc(g, fx.x - 5, y - 5, 8, R[3]); for (let k = -2; k <= 1; k++) disc(g, fx.x + k * 8 + 4, y - 14, 5, R[2]); }
    else { const q = (p - 0.3) / 0.7, rr = Math.min(RU(fx), 180) * q; alpha(g, 1 - q, () => { ring(g, fx.x, fx.y, rr, R[3], 3); ring(g, fx.x, fx.y, rr * 0.7, R[2], 2); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; zig(g, fx.x, fx.y, fx.x + Math.cos(a) * rr * 0.8, fx.y + Math.sin(a) * rr * 0.8, fx.seed + i, 4, [null, R[0]], 5); } }); burst(g, fx, 'earth', q, 18, 80, 'rockL', { grav: 30 }); }
  },
  lightning(g, fx, t, p) { // judgment: many bolts from the sky
    const R = E('lightning').r, rr = Math.min(RU(fx), 180), s = Math.floor(t * 14);
    alpha(g, env(p, 0.05, 0.25) * 0.3, () => disc(g, fx.x, fx.y, rr, '#20204a'));
    alpha(g, env(p, 0.05, 0.25), () => { for (let k = 0; k < 4; k++) { const a = rnd(s, k) * TAU, d = rnd(s, k + 5) * rr, x = fx.x + Math.cos(a) * d, y = fx.y + Math.sin(a) * d * 0.7; zig(g, x + 10, y - 140, x, y, s + k, 7, [R[2], '#ffffff']); glow(g, x, y, 12, R[3], 0.6); star(g, x, y, 5, R[4]); } });
  },
  light(g, fx, t, p) { // dawn: radiant rays
    const R = E('light').r, rr = Math.min(RU(fx), 260) * Math.min(1, p * 1.5);
    alpha(g, env(p, 0.1, 0.35), () => { glow(g, fx.x, fx.y, rr * 0.5, R[3], 0.7); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU + t * 0.3; line(g, fx.x + Math.cos(a) * 10, fx.y + Math.sin(a) * 10, fx.x + Math.cos(a) * rr, fx.y + Math.sin(a) * rr, i % 2 ? R[3] : '#ffffff', i % 2 ? 1 : 2); } disc(g, fx.x, fx.y, 10, '#ffffff'); ring(g, fx.x, fx.y, 14, R[2], 2); });
  },
  shadow(g, fx, t, p) { // eclipse: black sun with violet corona
    const R = E('shadow').r, rr = Math.min(RU(fx), 260);
    alpha(g, env(p, 0.1, 0.25) * 0.5, () => disc(g, fx.x, fx.y, rr, '#08040e'));
    alpha(g, env(p, 0.1, 0.25), () => { glow(g, fx.x, fx.y - 30, 40, R[4], 0.6); for (let i = 0; i < 24; i++) { const a = i / 24 * TAU + t * 0.5, l = 24 + Math.sin(t * 6 + i) * 4; line(g, fx.x + Math.cos(a) * 20, fx.y - 30 + Math.sin(a) * 20, fx.x + Math.cos(a) * l, fx.y - 30 + Math.sin(a) * l, R[4], 1); } disc(g, fx.x, fx.y - 30, 20, R[5]); disc(g, fx.x, fx.y - 30, 18, '#05020a'); });
  },
  nature(g, fx, t, p) { // world tree grows
    const R = E('nature').r, gr = Math.min(1, p / 0.5), h = 90 * gr;
    alpha(g, env(p, 0, 0.25), () => {
      line(g, fx.x, fx.y, fx.x, fx.y - h, '#5a3220', 9); line(g, fx.x - 2, fx.y, fx.x - 2, fx.y - h, '#8a5a32', 3);
      for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.5, l = 50 * gr; line(g, fx.x, fx.y - h * 0.7, fx.x + Math.cos(a) * l, fx.y - h * 0.7 + Math.sin(a) * l, '#6a4228', 3); }
      for (let i = 0; i < 14; i++) { const a = rnd(fx.seed, i) * TAU, d = rnd(fx.seed, i + 2) * 46 * gr; disc(g, fx.x + Math.cos(a) * d, fx.y - h + Math.sin(a) * d * 0.6, 10 * gr, i % 3 ? R[2] : R[3]); }
      for (let i = 0; i < 10; i++) { const ph = (t * 0.5 + rnd(fx.seed, i + 9)) % 1; spr(g, 'nature', 'leaf', fx.x + (rnd(fx.seed, i + 20) - 0.5) * 140, fx.y - h + ph * 120); }
    });
  },
  arcane(g, fx, t, p) { // time rewind: counter-rotating clock rings
    const R = E('arcane'), rr = Math.min(RU(fx), 120);
    alpha(g, env(p, 0.1, 0.25), () => { alpha(g, 0.25, () => disc(g, fx.x, fx.y, rr, R.r[1])); for (let k = 0; k < 4; k++) { const r = rr * (0.4 + k * 0.2); ring(g, fx.x, fx.y, r, k % 2 ? R.acc[1] : R.r[4], 1); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + (k % 2 ? -1 : 1) * t * (1 + k * 0.4); px(g, fx.x + Math.cos(a) * r, fx.y + Math.sin(a) * r, '#ffffff', 2); } } line(g, fx.x, fx.y, fx.x + Math.cos(-t * 6) * rr * 0.5, fx.y + Math.sin(-t * 6) * rr * 0.5, '#ffffff', 2); line(g, fx.x, fx.y, fx.x + Math.cos(-t * 0.5) * rr * 0.3, fx.y + Math.sin(-t * 0.5) * rr * 0.3, R.acc[2], 2); });
  },
};
