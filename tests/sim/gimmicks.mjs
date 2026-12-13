// Boss gimmick acceptance test on the real fight + gimmick + buff engine (no DOM).
// For every boss and every gimmick it can use (nine-fin: all of its phase ids):
//   1. it triggers in a normal fight, and every act follows its own telegraph
//      (banner + 'gim-warn' cue) by at least GIM_MIN_WARN seconds;
//   2. the intended answer beats it: forced from mid-fight, a player who answers
//      it fails at most 10% of the time, and one who ignores it does clearly worse
//      (fails >= 30 points more often, or loses >= 3 m more line).
//
//   node tests/sim/gimmicks.mjs [--n 40] [--seed 7]

import { FISH, ZONES } from '../../src/data/fish.js';
import { createFight, update, setState } from '../../src/js/fight.js';
import { createLoadout, createBuffEngine } from '../../src/js/buffs.js';
import { gimmickOf, startGim, gimBanner, GIMMICK_IDS, GIM_MIN_WARN } from '../../src/js/gimmicks.js';
import { playFight, DT } from './bot.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = Math.max(5, Number(arg('n', 40)) | 0);
let seed = ((Number(arg('seed', 7)) | 0) * 2654435761) >>> 0 || 1;
Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const fails = [];
const zoneOf = id => ZONES.find(z => z.id === id);
const bosses = FISH.filter(f => f.boss);
const idsOf = f => { const s = gimmickOf(f); return s ? [...new Set(s.phases.flatMap(p => p.ids))] : []; };

// ---------- 1. triggers, telegraphs first ----------
const covered = new Set();
for (const f of bosses) {
  const ids = idsOf(f);
  if (!ids.length) { fails.push(`${f.id}: boss without a gimmick`); continue; }
  const seen = new Set();
  for (let i = 0; i < 12; i++) {
    const r = playFight(f, zoneOf(f.zone), 'expert');
    let warnAt = null, warnId = null;
    for (const g of r.gims) {
      if (g.e === 'gim-warn') { warnAt = g.t; warnId = g.id; }
      if (g.e === 'gim-act') {
        if (warnAt === null || g.id !== warnId) fails.push(`${f.id}: ${g.id} acted at ${g.t.toFixed(2)}s without its telegraph`);
        else if (g.t - warnAt < GIM_MIN_WARN - DT * 1.5) fails.push(`${f.id}: ${g.id} telegraph only ${(g.t - warnAt).toFixed(2)}s`);
        seen.add(g.id); warnAt = null;
      }
    }
  }
  if (!seen.size) fails.push(`${f.id}: gimmick never triggered in 12 expert fights`);
  for (const id of seen) covered.add(id);
}
for (const id of GIMMICK_IDS) if (!covered.has(id)) fails.push(`gimmick ${id} never triggered in a natural fight`);

// ---------- 2. the answer beats it ----------
// band rider: how a player reels on any fish (and how the sim bots do): reel up to just
// under the top of the green, let go, reel again (ink: the float shows the same thing)
let rider = { h: true };
const keep = (F, band) => {
  const [lo, hi] = band || [F.tol.lo, F.tol.hi], U = hi - 3;
  rider.h = F.T < lo + 2 || (rider.h ? F.T < U : F.T < U - 8);
  return rider.h;
};
const g = F => F.gim;
const REACT_TICKS = Math.round(0.15 / DT); // 0.15 s reaction lag for both policies
// answer / wrong policies: (F, B) -> hold?  (they see what the screen shows: banner, phase, arc, band)
const POLICY = {
  leap: {
    answer: F => (g(F).st === 'act' ? g(F).t < g(F).len - 0.2 : keep(F)),
    wrong: F => (g(F).st === 'act' ? false : keep(F)),            // lets go in the air: slack landing
  },
  kelp: { answer: F => keep(F, F.band), wrong: F => keep(F, [F.tol.lo, F.tol.hi]) },
  ram: {
    answer: F => (g(F).st === 'act' || (g(F).st === 'warn' && g(F).t > g(F).def.warn - 0.3) ? false : keep(F)),
    wrong: F => keep(F),                                         // reels into the bumps
  },
  decoy: { answer: F => (g(F).st === 'act' ? true : keep(F)), wrong: F => (g(F).st === 'act' ? false : keep(F)) },
  ink: {
    answer: F => keep(F),                                        // the float sinks with tension
    wrong: (F, B, mem) => (g(F).st === 'act' ? mem.last : (mem.last = keep(F))), // gauge gone: keeps guessing
  },
  freeze: {
    answer: F => (g(F).st === 'act' || (g(F).st === 'warn' && g(F).t > g(F).def.warn - 0.4) ? false : keep(F)),
    wrong: F => (g(F).st === 'act' ? true : keep(F)),            // reels on the frozen reel
  },
  heat: { answer: F => keep(F, F.band), wrong: F => keep(F, [F.tol.lo, F.tol.hi]) },
  hypno: {
    answer: F => (g(F).st === 'act' ? !keep(F) : keep(F)),       // inverted controls
    wrong: F => keep(F),
  },
  blackhole: {
    answer: (F, B, mem) => { if (g(F).st === 'act' && !mem.used) { mem.used = true; B.use(1, F); } return keep(F); }, // 미끼 흔들기
    wrong: F => keep(F),
  },
};

