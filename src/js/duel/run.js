// Run flow (GDD §6): 3 floors × 4 duels, reward pick (1 of 3, with rarity) after each win, HP carries over,
// heal between floors, spear guaranteed after duel 1, star gifted by the floor-1 boss, relics.
import { FOES, ROLE_OF } from '../contract.js';
import { rebuildMods, healAmount } from './mods.js';

const RANK = { common: 0, rare: 1, epic: 2 };

function fill(tpl, ch, G) {
  const names = G.data.shapeNames || {};
  const sp = ch.target && ch.kind !== 'relic' && G.spell(ch.target);
  const rel = ch.kind === 'relic' && G.data.relics && G.data.relics[ch.target];
  return tpl
    .replace(/\{shape\}/g, names[ch.target] || ch.target || '')
    .replace(/\{spell\}/g, sp ? sp.name : '')
    .replace(/\{relic\}/g, rel ? rel.name : '')
    .replace(/\{relicDesc\}/g, rel ? rel.desc : '')
    .replace(/\{amount%\}/g, String(Math.round((ch.amount || 0) * 100)))
    .replace(/\{amount\}/g, String(ch.amount ?? ''));
}

function expand(G, entry, target) {
  const ch = { id: entry.id + (target ? '.' + target : ''), kind: entry.kind, icon: entry.icon, amount: entry.amount, stat: entry.stat };
  if (target) ch.target = target;
  ch.rarity = entry.rarity || 'common';
  if (entry.kind === 'relic') {
    const r = G.data.relics[target];
    ch.rarity = r.rarity; ch.icon = 'relic'; ch.el = r.el || null;
  }
  ch.name = fill(entry.name, ch, G);
  ch.desc = fill(entry.desc, ch, G);
  return ch;
}

/** Relic ids the player can still be offered (own element or neutral, not owned, min rarity). */
// Relics that only help a rune the player hasn't learned yet are not offered.
const MOD_SHAPE = { burstHits: 'zig', curseDur: 'spiral', vuln: 'spear' };
function relicUsable(G, r) {
  const shapes = G.state.shapes;
  for (const k in r.mods || {}) {
    const role = k.startsWith('dmg_') ? k.slice(4) : null;
    const shape = role ? Object.keys(ROLE_OF).find((s) => ROLE_OF[s] === role) : MOD_SHAPE[k];
    if (shape && !shapes.includes(shape)) return false;
  }
  return true;
}

function relicPool(G, minRarity = 'common', exclude = []) {
  const all = G.data.relics || {};
  return Object.values(all).filter((r) => !G.relics.includes(r.id) && !exclude.includes(r.id)
    && (!r.el || r.el === G.state.element) && RANK[r.rarity] >= RANK[minRarity] && relicUsable(G, r));
}

function pickRelic(G, minRarity, exclude) {
  const pool = relicPool(G, minRarity, exclude);
  if (!pool.length) return null;
  const RW = G.data.rarityWeight || { common: 60, rare: 30, epic: 10 };
  const w = {};
  for (const r of pool) w[r.id] = RW[r.rarity] * (r.el ? 1.5 : 1); // element relics show up a bit more
  return G.rng.weighted(w);
}

function upgradable(G) {
  const max = G.data.rewards.upgradeLevels || 3;
  return G.state.shapes.filter((s) => s !== 'star' && (G.levels[s] || 0) < max);
}

/** Boss win: grant the gift now; returns the gift choice (or null). */
export function bossGift(G) {
  const R = G.data.rewards, st = G.state;
  const gift = R.boss && st.duel === st.duelsPerFloor && R.boss[st.floor];
  if (!gift) return null;
  const ch = expand(G, gift, gift.target);
  applyReward(G, ch);
  return ch;
}

