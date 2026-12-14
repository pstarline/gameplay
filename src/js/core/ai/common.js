// Shared enemy AI: movement helpers and the telegraph → attack pipeline.
// EVERY attack starts with a telegraph lasting max(attack.telegraph, 0.5 s; 0.7 s on floor 1) and emits
// 'telegraph'(enemy, attack) at its start. Zones: {type:'circle',x,y,r} | {type:'line',x,y,x2,y2,w}.
import { losClear, rayLength, moveCircle, descend } from '../physics.js';
import { hurtPlayer } from '../combat.js';
import { missChance } from '../statuses.js';
import { enemyShot } from '../projectiles.js';
import { spawnFx, spawnNumber, burst, shake } from '../juice.js';
import { segDist2 } from '../util.js';

export const MIN_TELE = 0.5, MIN_TELE_F1 = 0.7;
export function minTelegraph(G) { return G.floorNo === 1 ? MIN_TELE_F1 : MIN_TELE; }

const DIR = { x: 0, y: 0 };

/** What an enemy hunts: a decoy ally (shadow ward summon) within 140 px, else the player. */
export function targetOf(G, e) {
  const al = G.world.allies;
  if (al.length) {
    let best = null, bd = 140 * 140;
    for (let i = 0; i < al.length; i++) {
      const a = al[i];
      if (a.dead || !a.decoy) continue;
      const d = (a.x - e.x) ** 2 + (a.y - e.y) ** 2;
      if (d < bd) { bd = d; best = a; }
    }
    if (best) return best;
  }
  return G.world.player;
}

/** Moves toward (tx,ty): straight when visible, else along the BFS field toward the player. */
export function seek(G, e, tx, ty, dt, mul) {
  const sp = e.speed * e.spMul * (mul == null ? 1 : mul) * dt;
  if (sp <= 0) return;
  let dx = tx - e.x, dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  if (losClear(G.world, e.x, e.y, tx, ty) || !G.navField) { dx /= d; dy /= d; }
  else if (descend(G.world, G.navField, e.x, e.y, DIR)) { dx = DIR.x; dy = DIR.y; }
  else { dx /= d; dy /= d; }
  moveCircle(G.world, e, dx * sp, dy * sp, true);
  e.moving = true;
}

/** Keeps a preferred distance band from the player, strafing inside it. */
export function kite(G, e, dt, near, far) {
  const p = targetOf(G, e);
  const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy) || 1;
  if (d > far) return seek(G, e, p.x, p.y, dt, 1);
  const sp = e.speed * e.spMul * dt;
  if (sp <= 0) return;
  e.strafeT -= dt;
  if (e.strafeT <= 0) { e.strafeT = 1.2 + G.rng.next() * 1.6; e.strafe = -e.strafe; }
  let mx = (-dy / d) * e.strafe * 0.6, my = (dx / d) * e.strafe * 0.6;
  if (d < near) { mx -= dx / d; my -= dy / d; }
  const l = Math.hypot(mx, my) || 1;
  const hit = moveCircle(G.world, e, mx / l * sp, my / l * sp, true);
  if (hit) e.strafe = -e.strafe;
  e.moving = true;
}

function inRangeFor(G, e, a, d, p) {
  switch (a.kind) {
    case 'melee': return d <= e.r + p.r + (a.range || 18);
    case 'slam': return d <= (a.range || 130);
    case 'nova': return d <= (a.count ? 160 : (a.radius || 40) + 8);
    case 'summon': return true;
    case 'charge': return d <= (a.range || 110) + 10 && losClear(G.world, e.x, e.y, p.x, p.y);
    default: return d <= (a.range || 180) && losClear(G.world, e.x, e.y, p.x, p.y);
  }
}

/** Starts the first ready attack whose range condition holds (optionally only kinds in `kinds`). */
export function tryAttack(G, e, kinds) {
  if (e.atkGap > 0) return false;
  if (G.world.player.dead) return false;
  const p = targetOf(G, e);
  const d = Math.hypot(p.x - e.x, p.y - e.y);
  for (let i = 0; i < e.attacks.length; i++) {
    const a = e.attacks[i];
    if (e.cds[i] > 0) continue;
    if (kinds && kinds.indexOf(a.kind) < 0) continue;
    if (a.kind === 'summon' && countSummons(G, e) >= (a.max || 4)) continue;
    if (!inRangeFor(G, e, a, d, p)) continue;
    beginAttack(G, e, i);
    return true;
  }
  return false;
}

