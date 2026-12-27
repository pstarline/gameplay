// Rules of the v3 prototype (src/proto/sim.js + shapes.js). node --test tests/proto/
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadLevel, cast, endTurn, intentOf, enemies, mageOf, unitAt, tileAt } from '../../src/proto/sim.js';
import { actionOf, shapeOf, CELL } from '../../src/proto/shapes.js';
import { LEVELS } from '../../src/proto/levels.js';

const lv = (map, extra = {}) => loadLevel({ id: 0, inks: ['fire', 'water', 'zap'], map, ...extra });
const px = (x, y) => ({ x: 12 + (x + 0.5) * CELL, y: 24 + (y + 0.5) * CELL });
const line = (a, b, n = 8) => Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + (b.x - a.x) * i / n, y: a.y + (b.y - a.y) * i / n }));

test('every level loads with a mage and enemies, and telegraphs intents', () => {
  for (const L of LEVELS) {
    const s = loadLevel(L);
    assert.ok(mageOf(s), `L${L.id} mage`);
    assert.ok(enemies(s).length > 0, `L${L.id} enemies`);
  }
});

test('shove into another enemy: 충돌 hurts both', () => {
  const s = lv(['......', '......', '......', '..C..C', '......', '......', '......', '..M...']);
  const [a, b] = enemies(s);
  assert.ok(cast(s, { type: 'shove', id: a.id, dir: [1, 0], dist: 3 }));
  assert.equal(a.x, 4); assert.equal(a.hp, 2); assert.equal(b.hp, 2);
  assert.ok(s.stats.reacts['충돌!']);
});

test('a pushed charger keeps its direction: the telegraph moves with it', () => {
  const s = lv(['......', '......', '......', '..C...', '......', '......', '......', '..M...']);
  const c = enemies(s)[0];
  assert.deepEqual(intentOf(s, c).hit, [[2, 7]]);
  cast(s, { type: 'shove', id: c.id, dir: [1, 0], dist: 1 });
  assert.deepEqual(intentOf(s, c).hit, []);
  endTurn(s);
  assert.equal(mageOf(s).hp, 5, 'the charge missed');
});

test('zap on water shocks every connected wet enemy for double', () => {
  const s = lv(['......', '......', '.CAC..', '......', '......', '......', '......', '..M...'], { water: [[1, 2], [2, 2], [3, 2]] });
  cast(s, { type: 'bolt', ink: 'zap', dir: [0, -1] });
  assert.equal(enemies(s).length, 0);
  assert.ok(s.stats.reacts['감전!']);
});

test('fire on a bomber detonates it next to its friends; water defuses an armed one', () => {
  const s = lv(['......', '.CB...', '......', '......', '......', '......', '......', '..M...']);
  cast(s, { type: 'bolt', ink: 'fire', dir: [0, -1] });
  assert.ok(s.stats.reacts['유폭!']);
  assert.equal(enemies(s).length, 0, 'charger (3 hp) took the 3-damage blast');
  const t = lv(['......', '......', '......', '......', '......', '......', '.B....', '..M...']);
  const b = enemies(t)[0];
  assert.equal(b.armed, true);
  cast(t, { type: 'bolt', ink: 'water', dir: [-1, -1] });
  assert.equal(b.armed, false);
});

test('wet + fire = 증기 폭발; fire spreads along grass each round', () => {
  const s = lv(['gggggg', '......', '..C...', '......', '......', '......', '......', '..M...']);
  const c = enemies(s)[0];
  cast(s, { type: 'bolt', ink: 'water', dir: [0, -1] });
  assert.equal(c.wet, 2);
  cast(s, { type: 'bolt', ink: 'fire', dir: [0, -1] });
  assert.ok(s.stats.reacts['증기 폭발!']);
  const g = lv(['gggggg', '......', '....C.', '......', '......', '......', '......', '..M...']);
  cast(g, { type: 'wall', ink: 'fire', cells: [[0, 0]] });
  endTurn(g);
  assert.ok(tileAt(g, 1, 0).fire > 0, 'spread to the next grass');
});

test('줄기 only grows on empty cells', () => {
  const s = lv(['......', '......', '..C...', '......', '......', '......', '......', '..M...']);
  const a = actionOf(s, line(px(1, 2), px(4, 2)), 'fire', 12, 24);
  assert.equal(a.type, 'wall');
  assert.ok(!a.cells.some(([x, y]) => x === 2 && y === 2));
});

test('stroke grammar: start cell decides the spell', () => {
  const s = lv(['......', '......', '..C...', '......', '......', '......', '......', '..M...']);
  assert.equal(actionOf(s, line(px(2, 7), px(2, 4)), 'fire', 12, 24).type, 'bolt');
  const sh = actionOf(s, line(px(2, 2), px(4, 2)), 'fire', 12, 24);
  assert.equal(sh.type, 'shove'); assert.equal(sh.dist, 2);
  assert.equal(actionOf(s, line(px(0, 4), px(3, 4)), 'water', 12, 24).type, 'wall');
  const circle = Array.from({ length: 33 }, (_, i) => ({ x: px(3, 4).x + Math.cos(i / 32 * 6.4) * 30, y: px(3, 4).y + Math.sin(i / 32 * 6.4) * 30 }));
  assert.equal(shapeOf(circle), 'loop');
  assert.equal(actionOf(s, circle, 'fire', 12, 24).type, 'area');
});

test('survive levels end in a win after the turn limit', () => {
  const s = lv(['......', '......', '......', '......', '......', '......', '......', '..M...'], { goal: 'survive', limit: 2 });
  endTurn(s); assert.equal(s.over, null);
  endTurn(s); assert.equal(s.over, 'win');
});
