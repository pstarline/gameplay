// Procedural chibi wizard (≈16×20 body inside a 28×32 frame), one per element.
import { Pix } from './pix.js';
import { RAMPS, OUT, SKIN, WOOD, WHITE } from './palette.js';
import { HATS, STAFF_HEADS } from './wizard-parts.js';

export const WIZ_W = 28, WIZ_H = 32, WIZ_AX = 14, WIZ_AY = 30;
const CX = 14, FY = 28;
const ROBE_OFF = { light: 2, shadow: 2 };
const BOOT = ['#2a1622', '#4a2a2e', '#6e4436'];

export function legendFor(el) {
  const R = RAMPS[el] || RAMPS.arcane;
  return {
    0: R.r[0], 1: R.r[1], 2: R.r[2], 3: R.r[3], 4: R.r[4], 5: R.r[5],
    a: R.acc[0], b: R.acc[1], c: R.acc[2], h: R.hair[0], i: R.hair[1], j: R.hair[2],
    w: WHITE, k: OUT, g: R.glow,
  };
}

function robeRamp(el) {
  const R = RAMPS[el] || RAMPS.arcane, o = ROBE_OFF[el] ?? 1;
  return [R.r[o - 1 < 0 ? 0 : o - 1], R.r[o], R.r[o + 1], R.r[o + 2], R.r[o + 3]];
}

/**
 * Draw one wizard pose.
 * s: {by, headDy, feet:[[dx,dy],[dx,dy]], cape, staff:[bx,by,tx,ty]|null, arm:'hold'|'up',
 *     eyes:'open'|'hurt'|'shut'|'x', lean, glow, noHat}
 */
