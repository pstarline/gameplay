// storm_knight (폭풍 기사, floor 3): a broad juggernaut in slate plate with thundercloud pauldrons, a
// horned helm with a gold lightning crest, a storm-cloud cape and a rune warhammer. The left forearm
// carries a round spiked buckler-gauntlet that comes up for guard.
import { Fig, limb, plate, orb, rag } from './fig.js';
import { FW, FH, GX, GY } from './foe-rig.js';
import { at, poseTable, arm, palm, fist, done } from './foe-kit.js';
import { OUT } from './palette.js';

const P = at(GX, GY);
const PLATE = ['#0e0e1c', '#1c1e34', '#2e3250', '#464c72', '#6a729a', '#a4acd0'];
const CLOUD = ['#14142a', '#262844', '#3a3e60', '#565c82', '#7c84aa'];
const CAPE = ['#08081a', '#10122c', '#1a1e42', '#262c5a'];
const GOLD = ['#3a2a06', '#7a5a0a', '#c09a10', '#f4d43a', '#fff6a0'];
const HAFT = ['#1a1010', '#3a2420', '#5a3a30', '#7a5442'];
const BOLT = ['#5a4a0a', '#c09a10', '#fff36a', '#ffffff'];

function zag(p, x, h, len, c) { for (let k = 0; k < len; k++) p.set(...P(x + ((k >> 1) % 2 ? 1 : -1), h - k), c); }

