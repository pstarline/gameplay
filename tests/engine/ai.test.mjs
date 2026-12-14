// Every AI archetype attacks only after a telegraph ≥ its minimum (0.7 s floor 1, 0.5 s otherwise),
// and the 'telegraph' event fires at the start of each wind-up.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaGame, scripted, run, DATA } from './helpers.mjs';
import { makeEnemy } from '../../src/js/core/enemies.js';
import { DATA as REAL } from '../../src/data/index.js';

const ARCHETYPES = ['chaser', 'shooter', 'charger', 'bomber', 'summoner', 'tank', 'dasher', 'sniper', 'healer', 'splitter', 'turret', 'boss'];

function watch(data, id, floor) {
  const { game, G, p } = arenaGame('light', { data });
  G.floorNo = floor;
  const def = data.ENEMIES[id] || data.BOSSES[id];
  const e = makeEnemy(G, def, p.x + 90, p.y);
  G.world.enemies.push(e);
  if (e.boss) { G.boss = e; }
  const teles = new Map(), fired = [], hurts = [];
  game.on('telegraph', (en, atk) => teles.set(en.tele, { t: G.time, en, atk }));
  G.onAttackFired = (en, T) => fired.push({ en, T, t: G.time });
  game.on('hurt', () => hurts.push(G.time));
  const inp = scripted();
  // wander so ranged/charge AIs get lanes
  for (let i = 0; i < 20 * 60; i++) {
    const a = i / 90;
    inp.move.x = Math.cos(a) * 0.6; inp.move.y = Math.sin(a * 0.7) * 0.6;
    p.hp = p.maxHp;
    game.update(1 / 60, inp);
  }
  return { fired, teles, hurts, min: floor === 1 ? 0.7 : 0.5, G };
}

for (const [label, data] of [['fixtures', DATA], ['real data', REAL]]) {
  test(`all archetypes telegraph before attacking (${label})`, () => {
    const covered = new Set();
    const ids = [...Object.keys(data.ENEMIES), ...Object.keys(data.BOSSES)];
    for (const id of ids) {
      for (const floor of [1, 2]) {
        const { fired, teles, hurts, min, G } = watch(data, id, floor);
        const def = data.ENEMIES[id] || data.BOSSES[id];
        for (const f of fired) {
          assert.ok(teles.has(f.T), `${id}: attack without a telegraph event`);
          assert.ok(f.T.dur >= min - 1e-9 && f.T.t >= f.T.dur - 1e-9, `${id}: wind-up ${f.T.t.toFixed(2)} < ${min}`);
          assert.ok(f.T.dur >= (f.T.atk.telegraph || 0) - 1e-9);
          assert.ok(Math.abs(G.time - f.t) >= 0, '');
        }
        if (fired.length) covered.add(def.ai);
        // the player is only ever hurt by fired attacks (no untelegraphed contact damage)
        if (hurts.length) assert.ok(fired.length > 0, id + ' hurt without attacks');
        for (const h of hurts) assert.ok(fired.some((f) => f.t <= h + 1e-9), `${id}: hurt before any attack fired`);
      }
    }
    const want = ARCHETYPES.filter((a) => [...Object.values(data.ENEMIES), ...Object.values(data.BOSSES)].some((d) => d.ai === a && (d.attacks || []).some((x) => x.kind !== 'summon' || d.ai !== 'splitter')));
    for (const a of want) assert.ok(covered.has(a), 'archetype ' + a + ' never attacked');
  });
}

test('telegraphs shorter than the minimum are stretched (floor 1: 0.7 s, later: 0.5 s)', () => {
  for (const floor of [1, 3]) {
    const { game, G, p } = arenaGame('light');
    G.floorNo = floor;
    const def = { id: 'quick', element: 'none', hp: 99, speed: 0, r: 6, ai: 'turret', attacks: [{ kind: 'shot', telegraph: 0.1, dmg: 5, cd: 1, speed: 100, range: 200 }], sprite: 'x' };
    const e = makeEnemy(G, def, p.x + 60, p.y); G.world.enemies.push(e);
    const durs = [];
    G.onAttackFired = (en, T) => durs.push(T.t);
    run(game, scripted(), 6);
    assert.ok(durs.length >= 2);
    for (const d of durs) assert.ok(d >= (floor === 1 ? 0.7 : 0.5) - 1e-9, 'dur ' + d);
  }
});
