// Wet: hits apply wet; wet targets take ×1.5 from the next spell; 3 consecutive landed casts refund 15 ink.
import { applyStatus } from '../statuses.js';

export function create(G, P) {
  const k = { wetAmp: P.wetAmp ?? 1.5, wetDur: P.wetDur ?? 4, refundHits: P.refundHits ?? 3, refundInk: P.refundInk ?? 15 };
  const r = {
    k, streak: 0,
    afterHit(G, e, src) {
      if (e.dead) return;
      applyStatus(G, e, 'wet', k.wetAmp, k.wetDur, { cid: src.cast ? src.cast.id : -1 });
    },
    onCastResolved(G, cast) {
      if (cast.kind === 'ward') return;
      if (cast.hits > 0) {
        r.streak++;
        if (r.streak >= k.refundHits) {
          r.streak = 0;
          const p = G.world.player; p.ink = Math.min(p.maxInk, p.ink + k.refundInk);
          G.emit('rule', 'water', 'refund');
        }
      } else r.streak = 0;
    },
    hud() { return { value: r.streak, max: k.refundHits, label: r.streak + '/' + k.refundHits }; },
  };
  return r;
}
