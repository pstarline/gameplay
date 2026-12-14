// Charger: closes to mid range, telegraphs a charge lane, then dashes along it.
import { seek, kite, tryAttack } from './common.js';
export function update(G, e, dt) {
  const p = G.world.player;
  if (tryAttack(G, e)) return;
  const d = Math.hypot(p.x - e.x, p.y - e.y);
  if (d > 70) seek(G, e, p.x, p.y, dt); else kite(G, e, dt, 50, 90);
}
