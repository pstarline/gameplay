// Chaser: runs at the player and swings (melee) when close.
import { seek, tryAttack } from './common.js';
export function update(G, e, dt) {
  const p = G.world.player;
  if (tryAttack(G, e)) return;
  if (Math.hypot(p.x - e.x, p.y - e.y) > e.r + p.r + 6) seek(G, e, p.x, p.y, dt);
}
