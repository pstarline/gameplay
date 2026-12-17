// 룬 캐스터 — analytic balance model ("spreadsheet in code"). Design team.
// Pure functions over src/data; validate.mjs asserts targets, `node tests/data/model.mjs` prints tables.
// Every constant is a documented assumption (docs/design/balance-notes.md §2).
import { DATA } from '../../src/data/index.js';
import { ELEMENTS, SHAPES, QUALITY_MUL } from '../../src/js/legacy-contract.js';

export const REF = {
  hp: 100, ink: 100, regen: 14,
  cycle: 1.6,            // s per cast for a decent player (draw ~0.5 s real + aim/move/dodge)
  fizzle: 0.05,          // fraction of attempts that fizzle (time lost, no ink)
  quality: { perfect: 0.25, good: 0.55, faint: 0.15 },
  cluster: 40,           // group-of-5 scenario: enemies within a 40 px radius blob
  enemyDps: 1.2,         // incoming DPS of one floor-1 enemy (CC value = dps × seconds prevented)
  targetDps: 8,          // damage/s the player deals to a cursed/wet target (amp value)
  starCost: 85,          // ult spends all ink at ≥ 80
  bossUptime: 0.6,       // fraction of boss-fight time spent casting at the boss
};
const QMUL = REF.quality.perfect * QUALITY_MUL.perfect + REF.quality.good * QUALITY_MUL.good + REF.quality.faint * QUALITY_MUL.faint;
// Probability a decent player draws each shape under the 120 px short-stroke limit (wind rule).
const P_SHORT = { tri: 0.8, line: 0.6, circle: 0.1, zig: 0.5, vee: 0.8, arrow: 0.6, spiral: 0.1, star: 0 };

export const USAGE = {
  single: { tri: 0.30, line: 0.10, circle: 0.15, zig: 0.10, vee: 0.08, arrow: 0.20, spiral: 0.07 },
  group: { tri: 0.10, line: 0.20, circle: 0.15, zig: 0.15, vee: 0.12, arrow: 0.15, spiral: 0.13 },
  starterSingle: { tri: 0.55, line: 0.25, circle: 0.20 },
  starterGroup: { tri: 0.30, line: 0.50, circle: 0.20 },
};

const areaHits = (r) => 1 + 4 * Math.min(1, (r / REF.cluster) ** 2) * 0.8;
const CC = { stun: 1, freeze: 1, shock: 1, root: 0.5 };

/** Expected status value per target hit → {dmg, surv}. */
function statusValue(s, el) {
  const ch = s.chance ?? 1;
  const P = DATA.ELEMENT_DATA.nature.params;
  switch (s.id) {
    case 'burn': return { dmg: ch * s.power * Math.min(s.dur, 2 * REF.cycle), surv: 0 };
    case 'poison': return { dmg: ch * s.power * s.dur * (el === 'nature' ? 1 : 0.8), surv: 0 };
    case 'curse': case 'wet': return { dmg: ch * (s.power - 1) * s.dur * REF.targetDps * 0.5, surv: 0 };
    case 'chill': return { dmg: 0, surv: ch * s.power * 0.6 * s.dur * REF.enemyDps };
    case 'blind': return { dmg: 0, surv: ch * s.power * s.dur * REF.enemyDps };
    case 'push': return { dmg: 0, surv: ch * (s.power / 100) * REF.enemyDps };
    case 'oil': return { dmg: ch * 6, surv: 0 };
    default: return { dmg: 0, surv: ch * (CC[s.id] || 0) * s.dur * REF.enemyDps };
  }
  void P;
}

/** Rule-dependent multipliers and extras for one element. */
export function ruleMods(el, scenario) {
  const P = DATA.ELEMENT_DATA[el].params;
  const m = { dmg: 1, cycle: REF.cycle, costMul: () => 1, refund: 0, survPerCast: 0, survPer30: 0, extraInk: 0, chainBonus: 0, growth: false, poison: 0, killHeal: 0, echo: false };
  const group = scenario === 'group';
  switch (el) {
    case 'fire': m.dmg = 1 + P.dmgPerHeat * 4.5; m.survPerCast = -P.overheatSelfDmg * REF.hp / P.maxHeat; break;
    case 'ice': m.survPerCast = (REF.quality.perfect * P.freezeDur + REF.quality.good * P.chillSlow * 0.6 * P.chillDur) * REF.enemyDps * (group ? 2 : 1); break;
    case 'water': m.dmg = 1 + (P.wetAmp - 1) * (group ? 0.5 : 0.8); m.refund = (P.refundInk / P.refundHits) * 0.75; break;
    case 'wind': m.cycle = REF.cycle * 0.8; m.costMul = (shape) => 1 - (1 - P.shortCostMul) * P_SHORT[shape]; m.survPerCast = (P.pushPx / 100) * REF.enemyDps * (group ? 2 : 1); break;
    case 'earth': m.survPerCast = 2; m.dmg = 1.03; break;
    case 'lightning': m.dmg = 1 + P.dmgPerStack * 1.0; m.chainBonus = P.chainPerStack * 0.5; break;
    case 'light': m.survPer30 = 1.5 * P.heal * REF.hp; break;
    case 'shadow': m.extraInk = 64; m.survPer30 = -16; m.killHeal = P.killHeal * REF.hp; break;
    case 'nature': m.growth = true; m.poison = P.poisonPerHit * P.poisonDps * P.poisonDur; break;
    case 'arcane': m.echo = true; break;
    default: break;
  }
  return m;
}

