// mirror_librarian (거울 사서, floor-2 boss): a tall four-armed archivist whose head is a gilded oval
// mirror, framed by a fanned collar of pages. Upper arms: a glass-shard blade (screen left) and a
// spell hand; lower arms: a quill and a hand mirror that becomes the guard. Phase 2: the mirror face
// shatters (one eye stares through the cracks), the collar breaks into floating shards, the robe tears.
import { Fig, limb, plate, orb, rag, blade } from './fig.js';
import { FW, FH, GX, GY } from './foe-rig.js';
import { at, poseTable, arm, palm, fist, done, ringPx } from './foe-kit.js';
import { OUT } from './palette.js';

const P = at(GX, GY);
const ROBE = ['#120a24', '#22143e', '#342060', '#4a3086', '#6a4cb0'];
const ROBE2 = ['#0c0616', '#1a0c2c', '#2c1448', '#44206a', '#663098'];
const TRIM = ['#3a2410', '#7a5418', '#c09030', '#f0d070', '#fff4c0'];
const PAGE = ['#6a5a48', '#b0a080', '#e0d4b4', '#f8f0dc'];
const GLASS = ['#1a2a4a', '#3a5a8a', '#7aa8d8', '#c8ecff', '#ffffff'];
const GLASS2 = ['#2a0a3a', '#6a2a8a', '#b070d8', '#f0c8ff', '#ffffff'];
const HAND = ['#3a3050', '#6a6088', '#a49cc0', '#dcd6ee'];
const BOOK = ['#1a0a10', '#3a1420', '#5e2230', '#843a44'];

