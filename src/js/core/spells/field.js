// field {dps, radius (base; ×0.6–1.4 by drawn size), life, pull (px/s toward centre), slow 0..1, hps (heal fraction/s if player inside)}
// Aim: centred on the rune centre.
import { damageEnemy, healPlayer } from '../combat.js';
import { applyStatus } from '../statuses.js';
import { moveCircle } from '../physics.js';
import { addZone, zonePower } from './common.js';

export function cast(G, C) {
  const p = C.p;
  addZone(G, C, {
    type: 'field', x: C.cx, y: C.cy, radius: (p.radius || 32) * C.radiusMul, life: p.life || 4,
    dps: (p.dps || 0) * C.power, pull: p.pull || 0, slow: p.slow || 0, hps: (p.hps || 0) * C.qualityMul, acc: 0,
  });
}

export function update(G, z, dt) {
  const es = G.world.enemies;
  if (z.pull > 0) {
    for (let i = 0; i < es.length; i++) {
      const e = es[i]; if (e.dead || e.spawning) continue;
      const dx = z.x - e.x, dy = z.y - e.y, d = Math.hypot(dx, dy);
      if (d > z.radius + e.r || d < 2) continue;
      const k = (e.boss ? 0.25 : e.heavy ? 0.5 : 1) * z.pull * dt / d;
      moveCircle(G.world, e, dx * k, dy * k, true);
    }
  }
  z.acc += dt;
  if (z.acc < 0.5) return;
  z.acc -= 0.5;
  const pw = zonePower(G, z);
  const q = z.src.quiet; z.src.quiet = true;
  for (let i = 0; i < es.length; i++) {
    const e = es[i]; if (e.dead || e.spawning) continue;
    const rr = z.radius + e.r;
    if ((e.x - z.x) ** 2 + (e.y - z.y) ** 2 > rr * rr) continue;
    if (z.slow > 0) applyStatus(G, e, 'chill', z.slow, 0.7);
    if (z.dps > 0) damageEnemy(G, e, z.dps * 0.5 * pw, z.el, z.src);
  }
  z.src.quiet = q;
  const pl = G.world.player;
  if (z.hps > 0 && (pl.x - z.x) ** 2 + (pl.y - z.y) ** 2 <= z.radius * z.radius) {
    healPlayer(G, z.hps * pl.maxHp * 0.5 * pw);
    if (z.cast) z.cast.hits = Math.max(1, z.cast.hits);
  }
}
