// Cast pipeline: gesture → spell (element, combo) → ink → power → kind module → rules/juice/events.
import { QUALITY_MUL, KIND_OF } from '../legacy-contract.js';
import { KINDS } from './spells/index.js';
import { newCastRecord, resolveCast, makeSrc } from './spells/common.js';
import { inComboWindow, findCombo, comboSpell } from './combos.js';
import { toWorld } from './camera.js';
import { addGlow, burst, spawnFx, spawnNumber } from './juice.js';
import { clamp, elColor } from './util.js';

/** 0..1 size parameter: 40 px rune → 0, 160 px → 1. */
export function sizeT(size) { return clamp(((size || 80) - 40) / 120, 0, 1); }
/** Power (and cost) multiplier by size: ×0.8 – ×1.25. */
export function sizeFactor(size) { return 0.8 + 0.45 * sizeT(size); }
/** Field radius multiplier by size: ×0.6 – ×1.4. */
export function radiusFactor(size) { return 0.6 + 0.8 * sizeT(size); }

export function fizzle(G, reason, g) {
  G.stats.fizzles++;
  const pl = G.world.player;
  let x = pl.x, y = pl.y - 10;
  if (g && g.center) { const w = toWorld(G.world.camera, g.center.x, g.center.y, TMP); x = w.x; y = w.y; }
  spawnFx(G, 'fizzle', x, y, 0.4, 10);
  spawnNumber(G, x, y - 6, 0, false, '#b0b0b0', '불발');
  G.emit('fizzle', reason);
  return false;
}
const TMP = { x: 0, y: 0 };

function upgradeMul(G, spell) {
  const lv = G.upgrades[spell.id] || 0;
  if (!lv) return 1;
  const up = spell.up || [1.25, 1.5, 1.8];
  return up[Math.min(lv, up.length) - 1] || 1;
}

/**
 * Handles a CastGesture. opts: {echo:true, at:{wx,wy,wsx,wsy,wex,wey}, el} for arcane echo recasts.
 * Returns true when a spell was cast.
 */
