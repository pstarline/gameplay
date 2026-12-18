// Apprentice (easy) mode: opts.easy softens foes, adds a revive, and survives a checkpoint round-trip.
import test from 'node:test';
import assert from 'node:assert/strict';
import { DATA } from '../../src/data/index.js';
import { createGame } from '../../src/js/duel/index.js';

const boot = (easy) => { const g = createGame({ data: DATA, element: 'fire', seed: 1, mode: 'run', easy }); for (let i = 0; i < 60; i++) g.update(1 / 30); return g; };

test('easy mode lowers foe HP and grants a revive', () => {
  const normal = boot(false), easy = boot(true);
  assert.ok(easy.state.enemy.hp < normal.state.enemy.hp);
  assert.equal(easy._G.mod('revive'), 1);
  assert.equal(normal._G.mod('revive'), 0);
});

test('easy mode is kept in the checkpoint', () => {
  const cp = boot(true).checkpoint();
  assert.equal(cp.easy, true);
  const g = createGame({ data: DATA, element: 'fire', seed: 1, mode: 'run', checkpoint: cp });
  assert.equal(g._G.easy, true);
});
