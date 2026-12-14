// Crystal: perfect casts freeze targets (1.2 s); good casts chill (−40 % speed).
import { applyStatus } from '../statuses.js';

export function create(G, P) {
  const k = { freezeDur: P.freezeDur ?? 1.2, chillSlow: P.chillSlow ?? 0.4, chillDur: P.chillDur ?? 2.5 };
  const r = {
    k, frozen: 0,
    afterHit(G, e, src) {
      if (src.quality === 'perfect') { if (applyStatus(G, e, 'freeze', 0, k.freezeDur)) { r.frozen++; G.emit('rule', 'ice', 'freeze'); } }
      else if (src.quality === 'good') applyStatus(G, e, 'chill', k.chillSlow, k.chillDur);
    },
    hud() { return { value: r.frozen, max: 0, label: '빙결 ' + r.frozen }; },
  };
  return r;
}
