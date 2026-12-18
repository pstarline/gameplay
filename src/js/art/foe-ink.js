// ink_sorcerer (먹물 술사, floor 2): a hunched calligrapher wrapped in a black robe that melts into an ink
// pool. White paper mask with a single brush-stroke eye, a scroll stole, bell sleeves that drip, and a
// giant calligraphy brush for a staff. Guards behind an unrolled scroll.
import { Fig, limb, plate, orb, rag } from './fig.js';
import { FW, FH, GX, GY } from './foe-rig.js';
import { at, poseTable, arm, palm, fist, done, drips, rune } from './foe-kit.js';
import { OUT } from './palette.js';

const P = at(GX, GY);
const ROBE = ['#050509', '#0c0c16', '#161626', '#22223a', '#34345a'];
const LINING = ['#1a0a24', '#3a1a4a', '#5a2a6a'];
const INK = ['#030208', '#0c0818', '#1c1434', '#3a3070'];
const MASK = ['#5a5868', '#a8a4b4', '#dedae6', '#faf8ff'];
const HAND = ['#262434', '#5a5870', '#8e8aa4', '#c4c0d4'];
const BAMBOO = ['#2a2410', '#5a5020', '#8a7c34', '#bcae5a', '#e4d88a'];
const BRUSH = ['#030208', '#100c1c', '#241c3a', '#40366a'];
const PAPER = ['#6a5a48', '#b0a080', '#e0d4b4', '#f8f0dc'];
const SEAL = ['#5a0a14', '#a01a28', '#e03a3a'];