function frame(pose) {
  const f = new Fig(FW, FH), A = {}, cr = pose.crouch || 0, ln = pose.lean || 0;
  const hip = 50 - cr, sh = 86 - cr, hx = ln + (pose.head ? pose.head[0] : 0), hh = 104 - cr + (pose.head ? pose.head[1] : 0);
  const R = pose.R, L = pose.L, sR = [ln - 27, sh - 3], sL = [ln + 27, sh - 3];
  if (pose.heap) return heap(f);
  // storm cape: cloud-scalloped hem
  f.part((p) => {
    plate(p, [P(ln - 30, sh + 4), P(ln + 30, sh + 4), P(44, 8), P(-44, 8)], CAPE, { flat: true });
    for (let x = -42; x <= 42; x += 9) orb(p, ...P(x, 10 + ((x / 9) % 2 ? 2 : 0)), 6, 4, CAPE, false);
    rag(p, GX - 46, GX + 46, GY - 3, 2, (pose.seed || 1) * 7);
  });
  // hammer behind when raised two-handed overhead
  const hammer = (p) => {
    const [x, y] = P(...R.h), a = pose.wa, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, len = 56;
    limb(p, x - ux * 16, y - uy * 16, x + ux * len, y + uy * len, 2.2, 2.2, HAFT);
    orb(p, x - ux * 17, y - uy * 17, 2.6, 2.6, GOLD);
    const hx2 = x + ux * len, hy2 = y + uy * len, w = 16, d = 10;
    plate(p, [[hx2 - nx * w - ux * d, hy2 - ny * w - uy * d], [hx2 + nx * w - ux * d, hy2 + ny * w - uy * d], [hx2 + nx * w + ux * d, hy2 + ny * w + uy * d], [hx2 - nx * w + ux * d, hy2 - ny * w + uy * d]], PLATE);
    for (const s of [-1, 1]) plate(p, [[hx2 + s * nx * w - ux * (d + 1), hy2 + s * ny * w - uy * (d + 1)], [hx2 + s * nx * (w + 3) - ux * (d - 2), hy2 + s * ny * (w + 3) - uy * (d - 2)], [hx2 + s * nx * (w + 3) + ux * (d - 2), hy2 + s * ny * (w + 3) + uy * (d - 2)], [hx2 + s * nx * w + ux * (d + 1), hy2 + s * ny * w + uy * (d + 1)]], GOLD);
    for (let k = -4; k <= 4; k++) p.set(Math.round(hx2 + nx * k + ux * ((k >> 1) % 2 ? 1 : -1)), Math.round(hy2 + ny * k + uy * ((k >> 1) % 2 ? 1 : -1)), BOLT[2]);
    limb(p, hx2 + ux * d, hy2 + uy * d, hx2 + ux * (d + 7), hy2 + uy * (d + 7), 2.6, 0.6, GOLD);
    A.tip = [hx2 + ux * (d + 7), hy2 + uy * (d + 7)]; A.guard = [x, y];
  };
  if (pose.overhead) f.part(hammer, OUT, 'blade');
  // legs: greaves + sabatons, wide stance
  for (const s of [-1, 1]) f.part((p) => {
    const hp = [ln * 0.4 + s * 11, hip], kn = [s * (16 + cr * 0.4), Math.max(6, 27 - cr * 0.7)], ft = [s * 20, 6];
    if (pose.kneel && s > 0) { kn[1] = 5; ft[0] = s * 30; }
    limb(p, ...P(...hp), ...P(...kn), 7.5, 6.2, PLATE); limb(p, ...P(...kn), ...P(...ft), 6.2, 5.4, PLATE);
    orb(p, ...P(...kn), 5, 4.5, PLATE); p.set(...P(kn[0] - 1, kn[1] + 1), PLATE[5]);
    plate(p, [P(ft[0] - 9, 8), P(ft[0] + 9, 8), P(ft[0] + 11, 0), P(ft[0] - 11, 0)], PLATE);
    zag(p, kn[0] + s * 2, kn[1] - 4, 8, GOLD[3]);
  });
  // faulds + belt with a storm-eye buckle
  f.part((p) => {
    plate(p, [P(ln - 24, hip + 8), P(ln + 24, hip + 8), P(28, hip - 14), P(-28, hip - 14)], PLATE, { bias: -0.08 });
    for (let k = 0; k < 3; k++) for (let x = -27; x <= 27; x++) p.over(...P(x + ln * 0.5, hip + 2 - k * 6), PLATE[1]);
    plate(p, [P(ln - 23, hip + 11), P(ln + 23, hip + 11), P(ln + 23, hip + 5), P(ln - 23, hip + 5)], GOLD.slice(0, 4));
    orb(p, ...P(ln, hip + 8), 4.5, 4.5, BOLT);
  });
  // breastplate: massive, with a gold lightning bolt
  f.part((p) => {
    plate(p, [P(ln - 26, sh + 3), P(ln + 26, sh + 3), P(ln + 22, sh - 22), P(ln + 16, hip + 10), P(ln - 16, hip + 10), P(ln - 22, sh - 22)], PLATE);
    for (let h = sh; h > hip + 12; h--) { p.over(...P(ln - 1, h), PLATE[4]); p.over(...P(ln + 1, h), PLATE[1]); }
    const bolt = [[4, 0], [-3, 10], [3, 10], [-4, 22]];
    for (let i = 1; i < bolt.length; i++) limb(p, ...P(ln + bolt[i - 1][0], sh - 4 - bolt[i - 1][1]), ...P(ln + bolt[i][0], sh - 4 - bolt[i][1]), 1.6, 1.6, GOLD);
  });
  // thundercloud pauldrons with gold rims
  for (const s of [-1, 1]) f.part((p) => {
    const [x, h] = s < 0 ? sR : sL;
    for (const [dx, dh, r] of [[0, 2, 11], [s * 8, -2, 8], [-s * 7, 6, 7], [s * 3, 9, 7]]) orb(p, ...P(x + dx, h + dh), r, r * 0.75, CLOUD);
    for (let i = -10; i <= 10; i++) p.over(...P(x + i, h - 5 + Math.abs(i) * 0.15), GOLD[2]);
    zag(p, x + s * 6, h + 8, 7, BOLT[2]);
  });
  // horned helm, glowing visor, lightning crest
  f.part((p) => {
    for (const s of [-1, 1]) for (let k = 0; k <= 12; k++) { const a = k / 12; limb(p, ...P(hx + s * (10 + a * 9), hh + 6 + a * 10 - a * a * 4), ...P(hx + s * (11 + a * 10), hh + 7 + a * 11 - a * a * 4), 3 - a * 2.2, 2.6 - a * 2, GOLD.slice(0, 4)); }
  });
  f.part((p) => {
    orb(p, ...P(hx, hh + 4), 12, 12, PLATE);
    plate(p, [P(hx - 12, hh + 2), P(hx + 12, hh + 2), P(hx + 9, hh - 10), P(hx, hh - 13), P(hx - 9, hh - 10)], PLATE);
    for (let i = -9; i <= 9; i++) { p.over(...P(hx + i, hh + 3), OUT); p.over(...P(hx + i, hh + 2), OUT); p.over(...P(hx + i, hh + 5), PLATE[5]); }
    for (let k = 0; k < 9; k++) p.over(...P(hx, hh + 1 - k), OUT);
    for (const dx of [-6, -3, 3, 6]) for (let k = 0; k < 3; k++) p.over(...P(hx + dx, hh - 5 - k), PLATE[0]);
  });
  f.part((p) => { const z = [[0, 0], [-3, 5], [2, 7], [-2, 13], [4, 9], [0, 7], [3, 2]]; plate(p, z.map(([x, h]) => P(hx + x, hh + 14 + h * 0.7)), GOLD); });
  A.eyes = [P(hx - 5, hh + 3), P(hx + 4, hh + 3)];
  // off arm with the round spiked buckler (mask 'shield')
  f.part((p) => { arm(p, P, sL, L.e, L.h, 6, 5.2, PLATE); });
  f.part((p) => {
    const [x, y] = P(...(pose.guardUp ? L.h : [L.e[0] + (L.h[0] - L.e[0]) * 0.55, L.e[1] + (L.h[1] - L.e[1]) * 0.55])), r = pose.guardUp ? 17 : 10;
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.39; limb(p, x + Math.cos(a) * r, y + Math.sin(a) * r, x + Math.cos(a) * (r + 5), y + Math.sin(a) * (r + 5), 2, 0.5, GOLD); }
    orb(p, x, y, r, r, PLATE); orb(p, x, y, r * 0.7, r * 0.7, CLOUD, false); orb(p, x, y, r * 0.3, r * 0.3, BOLT);
  }, OUT, 'shield');
  f.part((p) => (L.palm ? palm(p, P, L.h, 5, PLATE, L.dir ?? -Math.PI / 2, 0.8) : fist(p, P, L.h, 5, PLATE)));
  // hammer arm
  f.part((p) => arm(p, P, sR, R.e, R.h, 6, 5.2, PLATE));
  if (!pose.overhead) f.part(hammer, OUT, 'blade');
  f.part((p) => fist(p, P, R.h, 5, PLATE));
  if (pose.overhead) f.part((p) => fist(p, P, [R.h[0] + 7, R.h[1] - 5], 4.8, PLATE));
  A.handR = P(...R.h); A.handL = P(...L.h); A.head = P(hx, hh + 8); A.chest = P(ln, sh - 14);
  return done(f, '#fff0a0', A);
}

