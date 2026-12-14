// Damage resolution: enemy hits (resist, wet/curse amps, reactions, rules, juice, kills) and player hurt.
import { applyStatus, hasStatus, clearStatus, damageTakenMul, clearAll } from './statuses.js';
import { findReaction, applyReaction } from './reactions.js';
import { knock } from './physics.js';
import { burst, spawnFx, spawnNumber, hitStop, shake, edgeFlash } from './juice.js';
import { elColor } from './util.js';

/** Element matchup multiplier: data resist, else same ×0.5, strong-against ×1.5. */
export function resistMul(G, e, el) {
  const r = e.def && e.def.resist;
  if (r && r[el] != null) return r[el];
  if (el === e.element) return 0.5;
  const ed = G.data.ELEMENT_DATA && G.data.ELEMENT_DATA[el];
  if (ed && ed.strong && ed.strong.indexOf(e.element) >= 0) return 1.5;
  if (e.def && e.def.weak === el) return 1.5;
  return 1;
}

/**
 * Deals `base` damage of element `el` to enemy e. src (reused objects are fine):
 * {cast, crit, push, dirx, diry, minor (DoT tick: no juice/reaction), quiet (no hit-stop/shake),
 *  status:[...], noReaction, kind, player:false for non-player sources}
 * Returns damage dealt.
 */
export function damageEnemy(G, e, base, el, src) {
  if (!e || e.dead || e.spawning || base <= 0) return 0;
  src = src || EMPTY;
  if (e.shielded) {
    if (!src.minor) { spawnNumber(G, e.x, e.y - e.r - 8, 0, false, '#9aa', '막힘'); spawnFx(G, 'shield', e.x, e.y, 0.25, e.r + 6); }
    if (src.cast) src.cast.hits++;
    return 0;
  }
  let mul = resistMul(G, e, el) * damageTakenMul(e);
  let crit = !!src.crit;
  let reaction = null;
  if (!src.minor && !src.noReaction) {
    reaction = findReaction(G, e, el);
    if (reaction) { mul *= reaction.mul || 1; crit = true; }
  }
  // wet amplifies the NEXT spell: hits from the cast that applied it do not consume it
  if (!src.minor && hasStatus(e, 'wet') && !(reaction && reaction.status === 'wet') && e.st.wet.cid !== (src.cast ? src.cast.id : -2)) {
    mul *= e.st.wet.p || 1.5; clearStatus(e, 'wet');
  }
  if (e.dummy) mul = Math.max(mul, 0.0001);
  const dmg = Math.max(1, Math.round(base * mul));
  e.hp -= dmg;
  e.flash = 0.12; e.hurtT = 0.2;
  if (src.cast) src.cast.hits++;
  if (src.player !== false) {
    G.stats.damageDealt = (G.stats.damageDealt || 0) + dmg;
  }
  const col = elColor(G, el);
  if (!src.minor) {
    spawnNumber(G, e.x, e.y - e.r - 6, dmg, crit, crit ? '#ffe86a' : '#ffffff');
    spawnFx(G, 'hit.' + el, e.x, e.y - e.r * 0.5, 0.25, e.r + 4);
    burst(G, e.x, e.y - e.r * 0.5, crit ? 8 : 4, col, crit ? 80 : 55, 0.3, crit ? 2 : 1, 0);
    if (!src.quiet) { hitStop(G, crit ? 0.06 : 0.045); shake(G, crit ? 2.5 : 1.2); }
    const c = G.combo; c.n++; c.t = 0; if (c.n > G.stats.bestCombo) G.stats.bestCombo = c.n;
  } else {
    spawnNumber(G, e.x, e.y - e.r - 4, dmg, false, col);
  }
  if (src.push) {
    let nx = src.dirx, ny = src.diry;
    if (nx == null) { const p = G.world.player; nx = e.x - p.x; ny = e.y - p.y; const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l; }
    knock(e, nx, ny, src.push);
  }
  if (src.lifesteal) healPlayer(G, dmg * src.lifesteal);
  G.emit('hit', e, dmg, el, crit);
  if (reaction) applyReaction(G, reaction, e, el, (x, y, r, d, el2, skip) => areaDamage(G, x, y, r, d, el2, skip, REACT_SRC));
  if (src.status && !e.dead) {
    for (let i = 0; i < src.status.length; i++) {
      const s = src.status[i];
      if (s.chance != null && s.chance < 1 && !G.rng.chance(s.chance)) continue;
      STATUS_OPTS.dirx = src.dirx; STATUS_OPTS.diry = src.diry; STATUS_OPTS.cid = src.cast ? src.cast.id : -1; STATUS_OPTS.max = s.max || 0;
      applyStatus(G, e, s.id, s.power, s.dur, STATUS_OPTS);
    }
  }
  if (!src.minor && G.rule && G.rule.afterHit && src.player !== false) G.rule.afterHit(G, e, src, dmg, el);
  if (e.hp <= 0) killEnemy(G, e, src);
  return dmg;
}
const EMPTY = {};
const STATUS_OPTS = { dirx: null, diry: null, cid: -1, max: 0 };
const REACT_SRC = { noReaction: true, push: 10 };

