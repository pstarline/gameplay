// Room generation (reachability, sizes), doors lock/unlock, waves, chests/rewards, floor flow, checkpoint.
import test from 'node:test';
import assert from 'node:assert/strict';
import { generateRoom, flood, ROOM_SIZES } from '../../src/js/core/rooms.js';
import { T } from '../../src/js/core/world.js';
import { makeRng } from '../../src/js/core/util.js';
import { createGame } from '../../src/js/core/game.js';
import { buildChoices } from '../../src/js/core/rewards.js';
import { setDoors } from '../../src/js/core/run.js';
import { scripted, DT, DATA } from './helpers.mjs';
import { DATA as REAL } from '../../src/data/index.js';

test('generated rooms: sizes in range and every floor tile + both doors reachable', () => {
  for (let seed = 1; seed <= 300; seed++) {
    for (const type of ['combat', 'rest', 'boss', 'practice']) {
      const r = generateRoom(makeRng(seed * 7 + type.length), type);
      assert.ok(r.w >= ROOM_SIZES.minW && r.w <= ROOM_SIZES.maxW && r.h >= ROOM_SIZES.minH && r.h <= ROOM_SIZES.maxH);
      assert.equal(r.tiles[r.entry.ty * r.w + r.entry.tx], T.DOOR);
      assert.equal(r.tiles[r.exit.ty * r.w + r.exit.tx], T.DOOR);
      const seen = flood(r.tiles, r.w, r.h, r.entry.tx + 1, r.entry.ty);
      let floor = 0;
      for (let i = 0; i < r.w * r.h; i++) if (r.tiles[i] === T.FLOOR) { floor++; assert.ok(seen[i], `unreachable tile seed ${seed} ${type}`); }
      assert.ok(seen[r.exit.ty * r.w + r.exit.tx - 1], 'exit reachable');
      assert.ok(floor > (r.w - 2) * (r.h - 2) * 0.6);
      for (let x = 0; x < r.w; x++) { assert.notEqual(r.tiles[x], T.FLOOR); assert.notEqual(r.tiles[(r.h - 1) * r.w + x], T.FLOOR); }
    }
  }
});

function killAll(G) { for (const e of G.world.enemies) e.hp = -1, e.dead = true; }

function playRoom(game, G, inp, ev) {
  // kill every wave as it spawns until the room clears
  for (let i = 0; i < 60 * 60 && !ev.cleared; i++) { G.world.player.hp = G.world.player.maxHp; killAll(G); game.update(DT, inp); }
}

for (const [label, data] of [['fixtures', DATA], ['real data', REAL]]) {
  test(`doors lock on entry, waves spawn via portals, clear → chest → reward → exit (${label})`, () => {
    const game = createGame({ data, element: 'water', seed: 5, mode: 'sim' });
    const G = game._G, w = G.world, inp = scripted();
    const ev = { cleared: false, starts: [], rewards: [] };
    game.on('roomClear', () => { ev.cleared = true; });
    game.on('roomStart', (r) => ev.starts.push(r));
    game.on('reward', (c) => ev.rewards.push(c));
    assert.ok(w.doorsLocked);
    assert.equal(w.tiles[w.exit.ty * w.w + w.exit.tx], T.DOOR);
    assert.ok(G.run.waves.length >= 2 && G.run.waves.length <= 3);
    let sawPortal = false;
    for (let i = 0; i < 120; i++) { game.update(DT, inp); if (w.spawns.length) sawPortal = true; }
    assert.ok(sawPortal, 'spawn portal telegraph');
    playRoom(game, G, inp, ev);
    assert.ok(ev.cleared);
    assert.equal(w.tiles[w.exit.ty * w.w + w.exit.tx], T.DOOR_OPEN);
    assert.ok(w.chest && !w.chest.opened);
    w.player.x = w.chest.x; w.player.y = w.chest.y;
    game.update(DT, inp);
    assert.equal(ev.rewards.length, 1);
    const ch = ev.rewards[0];
    assert.equal(ch.length, 3);
    for (const c of ch) {
      assert.ok(['shape', 'upgrade', 'sub', 'maxHp', 'maxInk', 'heal'].includes(c.kind));
      assert.ok(c.id && c.title && typeof c.desc === 'string' && c.icon && c.icon.kind);
      if (c.kind === 'shape') assert.ok(!G.shapes.includes(c.target));
      assert.notEqual(c.kind, 'sub', 'no sub-element on floor 1');
      assert.notEqual(c.kind, 'heal', 'no heal at full HP');
    }
    assert.deepEqual(game.state.pendingReward, ch);
    const pick = ch.findIndex((c) => c.kind === 'shape');
    const before = G.shapes.length;
    game.chooseReward(pick >= 0 ? pick : 0);
    if (pick >= 0) assert.equal(G.shapes.length, before + 1);
    assert.equal(game.state.pendingReward, null);
    const ex = w.exit;
    w.player.x = (ex.tx + 0.5) * 16; w.player.y = (ex.ty + 0.5) * 16;
    game.update(DT, inp);
    assert.equal(game.state.room, 2);
    assert.equal(ev.starts.at(-1).room, 2);
    assert.ok(w.doorsLocked);
  });
}

