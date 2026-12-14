// ult {dmg, radius (0 = whole room), life (s of effect), extras: freeze, stun, heal (fraction), stopTime (s),
//      shield, dps (per second over life to everything in range), push (px), summon {id,hp,dmg,rate,life}, cleanse}
// Aim: the whole room (radius 0) or a circle around the player.
import { damageEnemy, healPlayer, cleansePlayer } from '../combat.js';
import { applyStatus } from '../statuses.js';
import { addZone } from './common.js';
import { spawnAlly } from './trap.js';
import { knock } from '../physics.js';
import { hitStop, shake, edgeFlash } from '../juice.js';
import { elColor } from '../util.js';

function inRange(z, e) {
  if (!z.radius) return true;
  const rr = z.radius + e.r;
  return (e.x - z.x) ** 2 + (e.y - z.y) ** 2 <= rr * rr;
}

export function cast(G, C) {
  const p = C.p, pl = G.world.player;
  const z = addZone(G, C, { type: 'ult', x: pl.x, y: pl.y - 6, radius: p.radius || 0, life: Math.max(0.9, p.life || 0), dps: (p.dps || 0) * C.power, acc: 0 });
  for (const e of G.world.enemies) {
    if (e.dead || e.spawning || !inRange(z, e)) continue;
    if (p.freeze) applyStatus(G, e, 'freeze', 0, p.freeze);
    if (p.stun) applyStatus(G, e, 'stun', 0, p.stun);
    if (p.dmg) damageEnemy(G, e, p.dmg * C.power, C.el, C.src);
    if (p.push) { const dx = e.x - pl.x, dy = e.y - pl.y, l = Math.hypot(dx, dy) || 1; knock(e, dx / l, dy / l, p.push); }
  }
  if (p.summon) spawnAlly(G, C, pl.x + (pl.flip ? -18 : 18), pl.y, p.summon, 'golem');
  if (p.heal) { healPlayer(G, p.heal * pl.maxHp); if (p.cleanse !== false) cleansePlayer(G); }
  if (p.shield) { pl.shield = Math.max(pl.shield, p.shield * C.power); pl.shieldMax = pl.shield; pl.shieldT = Math.max(3, p.life || 3); }
  if (p.stopTime) G.stopTime = Math.max(G.stopTime, p.stopTime);
  C.cast.hits = Math.max(C.cast.hits, 1);
  hitStop(G, 0.1); shake(G, 6); edgeFlash(G, 0.4, elColor(G, C.el));
}

export function update(G, z, dt) {
  if (!(z.dps > 0)) return;
  z.acc += dt;
  if (z.acc < 0.5) return;
  z.acc -= 0.5;
  const q = z.src.quiet; z.src.quiet = true;
  for (const e of G.world.enemies) if (!e.dead && !e.spawning && inRange(z, e)) damageEnemy(G, e, z.dps * 0.5, z.el, z.src);
  z.src.quiet = q;
}
