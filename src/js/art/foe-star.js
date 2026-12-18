// star_eater (별을 삼킨 자, final boss): a colossal cosmic maw. A round lamprey mouth ringed with crystal
// teeth swallows a swirling galaxy; armoured plates with constellation marks crown it, six eyes ring
// the rim, great horns sweep up and four tendrils with star-claws reach the floor. Guard: the plates
// iris shut over the maw. Phase 2: the shell cracks, more eyes open, the devoured star blazes in its
// throat and orbiting shards circle it. Wider frame (208×192) — it should fill the arena.
import { Fig, limb, plate, orb } from './fig.js';
import { at, poseTable, done, ringPx } from './foe-kit.js';
import { OUT } from './palette.js';

const FW = 208, FH = 192, GX = 104, GY = 188;
const P = at(GX, GY);
const SHELL = ['#06040e', '#100a22', '#1e1440', '#30225e', '#4a3a86', '#7a6ab8'];
const SHELL2 = ['#0a0410', '#1a0a26', '#301040', '#4a1a60', '#6a2a88', '#a050c0'];
const FLESH = ['#0a0414', '#1a0a2a', '#2e1244', '#4a1e62'];
const TOOTH = ['#3a3a6a', '#7a80c0', '#c0c8f0', '#ffffff'];
const TOOTH2 = ['#5a2a6a', '#c070d0', '#ffc0f0', '#ffffff'];
const GAL = ['#000000', '#0a0420', '#2a1460', '#6040c0', '#a0a0ff', '#ffffff'];
const GAL2 = ['#1a0008', '#5a0a3a', '#c02a6a', '#ff8a6a', '#ffe0a0', '#ffffff'];
const EYE = ['#1a1450', '#5050c0', '#d0d0ff', '#ffffff'];

function tendril(p, root, tip, bend, r0, ramp, claw) {
  const n = 12, [rx, rh] = root, [tx, th] = tip, mx = (rx + tx) / 2 + bend[0], mh = (rh + th) / 2 + bend[1];
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const a = i / n, x = (1 - a) ** 2 * rx + 2 * a * (1 - a) * mx + a * a * tx, h = (1 - a) ** 2 * rh + 2 * a * (1 - a) * mh + a * a * th;
    if (prev) limb(p, ...P(...prev), ...P(x, h), r0 * (1 - (a - 1 / n) * 0.75), r0 * (1 - a * 0.75), ramp);
    if (i % 3 === 1) p.set(...P(x, h + r0 * (1 - a * 0.75) * 0.5), ramp[ramp.length - 1]);
    prev = [x, h];
  }
  if (claw) for (const d of [-0.5, 0, 0.5]) { const [x, y] = P(tx, th), a = Math.atan2(-(th - mh), tx - mx) + d; limb(p, x, y, x + Math.cos(a) * 7, y + Math.sin(a) * 7, 1.8, 0.4, claw); }
}

