// Dasher: hops in short bursts (pause / sprint) and lunges with a quick charge.
import { seek, tryAttack } from './common.js';
export function update(G, e, dt) {
  const p = G.world.player;
  if (tryAttack(G, e)) return;
  e.hopT -= dt;
  if (e.hopT <= -0.45) e.hopT = 0.35 + G.rng.next() * 0.3;
  if (e.hopT > 0) seek(G, e, p.x, p.y, dt, 1.8);
}
