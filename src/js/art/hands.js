// Player hands + staff at the bottom of the arena (first person). Built per element on first use:
// one frame per pose, then animated at runtime (sway, glows, shake).
import { Fig, limb, plate, orb, srand } from './fig.js';
import { toCanvas, mix } from './pix.js';
import { RAMPS, SKIN, WOOD } from './palette.js';
import { glow, additive, alpha, star, px, disc, line, rnd, TAU } from './vfx-kit.js';

export const HW = 216, HH = 76; // frame: full arena width, anchored to the arena bottom
const SHAFT = { ice: ['#2a3a6a', '#6a8ac0', '#b8d8f0', '#e8f8ff'], lightning: ['#1c2030', '#3a4258', '#6a7890', '#a8b6c8'], light: ['#7a5a20', '#c09a40', '#f0d888', '#fff8e0'], shadow: ['#08060e', '#1a1226', '#2e2240', '#463660'], arcane: ['#1c0e40', '#3a2070', '#5a3aa0', '#8a6ad0'] };

/** pose: L = {w:[x,y] wrist, a: forearm entry x, f:'open'|'point'|'spread'}, R wrist, staff head [x,y]. */
const POSES = {
  idle: { L: { w: [54, 55], a: 30, f: 'open' }, R: { w: [166, 56], a: 190 }, head: [150, 32] },
  draw: { L: { w: [64, 38], a: 34, f: 'point' }, R: { w: [168, 58], a: 192 }, head: [154, 34] },
  cast: { L: { w: [46, 58], a: 24, f: 'open' }, R: { w: [154, 42], a: 186 }, head: [130, 18] },
  ward: { L: { w: [88, 34], a: 40, f: 'spread' }, R: { w: [168, 58], a: 192 }, head: [156, 34] },
  reflect: { L: { w: [44, 30], a: 16, f: 'spread' }, R: { w: [160, 48], a: 188 }, head: [120, 32] },
  hurt: { L: { w: [40, 62], a: 18, f: 'open' }, R: { w: [176, 64], a: 200 }, head: [172, 40] },
  ult: { L: { w: [72, 22], a: 36, f: 'spread' }, R: { w: [146, 32], a: 178 }, head: [124, 10] },
};
export const HAND_ANIMS = Object.keys(POSES);

function buildPose(el, name) {
  const R = RAMPS[el] || RAMPS.arcane, P = POSES[name], f = new Fig(HW, HH), anchors = {};
  const cloth = [mix(R.r[0], '#000000', 0.45), R.r[0], mix(R.r[0], R.r[1], 0.6), R.r[1], R.r[2]], trim = [mix(R.acc[0], '#000000', 0.3), R.acc[0], R.acc[1], R.acc[2]];
  const shaft = SHAFT[el] || WOOD;
  // staff: from below the frame through the right fist to the head
  const [hx, hy] = P.head, [rx, ry] = P.R.w, dx = hx - rx, dy = hy - ry, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  f.part((p) => limb(p, rx - ux * 40, ry - uy * 40, hx - ux * 3, hy - uy * 3, 2.2, 1.8, shaft));
  f.part((p) => staffHead(p, el, hx, hy, R));
  f.part((p) => { /* collar ring under the head */ orb(p, hx - ux * 6, hy - uy * 6, 3, 2.2, ['#5a3412', '#a06a1a', '#e0a830', '#ffe080']); });
  anchors.tip = [hx, hy - 5];
  // right sleeve + fist over the shaft
  f.part((p) => sleeve(p, [P.R.a, HH + 8], P.R.w, cloth, trim));
  f.part((p) => { orb(p, rx + ux * 4, ry + uy * 4, 5.5, 5, SKIN); for (let k = -1; k <= 2; k++) p.set(Math.round(rx + ux * 4 - 4), Math.round(ry + uy * 4 + k * 2), SKIN[0]); });
  // left sleeve + hand
  f.part((p) => sleeve(p, [P.L.a, HH + 8], P.L.w, cloth, trim));
  f.part((p) => hand(p, P.L.w, P.L.f));
  anchors.palm = [P.L.w[0], P.L.w[1] - 10];
  anchors.finger = P.L.f === 'point' ? [P.L.w[0] - 1, P.L.w[1] - 25] : [P.L.w[0], P.L.w[1] - 22];
  f.finish(R.r[4], 1);
  return { canvas: toCanvas(f.p), anchors };
}

function sleeve(p, from, to, cloth, trim) {
  const [x0, y0] = from, [x1, y1] = to, dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
  limb(p, x0, y0, x1 - ux * 3, y1 - uy * 3, 13, 9.5, cloth);
  limb(p, x1 - ux * 8, y1 - uy * 8, x1 - ux * 4, y1 - uy * 4, 10, 10, trim);
  const r = srand(x0 * 7 + y1);
  for (let i = 0; i < 3; i++) { const t = 0.25 + r() * 0.4; p.over(x0 + dx * t - uy * (r() * 8 - 4), y0 + dy * t + ux * 2, cloth[0]); }
}