function frame(pose, ph = 1) {
  const f = new Fig(FW, FH), A = {}, two = ph >= 2, fl = pose.float ?? 36, ln = pose.lean || 0, o = pose.open ?? 0.6;
  const SH = two ? SHELL2 : SHELL, TT = two ? TOOTH2 : TOOTH, GG = two ? GAL2 : GAL;
  const cx = ln, ch = fl + 46, R = 44, mr = 12 + o * 16;
  if (pose.heap) return heap(f, two);
  // horns sweeping up and out
  f.part((p) => { for (const s of [-1, 1]) for (let k = 0; k <= 14; k++) { const a = k / 14; limb(p, ...P(cx + s * (22 + a * 30 + a * a * 8), ch + 30 + a * 46 - a * a * 18), ...P(cx + s * (24 + a * 31 + a * a * 9), ch + 32 + a * 47 - a * a * 18), 6 - a * 5, 5.6 - a * 5, SH); } });
  // back tendrils (outer pair) — R (screen left) is the strike arm
  const T = pose.T;
  f.part((p) => tendril(p, [cx - 30, ch - 26], T.r2, [-14, 10], 6, FLESH, TT), OUT, pose.allMask ? 'blade' : undefined);
  f.part((p) => tendril(p, [cx + 30, ch - 26], T.l2, [14, 10], 6, FLESH, TT), OUT, pose.allMask ? 'blade' : undefined);
  // the body: armoured sphere
  f.part((p) => {
    orb(p, ...P(cx, ch), R + 4, R, SH);
    if (two) for (const [a, l] of [[0.5, 18], [2.2, 22], [3.6, 16], [5.0, 20]]) for (let k = 0; k < l; k++) p.over(...P(cx + Math.cos(a) * (R - 2 - k * 0.6) + (k % 3 ? 0 : 1), ch + Math.sin(a) * (R - 4 - k * 0.6)), '#ff6ad0');
  });
  // crown plates around the rim with constellation dots
  f.part((p) => {
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.05 + i * 0.1125), r1 = R + 2, r2 = R + 14 + (i % 2) * 6, w = 0.16;
      plate(p, [P(cx + Math.cos(a - w) * r1, ch + Math.sin(a - w) * r1 * 0.95), P(cx + Math.cos(a) * r2, ch + Math.sin(a) * r2 * 0.95), P(cx + Math.cos(a + w) * r1, ch + Math.sin(a + w) * r1 * 0.95)], SH);
      p.set(...P(cx + Math.cos(a) * (r1 + 5), ch + Math.sin(a) * (r1 + 5)), TT[3]);
    }
  });
  // maw: dark flesh ring → teeth rings → swirling galaxy throat
  f.part((p) => {
    if (pose.shut) return;
    const [x, y] = P(cx, ch - 2);
    orb(p, x, y, mr + 9, mr + 8, FLESH, false);
    for (let ring = 0; ring < 2; ring++) {
      const rr = mr + 6 - ring * 6, n = 14 - ring * 3;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + ring * 0.2, bx = x + Math.cos(a) * rr, by = y + Math.sin(a) * rr; limb(p, bx, by, x + Math.cos(a) * (rr - 5 - o * 2), y + Math.sin(a) * (rr - 5 - o * 2), 2, 0.5, TT); }
    }
    orb(p, x, y, mr - 4, mr - 4, GG.slice(0, 3), false);
    for (let k = 0; k < 120; k++) { const a = k * 0.21, r = (k / 120) * (mr - 5); p.set(Math.round(x + Math.cos(a + (pose.spin || 0)) * r), Math.round(y + Math.sin(a + (pose.spin || 0)) * r), GG[3 + (k % 3 === 0 ? 1 : 0)]); }
    orb(p, x, y, two ? 4.5 : 2.6, two ? 4.5 : 2.6, GG.slice(3), false);
  });
  // guard: plates iris shut over the maw (shield mask)
  if (pose.shut) f.part((p) => {
    const [x, y] = P(cx, ch - 2);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; plate(p, [[x, y], [x + Math.cos(a) * 30, y + Math.sin(a) * 30], [x + Math.cos(a + 1.2) * 30, y + Math.sin(a + 1.2) * 30]], SH); }
    orb(p, x, y, 5, 5, TT);
  }, OUT, 'shield');
  // eyes around the rim (6; phase 2 opens 4 more)
  const eyes = [];
  const EA = two ? [0.7, 1.15, 1.6, 1.99, 2.44, -0.2, 3.34, 0.25, 2.89, -0.6] : [0.75, 1.3, 1.84, 2.39, 0.25, 2.89];
  f.draw((p) => {
    for (const a of EA) {
      const ex = cx + Math.cos(a) * (R - 9), eh = ch + Math.sin(a) * (R - 11) * 0.95;
      orb(p, ...P(ex, eh), 3.4, 2.6, [OUT, OUT, OUT], false);
      orb(p, ...P(ex, eh), 2.4, 1.8, two ? ['#5a0a3a', '#c02a8a', '#ff8ae0', '#ffffff'] : EYE, false);
      p.set(...P(ex + (pose.look || 0) * 0.5, eh), OUT);
      eyes.push(P(ex, eh));
    }
  });
  A.eyes = pose.daze ? eyes.slice(0, 2) : eyes;
  // front tendrils (inner pair) reach the floor; R inner is the striking arm
  f.part((p) => tendril(p, [cx - 18, ch - 34], T.r, T.rb || [-10, 6], 7, FLESH, TT), OUT, 'blade');
  f.part((p) => tendril(p, [cx + 18, ch - 34], T.l, T.lb || [10, 6], 7, FLESH, TT), OUT, pose.allMask ? 'blade' : undefined);
  // phase 2: orbiting shards / devoured moons
  if (two) for (const [x, h, r] of [[-80, 122, 5.5], [82, 108, 4.5], [-74, 62, 4], [78, 54, 5], [0, 152, 4]]) f.part((p) => orb(p, ...P(x, h), r, r, ['#3a0a3a', '#a02a8a', '#ff8ae0', '#ffffff']));
  const tR = P(...T.r), rb = P(cx - 18, ch - 34);
  A.tip = tR; A.guard = [(tR[0] + rb[0]) / 2, (tR[1] + rb[1]) / 2];
  A.handR = tR; A.handL = pose.at === 'l' ? P(T.l[0], T.l[1] + 10) : P(cx, ch + 8);
  A.head = P(cx, ch + R + 14); A.chest = P(cx, ch - 2);
  return done(f, two ? '#ff9ae8' : '#b0a0ff', A);
}

