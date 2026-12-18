// Seeded bot duels without exceptions, determinism, run-mode flow, checkpoints, rendering with any art.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS, FOE_IDS, MOVE_KINDS, EVENTS } from '../../src/js/contract.js';
import { createGame } from '../../src/js/duel/index.js';
import { createBot } from '../../src/js/duel/bot.js';
import { simDuel } from '../../src/js/duel/balance.mjs';
import { DATA, stubCtx, duel, step } from './helpers.mjs';

test('50 seeded bot duels run to an end without exceptions', () => {
  const profiles = ['novice', 'decent', 'expert'];
  let ends = 0;
  for (let i = 0; i < 50; i++) {
    const r = simDuel({ element: ELEMENTS[i % 10], profile: profiles[i % 3], seed: 100 + i });
    assert.ok(r.over === 'victory' || r.over === 'death', `seed ${100 + i}: ${r.over}`);
    ends++;
  }
  assert.equal(ends, 50);
});

test('same seed → same duel', () => {
  const a = simDuel({ element: 'water', profile: 'decent', seed: 42 });
  const b = simDuel({ element: 'water', profile: 'decent', seed: 42 });
  assert.deepEqual(JSON.parse(JSON.stringify(a.stats)), JSON.parse(JSON.stringify(b.stats)));
});

test('every foe can be fought in a single duel without crashing', () => {
  for (const foe of FOE_IDS) {
    const def = DATA.foes[foe];
    assert.ok(def.moves.every((m) => MOVE_KINDS.includes(m.kind)), foe);
    const r = simDuel({ element: 'earth', profile: 'expert', seed: 3, foe, maxTime: 240 });
    assert.ok(r.time > 0, foe);
  }
});

test('run mode: rewards, HP carry-over, spear guaranteed after duel 1, star after the floor-1 boss', () => {
  const game = createGame({ data: DATA, element: 'fire', mode: 'run', seed: 5 });
  const st = game.state, G = game._G;
  const events = [];
  for (const ev of EVENTS) game.on(ev, () => events.push(ev));
  const idle = { drawing: false, poll: () => [] };
  game.update(0.01, idle);
  assert.deepEqual(st.shapes, ['flick', 'circle', 'vee', 'line']);
  assert.equal(st.enemy.id, 'grave_knight');
  const win = () => { st.enemy.hp = 0.01; G.bolts.push({ t: 0, life: 0, spell: G.spell('flick'), q: 'good', dmg: 100, mul: 1 }); game.update(0.01, idle); };
  st.player.hp = 60;
  win();
  assert.ok(st.pendingReward && st.pendingReward.length === 3);
  assert.ok(st.pendingReward.some((c) => c.kind === 'rune' && c.target === 'spear'));
  assert.ok(st.pendingReward.every((c) => typeof c.name === 'string' && /[가-힣]/.test(c.name)));
  game.chooseReward(st.pendingReward.findIndex((c) => c.target === 'spear'));
  assert.ok(st.shapes.includes('spear'));
  assert.equal(st.duel, 2);
  assert.equal(st.enemy.id, 'hex_skeleton');
  assert.equal(st.player.hp, 60 + 40 * DATA.rewards.winHealMissing, 'HP carries over (plus the catch-your-breath heal)');
  const pickNoHeal = () => { const i = st.pendingReward.findIndex((c) => c.kind !== 'heal'); game.chooseReward(i < 0 ? 0 : i); };
  win(); pickNoHeal();
  win(); pickNoHeal();
  assert.equal(st.enemy.id, 'crypt_spider');
  const intro = [];
  game.on('bossIntro', (f) => intro.push(f.id));
  game.update(0.01, idle);
  assert.deepEqual(intro, ['crypt_spider']);
  assert.equal(st.intro.boss, true);
  assert.ok(/[가-힣]/.test(st.intro.intro) && /[가-힣]/.test(st.intro.title));
  win();
  assert.ok(st.shapes.includes('star'), 'star gifted by the floor-1 boss');
  assert.equal(st.bossGift.target, 'star');
  assert.equal(st.pendingReward.length, 3);
  assert.ok(st.pendingReward.every((c) => c.kind === 'relic' && DATA.relics[c.target] && c.rarity !== 'common'));
  const relic = st.pendingReward[0].target;
  const hp = st.player.hp;
  game.chooseReward(0);
  assert.ok(G.relics.includes(relic) && st.run.relics.includes(relic));
  assert.equal(st.floor, 2);
  assert.ok(st.player.hp > hp || st.player.hp === st.player.maxHp, 'heal between floors');
  assert.equal(st.showIntent, false, 'intent icon hidden from floor 2');
  assert.ok(events.includes('floorClear') && events.includes('learn') && events.includes('reward'));
  assert.equal(st.run.floor, 2);
  assert.equal(st.run.duel, 1);
  assert.deepEqual(st.run.history, ['grave_knight', 'hex_skeleton', 'moss_witch', 'crypt_spider', 'frost_duelist']);
  const cp = game.checkpoint();
  const again = createGame({ data: DATA, element: 'fire', mode: 'run', checkpoint: JSON.parse(JSON.stringify(cp)) });
  assert.equal(again.state.floor, 2);
  assert.equal(again.state.enemy.id, 'frost_duelist');
  assert.deepEqual(again.state.shapes, st.shapes);
  assert.deepEqual(again._G.relics, G.relics);
  assert.equal(again.state.player.hp, Math.round(st.player.hp));
  assert.equal(again.state.player.maxHp, st.player.maxHp);
  for (let i = 0; i < 8; i++) { win(); if (st.pendingReward) game.chooseReward(0); }
  assert.equal(st.over, 'victory');
});

