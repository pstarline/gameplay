// training_golem (tutorial): a friendly stone practice dummy. Round boulder body with a painted target,
// cyan rune carvings, moss tufts, big round eyes and a little smile. Swings a wooden practice sword,
// raises a wooden round shield for guard.
import { Fig, limb, plate, orb } from './fig.js';
import { FW, FH, GX, GY } from './foe-rig.js';
import { at, poseTable, done, rune, ringPx } from './foe-kit.js';
import { OUT } from './palette.js';

const P = at(GX, GY);
const STONE = ['#2a2834', '#46424e', '#66606a', '#8a8488', '#b0aaa4', '#d4cec4'];
const MOSS = ['#1c3a14', '#2e5a1e', '#4c8a2c', '#7ab840'];
const WOOD = ['#2a160a', '#4a2a14', '#6e4422', '#946234', '#bc8a50'];
const PAINT = ['#8a1a1a', '#d03a2a', '#f0e0c0'];
const RUNE = ['#0a5a6a', '#2ac0d8', '#8af4ff', '#eaffff'];

function frame(pose) {
  const f = new Fig(FW, FH), A = {}, cr = pose.crouch || 0, ln = pose.lean || 0;
  const ch = 56 - cr, hx = ln + (pose.head ? pose.head[0] : 0), hh = 92 - cr + (pose.head ? pose.head[1] : 0);
  const R = pose.R, L = pose.L, sR = [ln - 27, ch + 14], sL = [ln + 27, ch + 14];
  if (pose.heap) return heap(f);
  // stubby legs on a wooden plinth
  f.part((p) => plate(p, [P(-30, 8), P(30, 8), P(34, 0), P(-34, 0)], WOOD));
  for (const s of [-1, 1]) f.part((p) => { limb(p, ...P(s * 12, ch - 20), ...P(s * (14 + cr * 0.3), 10), 9, 8, STONE); orb(p, ...P(s * 15, 11), 10, 5, STONE); });
  // boulder body with the painted target + carved runes
  f.part((p) => {
    orb(p, ...P(ln, ch), 30, 30 - cr * 0.3, STONE);
    const [x, y] = P(ln, ch + 2);
    for (const [r, c] of [[13, PAINT[2]], [10, PAINT[1]], [7, PAINT[2]], [4, PAINT[1]]]) for (let a = 0; a < 6.3; a += 0.05) p.over(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.95, c);
    p.over(x, y, PAINT[0]); p.over(x + 1, y, PAINT[0]);
    for (let i = 0; i < 4; i++) rune(p, ...P(ln - 22 + i * 14 + (i > 1 ? 2 : -2), ch - 18 + (i % 3 ? 0 : 4)), i + 1, RUNE[pose.glow ? 2 : 1]);
    for (const [dx, dh] of [[-16, 26], [10, 28], [22, 18]]) for (let k = 0; k < 5; k++) p.over(...P(ln + dx + k - 2, ch + dh - Math.abs(k - 2) * 0.6), MOSS[k % 2 ? 3 : 2]);
    for (let k = 0; k < 8; k++) p.over(...P(ln + 18 - k * 0.6, ch - 4 - k * 1.4), STONE[1]);
  });
  // head: a smaller round stone, big friendly eyes, tiny smile, moss cap
  f.part((p) => {
    orb(p, ...P(hx, hh), 15, 13, STONE);
    for (let i = -10; i <= 10; i++) p.over(...P(hx + i, hh + 11 - Math.abs(i) * 0.25), MOSS[i % 3 ? 2 : 3]);
    for (let i = -7; i <= 7; i++) p.over(...P(hx + i, hh + 13 - Math.abs(i) * 0.3), MOSS[1]);
    for (const dx of [-6, 6]) { orb(p, ...P(hx + dx, hh + 1), 4, pose.squint ? 1.5 : 4, [OUT, OUT, '#0a1418'], false); }
    if (!pose.squint) for (const dx of [-6, 6]) { p.set(...P(hx + dx - 1, hh + 2), '#ffffff'); }
    for (let i = -3; i <= 3; i++) p.set(...P(hx + i, hh - 6 + (pose.oh ? Math.abs(i) * 0.3 : -Math.abs(i) * 0.35 + 1)), OUT);
    for (const dx of [-11, 11]) { p.set(...P(hx + dx, hh - 3), '#c87070'); p.set(...P(hx + dx + 1, hh - 3), '#c87070'); }
    rune(p, ...P(hx, hh + 8), 4, RUNE[2]);
  });
  A.eyes = pose.squint ? [] : [P(hx - 6, hh + 1), P(hx + 6, hh + 1)];
  // off arm (screen right): stone mitt; round wooden shield on guard
  f.part((p) => { limb(p, ...P(...sL), ...P(...L.h), 7, 6, STONE); orb(p, ...P(...L.h), 7, 6.5, STONE); });
  if (pose.shield) f.part((p) => { const [x, y] = P(...L.h); orb(p, x, y, 17, 17, WOOD); ringPx(p, x, y, 13, 13, WOOD[0]); ringPx(p, x, y, 14, 14, WOOD[4]); orb(p, x, y, 4, 4, ['#3a3a4a', '#6a6a7a', '#a0a0b0']); rune(p, x, y - 8, 2, RUNE[2]); }, OUT, 'shield');
  // sword arm: wooden practice sword
  const W = {};
  f.part((p) => { limb(p, ...P(...sR), ...P(...R.h), 7, 6, STONE); });
  f.part((p) => {
    const [x, y] = P(...R.h), a = pose.wa, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, len = 44;
    limb(p, x - ux * 7, y - uy * 7, x + ux * len, y + uy * len, 3.2, 2.6, WOOD.slice(1));
    limb(p, x + ux * 6 - nx * 8, y + uy * 6 - ny * 8, x + ux * 6 + nx * 8, y + uy * 6 + ny * 8, 2, 2, WOOD);
    for (const k of [16, 28]) p.set(Math.round(x + ux * k), Math.round(y + uy * k), WOOD[0]);
    W.tip = [x + ux * (len + 2), y + uy * (len + 2)]; W.guard = [x + ux * 6, y + uy * 6];
  }, OUT, 'blade');
  f.part((p) => orb(p, ...P(...R.h), 7, 6.5, STONE));
  A.tip = W.tip; A.guard = W.guard; A.handR = P(...R.h); A.handL = P(...L.h); A.head = P(hx, hh + 8); A.chest = P(ln, ch + 2);
  return done(f, '#d8f4ff', A);
}

