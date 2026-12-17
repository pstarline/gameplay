// The 10 element rules (GDD §4), driven by ELEMENT_DATA[el].params with GDD defaults.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaGame, addEnemy, gest, scripted, cast, run, DT } from './helpers.mjs';
import { sizeFactor } from '../../src/js/core/caster.js';
import { SHAPES } from '../../src/js/legacy-contract.js';

const sf = sizeFactor(100);
const g0 = (el) => { const A = arenaGame(el, { shapes: SHAPES.slice() }); A.inp = scripted(); return A; };

test('fire: heat +3%/cast, overheat at 10 costs 10% max HP and resets', () => {
  const { game, G, p, inp } = g0('fire');
  const e = addEnemy(G, p.x + 60, p.y);
  for (let i = 0; i < 5; i++) { p.ink = 100; cast(game, inp, gest(G, 'zig', e.x, e.y)); }
  assert.equal(G.rule.heat, 5);
  e.hp = 500;
  cast(game, inp, gest(G, 'zig', e.x, e.y));
  assert.equal(500 - e.hp, Math.round(12 * sf * 1.15));
  const hp = p.hp;
  for (let i = 0; i < 4; i++) { p.ink = 100; cast(game, inp, gest(G, 'zig', e.x, e.y)); }
  assert.equal(G.rule.heat, 0);
  assert.equal(hp - p.hp, 10);
  G.rule.heat = 5; run(game, inp, 3.5);
  assert.ok(G.rule.heat < 5 && G.rule.heat > 3, 'decays 1/s after 2 s idle');
});

test('ice: perfect freezes, good chills', () => {
  const { game, G, p, inp } = g0('ice');
  const a = addEnemy(G, p.x + 60, p.y), b = addEnemy(G, p.x + 60, p.y + 70);
  cast(game, inp, gest(G, 'zig', a.x, a.y, { quality: 'perfect' }));
  cast(game, inp, gest(G, 'zig', b.x, b.y, { quality: 'good' }));
  assert.ok(a.st.freeze.on && Math.abs(a.st.freeze.t - 1.2) < 0.05);
  assert.ok(b.st.chill.on && b.st.chill.p === 0.4);
});

test('water: hits wet, next spell ×1.5, 3 landed casts refund 15 ink', () => {
  const { game, G, p, inp } = g0('water');
  const e = addEnemy(G, p.x + 60, p.y);
  cast(game, inp, gest(G, 'zig', e.x, e.y));
  assert.ok(e.st.wet.on);
  const first = 500 - e.hp;
  cast(game, inp, gest(G, 'zig', e.x, e.y));
  assert.equal(500 - e.hp - first, Math.round(12 * sf * 1.5));
  p.ink = 50;
  cast(game, inp, gest(G, 'zig', e.x, e.y));
  assert.ok(Math.abs(p.ink - (50 - 22 * sf + 15)) < 0.5, 'refund after 3 consecutive hits: ' + p.ink);
});

test('wind: short strokes cost −40%, hits push along the stroke', () => {
  const { game, G, p, inp } = g0('wind');
  const e = addEnemy(G, p.x + 60, p.y);
  p.ink = 100;
  cast(game, inp, gest(G, 'zig', e.x, e.y, { length: 80, start: { x: e.x, y: e.y - 20 }, end: { x: e.x, y: e.y + 20 } }));
  assert.ok(Math.abs(100 - p.ink - 22 * sf * 0.6) < 0.3);
  const y0 = e.y;
  run(game, inp, 0.5);
  assert.ok(e.y - y0 > 10, 'pushed down along the stroke dir');
  p.ink = 100;
  cast(game, inp, gest(G, 'zig', e.x, e.y, { length: 200 }));
  assert.ok(Math.abs(100 - p.ink - 22 * sf) < 0.3);
});

test('earth: casts leave rock walls that block enemy shots', () => {
  const { game, G, p, inp } = g0('earth');
  addEnemy(G, p.x + 80, p.y);
  cast(game, inp, gest(G, 'tri', p.x + 60, p.y));
  const rocks = G.world.obstacles.filter((o) => o.type === 'rock');
  assert.equal(rocks.length, 1);
  assert.ok(rocks[0].blocksShots && rocks[0].blocksEnemies);
  const big = G.world.obstacles.length;
  cast(game, inp, gest(G, 'line', p.x + 60, p.y + 40, { start: { x: p.x + 30, y: p.y + 40 }, end: { x: p.x + 110, y: p.y + 40 }, size: 160 }));
  assert.equal(G.world.obstacles.length, big + 3);
  assert.ok(G.world.obstacles[big].life > rocks[0].life, 'bigger rune → longer life');
});