function countSummons(G, e) {
  let n = 0;
  for (const o of G.world.enemies) if (!o.dead && o.owner === e) n++;
  for (const s of G.world.spawns) if (s.owner === e) n++;
  return n;
}

export function beginAttack(G, e, i) {
  const a = e.attacks[i], p = targetOf(G, e), world = G.world;
  const dur = Math.max(a.telegraph || 0, minTelegraph(G));
  let nx = p.x - e.x, ny = p.y - e.y;
  const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
  const zones = [];
  const ox = e.x, oy = e.y - e.r * 0.5;
  switch (a.kind) {
    case 'melee': { const rg = a.range || 18; zones.push({ type: 'circle', x: e.x + nx * (e.r + rg * 0.5), y: e.y + ny * (e.r + rg * 0.5), r: rg * 0.6 + 5 }); break; }
    case 'slam': zones.push({ type: 'circle', x: p.x, y: p.y, r: a.radius || 22 }); break;
    case 'nova':
      if (a.count) { for (let k = 0; k < a.count; k++) { const an = (k / a.count) * Math.PI * 2; zones.push(lineZone(world, ox, oy, Math.cos(an), Math.sin(an), 60, 5)); } }
      else zones.push({ type: 'circle', x: e.x, y: e.y, r: a.radius || 40 });
      break;
    case 'charge': zones.push(lineZone(world, e.x, e.y, nx, ny, a.range || 110, e.r * 2 + 4)); break;
    case 'beam': zones.push(lineZone(world, ox, oy, nx, ny, a.range || 400, a.width || 8)); break;
    case 'spread': {
      const n = a.count || 3, arc = a.arc || 0.9;
      for (let k = 0; k < n; k++) {
        const an = Math.atan2(ny, nx) + (n > 1 ? (k / (n - 1) - 0.5) * arc : 0);
        zones.push(lineZone(world, ox, oy, Math.cos(an), Math.sin(an), Math.min(a.range || 160, 140), 6));
      }
      break;
    }
    case 'summon': {
      const n = a.count || 2;
      for (let k = 0; k < n; k++) {
        const an = G.rng.next() * Math.PI * 2, rr = 18 + G.rng.next() * 14;
        let sx = e.x + Math.cos(an) * rr, sy = e.y + Math.sin(an) * rr;
        if (rayLength(world, e.x, e.y, Math.cos(an), Math.sin(an), rr + 8) < rr + 8) { sx = e.x; sy = e.y; }
        zones.push({ type: 'circle', x: sx, y: sy, r: 8 });
      }
      break;
    }
    default: zones.push(lineZone(world, ox, oy, nx, ny, Math.min(a.range || 180, 140), 6)); // shot
  }
  e.tele = { i, atk: a, t: 0, dur, nx, ny, zones, kind: a.kind };
  e.anim = 'tell';
  G.emit('telegraph', e, a);
}

function lineZone(world, x, y, nx, ny, len, w) {
  const L = rayLength(world, x, y, nx, ny, len);
  return { type: 'line', x, y, x2: x + nx * L, y2: y + ny * L, w };
}

export function inZone(z, x, y, r) {
  if (z.type === 'circle') { const rr = z.r + r; return (x - z.x) ** 2 + (y - z.y) ** 2 <= rr * rr; }
  const rr = z.w / 2 + r;
  return segDist2(x, y, z.x, z.y, z.x2, z.y2) <= rr * rr;
}

function zoneHits(G, e, z, dmg) {
  const p = G.world.player;
  if (inZone(z, p.x, p.y - 4, p.r)) hurtPlayer(G, dmg, e);
  for (const al of G.world.allies) if (!al.dead && inZone(z, al.x, al.y, al.r)) { al.hp -= dmg; al.flash = 0.1; }
}

