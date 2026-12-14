// Tile registry: one canvas per tile, per theme. drawTile draws at the tile's top-left;
// tall tiles (pillar: 16×32) extend upward so their foot sits on the given tile.
import { toCanvas } from './pix.js';
import { buildCrypt, buildPractice } from './tiles-crypt.js';
import { buildLibrary, buildTower } from './tiles-upper.js';

export const TILE_IDS = ['floor0', 'floor1', 'floor2', 'floor3', 'wall', 'wallTop', 'door', 'doorOpen', 'pillar', 'deco0', 'deco1', 'deco2', 'deco3', 'deco4', 'deco5'];
export const THEMES = ['crypt', 'library', 'tower', 'practice'];

export function buildTiles() {
  const out = {};
  const builders = { crypt: buildCrypt, library: buildLibrary, tower: buildTower, practice: buildPractice };
  for (const th of THEMES) {
    const T = builders[th]();
    const m = {};
    for (const id of TILE_IDS) if (T[id]) m[id] = { c: toCanvas(T[id]), h: T[id].h };
    out[th] = m;
  }
  return out;
}

export function drawTile(tiles, ctx, theme, id, x, y) {
  const th = tiles[theme] || tiles.crypt;
  const t = th[id] || th.floor0;
  if (!t || !ctx) return;
  ctx.drawImage(t.c, Math.round(x), Math.round(y) - (t.h - 16));
}
