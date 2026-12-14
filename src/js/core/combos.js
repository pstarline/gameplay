// Sub-element combos: a main-element cast then a sub-element cast within 1 s (real time) whose centre is
// within 80 px of the first → the combo spell from COMBOS fires instead of the sub spell.
// COMBOS entry: {a, b, id, name, desc, kind, p, status, vfx}; a/b are element ids or spell ids.

export const COMBO_WINDOW = 1.0;
export const COMBO_RANGE = 80;

/** Whether a cast at (wx,wy) now would chain off the last main cast. */
export function inComboWindow(G, wx, wy) {
  const m = G.lastMain;
  if (!m) return false;
  return G.rtime - m.t <= COMBO_WINDOW && Math.hypot(wx - m.x, wy - m.y) <= COMBO_RANGE;
}

/** Finds the combo for main spell `a` followed by sub spell `b` (spell-id matches win over element matches). */
export function findCombo(G, a, b) {
  const list = G.data.COMBOS || [];
  let best = null, bestScore = -1;
  for (const c of list) {
    if (!c) continue;
    const ma = c.a === a.id ? 2 : c.a === a.element ? 1 : 0;
    const mb = c.b === b.id ? 2 : c.b === b.element ? 1 : 0;
    if (!ma || !mb) continue;
    if (ma + mb > bestScore) { bestScore = ma + mb; best = c; }
  }
  return best;
}

/** Spell-shaped object for a combo so the kind modules can run it. */
export function comboSpell(c, subSpell) {
  return {
    id: 'combo.' + c.id, element: subSpell.element, shape: subSpell.shape, name: c.name || c.id,
    kind: c.kind || subSpell.kind, cost: subSpell.cost, p: c.p || subSpell.p, status: c.status || subSpell.status,
    vfx: c.vfx || 'combo.' + c.id, combo: c,
  };
}
