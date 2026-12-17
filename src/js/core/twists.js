// Boss rule twists. 'inkfog': state.fog = logical rects covering 30–45 % of the right draw area (x ≥ 40 %),
// moving every 4 s. 'mirror': state.twist = 'mirror' (input flips strokes). 'sequence': state.sequence =
// 3–4 shapes; the boss shield breaks only when the player casts them in order (any element); a wrong
// shape resets the order with feedback.
// Data params: inkfog {patches, w, h, moveEvery, warn} (coverage is clamped to 30–45 % and fog moves at
// least every 4 s); mirror {warn} (twist applies after the warning); sequence {length, window (s to finish
// once started), vulnerable (s the shield stays down), regen}.
import { VIEW_W, VIEW_H } from '../legacy-contract.js';
import { spawnNumber, burst, hitStop, shake, edgeFlash } from './juice.js';

export const DRAW_X0 = Math.round(VIEW_W * 0.4);

export const FOG_MIN = 0.30, FOG_MAX = 0.45, FOG_MOVE = 4;

/** n (default 2–3) non-overlapping rects (horizontal bands) totalling `cover` of the draw area. */
export function makeFog(rng, cover, count, lefty) {
  const aw = VIEW_W - DRAW_X0, ah = VIEW_H;
  const n = count ? Math.max(1, Math.min(3, count)) : rng.chance(0.5) ? 2 : 3;
  const band = ah / n, total = cover * aw * ah, each = total / n;
  const rects = [];
  for (let i = 0; i < n; i++) {
    const h = Math.min(band, Math.max(each / aw, band * (0.75 + rng.next() * 0.25)));
    const w = Math.min(aw, each / h);
    const x = DRAW_X0 + rng.next() * (aw - w);
    const y = i * band + rng.next() * (band - h);
    const fx = lefty ? VIEW_W - x - w : x; // left-hand mode: the draw area is mirrored to the left
    rects.push({ x: Math.round(fx * 10) / 10, y: Math.round(y * 10) / 10, w: Math.round(w * 10) / 10, h: Math.round(h * 10) / 10 });
  }
  return rects;
}

export function setTwist(G, twist, params) {
  const T = G.twistState;
  T.params = params || {};
  if (twist === 'mirror' && T.params.warn > 0 && G.twist !== 'mirror') {
    T.pending = twist; T.warnT = T.params.warn; G.twistWarn = twist; // banner time before strokes flip
    return;
  }
  G.twist = twist; T.pending = null; G.twistWarn = null;
  if (twist === 'inkfog') {
    const aw = VIEW_W - DRAW_X0, P = T.params;
    const want = P.patches && P.w && P.h ? (P.patches * P.w * P.h) / (aw * VIEW_H) : G.rng.range(0.32, 0.43);
    T.cover = Math.max(FOG_MIN + 0.01, Math.min(FOG_MAX - 0.01, P.cover || want));
    T.patches = P.patches || 0;
    T.interval = Math.min(FOG_MOVE, P.moveEvery || P.interval || FOG_MOVE);
    G.fog = makeFog(G.rng, T.cover, T.patches, G.lefty); T.fogT = T.interval;
  } else G.fog = null;
  if (twist === 'sequence') newSequence(G); else { G.sequence = null; if (G.boss) G.boss.shielded = false; }
}

export function clearTwist(G) {
  G.twist = null; G.fog = null; G.sequence = null; G.twistState.seqIdx = 0; G.twistState.pending = null; G.twistWarn = null;
}

export function newSequence(G) {
  const T = G.twistState, len = T.params.length || G.rng.int(3, 4);
  const pool = G.shapes.filter((s) => s !== 'star');
  const seq = [];
  for (let i = 0; i < len; i++) {
    let s = G.rng.pick(pool);
    if (pool.length > 1) while (s === seq[i - 1]) s = G.rng.pick(pool);
    seq.push(s);
  }
  G.sequence = seq; T.seqIdx = 0; T.openT = 0; T.seqT = 0;
  if (G.boss) G.boss.shielded = true;
}

export function updateTwist(G, dt, rdt) {
  const T = G.twistState;
  if (T.pending) { T.warnT -= rdt; if (T.warnT <= 0) { const tw = T.pending; T.pending = null; T.params.warn = 0; setTwist(G, tw, T.params); } return; }
  if (G.twist === 'inkfog') {
    T.fogT -= rdt;
    if (T.fogT <= 0) { G.fog = makeFog(G.rng, T.cover, T.patches, G.lefty); T.fogT = T.interval; }
  } else if (G.twist === 'sequence' && G.boss) {
    if (!G.boss.shielded) { T.openT -= dt; if (T.openT <= 0) newSequence(G); }
    else if (T.seqIdx > 0 && T.params.window) {
      T.seqT += dt;
      if (T.seqT > T.params.window) { T.seqIdx = 0; T.seqT = 0; spawnNumber(G, G.boss.x, G.boss.y - G.boss.r * 2 - 6, 0, true, '#ff6a6a', '시간 초과!'); G.emit('rule', 'sequence', 'reset'); }
    }
  }
}

/** Called for every successful cast (shape id). */
export function onShapeCast(G, shape) {
  if (G.twist !== 'sequence' || !G.boss || !G.boss.shielded || !G.sequence) return;
  const T = G.twistState, b = G.boss;
  if (shape === G.sequence[T.seqIdx]) {
    if (T.seqIdx === 0) T.seqT = 0;
    T.seqIdx++;
    spawnNumber(G, b.x, b.y - b.r * 2 - 6, 0, false, '#9fffa0', T.seqIdx + '/' + G.sequence.length);
    G.emit('rule', 'sequence', 'progress');
    if (T.seqIdx >= G.sequence.length) {
      b.shielded = false; T.openT = T.params.vulnerable || T.params.open || 6;
      burst(G, b.x, b.y - b.r, 40, '#bfe8ff', 140, 0.6, 2, 0);
      hitStop(G, 0.1); shake(G, 5); edgeFlash(G, 0.25, '#bfe8ff');
      spawnNumber(G, b.x, b.y - b.r * 2 - 14, 0, true, '#bfe8ff', '방패 파괴!');
      G.emit('rule', 'sequence', 'break');
    }
  } else {
    T.seqIdx = 0;
    spawnNumber(G, b.x, b.y - b.r * 2 - 6, 0, true, '#ff6a6a', '순서 틀림!');
    shake(G, 2); edgeFlash(G, 0.2, '#ff6a6a');
    G.emit('rule', 'sequence', 'reset');
  }
}
