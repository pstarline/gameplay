// Ink, ult, quality, focus and wrong-rune rules (GDD §2–3, contract TIMING).
import test from 'node:test';
import assert from 'node:assert/strict';
import { TIMING, QUALITY_MUL } from '../../src/js/contract.js';
import { duel, step, cast, record, resetCombo, gesture, DT } from './helpers.mjs';

const near = (a, b, eps = 0.05) => Math.abs(a - b) <= eps;

test('a cast spends the spell ink; ink regenerates 12/s up to max', () => {
  const { game, G, inp, st } = duel('ice');
  const cost = G.spell('flick').ink;
  cast(game, inp, 'flick');
  assert.ok(near(st.player.ink, TIMING.inkMax - cost + TIMING.inkRegen * DT), `ink ${st.player.ink}`);
  st.player.ink = 50;
  const before = st.player.ink;
  step(game, inp, 0.5);
  assert.ok(near(st.player.ink, before + TIMING.inkRegen * 0.5, 0.1));
  step(game, inp, 5);
  assert.equal(st.player.ink, st.player.maxInk);
});

test('fizzles cost no ink; not enough ink fizzles with a short reason', () => {
  const { game, inp, st } = duel('ice');
  const log = record(game, ['fizzle', 'cast']);
  inp.push({ type: 'cast', g: { shape: null, quality: null, score: 0.2, reason: '모양이 애매해요', points: [] } });
  game.update(DT, inp);
  assert.equal(st.player.ink, st.player.maxInk);
  assert.deepEqual(log.map((l) => [l.ev, l.a]), [['fizzle', '모양이 애매해요']]);
  st.player.ink = 3;
  cast(game, inp, 'flick');
  assert.equal(log[1].ev, 'fizzle');
  assert.equal(log[1].a, '잉크 부족');
  assert.ok(st.player.ink < 3.5);
  assert.equal(game.stats.fizzles, 2);
  assert.equal(game.stats.casts, 0);
});

test('ult needs at least 80% ink and spends all of it', () => {
  const { game, inp, st } = duel('ice');
  const log = record(game, ['fizzle']);
  st.player.ink = 79;
  cast(game, inp, 'star');
  assert.equal(log[0].a, '잉크 80 필요');
  assert.ok(st.player.ink >= 79);
  st.player.ink = 80;
  const hp = st.enemy.hp;
  assert.equal(cast(game, inp, 'star'), 'ult');
  assert.ok(st.player.ink < 1);
  assert.ok(st.enemy.hp < hp);
});

test('quality multipliers: perfect ×1.3, good ×1.0, faint ×0.7 and no status', () => {
  const dmg = {};
  const status = {};
  for (const q of ['perfect', 'good', 'faint']) {
    const { game, inp, st } = duel('ice');
    resetCombo(st);
    const hp = st.enemy.hp;
    cast(game, inp, 'flick', q);
    step(game, inp, 0.4);
    dmg[q] = hp - st.enemy.hp;
    status[q] = st.enemy.statuses.some((s) => s.id === 'chill');
  }
  assert.ok(near(dmg.perfect / dmg.good, QUALITY_MUL.perfect, 0.01));
  assert.ok(near(dmg.faint / dmg.good, QUALITY_MUL.faint, 0.01));
  assert.deepEqual(status, { perfect: true, good: true, faint: false });
});

test('focus: world runs at 0.5× while drawing, gauge lasts 2.5 s, refills when not drawing', () => {
  const { game, inp, st } = duel('ice');
  const t0 = st.time;
  inp.drawing = true;
  step(game, inp, 1.0);
  assert.ok(near(st.time - t0, 0.5, 0.02), `sim ${st.time - t0}`);
  assert.equal(st.timeScale, TIMING.focusScale);
  assert.ok(near(st.player.focus, TIMING.focusMax - 1.0, 0.02));
  const t1 = st.time;
  step(game, inp, 2.0); // 1.5 s of focus left, then 0.5 s at full speed
  assert.ok(near(st.time - t1, 1.5 * 0.5 + 0.5, 0.03), `sim ${st.time - t1}`);
  assert.equal(st.player.focus, 0);
  assert.equal(st.timeScale, 1);
  inp.drawing = false;
  step(game, inp, 1.0);
  assert.ok(st.player.focus > 0.4 && st.player.focus <= TIMING.focusMax);
  step(game, inp, 10);
  assert.equal(st.player.focus, TIMING.focusMax);
});

test('wrong rune: ink spent, outcome wrong, 0.3 s recovery, combo reset', () => {
  const { game, G, inp, st } = duel('ice');
  st.player.combo = 4;
  const log = record(game, ['combo', 'fizzle']);
  assert.equal(cast(game, inp, 'circle'), 'wrong'); // ward with nothing incoming
  assert.ok(st.player.ink < st.player.maxInk - G.spell('circle').ink + 1);
  assert.equal(st.player.combo, 0);
  assert.ok(st.player.recover > 0.25);
  assert.equal(st.lastCast.outcome, 'wrong');
  cast(game, inp, 'flick');
  assert.equal(log.find((l) => l.ev === 'fizzle').a, '숨 고르는 중');
  step(game, inp, 0.35);
  assert.equal(cast(game, inp, 'flick'), 'hit');
  assert.equal(game.stats.wrong, 1);
});

test('reflect with no missile and break with no guard are wrong', () => {
  const { game, inp } = duel('ice');
  assert.equal(cast(game, inp, 'vee'), 'wrong');
  step(game, inp, 0.4);
  assert.equal(cast(game, inp, 'spear'), 'wrong');
});

test('unknown rune fizzles in run mode (only start runes known)', () => {
  const { game, inp, st } = duel('ice', { mode: 'run' });
  assert.ok(!st.shapes.includes('zig'));
  const log = record(game, ['fizzle']);
  cast(game, inp, 'zig');
  assert.equal(log[0].a, '모르는 룬');
});

test('feint: a ward raised against it is wasted (ink lost) and feint fires', () => {
  const { game, G, inp, st } = duel('ice');
  const log = record(game, ['feint', 'hurt']);
  G.startMove('fake');
  assert.equal(st.enemy.intent.kind, 'strike');
  assert.equal(st.enemy.intent.feint, true);
  const tell = st.enemy.intent.tell;
  step(game, inp, tell - 0.3);
  cast(game, inp, 'circle', 'good', gesture('circle'));
  step(game, inp, 0.4);
  assert.ok(log.some((l) => l.ev === 'feint'));
  assert.ok(!log.some((l) => l.ev === 'hurt'));
  assert.equal(st.lastCast.outcome, 'wasted');
  assert.equal(st.player.shield, null);
});
