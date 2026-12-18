// seraph_lantern (세라프 등불, floor 3): a floating brass lantern-angel. A hexagonal lantern holds a living
// flame with one eye; three pairs of feathered wings fan around it, a halo hovers above, censer chains
// sway below. No arms: the wings are its blades and its shield (they fold shut in front for guard).
import { Fig, limb, plate, orb } from './fig.js';
import { FW, FH, GX, GY } from './foe-rig.js';
import { at, poseTable, done, ringPx } from './foe-kit.js';
import { OUT } from './palette.js';

const P = at(GX, GY);
const BRASS = ['#3a2208', '#7a5214', '#b88a2a', '#e8c25a', '#fff0a8'];
const GLASS = ['#5a3a10', '#a07020', '#e0b040', '#fff0a0'];
const FEATHER = ['#6a5a5a', '#b0a49a', '#e4dccc', '#fffaf0'];
const FEATHER2 = ['#7a5a20', '#c8a050', '#f0d890', '#fff8e0'];
const FLAME = ['#c06010', '#ffa020', '#ffe070', '#ffffff'];
const CHAIN = ['#3a2208', '#7a5214', '#c09030'];

/** Feather fan from root (x,h): n feathers between angles a0..a1 (screen radians), length len. */
function wing(p, root, a0, a1, len, n, ramp) {
  const [x, y] = P(...root);
  for (let i = n - 1; i >= 0; i--) {
    const a = a0 + (a1 - a0) * (i / Math.max(1, n - 1)), l = len * (0.7 + 0.3 * Math.sin(Math.PI * (i + 0.5) / n));
    limb(p, x, y, x + Math.cos(a) * l, y + Math.sin(a) * l, 3.4, 1.2, ramp);
    p.set(Math.round(x + Math.cos(a) * l * 0.6), Math.round(y + Math.sin(a) * l * 0.6), ramp[0]);
  }
  orb(p, x, y, 4.5, 4, ramp);
}

