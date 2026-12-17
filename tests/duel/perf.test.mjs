// Per-frame cost: update (with a bot) and render to a stub canvas must stay far below a 16.7 ms frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../../src/js/duel/index.js';
import { createBot } from '../../src/js/duel/bot.js';
import { DATA, stubCtx } from './helpers.mjs';

test('update + render cost per frame', () => {
  const ctx = stubCtx();
  let frames = 0, upd = 0, ren = 0, worst = 0;
  for (let seed = 1; seed <= 6; seed++) {
    const game = createGame({ data: DATA, element: ['fire', 'nature', 'arcane'][seed % 3], mode: 'sim', seed, foeHpMul: 3 });
    const bot = createBot('expert', { seed });
    for (let i = 0; i < 60; i++) game.update(1 / 60, bot); // warm-up
    for (let i = 0; i < 1200 && !game.state.over; i++) {
      const a = performance.now();
      game.update(1 / 60, bot);
      const b = performance.now();
      game.render(ctx);
      const c = performance.now();
      upd += b - a; ren += c - b; worst = Math.max(worst, c - a); frames++;
    }
  }
  const u = upd / frames, r = ren / frames;
  console.log(`perf: update ${(u * 1000).toFixed(1)} µs/frame, render ${(r * 1000).toFixed(1)} µs/frame (stub ctx), worst ${worst.toFixed(2)} ms, ${frames} frames`);
  assert.ok(frames > 3000);
  assert.ok(u < 0.25, `update ${u} ms`);
  assert.ok(u + r < 1, `update+render ${u + r} ms`);
});