/** Back of a left hand, fingers up. f: open | point | spread. */
function hand(p, w, f) {
  const [x, y] = w;
  const fingers = f === 'point' ? [[-4, 0.15, 7, 0], [-1, 0, 13, 1], [2, -0.1, 6, 0], [5, -0.25, 5, 0]]
    : f === 'spread' ? [[-5, 0.45, 12, 1], [-1.5, 0.12, 14, 1], [2, -0.15, 13, 1], [5, -0.5, 10, 1]]
      : [[-4, 0.12, 10, 1], [-1.3, 0.03, 12, 1], [1.5, -0.06, 11, 1], [4.3, -0.18, 9, 1]];
  for (const [ox0, a, len0, ext] of fingers) {
    const ox = ox0 * 1.25, len = len0 * 1.2, bx = x + ox, by = y - 10, ex = bx - Math.sin(a) * len * 0.9, ey = by - Math.cos(a) * len;
    const sx = ext ? ex : bx + (ex - bx) * 0.4, sy = ext ? ey : by + (ey - by) * 0.4;
    limb(p, bx, by, sx, sy, 2.2, 1.8, SKIN);
    if (!ext) limb(p, sx, sy, sx + 1, sy + 2, 1.6, 1.4, SKIN);
  }
  // thumb on the inner (right) side
  const spread = f === 'spread' ? 1 : 0;
  limb(p, x + 6, y - 4, x + 12 + spread * 3, y - 10 - spread * 2, 2.5, 2, SKIN);
  orb(p, x, y - 5, 7.5, 7, SKIN, false);
  for (let i = -5; i <= 5; i += 3) p.set(x + i, y - 10, SKIN[3]);
}

function staffHead(p, el, x, y, R) {
  const r = R.r, g = [r[1], r[2], r[3], r[4], r[5]], dark = ['#1c2030', '#3a4258', '#6a7890', '#a8b6c8'], gold = ['#5a3412', '#a06a1a', '#e0a830', '#ffe080'];
  const k = 1.45, X = (v) => x + v * k, Y = (v) => y + v * k;
  const L = (a, b, c, d, r0, r1, ramp) => limb(p, X(a), Y(b), X(c), Y(d), r0 * k, r1 * k, ramp);
  const O = (a, b, rx, ry, ramp, hi) => orb(p, X(a), Y(b), rx * k, ry * k, ramp, hi);
  const PL = (pts, ramp) => plate(p, pts.map(([a, b]) => [X(a), Y(b)]), ramp);
  const ringPx = (cx, cy, rr, a0, a1, c, sy = 1) => { for (let a = a0; a < a1; a += 0.08) p.set(Math.round(X(cx + Math.cos(a) * rr)), Math.round(Y(cy + Math.sin(a) * rr * sy)), c); };
  switch (el) {
    case 'fire': L(-6, 4, -4, -6, 1, 0.8, dark); L(6, 4, 4, -6, 1, 0.8, dark); O(0, -2, 4, 4, g); O(0, -7, 2, 3, [r[3], r[4], r[5]]); break;
    case 'ice': for (const [ox, h, w] of [[-4, 8, 2], [0, 14, 2.6], [4, 9, 2]]) PL([[ox - w, 2], [ox, -h], [ox + w, 2]], g); break;
    case 'water': ringPx(0, -3, 6, 0.3, 5.6, r[3]); ringPx(0, -3, 5.3, 0.6, 5.2, r[4]); O(0, -3, 3.4, 3.8, g); break;
    case 'wind': L(-1, 2, -7, -10, 1.6, 0.8, [r[2], r[3], r[4], r[5]]); L(1, 2, 7, -10, 1.6, 0.8, [r[2], r[3], r[4], r[5]]); O(0, -3, 3, 3, g); break;
    case 'earth': PL([[-6, 2], [-5, -6], [0, -10], [5, -6], [6, 2]], [R.acc[0], R.acc[1], R.acc[2], '#c8e890']); O(0, -3, 3, 3.5, g); break;
    case 'lightning': for (const ox of [-5, 0, 5]) L(ox * 0.4, 3, ox, ox ? -8 : -11, 1, 0.8, dark); O(0, -2, 3, 3, g); break;
    case 'light': ringPx(0, -4, 7, 0, TAU, gold[2]); ringPx(0, -4, 6.4, 0, TAU, gold[3]); O(0, -4, 3.6, 3.6, g); break;
    case 'shadow': ringPx(0, -4, 7, 0.4, 3.9, r[3]); ringPx(0, -4, 6.3, 0.6, 3.7, r[2]); O(0, -4, 3, 3, g); break;
    case 'nature': L(0, 2, -6, -8, 1.2, 0.7, WOOD); L(0, 2, 6, -6, 1.2, 0.7, WOOD); for (const [lx, ly] of [[-7, -9], [6, -7], [-3, -4]]) O(lx, ly, 2.2, 1.5, [r[2], r[3], r[4]], false); O(0, -5, 3, 3.4, [R.acc[0], R.acc[1], R.acc[2]]); break;
    default: PL([[0, -12], [5, -4], [0, 3], [-5, -4]], g); ringPx(0, -4, 8, 0, TAU, R.acc[1], 0.5);
  }
  O(0, 3, 2.2, 1.6, gold);
}

