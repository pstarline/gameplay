// Projectile simulation for player spells (bolt/pierce/ally shots) and enemy shots.
import { TILE } from '../legacy-contract.js';
import { isSolidTile, hashQuery } from './world.js';
import { damageEnemy, areaDamage, hurtPlayer } from './combat.js';
import { releaseCast } from './spells/common.js';
import { spawnFx, burst } from './juice.js';
import { elColor } from './util.js';

const near = [];

function impact(G, pr) {
  if (pr.owner === 'player' && pr.splash > 0) {
    areaDamage(G, pr.x, pr.y, pr.splash, pr.dmg * 0.6, pr.el, pr.lastHit, pr.src);
    spawnFx(G, 'hit.' + pr.el, pr.x, pr.y, 0.3, pr.splash);
  }
  burst(G, pr.x, pr.y, 5, pr.owner === 'player' ? elColor(G, pr.el) : '#ff6a6a', 50, 0.25, 1, 0);
  pr.dead = true;
}

function steer(pr, dt) {
  const t = pr.target;
  if (!t || t.dead || pr.homing <= 0) return;
  const dx = t.x - pr.x, dy = t.y - t.r * 0.5 - pr.y, l = Math.hypot(dx, dy) || 1;
  const k = Math.min(1, pr.homing * 8 * dt);
  pr.vx += (dx / l * pr.speed - pr.vx) * k; pr.vy += (dy / l * pr.speed - pr.vy) * k;
  const s = Math.hypot(pr.vx, pr.vy) || 1;
  pr.vx = pr.vx / s * pr.speed; pr.vy = pr.vy / s * pr.speed;
}

function blockedByObstacle(G, pr) {
  const obs = G.world.obstacles;
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i];
    if (!o.blocksShots || o.dead) continue;
    const rr = o.r + pr.r;
    if ((pr.x - o.x) ** 2 + (pr.y - o.y) ** 2 <= rr * rr) return o;
  }
  return null;
}

function updatePlayerShot(G, pr) {
  const n = hashQuery(G.world.hash, pr.x, pr.y, pr.r + 2, near);
  for (let i = 0; i < n; i++) {
    const e = near[i];
    if (pr.hitList.indexOf(e) >= 0) continue;
    pr.hitList.push(e); pr.lastHit = e;
    damageEnemy(G, e, pr.dmg, pr.el, pr.src);
    if (pr.kind === 'pierce') {
      if (pr.pierce <= 0) { impact(G, pr); return; }
      pr.pierce--;
    } else { impact(G, pr); return; }
  }
}

function updateEnemyShot(G, pr) {
  const o = blockedByObstacle(G, pr);
  if (o) { spawnFx(G, 'shield', pr.x, pr.y, 0.2, 6); if (o.reflect && G.rng.chance(o.reflect)) reflect(G, pr); else impact(G, pr); return; }
  const p = G.world.player;
  const rr = p.r + pr.r;
  if (!p.dead && (pr.x - p.x) ** 2 + (pr.y - (p.y - 5)) ** 2 <= rr * rr) {
    if (p.dodgeT > 0 || p.iframes > 0) return; // passes through while invulnerable
    if (p.shield > 0 && p.reflect > 0 && G.rng.chance(p.reflect)) { reflect(G, pr); return; }
    hurtPlayer(G, pr.dmg, pr.source);
    impact(G, pr); return;
  }
  const al = G.world.allies;
  for (let i = 0; i < al.length; i++) {
    const a = al[i]; if (a.dead) continue;
    const r2 = a.r + pr.r;
    if ((pr.x - a.x) ** 2 + (pr.y - a.y) ** 2 <= r2 * r2) { a.hp -= pr.dmg; a.flash = 0.1; impact(G, pr); return; }
  }
}

function reflect(G, pr) {
  pr.owner = 'player'; pr.vx = -pr.vx; pr.vy = -pr.vy; pr.age = 0; pr.kind = 'bolt';
  pr.el = G.element; pr.vfx = G.element + '.bolt'; pr.hitList.length = 0; pr.src = REFLECT_SRC; pr.cast = null;
  spawnFx(G, 'shield', pr.x, pr.y, 0.25, 8);
}
const REFLECT_SRC = { push: 8, player: true };

/** dtEnemy = 0 while time is stopped (ult stopTime) so enemy shots hang in the air. */
export function updateProjectiles(G, dt, dtEnemy) {
  const list = G.world.projectiles, world = G.world;
  for (let i = 0; i < list.length; i++) {
    const pr = list[i];
    if (pr.dead) continue;
    const d = pr.owner === 'enemy' ? dtEnemy : dt;
    if (d <= 0) continue;
    pr.age += d;
    if (pr.age >= pr.life) { if (pr.owner === 'player' && pr.splash > 0) impact(G, pr); pr.dead = true; continue; }
    if (pr.owner === 'player') steer(pr, d);
    // sub-step fast shots so they cannot tunnel through 16 px walls or small enemies
    const dist = Math.hypot(pr.vx, pr.vy) * d;
    const steps = Math.max(1, Math.ceil(dist / 5));
    for (let s = 0; s < steps && !pr.dead; s++) {
      pr.x += pr.vx * d / steps; pr.y += pr.vy * d / steps;
      if (isSolidTile(world, Math.floor(pr.x / TILE), Math.floor(pr.y / TILE))) { impact(G, pr); break; }
      if (pr.owner === 'player') updatePlayerShot(G, pr); else updateEnemyShot(G, pr);
    }
  }
  // compact (in place, no allocation)
  let w = 0;
  for (let i = 0; i < list.length; i++) {
    const pr = list[i];
    if (pr.dead) { if (pr.cast) releaseCast(G, pr.cast); continue; }
    list[w++] = pr;
  }
  list.length = w;
}

/** Fires an enemy projectile. */
export function enemyShot(G, e, x, y, nx, ny, speed, dmg, r) {
  G.world.projectiles.push({
    owner: 'enemy', x, y, vx: nx * speed, vy: ny * speed, speed, r: r || 3, dmg, el: e.element, life: 3, age: 0,
    pierce: 0, hitList: [], homing: 0, target: null, splash: 0, cast: null, src: null, vfx: 'eproj.' + e.element,
    kind: 'eshot', width: 0, seed: 0, dead: false, len: 0, source: e,
  });
}