function frame(pose) {
  const f = new Fig(FW, FH), A = {}, fl = pose.float ?? 22, tl = pose.tilt || 0, ln = pose.lean || 0;
  const c = [ln, fl + 34], top = fl + 56, bot = fl + 12, W = 14;
  const X = (x, h) => x + ln + tl * (h - c[1]) / 30;
  if (pose.heap) return heap(f);
  const wg = pose.wings, wmask = pose.wingMask;
  // censer chains below
  f.part((p) => { for (const s of [-1, 0, 1]) { const sw = (pose.sway || 0) * (s + 1.5); for (let h = bot; h > bot - 14 - Math.abs(s) * 4 + (s ? 0 : -6); h -= 2) p.set(...P(X(s * 6, bot) + sw * (bot - h) / 14, h), CHAIN[(h >> 1) % 2 ? 1 : 2]); } });
  f.part((p) => { const sw = (pose.sway || 0) * 1.5; orb(p, ...P(X(0, bot) + sw * 1.4, bot - 22), 3.5, 4, BRASS); });
  // back wings (upper + lower pairs), then the middle pair in front of them
  for (const s of [-1, 1]) {
    const k = s < 0 ? 'R' : 'L';
    f.part((p) => wing(p, [X(s * 8, top - 4), top - 4], ...wg.up[k], 42, 6, FEATHER), OUT, wmask === 'up' ? 'blade' : undefined);
    f.part((p) => wing(p, [X(s * 8, bot + 6), bot + 6], ...wg.lo[k], 32, 5, FEATHER2));
  }
  const midMask = (s) => (pose.bladeWing === s ? 'blade' : undefined);
  // the lantern body
  f.part((p) => {
    plate(p, [P(X(-W, top), top), P(X(W, top), top), P(X(W, bot), bot), P(X(-W, bot), bot)], BRASS);
    plate(p, [P(X(-8, top - 4), top - 4), P(X(8, top - 4), top - 4), P(X(8, bot + 4), bot + 4), P(X(-8, bot + 4), bot + 4)], pose.dim ? ['#2a1a08', '#5a3a10', '#8a6020', '#b08030'] : GLASS, { flat: true });
    for (const s of [-1, 1]) plate(p, [P(X(s * 9, top - 4), top - 4), P(X(s * 13, top - 6), top - 6), P(X(s * 13, bot + 6), bot + 6), P(X(s * 9, bot + 4), bot + 4)], GLASS.slice(0, 3), { flat: true });
    for (const s of [-1, 1]) for (let h = bot; h <= top; h++) { p.set(...P(X(s * 8.5, h), h), BRASS[3]); p.set(...P(X(s * 14, h), h), BRASS[1]); }
    for (const hh of [top, top - 1, bot, bot + 1, (top + bot) / 2]) for (let x = -W; x <= W; x++) p.set(...P(X(x, hh), hh), hh === top || hh === bot ? BRASS[3] : BRASS[2]);
    // roof + dome + ring; base cone + finial
    plate(p, [P(X(-W - 4, top), top), P(X(W + 4, top), top), P(X(7, top + 9), top + 9), P(X(-7, top + 9), top + 9)], BRASS);
    orb(p, ...P(X(0, top + 13), top + 13), 7, 6, BRASS);
    ringPx(p, ...P(X(0, top + 22), top + 22), 3.5, 3.5, BRASS[3]); ringPx(p, ...P(X(0, top + 22), top + 22), 4.5, 4.5, BRASS[1]);
    plate(p, [P(X(-W - 3, bot), bot), P(X(W + 3, bot), bot), P(X(4, bot - 8), bot - 8), P(X(-4, bot - 8), bot - 8)], BRASS);
    if (pose.crack) for (let k = 0; k < 10; k++) p.set(...P(X(-5 + k * 0.8 + (k % 2), top - 6 - k * 2.6), top - 6 - k * 2.6), OUT);
  });
  // living flame with an eye
  const fh = c[1] + 2, fs = pose.dim ? 0.6 : 1;
  f.part((p) => {
    for (let k = 0; k < 8; k++) { const a = k / 8; orb(p, ...P(X(Math.sin(a * 5) * 1.5, fh + a * 12 * fs), fh + a * 12 * fs), (8 - a * 7) * fs, (7 - a * 6) * fs, FLAME, false); }
    if (!pose.dim) { orb(p, ...P(X(0, fh), fh), 3.6, 2.6, ['#3a1404', '#7a2a08', '#c04a10'], false); p.set(...P(X(pose.look || 0, fh), fh), '#ffffff'); }
  }, null);
  A.eyes = pose.dim ? [] : [P(X(pose.look || 0, fh), fh)];
  // middle wings (the blade wings)
  for (const s of [-1, 1]) f.part((p) => wing(p, [X(s * 14, c[1] + 6), c[1] + 6], ...wg.mid[s < 0 ? 'R' : 'L'], pose.midLen || 50, 7, FEATHER), OUT, midMask(s) || (wmask === 'mid' ? 'blade' : undefined));
  // halo
  if (!pose.noHalo) f.part((p) => { const hh = top + 32 + (pose.haloUp || 0), hx = X(0, hh) + (pose.haloX || 0); ringPx(p, ...P(hx, hh), 12, 3.4, BRASS[4], 0.02); ringPx(p, ...P(hx, hh - 1), 12, 3.4, BRASS[2], 0.02); }, OUT);
  // guard: the middle wings fold shut across the lantern
  if (pose.fold) f.part((p) => { for (const s of [-1, 1]) wing(p, [X(s * 20, top + 4), top + 4], ...(s < 0 ? [0.7, 1.6] : [2.44, 1.54]), 46, 7, FEATHER2); }, OUT, 'shield');
  // anchors: strike tip = the raised mid-wing tip on screen left
  const mR = wg.mid.R, rr = P(X(-14, c[1] + 6), c[1] + 6), ang = pose.bladeWing === -1 ? mR[0] : mR[1], L2 = pose.midLen || 50;
  A.guard = rr; A.tip = [rr[0] + Math.cos(ang) * L2, rr[1] + Math.sin(ang) * L2];
  A.handL = pose.at === 'censer' ? P(X(0, bot) + (pose.sway || 0) * 1.4, bot - 14) : P(X(0, fh), fh + 6);
  A.handR = A.guard; A.head = P(X(0, top + 32), top + 26); A.chest = P(X(0, c[1]), c[1]);
  return done(f, '#fff8d0', A);
}

function heap(f) {
  f.part((p) => { for (let i = 0; i < 12; i++) { const x = -54 + i * 10, a = (i % 3 - 1) * 0.4; limb(p, ...P(x, 3), ...P(x + Math.cos(a) * 14, 3 + Math.sin(a) * 4 + 2), 2.6, 1, i % 2 ? FEATHER : FEATHER2); } });
  f.part((p) => { plate(p, [P(-14, 30), P(10, 32), P(16, 2), P(-18, 2)], BRASS); plate(p, [P(-8, 26), P(6, 27), P(9, 6), P(-11, 6)], ['#2a1a08', '#4a3010', '#6a4818'], { flat: true }); for (let k = 0; k < 8; k++) p.set(...P(-4 + k, 24 - k * 2.4), OUT); });
  f.part((p) => { ringPx(p, ...P(24, 3), 10, 2.4, BRASS[3], 0.03); });
  return done(f, '#fff8d0', { eyes: [], head: P(0, 30), chest: P(0, 16), handR: P(-20, 6), handL: P(0, 16), tip: P(-30, 6), guard: P(-14, 10) });
}

