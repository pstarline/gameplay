// Price: missing ink is paid with HP (1 HP per 4 ink); kills heal 3 % max HP.
import { selfDamage, healPlayer } from '../combat.js';

export function create(G, P) {
  const k = { inkPerHp: P.inkPerHp ?? 4, killHeal: P.killHeal ?? 0.03 };
  const r = {
    k, paid: 0,
    /** Pays `short` ink with HP. Refuses if it would kill the player. */
    payShortfall(G, short) {
      const p = G.world.player, hp = Math.ceil(short / k.inkPerHp);
      if (hp >= p.hp) return false;
      selfDamage(G, hp, false); r.paid += hp;
      G.emit('rule', 'shadow', 'price');
      return true;
    },
    onKill(G) { healPlayer(G, k.killHeal * G.world.player.maxHp); },
    hud() { return { value: r.paid, max: 0, label: '-' + r.paid + ' HP' }; },
  };
  return r;
}
