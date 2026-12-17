// Boss phases and twists: inkfog rects, mirror flag, sequence shield.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaGame, gest, scripted, cast, run, DT, DATA } from './helpers.mjs';
import { makeEnemy } from '../../src/js/core/enemies.js';
import { onEnemySpawned } from '../../src/js/core/run.js';
import { DRAW_X0 } from '../../src/js/core/twists.js';
import { VIEW_W, VIEW_H, SHAPES } from '../../src/js/legacy-contract.js';
import { DATA as REAL } from '../../src/data/index.js';

function bossGame(id, data) {
  const A = arenaGame('light', { data: data || DATA, shapes: SHAPES.slice() });
  const def = (data || DATA).BOSSES[id];
  const b = makeEnemy(A.G, def, A.p.x + 120, A.p.y);
  A.G.world.enemies.push(b);
  const evs = [];
  A.game.on('bossStart', () => evs.push('start'));
  A.game.on('bossPhase', (n, tw) => evs.push('phase' + n + ':' + tw));
  onEnemySpawned(A.G, b);
  A.b = b; A.evs = evs; A.inp = scripted();
  return A;
}

function coverage(rects) {
  let a = 0;
  for (const r of rects) {
    assert.ok(r.x >= DRAW_X0 - 1e-6 && r.x + r.w <= VIEW_W + 1e-6 && r.y >= -1e-6 && r.y + r.h <= VIEW_H + 1e-6, 'inside draw area');
    a += r.w * r.h;
  }
  return a / ((VIEW_W - DRAW_X0) * VIEW_H);
}

for (const [label, data] of [['fixtures', DATA], ['real data', REAL]]) {
  test(`inkfog: fog covers 30–45% of the draw area and moves every ≤ 4 s (${label})`, () => {
    const { game, G, b, inp, evs } = bossGame('crypt_spider', data);
    b.hp = b.maxHp * 0.5;
    game.update(DT, inp);
    assert.equal(game.state.twist, 'inkfog');
    assert.ok(evs.includes('start') && evs.some((e) => e.startsWith('phase2')));
    const f1 = game.state.fog.map((r) => ({ ...r }));
    const c = coverage(f1);
    assert.ok(c >= 0.3 && c <= 0.45, 'coverage ' + c);
    run(game, inp, 4.1);
    assert.notDeepEqual(game.state.fog, f1);
    assert.ok(coverage(game.state.fog) >= 0.3);
  });

  test(`mirror: state.twist becomes 'mirror' in phase 2 (${label})`, () => {
    const { game, b, inp } = bossGame('mirror_librarian', data);
    game.update(DT, inp);
    assert.equal(game.state.twist, null);
    b.hp = b.maxHp * 0.55;
    run(game, inp, 2);
    assert.equal(game.state.twist, 'mirror');
  });

  test(`sequence: shield breaks only for the shown order; wrong shape resets (${label})`, () => {
    const { game, G, b, p, inp } = bossGame('star_eater', data);
    b.hp = b.maxHp * 0.5;
    game.update(DT, inp);
    const st = game.state;
    assert.equal(st.twist, 'sequence');
    assert.ok(st.sequence.length >= 3 && st.sequence.length <= 4);
    assert.ok(b.shielded);
    const hp = b.hp;
    const at = (s) => { p.ink = p.maxInk; cast(game, inp, gest(G, s, b.x, b.y)); };
    at('tri'); run(game, inp, 1);
    assert.equal(b.hp, hp, 'shield absorbs damage');
    const seq = st.sequence.slice();
    G.twistState.seqIdx = 0;
    at(seq[0]);
    assert.equal(game.state.sequenceIndex, 1);
    const wrong = SHAPES.find((s) => s !== seq[1] && s !== 'star');
    const resets = [];
    game.on('rule', (a, what) => { if (a === 'sequence') resets.push(what); });
    at(wrong);
    assert.equal(game.state.sequenceIndex, 0);
    assert.ok(resets.includes('reset'));
    for (const s of seq) at(s);
    assert.equal(b.shielded, false);
    assert.ok(resets.includes('break'));
    const hp2 = b.hp;
    at('zig');
    assert.ok(b.hp < hp2, 'damage lands once the shield is down');
  });
}

test('boss phases follow hpBelow and boss kill → floorClear, star learned, chest', () => {
  const { game, G, b, inp, evs } = bossGame('crypt_spider');
  const got = [];
  game.on('floorClear', (f) => got.push('floor' + f));
  game.on('learn', (s) => got.push('learn:' + s));
  b.hp = b.maxHp * 0.2;
  game.update(DT, inp);
  assert.ok(evs.includes('phase2:inkfog') && evs.includes('phase3:inkfog'));
  assert.equal(game.state.boss.phase, 3);
  G.shapes = ['tri', 'line', 'circle'];
  b.hp = 1; b.invulnT = 0;
  G.world.player.ink = 100;
  cast(game, inp, gest(G, 'zig', b.x, b.y));
  cast(game, inp, gest(G, 'tri', b.x, b.y));
  run(game, inp, 2);
  assert.ok(got.includes('floor1') && got.includes('learn:star'));
  assert.equal(game.state.twist, null);
  assert.equal(game.state.fog, null);
  assert.ok(G.world.chest);
});

test('left-hand mode mirrors the ink fog into the left draw area', () => {
  const { game, b, inp } = bossGame('crypt_spider');
  b.hp = b.maxHp * 0.5;
  game.update(DT, inp);
  game.setLefty(true);
  for (const r of game.state.fog) assert.ok(r.x >= -1e-6 && r.x + r.w <= VIEW_W - DRAW_X0 + 1e-6, JSON.stringify(r));
  run(game, inp, 4.2);
  for (const r of game.state.fog) assert.ok(r.x + r.w <= VIEW_W - DRAW_X0 + 1e-6);
});
