// book_mimic (책 미믹, floor 2): a hovering grimoire whose covers are jaws. Paper teeth line both page
// blocks, a red bookmark tongue lolls out, an embossed eye on the cover glows, and loose pages fold
// into claws on either side. Snaps shut and chains itself for guard.
import { Fig, limb, plate, orb, flat } from './fig.js';
import { FW, FH, GX, GY } from './foe-rig.js';
import { at, poseTable, done, drips } from './foe-kit.js';
import { OUT } from './palette.js';

const P = at(GX, GY);
const LEATHER = ['#1c0a0e', '#3a1418', '#5e2222', '#843a2e', '#a85a3a'];
const BRASS = ['#3a2208', '#7a5214', '#c09030', '#f0d070', '#fff4c0'];
const PAGE = ['#6a5a48', '#a89478', '#d8c8a8', '#f4ead2', '#fffaf0'];
const MAW = ['#0a0408', '#1c0a14', '#341020', '#5a1830'];
const RIBBON = ['#3a0610', '#7a1020', '#c02030', '#ff5a5a'];
const INK = ['#05030a', '#140a22', '#2c1640'];
const CHAIN = ['#1c1c2a', '#4a4a60', '#8a8aa0', '#c8c8dc'];

function frame(pose) {
  const f = new Fig(FW, FH), A = {}, o = pose.open ?? 0.4, lift = pose.lift ?? 12, tl = pose.tilt || 0, sq = pose.squash || 0;
  const W0 = 42 + sq, base = lift, top0 = base + 36 - sq * 0.6, hu = top0 + 7 + o * 46, cvH = 13 + o * 12, W1 = W0 + 2 + o * 6;
  const X = (x, h) => x + tl * (h - base) / 60; // lean the upper body sideways
  const sag = (x, w) => 4 * (1 - (x / w) ** 2); // concave fore-edge: the jaws gape wider in the middle
  const edge = (w, h0, s, off) => Array.from({ length: 11 }, (_, i) => { const x = -w + (2 * w * i) / 10; return P(X(x, h0) + off, h0 + s * sag(x, w)); });
  if (pose.heap) return heap(f);
  // ink drips under the hovering book
  if (lift > 4) f.draw((p) => drips(p, GX - 30, GX + 30, GY - base + 2, INK, 11, Math.min(10, lift - 2)));
  // page claws (behind the body) — R = screen left (strike claw), L = screen right
  const claw = (c, s) => (p) => {
    const [bx, bh] = [s * (W0 - 2), base + 22], n = 3;
    for (let i = 0; i < n; i++) {
      const sp = (i - 1) * 7, tip = [c[0] + sp * 0.4, c[1] + sp], mid = [(bx + tip[0]) / 2 + s * 6, (bh + tip[1]) / 2 + 8];
      for (const [a, b] of [[[bx, bh + i * 3], mid], [mid, tip]]) limb(p, ...P(...a), ...P(...b), 3.4 - i * 0.4, 2.2, PAGE);
      for (let k = 1; k < 4; k++) { const q = k / 4; p.set(...P(mid[0] + (tip[0] - mid[0]) * q, mid[1] + (tip[1] - mid[1]) * q - 1), PAGE[1]); }
      p.set(...P(...tip), PAGE[4]);
    }
  };
  f.part(claw(pose.R, -1), OUT, 'blade'); f.part(claw(pose.L, 1), OUT, pose.lMask);
  const tipR = P(pose.R[0], pose.R[1]); A.tip = tipR; A.guard = P(-(W0 - 2), base + 22);
  // mouth interior + gullet glow
  if (o > 0.04) f.part((p) => {
    plate(p, [P(X(-W0 + 5, top0), top0 - 2), P(X(W0 - 5, top0), top0 - 2), P(X(W1 - 5, hu), hu + 4), P(X(-W1 + 5, hu), hu + 4)], MAW, { flat: true });
    orb(p, ...P(X(0, (top0 + hu) / 2), (top0 + hu) / 2), 12 + o * 8, 3 + o * 12, ['#2a0c2a', '#4a1440', '#7a2a6a'], false);
  });
  // lower jaw: leather cover + page block + teeth pointing up
  f.part((p) => {
    plate(p, [P(-W0, base + 7), P(W0, base + 7), P(W0 - 1, base), P(-W0 + 1, base)], LEATHER);
    plate(p, [...edge(W0 - 3, top0, -1, 0), P(W0 - 3, base + 7), P(-W0 + 3, base + 7)], PAGE, { flat: true });
    for (let h = base + 9; h < top0 - 1; h += 3) for (let x = -W0 + 4; x <= W0 - 4; x++) p.over(...P(x, h - (h > top0 - 8 ? sag(x, W0) : 0)), (x + h) % 7 ? PAGE[1] : PAGE[0]);
    for (let x = -W0 + 4; x <= W0 - 4; x++) { p.over(...P(x, top0 - sag(x, W0) - 1), BRASS[3]); p.over(...P(x, top0 - sag(x, W0) - 2), BRASS[2]); }
    for (let x = -W0 + 6; x <= W0 - 8; x += 7) { const h = top0 - sag(x + 3, W0); plate(p, [P(x, h), P(x + 6, h), P(x + 3, h + 6 + (x % 2 ? 1 : 0))], PAGE.slice(2), { flat: true }); }
    for (const s of [-1, 1]) plate(p, [P(s * W0, base), P(s * W0, base + 9), P(s * (W0 - 7), base + 9), P(s * (W0 - 7), base)], BRASS);
  });
  // tongue: the bookmark ribbon
  if (o > 0.15 && pose.tongue !== 0) f.part((p) => {
    const tg = pose.tongue || 0.5, x0 = X(0, top0), y0 = top0 + 2, x1 = x0 + 8 * tg + (pose.tongueX || 0), y1 = base - 6 * tg;
    for (let k = 0; k <= 12; k++) { const a = k / 12, x = x0 + (x1 - x0) * a + Math.sin(a * 5) * 3 * tg, h = y0 + (y1 - y0) * a; limb(p, ...P(x, h), ...P(x, h - 2), 3.2, 3.2 - a, RIBBON); }
    plate(p, [P(x1 - 4, y1 + 1), P(x1 + 4, y1 + 1), P(x1, y1 - 5)], RIBBON);
    A.tongue = P(x1, y1);
  });
  // upper jaw: pages with teeth pointing down + the leather cover band and brass corners
  f.part((p) => {
    const hT = hu + 13, hC = hT + cvH;
    plate(p, [...edge(W1 - 3, hu, o > 0.04 ? 1 : 0, 0), P(X(W1 - 3, hT), hT), P(X(-W1 + 3, hT), hT)], PAGE, { flat: true });
    for (let h = hu + 2; h < hT; h += 3) for (let x = -W1 + 4; x <= W1 - 4; x++) p.over(...P(X(x, h), h + (h < hu + 6 && o > 0.04 ? sag(x, W1) : 0)), (x * 3 + h) % 9 ? PAGE[1] : PAGE[0]);
    if (o > 0.04) for (let x = -W1 + 4; x <= W1 - 4; x++) { p.over(...P(X(x, hu), hu + sag(x, W1) + 1), BRASS[3]); p.over(...P(X(x, hu), hu + sag(x, W1) + 2), BRASS[2]); }
    if (o > 0.04) for (let x = -W1 + 7; x <= W1 - 9; x += 7) { const h = hu + sag(x + 3, W1); plate(p, [P(X(x, h), h + 1), P(X(x + 6, h), h + 1), P(X(x + 3, h), h - 6 - (x % 2 ? 1 : 0))], PAGE.slice(2), { flat: true }); }
    plate(p, [P(X(-W1 - 1, hT), hT - 1), P(X(W1 + 1, hT), hT - 1), P(X(W1 - 3, hC), hC), P(X(-W1 + 3, hC), hC)], LEATHER);
    for (let x = -W1 + 4; x <= W1 - 4; x++) { p.over(...P(X(x, hT + 2), hT + 2), BRASS[2]); p.over(...P(X(x, hC - 2), hC - 2), BRASS[1]); }
    for (const s of [-1, 1]) plate(p, [P(X(s * (W1 + 1), hT), hT - 1), P(X(s * (W1 - 3), hC), hC), P(X(s * (W1 - 10), hC), hC), P(X(s * (W1 - 7), hT), hT - 1)], BRASS);
  });
  // embossed eye on the cover (the real eye; it glows at runtime)
  const hE = hu + 13 + cvH / 2, xE = X(0, hE);
  f.part((p) => {
    orb(p, ...P(xE, hE), 9, 5 + o * 1.5, BRASS);
    orb(p, ...P(xE, hE), 6.5, 3.5 + o, pose.closed ? ['#3a2208', '#7a5214', '#c09030'] : ['#c8c0a0', '#f4ecd0', '#ffffff'], false);
    if (!pose.closed) { orb(p, ...P(xE + (pose.look || 0), hE), 2.6, 3, ['#3a0a10', '#a01020', '#ff4a3a'], false); p.set(...P(xE + (pose.look || 0), hE), OUT); }
    else for (let i = -6; i <= 6; i++) p.set(...P(xE + i, hE - Math.abs(i) * 0.2), OUT);
  });
  A.eyes = pose.closed ? [] : [P(xE + (pose.look || 0), hE)];
  // guard: chains wrapped round the shut book + a glowing lock
  if (pose.chains) f.part((p) => {
    for (const k of [-1, 1]) for (let x = -W0 - 2; x <= W0 + 2; x += 3) { const h = base + 24 + k * 9 + x * 0.12 * k; orb(p, ...P(x, h), 2, 1.6, CHAIN, false); p.set(...P(x, h), CHAIN[0]); }
    plate(p, [P(-6, hu + 3), P(6, hu + 3), P(6, hu - 9), P(-6, hu - 9)], BRASS); orb(p, ...P(0, hu - 2), 2.4, 3, ['#1a0a14', '#3a1428', '#5a2040']);
  }, OUT, 'shield');
  const mouth = [X(0, (top0 + hu) / 2), (top0 + hu) / 2];
  A.handR = tipR; A.handL = pose.hand === 'L' ? P(pose.L[0], pose.L[1] + 10) : pose.hand === 'tongue' && A.tongue ? A.tongue : P(mouth[0], mouth[1] + 8);
  A.head = P(xE, hE + 8); A.chest = P(mouth[0], mouth[1]);
  return done(f, '#e8b080', A);
}

