// Front-facing humanoid foe rig. A spec (materials + head/body/weapon/offhand kinds) and a pose
// (hand/elbow positions, weapon angle, crouch, lean) are rasterised into one frame at load time.
// Coordinates: x relative to the frame centre, h = height above the ground line.
import { Fig, limb, plate, flat, orb, blade, rag, srand } from './fig.js';
import { OUT } from './palette.js';

export const FW = 176, FH = 192, GX = 88, GY = 188; // frame size + foot anchor

const P = (x, h) => [GX + x, GY - h];
const pts = (arr, dx = 0, dh = 0) => arr.map(([x, h]) => P(x + dx, h + dh));

/** Build one frame. Returns { pix, masks, anchors }. */
export function buildFrame(spec, pose) {
  const M = spec.M, f = new Fig(FW, FH), A = {};
  const cr = pose.crouch || 0, dy = (pose.dy || 0) + cr, lean = pose.lean || 0;
  const sh = 84 - dy, hx = (pose.head && pose.head[0]) || 0, hh = 104 - dy + ((pose.head && pose.head[1]) || 0);
  const W = spec.wide || 1;
  const arm = (side) => pose[side] || (side === 'R' ? { e: [-32, 64 - dy], h: [-31, 46 - dy] } : { e: [32, 64 - dy], h: [30, 48 - dy] });
  const R = arm('R'), Lf = arm('L');
  const shoulder = (s) => [lean + s * 26 * W, sh - 4];
  A.eyes = spec.head === 'skull' ? [P(lean + hx - 4, hh + 1), P(lean + hx + 4, hh + 1)] : spec.head === 'helm' ? [P(lean + hx - 6, hh + 3), P(lean + hx + 5, hh + 3)] : [P(lean + hx - 5, hh + 1), P(lean + hx + 4, hh + 1)];
  A.handR = P(R.h[0], R.h[1]); A.handL = P(Lf.h[0], Lf.h[1]); A.head = P(lean + hx, hh); A.chest = P(lean, 68 - dy);
  const offBack = pose.off === 'back';

  // 1. cloak / robe back + things held behind the body
  if (spec.cloak !== false) f.part((p) => {
    plate(p, pts([[-30 * W + lean, 90 - dy], [30 * W + lean, 90 - dy], [40 * W, 4], [-40 * W, 4]]), M.cloak, { flat: true });
    rag(p, GX - 44 * W, GX + 44 * W, GY - 6, 6, (pose.seed || 1) * 31 + 7);
  });
  if (offBack && spec.off !== 'none') f.part((p) => offhand(p, spec, [lean + 22, 74 - dy], true));
  if (pose.weaponBack) f.part((p) => weapon(p, spec, R.h, pose.wa, A), OUT, 'blade');

  // 2. legs
  if (spec.body !== 'robe') for (const s of [-1, 1]) f.part((p) => legs(p, spec, s, cr, pose.kneel && s === 1));
  // 3. skirt / tassets
  f.part((p) => skirt(p, spec, lean, dy, pose.seed || 1));
  // 4. torso
  f.part((p) => torso(p, spec, lean, dy));
  if (spec.body === 'plate') for (const s of [-1, 1]) f.part((p) => pauldron(p, spec, lean + s * 25 * W, sh - 1, s));
  // 5. head
  f.part((p) => head(p, spec, lean + hx, hh, pose));
  if (spec.head === 'helm') f.part((p) => crown(p, spec, lean + hx, hh), OUT);
  // 6. arms (the one drawn last sits in front)
  const order = pose.front === 'R' ? ['L', 'R'] : ['R', 'L'];
  for (const side of order) {
    const a = side === 'R' ? R : Lf, s0 = shoulder(side === 'R' ? -1 : 1);
    if (side === 'L' && spec.off === 'shield' && !offBack && pose.off !== 'up' && pose.off !== 'hide') { /* arm drawn, shield after */ }
    if (side === 'L' && pose.off === 'up') { f.part((p) => armDraw(p, spec, s0, a)); continue; }
    if (side === 'R' && !pose.weaponBack && pose.wa !== undefined && pose.weaponUnder) f.part((p) => weapon(p, spec, a.h, pose.wa, A), OUT, 'blade');
    f.part((p) => armDraw(p, spec, s0, a));
    if (side === 'R' && !pose.weaponBack && pose.wa !== undefined && !pose.weaponUnder) f.part((p) => weapon(p, spec, a.h, pose.wa, A), OUT, 'blade');
    if (side === 'R') f.part((p) => hand(p, spec, a.h, a.big));
    if (side === 'L') {
      if (!offBack && pose.off !== 'hide' && spec.off !== 'none') f.part((p) => offhand(p, spec, [a.h[0] + (spec.off === 'shield' ? 4 : 2), a.h[1] + (spec.off === 'shield' ? 10 : 0)], false), OUT, 'shield');
      if (pose.off !== 'up') f.part((p) => hand(p, spec, a.h, a.big, pose.palm));
    }
  }
  if (pose.off === 'up') f.part((p) => offhand(p, spec, pose.shieldAt || [4, 82 - dy], false, 1.2), OUT, 'shield');
  // eyes (drawn over everything, they must always read)
  f.draw((p) => { for (const [x, y] of A.eyes) { p.set(x, y, M.eye[1]); p.set(x + 1, y, M.eye[0]); } });
  f.finish(M.rim);
  return { pix: f.p, masks: f.masks, anchors: A };
}

