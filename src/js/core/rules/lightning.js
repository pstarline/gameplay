// Beat: a 0.6 s pulse (real time); casts released within ±0.12 s of a beat add +1 chain / +10 % (stacks to 5);
// an off-beat cast resets the stacks.
export function create(G, P) {
  const k = { beat: P.beat ?? 0.6, window: P.window ?? 0.12, maxStacks: P.maxStacks ?? 5, dmgPerStack: P.dmgPerStack ?? 0.10, chainPerStack: P.chainPerStack ?? 1 };
  const r = {
    k, stacks: 0,
    /** 0..1 phase of the current beat (0 = on the beat). */
    phase(G) { return (G.rtime % k.beat) / k.beat; },
    onBeat(G) { const ph = G.rtime % k.beat; return Math.min(ph, k.beat - ph) <= k.window; },
    preCast(G, C) {
      if (C.echo) return;
      if (r.onBeat(G)) { r.stacks = Math.min(k.maxStacks, r.stacks + 1); G.emit('rule', 'lightning', 'beat'); }
      else { if (r.stacks > 0) G.emit('rule', 'lightning', 'miss'); r.stacks = 0; }
      C.power *= 1 + k.dmgPerStack * r.stacks;
      C.extraJumps = (C.extraJumps || 0) + Math.round(k.chainPerStack * r.stacks);
    },
    hud() { return { value: r.stacks, max: k.maxStacks, label: 'x' + r.stacks }; },
  };
  return r;
}