function frame(pose, ph = 1) {
  const f = new Fig(FW, FH), A = {}, two = ph >= 2, cr = pose.crouch || 0, ln = pose.lean || 0;
  const RB = two ? ROBE2 : ROBE, GL = two ? GLASS2 : GLASS;
  const sh = 98 - cr, hx = ln + (pose.head ? pose.head[0] : 0), hh = 116 - cr + (pose.head ? pose.head[1] : 0);
  const sR = [ln - 16, sh - 2], sL = [ln + 16, sh - 2], lR = [ln - 13, sh - 22], lL = [ln + 13, sh - 22];
  if (pose.heap) return heap(f, two);
  // collar of fanned pages behind the head (phase 2: broken into floating shards)
  f.part((p) => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.08 + i * 0.105), r = 24, x = hx + Math.cos(a) * r, h = hh - 2 + Math.sin(a) * r * 0.9;
      if (two && i % 2) continue;
      const dx = two ? Math.cos(a) * 6 : 0, dh = two ? Math.sin(a) * 6 : 0;
      plate(p, [P(hx + Math.cos(a - 0.12) * 8 + dx, hh - 2 + Math.sin(a - 0.12) * 8 + dh), P(x - 3 + dx, h + dh), P(x + 3 + dx, h + 2 + dh), P(hx + Math.cos(a + 0.12) * 8 + dx, hh - 2 + Math.sin(a + 0.12) * 8 + dh)], two ? GL.slice(0, 4) : PAGE, { flat: true });
    }
  });
  // robe: long, narrow-waisted, flared hem; phase 2 hem is torn
  f.part((p) => {
    plate(p, [P(ln - 17, sh + 3), P(ln + 17, sh + 3), P(ln * 0.6 + 12, sh - 34), P(34 + cr * 0.3, 2), P(-34 - cr * 0.3, 2), P(ln * 0.6 - 12, sh - 34)], RB);
    for (const x of [-20, -9, 4, 16]) for (let h = sh - 36; h > 4; h--) p.over(...P(x * (1 - (h - 4) / (sh * 1.6)) + ln * 0.5, h), RB[0]);
    for (let h = sh; h > 3; h--) { p.over(...P(ln * (h / sh) - 3, h), TRIM[2]); p.over(...P(ln * (h / sh) + 3, h), TRIM[1]); }
    for (let x = -32; x <= 32; x++) { p.over(...P(x, 6), TRIM[2]); p.over(...P(x, 5), TRIM[1]); }
    for (let k = 0; k < 5; k++) orb(p, ...P(ln * 0.8, sh - 8 - k * 9), 1.6, 1.6, two ? GL.slice(1, 5) : TRIM, false);
    if (two) rag(p, GX - 36, GX + 36, GY - 8, 7, 17);
  });
  // book-spine belt
  f.part((p) => { for (let i = 0; i < 6; i++) plate(p, [P(ln * 0.6 - 15 + i * 5, sh - 30), P(ln * 0.6 - 11 + i * 5, sh - 30), P(ln * 0.6 - 11 + i * 5, sh - 40), P(ln * 0.6 - 15 + i * 5, sh - 40)], [BOOK, ROBE, ['#1a3a2a', '#2a5a40', '#3a7a58', '#5aa078']][i % 3]); });
  // lower arms: quill hand (R) and hand mirror (L, raised as the guard)
  const W = {};
  f.part((p) => { arm(p, P, lR, pose.lr.e, pose.lr.h, 4, 3.4, RB); fist(p, P, pose.lr.h, 3.4, HAND); const [x, y] = P(...pose.lr.h); limb(p, x, y + 4, x - 6, y - 18, 1, 2.4, PAGE); });
  f.part((p) => arm(p, P, lL, pose.ll.e, pose.ll.h, 4, 3.4, RB));
  f.part((p) => { // hand mirror (the shield)
    const [x, y] = P(...pose.ll.h), k = pose.guardUp ? 1.5 : 0.8, my = y - 12 * k;
    limb(p, x, y + 2, x, my + 8 * k, 1.8, 1.8, TRIM);
    orb(p, x, my, 9 * k, 11 * k, TRIM); orb(p, x, my, 7 * k, 9 * k, GL.slice(0, 4), false);
    for (let i = 0; i < 4 * k; i++) p.set(x - 3 * k + i, my - 5 * k + i, GL[4]);
    if (two) for (let i = 0; i < 6 * k; i++) p.set(x + 2 - i * 0.6, my + 4 * k - i, OUT);
  }, OUT, 'shield');
  f.part((p) => fist(p, P, pose.ll.h, 3.4, HAND));
  // the mirror head
  f.part((p) => {
    orb(p, ...P(hx, hh + 1), 12, 15, TRIM);
    for (const s of [-1, 1]) orb(p, ...P(hx + s * 11, hh + 1), 2.4, 2.4, TRIM, false);
    orb(p, ...P(hx, hh + 17), 3, 3, TRIM, false); limb(p, ...P(hx, hh - 14), ...P(hx, hh - 19), 2.6, 2, TRIM);
    orb(p, ...P(hx, hh + 1), 9.5, 12.5, GL.slice(0, 4), false);
    for (let i = 0; i < 6; i++) { p.set(...P(hx - 5 + i, hh + 8 - i), GL[4]); p.set(...P(hx - 4 + i, hh + 8 - i), GL[3]); }
    for (let i = 0; i < 3; i++) p.set(...P(hx + 3 + i, hh - 6 - i), GL[3]);
    if (two) { // cracks radiating from the stare + missing shards
      for (const [a, l] of [[0.3, 11], [1.4, 9], [2.6, 12], [3.7, 10], [4.8, 13], [5.6, 8]]) for (let k = 2; k < l; k++) p.set(...P(hx + 1 + Math.cos(a) * k * 0.8 + (k % 3 === 0 ? 1 : 0), hh + 2 + Math.sin(a) * k), OUT);
      orb(p, ...P(hx + 5, hh - 7), 2.5, 2.5, [OUT, OUT, '#0a0410'], false);
      orb(p, ...P(hx + 1, hh + 2), 4, 2.6, ['#5a0a3a', '#c02a8a', '#ff8ae0', '#ffffff'], false); p.set(...P(hx + 1, hh + 2), OUT); p.set(...P(hx + 1, hh + 3), OUT);
    }
  });
  A.eyes = two ? [P(hx + 1, hh + 2)] : [P(hx - 4, hh + 3), P(hx + 4, hh + 3)];
  // upper arms: shard blade (R) + spell hand (L)
  f.part((p) => { arm(p, P, sR, pose.R.e, pose.R.h, 4.6, 3.8, RB); });
  f.part((p) => {
    const [x, y] = P(...pose.R.h), a = pose.wa, len = pose.len || 46, ux = Math.cos(a), uy = Math.sin(a);
    blade(p, x + ux * 3, y + uy * 3, a, len, 3.4, GL, GL[0]);
    if (two) for (let k = 0; k < 3; k++) blade(p, x + ux * (12 + k * 10), y + uy * (12 + k * 10), a + 0.5 - k * 0.15, 10, 1.6, GL, GL[0]);
    W.tip = [x + ux * (len + 3), y + uy * (len + 3)]; W.guard = [x + ux * 3, y + uy * 3];
  }, OUT, 'blade');
  f.part((p) => fist(p, P, pose.R.h, 3.8, HAND));
  f.part((p) => { arm(p, P, sL, pose.L.e, pose.L.h, 4.6, 3.8, RB); if (pose.L.palm) palm(p, P, pose.L.h, 3.8, HAND, pose.L.dir ?? -Math.PI / 2, 0.8); else fist(p, P, pose.L.h, 3.8, HAND); });
  if (pose.tome) f.part((p) => { // floating open tome in front of the chest
    const [x, y] = P(...pose.tome);
    plate(p, [[x - 16, y - 4], [x, y], [x + 16, y - 4], [x + 16, y + 8], [x, y + 12], [x - 16, y + 8]], BOOK);
    plate(p, [[x - 14, y - 6], [x - 1, y - 2], [x - 1, y + 9], [x - 14, y + 5]], PAGE, { flat: true }); plate(p, [[x + 1, y - 2], [x + 14, y - 6], [x + 14, y + 5], [x + 1, y + 9]], PAGE, { flat: true });
    for (let k = 0; k < 4; k++) { p.set(x - 11 + k * 2, y + k - 1, PAGE[0]); p.set(x + 4 + k * 2, y + 1 - k * 0.5, PAGE[0]); }
  });
  // phase 2: shards orbiting the body
  if (two) for (const [x, h, a] of [[-40, 120, 0.4], [42, 112, -0.6], [-46, 70, 1.1], [44, 60, 2.2], [30, 140, 2.8], [-26, 142, -1.2]]) f.part((p) => blade(p, ...P(x, h), a, 9, 2.6, GL, GL[0]));
  // floating books (phase 1)
  if (!two) for (const [x, h] of [[-44, 118], [46, 104]]) f.part((p) => { const [cx, cy] = P(x, h + (pose.bob || 0)); plate(p, [[cx - 10, cy - 2], [cx, cy + 2], [cx + 10, cy - 2], [cx + 10, cy + 7], [cx, cy + 10], [cx - 10, cy + 7]], BOOK); plate(p, [[cx - 9, cy - 4], [cx - 1, cy], [cx - 1, cy + 7], [cx - 9, cy + 4]], PAGE, { flat: true }); plate(p, [[cx + 1, cy], [cx + 9, cy - 4], [cx + 9, cy + 4], [cx + 1, cy + 7]], PAGE, { flat: true }); for (let k = 0; k < 3; k++) { p.set(cx - 7 + k * 2, cy + k, PAGE[0]); p.set(cx + 3 + k * 2, cy + 2 - k, PAGE[0]); } });
  A.tip = W.tip; A.guard = W.guard; A.handR = P(...pose.R.h); A.handL = P(...pose.L.h); A.head = P(hx, hh + 10); A.chest = P(ln, sh - 18);
  return done(f, two ? '#ff9ae8' : '#b8c8f0', A);
}

