// Echo: after a cast, a tap (not a stroke) within 3 s recasts the last rune at the same spot for ×2 ink.
export function create(G, P) {
  const k = { echoWindow: P.echoWindow ?? 3, echoCostMul: P.echoCostMul ?? 2 };
  const r = {
    k, echoT: 0,
    postCast(G, C) { r.echoT = C.echo ? 0 : k.echoWindow; },
    costMul(G, C) { return C.echo ? k.echoCostMul : 1; },
    onTap(G) {
      if (r.echoT <= 0 || !G.lastCast) return false;
      r.echoT = 0;
      const ok = G.recastLast();
      if (ok) G.emit('rule', 'arcane', 'echo');
      return ok;
    },
    update(G, dt, rdt) { r.echoT = Math.max(0, r.echoT - rdt); },
    hud() { return { value: Math.ceil(r.echoT * 10) / 10, max: k.echoWindow, label: r.echoT > 0 ? '탭!' : '' }; },
  };
  return r;
}