function trial(f, id, policy) {
  const B = createBuffEngine(createLoadout());
  const F = createFight(f, B, { zone: zoneOf(f.zone) });
  F.D = F.Dmax * 0.5; F.T = (F.tol.lo + F.tol.hi) / 2; F.t = 10;
  setState(F, 'pull', 1e6);
  if (!startGim(F, id)) return { bad: true, why: 'did not start' };
  const D0 = F.D, mem = { last: true }, banners = [], lag = [];
  rider = { h: true };
  let after = null;
  while (!F.result && F.t < 40) {
    if (g(F).st !== 'idle') { const b = gimBanner(F); if (b) banners.push(g(F).st); }
    lag.push(!!policy(F, B, mem));                      // a human hand: decisions land REACT s later
    F.hold = lag.length > REACT_TICKS ? lag.shift() : F.hold;
    update(F, DT);
    if (g(F).st === 'idle' && after === null) after = F.t;
    if (after !== null && F.t - after > 1) break;
  }
  return { bad: !!F.result && F.result !== 'caught', result: F.result, dD: F.D - D0, warnBanner: banners.includes('warn') };
}

const rows = [];
for (const f of bosses) for (const id of idsOf(f)) {
  const P = POLICY[id];
  if (!P) { fails.push(`${id}: no answer policy in the test`); continue; }
  const run = pol => { const rs = Array.from({ length: N }, () => trial(f, id, pol)); return {
    fail: rs.filter(r => r.bad).length / N, dD: rs.reduce((a, r) => a + r.dD, 0) / N, banner: rs.every(r => r.warnBanner) }; };
  const A = run(P.answer), W = run(P.wrong);
  rows.push(`| ${f.zone} | ${f.id} | ${id} | ${Math.round(A.fail * 100)}% | ${A.dD.toFixed(1)} | ${Math.round(W.fail * 100)}% | ${W.dD.toFixed(1)} |`);
  if (!A.banner) fails.push(`${f.id}/${id}: no banner during the telegraph`);
  if (A.fail > 0.1) fails.push(`${f.id}/${id}: the intended answer still fails ${Math.round(A.fail * 100)}%`);
  if (!(W.fail - A.fail >= 0.3 || W.dD - A.dD >= 3)) fails.push(`${f.id}/${id}: ignoring it is not clearly worse (fail ${Math.round(W.fail * 100)}% vs ${Math.round(A.fail * 100)}%, line ${W.dD.toFixed(1)} vs ${A.dD.toFixed(1)} m)`);
}

console.log(['| 존 | 보스 | 기믹 | 정답 실패 | 정답 Δ거리 m | 무시 실패 | 무시 Δ거리 m |', '| --- | --- | --- | --- | --- | --- | --- |', ...rows].join('\n'));
if (fails.length) { console.log(`\nFAIL — ${fails.length} problem(s):`); for (const s of fails) console.log('  - ' + s); process.exit(1); }
console.log(`\ngimmicks: OK — ${bosses.length} bosses, ${GIMMICK_IDS.length} gimmicks, ${N} forced trials per policy`);