function heap(f) {
  f.part((p) => { plate(p, [P(-44, 14), P(40, 16), P(46, 0), P(-48, 0)], LEATHER); for (let x = -40; x <= 40; x++) p.over(...P(x, 12 - Math.abs(x) * 0.02), BRASS[1]); });
  f.part((p) => { orb(p, ...P(0, 8), 7, 4, BRASS); for (let i = -4; i <= 4; i++) p.set(...P(i, 8), OUT); });
  for (const [x, h, r] of [[-40, 3, 0.3], [30, 2, -0.4], [52, 4, 0.2], [-56, 2, -0.2], [12, 18, 0.5]]) f.part((p) => { const [cx, cy] = P(x, h); flat(p, [[cx - 6, cy - 2 + r * 6], [cx + 6, cy - 2 - r * 6], [cx + 7, cy + 2 - r * 6], [cx - 5, cy + 2 + r * 6]], PAGE[3]); p.set(cx - 2, cy, PAGE[1]); p.set(cx + 1, cy, PAGE[1]); });
  f.part((p) => { for (let k = 0; k < 10; k++) limb(p, ...P(6 + k * 2, 3), ...P(8 + k * 2, 2 + (k % 2)), 1.6, 1.6, RIBBON); });
  return done(f, '#e8b080', { eyes: [], head: P(0, 16), chest: P(0, 8), handR: P(-30, 4), handL: P(30, 4), tip: P(-30, 6), guard: P(-20, 8) });
}