function heap(f, two) {
  const GL = two ? GLASS2 : GLASS;
  f.part((p) => { plate(p, [P(-46, 12), P(42, 14), P(50, 0), P(-52, 0)], two ? ROBE2 : ROBE, { flat: true }); rag(p, GX - 52, GX + 52, GY - 10, 3, 5); });
  f.part((p) => { orb(p, ...P(-4, 12), 12, 9, TRIM); orb(p, ...P(-4, 12), 9.5, 7, GL.slice(0, 4), false); for (let k = 0; k < 9; k++) p.set(...P(-8 + k, 6 + k * 1.2), OUT); });
  for (const [x, h, a] of [[24, 3, 0.2], [36, 4, -0.5], [-30, 3, 2.9], [-44, 5, 2.4], [10, 2, 0.1]]) f.part((p) => blade(p, ...P(x, h), a, 9, 2.4, GL, GL[0]));
  f.part((p) => { const [x, y] = P(26, 12); plate(p, [[x - 9, y - 3], [x + 9, y - 1], [x + 8, y + 5], [x - 8, y + 4]], BOOK); });
  return done(f, '#b8c8f0', { eyes: [], head: P(-4, 14), chest: P(0, 10), handR: P(-30, 6), handL: P(24, 8), tip: P(-30, 6), guard: P(-20, 8) });
}

