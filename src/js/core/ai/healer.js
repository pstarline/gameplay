// Healer: stays behind its allies and channels heals (DATA.HEALER {radius, heal, cd, telegraph}: a green
// wind-up, then +heal HP to wounded allies in radius); shoots when free.
import { kite, tryAttack } from './common.js';
import { spawnFx } from '../juice.js';

const DEF = { radius: 80, heal: 12, cd: 4, telegraph: 0.8 };

export function update(G, e, dt) {
  const H = G.data.HEALER || DEF;
  if (e.healWind > 0) {
    e.healWind -= dt; e.anim = 'cast';
    if (e.healWind <= 0) {
      for (const o of G.world.enemies) {
        if (o === e || o.dead || o.hp >= o.maxHp) continue;
        if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 > H.radius * H.radius) continue;
        o.hp = Math.min(o.maxHp, o.hp + (H.heal || 12));
        spawnFx(G, 'heal', o.x, o.y - o.r, 0.5, o.r + 4);
      }
      e.atkT = 0.3;
    }
    return;
  }
  e.healT -= dt;
  if (e.healT <= 0) {
    e.healT = H.cd || 4;
    const wounded = G.world.enemies.some((o) => o !== e && !o.dead && o.hp < o.maxHp && (o.x - e.x) ** 2 + (o.y - e.y) ** 2 <= H.radius * H.radius);
    if (wounded) { e.healWind = H.telegraph || 0.8; spawnFx(G, 'heal', e.x, e.y - e.r, H.telegraph || 0.8, H.radius); return; }
  }
  if (tryAttack(G, e)) return;
  kite(G, e, dt, 100, 150);
}
