// ward {shield (HP absorbed) | barrier:true (blocks enemies+shots), dur, radius, reflect 0..1, heal (fraction of maxHp), thorns}
// Aim: self shield if the rune centre is within 28 px of the player, else a barrier at the centre.
import { healPlayer, damageEnemy } from '../combat.js';
import { addZone, addObstacle } from './common.js';
import { spawnAlly } from './trap.js';
import { knock } from '../physics.js';
import { spawnFx } from '../juice.js';
import { applyStatus } from '../statuses.js';

/** Ward statuses (and time stop) hit enemies inside the ward radius when it is raised. */
function wardPulse(G, C, x, y, r) {
  const p = C.p;
  if (p.stopTime) G.stopTime = Math.max(G.stopTime, p.stopTime);
  if (p.summon) spawnAlly(G, C, x + 14, y + 6, p.summon);
  if ((!C.status || !C.status.length) && !p.push) return;
  for (const e of G.world.enemies) {
    if (e.dead || e.spawning) continue;
    const rr = r + e.r + (p.push ? 12 : 0);
    const dx = e.x - x, dy = e.y - y;
    if (dx * dx + dy * dy > rr * rr) continue;
    if (p.push) { const l = Math.hypot(dx, dy) || 1; knock(e, dx / l, dy / l, p.push); }
    if (C.status) for (const s of C.status) if (s.chance == null || G.rng.chance(s.chance)) applyStatus(G, e, s.id, s.power, s.dur);
  }
}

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
    wardPulse(G, C, pl.x, pl.y - 6, p.radius || 24);
  } else {
    wardPulse(G, C, C.cx, C.cy, p.radius || 20);
    addObstacle(G, {
      type: 'barrier', x: C.cx, y: C.cy, r: p.radius || 20, life: dur, blocksEnemies: true, blocksShots: true,
      reflect: p.reflect || 0, thorns: (p.thorns || 0) * C.power, el: C.el, vfx: C.vfx, acc: 0, src: C.src, thornSrc: { quiet: true, push: 8, status: C.status, player: true, cast: null },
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
    if ((e.x - o.x) ** 2 + (e.y - o.y) ** 2 <= rr * rr) damageEnemy(G, e, o.thorns, o.el, o.thornSrc || THORN_SRC);
  }
}
const THORN_SRC = { quiet: true, push: 8 };
