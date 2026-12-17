// Headless 'sim' runs: a scripted bot completes floor 1 without exceptions for all 10 elements.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS, EVENTS } from '../../src/js/legacy-contract.js';
import { runSim } from './bot.mjs';
import { DATA } from './fixtures.mjs';
import { DATA as REAL } from '../../src/data/index.js';

for (const [label, data, skill] of [['fixtures', DATA, 'decent'], ['real data', REAL, 'expert']]) {
  test(`bot clears floor 1 for every element (${label}, ${skill})`, () => {
    for (const el of ELEMENTS) {
      const seen = new Set();
      const r = runSim({
        data, element: el, skill, seed: 3, untilFloor: 1, maxTime: 900,
        onFrame(game, t) { if (t === 0) for (const ev of EVENTS) game.on(ev, () => seen.add(ev)); },
      });
      assert.equal(r.result, 'floor', `${el}: ${r.result} at ${r.game.state.floor}-${r.game.state.room} hp ${r.game.state.hp}`);
      assert.ok(r.stats.kills > 10 && r.stats.rooms >= 6, el);
      for (const ev of ['cast', 'hit', 'kill', 'telegraph', 'roomClear', 'reward', 'bossStart', 'bossPhase', 'floorClear']) assert.ok(seen.has(ev), `${el}: no '${ev}' event`);
    }
  });
}

test('sim runs are deterministic for a seed', () => {
  const a = runSim({ data: DATA, element: 'fire', skill: 'decent', seed: 11, maxTime: 60 });
  const b = runSim({ data: DATA, element: 'fire', skill: 'decent', seed: 11, maxTime: 60 });
  assert.deepEqual(a.stats, b.stats);
});

test('game state matches the contract shape', () => {
  const r = runSim({ data: REAL, element: 'lightning', skill: 'decent', seed: 4, maxTime: 20 });
  const s = r.game.state;
  for (const k of ['hp', 'maxHp', 'ink', 'maxInk', 'focus', 'maxFocus', 'floor', 'room', 'roomsPerFloor', 'element', 'sub', 'shapes', 'rule', 'combo', 'statuses', 'boss', 'beat', 'timeScale', 'dodgeCd', 'pendingReward', 'twist', 'sequence', 'fog']) assert.ok(k in s, k);
  for (const k of ['time', 'casts', 'perfect', 'good', 'faint', 'fizzles', 'accuracy', 'kills', 'damageTaken', 'bestCombo', 'rooms', 'floor']) assert.equal(typeof r.game.stats[k], 'number', k);
  assert.ok(s.beat >= 0 && s.beat <= 1);
  assert.ok(Array.isArray(r.game.world.enemies) && r.game.world.player);
});
