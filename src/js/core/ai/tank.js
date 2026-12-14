// Tank: slow, heavy (reduced knockback), walks in and slams around itself.
import { seek, tryAttack, targetOf } from './common.js';
export function update(G, e, dt) {
  const p = targetOf(G, e);
  e.heavy = true;
  if (tryAttack(G, e)) return;
  if (Math.hypot(p.x - e.x, p.y - e.y) > e.r + p.r + 4) seek(G, e, p.x, p.y, dt);
}
