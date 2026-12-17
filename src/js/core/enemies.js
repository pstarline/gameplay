// Enemy entities: creation, spawn portals (0.8 s), per-frame update (statuses, knockback, AI), separation.
import { AI } from './ai/index.js';
import { updateTelegraph, updateDash } from './ai/common.js';
import { updateStatuses, speedMul, canAct } from './statuses.js';
import { integrateKnock } from './physics.js';
import { damageEnemy } from './combat.js';
import { hashRebuild, hashQuery } from './world.js';
import { spawnFx } from './juice.js';
import { TILE } from '../legacy-contract.js';

export const SPAWN_TIME = 0.8;

export function enemyDef(G, id) {
  return (G.data.ENEMIES && G.data.ENEMIES[id]) || (G.data.BOSSES && G.data.BOSSES[id]) || null;
}

export function makeEnemy(G, def, x, y, owner) {
  const isBoss = def.ai === 'boss' || !!(G.data.BOSSES && G.data.BOSSES[def.id] === def);
  const attacks = def.attacks || [];
  const e = {
    kind: 'enemy', id: def.id, def, x, y, r: def.r || 6, hp: def.hp || 10, maxHp: def.hp || 10,
    element: def.element || 'earth', speed: def.speed || 30, ai: isBoss ? 'boss' : (AI[def.ai] ? def.ai : 'chaser'),
    sprite: def.sprite || (isBoss ? 'boss.' : 'enemy.') + def.id, attacks,
    cds: attacks.map(() => 0.6 + G.rng.next() * 1.2), atkGap: 0, tele: null, dash: null, st: null,
    kx: 0, ky: 0, flash: 0, hurtT: 0, atkT: 0, animT: G.rng.next() * 2, flip: false, dead: false, moving: false,
    boss: isBoss, heavy: isBoss || def.ai === 'tank', spMul: 1, strafe: G.rng.chance(0.5) ? 1 : -1, strafeT: 0,
    hopT: 0, healT: 2 + G.rng.next() * 2, healWind: 0, recoverT: 0, owner: owner || null, shielded: false, invulnT: 0,
    phaseIdx: 0, phaseNo: 1, rot: 0, spawning: false, dummy: !!def.dummy,
  };
  return e;
}

/** Portal telegraph then spawn. */
export function queueSpawn(G, id, x, y, owner) {
  const def = enemyDef(G, id);
  if (!def) return null;
  const s = { def, x, y, t: 0, dur: SPAWN_TIME, owner: owner || null };
  G.world.spawns.push(s);
  return s;
}

/** Immediate spawn (summons after their own telegraph, splits). */
export function spawnEnemyNow(G, id, x, y, owner) {
  const def = enemyDef(G, id);
  if (!def) return null;
  const e = makeEnemy(G, def, x, y, owner);
  e.cds = e.cds.map((c) => c + 0.4);
  G.world.enemies.push(e);
  spawnFx(G, 'death', x, y - 4, 0.3, 8);
  return e;
}

export function updateSpawns(G, dt) {
  const sp = G.world.spawns;
  for (let i = sp.length - 1; i >= 0; i--) {
    const s = sp[i];
    s.t += dt;
    if (s.t < s.dur) continue;
    sp.splice(i, 1);
    const e = makeEnemy(G, s.def, s.x, s.y, s.owner);
    G.world.enemies.push(e);
    spawnFx(G, 'death', s.x, s.y - 4, 0.35, 10);
    if (G.onEnemySpawned) G.onEnemySpawned(e);
  }
}

const near = [];

export function updateEnemies(G, dt) {
  const world = G.world, es = world.enemies;
  hashRebuild(world.hash, es, world.w * TILE, world.h * TILE);
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (e.dead) continue;
    e.animT += dt;
    e.flash = Math.max(0, e.flash - dt); e.hurtT = Math.max(0, e.hurtT - dt); e.atkT = Math.max(0, e.atkT - dt);
    e.atkGap = Math.max(0, e.atkGap - dt);
    updateStatuses(G, e, dt, G.dot);
    if (e.dead) continue;
    integrateKnock(world, e, dt, true);
    e.moving = false;
    e.spMul = speedMul(e);
    if (!canAct(e)) continue;
    if (!e.tele) for (let k = 0; k < e.cds.length; k++) e.cds[k] -= dt;
    if (e.recoverT > 0) { e.recoverT -= dt; continue; }
    if (e.tele) updateTelegraph(G, e, dt);
    else if (e.dash) updateDash(G, e, dt);
    else if (!e.dummy) AI[e.ai].update(G, e, dt);
    const p = world.player;
    if (!e.dash && Math.abs(p.x - e.x) > 2) e.flip = p.x < e.x;
  }
  // soft separation so crowds do not stack
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (e.dead || e.dash) continue;
    const n = hashQuery(world.hash, e.x, e.y, e.r, near);
    for (let k = 0; k < n; k++) {
      const o = near[k];
      if (o === e || o.dash) continue;
      const dx = e.x - o.x, dy = e.y - o.y, rr = e.r + o.r, d2 = dx * dx + dy * dy;
      if (d2 >= rr * rr || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), push = (rr - d) * 0.25;
      const we = e.heavy && !o.heavy ? 0.2 : 1;
      e.kx += (dx / d) * push * 20 * we; e.ky += (dy / d) * push * 20 * we;
    }
  }
  // compact dead enemies; corpses fade
  let w = 0;
  for (let i = 0; i < es.length; i++) if (!es[i].dead) es[w++] = es[i];
  es.length = w;
  const cs = world.corpses;
  w = 0;
  for (let i = 0; i < cs.length; i++) { cs[i].t += dt; if (cs[i].t < 0.5) cs[w++] = cs[i]; }
  cs.length = w;
}

/** DoT source for statuses (no juice, no reactions). */
export function makeDot(G) {
  const src = { minor: true, player: true };
  return (e, dmg, el) => damageEnemy(G, e, dmg, el, src);
}
