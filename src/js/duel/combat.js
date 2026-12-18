// Damage both ways and defence resolution (ward / parry / reflect) — GDD §3 timing rules.
import { TIMING, QUALITY_MUL } from '../contract.js';
import { applyStatus, findStatus, clearStatus } from './statuses.js';

const MAX_FX = 24;

export function pushFx(G, kind, text, color, x, y) {
  if (G.fx.length >= MAX_FX) G.fx.shift();
  G.fx.push({ kind, text, color, x, y, t: 0, life: 0.9 });
}

/** Apply a spell's element status to the enemy (skipped on faint quality). Perfect quality lasts 50% longer. */
export function applySpellStatus(G, spell, quality) {
  const s = spell.status;
  if (!s || quality === 'faint') return;
  const dur = s.dur * (quality === 'perfect' ? 1.5 : 1);
  const extra = s.id === 'poison' ? { maxStacks: 5 } : null;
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
    dmg *= 1 + 0.02 * Math.min(10, st.player.combo);
    if (e.vulnerable > 0) dmg *= TIMING.vulnerableMul;
    const wet = findStatus(e.statuses, 'wet');
    if (wet) { dmg *= wet.power; clearStatus(e.statuses, 'wet'); }
    const shock = findStatus(e.statuses, 'shock');
    if (shock) { dmg *= 1 + shock.power; clearStatus(e.statuses, 'shock'); pushFx(G, 'chain', '연쇄!', '#ffe14a', 0, -20); }
    if (G.sequenceShield()) dmg *= 0.2;
  }
  dmg = Math.max(0, dmg);
  e.hp = Math.max(0, e.hp - dmg);
  G.stats.damageDealt += dmg;
  if (!opts.raw) {
    G.emit('hit', Math.round(dmg), opts.quality === 'perfect');
    pushFx(G, 'num', String(Math.round(dmg)), opts.quality === 'perfect' ? '#ffe14a' : '#ffffff', 0, 0);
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
  if (G.mode === 'practice') dmg = Math.min(dmg, p.hp - 1);
  p.hp = Math.max(0, p.hp - dmg);
  G.stats.damageTaken += dmg;
  G.emit('hurt', Math.round(dmg), kind);
  G.handsAnim('hurt', 0.3);
  pushFx(G, 'hurt', '-' + Math.round(dmg), '#ff5a5a', 0, 40);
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
  e.staggered = Math.max(e.staggered, sec);
  e.intent = null; e.channel = null; e.guard = false;
  e.anim = 'stagger';
  G.ai.phase = 'stagger'; G.ai.chainNext = null;
  G.emit('stagger', sec);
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
      stagger(G, TIMING.parryStagger);
      damageEnemy(G, sh.spell.power, { spell: sh.spell, quality: sh.quality });
      if (sh.spell.params.heal) healPlayer(G, sh.spell.params.heal);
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