/** A collapsed heap (last die frame). */
export function buildHeap(spec, seed = 3) {
  const M = spec.M, f = new Fig(FW, FH), r = srand(seed);
  f.part((p) => { plate(p, pts([[-44, 10], [40, 12], [48, 0], [-50, 0]]), M.cloak, { flat: true }); rag(p, GX - 52, GX + 52, GY - 9, 3, seed); });
  if (spec.weapon !== 'none') f.part((p) => weapon(p, spec, [-36, 6], -0.06, {}), OUT, 'blade');
  for (let i = 0; i < 5; i++) f.part((p) => orb(p, ...P(-26 + i * 12 + r() * 4, 6 + r() * 5), 6 + r() * 3, 4 + r() * 2, M.body));
  f.part((p) => { orb(p, ...P(-6, 14), 11, 10, M.head || M.body); });
  if (spec.off === 'shield') f.part((p) => offhand(p, spec, [30, 12], false, 0.9), OUT, 'shield');
  f.finish(M.rim);
  return { pix: f.p, masks: f.masks, anchors: { eyes: [], head: P(-6, 14), chest: P(0, 10), handR: P(-36, 6), handL: P(30, 10) } };
}

function legs(p, spec, s, cr, kneel) {
  const M = spec.M, hipX = s * 10, kneeX = s * (12 + cr * 0.5), footX = s * 14;
  const hip = 46 - cr, knee = kneel ? 10 : 26 - cr * 0.4;
  limb(p, ...P(hipX, hip), ...P(kneeX, knee), 6.5, 5.5, M.legs || M.body);
  limb(p, ...P(kneeX, knee), ...P(footX, kneel ? 2 : 9), 5.5, 4.5, M.legs || M.body);
  if (spec.body === 'plate') { orb(p, ...P(kneeX, knee), 4.5, 4, M.body); p.set(...P(kneeX - 1, knee + 1), M.body[5]); }
  if (spec.body === 'bones') { orb(p, ...P(kneeX, knee), 3, 3, M.bone); }
  plate(p, pts([[footX - 7, 7], [footX + 7, 7], [footX + 9, 0], [footX - 9, 0]]), M.boot || M.body);
}

