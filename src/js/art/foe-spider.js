// crypt_spider (묘지기 거미, floor-1 boss): a front-facing grave spider with a skull-marked abdomen,
// eight glowing eyes and long jointed legs. Uses the same frame size / anchors as the humanoid rig.
import { Fig, limb, orb, plate } from './fig.js';
import { FW, FH, GX, GY } from './foe-rig.js';
import { OUT } from './palette.js';

const CH1 = ['#0c0812', '#1c1226', '#2e1e3c', '#463058', '#644a7a', '#8a70a0'];
const LG1 = ['#0a0610', '#181020', '#281a36', '#3c2a50', '#5a4472'];
const BONE = ['#4a3a3a', '#8a7a6e', '#c8bca4', '#eee6cc', '#ffffff'];
const FANG = ['#2a1a1a', '#6a5a50', '#b8a890', '#e8e0c8'];
const EY1 = ['#9aff60', '#f4ffd8'];
// phase 2 (blood moon): reddened chitin, bone spikes burst from the abdomen, the skull mark's sockets burn
const CHITIN2 = ['#120608', '#2a0e16', '#441a26', '#64283a', '#883e50', '#b06070'];
const LEG2 = ['#0e0408', '#200a12', '#34121e', '#4c1e2e', '#6e3044'];
const EYE2 = ['#ff5a3a', '#ffe0c0'];
const P = (x, h) => [GX + x, GY - h];

/** Default leg i (0 = front) on side s: [root, knee, foot] in (x, h). */
function leg(i, s, lift, spread) {
  const root = [s * (13 + i * 3), 50 - i * 3 + lift];
  const knee = [s * (34 + i * 8) * spread, 90 - i * 8 + lift * 0.6];
  const foot = [s * Math.min(86, (40 + i * 13) * spread), i === 0 ? 2 : 0];
  return [root, knee, foot];
}

function frame(pose, ph = 1) {
  const two = ph >= 2, CHITIN = two ? CHITIN2 : CH1, LEG = two ? LEG2 : LG1, EYE = two ? EYE2 : EY1;
  const f = new Fig(FW, FH), lift = pose.lift || 0, sp = pose.spread || 1, A = {};
  const front = (s) => { const d = leg(0, s, lift, sp), o = s < 0 ? pose.L : pose.R; return o ? [d[0], o.k, o.f] : d; };
  const drawLeg = ([r, k, ft], thick = 1) => (p) => {
    limb(p, ...P(...r), ...P(...k), 4.2 * thick, 3.4 * thick, LEG);
    limb(p, ...P(...k), ...P(...ft), 3.2 * thick, 1.4, LEG);
    orb(p, ...P(...k), 3.6 * thick, 3.2 * thick, CHITIN);
    for (let j = 1; j < 4; j++) { const q = j / 4; p.set(...P(k[0] + (ft[0] - k[0]) * q + 2, k[1] + (ft[1] - k[1]) * q), LEG[4]); }
  };
  // abdomen with a skull marking (behind everything)
  f.part((p) => {
    orb(p, ...P(0, 84 + lift), 30, 26, CHITIN);
    const [x, y] = P(0, 90 + lift);
    orb(p, x, y, 9, 8, BONE.slice(0, 4), false); plate(p, [[x - 5, y + 5], [x + 5, y + 5], [x + 3, y + 10], [x - 3, y + 10]], BONE.slice(0, 4));
    for (const dx of [-4, 3]) orb(p, x + dx, y + 1, 2.4, 2.6, two ? [OUT, '#c01a20', '#ff6a3a'] : [OUT, OUT, OUT]);
    p.set(x, y + 5, OUT); for (let i = -3; i <= 3; i += 2) p.set(x + i, y + 9, OUT);
    for (let i = 0; i < 7; i++) { p.set(...P(-26 + i * 9, 70 + lift - (i % 2) * 3), CHITIN[5]); }
  });
  if (two) f.part((p) => { for (let i = 0; i < 7; i++) { const a = Math.PI * (0.12 + i * 0.127), [bx, by] = P(Math.cos(a) * 26, 84 + lift + Math.sin(a) * 22); limb(p, bx, by, bx + Math.cos(a) * 10, by - Math.sin(a) * 12, 2.4, 0.5, BONE); } });
  for (let i = 3; i >= 1; i--) for (const s of [-1, 1]) f.part(drawLeg(leg(i, s, lift, sp), 1 - i * 0.08));
  // cephalothorax + head
  f.part((p) => orb(p, ...P(0, 52 + lift), 22, 16, CHITIN));
  f.part((p) => {
    orb(p, ...P(0, 40 + lift), 15, 11, CHITIN);
    for (let i = -10; i <= 10; i++) p.over(...P(i, 50 + lift - Math.abs(i) * 0.25), CHITIN[5]);
  });
  // eyes: two big, six small (drawn dark here, glow added at runtime)
  f.draw((p) => {
    for (const [ex, eh, r] of [[-5, 43, 2.6], [5, 43, 2.6], [-11, 46, 1.5], [11, 46, 1.5], [-2, 48, 1.3], [2, 48, 1.3], [-8, 39, 1.2], [8, 39, 1.2]]) {
      orb(p, ...P(ex, eh + lift), r, r, two ? ['#3a0a10', '#8a1a20', EYE[0], EYE[1]] : ['#1a3a10', '#3a7a20', EYE[0], EYE[1]]);
    }
  });
  A.eyes = [P(-5, 43 + lift), P(5, 43 + lift)];
  // front legs (pose-controlled) — the guard sheen and heavy glow use their mask
  const mask = pose.legMask || null;
  for (const s of [-1, 1]) f.part(drawLeg(front(s), 1.15), OUT, mask);
  const fl = front(-1);
  A.guard = P(...fl[1]); A.tip = P(...fl[2]);
  // fangs
  const open = pose.fangs || 0;
  for (const s of [-1, 1]) f.part((p) => { limb(p, ...P(s * 5, 34 + lift), ...P(s * (6 + open), 22 + lift), 2.6, 1.2, FANG); p.set(...P(s * (6 + open), 21 + lift), BONE[4]); });
  A.handL = P(0, 26 + lift); A.handR = P(...fl[2]); A.head = P(0, 104 + lift); A.chest = P(0, 60 + lift);
  f.finish(two ? '#e08090' : '#a088c8');
  return { pix: f.p, masks: f.masks, anchors: A };
}

