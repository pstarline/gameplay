// Icons (element, shape, spell, enemy, reward), wizard portraits and the title emblem.
import { Pix, toCanvas, makeCanvas, ctx2d } from './pix.js';
import { RAMPS, OUT, GOLD, WOOD, WHITE, RED } from './palette.js';
import { STAFF_HEADS } from './wizard-parts.js';
import { legendFor } from './wizard.js';
import { relicPix, achvPix, elPix } from './icon-gen.js';

const SHAPE_PTS = {
  flick: [[[5, 14], [7, 9], [10, 2]], [[6, 4], [10, 2], [12, 6]]],   // upward flick with a spark
  line: [[[2, 13], [14, 3]]],
  circle: null,
  zig: [[[11, 1], [5, 8], [11, 8], [5, 15]]],                       // lightning sigil ϟ
  vee: [[[2, 3], [8, 13], [14, 3]]],
  spear: [[[8, 15], [8, 6], [5, 4], [6, 1], [10, 1], [11, 4], [8, 6]]], // stem + loop at the top
  spiral: null,
  star: [[[8, 1], [11, 14], [2, 6], [14, 6], [5, 14], [8, 1]]],
};
function glyph(p, shape, c, w = 2, ox = 0, oy = 0) {
  if (shape === 'circle') { for (let a = 0; a < 64; a++) { const t = a / 64 * Math.PI * 2; p.rect(Math.round(7.5 + ox + Math.cos(t) * 5.5), Math.round(7.5 + oy + Math.sin(t) * 5.5), w, w, c); } return; }
  if (shape === 'spiral') { for (let a = 0; a < 120; a++) { const t = a / 120 * Math.PI * 4.2, r = 0.8 + t * 0.48; p.rect(Math.round(7.5 + ox + Math.cos(t) * r), Math.round(7.5 + oy + Math.sin(t) * r), w, w, c); } return; }
  for (const path of SHAPE_PTS[shape] || SHAPE_PTS.flick) for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1], [x1, y1] = path[i];
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 2);
    for (let s = 0; s <= n; s++) p.rect(Math.round(x0 + (x1 - x0) * s / n + ox - (w > 1 ? 0.5 : 0)), Math.round(y0 + (y1 - y0) * s / n + oy - (w > 1 ? 0.5 : 0)), w, w, c);
  }
}

