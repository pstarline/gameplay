// Duel ward: a translucent barrier in front of the camera, styled per element.
// Signature: (g, x, y, c, t, R, el) with c = clock (age, p, s, seed), R = element ramp.
// The rim burns brighter during the first 0.25 s (the parry window).
import { rnd, TAU, px, line, disc, zig, star, glow, spr, alpha, additive } from './vfx-kit.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
function ell(g, cx, cy, rx, ry, c, w = 1, a0 = 0, a1 = TAU) {
  g.fillStyle = c;
  const n = Math.max(24, Math.round((rx + ry) * 2.2 * (a1 - a0) / TAU));
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; g.fillRect(Math.round(cx + Math.cos(a) * rx) - (w >> 1), Math.round(cy + Math.sin(a) * ry) - (w >> 1), w, w); }
}
/** Translucent filled ellipse (scanlines). */
function film(g, cx, cy, rx, ry, c, a) {
  alpha(g, a, () => additive(g, () => { g.fillStyle = c; for (let j = -ry; j <= ry; j++) { const w = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2)); g.fillRect(Math.round(cx - w), Math.round(cy + j), w * 2 + 1, 1); } }));
}
/** Shared shell: pop-in, fade, film, rim (bright while the parry window is open). */
function shell(g, x, y, c, R, pattern) {
  const pop = c.age < 0.1 ? 0.6 + 0.4 * Math.sin((c.age / 0.1) * Math.PI / 2) * 1.08 : 1;
  const fade = clamp01(Math.min(c.age / 0.04, (1 - c.p) / 0.22));
  const rx = Math.round(58 * c.s * pop), ry = Math.round(40 * c.s * pop), parry = c.age < 0.25;
  alpha(g, fade, () => {
    film(g, x, y, rx, ry, R[3], 0.13);
    pattern(rx, ry);
    additive(g, () => ell(g, x, y, rx + 1, ry + 1, R[3], 3));
    ell(g, x, y, rx, ry, parry ? '#ffffff' : R[4], parry ? 2 : 1);
    if (parry) additive(g, () => alpha(g, 1 - c.age / 0.25, () => ell(g, x, y, rx + 3, ry + 3, R[4], 2)));
  });
}