const cache = new Map();
function poseOf(el, anim) {
  const k = el + ':' + anim;
  let v = cache.get(k);
  if (!v) { v = buildPose(RAMPS[el] ? el : 'arcane', POSES[anim] ? anim : 'idle'); cache.set(k, v); }
  return v;
}
/** Build all poses for an element now (call at duel start). */
export function warmHands(el) { for (const a of HAND_ANIMS) poseOf(el, a); }

/** Screen position of the staff tip for an anim (VFX origin). */
export function staffTip(el, anim, rect) {
  const R0 = rect || { x: 0, y: 20, w: 216, h: 212 }, P = poseOf(el, anim);
  return { x: R0.x + Math.round((R0.w - HW) / 2) + P.anchors.tip[0], y: R0.y + R0.h - HH + P.anchors.tip[1] };
}

export function drawHands(ctx, el, anim, t, rect) {
  const R0 = rect || { x: 0, y: 20, w: 216, h: 212 }, a = POSES[anim] ? anim : 'idle', P = poseOf(el, a);
  const RM = RAMPS[el] || RAMPS.arcane, c = RM.r, gl = RM.glow;
  let ox = Math.round((R0.w - HW) / 2) + R0.x, oy = R0.y + R0.h - HH;
  // motion
  if (a === 'idle' || a === 'draw') { ox += Math.round(Math.sin(t * 1.3) * 1.2); oy += Math.round(Math.sin(t * 2.1) * 1.2); }
  if (a === 'cast') oy += Math.round(Math.max(0, 1 - t / 0.12) * 6);
  if (a === 'hurt') { ox += Math.round(Math.sin(t * 70) * 3 * Math.max(0, 1 - t / 0.4)); oy += 2; }
  if (a === 'ult') oy += Math.round(Math.sin(t * 30) * Math.max(0, 1 - t / 0.6));
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(P.canvas, ox, oy);
  const [tx, ty] = [ox + P.anchors.tip[0], oy + P.anchors.tip[1]];
  const [fx, fy] = [ox + P.anchors.finger[0], oy + P.anchors.finger[1]], [px0, py0] = [ox + P.anchors.palm[0], oy + P.anchors.palm[1]];
  // staff gem always glows a little
  additive(ctx, () => glow(ctx, tx, ty, 5 + Math.sin(t * 4) * 0.8, c[3], a === 'idle' ? 0.35 : 0.5));
  if (a === 'draw') {
    additive(ctx, () => { glow(ctx, fx, fy, 6 + Math.sin(t * 12), gl, 0.7); glow(ctx, tx, ty, 8, c[3], 0.4); });
    star(ctx, fx, fy, 2 + (Math.floor(t * 8) % 2), '#ffffff');
    for (let i = 0; i < 5; i++) { const ph = (t * 1.5 + i / 5) % 1; alpha(ctx, 1 - ph, () => px(ctx, fx + Math.sin(i * 2.3 + ph * 5) * 5, fy - ph * 12, c[4], 1)); }
  } else if (a === 'cast') {
    const e = Math.max(0, 1 - t / 0.3);
    additive(ctx, () => { glow(ctx, tx, ty, 8 + 14 * e, c[3], 0.4 + 0.5 * e); });
    if (e > 0) { for (let i = 0; i < 8; i++) { const an = (i / 8) * TAU; alpha(ctx, e, () => line(ctx, tx + Math.cos(an) * 5, ty + Math.sin(an) * 5, tx + Math.cos(an) * (8 + 12 * (1 - e)), ty + Math.sin(an) * (8 + 12 * (1 - e)), c[5], 1)); } disc(ctx, tx, ty, 2 + 2 * e, '#ffffff'); }
  } else if (a === 'ward') {
    additive(ctx, () => glow(ctx, px0, py0 - 4, 12, gl, 0.5 + 0.15 * Math.sin(t * 10)));
    for (let i = 0; i < 6; i++) { const an = t * 3 + (i / 6) * TAU; px(ctx, px0 + Math.cos(an) * 11, py0 - 4 + Math.sin(an) * 7, c[4], 1); }
  } else if (a === 'reflect') {
    const k = Math.floor(t * 14) % 3;
    additive(ctx, () => glow(ctx, px0, py0 - 4, 10, '#e8f4ff', 0.6));
    star(ctx, px0 - 3 + k * 3, py0 - 10, 3, '#ffffff');
  } else if (a === 'ult') {
    additive(ctx, () => { glow(ctx, tx, ty, 16 + Math.sin(t * 8) * 3, c[3], 0.6); glow(ctx, fx, fy, 10, gl, 0.5); });
    for (let i = 0; i < 10; i++) { const ph = (t * 1.2 + rnd(9, i)) % 1, an = rnd(8, i) * TAU; alpha(ctx, 1 - ph, () => px(ctx, tx + Math.cos(an) * ph * 26, ty + Math.sin(an) * ph * 26, i % 2 ? c[5] : c[4], 2)); }
  }
  ctx.restore();
  return { x: tx, y: ty };
}