function elementIcon(el) {
  const R = RAMPS[el] || RAMPS.arcane, p = new Pix(16, 16);
  p.ball(7.5, 7.5, 6.6, 6.6, [R.r[0], R.r[1], R.r[2], R.r[3], R.r[4]], { hi: false });
  const L = legendFor(el), m = STAFF_HEADS[el] || STAFF_HEADS.arcane;
  const LL = { ...L }; for (const k of ['2', '3']) LL[k] = R.r[5]; LL['4'] = WHITE; LL['5'] = WHITE; LL.a = R.r[4]; LL.c = WHITE; LL.g = R.r[5];
  p.map(4, 3, m.slice(0, 6), LL);
  p.outline(OUT);
  p.set(4, 3, R.r[5]);
  return p;
}
function shapeIcon(shape) {
  const p = new Pix(16, 16);
  p.ball(7.5, 7.5, 7, 7, ['#2a2040', '#3e3058', '#524270', '#6a5a8a'], { hi: false });
  p.outline(OUT);
  glyph(p, shape, '#7a5a10', 2, 1, 1); glyph(p, shape, GOLD[3], 2); glyph(p, shape, GOLD[4], 1);
  return p;
}
function spellIcon(id) {
  const [el, shape] = String(id).split('.');
  const R = RAMPS[el] || RAMPS.arcane, p = new Pix(16, 16);
  p.box(0, 0, 16, 16, [R.r[0], R.r[1], R.r[1], R.r[2], R.r[3]]);
  glyph(p, shape, R.r[0], 2, 1, 1); glyph(p, shape, R.r[4], 2); glyph(p, shape, R.r[5], 1);
  p.set(13, 2, R.glow); p.set(12, 2, R.r[4]); p.set(13, 1, R.r[4]); p.set(14, 2, R.r[4]); p.set(13, 3, R.r[4]);
  p.outline(OUT);
  return p;
}
const RW = {
  shape: (p) => { p.rect(3, 3, 10, 11, '#f4ecd8'); p.rect(3, 3, 10, 1, '#d8ccb0'); p.rect(2, 2, 12, 2, '#c8a870'); p.rect(2, 13, 12, 2, '#c8a870'); glyph(p, 'star', '#8a5a10', 1); },
  upgrade: (p) => { p.poly([[8, 1], [14, 8], [10, 8], [10, 14], [6, 14], [6, 8], [2, 8]], GOLD[3]); p.poly([[8, 3], [11, 7], [8, 7]], GOLD[4]); p.rect(9, 8, 1, 6, GOLD[2]); },
  sub: (p) => { p.ball(5.5, 9, 4, 4, RAMPS.fire.r.slice(1, 5)); p.ball(10.5, 6, 4, 4, RAMPS.ice.r.slice(1, 5)); p.set(8, 8, WHITE); },
  maxHp: (p) => { heart(p); p.rect(11, 1, 5, 1, WHITE); p.rect(13, 0, 1, 5, WHITE); },
  maxInk: (p) => { p.rect(5, 2, 6, 2, WOOD[3]); p.ball(8, 10, 5, 4.5, ['#0a0a28', '#1a1a5a', '#2a3aa0', '#5a7ae0', '#a0c0ff']); p.rect(6, 4, 4, 2, '#2a3aa0'); p.rect(11, 1, 5, 1, WHITE); p.rect(13, 0, 1, 5, WHITE); },
  heal: (p) => { heart(p); p.set(4, 5, WHITE); p.rect(12, 10, 3, 1, '#7aff9a'); p.rect(13, 9, 1, 3, '#7aff9a'); },
};
function heart(p) { p.ball(5, 6, 3.5, 3.5, RED.slice(1)); p.ball(10.5, 6, 3.5, 3.5, RED.slice(1)); p.poly([[1.5, 7], [14, 7], [8, 14]], RED[2]); p.set(4, 4, RED[4]); }
function rewardIcon(id) { const p = new Pix(16, 16); (RW[id] || RW.upgrade)(p); return p.outline(OUT); }

function scaleTo(src, size) {
  const c = makeCanvas(size, size), g = ctx2d(c);
  if (!g) return c;
  const k = Math.max(1, Math.floor(size / Math.max(src.width, src.height)));
  const w = src.width * k, h = src.height * k;
  if (w > size || h > size) { const s = size / Math.max(src.width, src.height); g.drawImage(src, Math.round((size - src.width * s) / 2), Math.round((size - src.height * s) / 2), Math.round(src.width * s), Math.round(src.height * s)); }
  else g.drawImage(src, (size - w) >> 1, (size - h) >> 1, w, h);
  return c;
}

