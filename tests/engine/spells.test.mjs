// Every spell kind executes and damages per its params (contract.js semantics).
import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaGame, addEnemy, gest, scripted, cast, run } from './helpers.mjs';
import { sizeFactor, radiusFactor } from '../../src/js/core/caster.js';
import { SHAPES, KIND_OF } from '../../src/js/legacy-contract.js';

const ALL = SHAPES.slice();
const sf = sizeFactor(100);

function setup(over) {
  const A = arenaGame('light', { shapes: ALL });
  const inp = scripted();
  return Object.assign(A, { inp }, over || {});
}

test('size and quality multipliers', () => {
  assert.equal(sizeFactor(20), 0.8);
  assert.equal(sizeFactor(400), 1.25);
  assert.ok(radiusFactor(20) === 0.6 && Math.abs(radiusFactor(400) - 1.4) < 1e-9);
  const { game, G, p, inp } = setup();
  const e = addEnemy(G, p.x + 60, p.y);
  cast(game, inp, gest(G, 'tri', e.x, e.y, { quality: 'perfect' }));
  run(game, inp, 1);
  const perfect = 500 - e.hp;
  e.hp = 500;
  cast(game, inp, gest(G, 'tri', e.x, e.y, { quality: 'faint' }));
  run(game, inp, 1);
  const faint = 500 - e.hp;
  assert.equal(perfect, Math.round(12 * 1.3 * sf));
  assert.equal(faint, Math.round(12 * 0.7 * sf));
  e.hp = 500;
  const ink0 = p.ink;
  cast(game, inp, gest(G, 'tri', e.x, e.y, { size: 400 }));
  assert.ok(Math.abs(ink0 - p.ink - 14 * 1.25) < 0.5, 'cost × size factor');
  run(game, inp, 1);
  assert.equal(500 - e.hp, Math.round(12 * 1.25));
});

test('bolt aims at the enemy nearest the rune centre', () => {
  const { game, G, p, inp } = setup();
  const a = addEnemy(G, p.x + 50, p.y), b = addEnemy(G, p.x + 120, p.y - 60);
  cast(game, inp, gest(G, 'tri', b.x + 5, b.y));
  run(game, inp, 1.2);
  assert.equal(a.hp, 500);
  assert.equal(b.hp, 500 - Math.round(12 * sf));
});

test('slash hits along the drawn segment only', () => {
  const { game, G, p, inp } = setup();
  const on = addEnemy(G, p.x + 80, p.y), off = addEnemy(G, p.x + 80, p.y + 60);
  cast(game, inp, gest(G, 'line', p.x + 80, p.y - 3, { start: { x: p.x + 40, y: p.y - 3 }, end: { x: p.x + 120, y: p.y - 3 } }));
  run(game, inp, 0.2);
  assert.equal(on.hp, 500 - Math.round(10 * sf));
  assert.equal(off.hp, 500);
});

test('ward: self shield near the player, barrier elsewhere blocks shots', () => {
  const { game, G, p, inp } = setup();
  cast(game, inp, gest(G, 'circle', p.x + 5, p.y - 8));
  assert.ok(Math.abs(p.shield - 20 * sf) < 1e-6);
  assert.equal(G.world.obstacles.length, 0);
  cast(game, inp, gest(G, 'circle', p.x + 60, p.y));
  assert.equal(G.world.obstacles.length, 1);
  const bar = G.world.obstacles[0];
  assert.ok(bar.blocksShots && bar.blocksEnemies);
  // an enemy shot flying through the barrier dies there
  G.world.projectiles.push({ owner: 'enemy', x: p.x + 100, y: p.y, vx: -100, vy: 0, speed: 100, r: 3, dmg: 10, el: 'fire', life: 3, age: 0, pierce: 0, hitList: [], homing: 0, target: null, splash: 0, cast: null, src: null, vfx: 'eproj.fire', kind: 'eshot', dead: false, source: null });
  p.shield = 0;
  const hp = p.hp;
  run(game, inp, 1.5);
  assert.equal(p.hp, hp);
});

test('chain jumps between enemies with falloff', () => {
  const { game, G, p, inp } = setup();
  const es = [0, 1, 2, 3].map((i) => addEnemy(G, p.x + 60 + i * 40, p.y));
  cast(game, inp, gest(G, 'zig', es[0].x, es[0].y));
  const d = es.map((e) => 500 - e.hp);
  assert.deepEqual(d, [0, 1, 2, 3].map((k) => Math.max(1, Math.round(12 * sf * 0.85 ** k))));
});

