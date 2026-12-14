// Procedural room layouts on the 16 px grid: 24×13 (one screen) up to 40×24 (scrolling).
// Border walls, entry door (west), exit door (east), pillars, decor. Every floor tile is reachable.
import { T } from './world.js';

export const ROOM_SIZES = Object.freeze({ minW: 24, maxW: 40, minH: 13, maxH: 24 });

function fixed(type) {
  if (type === 'rest' || type === 'practice') return [24, 13];
  if (type === 'boss') return [30, 18];
  return null;
}

/** Returns {w,h,tiles,deco,entry,exit}. deco: 0..3 floor variant, 10..15 decor overlay id (deco0..5). */
export function generateRoom(rng, type) {
  const f = fixed(type);
  const w = f ? f[0] : rng.int(ROOM_SIZES.minW, ROOM_SIZES.maxW);
  const h = f ? f[1] : rng.int(ROOM_SIZES.minH, ROOM_SIZES.maxH);
  for (let attempt = 0; attempt < 30; attempt++) {
    const room = build(rng, w, h, type, attempt < 25);
    if (room) return room;
  }
  return build(rng, w, h, type, false);
}

function build(rng, w, h, type, withPillars) {
  const tiles = new Uint8Array(w * h), deco = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const border = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    tiles[y * w + x] = border ? T.WALL : T.FLOOR;
    deco[y * w + x] = rng.next() < 0.7 ? 0 : rng.int(1, 3);
  }
  const entry = { tx: 0, ty: rng.int(3, h - 4) };
  const exit = { tx: w - 1, ty: rng.int(3, h - 4) };
  tiles[entry.ty * w] = T.DOOR;
  tiles[exit.ty * w + exit.tx] = T.DOOR;
  if (withPillars && type !== 'practice') {
    const area = (w - 2) * (h - 2);
    const n = type === 'rest' ? 2 : Math.floor(area / (type === 'boss' ? 70 : 55));
    const cx = w / 2, cy = h / 2;
    for (let i = 0; i < n; i++) {
      const big = rng.chance(0.35);
      const s = big ? 2 : 1;
      const px = rng.int(2, w - 3 - s + 1), py = rng.int(2, h - 3 - s + 1);
      if (Math.abs(px - entry.tx) + Math.abs(py - entry.ty) < 5) continue;
      if (Math.abs(px - exit.tx) + Math.abs(py - exit.ty) < 5) continue;
      if (Math.abs(px - cx) < 2.5 && Math.abs(py - cy) < 2) continue; // chest / boss spot
      for (let yy = py; yy < py + s; yy++) for (let xx = px; xx < px + s; xx++) tiles[yy * w + xx] = T.PILLAR;
    }
  }
  // decor (non-solid) away from doors
  for (let i = 0; i < (w * h) / 22; i++) {
    const x = rng.int(1, w - 2), y = rng.int(1, h - 2);
    if (tiles[y * w + x] === T.FLOOR) deco[y * w + x] = 10 + rng.int(0, 5);
  }
  // reachability: flood from inside the entry; seal unreachable pockets
  const seen = flood(tiles, w, h, 1, entry.ty);
  if (!seen[exit.ty * w + exit.tx - 1]) return null;
  let floor = 0;
  for (let i = 0; i < w * h; i++) {
    if (tiles[i] !== T.FLOOR) continue;
    if (!seen[i]) tiles[i] = T.PILLAR; else floor++;
  }
  if (floor < (w - 2) * (h - 2) * 0.7) return null;
  return { w, h, tiles, deco, entry, exit, type };
}

/** 4-way flood fill over non-solid tiles (FLOOR, DOOR_OPEN) from (sx,sy). */
export function flood(tiles, w, h, sx, sy) {
  const seen = new Uint8Array(w * h);
  const q = [sy * w + sx];
  seen[sy * w + sx] = 1;
  while (q.length) {
    const c = q.pop(), x = c % w, y = (c / w) | 0;
    const nb = [c - 1, c + 1, c - w, c + w];
    const ok = [x > 0, x < w - 1, y > 0, y < h - 1];
    for (let k = 0; k < 4; k++) {
      if (!ok[k]) continue;
      const n = nb[k];
      if (seen[n] || (tiles[n] !== T.FLOOR && tiles[n] !== T.DOOR_OPEN)) continue;
      seen[n] = 1; q.push(n);
    }
  }
  return seen;
}

/** Tile id for rendering (art.drawTile ids). */
export function tileId(room, x, y) {
  const w = room.w, t = room.tiles[y * w + x];
  if (t === T.WALL) {
    const below = y + 1 < room.h ? room.tiles[(y + 1) * w + x] : T.WALL;
    return below === T.WALL || below === T.DOOR || below === T.DOOR_OPEN ? 'wallTop' : 'wall';
  }
  if (t === T.PILLAR) return 'pillar';
  if (t === T.DOOR) return 'door';
  if (t === T.DOOR_OPEN) return 'doorOpen';
  const d = room.deco[y * w + x];
  return 'floor' + (d < 4 ? d : 0);
}

/** Decor overlay id or null. */
export function decoId(room, x, y) {
  const d = room.deco[y * room.w + x];
  return d >= 10 ? 'deco' + (d - 10) : null;
}
