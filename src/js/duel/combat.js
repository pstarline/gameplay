// Damage both ways and defence resolution (ward / parry / reflect) — GDD §3 timing rules.
import { TIMING, QUALITY_MUL } from '../contract.js';
import { applyStatus, findStatus, clearStatus } from './statuses.js';
import { relicDmgMul } from './mods.js';

const MAX_FX = 24;
const SEAL_MUL = 0.4;   // star_eater's seal: damage taken until the rune order is drawn
const CC_IMMUNE = 1.2; // s after a hit-applied stun/freeze before another can land

export function pushFx(G, kind, text, color, x, y) {
  if (G.fx.length >= MAX_FX) G.fx.shift();
  G.fx.push({ kind, text, color, x, y, t: 0, life: 0.9 });
}

/** Apply a spell's element status to the enemy (skipped on faint quality). Perfect quality lasts 50% longer. */
export function applySpellStatus(G, spell, quality) {
  const s = spell.status;
  if (!s || quality === 'faint') return;
  const dur = s.dur * (quality === 'perfect' ? 1.5 : 1);
  // hard control (stun/freeze from hits) has a short immunity so fast spam cannot lock the foe out of acting
  if (s.id === 'stun' || s.id === 'freeze') {
    if ((G.state.time || 0) < (G.ccImmune || 0)) return;
    G.ccImmune = (G.state.time || 0) + dur + CC_IMMUNE;
  }
  const extra = s.id === 'poison' ? { maxStacks: (G.rule.p && G.rule.p.maxStacks) || 5 } : null;
  applyStatus(G.state.enemy.statuses, s.id, s.power, dur, extra);
  G.emit('status', s.id, 'enemy');
}

/**
 * Damage the enemy with a spell. opts {spell, quality, raw (skip multipliers), noStatus, mul}.
 * Returns damage dealt.
 */
export function damageEnemy(G, base, opts = {}) {
  const st = G.state, e = st.enemy;
  if (!e || e.hp <= 0 || st.over) return 0;
  let dmg = base;
  const spell = opts.spell;
  if (!opts.raw) {
    dmg *= QUALITY_MUL[opts.quality] || 1;
    dmg *= opts.mul || 1;
    if (spell) {
      dmg *= G.rule.dmgMul(spell);
      dmg *= 1 + 0.2 * (G.levels[spell.shape] || 0);
      dmg *= 1 + (G.bonus.dmg || 0);
    }
    dmg *= relicDmgMul(G, spell);
    dmg *= 1 + (0.02 + G.mod('combo')) * Math.min(10, st.player.combo);
    if (e.vulnerable > 0) dmg *= TIMING.vulnerableMul;
    const wet = findStatus(e.statuses, 'wet');
    if (wet) { dmg *= wet.power; clearStatus(e.statuses, 'wet'); }
    const shock = findStatus(e.statuses, 'shock');
    if (shock) { dmg *= 1 + shock.power; clearStatus(e.statuses, 'shock'); pushFx(G, 'chain', '연쇄!', '#ffe14a', 0, -20); }
    if (G.sequenceShield()) dmg *= SEAL_MUL;
  }
  dmg = Math.max(0, dmg);
  if (!opts.raw && dmg > 0) G.duelHit = true;
  e.hp = Math.max(0, e.hp - dmg);
  G.stats.damageDealt += dmg;
  if (!opts.raw) {
    G.emit('hit', Math.round(dmg), opts.quality === 'perfect');
    pushFx(G, 'num', String(Math.round(dmg)), opts.quality === 'perfect' ? '#ffe14a' : '#ffffff', 0, 0);
    G.kick(Math.min(0.45, dmg / 60), dmg >= 25 ? 0.06 : 0);
    if (!opts.noStatus && spell) applySpellStatus(G, spell, opts.quality);
    G.rule.onHit(dmg, spell);
    if (e.anim === 'idle') G.ai.animT = 0.2, e.anim = 'hurt';
  }
  G.checkEnemy();
  return dmg;
}

export function hurtPlayer(G, dmg, kind, self) {
  const st = G.state, p = st.player;
  if (dmg <= 0 || st.over) return;
  if (G.mode === 'practice' || G.mode === 'tutorial') dmg = Math.min(dmg, p.hp - 1);
  if (dmg <= 0) return;
  if (kind !== 'price' && kind !== 'overheat') G.duelHurt = true;
  p.hp = Math.max(0, p.hp - dmg);
  G.stats.damageTaken += dmg;
  G.emit('hurt', Math.round(dmg), kind);
  G.handsAnim('hurt', 0.3);
  pushFx(G, 'hurt', '-' + Math.round(dmg), '#ff5a5a', 0, 40);
  if (kind !== 'price' && kind !== 'overheat') G.kick(Math.min(1, 0.25 + dmg / 30), dmg >= 18 ? 0.05 : 0, Math.min(0.8, dmg / 25), '#ff3030');
  if (!self) {
    if (p.combo > 0) { p.combo = 0; G.emit('combo', 0); }
    G.rule.onHurt();
  }
  if (p.hp <= 0) G.playerDied();
}

