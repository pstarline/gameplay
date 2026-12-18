// Role timing windows (GDD §3, contract TIMING): parry, ward expiry, reflect, ward vs missile,
// late interrupt, guard break → vulnerable, attack into guard, burst on stagger, unanswered hits.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TIMING } from '../../src/js/contract.js';
import { duel, step, cast, record, stepIntentTo, resetCombo, DT, DATA } from './helpers.mjs';

// grave_knight slash / soulbolt (floor-1 tell ≥ 1.1 s), read from the data so retuning keeps the tests valid
const GK = Object.fromEntries(DATA.foes.grave_knight.moves.map((m) => [m.id, m]));
const SLASH_DMG = GK.slash.dmg, BOLT_DMG = GK.soulbolt.dmg, TELL = GK.slash.tell, FLIGHT = GK.soulbolt.flight;
if (GK.soulbolt.tell !== TELL) throw new Error('timing tests assume slash and soulbolt share a tell');

test('ward released 0.2 s before impact parries: no damage, stagger, counter damage', () => {
  const { game, G, inp, st } = duel('ice');
  const log = record(game, ['parry', 'hurt', 'stagger']);
  G.startMove('slash');
  stepIntentTo(game, inp, TELL - 0.2);
  const hp0 = st.enemy.hp;
  assert.equal(cast(game, inp, 'circle'), 'block');
  step(game, inp, 0.3);
  assert.ok(log.some((l) => l.ev === 'parry'), 'parry fired');
  assert.ok(!log.some((l) => l.ev === 'hurt'), 'no damage taken');
  assert.equal(st.player.hp, st.player.maxHp);
  assert.ok(st.enemy.staggered > 0 && st.enemy.staggered <= TIMING.parryStagger);
  assert.ok(st.enemy.hp < hp0, 'counter damage');
  assert.equal(st.lastCast.outcome, 'parry');
  assert.equal(game.stats.parries, 1);
});

test('ward released 0.6 s before impact blocks (outside the parry window): damage cut, no stagger', () => {
  const { game, G, inp, st } = duel('ice');
  const log = record(game, ['parry', 'block', 'hurt']);
  G.startMove('slash');
  stepIntentTo(game, inp, TELL - 0.6);
  cast(game, inp, 'circle');
  step(game, inp, 0.7);
  assert.ok(!log.some((l) => l.ev === 'parry'));
  assert.ok(log.some((l) => l.ev === 'block'));
  const cut = G.spell('circle').params.cut;
  assert.ok(Math.abs(st.player.maxHp - st.player.hp - SLASH_DMG * (1 - cut)) < 0.01);
  assert.equal(st.enemy.staggered, 0);
  assert.equal(st.lastCast.outcome, 'block');
});

test('parry window edge: 0.38 s parries, 0.43 s does not (default 0.4 s window)', () => {
  for (const [lead, parry] of [[0.38, true], [0.43, false]]) {
    const { game, G, inp } = duel('fire');
    const log = record(game, ['parry']);
    G.startMove('slash');
    stepIntentTo(game, inp, TELL - lead);
    cast(game, inp, 'circle');
    step(game, inp, 0.6);
    assert.equal(log.length > 0, parry, `lead ${lead}`);
  }
});

test('a ward drawn early in the tell holds until the strike: blocked, then drops soon after', () => {
  const { game, G, inp, st } = duel('ice');
  G.startMove('slash');
  stepIntentTo(game, inp, 0.05);
  cast(game, inp, 'circle');
  step(game, inp, TELL);
  const cut = G.spell('circle').params.cut;
  assert.ok(Math.abs(st.player.maxHp - st.player.hp - SLASH_DMG * (1 - cut)) < 0.01);
  assert.equal(st.lastCast.outcome, 'block');
  step(game, inp, TIMING.holdAfterHit + 0.05);
  assert.equal(st.player.shield, null, 'ward drops after the hit');
});

test('unanswered strike deals full damage', () => {
  const { game, G, inp, st } = duel('ice');
  G.startMove('slash');
  step(game, inp, TELL + 0.1);
  assert.ok(Math.abs(st.player.maxHp - st.player.hp - SLASH_DMG) < 1e-6);
});

/** Missile launches at tell end (1.1 s) and flies 0.7 s → arrives at 1.8 s; the intent reports impact = 1.8. */
function missileAt(element, castAt, shape) {
  const ctx = duel(element);
  const { game, G, inp } = ctx;
  const log = record(game, ['reflect', 'block', 'hurt']);
  G.startMove('soulbolt');
  assert.ok(Math.abs(ctx.st.enemy.intent.impact - (TELL + FLIGHT)) < 1e-9);
  let t = 0;
  while (t < castAt - 1e-9) { game.update(DT, inp); t += DT; }
  cast(game, inp, shape);
  step(game, inp, 2.0);
  return { ...ctx, log };
}