/** Expected {dmg, surv, cost} of one cast of `spell` in `scenario` ('single'|'group'), upgrade mult `up`. */
export function castValue(spell, scenario, up = 1) {
  const group = scenario === 'group';
  const el = spell.element;
  const m = ruleMods(el, scenario);
  const p = spell.p;
  let hits = 1; let dmg = 0; let surv = 0;
  const mag = (x) => (x || 0) * up;
  switch (spell.kind) {
    case 'bolt': {
      const n = p.count || 1; const splash = group && p.splash ? (areaHits(p.splash) - 1) : 0;
      dmg = mag(p.dmg) * (n + splash); hits = n + splash; break;
    }
    case 'slash': {
      hits = group ? 1 + 4 * Math.min(0.9, 0.25 + p.width / 50) * Math.min(1, p.maxLen / 100) : 1;
      const re = 1 + (p.linger || 0) / 0.5 * 0.5;
      dmg = mag(p.dmg) * hits * re; break;
    }
    case 'chain': {
      const jumps = p.jumps + m.chainBonus; let sum = 0;
      const n = group ? Math.min(jumps, 4) : 0;
      for (let k = 0; k <= n; k++) sum += p.falloff ** Math.min(k, jumps);
      hits = n + 1; dmg = mag(p.dmg) * sum; break;
    }
    case 'trap': {
      const trig = Math.min(p.triggers, 1 + (p.triggers - 1) * 0.6);
      hits = (group ? areaHits(p.radius) * 0.7 : 0.6) * trig;
      dmg = mag(p.dmg) * hits;
      if (p.summon) dmg += mag(p.summon.dmg) * p.summon.rate * p.summon.life * 0.6;
      if (m.growth) dmg *= 1.2;
      break;
    }
    case 'pierce': {
      hits = group ? Math.min((p.pierce || 0) + 1, 1 + 4 * Math.min(0.9, 0.2 + p.width / 40)) : 1;
      dmg = mag(p.dmg) * hits; break;
    }
    case 'field': {
      const stay = Math.min(0.95, 0.55 + Math.min(0.3, (p.pull || 0) / 200) + (p.slow || 0) * 0.2);
      hits = group ? areaHits(p.radius) * 0.8 : 1;
      let life = p.life;
      if (m.growth && life > 4) life += (life - 4) * 0.5;
      dmg = mag(p.dps) * life * stay * hits;
      hits *= Math.max(1, p.life / 2);
      if (p.hps) surv += p.hps * REF.hp * p.life * 0.6;
      break;
    }
    case 'ward': {
      surv += mag(p.shield) * 0.7 + mag(p.heal) * REF.hp;
      if (p.barrier) surv += p.dur * REF.enemyDps * 0.3 * (group ? 2 : 1);
      if (p.reflect) surv += p.reflect * p.dur * REF.enemyDps * 0.4 * (group ? 2 : 1);
      if (p.stopTime) surv += p.stopTime * REF.enemyDps * (group ? 2.5 : 1);
      if (p.summon) surv += p.summon.hp * 0.4;
      if (p.thorns) dmg += p.thorns * (group ? 2 : 1);
      if (p.push) surv += (p.push / 100) * REF.enemyDps * 2;
      hits = p.thorns ? (group ? 2 : 1) : 0;
      break;
    }
    case 'ult': {
      hits = group ? (p.radius ? areaHits(p.radius) : 5) : 1;
      dmg = mag(p.dmg) * hits;
      if (p.summon) dmg += mag(p.summon.dmg) * p.summon.rate * p.summon.life * 0.6;
      if (p.heal) surv += p.heal * REF.hp;
      if (p.freeze) surv += p.freeze * REF.enemyDps * hits;
      if (p.stopTime) surv += p.stopTime * REF.enemyDps * hits;
      if (p.push) surv += (p.push / 100) * REF.enemyDps * hits;
      break;
    }
    default: break;
  }
  const targets = spell.kind === 'chain' || spell.kind === 'field' ? Math.min(hits, group ? 5 : 1) : Math.min(hits, group ? 5 : 1.5);
  for (const s of spell.status || []) {
    const v = statusValue(s, el); dmg += v.dmg * targets; surv += v.surv * targets;
  }
  if (m.poison && hits > 0) dmg += m.poison * Math.min(hits, 6);
  if (p.lifesteal) surv += p.lifesteal * dmg;
  if (p.push && spell.kind !== 'ward' && spell.kind !== 'ult') surv += (p.push / 100) * REF.enemyDps * targets;
  dmg *= m.dmg * QMUL;
  surv += m.survPerCast;
  const cost = spell.kind === 'ult' ? REF.starCost : Math.max(1, spell.cost * m.costMul(spell.shape) - (hits > 0 ? m.refund : 0));
  return { dmg, surv, cost, hits };
}