test('run mode with bots finishes or dies without exceptions', () => {
  for (const profile of ['decent', 'expert']) {
    const r = simDuel({ element: 'ice', profile, seed: 9, mode: 'run', maxTime: 3000 });
    assert.ok(r.over === 'victory' || r.over === 'death', profile + ' ' + r.over);
  }
});

test('boss twists: smear rects stay inside the pad; sequence shield breaks in order', () => {
  const s = duel('ice', { foe: 'crypt_spider' });
  s.G.startMove('smear');
  step(s.game, s.inp, s.st.enemy.intent.tell + 0.2);
  assert.equal(s.st.smears.length, 2);
  for (const r of s.st.smears) assert.ok(r.x >= 8 && r.y >= 250 && r.x + r.w <= 208 && r.y + r.h <= 378);
  const b = duel('ice', { foe: 'star_eater' });
  b.st.enemy.hp = b.st.enemy.maxHp * 0.6;
  b.game.update(0.01, b.inp);
  assert.equal(b.st.twist, 'sequence');
  assert.equal(b.st.sequence.length, 3);
  const log = [];
  b.game.on('guardBreak', () => log.push(1));
  for (const shape of b.st.sequence.slice()) {
    b.st.player.ink = 100; b.st.player.recover = 0;
    b.inp.push({ type: 'cast', g: { shape, quality: 'good', points: [] } });
    b.game.update(0.01, b.inp);
  }
  assert.ok(log.length >= 1);
  assert.equal(b.st.sequence, null);
  assert.ok(b.st.enemy.vulnerable > 0);
});

test('render: never crashes with no art, partial art or throwing art', () => {
  const calls = [];
  const good = {
    drawArena: (...a) => calls.push(['arena', a[1]]),
    drawFoe: (...a) => calls.push(['foe', a[1], a[2], a[3], a[6]]),
    drawHands: (...a) => calls.push(['hands', a[1], a[2]]),
    has: () => true,
    vfx: () => ({ draw() {} }),
  };
  const throwing = { drawArena() { throw new Error('x'); }, drawFoe() { throw new Error('x'); }, drawHands() { throw new Error('x'); }, has() { throw new Error('x'); }, vfx() { throw new Error('x'); } };
  const partial = { drawFoe: () => {}, vfx: () => null };
  for (const art of [null, {}, good, throwing, partial]) {
    const game = createGame({ data: DATA, element: 'lightning', mode: 'sim', seed: 2, art });
    const bot = createBot('decent', { seed: 1 });
    const ctx = stubCtx();
    for (let i = 0, post = 0; i < 3000 && post < 60; i++) { if (game.state.over) post++; game.update(1 / 30, bot); game.render(ctx); }
    assert.ok(Object.keys(ctx.counts).length > 0);
  }
  assert.ok(calls.some((c) => c[0] === 'arena' && c[1] === 'crypt'));
  assert.ok(calls.some((c) => c[0] === 'foe' && c[1] === 'grave_knight' && c[2].startsWith('tell.')));
  assert.ok(calls.some((c) => c[0] === 'hands' && c[1] === 'lightning'));
  const foeCalls = calls.filter((c) => c[0] === 'foe');
  assert.ok(foeCalls.every((c) => c[3] >= 0 && c[3] < 60 && c[4].phase >= 1), 'anim-local t and opts.phase');
  assert.ok(foeCalls.some((c) => c[2].startsWith('tell.') && c[4].p > 0), 'tell progress opts.p');
  assert.ok(foeCalls.some((c) => c[2] === 'die' && c[3] > 0.5) || foeCalls.every((c) => c[2] !== 'die'), 'die anim keeps advancing after the duel ends');
});

test('bad options are rejected at the boundary', () => {
  assert.throws(() => createGame({ data: DATA, element: 'plasma' }));
  assert.throws(() => createGame({ data: DATA, element: 'fire', mode: 'nope' }));
  assert.throws(() => createGame({ element: 'fire' }));
  const game = createGame({ data: DATA, element: 'fire', mode: 'm1' });
  game.update(NaN, null);
  game.update(-1, { poll: () => [null, { type: 'cast' }, { type: 'cast', g: null }] });
  game.update(5, { poll: () => [{ type: 'pause' }] });
  assert.equal(game.state.paused, true);
});
