// Shared helpers for the bespoke foe rigs (floor 2–3 + training golem). Coordinates: (x, h) with x relative
// to the frame centre and h above the floor; at(gx, gy) maps them to frame pixels.
import { limb, orb, plate, blade } from './fig.js';
import { OUT } from './palette.js';

export const at = (gx, gy) => (x, h) => [gx + x, gy - h];

/** Every pose name the shared anim table (foe-specs ANIMS) asks for. */
export const POSE_NAMES = ['idle0', 'idle1', 'idle2', 'idle3', 'strikeA', 'strikeB', 'heavyA', 'heavyB', 'missileA', 'volleyA',
  'channelA', 'curseA', 'guardA', 'atkA', 'atkB', 'castA', 'hurtA', 'staggerA', 'staggerB', 'dieA', 'dieB', 'heap', 'phaseA'];

/** Pose table: each name = base merged with its override (missing → base, i.e. idle). */
export function poseTable(base, over) {
  const out = {};
  for (const n of POSE_NAMES) out[n] = { ...base, ...(over[n] || {}), name: n };
  return out;
}

/** Shoulder → elbow → hand, all (x,h). Upper and fore ramps may differ (sleeve vs bracer). */
export function arm(p, P, s, e, h, r0, r1, up, fore = up) {
  limb(p, ...P(...s), ...P(...e), r0, (r0 + r1) / 2, up);
  limb(p, ...P(...e), ...P(...h), (r0 + r1) / 2, r1, fore);
}

/** Open hand at h (x,h): palm + fingers fanned toward angle dir (screen radians, -PI/2 = up). */
export function palm(p, P, h, r, ramp, dir = -Math.PI / 2, spread = 0.5) {
  const [x, y] = P(...h);
  for (let i = -2; i <= 2; i++) {
    const a = dir + i * spread * 0.5, len = r * (i === 0 ? 1.9 : Math.abs(i) === 2 ? 1.35 : 1.75);
    limb(p, x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, r * 0.34, r * 0.24, ramp);
  }
  orb(p, x, y, r, r * 0.9, ramp);
}
/** Closed fist. */
export function fist(p, P, h, r, ramp) {
  const [x, y] = P(...h);
  orb(p, x, y, r, r * 0.92, ramp);
  for (let i = -1; i <= 1; i++) p.set(x + i * 2, y - r * 0.4, ramp[1]);
}

/** Slim straight sword/rapier; returns {tip, guard} in frame px. */
export function sword(p, x, y, a, len, w, M, cup) {
  const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
  limb(p, x - ux * 6, y - uy * 6, x + ux * 4, y + uy * 4, 1.6, 1.6, M.grip);
  orb(p, x - ux * 8, y - uy * 8, 2.4, 2.4, M.hilt);
  const gx = x + ux * 6, gy = y + uy * 6;
  blade(p, gx + ux, gy + uy, a, len, w, M.blade, M.blade[0]);
  if (cup) { orb(p, gx, gy, 4.6, 4.6, M.hilt); orb(p, gx - ux, gy - uy, 2.6, 2.6, M.hilt.slice(0, 3), false); }
  limb(p, gx - nx * 7, gy - ny * 7, gx + nx * 7, gy + ny * 7, 1.3, 1.3, M.hilt);
  return { tip: [gx + ux * (len + 1), gy + uy * (len + 1)], guard: [gx, gy] };
}

/** Ellipse outline in pixels (frame space). */
export function ringPx(p, cx, cy, rx, ry, c, step = 0.03, a0 = 0, a1 = Math.PI * 2) {
  for (let a = a0; a <= a1; a += step) p.set(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), c);
}

/** Wavy drip hem: extends coloured drips downwards from a hem line (x0..x1 at frame row y). */
export function drips(p, x0, x1, y, ramp, seed, maxLen = 8) {
  let s = seed | 0 || 3;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let x = Math.round(x0); x <= x1; x += 2 + Math.floor(r() * 3)) {
    const len = 2 + Math.floor(r() * maxLen);
    for (let k = 0; k < len; k++) { p.set(x, y + k, ramp[k < len - 2 ? 1 : 2]); if (k < len - 3) p.set(x + 1, y + k, ramp[0]); }
    p.set(x, y + len, ramp[2]);
  }
}

/** Small rune glyph painted in pixels (frame space). */
export function rune(p, x, y, i, c) {
  x = Math.round(x); y = Math.round(y);
  const G = [[[0, -2], [0, 2], [-1, -1], [1, 1]], [[-1, -2], [-1, 2], [1, -2], [1, 2], [0, 0]], [[0, -2], [-1, -1], [1, -1], [0, 0], [0, 1], [0, 2]],
    [[-1, -2], [0, -2], [1, -2], [0, -1], [0, 0], [-1, 1], [1, 1], [0, 2]], [[-1, 0], [0, -1], [1, 0], [0, 1], [0, -2], [0, 2]]];
  for (const [dx, dy] of G[i % G.length]) p.set(x + dx, y + dy, c);
}

/** Frame result. */
export const done = (f, rim, A) => { f.finish(rim); return { pix: f.p, masks: f.masks, anchors: A }; };
export { OUT };