function skirt(p, spec, lean, dy, seed) {
  const M = spec.M;
  if (spec.body === 'robe') {
    plate(p, pts([[-17 + lean, 58 - dy], [17 + lean, 58 - dy], [30, 2], [-30, 2]]), M.robe);
    rag(p, GX - 32, GX + 32, GY - 3, 3, seed * 13);
    for (const x of [-12, 0, 12]) for (let h = 50 - dy; h > 6; h -= 1) p.over(...P(x + (lean * (h - 2)) / 56 + (x / 12) * (50 - h) * 0.25, h), M.robe[0]);
    p.over(...P(-2, 30), M.robe[0]);
    return;
  }
  if (spec.body === 'bones') {
    for (let i = 0; i < 5; i++) limb(p, ...P(-9 + lean, 54 - dy - i * 2), ...P(9 + lean, 54 - dy - i * 2), 1, 1, M.bone);
    plate(p, pts([[-16 + lean, 52 - dy], [16 + lean, 52 - dy], [20, 26], [-20, 26]]), M.robe);
    rag(p, GX - 22, GX + 22, GY - 30, 6, seed * 7);
    return;
  }
  // plate: belt, tassets, hanging tabard
  plate(p, pts([[-21 + lean, 54 - dy], [21 + lean, 54 - dy], [24, 34 - dy * 0.5], [-24, 34 - dy * 0.5]]), M.body, { bias: -0.08 });
  for (let k = 0; k < 3; k++) for (let x = -23; x <= 23; x++) p.over(...P(x + lean * 0.5, 48 - dy - k * 5), M.body[1]);
  plate(p, pts([[-8 + lean, 56 - dy], [8 + lean, 56 - dy], [8, 16], [-8, 16]]), M.cloth);
  rag(p, GX - 9, GX + 9, GY - 18, 5, seed * 5 + 3);
  for (let h = 54 - dy; h > 20; h--) { p.over(...P(-8 + lean * 0.5, h), M.trim[2]); p.over(...P(7 + lean * 0.5, h), M.trim[1]); }
  orb(p, ...P(lean, 38 - dy * 0.5), 3, 3.5, M.trim);
  plate(p, pts([[-20 + lean, 57 - dy], [20 + lean, 57 - dy], [20 + lean, 52 - dy], [-20 + lean, 52 - dy]]), M.leather);
  plate(p, pts([[-4 + lean, 58 - dy], [4 + lean, 58 - dy], [4 + lean, 51 - dy], [-4 + lean, 51 - dy]]), M.trim);
  p.set(...P(lean - 1, 55 - dy), M.leather[0]); p.set(...P(lean, 55 - dy), M.leather[0]);
}

function torso(p, spec, lean, dy) {
  const M = spec.M, W = spec.wide || 1, x = lean, b = dy;
  if (spec.body === 'bones') {
    limb(p, ...P(x, 90 - b), ...P(x, 54 - b), 2, 2, M.bone);
    for (let i = 0; i < 5; i++) { const h = 84 - b - i * 6, w = 15 - i * 1.6; limb(p, ...P(x - w, h - 3), ...P(x - 2, h), 1.6, 1.6, M.bone); limb(p, ...P(x + 2, h), ...P(x + w, h - 3), 1.6, 1.6, M.bone); }
    limb(p, ...P(x - 20, 86 - b), ...P(x + 20, 86 - b), 2, 2, M.bone);
    return;
  }
  const body = spec.body === 'robe' ? M.robe : M.body;
  plate(p, pts([[-23 * W, 88], [23 * W, 88], [20 * W, 64], [15, 56], [-15, 56], [-20 * W, 64]], x, -b), body);
  if (spec.body === 'robe') {
    plate(p, pts([[-9, 89], [9, 89], [3, 60], [-3, 60]], x, -b), M.trim);
    for (let h = 88 - b; h > 60 - b; h--) p.over(...P(x, h), M.trim[0]);
    return;
  }
  // centre ridge + lames + bronze neckline + emblem
  for (let h = 86 - b; h > 58 - b; h--) { p.over(...P(x - 1, h), body[4]); p.over(...P(x + 1, h), body[1]); }
  for (const hh of [64, 60]) for (let i = -17; i <= 17; i++) p.over(...P(x + i, hh - b), body[1]);
  for (let i = -12; i <= 12; i++) { p.over(...P(x + i, 88 - b), M.trim[3]); p.over(...P(x + i, 87 - b), M.trim[1]); }
  if (spec.emblem) spec.emblem(p, P(x, 76 - b));
}

function pauldron(p, spec, x, h, s) {
  const M = spec.M;
  orb(p, ...P(x + s * 2, h - 7), 9, 5.5, M.body);
  orb(p, ...P(x, h), 11, 8, M.body);
  for (let i = -9; i <= 9; i++) p.over(...P(x + i, h - 6 + Math.abs(i) * 0.12), M.trim[2]);
  p.set(...P(x - s * 5, h + 3), M.body[5]); p.set(...P(x + s * 6, h - 2), M.trim[3]);
}

