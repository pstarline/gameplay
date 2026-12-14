// Radiance: each cast without being hit charges radiance (5); full → the next ward heals 20 % and cleanses.
import { healPlayer, cleansePlayer } from '../combat.js';
import { spawnFx } from '../juice.js';

export function create(G, P) {
  const k = { charges: P.charges ?? 5, heal: P.heal ?? 0.20, cleanse: P.cleanse ?? true };
  const r = {
    k, charge: 0,
    preCast(G, C) {
      if (C.kind !== 'ward' || r.charge < k.charges) return;
      const p = G.world.player;
      healPlayer(G, k.heal * p.maxHp);
      if (k.cleanse) cleansePlayer(G);
      spawnFx(G, 'heal', p.x, p.y - 8, 0.6, 20);
      r.charge = 0; C.radiant = true;
      G.emit('rule', 'light', 'radiance');
    },
    postCast(G, C) { if (!C.radiant) r.charge = Math.min(k.charges, r.charge + 1); },
    onHurt() { r.charge = 0; },
    hud() { return { value: r.charge, max: k.charges, label: r.charge >= k.charges ? '충전 완료' : r.charge + '/' + k.charges }; },
  };
  return r;
}
