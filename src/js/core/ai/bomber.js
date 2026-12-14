// Bomber: hangs back and lobs bombs at the player's position (circle telegraph where it lands).
import { kite, tryAttack } from './common.js';
export function update(G, e, dt) {
  if (tryAttack(G, e)) return;
  kite(G, e, dt, 70, 115);
}