/** Damages every enemy whose body overlaps the circle (x,y,r). */
export function areaDamage(G, x, y, r, dmg, el, skip, src) {
  const es = G.world.enemies;
  let n = 0;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (e.dead || e.spawning || e === skip) continue;
    const rr = r + e.r;
    if ((e.x - x) ** 2 + (e.y - y) ** 2 <= rr * rr) { damageEnemy(G, e, dmg, el, src); n++; }
  }
  return n;
}

export function killEnemy(G, e, src) {
  if (e.dead) return;
  e.dead = true; e.hp = 0; e.tele = null;
  if (e.dummy) { e.dead = false; e.hp = e.maxHp; return; }
  G.stats.kills++;
  const col = elColor(G, e.element);
  burst(G, e.x, e.y - e.r * 0.6, e.boss ? 60 : 18, col, e.boss ? 140 : 90, 0.6, 2, 60);
  burst(G, e.x, e.y - e.r * 0.6, e.boss ? 30 : 8, '#ffffff', 60, 0.4, 1, 0);
  spawnFx(G, 'death', e.x, e.y - e.r * 0.5, 0.45, e.r + 8);
  hitStop(G, e.boss ? 0.12 : 0.07);
  shake(G, e.boss ? 6 : 2.5);
  G.world.corpses.push({ sprite: e.sprite, x: e.x, y: e.y, t: 0, flip: e.flip, r: e.r });
  G.emit('kill', e);
  if (G.rule && G.rule.onKill && (!src || src.player !== false)) G.rule.onKill(G, e);
  if (G.onEnemyKilled) G.onEnemyKilled(e);
}

/** Hurts the player. Returns damage actually taken (0 if dodged/absorbed). */
export function hurtPlayer(G, dmg, source) {
  const p = G.world.player;
  if (!p || p.dead || G.mode === 'practice') return 0;
  if (p.dodgeT > 0 || p.iframes > 0) return 0;
  dmg = Math.max(1, Math.round(dmg));
  if (p.shield > 0) {
    const a = Math.min(p.shield, dmg);
    p.shield -= a; dmg -= a;
    spawnFx(G, 'shield', p.x, p.y - 8, 0.25, 14);
    if (p.thorns > 0 && source && source.hp != null && !source.dead) damageEnemy(G, source, p.thorns, p.wardEl || G.element, { push: 12 });
    if (p.shield <= 0) { p.shieldT = 0; }
    dmg = Math.round(dmg);
    if (dmg <= 0) { p.iframes = 0.2; return 0; }
  }
  p.hp -= dmg;
  p.iframes = 0.6; p.hurtT = 0.3; p.flash = 0.15;
  G.stats.damageTaken += dmg;
  G.combo.n = 0;
  if (source && source.x != null) {
    let nx = p.x - source.x, ny = p.y - source.y; const l = Math.hypot(nx, ny) || 1;
    knock(p, nx / l, ny / l, 10);
  }
  spawnNumber(G, p.x, p.y - 22, dmg, false, '#ff5a5a');
  burst(G, p.x, p.y - 8, 8, '#ff5a5a', 70, 0.35, 1, 0);
  edgeFlash(G, 0.35, '#ff2a2a');
  shake(G, 4); hitStop(G, 0.05);
  G.emit('hurt', dmg, source || null);
  if (G.rule && G.rule.onHurt) G.rule.onHurt(G, dmg);
  if (p.hp <= 0) { p.hp = 0; G.onPlayerDeath(); }
  return dmg;
}

/** Self-inflicted damage (overheat, shadow price): ignores i-frames and shield, never below 1 HP unless lethal allowed. */
export function selfDamage(G, dmg, lethal) {
  const p = G.world.player; if (!p || p.dead || G.mode === 'practice') return;
  dmg = Math.round(dmg);
  p.hp -= dmg; G.stats.damageTaken += dmg;
  spawnNumber(G, p.x, p.y - 22, dmg, false, '#c070ff');
  if (p.hp <= 0) { if (lethal) { p.hp = 0; G.onPlayerDeath(); } else p.hp = 1; }
}

export function healPlayer(G, amt) {
  const p = G.world.player; if (!p || amt <= 0) return;
  const before = p.hp;
  p.hp = Math.min(p.maxHp, p.hp + amt);
  if (p.hp > before) {
    spawnNumber(G, p.x, p.y - 22, Math.round(p.hp - before), false, '#6aff8a');
    spawnFx(G, 'heal', p.x, p.y - 8, 0.5, 14);
  }
}

export function cleansePlayer(G) { clearAll(G.world.player); }