function frame(pose) {
  const f = new Fig(FW, FH), A = {}, cr = pose.crouch || 0, ln = pose.lean || 0;
  const sh = 82 - cr, hx = ln + 2 + (pose.head ? pose.head[0] : 0), hh = 96 - cr + (pose.head ? pose.head[1] : 0);
  const R = pose.R, L = pose.L, sR = [ln - 17, sh - 2], sL = [ln + 17, sh - 2];
  if (pose.heap) return heap(f);
  // ink pool + robe melting into it
  f.part((p) => { orb(p, ...P(0, 2), 40 + cr * 0.6, 5, INK, false); for (let i = 0; i < 6; i++) p.set(...P(-30 + i * 11, 3), INK[3]); }, OUT);
  f.part((p) => {
    plate(p, [P(ln - 19, sh + 2), P(ln + 19, sh + 2), P(29 + cr * 0.4, 6), P(-29 - cr * 0.4, 6)], ROBE);
    for (const x of [-14, -4, 7, 16]) for (let h = sh - 10; h > 8; h--) p.over(...P(x + ln * (h / sh) + (x / 14) * (sh - h) * 0.18, h), ROBE[0]);
    for (let h = sh; h > 8; h -= 1) p.over(...P(ln * (h / sh) + 1, h), LINING[1]);
    drips(p, GX - 28, GX + 28, GY - 7, INK, 3 + cr, 6);
  });
  // brush staff behind the body when held two-handed overhead
  const brush = (p) => {
    const [x, y] = P(...R.h), a = pose.wa, ux = Math.cos(a), uy = Math.sin(a), len = pose.len || 74;
    limb(p, x - ux * 18, y - uy * 18, x + ux * len, y + uy * len, 2, 2, BAMBOO);
    for (const k of [6, 30, 54]) if (k < len) limb(p, x + ux * (k - 1), y + uy * (k - 1), x + ux * (k + 1), y + uy * (k + 1), 2.6, 2.6, BAMBOO.slice(1));
    const bx = x + ux * len, by = y + uy * len;
    limb(p, bx - ux * 2, by - uy * 2, bx + ux * 4, by + uy * 4, 3.4, 3.4, SEAL);
    limb(p, bx + ux * 4, by + uy * 4, bx + ux * 20, by + uy * 20, 5, 0.8, BRUSH);
    A.tip = [bx + ux * 20, by + uy * 20]; A.guard = [x, y];
  };
  if (pose.brushBack) f.part(brush, OUT, 'blade');
  // scroll stole over the shoulders, hanging in two tails
  f.part((p) => {
    for (const s of [-1, 1]) plate(p, [P(ln + s * 6, sh + 4), P(ln + s * 15, sh + 2), P(ln + s * 13, sh - 44), P(ln + s * 6, sh - 44)], PAPER, { flat: true });
    for (const s of [-1, 1]) for (let k = 0; k < 6; k++) rune(p, ...P(ln + s * 9.5, sh - 6 - k * 7), k + (s > 0 ? 2 : 0), INK[2]);
    orb(p, ...P(ln - 9, sh - 40), 3, 3, SEAL, false);
  });
  // hood + paper mask with the single ensō eye
  f.part((p) => { orb(p, ...P(hx, hh + 3), 13, 13, ROBE); plate(p, [P(hx - 6, hh + 15), P(hx + 6, hh + 15), P(hx + 1, hh + 24), P(hx - 1, hh + 22)], ROBE); });
  f.part((p) => {
    const cr2 = pose.crack || 0;
    plate(p, [P(hx - 7, hh + 8), P(hx + 7, hh + 8), P(hx + 8, hh), P(hx + 5, hh - 9), P(hx, hh - 11), P(hx - 5, hh - 9), P(hx - 8, hh)], MASK);
    for (let a = 0.6; a < 6.0; a += 0.12) { const x = hx + 1 + Math.cos(a) * 3.5, y = hh + 2 + Math.sin(a) * 3.2; p.set(...P(x, y), INK[1]); if (a < 3) p.set(...P(x, y - 1), INK[2]); }
    for (let k = 0; k < 5; k++) p.set(...P(hx - 3 + k, hh - 6 + (k % 2)), INK[1]);
    for (let k = 0; k < 3; k++) p.set(...P(hx - 5, hh + 5 - k), INK[2]);
    if (cr2) for (let k = 0; k < 9; k++) p.set(...P(hx + 3 + (k % 3) - 1 - k * 0.3, hh + 7 - k * 1.6), OUT);
  });
  A.eyes = [P(hx + 1, hh + 2)];
  // off arm (screen right): bell sleeve, drips at the cuff
  const sleeve = (s0, a, hand) => (p) => {
    arm(p, P, s0, a.e, a.h, 6, 8.5, ROBE);
    const [cx, cy] = P(a.e[0] + (a.h[0] - a.e[0]) * 0.75, a.e[1] + (a.h[1] - a.e[1]) * 0.75);
    orb(p, cx, cy, 7, 6, LINING, false);
    hand(p);
  };
  f.part(sleeve(sL, L, (p) => (L.palm ? palm(p, P, L.h, 3.6, HAND, L.dir ?? -Math.PI / 2, 0.8) : fist(p, P, L.h, 3.8, HAND))));
  if (pose.scroll) f.part((p) => { // unrolled scroll held up as a barrier
    const [x, y] = P(...pose.scroll), w = 26, h = 30;
    plate(p, [[x - w, y - h], [x + w, y - h], [x + w, y + h], [x - w, y + h]], PAPER, { flat: true });
    for (const yy of [y - h, y + h]) limb(p, x - w - 4, yy, x + w + 4, yy, 3.4, 3.4, BAMBOO);
    for (let i = 0; i < 4; i++) for (let k = 0; k < 6; k++) rune(p, x - 18 + i * 12, y - 22 + k * 9, i * 3 + k, INK[1]);
    orb(p, x + 16, y + 20, 4, 4, SEAL, false);
  }, OUT, 'shield');
  if (!pose.brushBack) f.part(brush, OUT, 'blade');
  f.part(sleeve(sR, R, (p) => fist(p, P, R.h, 3.8, HAND)));
  if (pose.twoHand) f.part((p) => fist(p, P, [R.h[0] + 6, R.h[1] - 6], 3.6, HAND));
  A.handR = P(...R.h); A.handL = P(...L.h); A.head = P(hx, hh + 4); A.chest = P(ln, sh - 16);
  return done(f, '#8a80c0', A);
}

