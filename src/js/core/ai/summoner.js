// Summoner: stays far away and calls minions (portal telegraphs), shooting when it can.
import { kite, tryAttack } from './common.js';
export function update(G, e, dt) {
  if (tryAttack(G, e)) return;
  kite(G, e, dt, 110, 160);
}
