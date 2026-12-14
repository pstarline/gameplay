// slash (segment x,y → x2,y2) and chain (one jump x,y → x2,y2) for all 10 elements.
import { E, rnd, TAU, px, line, disc, ring, arc, zig, star, glow, spr, alpha, env, burst } from './vfx-kit.js';

/** Segment endpoints; falls back to angle+len. */
export function seg(fx) {
  const x2 = fx.x2 ?? fx.x + Math.cos(fx.angle || 0) * (fx.len || 40);
  const y2 = fx.y2 ?? fx.y + Math.sin(fx.angle || 0) * (fx.len || 40);
  return [fx.x, fx.y, x2, y2];
}
const lerp = (a, b, u) => a + (b - a) * u;
/** Revealed part of the segment: sweeps in over the first 25%. */
function sweep(fx, p) { const [x0, y0, x1, y1] = seg(fx), u = Math.min(1, p / 0.25); return [x0, y0, lerp(x0, x1, u), lerp(y0, y1, u), x1, y1]; }

export const SLASH = {
  fire(g, fx, t, p) { // flame wave: flames rise along the line
    const R = E('fire').r, [x0, y0, , , x1, y1] = sweep(fx, p), len = Math.hypot(x1 - x0, y1 - y0), n = Math.max(3, Math.round(len / 5));
    const shown = Math.min(1, p / 0.25), a = env(p, 0, 0.35);
    alpha(g, a, () => {
      for (let i = 0; i <= n * shown; i++) {
        const u = i / n, x = lerp(x0, x1, u), y = lerp(y0, y1, u), h = 3 + Math.round((Math.sin(t * 25 + i * 1.7) + 1.4) * 2.5);
        line(g, x, y, x, y - h, R[2], 3); line(g, x, y - 1, x, y - h + 2, R[4], 1);
        px(g, x, y - h - 1 - (i % 2), R[3]);
        if (i % 3 === 0) spr(g, 'fire', 'ember', x + 2, y - h - 4 - ((t * 20 + i) % 6));
      }
      line(g, x0, y0 + 1, lerp(x0, x1, shown), lerp(y0, y1, shown) + 1, R[1], 2);
    });
  },
  ice(g, fx, t, p) { // frost wind streaks
    const R = E('ice').r, [x0, y0, , , x1, y1] = sweep(fx, p), dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len, ny = dx / len;
    alpha(g, env(p, 0.05, 0.4), () => {
      for (let k = 0; k < 5; k++) {
        const off = (k - 2) * 3, s = ((p * 1.6 + rnd(fx.seed, k) * 0.4) % 1), e = Math.min(1, s + 0.35);
        line(g, x0 + dx * s + nx * off, y0 + dy * s + ny * off, x0 + dx * e + nx * off, y0 + dy * e + ny * off, k % 2 ? R[4] : R[3], 1);
      }
      for (let i = 0; i < 6; i++) { const u = (rnd(fx.seed, i + 10) + p) % 1; spr(g, 'ice', 'snow', x0 + dx * u + nx * (rnd(fx.seed, i) - 0.5) * 14, y0 + dy * u + ny * (rnd(fx.seed, i) - 0.5) * 14); }
    });
  },
  water(g, fx, t, p) { // tidal wave crest moving along the segment
    const R = E('water').r, [x0, y0, x1, y1] = seg(fx), dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const u = Math.min(1, p * 1.3);
    alpha(g, env(p, 0.05, 0.3), () => {
      for (let s = -8; s <= 8; s++) {
        const w = Math.cos(s / 8 * Math.PI / 2), cx = x0 + dx * u + nx * s * 1.6, cy = y0 + dy * u + ny * s * 1.6, h = 2 + w * 6;
        line(g, cx, cy, cx - dx / len * h, cy - dy / len * h, R[2], 2);
        px(g, cx, cy, s % 3 ? R[4] : '#ffffff', 2);
      }
      for (let i = 0; i < 5; i++) spr(g, 'water', 'drop', x0 + dx * (u - 0.1 * i) + nx * (rnd(fx.seed, i) - 0.5) * 20, y0 + dy * (u - 0.1 * i) + ny * (rnd(fx.seed, i) - 0.5) * 20 - 3);
    });
  },
  wind(g, fx, t, p) { // gust: curling blade lines
    const R = E('wind').r, [x0, y0, x1, y1] = seg(fx), dx = x1 - x0, dy = y1 - y0, ang = Math.atan2(dy, dx);
    alpha(g, env(p, 0.05, 0.35), () => {
      for (let k = 0; k < 4; k++) {
        const u = Math.min(1, p * 1.5 + k * 0.12), x = x0 + dx * u, y = y0 + dy * u + (k - 1.5) * 5;
        line(g, x, y, x - Math.cos(ang) * 14, y - Math.sin(ang) * 14, R[3], 1);
        arc(g, x - Math.cos(ang) * 2, y - Math.sin(ang) * 2 - 3, 3, ang - 1.6, ang + 1.6, R[4], 1);
      }
      line(g, x0, y0, x0 + dx * Math.min(1, p * 2), y0 + dy * Math.min(1, p * 2), '#ffffff', 1);
    });
  },
  earth(g, fx, t, p) { // earthquake crack with spikes erupting
    const R = E('earth').r, [x0, y0, , , x1, y1] = sweep(fx, p), n = 7, shown = Math.min(1, p / 0.25);
    alpha(g, env(p, 0, 0.3), () => {
      zig(g, x0, y0, lerp(x0, x1, shown), lerp(y0, y1, shown), fx.seed || 1, 2, [R[1], R[4]], 8);
      for (let i = 0; i <= n * shown; i++) {
        const u = i / n, x = lerp(x0, x1, u), y = lerp(y0, y1, u), h = Math.round(Math.max(0, Math.sin(Math.min(1, (p - u * 0.25) * 3) * Math.PI)) * 8);
        if (h > 0) { line(g, x - 2, y, x, y - h, R[3], 2); line(g, x, y - h, x + 2, y, R[1], 2); px(g, x, y - h, R[5]); }
      }
      if (p < 0.6) for (let i = 0; i < 6; i++) spr(g, 'earth', 'rock', lerp(x0, x1, rnd(fx.seed, i)) + (rnd(fx.seed, i + 5) - 0.5) * 10, lerp(y0, y1, rnd(fx.seed, i)) - p * 20 + p * p * 30);
    });
  },
  lightning(g, fx, t, p) { // electric whip
    const R = E('lightning').r, [x0, y0, , , x1, y1] = sweep(fx, p), s = Math.floor(t * 30);
    const shown = Math.min(1, p / 0.25);
    alpha(g, env(p, 0, 0.3), () => {
      glow(g, lerp(x0, x1, 0.5), lerp(y0, y1, 0.5), 12, R[3], 0.3);
      zig(g, x0, y0, lerp(x0, x1, shown), lerp(y0, y1, shown), s, 4, [R[2], '#ffffff']);
      zig(g, x0, y0, lerp(x0, x1, shown), lerp(y0, y1, shown), s + 7, 6, [null, R[4]]);
      star(g, lerp(x0, x1, shown), lerp(y0, y1, shown), 3, R[4]);
    });
  },
  light(g, fx, t, p) { // flash slash: bright line thinning out
    const R = E('light').r, [x0, y0, , , x1, y1] = sweep(fx, p), w = Math.max(1, Math.round((1 - p) * 6));
    glow(g, lerp(x0, x1, 0.5), lerp(y0, y1, 0.5), 14 * (1 - p), R[3], 0.5);
    alpha(g, env(p, 0, 0.5), () => { line(g, x0, y0, x1, y1, R[3], w + 2); line(g, x0, y0, x1, y1, '#ffffff', w); star(g, x1, y1, 3 + Math.round((1 - p) * 3), R[4]); star(g, x0, y0, 2, R[4]); });
  },
  shadow(g, fx, t, p) { // dark scythe crescent
    const R = E('shadow').r, [x0, y0, x1, y1] = seg(fx), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, half = Math.hypot(x1 - x0, y1 - y0) / 2, ang = Math.atan2(y1 - y0, x1 - x0);
    const sw = Math.min(1, p / 0.3);
    alpha(g, env(p, 0, 0.35), () => {
      const a0 = ang + Math.PI, a1 = a0 + Math.PI * sw;
      arc(g, mx, my, half, a0, a1, R[1], 5); arc(g, mx, my, half, a0, a1, R[3], 3); arc(g, mx, my, half - 1, a0, a1, R[5], 1);
      for (let i = 0; i < 4; i++) { const a = a0 + Math.PI * sw * rnd(fx.seed, i); spr(g, 'shadow', 'smoke', mx + Math.cos(a) * (half + 3), my + Math.sin(a) * (half + 3) - p * 6); }
    });
  },
  nature(g, fx, t, p) { // vine whip with thorns
    const R = E('nature').r, [x0, y0, , , x1, y1] = sweep(fx, p), dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len, shown = Math.min(1, p / 0.25);
    alpha(g, env(p, 0, 0.3), () => {
      let prev = [x0, y0];
      for (let i = 1; i <= 16 * shown; i++) {
        const u = i / 16, w = Math.sin(u * 9 - t * 10) * 3, cur = [x0 + dx * u + nx * w, y0 + dy * u + ny * w];
        line(g, prev[0], prev[1], cur[0], cur[1], R[1], 3); line(g, prev[0], prev[1], cur[0], cur[1], R[3], 1);
        if (i % 4 === 0) spr(g, 'nature', i % 8 ? 'thorn' : 'leaf', cur[0] + nx * 3, cur[1] + ny * 3);
        prev = cur;
      }
    });
  },
  arcane(g, fx, t, p) { // space cut: a rift with magenta edges
    const R = E('arcane'), [x0, y0, x1, y1] = seg(fx), dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
    const open = Math.sin(Math.min(1, p) * Math.PI) * 3;
    alpha(g, env(p, 0.05, 0.2), () => {
      for (let s = -1; s <= 1; s += 2) line(g, x0, y0, x1, y1, R.r[4], 1), line(g, x0 + nx * open * s, y0 + ny * open * s, x1, y1, R.r[3], 1), line(g, x0, y0, x1 - nx * open * s, y1 - ny * open * s, R.r[3], 1);
      line(g, x0 + dx * 0.2, y0 + dy * 0.2, x0 + dx * 0.8, y0 + dy * 0.8, '#0c0418', Math.max(1, Math.round(open)));
      for (let i = 0; i < 5; i++) { const u = rnd(fx.seed, i); spr(g, 'arcane', i % 2 ? 'rune2' : 'mote', x0 + dx * u + nx * (6 + p * 8) * (i % 2 ? 1 : -1), y0 + dy * u + ny * (6 + p * 8) * (i % 2 ? 1 : -1)); }
    });
  },
};