test('reward filtering: sub from floor 2 opens a pick of 3 elements; heal hidden at full HP', () => {
  const game = createGame({ data: REAL, element: 'fire', seed: 9, mode: 'sim' });
  const G = game._G;
  G.floorNo = 2; G.roomNo = 1;
  const ch = buildChoices(G, {});
  const sub = ch.find((c) => c.kind === 'sub');
  assert.ok(sub, 'sub guaranteed on floor 2 room 1');
  G.pendingReward = ch;
  const got = [];
  game.on('reward', (c) => got.push(c));
  game.chooseReward(ch.indexOf(sub));
  assert.equal(got.length, 1);
  assert.equal(got[0].length, 3);
  assert.ok(got[0].every((c) => c.kind === 'sub' && c.target && c.target !== 'fire'));
  game.chooseReward(0);
  assert.equal(G.sub, got[0][0].target);
  for (let i = 0; i < 30; i++) assert.ok(!buildChoices(G, {}).some((c) => c.kind === 'sub' || c.kind === 'heal'));
});

test('floor flow: rest room then boss; rooms per floor = rooms + 2', () => {
  const game = createGame({ data: DATA, element: 'fire', seed: 2, mode: 'sim' });
  assert.equal(game.state.roomsPerFloor, 7);
  const G = game._G;
  G.roomNo = 6; G.run.type = null;
  const types = [];
  game.on('roomStart', (r) => types.push(r.type));
  // enter rest and boss via the internal room entry
  G.roomNo = 5;
  G.run.cleared = true; setDoors(G, false); G.world.chest = null;
  const w = G.world;
  w.player.x = (w.exit.tx + 0.5) * 16; w.player.y = (w.exit.ty + 0.5) * 16;
  w.enemies.length = 0; w.spawns.length = 0; G.run.queue = [];
  game.update(DT, scripted());
  assert.equal(types.at(-1), 'rest');
  assert.ok(G.world.chest && G.world.chest.rest && !G.world.doorsLocked);
  w.player.x = (w.exit.tx + 0.5) * 16; w.player.y = (w.exit.ty + 0.5) * 16;
  game.update(DT, scripted());
  assert.equal(types.at(-1), 'boss');
  for (let i = 0; i < 150; i++) game.update(DT, scripted());
  assert.ok(G.boss && game.state.boss && game.state.boss.maxHp > 0);
});

test('checkpoint round-trip restores the room start exactly', () => {
  const game = createGame({ data: REAL, element: 'nature', seed: 77, mode: 'run' });
  const G = game._G;
  G.world.player.hp = 64; G.shapes.push('zig'); G.upgrades['nature.tri'] = 2; G.floorNo = 2; G.roomNo = 3;
  G.checkpointData = G.makeCheckpoint();
  const cp = JSON.parse(JSON.stringify(game.checkpoint()));
  const a = createGame({ data: REAL, element: 'nature', checkpoint: cp });
  const b = createGame({ data: REAL, element: 'nature', checkpoint: cp });
  for (const g of [a, b]) {
    assert.equal(g.state.floor, 2); assert.equal(g.state.room, 3); assert.equal(g.state.hp, 64);
    assert.deepEqual(g.state.shapes, ['tri', 'line', 'circle', 'zig']);
    assert.equal(g._G.upgrades['nature.tri'], 2);
  }
  assert.deepEqual(Array.from(a.world.tiles), Array.from(b.world.tiles));
  assert.deepEqual(a.checkpoint(), b.checkpoint());
  const c2 = a.checkpoint();
  assert.equal(c2.floor, 2); assert.equal(c2.room, 3); assert.equal(c2.hp, 64);
  const inp = scripted();
  for (let i = 0; i < 300; i++) { a.update(DT, inp); b.update(DT, inp); }
  assert.equal(a.world.enemies.length, b.world.enemies.length, 'deterministic after restore');
});
