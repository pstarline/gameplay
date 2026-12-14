// bolt (projectile at x,y heading `angle`) and pierce (long lance) for all 10 elements.
import { E, rnd, TAU, px, line, disc, ring, arc, zig, star, glow, spr, alpha } from './vfx-kit.js';

const at = (fx, d, side = 0) => { const a = fx.angle || 0; return [fx.x + Math.cos(a) * d - Math.sin(a) * side, fx.y + Math.sin(a) * d + Math.cos(a) * side]; };
const R4 = (fx) => fx.radius || 4;

export const BOLT = {
  fire(g, fx, t) {
    const R = E('fire').r, r = R4(fx);
    for (let k = 9; k >= 1; k--) {
      const [x, y] = at(fx, -k * 2.2, Math.sin(t * 30 + k) * (k * 0.25));
      disc(g, x, y, Math.max(0, r - k * 0.45), k > 6 ? R[1] : k > 3 ? R[2] : R[3]);
    }
    for (let i = 0; i < 5; i++) { const ph = (t * 3 + rnd(fx.seed, i)) % 1; const [x, y] = at(fx, -6 - ph * 18, (rnd(fx.seed, i + 9) - 0.5) * 10 * ph); spr(g, 'fire', 'ember', x, y - ph * 4); }
    glow(g, fx.x, fx.y, r + 6, R[3], 0.5);
    disc(g, fx.x, fx.y, r + 1, R[1]); disc(g, fx.x, fx.y, r, R[2]); disc(g, fx.x + 0.5, fx.y - 0.5, r - 1, R[3]);
    const [hx, hy] = at(fx, 1); disc(g, hx, hy - 1, Math.max(1, r - 2), R[4]); px(g, hx, hy - 1, R[5], 2);
  },
  ice(g, fx, t) {
    const R = E('ice').r, r = R4(fx);
    for (let i = 0; i < 4; i++) { const ph = (t * 4 + i / 4) % 1; const [x, y] = at(fx, -6 - ph * 16, (rnd(fx.seed, i) - 0.5) * 8); alpha(g, 1 - ph, () => star(g, x, y, 1, R[3])); }
    glow(g, fx.x, fx.y, r + 5, R[3], 0.45);
    const [bx, by] = at(fx, -r - 6), [fx2, fy2] = at(fx, r + 3);
    line(g, bx, by, fx2, fy2, R[1], 5); line(g, bx, by, fx2, fy2, R[3], 3);
    const [cx, cy] = at(fx, -r - 3, -1); line(g, cx, cy, fx2, fy2, R[5], 1);
    const [sx, sy] = at(fx, -1, 3), [tx, ty] = at(fx, -1, -3); line(g, sx, sy, tx, ty, R[2], 1);
    px(g, fx2, fy2, '#ffffff', 1);
  },
  water(g, fx, t) {
    const R = E('water').r, r = R4(fx);
    for (let k = 1; k <= 4; k++) { const [x, y] = at(fx, -k * 5, Math.sin(t * 20 + k * 1.7) * 2); spr(g, 'water', 'drop', x, y); }
    glow(g, fx.x, fx.y, r + 5, R[3], 0.4);
    disc(g, fx.x, fx.y, r + 1, R[1]); disc(g, fx.x, fx.y, r, R[2]); disc(g, fx.x + 1, fx.y + 1, r - 1, R[3]);
    px(g, fx.x - r * 0.4, fx.y - r * 0.5, '#ffffff', 2); px(g, fx.x + 1, fx.y + r - 1, R[4]);
  },
  wind(g, fx, t) {
    const R = E('wind').r, r = R4(fx) + 2, rot = t * 22;
    for (let k = 0; k < 3; k++) { const [a, b] = at(fx, -6 - k * 4, (k - 1) * 4); const [c, d] = at(fx, -14 - k * 5, (k - 1) * 4); alpha(g, 0.7, () => line(g, a, b, c, d, R[4], 1)); }
    arc(g, fx.x, fx.y, r, rot, rot + 2.6, R[2], 3); arc(g, fx.x, fx.y, r, rot, rot + 2.6, R[4], 1);
    arc(g, fx.x, fx.y, r - 3, rot + Math.PI, rot + Math.PI + 2, R[3], 2);
    px(g, fx.x + Math.cos(rot + 2.6) * r, fx.y + Math.sin(rot + 2.6) * r, '#ffffff', 2);
  },
  earth(g, fx, t) {
    const R = E('earth').r;
    for (let i = 0; i < 6; i++) { const ph = (t * 3 + i / 6) % 1; const [x, y] = at(fx, -4 - ph * 14, (rnd(fx.seed, i) - 0.5) * 6); alpha(g, 1 - ph, () => px(g, x, y + ph * 3, i % 2 ? R[3] : R[2], 2)); }
    const f = Math.floor(t * 12) % 4;
    spr(g, 'earth', 'rockL', fx.x + (f === 1 ? 1 : 0), fx.y + (f === 2 ? 1 : 0));
    spr(g, 'earth', 'rock', ...at(fx, -7, 3));
  },
  lightning(g, fx, t) {
    const R = E('lightning').r, r = R4(fx), s = Math.floor(t * 24);
    const [bx, by] = at(fx, -18);
    zig(g, bx, by, fx.x, fx.y, s, 3, [R[2], R[4]], 4);
    glow(g, fx.x, fx.y, r + 7, R[3], 0.55);
    disc(g, fx.x, fx.y, r, R[3]); disc(g, fx.x, fx.y, r - 1, R[4]); disc(g, fx.x, fx.y, Math.max(1, r - 2), '#ffffff');
    for (let i = 0; i < 3; i++) { const a = rnd(s, i) * TAU, l = r + 3 + rnd(s, i + 7) * 4; zig(g, fx.x, fx.y, fx.x + Math.cos(a) * l, fx.y + Math.sin(a) * l, s + i, 1.5, [null, R[5]], 2); }
  },
  light(g, fx, t) {
    const R = E('light').r, r = R4(fx);
    const [bx, by] = at(fx, -r - 12), [hx, hy] = at(fx, r + 3);
    glow(g, fx.x, fx.y, r + 7, R[3], 0.55);
    line(g, bx, by, hx, hy, R[2], 3); line(g, bx, by, hx, hy, '#ffffff', 1);
    ring(g, fx.x, fx.y, r - 1 + Math.round(Math.sin(t * 20)), R[3], 1);
    for (let i = 0; i < 3; i++) { const ph = (t * 3 + i / 3) % 1; const [x, y] = at(fx, -6 - ph * 14, (i - 1) * 4 * ph); alpha(g, 1 - ph, () => star(g, x, y, 1, R[3])); }
  },
  shadow(g, fx, t) {
    const R = E('shadow').r, r = R4(fx);
    for (let i = 0; i < 4; i++) { const ph = (t * 3 + i / 4) % 1; const [x, y] = at(fx, -5 - ph * 16, Math.sin(i * 2 + t * 9) * 3); alpha(g, 0.9 - ph * 0.8, () => spr(g, 'shadow', 'smoke', x, y)); }
    const [bx, by] = at(fx, -r - 6), [hx, hy] = at(fx, r + 4);
    glow(g, fx.x, fx.y, r + 5, R[4], 0.4);
    line(g, bx, by, hx, hy, R[0], 5); line(g, bx, by, hx, hy, R[2], 3); line(g, ...at(fx, -r), hx, hy, R[4], 1);
    px(g, hx, hy, '#ffd8ff');
  },
  nature(g, fx, t) {
    const R = E('nature').r, r = R4(fx), rot = t * 14;
    for (let i = 0; i < 3; i++) { const ph = (t * 2.5 + i / 3) % 1; const [x, y] = at(fx, -6 - ph * 16, Math.sin(ph * 9 + i) * 4); spr(g, 'nature', 'leaf', x, y + ph * 3); }
    for (let k = 0; k < 5; k++) { const a = rot + k / 5 * TAU; line(g, fx.x + Math.cos(a) * (r - 1), fx.y + Math.sin(a) * (r - 1), fx.x + Math.cos(a) * (r + 2), fx.y + Math.sin(a) * (r + 2), R[4], 1); }
    disc(g, fx.x, fx.y, r, R[1]); disc(g, fx.x, fx.y, r - 1, R[3]); px(g, fx.x - 1, fx.y - 2, R[5], 2); px(g, fx.x + 1, fx.y + 1, R[2]);
  },
  arcane(g, fx, t) {
    const R = E('arcane'), r = R4(fx);
    for (let i = 0; i < 5; i++) { const ph = (t * 3 + i / 5) % 1; const [x, y] = at(fx, -5 - ph * 18, Math.sin(ph * 12 + i) * 3); alpha(g, 1 - ph, () => px(g, x, y, i % 2 ? R.acc[1] : R.r[4], 2)); }
    glow(g, fx.x, fx.y, r + 6, R.r[3], 0.5);
    disc(g, fx.x, fx.y, r, R.r[2]); disc(g, fx.x, fx.y, r - 1, R.r[4]); px(g, fx.x - 1, fx.y - 1, '#ffffff', 2);
    for (let k = 0; k < 2; k++) { const a = t * 10 + k * Math.PI; spr(g, 'arcane', 'mote', fx.x + Math.cos(a) * (r + 3), fx.y + Math.sin(a) * (r + 3) * 0.6); }
    px(g, fx.x + Math.cos(-t * 7) * (r + 2), fx.y + Math.sin(-t * 7) * (r + 2), R.acc[2], 1);
  },
};