export function drawWizard(el, s) {
  const p = new Pix(WIZ_W, WIZ_H);
  const L = legendFor(el), R = RAMPS[el] || RAMPS.arcane, RR = robeRamp(el);
  const by = s.by || 0, lx = s.lean || 0;
  const cx = CX + lx;
  // cape (behind)
  const cf = s.cape || 0;
  p.poly([[cx - 2, FY - 9 + by], [cx + 2, FY - 9 + by], [cx + 2, FY - 1], [cx - 6 - cf, FY - 1 - (cf > 1 ? 1 : 0)], [cx - 5 - cf, FY - 4]], RR[1]);
  p.line(cx - 4 - cf, FY - 2, cx - 2, FY - 7 + by, RR[0]);
  if (el === 'wind') { // flowing scarf
    p.poly([[cx - 1, FY - 9 + by], [cx - 7 - cf, FY - 10 + by + (cf & 1)], [cx - 9 - cf, FY - 8 + by], [cx - 2, FY - 7 + by]], R.acc[1]);
    p.line(cx - 8 - cf, FY - 8 + by, cx - 3, FY - 7 + by, R.acc[0]);
  }
  // back sleeve
  p.ball(cx - 4, FY - 6 + by, 1.6, 2, RR.slice(0, 4), { hi: false });
  // feet
  const f = s.feet || [[0, 0], [0, 0]];
  p.ball(cx - 2 + f[0][0], FY - 0.5 + f[0][1], 1.6, 1.2, BOOT, { hi: false });
  p.ball(cx + 2 + f[1][0], FY - 0.5 + f[1][1], 1.6, 1.2, BOOT, { hi: false });
  // robe: trapezoid, per-column shading lit from the left
  const top = FY - 8 + by, bot = FY - 2;
  for (let y = top; y <= bot; y++) {
    const t = (y - top) / Math.max(1, bot - top);
    const hw = 3.5 + t * 1.8;
    for (let x = Math.round(cx - hw); x <= Math.round(cx + hw - 0.5); x++) {
      const u = (x - (cx - hw)) / (2 * hw);
      let c = u < 0.22 ? RR[4] : u < 0.62 ? RR[3] : u < 0.86 ? RR[2] : RR[1];
      if (y === bot) c = L.b;
      else if (y === bot - 1 && u > 0.1) c = u < 0.6 ? L.a : RR[0];
      p.set(x, y, c);
    }
  }
  // sash + clasp
  const sy = top + 3;
  for (let x = cx - 4; x <= cx + 4; x++) p.over(x, sy, RR[1]);
  p.over(cx + 1, sy, L.c); p.over(cx + 1, sy + 1, L.b);
  // head layer (outlined separately so it pops against the robe)
  const hy = FY - 13 + by + (s.headDy || 0);
  const head = new Pix(WIZ_W, WIZ_H);
  const hat = HATS[el] || HATS.arcane;
  if (hat.hood && !s.noHat) head.ball(cx, hy - 0.5, 5.6, 5.2, RR.slice(1), { hi: false });
  skinHead(head, cx, hy, 4.8, 4.3);
  const ht = Math.round(hy - 4.2);
  // hair
  const H = [R.hair[0], R.hair[1], R.hair[2]];
  for (let y = ht; y <= ht + 9; y++) for (let x = cx - 5; x <= cx + 5; x++) {
    if (!head.get(x, y)) continue;
    const back = x < cx - 2.5 && y < hy + 3;
    const fringe = y < ht + 3 || (y === ht + 3 && ((x + y) % 3 !== 0));
    if (back || fringe) head.set(x, y, x < cx - 1 ? H[1] : (y === ht ? H[2] : H[1]));
  }
  head.set(cx - 3, ht + 1, H[2]); head.set(cx - 2, ht + 1, H[2]);
  for (let y = ht + 3; y < hy + 3; y++) head.set(cx - 4, y, H[0]);
  // face
  const ey = Math.round(hy) + 1;
  if (!hat.deep || s.noHat) {
    const eye = (x) => {
      if (s.eyes === 'hurt') { head.set(x, ey, OUT); head.set(x + (x > cx ? -1 : 1), ey + 1, OUT); }
      else if (s.eyes === 'shut' || s.eyes === 'x') { head.set(x, ey + 1, OUT); head.set(x + (x > cx ? 1 : -1), ey + 1, OUT); }
      else { head.set(x, ey, OUT); head.set(x, ey + 1, '#3a2458'); }
    };
    eye(cx - 1); eye(cx + 2);
    head.set(cx - 2, ey + 2, '#f07a8a'); head.set(cx + 3, ey + 2, '#f07a8a');
    if (s.eyes === 'hurt') { head.set(cx, ey + 3, OUT); head.set(cx + 1, ey + 3, OUT); }
    else head.set(cx + 1, ey + 3, SKIN[1]);
  }
  p.stamp(head, 0, 0, { outline: OUT });
  // hat
  if (!s.noHat) {
    const hp = new Pix(WIZ_W, WIZ_H);
    hp.map(cx - 7, ht + hat.y - hat.rows.length + 1, hat.rows, L);
    p.stamp(hp, 0, 0, { outline: OUT });
    if (hat.deep) { // glowing eyes inside the hood
      p.set(cx, ey, L.c); p.set(cx + 3, ey, L.c); p.set(cx, ey + 1, L.b); p.set(cx + 3, ey + 1, L.b);
    }
  }
  // front sleeve
  const st = s.staff;
  const handX = st ? st[0] : cx + 5, handY = st ? st[1] : FY - 5 + by;
  p.ball(cx + 3.5 + (s.arm === 'up' ? 1 : 0), FY - 6 + by - (s.arm === 'up' ? 1 : 0), 1.6, 2, RR.slice(0, 4), { hi: false });
  // staff
  if (st) {
    const sp = new Pix(WIZ_W, WIZ_H);
    const [bx, bby, tx, ty] = st;
    const dx = tx - handX, dy = ty - handY;
    const len = Math.hypot(dx, dy) || 1;
    const ex = handX - dx / len * 5, ey2 = handY - dy / len * 5; // shaft continues below the hand
    sp.line(ex, ey2, tx, ty + 1, WOOD[3]);
    sp.set(ex, ey2, WOOD[2]);
    sp.map(Math.round(tx) - 3, Math.round(ty) - 6, STAFF_HEADS[el] || STAFF_HEADS.arcane, L);
    p.stamp(sp, 0, 0, { outline: OUT });
    void bx; void bby;
  }
  // hand
  p.set(handX, handY, SKIN[2]); p.set(handX + 1, handY, SKIN[2]); p.set(handX, handY + 1, SKIN[1]); p.set(handX + 1, handY + 1, SKIN[1]);
  p.outline(OUT);
  // overlays without outline
  if (el === 'light' && !s.noHat) {
    const yy = ht - 6 + (s.halo || 0);
    for (let x = cx - 3; x <= cx + 3; x++) { p.set(x, yy, x < cx ? '#fff6b0' : '#f0c030'); }
    p.set(cx - 4, yy + 1, '#ffd84a'); p.set(cx + 4, yy + 1, '#e0a020');
    for (let x = cx - 3; x <= cx + 3; x++) p.set(x, yy + 2, '#e0a020');
    p.set(cx - 3, yy + 1, null);
  }
  if (s.glow && st) glowAt(p, Math.round(st[2]), Math.round(st[3]) - 3, s.glow, R);
  return p;
}

