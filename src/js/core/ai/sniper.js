// Sniper: keeps long range (≥ 140 px) and fires beams after a long line telegraph.
import { kite, tryAttack } from './common.js';
export function update(G, e, dt) {
  if (tryAttack(G, e)) return;
  kite(G, e, dt, 140, 200);
}
