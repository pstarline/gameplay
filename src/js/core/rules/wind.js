// Tailwind: strokes shorter than 120 px cost −40 %; hits push targets along the stroke direction.
export function create(G, P) {
  const k = { shortStroke: P.shortStroke ?? 120, shortCostMul: P.shortCostMul ?? 0.6, pushPx: P.pushPx ?? 24 };
  const r = {
    k, lastShort: false,
    costMul(G, C) { r.lastShort = (C.g.length || 0) < k.shortStroke; return r.lastShort ? k.shortCostMul : 1; },
    preCast(G, C) {
      C.src.push = (C.src.push || 0) + k.pushPx;
      if (C.kind !== 'bolt') { C.src.dirx = C.dirx; C.src.diry = C.diry; }
      if (r.lastShort) G.emit('rule', 'wind', 'short');
    },
    hud() { return { value: r.lastShort ? 1 : 0, max: 1, label: r.lastShort ? '-' + Math.round((1 - k.shortCostMul) * 100) + '%' : '' }; },
  };
  return r;
}