function head(p, spec, x, h, pose) {
  const M = spec.M;
  if (spec.head === 'helm') {
    orb(p, ...P(x, h + 5), 12, 11, M.body);
    plate(p, pts([[-12, 106], [12, 106], [13, 92], [9, 87], [-9, 87], [-13, 92]], x, h - 104), M.body);
    for (let k = 0; k < 14; k++) { p.over(...P(x, h + 15 - k), M.body[4]); p.over(...P(x + 1, h + 15 - k), M.body[1]); }
    for (let i = -12; i <= 12; i++) p.over(...P(x + i, h + 7), M.trim[2]);
    // T visor: brow highlight, deep slit, shadowed cheeks
    for (let i = -10; i <= 10; i++) { p.over(...P(x + i, h + 4), M.body[5]); p.over(...P(x + i, h + 3), OUT); p.over(...P(x + i, h + 2), OUT); p.over(...P(x + i, h + 1), M.body[1]); }
    for (let k = 0; k < 10; k++) { p.over(...P(x, h + 2 - k), OUT); p.over(...P(x + 1, h + 2 - k), OUT); }
    for (let k = 0; k < 8; k++) { p.over(...P(x - 2, h - k), M.body[1]); p.over(...P(x + 3, h - k), M.body[1]); }
    for (const dx of [-8, -6, 7, 9]) for (const dh of [-5, -8]) p.over(...P(x + dx, h + dh), M.body[0]);
    p.set(...P(x - 8, h + 12), M.body[5]); p.set(...P(x - 7, h + 13), M.body[5]);
  } else if (spec.head === 'skull') {
    orb(p, ...P(x, h + 3), 10, 10, M.bone);
    plate(p, pts([[-7, 98], [7, 98], [5, 90], [-5, 90]], x, h - 104), M.bone);
    for (const dx of [-4, 4]) { orb(p, ...P(x + dx, h + 1), 2.6, 2.4, [OUT, OUT, OUT]); }
    p.set(...P(x, h - 3), OUT); p.set(...P(x - 1, h - 3), OUT);
    for (let i = -4; i <= 4; i += 2) p.set(...P(x + i, h - 9), OUT);
    if (spec.hat) spec.hat(p, x, h);
  } else { // hood / witch hat
    orb(p, ...P(x, h + 2), 13, 13, M.cloak);
    orb(p, ...P(x, h - 1), 8, 8, [OUT, OUT, '#0a0612']);
    if (spec.face) spec.face(p, x, h);
    if (spec.hat) spec.hat(p, x, h);
  }
}

function crown(p, spec, x, h) {
  const M = spec.M;
  for (let i = -11; i <= 11; i++) { p.set(...P(x + i, h + 13), M.trim[2]); p.set(...P(x + i, h + 12), M.trim[1]); }
  for (const dx of [-10, -5, 0, 5, 10]) { const tall = dx === 0 ? 7 : Math.abs(dx) === 5 ? 5 : 3; for (let k = 0; k < tall; k++) p.set(...P(x + dx, h + 14 + k), k === tall - 1 ? M.trim[3] : M.trim[2]); p.set(...P(x + dx + 1, h + 14), M.trim[0]); }
}

function armDraw(p, spec, s0, a) {
  const M = spec.M, ramp = spec.body === 'bones' ? M.bone : spec.body === 'robe' ? M.robe : M.body;
  const rr = spec.body === 'bones' ? 0.45 : 1;
  limb(p, ...P(s0[0], s0[1]), ...P(a.e[0], a.e[1]), 6 * rr, 5.2 * rr, ramp);
  limb(p, ...P(a.e[0], a.e[1]), ...P(a.h[0], a.h[1]), 5.2 * rr, 4.6 * rr, spec.body === 'robe' ? M.robe : ramp);
  if (spec.body === 'plate') {
    orb(p, ...P(a.e[0], a.e[1]), 4, 3.6, M.body);
    const cx = a.e[0] + (a.h[0] - a.e[0]) * 0.72, ch = a.e[1] + (a.h[1] - a.e[1]) * 0.72;
    limb(p, ...P(cx - 0.1 * (a.h[0] - a.e[0]), ch - 0.1 * (a.h[1] - a.e[1])), ...P(cx, ch), 5.6, 5.6, M.trim);
  }
  if (spec.body === 'robe') { const c = [(a.e[0] + a.h[0] * 2) / 3, (a.e[1] + a.h[1] * 2) / 3]; orb(p, ...P(c[0], c[1]), 6.5, 5.5, M.robe, false); }
}

function hand(p, spec, h, big, palm) {
  const M = spec.M, r = big ? 6 : 4.4, ramp = M.hand || M.body;
  orb(p, ...P(h[0], h[1]), r, r * 0.95, ramp);
  if (palm) for (let i = -2; i <= 2; i += 2) p.set(...P(h[0] + i, h[1] - r + 1), ramp[1]);
}