export const PIERCE = {
  fire(g, fx, t) {
    const R = E('fire').r, len = fx.len || 28, w = fx.radius || 3;
    glow(g, ...at(fx, -len / 3), w + 8, R[3], 0.35);
    for (let d = -len; d <= 6; d += 1.5) {
      const u = (d + len) / (len + 6), wob = Math.sin(t * 40 + d) * (1 - u) * 1.5;
      const [x, y] = at(fx, d, wob);
      disc(g, x, y, Math.max(0, w * u + 0.3), u > 0.75 ? R[4] : u > 0.4 ? R[3] : R[2]);
    }
    const [hx, hy] = at(fx, 7); line(g, ...at(fx, 0), hx, hy, R[5], 2);
  },
  ice(g, fx, t) {
    const R = E('ice').r, len = fx.len || 28, w = (fx.radius || 3) + 1;
    const [tx, ty] = at(fx, 8), [bx, by] = at(fx, -len);
    for (let s = -w; s <= w; s++) line(g, ...at(fx, -len + Math.abs(s) * 3, s), tx, ty, s < 0 ? R[4] : s === 0 ? R[3] : R[2], 1);
    line(g, bx, by, tx, ty, R[5], 1);
    for (let i = 0; i < 4; i++) { const ph = (t * 4 + i / 4) % 1; alpha(g, 1 - ph, () => star(g, ...at(fx, -len - ph * 12, (i - 1.5) * 3), 1, R[4])); }
  },
  water(g, fx, t) {
    const R = E('water').r, len = fx.len || 30, w = (fx.radius || 3);
    const [bx, by] = at(fx, -len), [hx, hy] = at(fx, 4);
    line(g, bx, by, hx, hy, R[1], w * 2 + 1); line(g, bx, by, hx, hy, R[3], w * 2 - 1); line(g, bx, by, hx, hy, R[4], Math.max(1, w - 1));
    for (let i = 0; i < 4; i++) { const d = -len + ((t * 120 + i * len / 4) % len); line(g, ...at(fx, d, (i % 2 ? 1 : -1)), ...at(fx, d + 4, (i % 2 ? 1 : -1)), '#ffffff', 1); }
    disc(g, hx, hy, w + 1, R[4]); px(g, hx, hy, '#ffffff', 2);
    for (let i = 0; i < 3; i++) spr(g, 'water', 'drop', ...at(fx, 2 - i * 3, (i - 1) * (w + 3)));
  },
  wind(g, fx, t) {
    const R = E('wind').r, len = fx.len || 30;
    const [bx, by] = at(fx, -len), [hx, hy] = at(fx, 6);
    line(g, bx, by, hx, hy, R[3], 1);
    for (let k = 0; k < 3; k++) { const d = -len + ((t * 90 + k * 10) % len); const [x, y] = at(fx, d); const a = fx.angle || 0; arc(g, x, y, 4, a + 1.2, a + 5.1, R[4], 1); }
    line(g, hx, hy, ...at(fx, 0, -4), '#ffffff', 2); line(g, hx, hy, ...at(fx, 0, 4), '#ffffff', 2); line(g, ...at(fx, 0), hx, hy, '#ffffff', 2);
  },
  earth(g, fx, t) {
    const R = E('earth').r, len = fx.len || 28;
    for (let d = -len; d < 0; d += 5) spr(g, 'earth', 'rock', ...at(fx, d, Math.sin(d + t * 9) * 1.5));
    const [tx, ty] = at(fx, 8);
    for (let s = -3; s <= 3; s++) line(g, ...at(fx, -6 + Math.abs(s) * 1.5, s), tx, ty, s < 0 ? R[4] : s === 0 ? R[3] : R[1], 1);
    px(g, tx, ty, R[5]);
  },
  lightning(g, fx, t) {
    const R = E('lightning').r, len = fx.len || 34, s = Math.floor(t * 30);
    const [bx, by] = at(fx, -len), [hx, hy] = at(fx, 6);
    glow(g, ...at(fx, -len / 2), 10, R[3], 0.3);
    line(g, bx, by, hx, hy, R[2], 5); line(g, bx, by, hx, hy, R[4], 3); line(g, bx, by, hx, hy, '#ffffff', 1);
    for (let k = 0; k < 3; k++) { const [x, y] = at(fx, -len + ((t * 160 + k * 12) % len)); ring(g, x, y, 4, R[4], 1); }
    zig(g, bx, by, hx, hy, s, 5, [null, R[5]], 6);
  },
  light(g, fx, t) {
    const R = E('light').r, len = fx.len || 40, w = 2 + (Math.floor(t * 30) % 2);
    const [bx, by] = at(fx, -len), [hx, hy] = at(fx, 4);
    glow(g, hx, hy, 10, R[3], 0.6);
    line(g, bx, by, hx, hy, R[2], w * 2 + 1); line(g, bx, by, hx, hy, R[4], w * 2 - 1); line(g, bx, by, hx, hy, '#ffffff', w);
    star(g, hx, hy, 4, R[4]);
  },
  shadow(g, fx, t) {
    const R = E('shadow').r, len = fx.len || 26;
    for (let i = 0; i < 5; i++) { const ph = (t * 3 + i / 5) % 1; alpha(g, 0.9 - ph * 0.8, () => spr(g, 'shadow', 'smoke', ...at(fx, -len * 0.4 - ph * len, Math.sin(i * 3 + t * 8) * 4))); }
    const [bx, by] = at(fx, -len * 0.6), [hx, hy] = at(fx, 6);
    glow(g, fx.x, fx.y, 8, R[4], 0.4);
    line(g, bx, by, hx, hy, R[4], 3); line(g, bx, by, hx, hy, R[0], 1);
    line(g, hx, hy, ...at(fx, 1, -4), R[4], 2); line(g, hx, hy, ...at(fx, 1, 4), R[4], 2);
    line(g, ...at(fx, -len * 0.6), ...at(fx, -len * 0.6 - 3, -3), R[3], 1); line(g, ...at(fx, -len * 0.6), ...at(fx, -len * 0.6 - 3, 3), R[3], 1);
  },
  nature(g, fx, t) {
    const R = E('nature').r, len = fx.len || 30;
    let prev = at(fx, -len);
    for (let d = -len + 2; d <= 4; d += 2) { const cur = at(fx, d, Math.sin(d * 0.4 + t * 12) * 2); line(g, prev[0], prev[1], cur[0], cur[1], R[2], 3); line(g, prev[0], prev[1], cur[0], cur[1], R[4], 1); prev = cur; }
    for (let d = -len + 4; d < 0; d += 7) spr(g, 'nature', 'thorn', ...at(fx, d, (d % 2 ? 3 : -3)));
    spr(g, 'nature', 'leaf', ...at(fx, 6));
  },
  arcane(g, fx, t) {
    const R = E('arcane'), r = (fx.radius || 3) + 3, len = fx.len || 26;
    for (let k = 1; k <= 3; k++) { const ph = (t * 4 + k / 3) % 1; alpha(g, 1 - ph, () => ring(g, ...at(fx, -ph * len), r + ph * 4, k % 2 ? R.r[4] : R.acc[1], 1)); }
    glow(g, fx.x, fx.y, r + 8, R.r[3], 0.6);
    disc(g, fx.x, fx.y, r, R.r[2]); disc(g, fx.x, fx.y, r - 1, R.r[4]); disc(g, fx.x, fx.y, r - 3, '#ffffff');
    spr(g, 'arcane', 'rune2', ...at(fx, 0, 0));
  },
};
