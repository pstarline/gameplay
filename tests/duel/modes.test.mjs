// M2 modes: tutorial (scripted, cannot kill), daily (date seed, fixed element, deterministic), ascension mods,
// achievements data, feel values (state.fx), boss intro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS } from '../../src/js/contract.js';
import { createGame, dailySeed, dailyElement } from '../../src/js/duel/index.js';
import { simDuel } from '../../src/js/duel/balance.mjs';
import { DATA, scripted, gesture, step } from './helpers.mjs';

function tutorial() {
  const game = createGame({ data: DATA, element: 'water', mode: 'tutorial', seed: 3 });
  const inp = scripted();
  const steps = [];
  game.on('tutorial', (i) => steps.push(i));
  game.update(0.01, inp);
  return { game, inp, st: game.state, G: game._G, steps };
}
const castNow = (game, inp, shape) => { inp.push({ type: 'cast', g: gesture(shape) }); game.update(0.01, inp); };
/** Wait until the golem's intent has `left` seconds to impact (or the channel bar is past `bar`). */
function waitIntent(game, inp, kind, pred, max = 15) {
  const st = game.state;
  for (let t = 0; t < max; t += 0.01) {
    const it = st.enemy.intent;
    if (it && it.kind === kind && pred(it)) return true;
    game.update(0.01, inp);
  }
  return false;
}

test('tutorial: flick → circle → vee → line → free exchange, in order; golem never kills', () => {
  const { game, inp, st, steps } = tutorial();
  assert.equal(st.enemy.id, 'training_golem');
  assert.deepEqual(st.shapes, ['flick', 'circle', 'vee', 'line']);
  assert.equal(st.tutorial.step, 0);
  assert.equal(st.tutorial.expect, 'flick');
  assert.ok(st.tutorial.text.length > 0 && st.tutorial.text.length <= 40);
  // step 0: the golem stands open; two flicks
  step(game, inp, 2);
  assert.equal(st.enemy.intent, null, 'golem waits during the attack lesson');
  castNow(game, inp, 'flick'); step(game, inp, 0.5);
  castNow(game, inp, 'flick'); step(game, inp, 0.5);
  assert.equal(st.tutorial.step, 1);
  assert.equal(st.tutorial.expect, 'circle');
  // a wrong answer only shows advice
  assert.ok(waitIntent(game, inp, 'strike', (it) => it.dur - it.t < 0.25));
  castNow(game, inp, 'vee');
  assert.ok(st.tutorial.advice);
  // let the punch land: the player cannot drop to 0
  st.player.hp = 2;
  step(game, inp, 0.5);
  assert.ok(st.player.hp >= 1 && !st.over);
  // answer the next punch
  assert.ok(waitIntent(game, inp, 'strike', (it) => it.dur - it.t < 0.25));
  st.player.recover = 0;
  castNow(game, inp, 'circle'); step(game, inp, 0.5);
  assert.equal(st.tutorial.step, 2);
  assert.ok(waitIntent(game, inp, 'missile', () => true));
  step(game, inp, st.enemy.intent.tell - 0.05);
  castNow(game, inp, 'vee'); step(game, inp, 1.5);
  assert.equal(st.tutorial.step, 3);
  assert.ok(waitIntent(game, inp, 'channel', () => st.enemy.channel > 0.3));
  castNow(game, inp, 'line'); step(game, inp, 0.5);
  assert.equal(st.tutorial.step, 4);
  assert.equal(st.tutorial.expect, null);
  assert.ok(st.enemy.hp > 0, 'golem survives the lessons');
  // free exchange: knock it down
  for (let i = 0; i < 200 && !st.over; i++) { st.player.ink = 100; st.player.recover = 0; if (!st.enemy.guard) castNow(game, inp, 'flick'); step(game, inp, 0.3); }
  assert.equal(st.over, 'victory');
  assert.equal(st.tutorial.done, true);
  assert.equal(game.stats.mode, 'tutorial');
  assert.equal(game.stats.win, true);
  assert.deepEqual(steps, [0, 1, 2, 3, 4, 5]);
});

test('daily: seed from the local date, fixed element, same run for everyone', () => {
  assert.equal(dailySeed(new Date(2026, 11, 18)), 20261218);
  assert.ok(ELEMENTS.includes(dailyElement(20261218)));
  const seen = new Set();
  for (let d = 1; d <= 60; d++) seen.add(dailyElement(dailySeed(new Date(2026, 0, d))));
  assert.ok(seen.size >= 8, 'daily elements vary across days');
  const a = createGame({ data: DATA, mode: 'daily', date: new Date(2026, 11, 18), element: 'fire' });
  assert.equal(a.state.seed, 20261218);
  assert.equal(a.state.element, dailyElement(20261218), 'the element comes from the seed, not the option');
  assert.equal(a.state.mode, 'daily');
  assert.deepEqual(a.state.daily, { seed: 20261218, element: a.state.element });
  const r1 = simDuel({ element: 'fire', profile: 'decent', seed: 20261218, mode: 'daily', maxTime: 300 });
  const r2 = simDuel({ element: 'ice', profile: 'decent', seed: 20261218, mode: 'daily', maxTime: 300 });
  assert.deepEqual(JSON.parse(JSON.stringify(r1.stats)), JSON.parse(JSON.stringify(r2.stats)), 'deterministic');
  assert.equal(r1.stats.mode, 'daily');
  const cp = a.checkpoint();
  const b = createGame({ data: DATA, mode: 'run', checkpoint: cp });
  assert.equal(b.state.mode, 'daily');
  assert.equal(b.state.element, a.state.element);
});