export function healPlayer(G, n) {
  const p = G.state.player;
  p.hp = Math.min(p.maxHp, p.hp + n);
}

export function bumpCombo(G) {
  const p = G.state.player;
  p.combo++;
  if (p.combo > G.stats.bestCombo) G.stats.bestCombo = p.combo;
  G.emit('combo', p.combo);
}

/** Stagger the enemy: cancels its current move (launched missiles keep flying). */
export function stagger(G, sec) {
  const e = G.state.enemy;
  sec *= 1 + G.mod('stagger');
  e.staggered = Math.max(e.staggered, sec);
  e.intent = null; e.channel = null; e.guard = false;
  e.anim = 'stagger';
  G.ai.phase = 'stagger'; G.ai.chainNext = null;
  G.emit('stagger', sec);
}

/** Thorn relics: blocked damage goes back to the foe. */
function thorns(G, blocked) {
  const k = G.mod('thorns');
  if (k > 0 && blocked > 0) damageEnemy(G, blocked * k, { quality: 'good', noStatus: true });
}

function setOutcome(ref, outcome) { if (ref) ref.outcome = outcome; }

function enemyOut(G, dmg) {
  return dmg * G.foeOutMul();
}

/** A strike / heavy strike lands now. */
export function incomingMelee(G, move) {
  const st = G.state, p = st.player, sh = p.shield;
  const dmg = enemyOut(G, move.dmg);
  if (sh) {
    sh.used = true;
    sh.t = Math.min(sh.t, TIMING.holdAfterHit); // the ward drops shortly after the hit it met
    if (sh.age <= sh.parryWin) {
      setOutcome(sh.ref, 'parry');
      G.stats.parries++;
      G.emit('parry');
      pushFx(G, 'label', '패링!', '#ffe14a', 0, 30);
      G.kick(0.4, 0.09, 0.5, '#ffe14a');
      stagger(G, TIMING.parryStagger);
      damageEnemy(G, sh.spell.power, { spell: sh.spell, quality: sh.quality });
      if (sh.spell.params.heal) healPlayer(G, sh.spell.params.heal);
      if (G.mod('parryHeal')) healPlayer(G, G.mod('parryHeal'));
      G.rule.onParry();
      bumpCombo(G);
      return 'parry';
    }
    const leak = dmg * (1 - sh.cut);
    setOutcome(sh.ref, 'block');
    G.stats.blocks++;
    G.emit('block', Math.round(leak));
    if (sh.spell.params.heal) healPlayer(G, sh.spell.params.heal);
    if (leak > 0) hurtPlayer(G, leak, move.kind, true);
    thorns(G, dmg - leak);
    G.kick(0.2, 0.03);
    return 'block';
  }
  hurtPlayer(G, dmg, move.kind);
  return 'hurt';
}

/** A missile reaches the camera now. */
export function incomingMissile(G, m) {
  const st = G.state, p = st.player, rf = p.reflect, sh = p.shield;
  const dmg = enemyOut(G, m.dmg);
  if (rf && rf.age <= rf.window) {
    const perfect = rf.age <= rf.perfect;
    rf.used = true;
    rf.t = Math.min(rf.t, TIMING.holdAfterHit); // stays up just long enough for the rest of a volley
    setOutcome(rf.ref, perfect ? 'perfectReflect' : 'reflect');
    if (perfect) G.stats.perfectReflects++;
    G.stats.reflects++;
    G.emit('reflect', perfect);
    pushFx(G, 'label', perfect ? '완벽 반사!' : '반사!', '#9cf', 0, 30);
    G.kick(perfect ? 0.35 : 0.2, perfect ? 0.07 : 0.03, perfect ? 0.4 : 0.15, '#9cf');
    if (G.mod('reflectInk')) G.addInk(G.mod('reflectInk'));
    damageEnemy(G, m.dmg * rf.spell.power * (perfect ? 2 : 1), { spell: rf.spell, quality: rf.quality });
    G.rule.onReflect(perfect);
    bumpCombo(G);
    return 'reflect';
  }
  if (sh) {
    sh.used = true;
    const leak = dmg * (1 - TIMING.wardMissileCut);
    setOutcome(sh.ref, 'block');
    G.stats.blocks++;
    G.emit('block', Math.round(leak));
    hurtPlayer(G, leak, m.kind, true);
    thorns(G, dmg - leak);
    return 'block';
  }
  hurtPlayer(G, dmg, m.kind);
  return 'hurt';
}

/** A channel completes: big blast. A ward cuts it like a missile; nothing reflects it. */
export function incomingBlast(G, move) {
  const sh = G.state.player.shield;
  const dmg = enemyOut(G, move.dmg);
  if (sh) {
    sh.used = true;
    setOutcome(sh.ref, 'block');
    const leak = dmg * (1 - TIMING.wardMissileCut);
    G.emit('block', Math.round(leak));
    hurtPlayer(G, leak, 'channel', true);
    return 'block';
  }
  hurtPlayer(G, dmg, 'channel');
  return 'hurt';
}
