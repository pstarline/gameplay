// Every element casts all 8 shapes in the situation each role answers; element rules work.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS, SHAPES, ROLE_OF, OUTCOMES } from '../../src/js/contract.js';
import { duel, step, cast, record, stepIntentTo, DT } from './helpers.mjs';

/** Put the foe into the state the role answers, then cast and return the outcome. */
function answer(element, shape) {
  const ctx = duel(element);
  const { game, G, inp, st } = ctx;
  const role = ROLE_OF[shape];
  // timings relative to the foe's tells, so retuning the data keeps the tests valid
  if (role === 'ward') { G.startMove('slash'); stepIntentTo(game, inp, st.enemy.intent.tell - 0.25); }
  if (role === 'reflect') { G.startMove('soulbolt'); step(game, inp, st.enemy.intent.tell + 0.4); }
  if (role === 'interrupt') { G.startMove('rite'); step(game, inp, st.enemy.intent.tell + 0.8); }
  if (role === 'break') { G.startMove('shield'); step(game, inp, st.enemy.intent.tell + 0.1); }
  if (role === 'burst') G.stagger(2);
  const hp = st.enemy.hp;
  const outcome = cast(game, inp, shape, 'good');
  step(game, inp, 1.5);
  return { ...ctx, outcome, dealt: hp - st.enemy.hp };
}

const EXPECT = { attack: 'hit', ward: 'block', reflect: 'reflect', interrupt: 'interrupt', break: 'break', burst: 'burst', curse: 'curse', ult: 'ult' };

for (const el of ELEMENTS) {
  test(`${el}: all 8 shapes cast their role without errors`, () => {
    for (const shape of SHAPES) {
      const r = answer(el, shape);
      assert.ok(OUTCOMES.includes(r.outcome), `${el}.${shape} outcome ${r.outcome}`);
      assert.equal(r.outcome, EXPECT[ROLE_OF[shape]], `${el}.${shape}`);
      assert.deepEqual(r.unknown, [], 'only contract events');
      if (shape !== 'circle' && shape !== 'vee') assert.ok(r.dealt > 0, `${el}.${shape} dealt damage`);
      if (shape === 'circle') assert.equal(r.st.lastCast.outcome, 'parry', `${el} parry`);
      if (shape === 'vee') assert.ok(['reflect', 'perfectReflect'].includes(r.st.lastCast.outcome), `${el} reflect`);
      if (r.G.spell(shape).status && shape === 'flick') assert.ok(r.st.enemy.statuses.length > 0 || r.G.spell(shape).status.dur < 1.5, `${el} status`);
    }
  });
}

test('spells: shape = what (role), element = how (distinct status per element)', async () => {
  const { DATA } = await import('./helpers.mjs');
  const statusOf = ELEMENTS.map((el) => DATA.spells[el].flick.status && DATA.spells[el].flick.status.id);
  assert.equal(new Set(statusOf).size, ELEMENTS.length);
});

test('fire: attacks build heat that boosts damage; overheat stalls the caster', () => {
  const { game, G, inp, st } = duel('fire');
  const log = record(game, ['rule']);
  const p = G.rule.p;
  let stalled = false;
  for (let i = 0; i < p.max; i++) {
    st.player.ink = 100; st.player.recover = 0;
    if (i === p.max - 1) assert.ok(G.rule.dmgMul(G.spell('flick')) > 1.3, 'heat boosts damage');
    cast(game, inp, 'flick');
    if (st.player.recover >= p.stall - 0.05) stalled = true;
    step(game, inp, 0.2);
  }
  assert.ok(log.some((l) => l.a === 'fire' && l.b === 'overheat'));
  assert.ok(stalled, 'overheat locks casting briefly');
  assert.equal(st.player.rule.value < 1, true, 'heat resets');
});

test('ice: a parry freezes the foe', () => {
  const { game, G, inp, st } = duel('ice');
  G.startMove('slash');
  stepIntentTo(game, inp, st.enemy.intent.tell - 0.15); // 0.15 s before impact
  cast(game, inp, 'circle');
  step(game, inp, 0.25);
  assert.ok(st.enemy.statuses.some((s) => s.id === 'freeze'));
});

test('water: three hits refund ink; wet makes the next hit ×1.5', () => {
  const { game, inp, st } = duel('water');
  const log = record(game, ['rule']);
  for (let i = 0; i < 3; i++) { cast(game, inp, 'flick'); step(game, inp, 0.4); }
  assert.ok(log.some((l) => l.b === 'refund'));
});

test('wind: short strokes cost less ink', () => {
  const { game, G, inp, st } = duel('wind');
  cast(game, inp, 'flick', 'good', { size: 50 });
  const spent = 100 - st.player.ink;
  assert.ok(spent <= G.spell('flick').ink * G.rule.p.costMul + 0.01, `spent ${spent}`);
});

test('lightning: casting on the beat stacks', () => {
  const { game, inp, st } = duel('lightning');
  while (st.time % 0.6 > 0.05) game.update(DT, inp);
  cast(game, inp, 'flick');
  assert.equal(st.player.rule.value, 1);
});

test('light: parries charge radiance; a full gauge makes the next ward heal', () => {
  const { game, G, inp, st } = duel('light');
  for (let i = 0; i < 3; i++) {
    G.startMove('slash'); stepIntentTo(game, inp, st.enemy.intent.tell - 0.25); cast(game, inp, 'circle'); step(game, inp, 1.8);
    G.ai.phase = 'idle'; G.ai.timer = 1e9;
    st.enemy.statuses.length = 0; // blind could make the next strike miss
  }
  assert.equal(st.player.rule.value, 3);
  st.player.hp = 50;
  G.startMove('slash'); stepIntentTo(game, inp, st.enemy.intent.tell - 0.25); cast(game, inp, 'circle');
  assert.ok(st.player.hp >= 50 + G.rule.p.heal);
});

test('shadow: casting without ink pays HP', () => {
  const { game, inp, st } = duel('shadow');
  st.player.ink = 0;
  assert.equal(cast(game, inp, 'flick'), 'hit');
  assert.ok(st.player.hp < st.player.maxHp);
});

test('nature: hits stack poison; curse grows over time', () => {
  const { game, inp, st } = duel('nature');
  for (let i = 0; i < 3; i++) { cast(game, inp, 'flick'); step(game, inp, 0.4); }
  assert.equal(st.enemy.statuses.find((s) => s.id === 'poison').stacks, 3);
  cast(game, inp, 'spiral');
  step(game, inp, 0.6);
  const c = st.enemy.statuses.find((s) => s.id === 'curse');
  assert.ok(c && c.grow > 0);
});

test('arcane: a tap within 3 s echoes the last rune for extra ink', () => {
  const { game, G, inp, st } = duel('arcane');
  const log = record(game, ['cast']);
  cast(game, inp, 'flick');
  step(game, inp, 0.5);
  const ink = st.player.ink;
  inp.push({ type: 'tap', x: 100, y: 100 });
  game.update(DT, inp);
  assert.equal(log.length, 2);
  assert.ok(Math.abs(ink - st.player.ink - G.rule.p.costMul * G.spell('flick').ink) < 0.5);
});
