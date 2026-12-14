// bolt {dmg, speed, splash (radius, 0=single), homing 0..1, count (projectiles, default 1)}
// Aim: enemy nearest the rune centre (world); no enemy → toward the centre.
import { nearestEnemy } from '../world.js';
import { addProjectile } from './common.js';

export function cast(G, C) {
  const p = C.p, pl = G.world.player;
  const target = nearestEnemy(G.world, C.cx, C.cy, Infinity, null);
  const tx = target ? target.x : C.cx, ty = target ? target.y - target.r * 0.5 : C.cy;
  const ox = pl.x, oy = pl.y - 6;
  const base = Math.atan2(ty - oy, tx - ox);
  const count = Math.max(1, p.count || 1);
  const speed = p.speed || 180;
  const life = (p.range || 300) / speed;
  for (let i = 0; i < count; i++) {
    const a = base + (i - (count - 1) / 2) * 0.16;
    addProjectile(G, C, {
      x: ox, y: oy, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, speed,
      r: 3, dmg: (p.dmg || 0) * C.power, homing: p.homing || 0, target, splash: p.splash || 0, life, kind: 'bolt',
    });
  }
  C.aimX = tx; C.aimY = ty;
}