test('reflect: ≤ 0.35 s before impact is perfect (×2); drawn early in the tell it still holds and reflects; > 1.6 s misses', () => {
  const impact = TELL + FLIGHT;
  const perfect = missileAt('ice', impact - 0.2, 'vee');
  assert.deepEqual(perfect.log.filter((l) => l.ev === 'reflect').map((l) => l.a), [true]);
  assert.equal(perfect.st.player.hp, perfect.st.player.maxHp);
  assert.equal(perfect.game.stats.perfectReflects, 1);
  const normal = missileAt('ice', impact - 0.6, 'vee');
  assert.deepEqual(normal.log.filter((l) => l.ev === 'reflect').map((l) => l.a), [false]);
  const dPerfect = perfect.st.enemy.maxHp - perfect.st.enemy.hp, dNormal = normal.st.enemy.maxHp - normal.st.enemy.hp;
  assert.ok(Math.abs(dPerfect / dNormal - 2) < 0.05, `${dPerfect} vs ${dNormal}`);
  const early = missileAt('ice', impact - 1.4, 'vee'); // drawn during the orb charge
  assert.deepEqual(early.log.filter((l) => l.ev === 'reflect').map((l) => l.a), [false]);
  const tooEarly = missileAt('ice', impact - 1.7, 'vee');
  assert.equal(tooEarly.log.filter((l) => l.ev === 'reflect').length, 0);
  assert.ok(Math.abs(tooEarly.st.player.maxHp - tooEarly.st.player.hp - BOLT_DMG) < 1e-6);
});

test('a ward stops a missile but only cuts 60% of its damage', () => {
  const r = missileAt('ice', 1.4, 'circle');
  assert.ok(r.log.some((l) => l.ev === 'block'));
  assert.ok(Math.abs(r.st.player.maxHp - r.st.player.hp - BOLT_DMG * (1 - TIMING.wardMissileCut)) < 0.01);
});

test('interrupt: early = normal stagger, last 30% of the bar = perfect (longer stagger)', () => {
  for (const [at, perfect] of [[0.4, false], [0.85, true]]) {
    const { game, G, inp, st } = duel('ice');
    const log = record(game, ['interrupt']);
    G.startMove('rite');
    let guard = 0;
    while ((st.enemy.channel == null || st.enemy.channel < at) && guard++ < 1000) game.update(DT, inp);
    assert.equal(cast(game, inp, 'line'), perfect ? 'perfectInterrupt' : 'interrupt');
    assert.deepEqual(log.map((l) => l.a), [perfect]);
    const P = G.spell('line').params;
    assert.ok(Math.abs(st.enemy.staggered - (perfect ? P.perfectStagger : P.stagger)) < 0.05);
    assert.equal(st.enemy.intent, null);
    step(game, inp, 3);
    assert.equal(st.player.hp, st.player.maxHp, 'channel blast cancelled');
  }
});

test('interrupt without a channel is a wrong rune', () => {
  const { game, inp } = duel('ice');
  assert.equal(cast(game, inp, 'line'), 'wrong');
});

test('attack into a guard does 20%; guard break makes the foe vulnerable ×1.5 for 2.5 s', () => {
  const { game, G, inp, st } = duel('ice');
  const power = G.spell('flick').power;
  G.startMove('shield');
  step(game, inp, GK.shield.tell + 0.05);
  assert.equal(st.enemy.guard, true);
  let hp = st.enemy.hp;
  assert.equal(cast(game, inp, 'flick'), 'wrong');
  assert.ok(Math.abs(hp - st.enemy.hp - power * 0.2) < 0.01, 'glance 20%');
  step(game, inp, 0.35);
  const log = record(game, ['guardBreak']);
  assert.equal(cast(game, inp, 'spear'), 'break');
  assert.equal(log.length, 1);
  assert.equal(st.enemy.guard, false);
  assert.ok(Math.abs(st.enemy.vulnerable - TIMING.vulnerable) < 0.02);
  step(game, inp, 0.3); // recovery 0.15 s + hitstop
  resetCombo(st);
  hp = st.enemy.hp;
  cast(game, inp, 'flick');
  step(game, inp, 0.4);
  assert.ok(Math.abs(hp - st.enemy.hp - power * TIMING.vulnerableMul) < 0.01, `vulnerable hit ${hp - st.enemy.hp}`);
});

test('burst on a staggered foe does full hits; on an open foe half', () => {
  const full = duel('ice');
  full.G.stagger(2);
  resetCombo(full.st);
  let hp = full.st.enemy.hp;
  assert.equal(cast(full.game, full.inp, 'zig'), 'burst');
  step(full.game, full.inp, 0.6);
  const zig = full.G.spell('zig');
  const dFull = hp - full.st.enemy.hp;
  const open = duel('ice');
  hp = open.st.enemy.hp;
  assert.equal(cast(open.game, open.inp, 'zig'), 'hit');
  step(open.game, open.inp, 0.6);
  const dOpen = hp - open.st.enemy.hp;
  assert.ok(dFull > zig.power * zig.params.hits * 0.99, `full ${dFull}`);
  assert.ok(dOpen < dFull * 0.6, `open ${dOpen}`);
});

test('telegraphs on floor 1 are never shorter than 0.9 s', () => {
  const { G, st } = duel('ice');
  for (const m of G.foe.moves) {
    G.startMove(m.id);
    assert.ok(st.enemy.intent.tell >= TIMING.telegraphMin[1], m.id);
  }
});