function heap(f, two) {
  const SH = two ? SHELL2 : SHELL;
  f.part((p) => { orb(p, ...P(0, 14), 56, 14, SH); for (let i = 0; i < 9; i++) p.set(...P(-40 + i * 10, 20 + (i % 2) * 3), TOOTH[3]); });
  for (const s of [-1, 1]) f.part((p) => tendril(p, [s * 30, 6], [s * 86, 2], [0, 10], 5, FLESH, TOOTH));
  f.part((p) => { for (let k = 0; k < 8; k++) limb(p, ...P(-20 + k * 6, 22), ...P(-22 + k * 6, 30 + (k % 3) * 2), 1.6, 0.4, TOOTH); });
  return { ...done(f, '#b0a0ff', { eyes: [], head: P(0, 28), chest: P(0, 14), handR: P(-40, 6), handL: P(40, 6), tip: P(-60, 4), guard: P(-30, 8) }) };
}

const T0 = { r: [-46, 2], l: [46, 2], r2: [-80, 4], l2: [80, 4] };
const T = (o) => ({ ...T0, ...o });
const POSES = poseTable({ T: T0, open: 0.55, float: 36 }, {
  idle1: { float: 37, spin: 0.4, T: T({ r: [-47, 3], l: [45, 3] }) }, idle2: { float: 38, spin: 0.8, look: 1 }, idle3: { float: 37, spin: 1.2, look: -1 },
  strikeA: { open: 0.65, T: T({ r: [-70, 120], rb: [-30, 10] }), lean: 2 }, strikeB: { open: 0.75, lean: 3, T: T({ r: [-62, 140], rb: [-34, 16] }) },
  heavyA: { allMask: true, open: 1, float: 40, T: T({ r: [-36, 140], rb: [-20, 10], l: [36, 140], lb: [20, 10] }) },
  heavyB: { allMask: true, open: 1.1, float: 42, T: T({ r: [-24, 150], rb: [-24, 14], l: [24, 150], lb: [24, 14] }) },
  missileA: { open: 1.05, spin: 2 },
  volleyA: { open: 0.9, float: 42, T: T({ r2: [-84, 110], l2: [84, 110] }) },
  channelA: { open: 0.85, float: 32, spin: 3, T: T({ r: [-70, 14], l: [70, 14], r2: [-96, 30], l2: [96, 30] }) },
  curseA: { open: 0.7, at: 'l', T: T({ l: [60, 40], lb: [20, -6] }) },
  guardA: { shut: true, float: 30, T: T({ r: [-30, 2], l: [30, 2] }) },
  atkA: { open: 1.1, float: 40, T: T({ r: [-60, 100], rb: [-30, 0] }) }, atkB: { open: 1.2, float: 26, lean: 4, T: T({ r: [10, 20], rb: [-40, -10] }) },
  castA: { open: 1.0, spin: 2.5 },
  hurtA: { open: 0.9, lean: -5, look: -2, T: T({ r: [-58, 30], l: [58, 30] }) },
  staggerA: { open: 0.35, float: 22, lean: 6, daze: true, look: 2, T: T({ r: [-40, 0], l: [50, 0], r2: [-70, 0], l2: [74, 0] }) },
  staggerB: { open: 0.35, float: 21, lean: -6, daze: true, look: -2, T: T({ r: [-50, 0], l: [40, 0], r2: [-74, 0], l2: [70, 0] }) },
  dieA: { open: 1.2, float: 18, lean: -4, T: T({ r: [-60, 0], l: [60, 0] }) }, dieB: { open: 0.3, float: 6, T: T({ r: [-70, 0], l: [70, 0], r2: [-90, 0], l2: [90, 0] }) },
  heap: { heap: true },
  phaseA: { open: 1.3, float: 44, spin: 4, T: T({ r: [-80, 110], l: [80, 110], r2: [-96, 60], l2: [96, 60] }) },
});

export const STAR = { name: '별을 삼킨 자', magic: 'star', magic2: 'cosmos', phase2: true, fw: FW, fh: FH, gx: GX, gy: GY, poses: POSES, frame };
