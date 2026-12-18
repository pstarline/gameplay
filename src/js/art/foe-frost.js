// frost_duelist (서리 결투가, floor 2): a slim fencer in a navy frock coat with frosted tails, an ice
// half-mask, a plumed tricorn, a crystal epaulette and a cup-hilted rapier. Off hand on the hip in idle.
import { Fig, limb, plate, orb, rag } from './fig.js';
import { FW, FH, GX, GY } from './foe-rig.js';
import { at, poseTable, arm, palm, fist, sword, done } from './foe-kit.js';
import { OUT } from './palette.js';

const P = at(GX, GY);
const COAT = ['#0c1430', '#182a56', '#264684', '#3a66ae', '#5a8ad0', '#94c0ee'];
const CAPE = ['#0a0e22', '#141c40', '#1e2c5e', '#2c3e7e'];
const LINING = ['#4a7ab0', '#8ac0e8', '#c8ecff'];
const PANTS = ['#262e48', '#56648a', '#97a8c8', '#d4e0f2'];
const BOOT = ['#080c1a', '#151c36', '#243258', '#3a4c7e'];
const SKIN = ['#34446e', '#7088b8', '#b0c6e6', '#e4f0ff'];
const HAT = ['#080e22', '#121c3e', '#1e2e5c', '#30467c'];
const PLUME = ['#3a6aa0', '#7ab4e4', '#c4ecff', '#ffffff'];
const ICE = ['#1a3a7a', '#4a8ad0', '#a8e4ff', '#e8faff', '#ffffff'];
const SILVER = ['#262c44', '#646f92', '#a8b6d0', '#e6eeff'];
const M = { blade: ['#1c2c48', '#5a7aa8', '#a8c8e8', '#d8ecff', '#ffffff'], hilt: SILVER, grip: ['#160e1c', '#34263c', '#564260'] };

