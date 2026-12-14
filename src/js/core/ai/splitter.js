// Splitter: a chaser that bursts into smaller copies on death (def.split id, or its summon attack's id).
// Its summon attack is the split itself, never cast while alive.
import { seek, tryAttack, targetOf } from './common.js';
const LIVE_KINDS = ['melee', 'shot', 'spread', 'charge', 'slam', 'beam', 'nova'];
export function update(G, e, dt) {
  const p = targetOf(G, e);
  if (tryAttack(G, e, LIVE_KINDS)) return;
  if (Math.hypot(p.x - e.x, p.y - e.y) > e.r + p.r + 6) seek(G, e, p.x, p.y, dt);
}
/** Id of the enemy it splits into. */
export function splitInto(e) {
  if (e.def.split) return e.def.split;
  const s = e.attacks.find((a) => a.summon);
  return s ? s.summon : (e.def.splitInto || null);
}
/** Number of pieces (summon count, default 2). */
export function splitCount(e) {
  const s = e.attacks.find((a) => a.summon);
  return (s && s.count) || 2;
}
