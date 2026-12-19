// Player casting: ink, quality, the 8 roles and their timing windows, wrong-rune punishment (GDD §3).
import { TIMING } from '../contract.js';
import { applyStatus } from './statuses.js';
import { damageEnemy, stagger, bumpCombo, pushFx, applySpellStatus } from './combat.js';

const FIZ = { noInk: '잉크 부족', ultInk: '잉크 80 필요', notLearned: '모르는 룬', recover: '숨 고르는 중', generic: '불발' };
const WRONG_RECOVER = 0.3, GUARD_GLANCE = 0.2;

export function fizzle(G, reason) {
  G.stats.fizzles++;
  G.emit('fizzle', reason || FIZ.generic);
  return null;
}

function threatForWard(G) {
  const st = G.state, it = st.enemy.intent;
  if (st.missiles.length) return true;
  return !!(it && (it.kind === 'strike' || it.kind === 'heavy' || it.kind === 'missile' || it.kind === 'volley' || it.kind === 'channel'));
}
function threatForReflect(G) {
  const st = G.state, it = st.enemy.intent;
  return st.missiles.length > 0 || !!(it && (it.kind === 'missile' || it.kind === 'volley'));
}

function wrong(G, spell, quality, glanceDmg) {
  const p = G.state.player;
  if (G.sealCast) { pushFx(G, 'label', '봉인 룬!', '#fff4b0', 0, 20); return 'hit'; } // drawing the star seal order is never "wrong"
  if (glanceDmg) damageEnemy(G, glanceDmg * GUARD_GLANCE, { spell, quality, noStatus: true });
  p.recover = Math.max(p.recover, WRONG_RECOVER);
  if (p.combo > 0) { p.combo = 0; G.emit('combo', 0); }
  G.stats.wrong++;
  pushFx(G, 'label', '틀린 룬', '#f88', 0, 20);
  return 'wrong';
}

function perform(G, spell, q, inkSpent) {
  const st = G.state, e = st.enemy, p = st.player, P = spell.params, ai = G.ai;
  switch (spell.role) {
    case 'attack':
      if (e.guard) return wrong(G, spell, q, spell.power);
      G.bolts.push({ t: P.travel, life: P.travel, spell, q, dmg: spell.power, mul: 1, combo: true });
      return 'hit';
    case 'ward':
      if (!threatForWard(G)) return wrong(G, spell);
      p.shield = { t: P.active, age: 0, parryWin: P.parry + G.mod('parry'), parry: P.parry + G.mod('parry'),
        cut: Math.min(0.97, P.cut + G.mod('cut')), spell, quality: q, used: false, ref: null };
      G.rule.onWard(spell);
      return 'block';
    case 'reflect':
      if (!threatForReflect(G)) return wrong(G, spell);
      p.reflect = { t: P.window, age: 0, window: P.window, perfect: P.perfect + G.mod('perfect'), spell, quality: q, used: false, ref: null };
      return 'reflect';
    case 'interrupt': {
      if (!(ai.move && ai.move.kind === 'channel' && e.intent)) return wrong(G, spell);
      const perfect = (e.channel || 0) >= 1 - TIMING.lateInterrupt;
      stagger(G, perfect ? P.perfectStagger : P.stagger);
      if (perfect) G.stats.perfectInterrupts++;
      G.stats.interrupts++;
      G.emit('interrupt', perfect);
      pushFx(G, 'label', perfect ? '완벽 끊기!' : '끊기!', '#fd6', 0, 30);
      G.kick(perfect ? 0.45 : 0.25, perfect ? 0.08 : 0.04, perfect ? 0.4 : 0, '#fd6');
      if (G.mod('interruptInk')) G.addInk(G.mod('interruptInk'));
      damageEnemy(G, spell.power, { spell, quality: q });
      bumpCombo(G);
      return perfect ? 'perfectInterrupt' : 'interrupt';
    }
    case 'break':
      if (!(e.guard || (ai.move && ai.move.kind === 'guard' && e.intent))) return wrong(G, spell);
      stagger(G, P.stagger);
      G.emit('guardBreak');
      G.stats.breaks++;
      pushFx(G, 'label', '관통!', '#fd6', 0, 30);
      G.kick(0.4, 0.07, 0.3, '#fd6');
      damageEnemy(G, spell.power, { spell, quality: q });
      e.vulnerable = P.vulnerable + G.mod('vuln');
      bumpCombo(G);
      return 'break';
    case 'burst': {
      if (e.guard) return wrong(G, spell, q, spell.power);
      const on = e.staggered > 0;
      const hits = P.hits + G.mod('burstHits');
      for (let i = 0; i < hits; i++) {
        G.bolts.push({ t: 0.1 + i * 0.08, life: 0.1, spell, q, dmg: spell.power, mul: on ? 1 : P.offMul, combo: i === 0, noStatus: i > 0 });
      }
      return on ? 'burst' : 'hit';
    }
    case 'curse':
      G.bolts.push({ t: P.delay, life: P.delay, spell, q, curse: true });
      return 'curse';
    case 'ult': {
      e.guard = false;
      G.stats.ults++;
      G.kick(0.9, 0.14, 1, '#ffffff');
      damageEnemy(G, spell.power * inkSpent / TIMING.inkMax, { spell, quality: q });
      if (st.enemy.hp > 0) stagger(G, 1.5);
      bumpCombo(G);
      return 'ult';
    }
    default: return 'wasted';
  }
}

