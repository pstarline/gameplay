// Element rule registry. Each rule: create(G, params) → hooks
//   costMul(G,C) preCast(G,C) postCast(G,C) afterHit(G,e,src,dmg,el) onKill(G,e) onHurt(G,dmg)
//   onTap(G,x,y) onCastResolved(G,cast) payShortfall(G,ink) zonePower(G,zone) update(G,dt,rdt) hud(G)
import * as fire from './fire.js';
import * as ice from './ice.js';
import * as water from './water.js';
import * as wind from './wind.js';
import * as earth from './earth.js';
import * as lightning from './lightning.js';
import * as light from './light.js';
import * as shadow from './shadow.js';
import * as nature from './nature.js';
import * as arcane from './arcane.js';

export const RULES = Object.freeze({ fire, ice, water, wind, earth, lightning, light, shadow, nature, arcane });

export function createRule(G, el) {
  const mod = RULES[el];
  if (!mod) return null;
  const ed = (G.data.ELEMENT_DATA && G.data.ELEMENT_DATA[el]) || {};
  const r = mod.create(G, ed.params || {});
  r.id = el; r.name = ed.rule || el;
  return r;
}
