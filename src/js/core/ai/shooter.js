// Shooter: keeps 80–130 px away, strafes, fires aimed shots/spreads with line telegraphs.
import { kite, tryAttack } from './common.js';
export function update(G, e, dt) {
  if (tryAttack(G, e)) return;
  kite(G, e, dt, 80, 130);
}
