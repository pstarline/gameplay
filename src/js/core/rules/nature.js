// Growth: traps/fields grow over time (+50 % power after 4 s, linear ramp); hits stack poison.
import { applyStatus } from '../statuses.js';

export function create(G, P) {
  const k = { growDelay: P.growDelay ?? 4, growMul: P.growMul ?? 1.5, poisonPerHit: P.poisonPerHit ?? 1, poisonDps: P.poisonDps ?? 1.5, poisonDur: P.poisonDur ?? 5, poisonMaxStacks: P.poisonMaxStacks ?? 6 };
  const r = {
    k, maxStacks: 0,
    zonePower(G, z) {
      if (z.type !== 'trap' && z.type !== 'field') return 1;
      return 1 + (k.growMul - 1) * Math.min(1, z.age / k.growDelay);
    },
    afterHit(G, e) {
      if (e.dead) return;
      for (let i = 0; i < k.poisonPerHit; i++) applyStatus(G, e, 'poison', k.poisonDps, k.poisonDur, { max: k.poisonMaxStacks });
      const n = e.st && e.st.poison ? e.st.poison.n : 0;
      if (n > r.maxStacks) r.maxStacks = n;
    },
    update(G) {
      let m = 0;
      for (const e of G.world.enemies) if (!e.dead && e.st && e.st.poison && e.st.poison.on) m = Math.max(m, e.st.poison.n);
      r.maxStacks = m;
    },
    hud() { return { value: r.maxStacks, max: k.poisonMaxStacks, label: '독 ' + r.maxStacks }; },
  };
  return r;
}