function skinHead(p, cx, cy, rx, ry) {
  for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
    const nx = (x - cx) / (rx + 0.3), ny = (y - cy) / (ry + 0.3);
    if (nx * nx + ny * ny > 1) continue;
    p.set(x, y, nx + ny * 0.5 > 0.62 || ny > 0.72 ? SKIN[1] : SKIN[2]);
  }
}

function glowAt(p, x, y, g, R) {
  const r = 3 + g * 2;
  for (let a = 0; a < 16; a++) {
    if ((a + g) % 2) continue;
    const ang = a / 16 * Math.PI * 2;
    const xx = Math.round(x + Math.cos(ang) * r), yy = Math.round(y + Math.sin(ang) * r);
    if (!p.get(xx, yy)) p.set(xx, yy, a % 4 === 0 ? WHITE : R.glow);
  }
  if (g >= 2) { p.set(x, y - r - 2, WHITE); p.set(x - r - 1, y + 1, R.glow); p.set(x + r + 2, y - 1, WHITE); }
}

/** Rotate a Pix by quarter turns about the point (ox, oy). */
function rot90(src, q, ox, oy) {
  const out = new Pix(src.w, src.h);
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const c = src.d[y * src.w + x];
    if (!c) continue;
    let dx = x - ox, dy = y - oy;
    for (let k = 0; k < q; k++) { const t = dx; dx = -dy; dy = t; }
    out.set(ox + dx, oy + dy, c);
  }
  return out;
}

function lying(el, sparkle) {
  const p = new Pix(WIZ_W, WIZ_H);
  const L = legendFor(el), R = RAMPS[el] || RAMPS.arcane, RR = robeRamp(el);
  // staff on the ground
  p.line(3, FY - 1, 21, FY - 3, WOOD[3]);
  p.map(20, FY - 8, STAFF_HEADS[el] || STAFF_HEADS.arcane, L);
  p.ball(11, FY - 3, 6.5, 2.6, RR.slice(1), { hi: false });
  for (let x = 6; x <= 16; x++) p.over(x, FY - 1, L.b);
  p.ball(4, FY - 2, 1.6, 1.2, BOOT, { hi: false });
  const h = new Pix(WIZ_W, WIZ_H);
  h.ball(19, FY - 4, 4.2, 3.8, SKIN, { hi: false, bias: 0.15 });
  for (let y = FY - 8; y <= FY - 1; y++) for (let x = 20; x <= 24; x++) if (h.get(x, y)) h.set(x, y, R.hair[1]);
  h.set(18, FY - 5, OUT); h.set(17, FY - 4, OUT); h.set(17, FY - 6, OUT); h.set(16, FY - 5, OUT); h.set(18, FY - 3, OUT); h.set(16, FY - 3, OUT);
  p.stamp(h, 0, 0, { outline: OUT });
  p.outline(OUT);
  if (sparkle) {
    for (let i = 0; i < 5; i++) p.set(8 + i * 3, FY - 9 - sparkle * 2 - (i % 2) * 3, i % 2 ? R.glow : WHITE);
  }
  return p;
}