test('trap arms then explodes when an enemy steps in', () => {
  const { game, G, p, inp } = setup();
  const e = addEnemy(G, p.x + 140, p.y, { speed: 40, ai: 'chaser', attacks: [] });
  cast(game, inp, gest(G, 'vee', p.x + 60, p.y));
  assert.equal(G.world.zones.filter((z) => z.type === 'trap').length, 1);
  run(game, inp, 3);
  assert.equal(e.hp, 500 - Math.round(30 * sf));
  assert.equal(G.world.zones.filter((z) => z.type === 'trap').length, 0, 'single trigger consumed');
});

test('pierce flies from the player along g.dir through every enemy', () => {
  const { game, G, p, inp } = setup();
  const a = addEnemy(G, p.x + 50, p.y - 6), b = addEnemy(G, p.x + 100, p.y - 6), c = addEnemy(G, p.x, p.y + 80);
  cast(game, inp, gest(G, 'arrow', p.x + 200, p.y + 100, { dir: { x: 1, y: 0 } }));
  run(game, inp, 1);
  assert.equal(a.hp, 500 - Math.round(18 * sf));
  assert.equal(b.hp, 500 - Math.round(18 * sf));
  assert.equal(c.hp, 500);
});

test('field ticks dps over its life with a size-scaled radius', () => {
  const { game, G, p, inp } = setup();
  const e = addEnemy(G, p.x + 80, p.y);
  cast(game, inp, gest(G, 'spiral', e.x, e.y, { size: 160 }));
  const z = G.world.zones.find((q) => q.type === 'field');
  assert.ok(Math.abs(z.radius - 36 * 1.4) < 1e-6);
  run(game, inp, 4.5);
  const dmg = 500 - e.hp;
  // 8 ticks × dps × 0.5 × power(1.25) = 10 × 4 × 1.25 = 50 (rounded per tick)
  assert.ok(dmg >= 44 && dmg <= 56, 'field damage ' + dmg);
});

test('ult needs 80% ink, uses all of it and hits the whole room', () => {
  const { game, G, p, inp } = setup();
  const near = addEnemy(G, p.x + 40, p.y), far = addEnemy(G, p.x + 300, p.y + 100);
  p.ink = 50;
  cast(game, inp, gest(G, 'star', p.x, p.y));
  assert.equal(near.hp, 500);
  p.ink = p.maxInk;
  cast(game, inp, gest(G, 'star', p.x, p.y));
  assert.ok(p.ink < 1);
  assert.equal(near.hp, 500 - Math.round(80 * sf));
  assert.equal(far.hp, 500 - Math.round(80 * sf));
});

test('fizzles cost no ink: failed shape, unknown rune, too little ink', () => {
  const A = arenaGame('light');
  const { game, G, p } = A, inp = scripted();
  const reasons = [];
  game.on('fizzle', (r) => reasons.push(r));
  const ink = p.ink;
  cast(game, inp, Object.assign(gest(G, null, p.x + 50, p.y), { quality: 'fail', reason: '모양이 애매해요' }));
  cast(game, inp, gest(G, 'spiral', p.x + 50, p.y));
  assert.ok(Math.abs(p.ink - ink) < 1);
  p.ink = 2;
  cast(game, inp, gest(G, 'tri', p.x + 50, p.y));
  assert.equal(reasons.length, 3);
  assert.equal(G.stats.fizzles, 3);
});

test('every kind is wired for every element (80 spells cast without throwing)', () => {
  for (const el of ['fire', 'ice', 'water', 'wind', 'earth', 'lightning', 'light', 'shadow', 'nature', 'arcane']) {
    const { game, G, p } = arenaGame(el, { shapes: ALL });
    const inp = scripted();
    addEnemy(G, p.x + 70, p.y); addEnemy(G, p.x + 100, p.y + 20);
    for (const s of SHAPES) {
      p.ink = p.maxInk; p.hp = p.maxHp;
      cast(game, inp, gest(G, s, p.x + 70, p.y));
      run(game, inp, 0.3);
      assert.ok(G.stats.casts > 0, el + '.' + s + ' ' + KIND_OF[s]);
    }
    run(game, inp, 3);
  }
});
