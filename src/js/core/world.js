// World container: tile map, entity lists, spatial hash for enemies.
import { TILE } from '../legacy-contract.js';
import { createCamera } from './camera.js';
import { createParticles, createNumbers, createGlows, createFxPool } from './juice.js';

/** Tile codes. Solid: WALL, PILLAR, DOOR (locked). */
export const T = Object.freeze({ FLOOR: 0, WALL: 1, PILLAR: 2, DOOR: 3, DOOR_OPEN: 4 });

export function createWorld() {
  return {
    w: 0, h: 0, tiles: null, deco: null, theme: 'crypt', tilesVersion: 0,
    player: null,
    enemies: [], projectiles: [], allies: [], obstacles: [], zones: [], spawns: [], corpses: [],
    chest: null, entry: null, exit: null, doorsLocked: false,
    camera: createCamera(),
    hash: createHash(32, 512),
    particles: createParticles(640),
    numbers: createNumbers(64),
    glows: createGlows(8, 48),
    fx: createFxPool(192),
    navDist: null, navTarget: -1, navT: 0,
  };
}

export function tileAt(world, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= world.w || ty >= world.h) return T.WALL;
  return world.tiles[ty * world.w + tx];
}
export function isSolidTile(world, tx, ty) {
  const t = tileAt(world, tx, ty);
  return t === T.WALL || t === T.PILLAR || t === T.DOOR;
}
export function solidAt(world, x, y) {
  return isSolidTile(world, Math.floor(x / TILE), Math.floor(y / TILE));
}

// ───────── spatial hash (uniform grid, rebuilt per frame, zero allocation) ─────────
export function createHash(cell, maxItems) {
  return { cell, cols: 0, rows: 0, heads: new Int32Array(0), next: new Int32Array(maxItems), list: null };
}

export function hashRebuild(hash, list, worldW, worldH) {
  const cols = Math.max(1, Math.ceil(worldW / hash.cell)), rows = Math.max(1, Math.ceil(worldH / hash.cell));
  if (hash.heads.length < cols * rows) hash.heads = new Int32Array(cols * rows);
  if (hash.next.length < list.length) hash.next = new Int32Array(list.length * 2);
  hash.cols = cols; hash.rows = rows; hash.list = list;
  hash.heads.fill(-1, 0, cols * rows);
  for (let i = 0; i < list.length; i++) {
    const e = list[i];
    let cx = Math.floor(e.x / hash.cell), cy = Math.floor(e.y / hash.cell);
    cx = cx < 0 ? 0 : cx >= cols ? cols - 1 : cx; cy = cy < 0 ? 0 : cy >= rows ? rows - 1 : cy;
    const c = cy * cols + cx;
    hash.next[i] = hash.heads[c]; hash.heads[c] = i;
  }
}

/** Collects live entities whose circle overlaps (x,y,r) into out; returns count. */
export function hashQuery(hash, x, y, r, out) {
  out.length = 0;
  const list = hash.list; if (!list) return 0;
  const c = hash.cell, pad = r + 16;
  const x0 = Math.max(0, Math.floor((x - pad) / c)), x1 = Math.min(hash.cols - 1, Math.floor((x + pad) / c));
  const y0 = Math.max(0, Math.floor((y - pad) / c)), y1 = Math.min(hash.rows - 1, Math.floor((y + pad) / c));
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      for (let i = hash.heads[cy * hash.cols + cx]; i !== -1; i = hash.next[i]) {
        const e = list[i];
        if (!e || e.dead) continue;
        const dx = e.x - x, dy = e.y - y, rr = r + e.r;
        if (dx * dx + dy * dy <= rr * rr) out.push(e);
      }
    }
  }
  return out.length;
}

/** Nearest live enemy to (x,y) within maxR (Infinity ok), excluding `skip` (array or null). */
export function nearestEnemy(world, x, y, maxR, skip) {
  let best = null, bd = maxR * maxR;
  const es = world.enemies;
  for (let i = 0; i < es.length; i++) {
    const e = es[i];
    if (e.dead || e.spawning) continue;
    if (skip && skip.indexOf(e) >= 0) continue;
    const dx = e.x - x, dy = e.y - y, d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