/** Kit = spells of `el` with shapes in `shapes`; usage weights renormalised. */
function kit(el, usage, shapes) {
  const ws = Object.entries(usage).filter(([s]) => shapes.includes(s));
  const tot = ws.reduce((a, [, w]) => a + w, 0);
  return ws.map(([s, w]) => ({ spell: DATA.SPELL_BY_ID[`${el}.${s}`], w: w / tot }));
}

/** Sustained scenario over T seconds. Returns {dmg, dps, dpi (damage per ink), surv, casts}. */
export function sustained(el, scenario, { T = 30, shapes = SHAPES, up = 1, star = shapes.includes('star') } = {}) {
  const usage = scenario === 'single' ? (shapes.length <= 3 ? USAGE.starterSingle : USAGE.single)
    : (shapes.length <= 3 ? USAGE.starterGroup : USAGE.group);
  const m = ruleMods(el, scenario);
  let cost = 0; let dmg = 0; let surv = 0;
  for (const { spell, w } of kit(el, usage, shapes)) {
    const v = castValue(spell, scenario, up); cost += w * v.cost; dmg += w * v.dmg; surv += w * v.surv;
  }
  let ink = REF.ink + REF.regen * T + m.extraInk;
  let totalDmg = 0; let totalSurv = 0; let casts = 0; let time = T;
  if (star) {
    const u = castValue(DATA.SPELL_BY_ID[`${el}.star`], scenario, up);
    totalDmg += u.dmg; totalSurv += u.surv; ink -= REF.starCost; time -= m.cycle; casts += 1;
  }
  const cap = (time / m.cycle) * (1 - REF.fizzle);
  const n = Math.min(cap, ink / cost);
  casts += n; totalDmg += n * dmg; totalSurv += n * surv + m.survPer30 * (T / 30);
  if (m.killHeal) totalSurv += m.killHeal * Math.min(8, totalDmg / 45); // kills capped by enemies present
  const inkUsed = REF.ink + REF.regen * T + m.extraInk - Math.max(0, ink - n * cost);
  return { dmg: totalDmg, dps: totalDmg / T, dpi: totalDmg / inkUsed, surv: totalSurv, casts };
}

/** Burst: first 5 s from full ink, single target. Arcane echo recasts the best bolt for ×2 ink. */
export function burst(el, { shapes = SHAPES, up = 1 } = {}) {
  const T = 5; const m = ruleMods(el, 'single');
  const best = shapes.filter((s) => !['star', 'circle', 'vee', 'spiral'].includes(s))
    .map((s) => castValue(DATA.SPELL_BY_ID[`${el}.${s}`], 'single', up))
    .sort((x, y) => y.dmg / y.cost - x.dmg / x.cost)[0];
  let ink = REF.ink + REF.regen * T + m.extraInk;
  const cap = Math.floor(T / m.cycle * (1 - REF.fizzle) + 0.5);
  let dmg = 0;
  for (let i = 0; i < cap && ink >= best.cost; i++) {
    dmg += best.dmg; ink -= best.cost;
    if (m.echo && ink >= best.cost * DATA.ELEMENT_DATA.arcane.params.echoCostMul) { dmg += best.dmg; ink -= best.cost * 2; }
  }
  return { dmg, dps: dmg / T };
}

const W = { single: 0.3, group: 0.3, burst: 0.1, surv: 0.3 };