function heap(f) {
  f.part((p) => { orb(p, ...P(0, 3), 50, 6, INK, false); for (let i = 0; i < 8; i++) p.set(...P(-40 + i * 11, 4), INK[3]); });
  f.part((p) => { plate(p, [P(-30, 8), P(26, 10), P(34, 2), P(-36, 2)], ROBE, { flat: true }); rag(p, GX - 36, GX + 36, GY - 6, 2, 9); });
  f.part((p) => { limb(p, ...P(-50, 4), ...P(20, 8), 2, 2, BAMBOO); limb(p, ...P(20, 8), ...P(36, 9), 4.4, 0.8, BRUSH); });
  f.part((p) => { plate(p, [P(-6, 14), P(8, 15), P(9, 7), P(-5, 6)], MASK); for (let k = 0; k < 7; k++) p.set(...P(0 + k * 0.4, 14 - k), OUT); });
  return done(f, '#8a80c0', { eyes: [], head: P(0, 12), chest: P(0, 8), handR: P(-30, 6), handL: P(20, 8), tip: P(36, 9), guard: P(-20, 6) });
}

const POSES = poseTable({ R: { e: [-26, 62], h: [-22, 50] }, L: { e: [26, 64], h: [22, 52] }, wa: -1.75, len: 56 }, {
  idle1: { crouch: 1 }, idle2: { crouch: 1, head: [1, 0] }, idle3: { head: [-1, 0] },
  strikeA: { lean: -1, R: { e: [-34, 80], h: [-42, 92] }, wa: -1.15, len: 62 }, strikeB: { lean: -2, R: { e: [-36, 86], h: [-46, 100] }, wa: -0.95, len: 62 },
  heavyA: { crouch: 2, brushBack: true, twoHand: true, R: { e: [-22, 100], h: [-6, 112] }, L: { e: [20, 100], h: [2, 108] }, wa: -2.55, len: 56 },
  heavyB: { crouch: 4, brushBack: true, twoHand: true, R: { e: [-20, 104], h: [-4, 118] }, L: { e: [18, 104], h: [4, 114] }, wa: -2.7, len: 56 },
  missileA: { lean: -1, L: { e: [34, 74], h: [46, 82], palm: true, dir: -0.3 } },
  volleyA: { lean: -1, head: [0, 2], L: { e: [32, 96], h: [36, 116], palm: true } },
  channelA: { head: [0, -2], R: { e: [-18, 66], h: [-4, 70] }, wa: -Math.PI / 2, len: 44, L: { e: [24, 70], h: [12, 82], palm: true, dir: -2.2 } },
  curseA: { lean: 2, L: { e: [36, 70], h: [46, 60], palm: true, dir: 1.0 } },
  guardA: { crouch: 2, head: [-1, -3], scroll: [4, 74], L: { e: [26, 72], h: [24, 88] }, R: { e: [-26, 70], h: [-20, 88] }, wa: -1.6, len: 40 },
  atkA: { lean: -2, R: { e: [-34, 90], h: [-30, 104] }, wa: -0.2, len: 66 }, atkB: { lean: 3, crouch: 3, R: { e: [-10, 72], h: [6, 62] }, wa: 0.7, len: 58 },
  castA: { lean: 2, L: { e: [30, 76], h: [34, 86], palm: true, dir: -1.1 } },
  hurtA: { lean: -4, head: [-2, 1], crack: 1, R: { e: [-36, 66], h: [-44, 60] }, wa: 2.5, L: { e: [36, 70], h: [46, 68], palm: true, dir: -0.2 } },
  staggerA: { crouch: 10, lean: 5, head: [6, -6], crack: 1, R: { e: [-26, 50], h: [-24, 34] }, wa: 1.8, L: { e: [30, 50], h: [24, 34] } },
  staggerB: { crouch: 10, lean: -4, head: [-6, -6], crack: 1, R: { e: [-30, 50], h: [-32, 34] }, wa: 1.9, L: { e: [28, 50], h: [22, 32] } },
  dieA: { crouch: 16, lean: -2, head: [-3, -8], crack: 1, R: { e: [-32, 42], h: [-38, 28] }, wa: 2.6, L: { e: [30, 42], h: [36, 28] } },
  dieB: { crouch: 32, head: [2, -8], crack: 1, R: { e: [-30, 30], h: [-30, 14] }, wa: 2.9, L: { e: [28, 30], h: [30, 14] } },
  heap: { heap: true },
  phaseA: { head: [0, 3], R: { e: [-34, 88], h: [-42, 102] }, wa: -1.3, L: { e: [36, 88], h: [44, 102], palm: true } },
});

export const INKS = { name: '먹물 술사', magic: 'ink', poses: POSES, frame };
