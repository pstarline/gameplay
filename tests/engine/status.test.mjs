// Statuses (contract semantics), data-driven reactions, sub-element combos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaGame, addEnemy, gest, scripted, cast, run, DT } from './helpers.mjs';
import { applyStatus, speedMul, canAct, missChance, damageTakenMul } from '../../src/js/core/statuses.js';
import { damageEnemy } from '../../src/js/core/combat.js';
import { STATUSES, SHAPES } from '../../src/js/legacy-contract.js';

test('every contract status applies, emits and expires', () => {
  const { game, G, p } = arenaGame('light');
  const seen = [];
  game.on('status', (t, id) => seen.push(id));
  for (const id of STATUSES) {
    const e = addEnemy(G, p.x + 80, p.y);
    assert.ok(applyStatus(G, e, id, null, 0.5), id);
  }
  assert.ok(STATUSES.filter((s) => s !== 'push').every((s) => seen.includes(s)));
  run(game, scripted(), 1.2);
  for (const e of G.world.enemies) for (const k in e.st || {}) assert.equal(e.st[k].on, false, k + ' expired');
});

test('burn and poison tick damage; poison stacks to max', () => {
  const { game, G, p } = arenaGame('light');
  const e = addEnemy(G, p.x + 80, p.y);
  applyStatus(G, e, 'burn', 4, 2);
  run(game, scripted(), 2.1);
  assert.equal(500 - e.hp, 8);
  const f = addEnemy(G, p.x + 80, p.y + 40);
  for (let i = 0; i < 9; i++) applyStatus(G, f, 'poison', 1, 5, { max: 6 });
  assert.equal(f.st.poison.n, 6);
  run(game, scripted(), 1.05);
  assert.equal(500 - f.hp, 6 * 1 * 0.5 * 2);
});

test('chill/freeze/stun/root/blind/curse/oil modify behaviour', () => {
  const { G, p } = arenaGame('light');
  const e = addEnemy(G, p.x + 80, p.y);
  applyStatus(G, e, 'chill', 0.4, 2); assert.ok(Math.abs(speedMul(e) - 0.6) < 1e-9);
  applyStatus(G, e, 'root', 0, 1); assert.equal(speedMul(e), 0); assert.equal(canAct(e), true);
  applyStatus(G, e, 'freeze', 0, 1); assert.equal(canAct(e), false);
  const s = addEnemy(G, p.x + 80, p.y + 30);
  applyStatus(G, s, 'shock', 0.4, 2); assert.equal(canAct(s), false, 'shock stuns');
  applyStatus(G, s, 'blind', 0.5, 2); assert.equal(missChance(s), 0.5);
  applyStatus(G, s, 'curse', 1.3, 2); assert.equal(damageTakenMul(s), 1.3);
  s.st.stun.on = false;
  const hp = s.hp; damageEnemy(G, s, 10, 'light', {}); assert.equal(hp - s.hp, 13);
  const x0 = s.x; applyStatus(G, s, 'push', 30, 0, { dirx: 1, diry: 0 }); assert.ok(s.kx > 0 && s.x === x0);
});

test('freeze/stun interrupt a telegraph', () => {
  const { game, G, p } = arenaGame('light');
  const e = addEnemy(G, p.x + 20, p.y, { attacks: [{ kind: 'melee', telegraph: 1, dmg: 5, cd: 2, range: 20 }], ai: 'chaser', speed: 30 });
  e.cds[0] = 0;
  run(game, scripted(), 0.3);
  assert.ok(e.tele, 'winding up');
  applyStatus(G, e, 'freeze', 0, 1);
  assert.equal(e.tele, null);
});

test('reactions are data-driven (wet + lightning ×2 and stun) and emit events', () => {
  const { game, G, p } = arenaGame('light');
  const e = addEnemy(G, p.x + 80, p.y);
  const evs = [];
  game.on('reaction', (id, x, y) => evs.push(id));
  applyStatus(G, e, 'wet', 1.0, 4);
  damageEnemy(G, e, 10, 'lightning', {});
  assert.equal(500 - e.hp, 20);
  assert.deepEqual(evs, ['electrocute']);
  assert.ok(e.st.stun.on && !e.st.wet.on);
  // AoE reaction: oil + fire explodes around the target
  const a = addEnemy(G, p.x + 200, p.y), b = addEnemy(G, p.x + 220, p.y);
  applyStatus(G, a, 'oil', 0, 4);
  damageEnemy(G, a, 10, 'fire', {});
  assert.equal(500 - a.hp, 15);
  assert.equal(500 - b.hp, 20);
  // spread reaction keeps the status and copies it
  const c = addEnemy(G, p.x + 300, p.y + 60), d = addEnemy(G, p.x + 320, p.y + 60);
  applyStatus(G, c, 'burn', 3, 3);
  damageEnemy(G, c, 10, 'wind', {});
  assert.ok(c.st.burn.on && d.st && d.st.burn.on);
});

test('combo: main rune then a sub rune within 1 s and 80 px fires the COMBOS spell', () => {
  const { game, G, p } = arenaGame('fire', { sub: 'wind', shapes: SHAPES.slice() });
  const inp = scripted();
  const e = addEnemy(G, p.x + 80, p.y);
  const combos = [];
  game.on('combo', (id) => combos.push(id));
  cast(game, inp, gest(G, 'tri', e.x, e.y));
  cast(game, inp, gest(G, 'spiral', e.x + 20, e.y));
  assert.deepEqual(combos, ['firestorm']);
  assert.ok(G.world.zones.some((z) => z.vfx === 'combo.firestorm'));
  // outside the window: plain main cast, no combo
  run(game, inp, 1.2);
  cast(game, inp, gest(G, 'tri', e.x, e.y));
  run(game, inp, 1.2);
  cast(game, inp, gest(G, 'spiral', e.x, e.y));
  assert.equal(combos.length, 1);
  // too far apart
  run(game, inp, 1.2);
  cast(game, inp, gest(G, 'tri', e.x, e.y));
  cast(game, inp, gest(G, 'spiral', e.x + 150, e.y + 60));
  assert.equal(combos.length, 1);
  // explicit g.element (extension) casts the sub spell directly
  const n = G.stats.casts;
  p.ink = p.maxInk;
  cast(game, inp, Object.assign(gest(G, 'tri', e.x, e.y), { element: 'wind' }));
  assert.equal(G.stats.casts, n + 1);
});
