// void_walker (공허 보행자, floor 3): a gaunt floating wraith. Its robe frays into drifting tendrils, a
// starry rift gapes in its chest, a crown of black horns rings a faceless hood, and its long arms end
// in talons. For guard it folds its cloak-wings shut in front of itself.
import { Fig, limb, plate, orb } from './fig.js';
import { FW, FH, GX, GY } from './foe-rig.js';
import { at, poseTable, arm, done } from './foe-kit.js';
import { OUT } from './palette.js';

const P = at(GX, GY);
const ROBE = ['#04020a', '#0c0618', '#160a2a', '#24103e', '#361a58'];
const EDGE = ['#2a0c4a', '#5a1a90', '#9a3ad8', '#d8a0ff'];
const BONE = ['#1c1428', '#3a2c50', '#625280', '#9484b4'];
const HORN = ['#020106', '#0a0614', '#181028', '#2a1e44'];
const RIFT = ['#000000', '#08020e', '#1a0830', '#3a1060'];
const STARS = ['#ffffff', '#ffd8ff', '#c8a0ff', '#8ae0ff'];

function talons(p, h, dir, ramp, len = 10) {
  const [x, y] = P(...h);
  for (let i = -1; i <= 2; i++) { const a = dir + i * 0.28, l = len * (i === 2 ? 0.6 : 1); limb(p, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 1.3, 0.4, ramp); }
  orb(p, x, y, 3, 3, BONE);
}