const up = (x, kh, fx, fh) => ({ k: [x, kh], f: [fx, fh] });
const POSES = {
  idle0: {}, idle1: { lift: 1 }, idle2: { lift: 2 }, idle3: { lift: 1, fangs: 1 },
  strikeA: { lift: 2, L: up(-44, 104, -56, 124) }, strikeB: { lift: 3, L: up(-48, 112, -64, 140), fangs: 1 },
  heavyA: { lift: 6, L: up(-30, 112, -18, 140), R: up(30, 112, 18, 140), legMask: 'blade' },
  heavyB: { lift: 9, L: up(-28, 120, -12, 152), R: up(28, 120, 12, 152), legMask: 'blade', fangs: 2 },
  missileA: { lift: 3, fangs: 3 }, volleyA: { lift: 5, spread: 1.05 },
  channelA: { lift: -4, spread: 1.12, fangs: 1 }, curseA: { lift: 2, fangs: 3 },
  guardA: { lift: -2, L: up(-26, 72, 10, 40), R: up(26, 76, -10, 44), legMask: 'shield' },
  atkA: { lift: -4, L: up(-30, 66, -14, 14), R: up(30, 66, 14, 14), fangs: 4 }, atkB: { lift: -7, L: up(-26, 56, -8, 6), R: up(26, 56, 8, 6), fangs: 2 },
  castA: { lift: 4, fangs: 4 }, hurtA: { lift: 5, spread: 1.15, fangs: 3 },
  staggerA: { lift: -8, spread: 1.2 }, staggerB: { lift: -9, spread: 1.24, fangs: 2 },
  dieA: { lift: -12, spread: 1.2, fangs: 3 }, dieB: { lift: -20, spread: 0.8 }, heap: { lift: -26, spread: 0.6 },
  phaseA: { lift: 14, L: up(-40, 120, -52, 148), R: up(40, 120, 52, 148), fangs: 4 },
};

export const SPIDER = { name: '묘지기 거미', magic: 'venom', magic2: 'blood', phase2: true, poses: POSES, frame };
