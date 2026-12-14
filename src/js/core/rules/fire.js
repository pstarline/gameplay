// Heat: each cast +heat; damage +3%/heat (max 10); at max → overheat (10% max HP self-damage, reset).
// Heat decays 1/s after 2 s idle.
import { selfDamage } from '../combat.js';
import { burst, edgeFlash } from '../juice.js';

export function create(G, P) {
  const k = {
    heatPerCast: P.heatPerCast ?? 1, dmgPerHeat: P.dmgPerHeat ?? 0.03, maxHeat: P.maxHeat ?? 10,
    overheatSelfDmg: P.overheatSelfDmg ?? 0.10, decayDelay: P.decayDelay ?? 2, decayPerSec: P.decayPerSec ?? 1,
  };
  const r = {
    heat: 0, idle: 0, k,
    preCast(G, C) { C.power *= 1 + Math.min(k.maxHeat, Math.floor(r.heat)) * k.dmgPerHeat; },
    postCast(G, C) {
      r.heat += k.heatPerCast; r.idle = 0;
      if (r.heat >= k.maxHeat) {
        r.heat = 0;
        const p = G.world.player;
        selfDamage(G, p.maxHp * k.overheatSelfDmg, false);
        burst(G, p.x, p.y - 8, 24, '#ff6a2a', 110, 0.5, 2, 0);
        edgeFlash(G, 0.3, '#ff8a2a');
        G.emit('rule', 'fire', 'overheat');
      }
    },
    update(G, dt) {
      r.idle += dt;
      if (r.idle > k.decayDelay) r.heat = Math.max(0, r.heat - k.decayPerSec * dt);
    },
    hud() { return { value: Math.floor(r.heat), max: k.maxHeat, label: '+' + Math.round(Math.floor(r.heat) * k.dmgPerHeat * 100) + '%' }; },
  };
  return r;
}