/** Advances a telegraph; fires the attack when it completes. */
export function updateTelegraph(G, e, dt) {
  const T = e.tele;
  T.t += dt;
  if (T.t < T.dur) return;
  e.tele = null;
  const a = T.atk;
  e.cds[T.i] = a.cd || 2;
  e.atkGap = e.boss ? 0.5 : 0.3;
  e.atkT = 0.3;
  G.stats.enemyAttacks = (G.stats.enemyAttacks || 0) + 1;
  if (G.onAttackFired) G.onAttackFired(e, T); // test/telemetry hook
  if (G.rng.next() < missChance(e)) { spawnNumber(G, e.x, e.y - e.r - 10, 0, false, '#aaa', '빗나감'); return; }
  const dmg = a.dmg || 5;
  switch (a.kind) {
    case 'melee': case 'slam':
      for (const z of T.zones) { zoneHits(G, e, z, dmg); spawnFx(G, 'hit.' + e.element, z.x, z.y, 0.3, z.r); burst(G, z.x, z.y, 8, '#ff8a6a', 60, 0.3, 1, 0); }
      if (a.kind === 'slam') shake(G, 2);
      break;
    case 'nova':
      if (a.count) for (const z of T.zones) { const dx = z.x2 - z.x, dy = z.y2 - z.y, l = Math.hypot(dx, dy) || 1; enemyShot(G, e, z.x, z.y, dx / l, dy / l, a.speed || 100, dmg, 3); }
      else {
        zoneHits(G, e, T.zones[0], dmg); spawnFx(G, 'hit.' + e.element, e.x, e.y, 0.35, T.zones[0].r); shake(G, 2);
        burst(G, e.x, e.y, 16, '#ffa060', 110, 0.45, 2, 0);
        if ((a.cd || 0) >= 30 || a.selfDestruct) selfDestruct(G, e); // one-shot burst (wisp, star shard)
      }
      break;
    case 'charge': {
      const z = T.zones[0], len = Math.hypot(z.x2 - z.x, z.y2 - z.y), sp = a.speed || 230;
      e.dash = { nx: T.nx, ny: T.ny, t: len / sp, speed: sp, dmg, hit: false };
      break;
    }
    case 'beam': {
      const z = T.zones[0];
      zoneHits(G, e, z, dmg);
      const f = spawnFx(G, '!beam', z.x, z.y, 0.18, z.w / 2, z.x2, z.y2); f.width = z.w; f.color = '#ffb0b0';
      shake(G, 1.5);
      break;
    }
    case 'summon':
      for (const z of T.zones) if (G.spawnEnemyNow) G.spawnEnemyNow(a.summon, z.x, z.y, e);
      break;
    default: // shot / spread
      for (const z of T.zones) { const dx = z.x2 - z.x, dy = z.y2 - z.y, l = Math.hypot(dx, dy) || 1; enemyShot(G, e, z.x, z.y, dx / l, dy / l, a.speed || 110, dmg, a.radius || 3); }
  }
}

/** The enemy is consumed by its own attack: no kill credit, no player rewards. */
export function selfDestruct(G, e) {
  e.dead = true; e.hp = 0; e.tele = null;
  G.world.corpses.push({ sprite: e.sprite, x: e.x, y: e.y, t: 0, flip: e.flip, r: e.r });
  spawnFx(G, 'death', e.x, e.y - e.r * 0.5, 0.4, e.r + 10);
}

/** Charge dash: contact damage once, stops at walls. */
export function updateDash(G, e, dt) {
  const D = e.dash, p = G.world.player;
  D.t -= dt;
  const hit = moveCircle(G.world, e, D.nx * D.speed * dt, D.ny * D.speed * dt, true);
  burst(G, e.x, e.y, 1, '#ccc', 20, 0.25, 1, 0);
  if (!D.hit && (p.x - e.x) ** 2 + (p.y - e.y) ** 2 <= (p.r + e.r + 2) ** 2) { D.hit = true; hurtPlayer(G, D.dmg, e); }
  if (hit || D.t <= 0) { e.dash = null; if (hit) { e.recoverT = 0.4; shake(G, 1.5); } }
}
