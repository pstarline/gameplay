// chain {dmg, jumps, range (jump distance), falloff (dmg mult per jump)}
// Aim: first target = enemy nearest the rune centre (within 96 px), then nearest un-hit within range.
import { nearestEnemy } from '../world.js';
import { damageEnemy } from '../combat.js';
import { spawnFx } from '../juice.js';

export function cast(G, C) {
  const p = C.p, pl = G.world.player, world = G.world;
  let cur = nearestEnemy(world, C.cx, C.cy, 96, null);
  if (!cur) return;
  const jumps = Math.max(0, (p.jumps != null ? p.jumps : 2) + (C.extraJumps || 0));
  const range = p.range || 70, fall = p.falloff != null ? p.falloff : 0.8;
  const hit = [];
  let px = pl.x, py = pl.y - 6, dmg = (p.dmg || 0) * C.power;
  for (let k = 0; k <= jumps && cur; k++) {
    const f = spawnFx(G, C.vfx, px, py, 0.25, 4, cur.x, cur.y - cur.r * 0.5);
    f.seed += k;
    damageEnemy(G, cur, dmg, C.el, C.src);
    hit.push(cur);
    px = cur.x; py = cur.y - cur.r * 0.5;
    dmg *= fall;
    cur = nearestEnemy(world, cur.x, cur.y, range, hit);
  }
  C.chainHits = hit.length;
}
