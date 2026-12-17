// Circle vs tile collision, obstacle push-out, knockback integration, line of sight, BFS navigation.
import { TILE } from '../legacy-contract.js';
import { isSolidTile } from './world.js';

function resolveTiles(world, e) {
  const r = e.r;
  const tx0 = Math.floor((e.x - r) / TILE), tx1 = Math.floor((e.x + r) / TILE);
  const ty0 = Math.floor((e.y - r) / TILE), ty1 = Math.floor((e.y + r) / TILE);
  let hit = false;
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      if (!isSolidTile(world, tx, ty)) continue;
      const rx = tx * TILE, ry = ty * TILE;
      const cx = e.x < rx ? rx : e.x > rx + TILE ? rx + TILE : e.x;
      const cy = e.y < ry ? ry : e.y > ry + TILE ? ry + TILE : e.y;
      let dx = e.x - cx, dy = e.y - cy;
      const d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-6) {
        const d = Math.sqrt(d2), push = r - d;
        e.x += (dx / d) * push; e.y += (dy / d) * push;
      } else {
        // centre inside the tile: push out along the shallowest axis
        const l = e.x - rx, rr = rx + TILE - e.x, u = e.y - ry, b = ry + TILE - e.y;
        const m = Math.min(l, rr, u, b);
        if (m === l) e.x = rx - r; else if (m === rr) e.x = rx + TILE + r;
        else if (m === u) e.y = ry - r; else e.y = ry + TILE + r;
      }
    }
  }
  return hit;
}

function resolveObstacles(world, e) {
  const obs = world.obstacles;
  for (let i = 0; i < obs.length; i++) {
    const o = obs[i];
    if (!o.blocksEnemies) continue;
    const dx = e.x - o.x, dy = e.y - o.y, rr = o.r + e.r;
    const d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) continue;
    const d = Math.sqrt(d2) || 0.001;
    e.x = o.x + (dx / d) * rr; e.y = o.y + (dy / d) * rr;
  }
}

/** Moves a circle entity by (dx,dy) with sub-steps; returns true if it touched a wall. */
export function moveCircle(world, e, dx, dy, blockedByObstacles) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
  const sx = dx / steps, sy = dy / steps;
  let hit = false;
  for (let i = 0; i < steps; i++) {
    e.x += sx; if (resolveTiles(world, e)) hit = true;
    e.y += sy; if (resolveTiles(world, e)) hit = true;
    if (blockedByObstacles) { resolveObstacles(world, e); if (resolveTiles(world, e)) hit = true; }
  }
  // never leave the room interior (border walls are one tile thick; big bodies could tunnel)
  if (e.kind === 'player') return hit; // the player may step into open door tiles
  const minX = TILE + e.r, maxX = world.w * TILE - TILE - e.r, minY = TILE + e.r * 0.5, maxY = world.h * TILE - TILE - 1;
  if (e.x < minX) { e.x = minX; hit = true; } else if (e.x > maxX) { e.x = maxX; hit = true; }
  if (e.y < minY) { e.y = minY; hit = true; } else if (e.y > maxY) { e.y = maxY; hit = true; }
  return hit;
}

/** Adds knockback of `px` pixels along (nx,ny) (unit). Decays exponentially (k=10). */
export function knock(e, nx, ny, px) {
  const m = e.heavy ? 0.35 : 1;
  e.kx += nx * px * 10 * m; e.ky += ny * px * 10 * m;
}

/** Integrates knockback velocity; returns true if a wall was hit. */
export function integrateKnock(world, e, dt, blocked) {
  if (Math.abs(e.kx) < 0.5 && Math.abs(e.ky) < 0.5) { e.kx = e.ky = 0; return false; }
  const hit = moveCircle(world, e, e.kx * dt, e.ky * dt, blocked);
  const f = Math.exp(-10 * dt);
  e.kx *= f; e.ky *= f;
  return hit;
}

/** True when no solid tile lies between a and b (sampled every 6 px). */
export function losClear(world, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const n = Math.ceil(Math.hypot(dx, dy) / 6);
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (isSolidTile(world, Math.floor((ax + dx * t) / TILE), Math.floor((ay + dy * t) / TILE))) return false;
  }
  return true;
}

/** Distance (px) a ray from (x,y) along (nx,ny) travels before hitting a solid tile, up to max. */
export function rayLength(world, x, y, nx, ny, max) {
  for (let d = 4; d < max; d += 4) {
    if (isSolidTile(world, Math.floor((x + nx * d) / TILE), Math.floor((y + ny * d) / TILE))) return d;
  }
  return max;
}

const NB = [1, 0, -1, 0, 0, 1, 0, -1];
let queue = new Int32Array(0);
/** BFS distance field (tiles) from the tile containing (x,y). Reuses `field` when large enough. */
export function bfsField(world, x, y, field) {
  const n = world.w * world.h;
  if (!field || field.length < n) field = new Int16Array(n);
  if (queue.length < n) queue = new Int32Array(n);
  field.fill(-1, 0, n);
  const sx = Math.floor(x / TILE), sy = Math.floor(y / TILE);
  if (sx < 0 || sy < 0 || sx >= world.w || sy >= world.h) return field;
  let qh = 0, qt = 0;
  field[sy * world.w + sx] = 0; queue[qt++] = sy * world.w + sx;
  while (qh < qt) {
    const c = queue[qh++], cx = c % world.w, cy = (c / world.w) | 0, d = field[c];
    for (let k = 0; k < 8; k += 2) {
      const nx = cx + NB[k], ny = cy + NB[k + 1];
      if (nx < 0 || ny < 0 || nx >= world.w || ny >= world.h) continue;
      const ni = ny * world.w + nx;
      if (field[ni] !== -1 || isSolidTile(world, nx, ny)) continue;
      field[ni] = d + 1; queue[qt++] = ni;
    }
  }
  return field;
}

/** Writes a unit direction from (x,y) that descends `field` (toward its source) into out. */
export function descend(world, field, x, y, out) {
  const tx = Math.floor(x / TILE), ty = Math.floor(y / TILE);
  const w = world.w;
  let best = tx >= 0 && ty >= 0 && tx < w && ty < world.h ? field[ty * w + tx] : -1;
  let bx = 0, by = 0;
  if (best < 0) best = 32767;
  for (let k = 0; k < 8; k += 2) {
    const nx = tx + NB[k], ny = ty + NB[k + 1];
    if (nx < 0 || ny < 0 || nx >= w || ny >= world.h) continue;
    const v = field[ny * w + nx];
    if (v >= 0 && v < best) { best = v; bx = NB[k]; by = NB[k + 1]; }
  }
  if (bx === 0 && by === 0) { out.x = 0; out.y = 0; return false; }
  // aim at the centre of the next tile so entities do not hug corners
  const cx = (tx + bx + 0.5) * TILE - x, cy = (ty + by + 0.5) * TILE - y;
  const l = Math.hypot(cx, cy) || 1;
  out.x = cx / l; out.y = cy / l;
  return true;
}