export function createIcons(bank) {
  const cache = new Map();
  const enemyCanvas = (id) => {
    const sid = bank.has('enemy.' + id) ? 'enemy.' + id : bank.has('boss.' + id) ? 'boss.' + id : bank.has(id) ? id : null;
    if (!sid) return toCanvas(rewardIcon('upgrade'));
    const s = bank.get(sid), c = makeCanvas(s.fw, s.fh), g = ctx2d(c);
    if (g) bank.draw(g, sid, 'idle', 0, s.ax, s.ay, { shadow: false });
    return c;
  };
  function icon(kind, id, size = 16) {
    const key = kind + '|' + id + '|' + size;
    let c = cache.get(key);
    if (c) return c;
    let base;
    if (kind === 'relic' || kind === 'achv' || kind === 'el') { // native-resolution generators (crisp at any size ≤ 64)
      const n = Math.max(8, Math.round(size)), up = Math.ceil(n / 128), bs = Math.floor(n / up);
      const fn = kind === 'relic' ? relicPix : kind === 'achv' ? achvPix : elPix;
      c = scaleTo(toCanvas(fn(id, bs)), n); cache.set(key, c); return c;
    }
    if (kind === 'element') base = toCanvas(elementIcon(id));
    else if (kind === 'shape') base = toCanvas(shapeIcon(id));
    else if (kind === 'spell') base = toCanvas(spellIcon(id));
    else if (kind === 'enemy') base = enemyCanvas(id);
    else base = toCanvas(rewardIcon(id));
    c = scaleTo(base, Math.max(8, Math.round(size)));
    cache.set(key, c);
    return c;
  }
  function portrait(el, size = 64) {
    const key = 'portrait|' + el + '|' + size;
    let c = cache.get(key);
    if (c) return c;
    const R = RAMPS[el] || RAMPS.arcane, sid = bank.has('wizard.' + el) ? 'wizard.' + el : 'wizard.arcane';
    const base = new Pix(32, 32);
    base.ball(15.5, 17, 15, 15, [R.r[0], R.r[1], R.r[1], R.r[2], R.r[2]], { hi: false });
    for (let a = 0; a < 40; a++) { const t = a / 40 * Math.PI * 2; if (a % 5 === 0) base.set(Math.round(15.5 + Math.cos(t) * 12), Math.round(17 + Math.sin(t) * 12), R.r[3]); }
    const bg = toCanvas(base);
    c = makeCanvas(size, size);
    const g = ctx2d(c);
    if (g) {
      const k = Math.max(1, Math.floor(size / 32));
      g.drawImage(bg, 0, 0, 32 * k, 32 * k);
      const s = bank.get(sid);
      // bust: the top 30 rows of the idle frame, scaled ×k, centred
      g.save(); g.beginPath(); g.arc(16 * k, 17 * k, 15 * k, 0, Math.PI * 2); g.clip();
      g.drawImage(s.canvas, 0, 0, s.fw, 30, (16 - 14) * k, 2 * k, s.fw * k, 30 * k);
      g.restore();
      g.strokeStyle = GOLD[3]; g.lineWidth = k; g.beginPath(); g.arc(16 * k, 17 * k, 15 * k - k / 2, 0, Math.PI * 2); g.stroke();
      if (size % 32) { const out = makeCanvas(size, size), g2 = ctx2d(out); g2.drawImage(c, 0, 0, 32 * k, 32 * k, 0, 0, size, size); c = out; }
    }
    cache.set(key, c);
    return c;
  }
  function logo(scale = 1) {
    const key = 'logo|' + scale;
    let c = cache.get(key);
    if (c) return c;
    const p = new Pix(64, 64), A = RAMPS.arcane.r;
    for (let a = 0; a < 360; a++) { const t = a / 180 * Math.PI; p.set(31.5 + Math.cos(t) * 28, 31.5 + Math.sin(t) * 28, GOLD[3]); p.set(31.5 + Math.cos(t) * 27, 31.5 + Math.sin(t) * 27, GOLD[2]); p.set(31.5 + Math.cos(t) * 22, 31.5 + Math.sin(t) * 22, A[4]); }
    for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; const x = Math.round(31.5 + Math.cos(t) * 24.5), y = Math.round(31.5 + Math.sin(t) * 24.5); p.rect(x - 1, y - 1, 3, 3, i % 2 ? A[4] : RAMPS.fire.r[4]); p.set(x, y, WHITE); }
    for (let i = 0; i < 5; i++) { const t0 = -Math.PI / 2 + i * 4 * Math.PI / 5, t1 = -Math.PI / 2 + (i + 1) * 4 * Math.PI / 5; p.thick(31.5 + Math.cos(t0) * 20, 31.5 + Math.sin(t0) * 20, 31.5 + Math.cos(t1) * 20, 31.5 + Math.sin(t1) * 20, 0.3, A[3]); }
    p.thick(16, 52, 46, 12, 1.2, WOOD[3]); p.line(17, 50, 46, 11, WOOD[4]);
    p.ball(47, 11, 5, 5, [A[1], A[2], A[3], A[4], A[5]]); p.set(45, 9, WHITE);
    p.ball(31.5, 31.5, 5, 5, RAMPS.light.r.slice(1, 6));
    p.outline(OUT);
    const base = toCanvas(p), s = Math.max(1, Math.round(scale));
    c = makeCanvas(64 * s, 64 * s);
    const g = ctx2d(c);
    if (g) g.drawImage(base, 0, 0, 64 * s, 64 * s);
    cache.set(key, c);
    return c;
  }
  return { icon, portrait, logo };
}
