// Healer: stays behind its allies, pulses heals (15 % max HP within 70 px every 4 s), shoots when free.
import { kite, tryAttack } from './common.js';
import { spawnFx } from '../juice.js';
export function update(G, e, dt) {
  e.healT -= dt;
  if (e.healT <= 0) {
    e.healT = 4;
    let any = false;
    for (const o of G.world.enemies) {
      if (o === e || o.dead || o.spawning || o.hp >= o.maxHp) continue;
      if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 > 70 * 70) continue;
      o.hp = Math.min(o.maxHp, o.hp + o.maxHp * 0.15); any = true;
      spawnFx(G, 'heal', o.x, o.y - o.r, 0.5, o.r + 4);
    }
    if (any) { e.atkT = 0.3; spawnFx(G, 'heal', e.x, e.y - e.r, 0.5, 70); }
  }
  if (tryAttack(G, e)) return;
  kite(G, e, dt, 100, 150);
}
