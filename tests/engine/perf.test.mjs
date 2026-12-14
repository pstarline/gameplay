// Perf: 30 enemies + 200 particles, update + render to a counting stub ctx, < 12 ms/frame average.
import test from 'node:test';
import assert from 'node:assert/strict';
import { arenaGame, addEnemy, scripted, stubCtx, stubArt, DT } from './helpers.mjs';
import { DATA as REAL } from '../../src/data/index.js';
import { makeEnemy } from '../../src/js/core/enemies.js';
import { burst } from '../../src/js/core/juice.js';

test('30 enemies + 200 particles: update+render < 12 ms/frame', () => {
  const art = stubArt(true);
  const { game, G, p } = arenaGame('fire', { data: REAL, art, w: 40, h: 24 });
  G.mode = 'run';
  const ids = Object.keys(REAL.ENEMIES).filter((id) => !REAL.ENEMIES[id].attacks.some((a) => a.kind === 'nova' && a.cd >= 30));
  for (let i = 0; i < 30; i++) {
    const def = REAL.ENEMIES[ids[i % ids.length]];
    const e = makeEnemy(G, def, 60 + (i % 10) * 50, 60 + Math.floor(i / 10) * 100);
    e.hp = e.maxHp = 1e6; G.world.enemies.push(e);
  }
  const ctx = stubCtx(), inp = scripted();
  const frames = 600;
  let worst = 0;
  // warm-up (JIT)
  for (let i = 0; i < 60; i++) { game.update(DT, inp); game.render(ctx); }
  const t0 = performance.now();
  for (let i = 0; i < frames; i++) {
    const f0 = performance.now();
    p.hp = p.maxHp;
    if (G.world.particles.live < 200) burst(G, p.x, p.y, 40, '#fff', 80, 1.5, 1, 0);
    inp.move.x = Math.cos(i / 40); inp.move.y = Math.sin(i / 50);
    game.update(DT, inp);
    game.render(ctx);
    worst = Math.max(worst, performance.now() - f0);
  }
  const avg = (performance.now() - t0) / frames;
  console.log(`perf: avg ${avg.toFixed(3)} ms/frame, worst ${worst.toFixed(2)} ms, enemies ${G.world.enemies.length}, particles ${G.world.particles.live}, draw calls/frame ${Math.round((ctx.counts.fillRect || 0) / (frames + 60))} fillRect`);
  assert.ok(G.world.enemies.length >= 30);
  assert.ok(G.world.particles.live >= 150);
  assert.ok(avg < 12, 'avg ' + avg);
  assert.ok(G.world.particles.cap >= 500);
});