export const CHAIN = {
  lightning(g, fx, t, p) {
    const R = E('lightning').r, [x0, y0, x1, y1] = seg(fx), s = Math.floor(t * 40);
    alpha(g, env(p, 0, 0.5), () => {
      const pts = zig(g, x0, y0, x1, y1, s, 5, [R[2], '#ffffff']);
      for (let i = 1; i < pts.length - 1; i += 2) zig(g, pts[i][0], pts[i][1], pts[i][0] + (rnd(s, i) - 0.5) * 16, pts[i][1] + (rnd(s, i + 3) - 0.5) * 16, s + i, 2, [null, R[4]], 2);
      glow(g, x1, y1, 8, R[3], 0.6); star(g, x1, y1, 4, R[4]);
    });
  },
  fire(g, fx, t, p) {
    const R = E('fire').r, [x0, y0, x1, y1] = seg(fx);
    alpha(g, env(p, 0, 0.4), () => {
      const u = Math.min(1, p * 2.5);
      for (let i = 0; i < 8; i++) { const v = u * i / 7; spr(g, 'fire', 'ember', lerp(x0, x1, v), lerp(y0, y1, v) - Math.sin(v * Math.PI) * 10); }
      if (p > 0.35) { const q = (p - 0.35) / 0.65; glow(g, x1, y1, 10, R[3], 0.6 * (1 - q)); disc(g, x1, y1, 3 + q * 7, R[2]); disc(g, x1, y1, 2 + q * 5, R[3]); disc(g, x1, y1, Math.max(0, 4 - q * 5), R[5]); burst(g, { ...fx, x: x1, y: y1 }, 'fire', q, 8, 14, 'ember'); }
    });
  },
  ice(g, fx, t, p) {
    const R = E('ice').r, [x0, y0, x1, y1] = seg(fx);
    alpha(g, env(p, 0, 0.4), () => {
      line(g, x0, y0, x1, y1, R[2], 3); line(g, x0, y0, x1, y1, R[4], 1);
      for (let i = 1; i < 5; i++) spr(g, 'ice', 'shard', lerp(x0, x1, i / 5), lerp(y0, y1, i / 5));
      ring(g, x1, y1, 3 + p * 5, R[4], 1); spr(g, 'ice', 'snow', x1, y1);
    });
  },
  water(g, fx, t, p) {
    const R = E('water').r, [x0, y0, x1, y1] = seg(fx), u = Math.min(1, p * 2);
    alpha(g, env(p, 0, 0.3), () => {
      for (let i = 0; i < 10; i++) { const v = u * i / 9, h = Math.sin(v * Math.PI) * 12; spr(g, 'water', 'drop', lerp(x0, x1, v), lerp(y0, y1, v) - h); }
      if (p > 0.5) ring(g, x1, y1, 2 + (p - 0.5) * 16, R[3], 1);
    });
  },
  wind(g, fx, t, p) {
    const R = E('wind').r, [x0, y0, x1, y1] = seg(fx);
    alpha(g, env(p, 0, 0.4), () => {
      line(g, x0, y0, x1, y1, R[3], 1);
      const r = 5 + p * 3;
      line(g, x1 - r, y1 - r, x1 + r, y1 + r, '#ffffff', 2); line(g, x1 - r, y1 + r, x1 + r, y1 - r, R[4], 2);
      arc(g, x1, y1, r + 2, t * 20, t * 20 + 2, R[4], 1);
    });
  },
  earth(g, fx, t, p) {
    const R = E('earth').r, [x0, y0, x1, y1] = seg(fx);
    alpha(g, env(p, 0, 0.3), () => {
      line(g, x0, y0, x1, y1, R[3], 1);
      const fall = Math.min(1, p * 2.2), y = y1 - 30 * (1 - fall);
      spr(g, 'earth', 'rockL', x1, y); spr(g, 'earth', 'rock', x1 + 5, y - 8 * (1 - fall) - 4);
      if (fall >= 1) burst(g, { ...fx, x: x1, y: y1 }, 'earth', (p - 0.45) / 0.55, 6, 10, 'rock', { flat: 0.6 });
    });
  },
  light(g, fx, t, p) {
    const R = E('light').r, [x0, y0, x1, y1] = seg(fx);
    alpha(g, env(p, 0, 0.4), () => {
      line(g, x0, y0, x1, y1, R[3], 3); line(g, x0, y0, x1, y1, '#ffffff', 1);
      line(g, x0, y0 + 1, x1, y1 + 1, '#ff9ac8', 1); line(g, x0, y0 - 1, x1, y1 - 1, '#8af0ff', 1);
      star(g, x1, y1, 4, R[4]); star(g, x0, y0, 2, R[4]);
    });
  },
  shadow(g, fx, t, p) {
    const R = E('shadow').r, [x0, y0, x1, y1] = seg(fx), dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy) || 1;
    alpha(g, env(p, 0, 0.4), () => {
      let prev = [x0, y0];
      for (let i = 1; i <= 12; i++) { const u = i / 12, w = Math.sin(u * 7 + t * 12) * 4, cur = [x0 + dx * u - dy / len * w, y0 + dy * u + dx / len * w]; line(g, prev[0], prev[1], cur[0], cur[1], R[2], 3); line(g, prev[0], prev[1], cur[0], cur[1], R[4], 1); prev = cur; }
      spr(g, 'shadow', 'skull', x1, y1 - 6 - p * 4);
    });
  },
  nature(g, fx, t, p) {
    const R = E('nature').r, [x0, y0, x1, y1] = seg(fx);
    alpha(g, env(p, 0, 0.4), () => {
      for (let i = 0; i < 8; i++) { const v = Math.min(1, p * 1.6) * i / 7; disc(g, lerp(x0, x1, v), lerp(y0, y1, v) - Math.sin(v * Math.PI) * 6, 1 + (i % 2), i % 2 ? R[3] : '#c8e070'); }
      for (let i = 0; i < 5; i++) { const a = rnd(fx.seed, i) * TAU; disc(g, x1 + Math.cos(a) * p * 9, y1 + Math.sin(a) * p * 9, 2 - p, '#a8d040'); }
    });
  },
  arcane(g, fx, t, p) {
    const R = E('arcane'), [x0, y0, x1, y1] = seg(fx);
    alpha(g, env(p, 0, 0.4), () => {
      line(g, x0, y0, x1, y1, R.r[2], 1);
      for (let i = 0; i < 5; i++) { const v = ((p * 2 + i / 5) % 1); spr(g, 'arcane', 'rune2', lerp(x0, x1, v), lerp(y0, y1, v)); }
      ring(g, x1, y1, 4 + Math.round(Math.sin(t * 20)), R.acc[1], 1);
    });
  },
};