/** Main-hand weapon; grip at hand h, pointing along screen angle a. */
function weapon(p, spec, h, a, A) {
  const M = spec.M, [x, y] = P(h[0], h[1]), ux = Math.cos(a), uy = Math.sin(a);
  const w = spec.weapon;
  if (w === 'none') return;
  if (w === 'staff') {
    limb(p, x - ux * 34, y - uy * 34, x + ux * 22, y + uy * 22, 1.8, 1.8, M.wood);
    const tx = x - ux * 38, ty = y - uy * 38;
    orb(p, tx, ty, 4.5, 4.5, M.gem); A.tip = [tx, ty];
    if (spec.staffHead) spec.staffHead(p, tx, ty);
    return;
  }
  const len = w === 'rapier' ? 52 : 56, bw = w === 'rapier' ? 1.6 : 3.6;
  limb(p, x - ux * 7, y - uy * 7, x + ux * 5, y + uy * 5, 1.6, 1.6, M.leather);
  orb(p, x - ux * 9, y - uy * 9, 2.6, 2.6, M.trim);
  const gx = x + ux * 7, gy = y + uy * 7, nx = -uy, ny = ux;
  blade(p, gx + ux, gy + uy, a, len, bw, M.blade, M.blade[0]);
  limb(p, gx - nx * 9, gy - ny * 9, gx + nx * 9, gy + ny * 9, 1.7, 1.7, M.trim);
  for (const k of [-9, 9]) orb(p, gx + nx * k, gy + ny * k, 2, 2, M.trim, false);
  if (w !== 'rapier') { const r = srand(5); for (let i = 0; i < 4; i++) { const d = 14 + r() * 34, s = r() > 0.5 ? 1 : -1; p.clear(Math.round(gx + ux * d + nx * s * bw), Math.round(gy + uy * d + ny * s * bw)); } }
  A.tip = [gx + ux * (len + 1), gy + uy * (len + 1)]; A.guard = [gx, gy];
}

/** Off-hand item centred at c (x,h). back = slung behind the body. */
function offhand(p, spec, c, back, k = 1) {
  const M = spec.M, [x, y] = P(c[0], c[1]);
  if (spec.off === 'shield') {
    const w = 15 * k, ht = 20 * k;
    const S = [[x - w, y - ht], [x + w, y - ht], [x + w, y + ht * 0.15], [x + w * 0.55, y + ht * 0.7], [x, y + ht], [x - w * 0.55, y + ht * 0.7], [x - w, y + ht * 0.15]];
    plate(p, S, M.trim);
    const s2 = S.map(([px, py]) => [x + (px - x) * 0.84, y + (py - y) * 0.86 + 0.5]);
    plate(p, s2, M.shield || M.body);
    if (!back && spec.shieldMark) spec.shieldMark(p, x, y, k);
    for (const [rx, ry] of [[-w + 3, -ht + 3], [w - 3, -ht + 3], [-w + 3, ht * 0.1], [w - 3, ht * 0.1]]) { p.set(x + rx, y + ry, M.trim[3]); p.set(x + rx + 1, y + ry + 1, M.trim[0]); }
  } else if (spec.off === 'book') {
    plate(p, [[x - 11 * k, y - 8 * k], [x + 11 * k, y - 8 * k], [x + 11 * k, y + 8 * k], [x - 11 * k, y + 8 * k]], M.book || M.trim);
    flat(p, [[x - 9 * k, y - 6 * k], [x - 1, y - 6 * k], [x - 1, y + 6 * k], [x - 9 * k, y + 6 * k]], '#e8dcc0');
    flat(p, [[x + 1, y - 6 * k], [x + 9 * k, y - 6 * k], [x + 9 * k, y + 6 * k], [x + 1, y + 6 * k]], '#d8c8a8');
    for (let i = -6; i <= 6; i += 3) { p.set(x - 7 * k + 2, y + i * k * 0.8, '#8a7a6a'); p.set(x + 3, y + i * k * 0.8, '#8a7a6a'); }
  } else if (spec.off === 'lantern') {
    limb(p, x, y - 12 * k, x, y - 7 * k, 1, 1, M.trim);
    plate(p, [[x - 6 * k, y - 7 * k], [x + 6 * k, y - 7 * k], [x + 6 * k, y + 7 * k], [x - 6 * k, y + 7 * k]], M.trim);
    orb(p, x, y, 4 * k, 5 * k, M.gem);
  } else if (spec.off === 'mirror') {
    orb(p, x, y, 12 * k, 15 * k, M.trim);
    orb(p, x, y, 9.5 * k, 12.5 * k, M.gem);
    for (let i = 0; i < 6; i++) p.set(x - 4 + i, y - 8 + i, '#ffffff');
  }
}