function frame(pose) {
  const f = new Fig(FW, FH), A = {}, cr = pose.crouch || 0, ln = pose.lean || 0;
  const hip = 50 - cr, sh = 85 - cr, hx = ln + (pose.head ? pose.head[0] : 0), hh = 100 - cr + (pose.head ? pose.head[1] : 0);
  const R = pose.R, L = pose.L, sR = [ln - 14, sh - 2], sL = [ln + 14, sh - 2];
  if (pose.heap) return heap(f);
  // half-cape on the left shoulder (screen right), behind everything
  f.part((p) => { plate(p, [P(ln + 6, sh + 3), P(ln + 22, sh + 1), P(34 + ln * 0.5, hip - 14), P(14 + ln * 0.5, hip - 6)], CAPE, { flat: true }); rag(p, GX + 10, GX + 38, GY - hip + 10, 3, 5); });
  if (pose.offBack) f.part((p) => { arm(p, P, sL, L.e, L.h, 4.4, 3.6, COAT); fist(p, P, L.h, 3.6, SKIN); });
  // coat tails (split, flared), lined in ice blue
  for (const s of [-1, 1]) f.part((p) => {
    const q = [P(ln * 0.7 + s * 1, hip + 4), P(ln * 0.7 + s * 11, hip + 4), P(s * (28 + cr * 0.4), 12 + cr * 0.3), P(s * 7, 20 + cr * 0.2)];
    plate(p, q, COAT, { bias: -0.08 });
    for (let k = 0; k < 6; k++) p.over(...P(s * (6 + k * 3), 20 - k * 0.9 + cr * 0.2 + 1), LINING[k % 2 ? 0 : 1]);
  });
  // legs: breeches + tall boots with silver cuffs
  for (const s of [-1, 1]) f.part((p) => {
    const st = pose.stance || 1, hp = [ln * 0.4 + s * 6, hip], kn = [s * (11 + cr * 0.3) * st, Math.max(5, 28 - cr * 0.75)], ft = [s * 16 * st, 4];
    if (pose.kneel && s > 0) { kn[1] = 4; ft[0] = s * 24; ft[1] = 3; }
    limb(p, ...P(...hp), ...P(...kn), 5, 4.2, PANTS);
    limb(p, ...P(...kn), ...P(...ft), 4.2, 3.4, BOOT);
    orb(p, ...P(kn[0], kn[1] - 1), 4.6, 2.6, SILVER, false);
    plate(p, [P(ft[0] - 5, 6), P(ft[0] + 5, 6), P(ft[0] + s * 8, 0), P(ft[0] - s * 3, 0)], BOOT);
  });
  // coat body: fitted waist, high collar behind the head
  f.part((p) => plate(p, [P(hx - 10, sh + 13), P(hx + 10, sh + 13), P(hx + 9, sh + 2), P(hx - 9, sh + 2)], CAPE));
  f.part((p) => {
    plate(p, [P(ln - 16, sh + 1), P(ln + 16, sh + 1), P(ln + 11, sh - 20), P(ln * 0.7 + 8, hip), P(ln * 0.7 - 8, hip), P(ln - 11, sh - 20)], COAT);
    // jabot frill + silver buttons + ice sash
    for (let k = 0; k < 9; k++) { const w = 3 - Math.abs(k - 3) * 0.4; for (let i = -w; i <= w; i++) p.over(...P(ln + i, sh - k), k % 3 === 0 ? PLUME[1] : PLUME[3]); }
    for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { p.over(...P(ln + s * 6, sh - 12 - k * 6), SILVER[3]); p.over(...P(ln + s * 6 + 1, sh - 13 - k * 6), SILVER[0]); }
    for (let i = -11; i <= 11; i++) { const y = hip + 6 + (i + 11) * 0.28; p.over(...P(ln * 0.7 + i, y), ICE[1]); p.over(...P(ln * 0.7 + i, y + 1), ICE[2]); p.over(...P(ln * 0.7 + i, y + 2), ICE[0]); }
  });
  // crystal epaulette (screen left) + cape clasp
  f.part((p) => {
    orb(p, ...P(sR[0] - 1, sR[1] + 1), 7, 5, COAT);
    for (const [dx, dh] of [[-12, 11], [-5, 15], [2, 12], [-15, 3]]) limb(p, ...P(sR[0] - 1, sR[1] + 2), ...P(sR[0] + dx, sR[1] + dh), 2.8, 0.6, ICE);
  });
  f.part((p) => { orb(p, ...P(sL[0] + 1, sL[1] + 2), 3, 3, SILVER); });
  // head: pale face, ice half-mask, goatee of frost
  f.part((p) => {
    orb(p, ...P(hx, hh), 7.5, 8.5, SKIN);
    for (let i = -2; i <= 2; i++) p.set(...P(hx + i, hh - 4), SKIN[0]);
    p.set(...P(hx - 3, hh - 3), SKIN[0]); p.set(...P(hx + 3, hh - 3), SKIN[0]);
    for (let k = 0; k < 3; k++) { p.set(...P(hx, hh - 6 - k), ICE[4 - k]); p.set(...P(hx - 1, hh - 6 - k), ICE[2]); }
  });
  f.part((p) => { // domino mask of ice with swept wingtips
    plate(p, [P(hx - 11, hh + 7), P(hx - 6, hh + 5), P(hx, hh + 4), P(hx + 6, hh + 5), P(hx + 11, hh + 7), P(hx + 8, hh + 1), P(hx + 2, hh - 1), P(hx, hh + 1), P(hx - 2, hh - 1), P(hx - 8, hh + 1)], ICE.slice(1, 5));
    for (const dx of [-4, 3]) { p.set(...P(hx + dx, hh + 2), OUT); p.set(...P(hx + dx + 1, hh + 2), OUT); p.set(...P(hx + dx, hh + 3), OUT); p.set(...P(hx + dx + 1, hh + 3), OUT); }
  });
  A.eyes = [P(hx - 4, hh + 2), P(hx + 3, hh + 2)];
  // plumed tricorn
  if (!pose.noHat) f.part((p) => {
    const tl = pose.hatTilt || 0, y0 = hh + 8;
    plate(p, [P(hx - 10, y0 + 3 + tl), P(hx + 10, y0 + 3 - tl), P(hx + 9, y0 + 15 - tl), P(hx + 3, y0 + 13), P(hx - 3, y0 + 13), P(hx - 9, y0 + 15 + tl)], HAT);
    plate(p, [P(hx - 22, y0 + 4 + tl), P(hx - 12, y0 + tl), P(hx + 12, y0 - tl), P(hx + 22, y0 + 4 - tl), P(hx + 14, y0 + 5 - tl), P(hx - 14, y0 + 5 + tl)], HAT);
    for (let i = -10; i <= 10; i++) { p.over(...P(hx + i, y0 + 4 - tl * i / 10), ICE[2]); p.over(...P(hx + i, y0 + 5 - tl * i / 10), ICE[1]); }
    for (let k = 0; k <= 14; k++) { const a = k / 14, x = hx + 6 + a * 20, y = y0 + 9 + Math.sin(a * 2.6) * 12; limb(p, ...P(x, y), ...P(x + 2, y - 4 - a * 2), 1.6 - a * 0.6, 0.6, PLUME); }
  });
  // off-hand arm (screen right) unless tucked behind
  if (!pose.offBack) {
    if (pose.buckler) f.part((p) => arm(p, P, sL, L.e, L.h, 4.4, 3.6, COAT));
    else f.part((p) => { arm(p, P, sL, L.e, L.h, 4.4, 3.6, COAT); if (L.palm) palm(p, P, L.h, 3.6, SKIN, L.dir ?? -Math.PI / 2, 0.7); else fist(p, P, L.h, 3.6, SKIN); });
  }
  if (pose.buckler) f.part((p) => { // conjured hexagonal ice buckler
    const [x, y] = P(...L.h), r = 15;
    const hex = (k) => Array.from({ length: 6 }, (_, i) => [x + Math.cos(i * Math.PI / 3 + Math.PI / 6) * r * k, y + Math.sin(i * Math.PI / 3 + Math.PI / 6) * r * k]);
    plate(p, hex(1), ICE.slice(0, 4)); plate(p, hex(0.7), ICE.slice(1, 5));
    for (let i = 0; i < 6; i++) p.line(x, y, x + Math.cos(i * Math.PI / 3) * r * 0.65, y + Math.sin(i * Math.PI / 3) * r * 0.65, ICE[4]);
  }, OUT, 'shield');
  // sword arm + rapier (mask 'blade' for the heavy glow)
  const W = {};
  f.part((p) => { arm(p, P, sR, R.e, R.h, 4.6, 3.8, COAT); }, OUT);
  f.part((p) => { const [x, y] = P(...R.h); Object.assign(W, sword(p, x, y, pose.wa, pose.len || 54, 1.4, M, true)); }, OUT, 'blade');
  f.part((p) => fist(p, P, R.h, 3.8, SKIN));
  if (pose.twoHand) f.part((p) => { arm(p, P, sL, [ln + 16, sh + 14], [R.h[0] + 4, R.h[1] - 3], 4.2, 3.6, COAT); fist(p, P, [R.h[0] + 4, R.h[1] - 3], 3.6, SKIN); });
  A.tip = W.tip; A.guard = W.guard; A.handR = P(...R.h); A.handL = P(...L.h); A.head = P(hx, hh + 6); A.chest = P(ln, sh - 14);
  return done(f, '#c8f0ff', A);
}