/** Per-element metrics and composite score (geometric, normalised to the mean). */
export function balanceTable({ shapes = SHAPES, up = 1 } = {}) {
  const rows = ELEMENTS.map((el) => {
    const s = sustained(el, 'single', { shapes, up });
    const g = sustained(el, 'group', { shapes, up });
    const b = burst(el, { shapes, up });
    const surv = REF.hp + (s.surv + g.surv) / 2; // kit EHP on top of the base HP pool
    return { el, single: s.dps, group: g.dps, dpiSingle: s.dpi, dpiGroup: g.dpi, burst: b.dps, surv };
  });
  const mean = (k) => rows.reduce((a, r) => a + r[k], 0) / rows.length;
  const means = { single: mean('single'), group: mean('group'), burst: mean('burst'), surv: mean('surv') };
  for (const r of rows) {
    r.score = Object.entries(W).reduce((acc, [k, w]) => acc * (Math.max(1, r[k]) / means[k]) ** w, 1);
  }
  const ms = rows.reduce((a, r) => a + r.score, 0) / rows.length;
  for (const r of rows) r.rel = r.score / ms;
  return { rows, means };
}

/** Number of good bolts (tri) of `el` to kill `hp`, including the element rule. */
export function boltsToKill(el, hp, up = 1) {
  const sp = DATA.SPELL_BY_ID[`${el}.tri`]; const P = DATA.ELEMENT_DATA[el].params;
  let left = hp; let n = 0; let heat = 0;
  while (left > 0 && n < 20) {
    let d = sp.p.dmg * up * (sp.p.count || 1);
    if (el === 'fire') d *= 1 + P.dmgPerHeat * heat;
    if (el === 'water' && n > 0) d *= P.wetAmp;
    if (el === 'nature') d += n * P.poisonDps * REF.cycle; // stacks ticking between casts
    for (const s of sp.status || []) if (s.id === 'burn' && n > 0) d += s.power * REF.cycle;
    left -= d; n += 1; heat += 1;
  }
  return n;
}

/** Incoming DPS of one enemy that the player never dodges. */
export function enemyDps(def) {
  const HIT = { melee: 0.5, charge: 0.5, shot: 0.6, spread: 0.25, slam: 0.5, beam: 0.6, nova: 0.7, summon: 0 };
  let dps = 0;
  for (const a of def.attacks) {
    if (a.kind === 'nova' && a.cd >= 99) { dps += a.dmg * HIT.nova / 10; continue; } // self-destruct, ~10 s life
    const per = a.dmg * (a.count && a.kind !== 'nova' ? a.count : 1) * HIT[a.kind];
    dps += per / (a.cd + a.telegraph);
  }
  return dps;
}

export const ALIVE = { 1: 3, 2: 3.5, 3: 4 };

/** Seconds a never-dodging player survives on floor f (weighted roster × typical alive count). */
export function floorDeathTime(f) {
  const fl = DATA.FLOORS[f - 1];
  let tw = 0; let sum = 0;
  for (const id of fl.enemies) { const w = fl.weights[id] || 1; tw += w; sum += w * enemyDps(DATA.ENEMIES[id]); }
  return REF.hp / ((sum / tw) * ALIVE[f]);
}

export const FLOOR_KIT = {
  1: { shapes: ['tri', 'line', 'circle', 'zig'], up: 1.1 },
  2: { shapes: ['tri', 'line', 'circle', 'zig', 'vee', 'arrow', 'star'], up: 1.3 },
  3: { shapes: SHAPES, up: 1.5 },
};

/** Boss fight length (s) for each element. */
export function bossTimes() {
  return DATA.FLOORS.map((fl) => {
    const boss = DATA.BOSSES[fl.boss];
    const per = Object.fromEntries(ELEMENTS.map((el) => {
      const s = sustained(el, 'single', { T: 60, ...FLOOR_KIT[fl.id], star: false });
      return [el, boss.hp / (s.dps * REF.bossUptime)];
    }));
    const mean = Object.values(per).reduce((a, b) => a + b, 0) / ELEMENTS.length;
    return { boss: fl.boss, hp: boss.hp, mean, per };
  });
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (isMain) {
  const f = (x, d = 1) => x.toFixed(d).padStart(6);
  for (const [label, opts] of [['FULL KIT (floor 3, up ×1.5)', { up: 1.5 }], ['STARTER KIT (tri/line/circle)', { shapes: ['tri', 'line', 'circle'] }]]) {
    const { rows } = balanceTable(opts);
    console.log(`\n${label}\nel          single  group  dpi1  dpiG  burst   surv  score`);
    for (const r of rows) console.log(r.el.padEnd(10), f(r.single), f(r.group), f(r.dpiSingle, 2), f(r.dpiGroup, 2), f(r.burst), f(r.surv), f(r.rel, 2));
  }
  console.log('\nfloor death time (never dodge):', [1, 2, 3].map((x) => floorDeathTime(x).toFixed(1)).join(' / '));
  for (const b of bossTimes()) console.log(`boss ${b.boss} hp ${b.hp}: mean ${b.mean.toFixed(0)} s;`, Object.entries(b.per).map(([e, t]) => `${e} ${t.toFixed(0)}`).join(' '));
}
