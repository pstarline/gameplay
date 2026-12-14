// Bomber: lobs bombs at the player's position (slam → circle telegraph where it lands) from 70–115 px;
// a bomber with only a self-centred nova walks in, swells (telegraph) and bursts (one-shot nova = self-destruct).
import { kite, seek, tryAttack, targetOf } from './common.js';
export function update(G, e, dt) {
  if (tryAttack(G, e)) return;
  if (e.lob == null) e.lob = e.attacks.some((a) => a.kind === 'slam' || a.kind === 'shot' || a.kind === 'spread' || (a.kind === 'nova' && a.count));
  if (e.lob) kite(G, e, dt, 70, 115);
  else { const p = targetOf(G, e); seek(G, e, p.x, p.y, dt); }
}