export function buildWizard(el) {
  const st = (dx = 0, dy = 0, tdx = 0, tdy = 0) => [CX + 5 + dx, FY - 5 + dy, CX + 6 + dx + tdx, FY - 17 + dy + tdy];
  const idle = [0, 0, 1, 1].map((b, i) => drawWizard(el, { by: b, headDy: 0, cape: [0, 1, 1, 0][i], staff: st(0, b), halo: i > 1 ? 1 : 0 }));
  const walk = [0, 1, 2, 3, 4, 5].map((i) => {
    const ph = i / 6 * Math.PI * 2, b = (i % 3 === 0) ? 0 : -1;
    return drawWizard(el, {
      by: b, feet: [[Math.round(Math.sin(ph) * 1.5), Math.sin(ph) > 0.3 ? -1 : 0], [Math.round(-Math.sin(ph) * 1.5), Math.sin(ph) < -0.3 ? -1 : 0]],
      cape: 1 + (i % 2) + (i % 3 === 1 ? 1 : 0), staff: st(0, b, i % 3 === 1 ? 1 : 0, 0), halo: b,
    });
  });
  const cast = [
    drawWizard(el, { by: 0, staff: st(0, -2, -1, -1), arm: 'up', cape: 1, glow: 1 }),
    drawWizard(el, { by: -1, staff: st(1, -4, 0, -2), arm: 'up', cape: 2, glow: 2, eyes: 'shut' }),
    drawWizard(el, { by: 0, lean: 1, staff: st(2, -3, 3, 1), arm: 'up', cape: 3, glow: 3 }),
    drawWizard(el, { by: 0, staff: st(1, -1, 1, 0), cape: 1, glow: 1 }),
  ];
  const hurt = [
    drawWizard(el, { by: 0, lean: -1, staff: st(-1, 0, -2, 1), eyes: 'hurt', cape: 2 }),
    drawWizard(el, { by: 1, lean: -2, staff: st(-2, 1, -3, 2), eyes: 'hurt', cape: 3 }),
  ];
  const tuck = drawWizard(el, { by: 3, headDy: 2, staff: null, eyes: 'shut', cape: 0, feet: [[1, -1], [-1, -1]] });
  const oy = FY - 8;
  const dodge = [
    drawWizard(el, { by: 2, headDy: 1, staff: st(0, 2, -2, 2), eyes: 'shut', cape: 3 }),
    rot90(tuck, 1, CX, oy),
    rot90(tuck, 2, CX, oy),
    rot90(tuck, 3, CX, oy),
  ];
  // motion streaks on the roll frames
  for (let k = 1; k < 4; k++) for (let j = 0; j < 3; j++) for (let x = 0; x < 4; x++) dodge[k].set(2 + x - j, FY - 9 + j * 3, (RAMPS[el] || RAMPS.arcane).r[4]);
  const die = [
    drawWizard(el, { by: 1, lean: -1, staff: st(-1, 1, -3, 2), eyes: 'hurt', cape: 2 }),
    drawWizard(el, { by: 3, headDy: 1, staff: st(0, 3, 4, 4), eyes: 'shut', cape: 3 }),
    drawWizard(el, { by: 4, headDy: 2, staff: st(1, 4, 7, 7), eyes: 'shut', cape: 3 }),
    lying(el, 0), lying(el, 1), lying(el, 2),
  ];
  return {
    w: 16, h: 22, ax: WIZ_AX, ay: WIZ_AY, shadow: 7,
    anims: {
      idle: { frames: idle, fps: 4, loop: true },
      walk: { frames: walk, fps: 12, loop: true },
      cast: { frames: cast, fps: 14, loop: false },
      hurt: { frames: hurt, fps: 10, loop: false },
      dodge: { frames: dodge, fps: 16, loop: false },
      die: { frames: die, fps: 8, loop: false },
    },
  };
}