function heap(f) {
  f.part((p) => { plate(p, [P(-40, 9), P(36, 12), P(46, 0), P(-46, 0)], COAT, { flat: true }); rag(p, GX - 48, GX + 48, GY - 8, 3, 7); });
  f.part((p) => { const r = sword(p, ...P(-30, 5), -0.05, 30, 1.4, M, true); return r; }, OUT, 'blade');
  f.part((p) => { const [x, y] = P(16, 4); plate(p, [[x - 6, y + 1], [x + 14, y - 2], [x + 22, y + 3], [x + 2, y + 5]], M.blade); });
  f.part((p) => plate(p, [P(-6, 14), P(22, 12), P(16, 20), P(0, 22)], HAT));
  f.part((p) => { for (let k = 0; k <= 10; k++) { const a = k / 10; limb(p, ...P(14 + a * 16, 20 + Math.sin(a * 3) * 6), ...P(16 + a * 16, 18 + Math.sin(a * 3) * 6), 1.4, 0.6, PLUME); } });
  for (const [x, h, s] of [[-14, 6, 4], [30, 5, 3], [-36, 4, 3]]) f.part((p) => limb(p, ...P(x, 0), ...P(x + 1, h + s), 2.2, 0.5, ICE));
  return done(f, '#c8f0ff', { eyes: [], head: P(6, 16), chest: P(0, 10), handR: P(-30, 6), handL: P(20, 8), tip: P(4, 6), guard: P(-24, 5) });
}