function heap(f) {
  f.part((p) => plate(p, [P(-30, 8), P(30, 8), P(34, 0), P(-34, 0)], WOOD));
  for (const [x, h, r] of [[-20, 14, 13], [8, 12, 15], [30, 10, 8], [-38, 8, 7]]) f.part((p) => orb(p, ...P(x, h), r, r * 0.8, STONE));
  f.part((p) => { orb(p, ...P(14, 26), 12, 10, STONE); for (const dx of [-5, 5]) for (let i = -2; i <= 2; i++) p.set(...P(14 + dx + i, 27 + (i === 0 ? 0 : 1)), OUT); });
  f.part((p) => limb(p, ...P(-56, 4), ...P(-14, 4), 3, 2.4, WOOD.slice(1)));
  return done(f, '#d8f4ff', { eyes: [], head: P(14, 30), chest: P(0, 14), handR: P(-30, 6), handL: P(30, 8), tip: P(-56, 4), guard: P(-20, 4) });
}

const POSES = poseTable({ R: { h: [-40, 50] }, L: { h: [40, 50] }, wa: 1.9 }, {
  idle1: { crouch: 1 }, idle2: { crouch: 1, head: [1, 0] }, idle3: { head: [-1, 0] },
  strikeA: { R: { h: [-44, 80] }, wa: -1.2, head: [-1, 0] }, strikeB: { lean: -2, R: { h: [-46, 90] }, wa: -1.35, head: [-2, 0], oh: true },
  heavyA: { crouch: 2, R: { h: [-14, 104] }, L: { h: [10, 102] }, wa: -2.2, oh: true }, heavyB: { crouch: 4, R: { h: [-10, 110] }, L: { h: [12, 106] }, wa: -2.4, oh: true },
  missileA: { L: { h: [52, 70] }, glow: true }, volleyA: { L: { h: [40, 104] }, glow: true, oh: true },
  channelA: { glow: true, R: { h: [-22, 70] }, wa: -1.6, L: { h: [18, 72] }, squint: true },
  curseA: { lean: 2, L: { h: [52, 48] }, glow: true },
  guardA: { crouch: 3, shield: true, L: { h: [10, 66] }, R: { h: [-40, 60] }, wa: -1.5, squint: true },
  atkA: { lean: -2, R: { h: [-30, 98] }, wa: -0.3 }, atkB: { lean: 4, crouch: 4, R: { h: [4, 56] }, wa: 0.9, oh: true },
  castA: { L: { h: [42, 78] }, glow: true },
  hurtA: { lean: -3, head: [-3, 1], R: { h: [-50, 46] }, wa: 2.6, L: { h: [50, 54] }, squint: true, oh: true },
  staggerA: { crouch: 8, lean: 4, head: [5, -4], R: { h: [-36, 30] }, wa: 1.7, L: { h: [36, 30] }, squint: true },
  staggerB: { crouch: 8, lean: -4, head: [-5, -4], R: { h: [-38, 30] }, wa: 1.8, L: { h: [34, 28] }, squint: true },
  dieA: { crouch: 12, head: [-3, -6], R: { h: [-42, 24] }, wa: 2.6, L: { h: [40, 24] }, squint: true }, dieB: { crouch: 20, head: [3, -8], R: { h: [-42, 16] }, wa: 2.9, L: { h: [42, 16] }, squint: true },
  heap: { heap: true },
  phaseA: { R: { h: [-46, 90] }, wa: -1.3, L: { h: [46, 90] }, glow: true, oh: true },
});

export const GOLEM = { name: '수련 골렘', magic: 'rune', poses: POSES, frame };