function frame(pose) {
  const f = new Fig(FW, FH), A = {}, cr = pose.crouch || 0, ln = pose.lean || 0, fl = pose.float ?? 10;
  const sh = 90 - cr + fl * 0.3, hx = ln + (pose.head ? pose.head[0] : 0), hh = 108 - cr + fl * 0.3 + (pose.head ? pose.head[1] : 0);
  const R = pose.R, L = pose.L, sR = [ln - 15, sh - 2], sL = [ln + 15, sh - 2];
  if (pose.heap) return heap(f);
  // cloak-wings (behind) — spread wide; in guard they wrap in front instead
  const wings = (front) => (p) => {
    const sp = front ? 0.5 : pose.spread ?? 1;
    for (const s of [-1, 1]) {
      const root = [ln + s * 8, sh + 4], tip = [ln + s * (26 + 26 * sp), sh + 22 - (1 - sp) * 26], low = [s * (14 + 18 * sp), 34 + fl];
      const ribs = [0, 1, 2, 3].map((k) => { const a = k / 3, bend = Math.sin(a * Math.PI) * 14 * sp; return [tip[0] + (low[0] - tip[0]) * a + s * bend, tip[1] + (low[1] - tip[1]) * a - bend * 0.3]; });
      const poly = [root, ribs[0]];
      for (let k = 1; k < 4; k++) { const m = [(ribs[k - 1][0] + ribs[k][0]) / 2, (ribs[k - 1][1] + ribs[k][1]) / 2]; poly.push([m[0] + (root[0] - m[0]) * 0.22, m[1] + (root[1] - m[1]) * 0.22], ribs[k]); }
      poly.push([s * 8, 40 + fl]);
      plate(p, poly.map((q) => P(...q)), ROBE, { flat: true });
      for (const r of ribs) limb(p, ...P(...root), ...P(...r), 1.2, 0.6, ROBE.slice(2));
      limb(p, ...P(...root), ...P(...tip), 1.6, 0.8, EDGE);
    }
  };
  if (!pose.wrap) f.part(wings(false));
  // body: narrow robe fraying into tendrils that drift above the floor
  f.part((p) => {
    plate(p, [P(ln - 15, sh + 3), P(ln + 15, sh + 3), P(ln * 0.5 + 12, sh - 34), P(18, fl + 26), P(-18, fl + 26), P(ln * 0.5 - 12, sh - 34)], ROBE);
    for (let i = 0; i < 7; i++) {
      const x0 = -15 + i * 5, sway = Math.sin(i * 1.7 + (pose.phaseT || 0)) * 5;
      for (let k = 0; k < 6; k++) { const a = k / 6; limb(p, ...P(x0 * (1 - a * 0.3) + sway * a, fl + 28 - a * (22 + (i % 3) * 4)), ...P(x0 * (1 - (a + 0.17) * 0.3) + sway * (a + 0.17), fl + 28 - (a + 0.17) * (22 + (i % 3) * 4)), 2.6 - a * 2, 2.2 - a * 2, ROBE); }
    }
    for (let h = sh; h > fl + 26; h--) { p.over(...P(ln * 0.6 - 11 + (sh - h) * 0.05, h), EDGE[0]); p.over(...P(ln * 0.6 + 11 - (sh - h) * 0.05, h), EDGE[0]); }
  });
  // the starry rift in the chest
  f.part((p) => {
    const [cx, cy] = P(ln * 0.8, sh - 18);
    plate(p, [[cx, cy - 13], [cx + 5, cy - 4], [cx + 3, cy + 6], [cx, cy + 14], [cx - 4, cy + 5], [cx - 5, cy - 5]], RIFT, { flat: true });
    for (const [dx, dy, c] of [[0, -6, 0], [2, 1, 1], [-2, 4, 2], [1, 9, 3], [-1, -1, 0], [0, 12, 2]]) p.set(cx + dx, cy + dy, STARS[c]);
    for (let k = -12; k <= 12; k++) { p.set(cx + Math.round(5.5 - Math.abs(k) * 0.4) + 1, cy + k, EDGE[2]); p.set(cx - Math.round(5.5 - Math.abs(k) * 0.4) - 1, cy + k, EDGE[1]); }
  });
  // hood with a void face + two eyes, crown of horns
  f.part((p) => {
    for (let i = 0; i < 7; i++) { const a = Math.PI * (0.15 + i * 0.117), l = i === 3 ? 18 : 11 + (i % 2) * 4; const b = [hx + Math.cos(a) * 9, hh + 6 + Math.sin(a) * 9]; limb(p, ...P(...b), ...P(b[0] + Math.cos(a) * l, b[1] + Math.sin(a) * l), 2.4, 0.5, HORN); }
  });
  f.part((p) => { orb(p, ...P(hx, hh + 2), 12, 13, ROBE); orb(p, ...P(hx, hh - 1), 8, 9, [RIFT[0], RIFT[0], RIFT[1]], false); plate(p, [P(hx - 7, hh - 11), P(hx + 7, hh - 11), P(hx, hh - 22)], ROBE); });
  A.eyes = [P(hx - 4, hh + 1), P(hx + 4, hh + 1)];
  // long arms with talons (the talons glow red on the heavy tell)
  f.part((p) => arm(p, P, sL, L.e, L.h, 3.6, 2.4, ROBE, BONE), OUT);
  f.part((p) => talons(p, L.h, L.dir ?? -Math.PI / 2, BONE), OUT, pose.lMask);
  f.part((p) => arm(p, P, sR, R.e, R.h, 3.6, 2.4, ROBE, BONE), OUT);
  f.part((p) => talons(p, R.h, R.dir ?? -Math.PI / 2, BONE, pose.rLen || 14), OUT, 'blade');
  if (pose.wrap) f.part(wings(true), OUT, 'shield');
  const rd = R.dir ?? -Math.PI / 2, rt = P(...R.h), rl = pose.rLen || 14;
  A.tip = [rt[0] + Math.cos(rd) * rl, rt[1] + Math.sin(rd) * rl]; A.guard = rt;
  A.handR = P(...R.h); A.handL = P(...L.h); A.head = P(hx, hh + 10); A.chest = P(ln * 0.8, sh - 18);
  return done(f, '#a040ff', A);
}

function heap(f) {
  f.part((p) => { orb(p, ...P(0, 3), 44, 5, ROBE, false); for (let i = 0; i < 9; i++) limb(p, ...P(-40 + i * 10, 3), ...P(-44 + i * 10, 10 + (i % 3) * 3), 2, 0.6, ROBE); });
  f.part((p) => { for (let i = 0; i < 5; i++) limb(p, ...P(-12 + i * 6, 6), ...P(-16 + i * 7, 16 + (i % 2) * 6), 2, 0.5, HORN); });
  return done(f, '#a040ff', { eyes: [], head: P(0, 12), chest: P(0, 8), handR: P(-30, 6), handL: P(24, 8), tip: P(-30, 6), guard: P(-20, 8) });
}

