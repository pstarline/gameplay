// Data-driven reactions: an incoming element meeting a status on the target (REACTIONS).
// REACTIONS entry: {status, element, id, name, mul, effect:{consume?, stun?, freeze?, status?:[{id,power,dur}],
//                   radius?, dmg?, spread?, ink?}}
import { applyStatus, hasStatus, clearStatus } from './statuses.js';
import { spawnFx, spawnNumber, burst, hitStop, shake } from './juice.js';

/** Builds a lookup element → [reactions] once per game. */
export function indexReactions(list) {
  const byEl = {};
  for (const r of list || []) {
    if (!r || !r.status || !r.element) continue;
    (byEl[r.element] || (byEl[r.element] = [])).push(r);
  }
  return byEl;
}

/** Returns the first matching reaction for an `el` hit on `e`, or null. */
export function findReaction(G, e, el) {
  const list = G.reactionsByEl[el]; if (!list || !e.st) return null;
  for (let i = 0; i < list.length; i++) if (hasStatus(e, list[i].status)) return list[i];
  return null;
}

/** Applies a reaction's side effects after the triggering hit landed. `area(x,y,r,dmg,el)` deals AoE. */
export function applyReaction(G, r, e, el, area) {
  const fx = r.effect || {};
  if (fx.consume !== false && !fx.spread) clearStatus(e, r.status);
  if (fx.stun) applyStatus(G, e, 'stun', 0, fx.stun);
  if (fx.freeze) applyStatus(G, e, 'freeze', 0, fx.freeze);
  if (Array.isArray(fx.status)) for (const s of fx.status) applyStatus(G, e, s.id, s.power, s.dur);
  const rad = fx.radius || 0;
  if (fx.spread) {
    const R = rad || 40;
    for (const o of G.world.enemies) {
      if (o === e || o.dead || o.spawning) continue;
      if ((o.x - e.x) ** 2 + (o.y - e.y) ** 2 <= R * R) applyStatus(G, o, r.status, null, null);
    }
  }
  if (rad && fx.dmg) area(e.x, e.y, rad, fx.dmg, el, e);
  if (fx.ink) { const p = G.world.player; p.ink = Math.min(p.maxInk, p.ink + fx.ink); }
  const f = spawnFx(G, 'reaction.' + r.id, e.x, e.y, 0.5, rad || 24);
  f.color = (G.data.ELEMENT_DATA && G.data.ELEMENT_DATA[el] && G.data.ELEMENT_DATA[el].colors && G.data.ELEMENT_DATA[el].colors.glow) || '#ffffff';
  spawnNumber(G, e.x, e.y - e.r - 14, 0, true, '#ffe86a', r.name || r.id);
  burst(G, e.x, e.y, 14, '#ffffff', 90, 0.4, 2, 0);
  hitStop(G, 0.07); shake(G, 3);
  G.emit('reaction', r.id, e.x, e.y);
  G.stats.reactions = (G.stats.reactions || 0) + 1;
}