const W0 = { up: { R: [-2.0, -2.9], L: [-1.14, -0.24] }, mid: { R: [-2.6, -3.5], L: [-0.54, 0.36] }, lo: { R: [2.2, 3.0], L: [0.94, 0.14] } };
const wings = (o) => ({ ...W0, ...o });
const POSES = poseTable({ wings: W0, float: 22 }, {
  idle1: { float: 23, sway: 0.5, wings: wings({ mid: { R: [-2.55, -3.45], L: [-0.59, 0.31] } }) }, idle2: { float: 24, sway: 1 }, idle3: { float: 23, sway: 0.5, look: 1 },
  strikeA: { tilt: 2, bladeWing: -1, wings: wings({ mid: { R: [-1.6, -2.6], L: [-0.5, 0.4] } }) },
  strikeB: { tilt: 3, bladeWing: -1, midLen: 50, wings: wings({ mid: { R: [-1.35, -2.4], L: [-0.5, 0.4] } }) },
  heavyA: { float: 26, wingMask: 'up', wings: wings({ up: { R: [-1.75, -2.2], L: [-1.39, -0.94] } }), haloUp: 6 },
  heavyB: { float: 28, wingMask: 'up', wings: wings({ up: { R: [-1.68, -2.0], L: [-1.46, -1.14] } }), haloUp: 8 },
  missileA: { look: 0, wings: wings({ mid: { R: [-2.9, -3.7], L: [-0.24, 0.56] } }) },
  volleyA: { float: 26, haloUp: 6, wings: wings({ up: { R: [-1.9, -2.6], L: [-1.24, -0.54] } }) },
  channelA: { float: 18, wings: wings({ up: { R: [-2.6, -3.2], L: [-0.54, 0.06] }, mid: { R: [-3.0, -3.4], L: [-0.14, 0.26] }, lo: { R: [2.6, 3.2], L: [0.54, -0.06] } }), midLen: 52 },
  curseA: { at: 'censer', sway: 3, tilt: 2, wings: wings({ lo: { R: [1.9, 2.6], L: [1.24, 0.54] } }) },
  guardA: { float: 16, fold: true, look: 0, wings: wings({ mid: { R: [-1.8, -2.4], L: [-1.34, -0.74] } }) },
  atkA: { float: 24, tilt: -2, bladeWing: -1, wings: wings({ mid: { R: [-1.3, -2.0], L: [-0.6, 0.2] } }) },
  atkB: { float: 14, lean: 3, bladeWing: -1, midLen: 52, wings: wings({ mid: { R: [0.2, -0.6], L: [-0.4, 0.4] } }) },
  castA: { wings: wings({ mid: { R: [-2.9, -3.7], L: [-0.24, 0.56] } }), haloUp: 3 },
  hurtA: { tilt: -6, crack: true, look: -2, sway: -3, wings: wings({ mid: { R: [-2.9, -3.8], L: [-0.2, 0.7] } }) },
  staggerA: { float: 10, tilt: 7, dim: true, haloX: 6, sway: 3, wings: wings({ up: { R: [-2.6, -3.2], L: [-0.6, 0.1] }, mid: { R: [2.6, 3.4], L: [0.5, -0.2] } }) },
  staggerB: { float: 9, tilt: -7, dim: true, haloX: -6, sway: -3, wings: wings({ up: { R: [-2.7, -3.3], L: [-0.5, 0.2] }, mid: { R: [2.7, 3.5], L: [0.4, -0.3] } }) },
  dieA: { float: 6, tilt: -9, dim: true, crack: true, noHalo: true, wings: wings({ up: { R: [-2.8, -3.4], L: [-0.4, 0.2] }, mid: { R: [2.4, 3.1], L: [0.7, 0.0] } }) },
  dieB: { float: 0, tilt: 10, dim: true, crack: true, noHalo: true, wings: wings({ up: { R: [2.8, 3.3], L: [0.3, -0.2] }, mid: { R: [2.7, 3.2], L: [0.4, -0.1] }, lo: { R: [2.9, 3.2], L: [0.2, -0.1] } }) },
  heap: { heap: true },
  phaseA: { float: 28, haloUp: 8, wings: wings({ up: { R: [-1.8, -2.8], L: [-1.34, -0.34] }, mid: { R: [-2.8, -3.6], L: [-0.34, 0.46] } }), midLen: 52 },
});

export const SERAPH = { name: '세라프 등불', magic: 'holy', poses: POSES, frame };