/** 1–3 reward choices for the duel just won. */
export function buildRewards(G) {
  const R = G.data.rewards, st = G.state;
  const n = R.choices || 3;
  const out = [];
  const relicEntry = R.pool.find((e) => e.kind === 'relic');
  if (st.duel === st.duelsPerFloor && relicEntry) {
    const taken = [];
    while (out.length < n) {
      const id = pickRelic(G, R.bossRarity || 'rare', taken) || pickRelic(G, 'common', taken);
      if (!id) break;
      taken.push(id); out.push(expand(G, relicEntry, id));
    }
    if (out.length) return out;
  }
  const g = R.guarantee;
  const unknown = (e) => e.targets.filter((s) => !st.shapes.includes(s));
  const used = {};
  if (g && st.floor === g.floor && st.duel === g.duel && !st.shapes.includes(g.target)) {
    out.push(expand(G, R.pool.find((e) => e.kind === 'rune'), g.target));
    used.learn = 1;
  }
  const taken = [];
  let guard = 0;
  while (out.length < n && guard++ < 20) {
    const weights = {};
    for (const e of R.pool) {
      if ((used[e.id] || 0) >= (e.max || 1)) continue;
      if (e.kind === 'rune' && unknown(e).length === 0) continue;
      if (e.kind === 'upgrade' && !upgradable(G).length) continue;
      if (e.kind === 'relic' && !relicPool(G, 'common', taken).length) continue;
      weights[e.id] = e.weight;
    }
    const id = G.rng.weighted(weights);
    if (!id) break;
    used[id] = (used[id] || 0) + 1;
    const e = R.pool.find((x) => x.id === id);
    let target = null;
    if (e.kind === 'rune') target = G.rng.pick(unknown(e));
    else if (e.kind === 'upgrade') target = G.rng.pick(upgradable(G));
    else if (e.kind === 'relic') { target = pickRelic(G, 'common', taken); taken.push(target); }
    out.push(expand(G, e, target));
  }
  return out;
}

export function applyReward(G, ch) {
  const st = G.state, p = st.player;
  if (!ch) return;
  if (ch.kind === 'rune' && ch.target && !st.shapes.includes(ch.target)) {
    st.shapes.push(ch.target);
    G.emit('learn', ch.target);
  } else if (ch.kind === 'upgrade' && ch.target) {
    G.levels[ch.target] = (G.levels[ch.target] || 0) + 1;
  } else if (ch.kind === 'relic' && ch.target && G.data.relics && G.data.relics[ch.target]) {
    if (G.relics.includes(ch.target)) return;
    G.relics.push(ch.target);
    const m = G.data.relics[ch.target].mods || {};
    if (m.hp) { p.maxHp += m.hp; p.hp += m.hp; }
    if (m.ink) { p.maxInk += m.ink; p.ink += m.ink; }
    rebuildMods(G);
  } else if (ch.stat === 'maxHp') {
    p.maxHp += ch.amount; p.hp += ch.amount;
  } else if (ch.stat === 'maxInk') {
    p.maxInk += ch.amount;
  } else if (ch.kind === 'heal') {
    const amt = ch.amount >= 1 ? p.maxHp : healAmount(G, p.maxHp * (ch.amount ?? 0.3));
    p.hp = Math.min(p.maxHp, p.hp + amt);
  }
  syncRun(G);
}

/** Foe id for the current floor/duel in run mode. */
export function runFoeId(st) {
  return FOES[st.floor][st.duel - 1];
}

/** Keep state.run (contract) in step with the engine. */
export function syncRun(G) {
  const st = G.state;
  if (!st.run) return;
  const r = st.run;
  r.floor = st.floor; r.duel = st.duel; r.duelsPerFloor = st.duelsPerFloor;
  r.hp = Math.round(st.player.hp); r.maxHp = st.player.maxHp;
  r.relics = G.relics.slice();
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
    const frac = Math.max(0, (G.data.rewards.floorHeal ?? 0.25) + G.mod('floorHeal'));
    p.hp = Math.min(p.maxHp, p.hp + p.maxHp * frac);
    st.showIntent = G.settings.showIntent ?? st.floor === 1;
  }
  syncRun(G);
  return false;
}