const hipHand = { e: [27, 66], h: [14, 56] };
const POSES = poseTable({ R: { e: [-23, 68], h: [-22, 56] }, L: hipHand, wa: 2.05 }, {
  idle1: { crouch: 1 }, idle2: { crouch: 1, wa: 2.0 }, idle3: { wa: 2.1 },
  strikeA: { lean: -1, R: { e: [-30, 86], h: [-38, 98] }, wa: -1.15 }, strikeB: { lean: -2, head: [-1, 0], R: { e: [-32, 90], h: [-42, 104] }, wa: -1.3 },
  heavyA: { crouch: 2, R: { e: [-22, 102], h: [-8, 118] }, wa: -2.4, twoHand: true, L: { e: [16, 100], h: [-4, 115] } },
  heavyB: { crouch: 4, lean: -1, R: { e: [-20, 106], h: [-6, 122] }, wa: -2.55, twoHand: true, L: { e: [16, 104], h: [-2, 119] } },
  missileA: { lean: -1, L: { e: [32, 76], h: [44, 84], palm: true, dir: -0.4 } },
  volleyA: { lean: -1, head: [0, 1], L: { e: [30, 98], h: [36, 116], palm: true } },
  channelA: { head: [0, -2], R: { e: [-14, 70], h: [-3, 74] }, wa: -Math.PI / 2, L: { e: [22, 74], h: [6, 84], palm: true, dir: -1.9 } },
  curseA: { lean: 1, L: { e: [34, 70], h: [44, 62], palm: true, dir: 0.9 } },
  guardA: { crouch: 3, head: [-1, -2], buckler: true, L: { e: [26, 74], h: [10, 80] }, R: { e: [-26, 70], h: [-30, 78] }, wa: -0.35 },
  atkA: { crouch: 2, lean: -2, R: { e: [-34, 80], h: [-40, 76] }, wa: -0.15, offBack: true, L: { e: [24, 70], h: [16, 66] } },
  atkB: { crouch: 7, lean: 3, stance: 1.35, R: { e: [-10, 74], h: [2, 70] }, wa: 0.55, len: 26, offBack: true, L: { e: [24, 66], h: [16, 60] } },
  castA: { lean: 2, L: { e: [30, 78], h: [36, 86], palm: true, dir: -1.0 } },
  hurtA: { lean: -4, head: [-2, 1], hatTilt: 3, R: { e: [-36, 70], h: [-44, 64] }, wa: 2.6, L: { e: [34, 72], h: [44, 70], palm: true, dir: -0.2 } },
  staggerA: { crouch: 9, lean: 4, head: [5, -6], hatTilt: -4, R: { e: [-26, 52], h: [-24, 36] }, wa: 1.75, L: { e: [30, 50], h: [20, 36] } },
  staggerB: { crouch: 9, lean: -3, head: [-5, -6], hatTilt: 4, R: { e: [-30, 52], h: [-30, 36] }, wa: 1.9, L: { e: [28, 52], h: [22, 34] } },
  dieA: { crouch: 12, lean: -2, head: [-3, -8], hatTilt: 5, R: { e: [-32, 48], h: [-36, 34] }, wa: 2.5, L: { e: [30, 48], h: [34, 34] } },
  dieB: { crouch: 22, kneel: true, head: [2, -10], noHat: true, R: { e: [-28, 38], h: [-26, 30] }, wa: 1.6, L: { e: [26, 40], h: [20, 26] } },
  heap: { heap: true },
  phaseA: { head: [0, 3], R: { e: [-34, 88], h: [-42, 102] }, wa: -1.4, L: { e: [36, 88], h: [44, 102], palm: true } },
});

export const FROST = { name: '서리 결투가', magic: 'frost', poses: POSES, frame };