const POSES = poseTable({ open: 0.32, lift: 12, R: [-60, 48], L: [60, 48], tongue: 0.5 }, {
  idle1: { lift: 13, open: 0.38, R: [-60, 50], L: [60, 50] }, idle2: { lift: 14, open: 0.34, R: [-58, 52], L: [58, 52], look: 1 }, idle3: { lift: 13, open: 0.4, look: -1 },
  strikeA: { open: 0.55, tilt: 3, R: [-56, 112], L: [60, 44] }, strikeB: { open: 0.62, tilt: 5, R: [-48, 124], L: [62, 42] },
  heavyA: { lMask: 'blade', open: 1, lift: 16, R: [-40, 120], L: [40, 120], tongue: 0.2 }, heavyB: { lMask: 'blade', open: 1.1, lift: 18, R: [-30, 132], L: [30, 132], tongue: 0.1 },
  missileA: { open: 0.85, tongue: 0, hand: 'mouth' },
  volleyA: { open: 0.7, lift: 18, R: [-52, 92], L: [52, 92], tongue: 0 },
  channelA: { open: 1.05, lift: 8, R: [-70, 30], L: [70, 30], tongue: 0, squash: 4 },
  curseA: { open: 0.75, tongue: 1, tongueX: 10, hand: 'tongue', look: 2 },
  guardA: { open: 0, lift: 6, closed: true, chains: true, R: [-50, 28], L: [50, 28], squash: 2 },
  atkA: { open: 1.05, lift: 20, tilt: -2, R: [-40, 60], L: [40, 60], tongue: 0.2 }, atkB: { open: 0.05, lift: 4, squash: 4, R: [-34, 26], L: [34, 26], tongue: 0 },
  castA: { open: 0.9, tongue: 0 },
  hurtA: { open: 0.65, lift: 16, tilt: -6, R: [-66, 66], L: [66, 66], look: -2 },
  staggerA: { open: 0.5, lift: 4, tilt: 7, tongue: 1, tongueX: -6, R: [-58, 16], L: [56, 20], look: 2 },
  staggerB: { open: 0.45, lift: 3, tilt: -7, tongue: 1, tongueX: 6, R: [-54, 18], L: [58, 16], look: -2 },
  dieA: { open: 0.7, lift: 4, tilt: -9, tongue: 1, R: [-62, 10], L: [62, 12] }, dieB: { open: 0.2, lift: 0, squash: 6, tongue: 0, closed: true, R: [-60, 6], L: [60, 6] },
  heap: { heap: true },
  phaseA: { open: 1.1, lift: 20, R: [-62, 110], L: [62, 110], tongue: 0.2 },
});

export const BOOK = { name: '책 미믹', magic: 'ink', poses: POSES, frame };