function heap(f) {
  f.part((p) => { plate(p, [P(-48, 10), P(44, 12), P(52, 0), P(-52, 0)], CAPE, { flat: true }); for (let x = -46; x <= 46; x += 9) orb(p, ...P(x, 3), 6, 3.5, CAPE, false); });
  for (let i = 0; i < 5; i++) f.part((p) => orb(p, ...P(-28 + i * 13, 7 + (i % 2) * 3), 8, 5.5, i % 2 ? CLOUD : PLATE));
  f.part((p) => { limb(p, ...P(-56, 4), ...P(-6, 5), 2.2, 2.2, HAFT); plate(p, [P(-66, 12), P(-54, 12), P(-54, 0), P(-66, 0)], PLATE); });
  f.part((p) => { orb(p, ...P(18, 14), 11, 10, PLATE); for (let i = -8; i <= 8; i++) p.set(...P(18 + i, 14), OUT); });
  return done(f, '#fff0a0', { eyes: [], head: P(18, 16), chest: P(0, 10), handR: P(-30, 6), handL: P(24, 8), tip: P(-60, 8), guard: P(-20, 6) });
}

const POSES = poseTable({ R: { e: [-34, 64], h: [-32, 50] }, L: { e: [36, 64], h: [32, 52] }, wa: 1.95 }, {
  idle1: { crouch: 1, seed: 2 }, idle2: { crouch: 1, wa: 1.9, seed: 3 }, idle3: { wa: 2.0 },
  strikeA: { lean: -1, R: { e: [-42, 82], h: [-46, 98] }, wa: -1.3 }, strikeB: { lean: -2, head: [-1, 0], R: { e: [-44, 88], h: [-50, 106] }, wa: -1.15 },
  heavyA: { crouch: 2, overhead: true, R: { e: [-26, 104], h: [-10, 118] }, L: { e: [26, 102], h: [2, 114] }, wa: -2.3 },
  heavyB: { crouch: 5, overhead: true, head: [0, -1], R: { e: [-24, 108], h: [-8, 124] }, L: { e: [24, 106], h: [4, 120] }, wa: -2.45 },
  missileA: { lean: -1, L: { e: [42, 78], h: [54, 86], palm: true, dir: -0.3 } },
  volleyA: { lean: -1, head: [0, 1], L: { e: [40, 100], h: [44, 120], palm: true } },
  channelA: { head: [0, -2], R: { e: [-22, 68], h: [-6, 70] }, wa: -Math.PI / 2 + 0.05, L: { e: [26, 72], h: [10, 76], palm: true, dir: -2.0 } },
  curseA: { lean: 2, L: { e: [42, 72], h: [54, 62], palm: true, dir: 1.0 } },
  guardA: { crouch: 4, head: [0, -3], guardUp: true, L: { e: [30, 72], h: [12, 80] }, R: { e: [-38, 70], h: [-40, 82] }, wa: -1.4 },
  atkA: { lean: 2, R: { e: [-22, 92], h: [-4, 102] }, wa: -1.9 }, atkB: { lean: 5, crouch: 5, R: { e: [-10, 70], h: [8, 60] }, wa: 1.0 },
  castA: { lean: 2, L: { e: [36, 80], h: [40, 90], palm: true, dir: -1.1 } },
  hurtA: { lean: -4, head: [-2, 1], R: { e: [-42, 70], h: [-52, 64] }, wa: 2.7, L: { e: [42, 70], h: [52, 70], palm: true, dir: -0.2 } },
  staggerA: { crouch: 10, lean: 5, head: [6, -7], R: { e: [-32, 50], h: [-28, 34] }, wa: 1.6, L: { e: [38, 50], h: [30, 34] } },
  staggerB: { crouch: 10, lean: -4, head: [-6, -7], R: { e: [-38, 50], h: [-38, 34] }, wa: 1.75, L: { e: [34, 50], h: [28, 32] } },
  dieA: { crouch: 14, lean: -2, head: [-3, -8], R: { e: [-38, 48], h: [-42, 32] }, wa: 2.5, L: { e: [36, 48], h: [40, 32] } },
  dieB: { crouch: 24, kneel: true, head: [2, -10], R: { e: [-34, 38], h: [-32, 30] }, wa: 1.6, L: { e: [30, 40], h: [24, 26] } },
  heap: { heap: true },
  phaseA: { head: [0, 3], R: { e: [-44, 88], h: [-52, 102] }, wa: -1.4, L: { e: [44, 88], h: [52, 102], palm: true } },
});

export const STORM = { name: '폭풍 기사', magic: 'storm', poses: POSES, frame };