export function handleCast(G, g, opts) {
  opts = opts || NO_OPTS;
  const pl = G.world.player;
  if (!pl || pl.dead) return false;
  if (!g || !g.shape || g.quality === 'fail' || !QUALITY_MUL[g.quality]) return fizzle(G, (g && g.reason) || '모양이 애매해요', g);
  if (G.shapes.indexOf(g.shape) < 0) return fizzle(G, '아직 배우지 않은 룬이에요', g);
  const cam = G.world.camera;
  let cx, cy, sx, sy, ex, ey;
  if (opts.at) ({ wx: cx, wy: cy, wsx: sx, wsy: sy, wex: ex, wey: ey } = opts.at);
  else {
    const c = g.center || g.start || { x: 192, y: 108 };
    const s = g.start || c, e = g.end || c;
    cx = c.x + cam.x; cy = c.y + cam.y; sx = s.x + cam.x; sy = s.y + cam.y; ex = e.x + cam.x; ey = e.y + cam.y;
  }
  // element: explicit (extension g.element), main → sub follow-up inside the combo window, else main
  let el = G.element;
  if (opts.el) el = opts.el;
  else if (g.element && (g.element === G.element || g.element === G.sub)) el = g.element;
  else if (G.sub && inComboWindow(G, cx, cy)) el = G.sub;
  let spell = G.spells[el + '.' + g.shape];
  if (!spell) return fizzle(G, '알 수 없는 주문이에요', g);
  let combo = null;
  if (el === G.sub && G.sub !== G.element && G.lastMain && inComboWindow(G, cx, cy)) {
    combo = findCombo(G, G.lastMain.spell, spell);
    if (combo) spell = comboSpell(combo, spell);
  }
  const kind = spell.kind || KIND_OF[g.shape];
  const t = sizeT(g.size), sf = 0.8 + 0.45 * t;
  const qm = QUALITY_MUL[g.quality];
  const up = combo ? 1 : upgradeMul(G, spell);
  const perfect = g.quality === 'perfect';
  const p = perfect && spell.perfect ? Object.assign({}, spell.p, spell.perfect) : (spell.p || {});
  let dirx = g.dir ? g.dir.x : ex - sx, diry = g.dir ? g.dir.y : ey - sy;
  const dl = Math.hypot(dirx, diry);
  if (dl < 1e-6) { dirx = pl.dirx; diry = pl.diry; } else { dirx /= dl; diry /= dl; }
  const C = {
    spell, el, kind, p, quality: g.quality, qualityMul: qm, upMul: up, sizeT: t, sizeMul: sf,
    power: qm * sf * up, radiusMul: 0.6 + 0.8 * t, g, cx, cy, sx, sy, ex, ey, dirx, diry,
    status: spell.status || null, vfx: spell.vfx || el + '.' + kind, extraJumps: 0, echo: !!opts.echo,
    cast: newCastRecord(G, spell.id, el, kind), src: null, combo,
  };
  C.src = makeSrc(C); C.src.quality = g.quality;
  // ink
  const rule = G.rule;
  if (g.shape === 'star') {
    if (pl.ink < pl.maxInk * 0.8 - 1e-6) return fizzle(G, '잉크가 80% 이상 필요해요', g);
    C.inkUsed = pl.ink; pl.ink = 0;
  } else {
    const cost = (spell.cost || 0) * sf * (rule && rule.costMul ? rule.costMul(G, C) : 1) * (opts.echo && !(rule && rule.id === 'arcane') ? 2 : 1);
    if (pl.ink + 1e-6 < cost) {
      if (rule && rule.payShortfall && rule.payShortfall(G, cost - pl.ink)) pl.ink = 0;
      else return fizzle(G, '잉크가 부족해요', g);
    } else pl.ink -= cost;
    C.inkUsed = cost;
  }
  if (rule && rule.preCast) rule.preCast(G, C);
  KINDS[kind].cast(G, C);
  if (C.cast.live <= 0) resolveCast(G, C.cast);
  if (rule && rule.postCast) rule.postCast(G, C);
  // bookkeeping
  G.stats.casts++;
  if (!opts.echo) G.stats[g.quality] = (G.stats[g.quality] || 0) + 1;
  if (el === G.element && !combo) G.lastMain = { t: G.rtime, x: cx, y: cy, spell };
  else G.lastMain = null;
  G.lastCast = { g, el, at: { wx: cx, wy: cy, wsx: sx, wsy: sy, wex: ex, wey: ey } };
  if (G.onShapeCast) G.onShapeCast(g.shape);
  // juice
  pl.castT = 0.3;
  const fx = cx - pl.x;
  if (Math.abs(fx) > 4) pl.flip = fx < 0;
  const col = elColor(G, el);
  if (g.points && g.points.length > 1 && !opts.at) addGlow(G, g.points, cam.x, cam.y, col);
  burst(G, pl.x, pl.y - 10, perfect ? 10 : 5, col, perfect ? 70 : 45, 0.35, 1, 0);
  if (perfect) spawnNumber(G, pl.x, pl.y - 26, 0, true, '#ffe86a', '완벽!');
  if (combo) {
    const f = spawnFx(G, 'combo.' + combo.id, cx, cy, 0.6, 30);
    f.a = G.element; f.b = G.sub;
    spawnNumber(G, cx, cy - 16, 0, true, '#ffe86a', combo.name || '콤보!');
    G.stats.combos = (G.stats.combos || 0) + 1;
    G.emit('combo', combo.id);
  }
  G.emit('cast', spell, g);
  return true;
}
const NO_OPTS = {};

/** Arcane echo: recast the last rune at the same world spot. */
export function recastLast(G) {
  const L = G.lastCast;
  if (!L) return false;
  return handleCast(G, L.g, { echo: true, at: L.at, el: L.el });
}