test('ascension: levels stack and each modifier reaches the engine', () => {
  assert.equal(DATA.ascension.length, 6);
  const g0 = createGame({ data: DATA, element: 'fire', mode: 'run', seed: 1 });
  const g5 = createGame({ data: DATA, element: 'fire', mode: 'run', seed: 1, ascension: 5 });
  assert.equal(g5.state.ascension, 5);
  assert.ok(Math.abs(g5.state.enemy.maxHp - Math.round(g0.state.enemy.maxHp * (1 + DATA.ascension[1].mods.foeHp))) <= 1, 'asc 1: foe HP up');
  g0._G.startMove('slash'); g5._G.startMove('slash');
  assert.ok(Math.abs(g5.state.enemy.intent.tell - g0.state.enemy.intent.tell * 0.9) < 1e-9, 'asc 2: tells 10% faster');
  assert.ok(g5._G.mod('floorHeal') < 0 && g5._G.mod('healMul') < 0, 'asc 3: less healing');
  assert.ok(g5._G.ai.weights.fake > 0 && !(g0._G.ai.weights.fake > 0), 'asc 4: floor-1 feints');
  g0.state.player.ink = 0; g5.state.player.ink = 0;
  const idle = { drawing: false, poll: () => [] };
  g0._G.ai.phase = 'idle'; g0._G.ai.timer = 1e9; g5._G.ai.phase = 'idle'; g5._G.ai.timer = 1e9;
  g0.update(0.05, idle); g5.update(0.05, idle);
  for (let i = 0; i < 20; i++) { g0.update(0.05, idle); g5.update(0.05, idle); }
  assert.ok(Math.abs(g5.state.player.ink / g0.state.player.ink - 0.85) < 0.02, 'asc 5: ink regen −15%');
  const g2 = createGame({ data: DATA, element: 'fire', mode: 'run', seed: 1, ascension: 2 });
  assert.equal(g2._G.mod('healMul'), 0, 'level 3 not active at ascension 2');
  assert.equal(createGame({ data: DATA, element: 'fire', ascension: 99 }).state.ascension, 5, 'clamped');
  const cp = g5.checkpoint();
  assert.equal(createGame({ data: DATA, checkpoint: cp }).state.ascension, 5, 'checkpoint keeps the level');
});

test('ascension 5 is harder than 0 for the same bot', () => {
  let w0 = 0, w5 = 0;
  for (let i = 1; i <= 8; i++) {
    w0 += simDuel({ element: 'water', profile: 'decent', seed: i, mode: 'run' }).stats.duelsWon;
    w5 += simDuel({ element: 'water', profile: 'decent', seed: i, mode: 'run', ascension: 5 }).stats.duelsWon;
  }
  assert.ok(w5 < w0, `duels won asc0 ${w0} vs asc5 ${w5}`);
});

test('achievements: ≥ 20, null-safe, unlock from run stats and records', () => {
  const A = DATA.achievements;
  assert.ok(A.length >= 20);
  const byId = Object.fromEntries(A.map((a) => [a.id, a]));
  for (const a of A) assert.equal(a.test(undefined, undefined), false, a.id);
  const r = simDuel({ element: 'water', profile: 'expert', seed: 1, mode: 'run' });
  assert.equal(r.win, true);
  const s = r.stats;
  assert.equal(s.win, true);
  assert.equal(s.mode, 'run');
  assert.ok(byId.first_win.test({}, s) && byId.crypt.test({}, s) && byId.tower.test({}, s));
  assert.ok(byId.ult.test({}, s) === s.ults >= 1);
  assert.equal(byId.daily.test({}, s), false);
  assert.ok(byId.runs_10.test({ runs: 10 }, null));
  assert.ok(byId.elements_all.test({ perElement: Object.fromEntries(ELEMENTS.map((e) => [e, { runs: 1, wins: 1 }])) }, null));
  assert.ok(byId.daily_win.test({ daily: { date: '2026-12-18', result: 'victory' } }, null));
  assert.ok(byId.asc_5.test({}, { ...s, ascension: 5 }));
});

test('feel: state.fx shake/hitstop rise on a parry and decay; boss intro fires with Korean text', () => {
  const game = createGame({ data: DATA, element: 'ice', mode: 'm1', seed: 1, foe: 'crypt_spider' });
  const inp = scripted();
  const intro = [];
  game.on('bossIntro', (f) => intro.push(f.id));
  game.update(0.01, inp);
  assert.deepEqual(intro, ['crypt_spider']);
  assert.ok(/[가-힣]/.test(game.state.intro.intro));
  const st = game.state, G = game._G;
  G.ai.phase = 'idle'; G.ai.timer = 1e9;
  G.startMove('bite');
  step(game, inp, st.enemy.intent.tell - 0.2);
  castNow(game, inp, 'circle');
  let peak = { shake: 0, hitstop: 0 };
  for (let i = 0; i < 40; i++) { game.update(0.01, inp); peak = { shake: Math.max(peak.shake, st.fx.shake), hitstop: Math.max(peak.hitstop, st.fx.hitstop) }; }
  assert.ok(peak.shake > 0.2 && peak.hitstop > 0.05, JSON.stringify(peak));
  step(game, inp, 1);
  assert.equal(st.fx.hitstop, 0);
  assert.ok(st.fx.shake < 0.05);
});
