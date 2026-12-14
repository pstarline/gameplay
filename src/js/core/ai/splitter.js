// Splitter: a chaser that bursts into smaller copies on death (def.split id, or its summon id).
import { seek, tryAttack } from './common.js';
export function update(G, e, dt) {
  const p = G.world.player;
  if (tryAttack(G, e)) return;
  if (Math.hypot(p.x - e.x, p.y - e.y) > e.r + p.r + 6) seek(G, e, p.x, p.y, dt);
}
/** Id of the enemy it splits into. */
export function splitInto(e) {
  if (e.def.split) return e.def.split;
  const s = e.attacks.find((a) => a.summon);
  return s ? s.summon : (e.def.splitInto || null);
}