export const WARDS = {
  fire(g, x, y, c, t, R) {
    shell(g, x, y, c, R, (rx, ry) => {
      for (let i = 0; i < 16; i++) { // flame curtain rising along the lower rim
        const a = Math.PI * (0.08 + 0.84 * i / 15), bx = x + Math.cos(a) * rx * 0.95, by = y + Math.sin(a) * ry * 0.95;
        const h = 6 + ((Math.sin(t * 14 + i * 1.7) + 1) * 4);
        line(g, bx, by, bx + Math.sin(t * 9 + i) * 2, by - h, R[3], 3); line(g, bx, by, bx, by - h * 0.6, R[4], 1); px(g, bx, by - h - 1, R[5], 1);
      }
      for (let i = 0; i < 10; i++) { const ph = (t * 0.9 + rnd(c.seed, i)) % 1; alpha(g, 1 - ph, () => spr(g, 'fire', 'ember', x + (rnd(c.seed, i + 3) - 0.5) * rx * 1.6, y + ry * 0.6 - ph * ry * 1.6)); }
    });
  },
  ice(g, x, y, c, t, R) {
    shell(g, x, y, c, R, (rx, ry) => { // hexagonal crystal lattice
      const hs = 12 * c.s;
      for (let row = -4; row <= 4; row++) for (let col = -6; col <= 6; col++) {
        const cx = x + col * hs * 1.5, cy = y + row * hs * 0.87 * 2 + (col % 2 ? hs * 0.87 : 0);
        if (((cx - x) / rx) ** 2 + ((cy - y) / ry) ** 2 > 0.8) continue;
        for (let k = 0; k < 6; k++) { const a0 = (k / 6) * TAU, a1 = ((k + 1) / 6) * TAU; alpha(g, 0.55, () => line(g, cx + Math.cos(a0) * hs, cy + Math.sin(a0) * hs * 0.8, cx + Math.cos(a1) * hs, cy + Math.sin(a1) * hs * 0.8, R[4], 1)); }
        if ((row + col + Math.floor(t * 3)) % 5 === 0) star(g, cx + hs, cy, 1, '#ffffff');
      }
    });
  },
  water(g, x, y, c, t, R) {
    shell(g, x, y, c, R, (rx, ry) => {
      for (let k = 0; k < 4; k++) { const ph = (t * 0.8 + k / 4) % 1; alpha(g, 0.7 * (1 - ph), () => ell(g, x, y, rx * ph, ry * ph, k % 2 ? R[4] : R[5], 1)); }
      for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU, w = Math.sin(a * 5 + t * 6) * 2; px(g, x + Math.cos(a) * (rx + w), y + Math.sin(a) * (ry + w), R[5], 1); }
      for (let i = 0; i < 6; i++) { const ph = (t * 0.6 + rnd(c.seed, i)) % 1; spr(g, 'water', 'bubble', x + (rnd(c.seed, i + 4) - 0.5) * rx * 1.4, y + ry * 0.5 - ph * ry); }
    });
  },
  wind(g, x, y, c, t, R) {
    shell(g, x, y, c, R, (rx, ry) => {
      for (let k = 0; k < 5; k++) { const a = t * (5 - k * 0.6) + k * 1.3, f = 0.45 + k * 0.12; ell(g, x, y, rx * f, ry * f, k % 2 ? R[4] : R[5], 1, a, a + 1.8); }
      for (let i = 0; i < 4; i++) { const a = -t * 3 + i * 1.6; spr(g, 'wind', 'feather', x + Math.cos(a) * rx * 0.8, y + Math.sin(a) * ry * 0.8); }
    });
  },
  earth(g, x, y, c, t, R) {
    shell(g, x, y, c, R, (rx, ry) => { // stone slabs rising from below the rim
      const rise = clamp01(c.age / 0.14);
      for (let i = -2; i <= 2; i++) {
        const w = 18 * c.s, h = (26 + (i % 2 ? 0 : 8)) * c.s * rise, bx = x + i * w * 1.05, by = y + ry + 4;
        g.fillStyle = '#1a1008'; g.fillRect(Math.round(bx - w / 2) - 1, Math.round(by - h) - 1, Math.round(w) + 2, Math.round(h) + 2);
        g.fillStyle = R[2]; g.fillRect(Math.round(bx - w / 2), Math.round(by - h), Math.round(w), Math.round(h));
        g.fillStyle = R[3]; g.fillRect(Math.round(bx - w / 2), Math.round(by - h), Math.round(w), 2); g.fillRect(Math.round(bx - w / 2), Math.round(by - h), 2, Math.round(h));
        g.fillStyle = R[1]; g.fillRect(Math.round(bx + w / 2) - 2, Math.round(by - h), 2, Math.round(h));
        px(g, bx - 3, by - h * 0.6, R[1], 2); px(g, bx + 2, by - h * 0.35, R[4], 1);
      }
      if (c.age < 0.3) for (let i = 0; i < 10; i++) spr(g, 'earth', 'rock', x + (rnd(c.seed, i) - 0.5) * rx * 2, y + ry - c.age * 60 * rnd(c.seed, i + 2));
    });
  },
  lightning(g, x, y, c, t, R) {
    shell(g, x, y, c, R, (rx, ry) => {
      const s = Math.floor(t * 18);
      for (let i = 0; i < 4; i++) { const a0 = rnd(s, i) * TAU, a1 = a0 + 1.5 + rnd(s, i + 4); zig(g, x + Math.cos(a0) * rx * 0.95, y + Math.sin(a0) * ry * 0.95, x + Math.cos(a1) * rx * 0.95, y + Math.sin(a1) * ry * 0.95, s + i, 4, [R[3], '#ffffff'], 5); }
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 2; star(g, x + Math.cos(a) * rx, y + Math.sin(a) * ry, (s + i) % 3 === 0 ? 2 : 1, R[5]); }
    });
  },
  light(g, x, y, c, t, R) {
    shell(g, x, y, c, R, (rx, ry) => {
      ell(g, x, y, rx * 0.55, ry * 0.55, R[3], 1); ell(g, x, y, rx * 0.35, ry * 0.35, R[4], 1);
      for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU + t * 0.5, l0 = 0.58, l1 = i % 3 === 0 ? 0.95 : 0.8; line(g, x + Math.cos(a) * rx * l0, y + Math.sin(a) * ry * l0, x + Math.cos(a) * rx * l1, y + Math.sin(a) * ry * l1, R[4], 1); }
      additive(g, () => glow(g, x, y, rx * 0.4, R[3], 0.3));
      star(g, x, y, 4, '#ffffff');
    });
  },
  shadow(g, x, y, c, t, R) {
    shell(g, x, y, c, R, (rx, ry) => { // dark veil with smoke curling around the rim
      alpha(g, 0.3, () => { g.fillStyle = R[0]; for (let j = -ry; j <= ry; j += 2) { const w = Math.round(rx * Math.sqrt(1 - (j / ry) ** 2)); g.fillRect(Math.round(x - w), Math.round(y + j), w * 2 + 1, 1); } });
      for (let i = 0; i < 18; i++) { const a = (i / 18) * TAU + t * 0.8, w = Math.sin(t * 4 + i) * 3; spr(g, 'shadow', 'smoke', x + Math.cos(a) * (rx + w), y + Math.sin(a) * (ry + w)); }
      for (const s of [-1, 1]) { px(g, x + s * 8, y - 4, '#ff5a8a', 2); }
    });
  },
  nature(g, x, y, c, t, R) {
    shell(g, x, y, c, R, (rx, ry) => { // woven vine lattice with leaves
      const grow = clamp01(c.age / 0.15);
      for (let k = -4; k <= 4; k++) for (const s of [-1, 1]) {
        const pts = [];
        for (let j = 0; j <= 10; j++) { const v = j / 10 * grow, yy = y + ry - v * ry * 2, xx = x + k * 13 * c.s + s * (v - 0.5) * rx * 0.9 + Math.sin(v * 6 + k) * 2; if (((xx - x) / rx) ** 2 + ((yy - y) / ry) ** 2 <= 0.95) pts.push([xx, yy]); }
        for (let j = 1; j < pts.length; j++) line(g, pts[j - 1][0], pts[j - 1][1], pts[j][0], pts[j][1], R[2], 2);
        if (pts.length > 4) spr(g, 'nature', 'leaf', pts[4][0], pts[4][1]);
      }
      for (let i = 0; i < 5; i++) spr(g, 'nature', 'petal', x + Math.cos(t + i * 1.3) * rx * 0.7, y + Math.sin(t + i * 1.3) * ry * 0.7);
    });
  },
  arcane(g, x, y, c, t, R, el) {
    shell(g, x, y, c, R, (rx, ry) => { // rotating rune ring + hexagram
      ell(g, x, y, rx * 0.82, ry * 0.82, R[3], 1);
      for (let i = 0; i < 10; i++) { const a = t * 1.2 + (i / 10) * TAU; spr(g, el || 'arcane', 'rune2', x + Math.cos(a) * rx * 0.9, y + Math.sin(a) * ry * 0.9); }
      for (let k = 0; k < 2; k++) for (let i = 0; i < 3; i++) {
        const a0 = -t * 0.8 + k * Math.PI / 3 + (i / 3) * TAU, a1 = a0 + TAU / 3;
        line(g, x + Math.cos(a0) * rx * 0.6, y + Math.sin(a0) * ry * 0.6, x + Math.cos(a1) * rx * 0.6, y + Math.sin(a1) * ry * 0.6, R[4], 1);
      }
      disc(g, x, y, 2, R[5]);
    });
  },
};