test('lightning: on-beat casts stack (+10%, +1 chain), off-beat resets', () => {
  const { game, G, p, inp } = g0('lightning');
  const es = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => addEnemy(G, p.x + 50 + i * 30, p.y));
  const toBeat = () => { const k = 0.6; const ph = G.rtime % k; G.rtime += k - ph; };
  toBeat(); cast(game, inp, gest(G, 'zig', es[0].x, es[0].y));
  toBeat(); p.ink = 100; cast(game, inp, gest(G, 'zig', es[0].x, es[0].y));
  assert.equal(G.rule.stacks, 2);
  for (const e of es) e.hp = 500;
  toBeat(); p.ink = 100; cast(game, inp, gest(G, 'zig', es[0].x, es[0].y));
  assert.equal(G.rule.stacks, 3);
  assert.equal(es.filter((e) => e.hp < 500).length, 1 + 3 + 3, 'jumps 3 + 3 stacks');
  assert.equal(500 - es[0].hp, Math.round(12 * sf * 1.3));
  G.rtime = Math.floor(G.rtime / 0.6) * 0.6 + 0.3;
  p.ink = 100; cast(game, inp, gest(G, 'zig', es[0].x, es[0].y));
  assert.equal(G.rule.stacks, 0);
  assert.ok(game.state.beat >= 0 && game.state.beat <= 1);
});

test('light: 5 unhit casts charge radiance; next ward heals 20% and cleanses; hurt resets', () => {
  const { game, G, p, inp } = g0('light');
  const e = addEnemy(G, p.x + 60, p.y);
  for (let i = 0; i < 5; i++) { p.ink = 100; cast(game, inp, gest(G, 'zig', e.x, e.y)); }
  assert.equal(G.rule.charge, 5);
  p.hp = 50; p.st = { chill: { on: true, t: 3, p: 0.5, n: 0, acc: 0 } };
  cast(game, inp, gest(G, 'circle', p.x + 60, p.y));
  assert.equal(p.hp, 70);
  assert.equal(p.st.chill.on, false);
  assert.equal(G.rule.charge, 0);
  cast(game, inp, gest(G, 'zig', e.x, e.y));
  G.rule.onHurt(G, 5);
  assert.equal(G.rule.charge, 0);
});

test('shadow: missing ink is paid with HP (1 per 4 ink); kills heal 3% max HP', () => {
  const { game, G, p, inp } = g0('shadow');
  const e = addEnemy(G, p.x + 60, p.y, { hp: 5 });
  p.ink = 2;
  const need = 22 * sf;
  cast(game, inp, gest(G, 'zig', p.x + 200, p.y + 100));
  assert.ok(p.ink < 1);
  assert.equal(100 - p.hp, Math.ceil((need - 2) / 4));
  const hp = p.hp;
  p.ink = 100;
  cast(game, inp, gest(G, 'zig', e.x, e.y));
  assert.ok(e.dead);
  assert.equal(p.hp, hp + 3);
});

test('nature: traps/fields grow to +50% after 4 s; hits stack poison', () => {
  const { game, G, p, inp } = g0('nature');
  const e = addEnemy(G, p.x + 60, p.y);
  for (let i = 0; i < 3; i++) { p.ink = 100; cast(game, inp, gest(G, 'zig', e.x, e.y)); }
  assert.equal(e.st.poison.n, 3);
  const z = { type: 'field', age: 0 };
  assert.equal(G.rule.zonePower(G, z), 1);
  z.age = 2; assert.equal(G.rule.zonePower(G, z), 1.25);
  z.age = 6; assert.equal(G.rule.zonePower(G, z), 1.5);
  assert.equal(G.rule.zonePower(G, { type: 'slash', age: 9 }), 1);
});

test('arcane: a tap within 3 s recasts the last rune at the same spot for ×2 ink', () => {
  const { game, G, p, inp } = g0('arcane');
  const e = addEnemy(G, p.x + 60, p.y);
  cast(game, inp, gest(G, 'zig', e.x, e.y));
  const hp1 = e.hp, ink = p.ink;
  inp.q.push({ type: 'tap', x: 10, y: 10 }); game.update(DT, inp);
  assert.ok(e.hp < hp1, 'echo hit');
  assert.ok(Math.abs(ink - p.ink - 22 * sf * 2) < 0.5);
  run(game, inp, 3.2);
  const hp2 = e.hp;
  inp.q.push({ type: 'tap', x: 10, y: 10 }); game.update(DT, inp);
  assert.equal(e.hp, hp2, 'window expired');
});

test('rule HUD state is exposed for every element', () => {
  for (const el of ['fire', 'ice', 'water', 'wind', 'earth', 'lightning', 'light', 'shadow', 'nature', 'arcane']) {
    const { game } = g0(el);
    game.update(DT, scripted());
    const r = game.state.rule;
    assert.equal(typeof r.name, 'string');
    assert.ok(typeof r.value === 'number' && typeof r.max === 'number' && typeof r.label === 'string', el);
  }
});
