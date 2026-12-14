// ward {shield (HP absorbed) | barrier:true (blocks enemies+shots), dur, radius, reflect 0..1, heal (fraction of maxHp), thorns}
// Aim: self shield if the rune centre is within 28 px of the player, else a barrier at the centre.
import { healPlayer, damageEnemy } from '../combat.js';
import { addZone, addObstacle } from './common.js';
import { spawnFx } from '../juice.js';

export const SELF_RADIUS = 28;

export function cast(G, C) {
  const p = C.p, pl = G.world.player;
  const dur = p.dur || 3;
  const self = Math.hypot(C.cx - pl.x, C.cy - (pl.y - 6)) <= SELF_RADIUS;
  C.cast.hits = Math.max(C.cast.hits, 1); // utility: always counts as landed
  C.wardSelf = self;
  if (self) {
    const sh = (p.shield != null ? p.shield : p.barrier ? 25 : 0) * C.power;
    if (sh > 0) {
      pl.shield = Math.max(pl.shield, sh); pl.shieldMax = Math.max(sh, pl.shieldMax); pl.shieldT = dur;
      pl.reflect = p.reflect || 0; pl.thorns = (p.thorns || 0) * C.power; pl.wardEl = C.el;
    }
    if (p.heal) healPlayer(G, p.heal * pl.maxHp * C.power);
    addZone(G, C, { type: 'ward', follow: true, x: pl.x, y: pl.y - 6, radius: p.radius || 14, life: dur });
    spawnFx(G, 'shield', pl.x, pl.y - 6, 0.35, 14);
  } else {
    addObstacle(G, {
      type: 'barrier', x: C.cx, y: C.cy, r: p.radius || 20, life: dur, blocksEnemies: true, blocksShots: true,
      reflect: p.reflect || 0, thorns: (p.thorns || 0) * C.power, el: C.el, vfx: C.vfx, acc: 0, src: C.src,
    });
  }
}

/** Barrier upkeep: thorns to enemies touching it every 0.5 s. */
export function updateBarrier(G, o, dt) {
  if (!o.thorns) return;
  o.acc += dt;
  if (o.acc < 0.5) return;
  o.acc -= 0.5;
  for (const e of G.world.enemies) {
    if (e.dead || e.spawning) continue;
    const rr = o.r + e.r + 2;
    if ((e.x - o.x) ** 2 + (e.y - o.y) ** 2 <= rr * rr) damageEnemy(G, e, o.thorns, o.el, THORN_SRC);
  }
}
const THORN_SRC = { quiet: true, push: 8 };