const base = { R: { e: [-26, 80], h: [-28, 66] }, L: { e: [27, 82], h: [24, 70] }, lr: { e: [-20, 62], h: [-12, 54] }, ll: { e: [20, 62], h: [12, 54] }, wa: 1.95, len: 44 };
const POSES = poseTable(base, {
  idle1: { crouch: 1, bob: 1 }, idle2: { crouch: 1, bob: 2 }, idle3: { bob: 1 },
  strikeA: { lean: -1, R: { e: [-32, 100], h: [-40, 114] }, wa: -1.2 }, strikeB: { lean: -2, R: { e: [-34, 106], h: [-44, 122] }, wa: -1.35 },
  heavyA: { crouch: 2, R: { e: [-22, 116], h: [-6, 132] }, L: { e: [20, 116], h: [0, 130] }, wa: -2.4, len: 52 },
  heavyB: { crouch: 4, R: { e: [-20, 120], h: [-4, 138] }, L: { e: [18, 120], h: [2, 134] }, wa: -2.55, len: 52 },
  missileA: { lean: -1, L: { e: [34, 92], h: [48, 100], palm: true, dir: -0.4 } },
  volleyA: { head: [0, 2], L: { e: [32, 112], h: [38, 130], palm: true }, R: { e: [-30, 112], h: [-36, 128] }, wa: -1.7, len: 30 },
  channelA: { head: [0, -2], tome: [0, 76], L: { e: [26, 86], h: [16, 92], palm: true, dir: -2.4 }, R: { e: [-26, 86], h: [-16, 92] }, wa: -1.2, len: 24, lr: { e: [-22, 64], h: [-14, 70] }, ll: { e: [22, 64], h: [14, 70] } },
  curseA: { lean: 2, L: { e: [38, 86], h: [50, 76], palm: true, dir: 1.0 } },
  guardA: { crouch: 3, head: [0, -2], guardUp: true, ll: { e: [16, 72], h: [4, 70] }, lr: { e: [-18, 70], h: [-8, 72] }, R: { e: [-30, 90], h: [-36, 104] }, wa: -1.4 },
  atkA: { lean: -2, R: { e: [-36, 104], h: [-32, 118] }, wa: -0.25, len: 50 }, atkB: { lean: 4, crouch: 3, R: { e: [-10, 86], h: [8, 76] }, wa: 0.75, len: 50 },
  castA: { lean: 2, L: { e: [30, 94], h: [36, 104], palm: true, dir: -1.1 } },
  hurtA: { lean: -4, head: [-2, 1], R: { e: [-38, 84], h: [-48, 78] }, wa: 2.6, L: { e: [38, 86], h: [50, 84], palm: true, dir: -0.2 } },
  staggerA: { crouch: 12, lean: 5, head: [6, -6], R: { e: [-28, 64], h: [-26, 46] }, wa: 1.8, L: { e: [30, 64], h: [26, 46] }, lr: { e: [-20, 50], h: [-16, 38] }, ll: { e: [20, 50], h: [16, 38] } },
  staggerB: { crouch: 12, lean: -4, head: [-6, -6], R: { e: [-32, 64], h: [-34, 46] }, wa: 1.9, L: { e: [28, 64], h: [22, 44] }, lr: { e: [-20, 50], h: [-14, 38] }, ll: { e: [20, 50], h: [16, 36] } },
  dieA: { crouch: 22, lean: -2, head: [-3, -8], R: { e: [-34, 54], h: [-40, 38] }, wa: 2.6, L: { e: [32, 54], h: [38, 38] }, lr: { e: [-22, 40], h: [-20, 28] }, ll: { e: [22, 40], h: [20, 28] } },
  dieB: { crouch: 44, head: [2, -8], R: { e: [-32, 40], h: [-34, 22] }, wa: 2.9, L: { e: [30, 40], h: [34, 22] }, lr: { e: [-20, 28], h: [-18, 16] }, ll: { e: [20, 28], h: [18, 16] } },
  heap: { heap: true },
  phaseA: { head: [0, 4], R: { e: [-36, 108], h: [-48, 122] }, wa: -1.3, L: { e: [38, 108], h: [50, 122], palm: true }, lr: { e: [-30, 70], h: [-42, 66] }, ll: { e: [30, 70], h: [42, 66] } },
});

export const MIRROR = { name: '거울 사서', magic: 'mirror', magic2: 'shatter', phase2: true, poses: POSES, frame };