const POSES = poseTable({ R: { e: [-28, 72], h: [-26, 52], dir: 1.9 }, L: { e: [28, 72], h: [26, 52], dir: 1.25 } }, {
  idle1: { float: 11, phaseT: 0.8 }, idle2: { float: 12, phaseT: 1.6 }, idle3: { float: 11, phaseT: 2.4 },
  strikeA: { lean: -1, R: { e: [-34, 94], h: [-44, 110], dir: -1.2 }, rLen: 18 }, strikeB: { lean: -2, R: { e: [-36, 100], h: [-46, 118], dir: -1.0 }, rLen: 20 },
  heavyA: { float: 16, spread: 1.2, lMask: 'blade', R: { e: [-30, 108], h: [-16, 126], dir: -1.9 }, L: { e: [30, 108], h: [16, 126], dir: -1.2 }, rLen: 18 },
  heavyB: { float: 20, spread: 1.3, lMask: 'blade', R: { e: [-28, 112], h: [-12, 132], dir: -2.0 }, L: { e: [28, 112], h: [12, 132], dir: -1.1 }, rLen: 20 },
  missileA: { lean: -1, L: { e: [36, 84], h: [52, 90], dir: -0.3 } },
  volleyA: { float: 14, L: { e: [32, 104], h: [38, 124], dir: -1.6 }, R: { e: [-32, 104], h: [-38, 124], dir: -1.5 } },
  channelA: { float: 16, spread: 1.4, head: [0, -2], R: { e: [-24, 80], h: [-8, 82], dir: -0.4 }, L: { e: [24, 80], h: [8, 82], dir: -2.7 } },
  curseA: { lean: 2, L: { e: [38, 80], h: [52, 68], dir: 1.0 } },
  guardA: { float: 6, wrap: true, head: [0, -2], R: { e: [-20, 80], h: [-10, 92], dir: -1.2 }, L: { e: [20, 80], h: [10, 92], dir: -1.9 } },
  atkA: { lean: -3, R: { e: [-40, 98], h: [-36, 112], dir: -0.2 }, rLen: 20 }, atkB: { lean: 5, float: 4, R: { e: [-8, 78], h: [10, 64], dir: 1.0 }, rLen: 22 },
  castA: { lean: 2, L: { e: [32, 88], h: [38, 98], dir: -1.0 } },
  hurtA: { lean: -4, head: [-2, 1], spread: 0.8, R: { e: [-38, 78], h: [-50, 72], dir: 2.8 }, L: { e: [38, 80], h: [50, 78], dir: -0.2 } },
  staggerA: { float: 3, crouch: 10, lean: 5, head: [6, -6], spread: 0.6, R: { e: [-24, 60], h: [-22, 42], dir: 1.7 }, L: { e: [28, 60], h: [22, 42], dir: 1.3 } },
  staggerB: { float: 3, crouch: 10, lean: -4, head: [-6, -6], spread: 0.6, R: { e: [-28, 60], h: [-28, 42], dir: 1.8 }, L: { e: [26, 60], h: [20, 40], dir: 1.4 } },
  dieA: { float: 2, crouch: 22, lean: -2, head: [-3, -8], spread: 0.5, R: { e: [-32, 50], h: [-38, 34], dir: 2.5 }, L: { e: [30, 50], h: [36, 34], dir: 0.6 } },
  dieB: { float: 0, crouch: 40, head: [2, -8], spread: 0.3, R: { e: [-30, 36], h: [-30, 20], dir: 2.0 }, L: { e: [28, 36], h: [30, 20], dir: 1.1 } },
  heap: { heap: true },
  phaseA: { float: 18, spread: 1.5, head: [0, 3], R: { e: [-36, 104], h: [-50, 118], dir: -2.0 }, L: { e: [36, 104], h: [50, 118], dir: -1.1 } },
});

export const VOID = { name: '공허 보행자', magic: 'void', poses: POSES, frame };
