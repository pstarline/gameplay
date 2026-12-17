// Rendering never throws: missing sprites → placeholders, throwing VFX, null art in run/practice modes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../../src/js/core/game.js';
import { arenaGame, addEnemy, gest, scripted, cast, run, stubCtx, stubArt, DT } from './helpers.mjs';
import { DATA as REAL } from '../../src/data/index.js';
import { SHAPES } from '../../src/js/legacy-contract.js';
import { applyStatus } from '../../src/js/core/statuses.js';

function busyFrame(art) {
  const { game, G, p } = arenaGame('nature', { data: REAL, art, shapes: SHAPES.slice() });
  G.mode = 'run';
  const inp = scripted();
  const e = addEnemy(G, p.x + 50, p.y, { attacks: [{ kind: 'shot', telegraph: 1, dmg: 1, cd: 1, speed: 80, range: 200 }] });
  applyStatus(G, e, 'burn', 2, 5); applyStatus(G, e, 'wet', 1.5, 5);
  for (const s of SHAPES) { p.ink = 100; cast(game, inp, gest(G, s, e.x, e.y)); }
  G.fog = [{ x: 200, y: 20, w: 80, h: 60 }];
  run(game, inp, 0.5);
  return { game, G };
}

test('render with full art stub draws tiles, sprites, vfx and statuses', () => {
  const art = stubArt(true);
  const { game } = busyFrame(art);
  const ctx = stubCtx();
  game.render(ctx);
  assert.ok(art.calls.tile > 300 && art.calls.sprite >= 2 && art.calls.vfx > 0 && art.calls.status >= 1, JSON.stringify(art.calls));
  assert.ok(ctx.counts.save === ctx.counts.restore);
});

test('render survives missing sprites, throwing vfx and null art', () => {
  for (const art of [stubArt(false), stubArt(true, true), null]) {
    const { game } = busyFrame(art);
    const ctx = stubCtx();
    assert.doesNotThrow(() => game.render(ctx));
    assert.ok(ctx.counts.fillRect > 50);
  }
});

test('sim mode with null art: render is a no-op; practice mode renders the dummy room', () => {
  const sim = createGame({ data: REAL, element: 'ice', mode: 'sim', seed: 1 });
  const ctx = stubCtx();
  sim.render(ctx);
  assert.equal(Object.keys(ctx.counts).length, 0);
  const pr = createGame({ data: REAL, element: 'ice', mode: 'practice', seed: 1, art: stubArt(true) });
  for (let i = 0; i < 60; i++) pr.update(DT, scripted());
  pr.render(ctx);
  assert.equal(pr.world.enemies.length, 3);
  assert.ok(pr.world.enemies.every((e) => e.dummy));
  assert.equal(pr.state.shapes.length, 8);
});

test('juice: hit-stop on hits, damage numbers, reduceMotion disables shake', () => {
  for (const rm of [false, true]) {
    const { game, G, p } = arenaGame('fire');
    G.reduceMotion = rm;
    const inp = scripted();
    const e = addEnemy(G, p.x + 40, p.y);
    cast(game, inp, gest(G, 'line', e.x, e.y - 3, { quality: 'perfect', start: { x: e.x - 30, y: e.y - 3 }, end: { x: e.x + 30, y: e.y - 3 } }));
    assert.ok(G.juice.hitstop >= 0.04 && G.juice.hitstop <= 0.12);
    assert.ok(G.world.numbers.list.some((n) => n.active && n.crit));
    assert.ok(e.flash > 0);
    if (rm) assert.equal(G.world.camera.shake, 0); else assert.ok(G.world.camera.shake > 0);
    assert.equal(game.state.timeScale, 0, 'world frozen during hit-stop');
  }
});

test('focus: drawing slows world time to 0.3× and drains focus; empty focus → full speed', () => {
  const { game, p } = arenaGame('fire');
  const inp = scripted();
  inp.drawing = true;
  game.update(DT, inp);
  assert.equal(game.state.timeScale, 0.3);
  run(game, inp, 3.1);
  assert.equal(p.focus, 0);
  game.update(DT, inp);
  assert.equal(game.state.timeScale, 1);
  inp.drawing = false;
  run(game, inp, 1);
  assert.ok(Math.abs(p.focus - 0.6) < 0.05);
});

test('player: 70 px/s, dodge roll i-frames 0.25 s and 1.2 s cooldown, hurt i-frames 0.6 s', () => {
  const { game, G, p } = arenaGame('fire');
  const inp = scripted();
  const x0 = p.x;
  inp.move.x = 1;
  run(game, inp, 1);
  assert.ok(Math.abs(p.x - x0 - 70) < 2, 'moved ' + (p.x - x0));
  inp.move.x = 0;
  inp.q.push({ type: 'dodge' }); game.update(DT, inp);
  assert.ok(p.dodgeT > 0 && p.dodgeCd > 1.1);
  const hp = p.hp;
  G.world.projectiles.length = 0;
  inp.q.push({ type: 'dodge' }); game.update(DT, inp);
  assert.ok(p.dodgeCd < 1.2 && p.dodgeCd > 1.1, 'second dodge ignored during cooldown');
  run(game, inp, 1.3);
  assert.equal(game.state.dodgeCd, 0);
  assert.equal(p.hp, hp);
});
