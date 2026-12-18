// Run modifiers: owned relics + ascension levels, summed into one flat table the engine reads (G.mod(key)).
// Keys are documented in src/data/duel/relics.js and src/data/duel/meta.js. Element rule tweaks live under `rule`.

/** Rebuild G.mods from G.relics and G.ascension. */
export function rebuildMods(G) {
  const m = { rule: {} };
  const add = (mods) => {
    if (!mods) return;
    for (const k in mods) {
      if (k === 'rule') { for (const r in mods.rule) m.rule[r] = (m.rule[r] || 0) + mods.rule[r]; }
      else if (typeof mods[k] === 'number') m[k] = (m[k] || 0) + mods[k];
    }
  };
  const relics = (G.data && G.data.relics) || {};
  for (const id of G.relics) add(relics[id] && relics[id].mods);
  const asc = (G.data && G.data.ascension) || [];
  for (let i = 1; i <= G.ascension && i < asc.length; i++) add(asc[i] && asc[i].mods);
  if (G.easy && G.data && G.data.easy) add(G.data.easy.mods);
  G.mods = m;
  return m;
}

export function installMods(G) {
  G.mods = { rule: {} };
  G.mod = (k) => G.mods[k] || 0;
  rebuildMods(G);
}

/** Element rule params with relic deltas applied (numbers only). */
export function ruleParams(G, params) {
  const out = { ...(params || {}) };
  const d = (G.mods && G.mods.rule) || {};
  for (const k in d) if (typeof out[k] === 'number') out[k] = out[k] + d[k];
  return out;
}

/** Outgoing damage multiplier from relics for a spell (role bonus, first hit, low HP). */
export function relicDmgMul(G, spell) {
  let m = 1 + G.mod('dmg');
  if (spell) m += G.mod('dmg_' + spell.role);
  const p = G.state.player;
  if (G.mod('lowHp') && p.hp <= p.maxHp * 0.35) m += G.mod('lowHp');
  if (G.mod('first') && !G.duelHit) m += G.mod('first');
  return m;
}

/** Heal from a reward or relic, scaled by ascension's healMul. */
export function healAmount(G, n) {
  return n * Math.max(0, 1 + G.mod('healMul'));
}

/** Apply ascension foe tweaks to a weight table (floor-1 feints switched on at ascension 4). */
export function foeWeights(G, def, weights) {
  const w = { ...weights };
  const f = G.mod('feints');
  if (f > 0 && def.floor === 1) {
    for (const mv of def.moves) if (mv.kind === 'feint' && !(w[mv.id] > 0)) w[mv.id] = f;
  }
  return w;
}