/** Release of a recognised (or fizzled) gesture. echoed = arcane echo recast. Returns outcome or null. */
export function handleCast(G, g, echoed = false) {
  const st = G.state, p = st.player;
  if (!g || !g.shape) return fizzle(G, g && g.reason);
  if (!st.shapes.includes(g.shape)) return fizzle(G, FIZ.notLearned);
  if (p.recover > 0 && !echoed) return fizzle(G, FIZ.recover);
  const spell = G.spell(g.shape);
  if (!spell) return fizzle(G, FIZ.generic);
  const q = g.quality || 'good';
  let spent;
  if (spell.role === 'ult') {
    const need = p.maxInk * TIMING.ultInk / TIMING.inkMax;
    if (p.ink < need - 1e-6) { fizzle(G, FIZ.ultInk); G.emit('noInk', Math.ceil(need), Math.floor(p.ink), g.shape); return null; }
    spent = p.ink; p.ink = 0;
  } else {
    const cost = spell.ink * G.rule.costMul(spell, g) * (echoed ? (G.rule.p.costMul || 2) : 1);
    if (p.ink >= cost) { p.ink -= cost; spent = cost; } else if (G.rule.shortfall(cost)) spent = cost;
    else { fizzle(G, FIZ.noInk); G.emit('noInk', Math.ceil(cost), Math.floor(p.ink), g.shape); return null; }
  }
  G.stats.casts++;
  if (q === 'perfect') G.stats.perfectCasts++;
  G.sealCast = !!(st.sequence && g.shape === st.sequence[st.sequenceIndex]);
  if (st.sequence) G.sequenceStep(g.shape);
  const outcome = perform(G, spell, q, spent);
  G.sealCast = false;
  const rec = spell.params.recover * (G.rule.recoverMul ? G.rule.recoverMul(spell) : 1) * Math.max(0.3, 1 - G.mod('recover'));
  p.recover = Math.max(p.recover, rec);
  const last = { shape: spell.shape, role: spell.role, quality: q, outcome, t: st.time };
  st.lastCast = last;
  if (outcome === 'block' && p.shield) p.shield.ref = last;
  if (outcome === 'reflect' && p.reflect) p.reflect.ref = last;
  G.handsAnim(spell.role === 'ward' ? 'ward' : spell.role === 'reflect' ? 'reflect' : spell.role === 'ult' ? 'ult' : 'cast', 0.35);
  G.castFx(spell, outcome);
  G.emit('cast', spell, g, outcome);
  if (outcome !== 'wrong') G.rule.onCast(spell, g, outcome, echoed);
  return outcome;
}

/** Player timers: ink, ward/reflect windows, recovery, bolts in flight. dt = sim seconds. */
export function updatePlayer(G, dt) {
  const st = G.state, p = st.player;
  p.ink = Math.min(p.maxInk, p.ink + TIMING.inkRegen * Math.max(0.2, 1 + G.mod('regen')) * dt);
  if (p.recover > 0) p.recover = Math.max(0, p.recover - dt);
  const sh = p.shield;
  if (sh) {
    sh.age += dt; sh.t -= dt; sh.parry = Math.max(0, sh.parryWin - sh.age);
    if (sh.t <= 0) { if (!sh.used) { G.stats.wasted++; if (sh.ref) sh.ref.outcome = 'wasted'; } p.shield = null; }
  }
  const rf = p.reflect;
  if (rf) {
    rf.age += dt; rf.t -= dt;
    if (rf.t <= 0) { if (!rf.used) { G.stats.wasted++; if (rf.ref) rf.ref.outcome = 'wasted'; } p.reflect = null; }
  }
  const bs = G.bolts;
  for (let i = bs.length - 1; i >= 0; i--) {
    const b = bs[i];
    if (!b) continue; // a kill clears the list mid-loop
    b.t -= dt;
    if (b.t > 0) continue;
    bs.splice(i, 1);
    if (st.over || st.enemy.hp <= 0) continue;
    if (b.curse) {
      const s = b.spell, mul = b.q === 'faint' ? 0.7 : b.q === 'perfect' ? 1.3 : 1;
      applyStatus(st.enemy.statuses, 'curse', s.power * mul, s.params.dur + G.mod('curseDur'), { weak: s.params.weak, grow: G.rule.curseGrow || 0 });
      G.emit('status', 'curse', 'enemy');
      G.stats.hits++;
      continue;
    }
    const glance = st.enemy.guard ? GUARD_GLANCE : 1;
    damageEnemy(G, b.dmg, { spell: b.spell, quality: b.q, mul: b.mul * glance, noStatus: b.noStatus || glance < 1 });
    G.stats.hits++;
    if (b.combo && glance === 1) bumpCombo(G);
  }
}

export { applySpellStatus };
