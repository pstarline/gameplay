// Run skeleton (GDD §6): 3 floors × 4 duels, reward pick after each win, HP carries over,
// heal between floors, star from the floor-1 boss. M2: relic variety, codex, records.
import { FOES } from '../contract.js';

function fill(tpl, ch, G) {
  const names = G.data.shapeNames || {};
  const sp = ch.target && G.spell(ch.target);
  return tpl
    .replace(/\{shape\}/g, names[ch.target] || ch.target || '')
    .replace(/\{spell\}/g, sp ? sp.name : '')
    .replace(/\{amount%\}/g, String(Math.round((ch.amount || 0) * 100)))
    .replace(/\{amount\}/g, String(ch.amount ?? ''));
}

function expand(G, entry, target) {
  const ch = { id: entry.id + (target ? '.' + target : ''), kind: entry.kind, icon: entry.icon, amount: entry.amount, stat: entry.stat };
  if (target) ch.target = target;
  ch.name = fill(entry.name, ch, G);
  ch.desc = fill(entry.desc, ch, G);
  return ch;
}

/** 1–3 reward choices for the duel just won. */
export function buildRewards(G) {
  const R = G.data.rewards, st = G.state;
  const boss = R.boss && st.duel === st.duelsPerFloor && R.boss[st.floor];
  if (boss) {
    if (boss.kind !== 'rune' || !st.shapes.includes(boss.target)) return [expand(G, boss, boss.target)];
  }
  const out = [];
  const g = R.guarantee;
  const unknown = (e) => e.targets.filter((s) => !st.shapes.includes(s));
  if (g && st.floor === g.floor && st.duel === g.duel && !st.shapes.includes(g.target)) {
    out.push(expand(G, R.pool.find((e) => e.kind === 'rune'), g.target));
  }
  const used = new Set(out.map((c) => c.id.split('.')[0]));
  const weights = {};
  for (const e of R.pool) {
    if (used.has(e.id)) continue;
    if (e.kind === 'rune' && unknown(e).length === 0) continue;
    if (e.kind === 'upgrade' && !upgradable(G).length) continue;
    weights[e.id] = e.weight;
  }
  while (out.length < (R.choices || 3)) {
    const id = G.rng.weighted(weights);
    if (!id) break;
    delete weights[id];
    const e = R.pool.find((x) => x.id === id);
    const target = e.kind === 'rune' ? G.rng.pick(unknown(e)) : e.kind === 'upgrade' ? G.rng.pick(upgradable(G)) : null;
    out.push(expand(G, e, target));
  }
  return out;
}

function upgradable(G) {
  const max = G.data.rewards.upgradeLevels || 3;
  return G.state.shapes.filter((s) => s !== 'star' && (G.levels[s] || 0) < max);
}

export function applyReward(G, ch) {
  const st = G.state, p = st.player;
  if (!ch) return;
  if (ch.kind === 'rune' && ch.target && !st.shapes.includes(ch.target)) {
    st.shapes.push(ch.target);
    G.emit('learn', ch.target);
  } else if (ch.kind === 'upgrade' && ch.target) {
    G.levels[ch.target] = (G.levels[ch.target] || 0) + 1;
  } else if (ch.stat === 'maxHp') {
    p.maxHp += ch.amount; p.hp += ch.amount;
  } else if (ch.stat === 'maxInk') {
    p.maxInk += ch.amount;
  } else if (ch.stat === 'rule') {
    G.bonus.dmg = (G.bonus.dmg || 0) + ch.amount;
  } else if (ch.kind === 'heal') {
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (ch.amount ?? 0.3));
  }
}

/** Foe id for the current floor/duel in run mode. */
export function runFoeId(st) {
  return FOES[st.floor][st.duel - 1];
}

/** After a pick: next duel, next floor (heal), or victory. Returns true when the run is over. */
export function advance(G) {
  const st = G.state;
  st.duel++;
  if (st.duel > st.duelsPerFloor) {
    G.emit('floorClear', st.floor);
    if (st.floor >= 3) return true;
    st.floor++; st.duel = 1;
    const p = st.player;
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * (G.data.rewards.floorHeal ?? 0.25));
    st.showIntent = G.settings.showIntent ?? st.floor === 1;
  }
  return false;
}
