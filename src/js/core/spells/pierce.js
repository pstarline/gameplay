// pierce {dmg, speed, width, range, pierce (enemies passed through, 99 = all)}
// Aim: from the player along the gesture direction g.dir.
import { addProjectile } from './common.js';

export function cast(G, C) {
  const p = C.p, pl = G.world.player;
  const speed = p.speed || 260, range = p.range || 220, width = p.width || 6;
  addProjectile(G, C, {
    x: pl.x, y: pl.y - 6, vx: C.dirx * speed, vy: C.diry * speed, speed, r: Math.max(2, width / 2),
    dmg: (p.dmg || 0) * C.power, pierce: p.pierce != null ? p.pierce : 99, life: range / speed, kind: 'pierce', width, len: 28,
  });
  C.aimX = pl.x + C.dirx * range; C.aimY = pl.y + C.diry * range;
}
