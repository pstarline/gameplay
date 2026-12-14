// Shared test helpers: fixture games, open arenas, synthetic gestures, stub canvas/art.
import { createGame } from '../../src/js/core/game.js';
import { T } from '../../src/js/core/world.js';
import { makeEnemy } from '../../src/js/core/enemies.js';
import { snapCamera } from '../../src/js/core/camera.js';
import { bfsField } from '../../src/js/core/physics.js';
import { DATA } from './fixtures.mjs';

export { DATA };
export const DT = 1 / 60;

/** A game whose current room is an open 30×18 arena with no waves (tests spawn enemies themselves). */
export function arenaGame(element, opts) {
  const o = opts || {};
  const game = createGame({ data: o.data || DATA, element, sub: o.sub, seed: o.seed || 1, mode: 'sim', art: o.art });
  const G = game._G, w = G.world;
  const W = o.w || 30, H = o.h || 18;
  const tiles = new Uint8Array(W * H), deco = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) tiles[y * W + x] = x === 0 || y === 0 || x === W - 1 || y === H - 1 ? T.WALL : T.FLOOR;
  const room = { w: W, h: H, tiles, deco, entry: { tx: 0, ty: 5 }, exit: { tx: W - 1, ty: 5 }, type: 'arena' };
  w.w = W; w.h = H; w.tiles = tiles; w.deco = deco; w.room = room; w.entry = room.entry; w.exit = room.exit;
  w.enemies.length = 0; w.spawns.length = 0; w.projectiles.length = 0; w.zones.length = 0; w.obstacles.length = 0; w.chest = null;
  G.run.type = 'arena'; G.run.cleared = false; w.doorsLocked = true;
  const p = w.player; p.x = 120; p.y = 140; p.ink = p.maxInk; p.hp = p.maxHp;
  if (o.shapes) G.shapes = o.shapes.slice();
  snapCamera(w.camera, w);
  G.navField = bfsField(w, p.x, p.y, G.navField);
  return { game, G, w, p };
}

/** Neutral target dummy-like enemy (element 'none' → ×1 matchups, no attacks unless given). */
export function addEnemy(G, x, y, over) {
  const def = Object.assign({ id: 'test', name: 'test', element: 'none', hp: 500, speed: 0, r: 6, ai: 'turret', attacks: [], sprite: 'enemy.test' }, over || {});
  const e = makeEnemy(G, def, x, y, null);
  G.world.enemies.push(e);
  return e;
}

/** Contract CastGesture at world position (wx,wy). */
export function gest(G, shape, wx, wy, o) {
  o = o || {};
  const cam = G.world.camera;
  const c = { x: wx - cam.x, y: wy - cam.y };
  const s = o.start ? { x: o.start.x - cam.x, y: o.start.y - cam.y } : { x: c.x - 20, y: c.y };
  const e = o.end ? { x: o.end.x - cam.x, y: o.end.y - cam.y } : { x: c.x + 20, y: c.y };
  let dx = e.x - s.x, dy = e.y - s.y;
  if (o.dir) { dx = o.dir.x; dy = o.dir.y; }
  const l = Math.hypot(dx, dy) || 1;
  return {
    shape, quality: o.quality || 'good', score: 0.8, reason: o.reason, points: [{ x: s.x, y: s.y, t: 0 }, { x: c.x, y: c.y, t: 0.1 }, { x: e.x, y: e.y, t: 0.2 }],
    center: c, start: s, end: e, dir: { x: dx / l, y: dy / l }, size: o.size == null ? 100 : o.size, length: o.length == null ? 160 : o.length,
    duration: 0.3, mirrored: false,
  };
}

/** Input object with a queue. */
export function scripted() {
  return { move: { x: 0, y: 0 }, drawing: false, q: [], poll() { const q = this.q; this.q = []; return q; } };
}

export function cast(game, input, g) { input.q.push({ type: 'cast', g }); game.update(DT, input); }

/** Advance `secs` of real time (hit-stop and focus included). */
export function run(game, input, secs) {
  const n = Math.round(secs / DT);
  for (let i = 0; i < n; i++) game.update(DT, input);
}

/** Canvas 2D stub counting calls. */
export function stubCtx() {
  const counts = {};
  const ctx = new Proxy({ globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '', textAlign: 'left' }, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'counts') return counts;
      const fn = () => { counts[k] = (counts[k] || 0) + 1; };
      t[k] = fn;
      return fn;
    },
    set(t, k, v) { t[k] = v; return true; },
  });
  return ctx;
}

/** Art stub implementing the contract API. `hasSprites` false → engine must draw placeholders. */
export function stubArt(hasSprites, throwing) {
  const calls = { sprite: 0, tile: 0, vfx: 0, status: 0 };
  return {
    calls,
    drawSprite(ctx, id) { calls.sprite++; ctx.fillRect(0, 0, 1, 1); },
    spriteSize() { return { w: 16, h: 20 }; },
    has() { return !!hasSprites; },
    drawTile(ctx) { calls.tile++; ctx.fillRect(0, 0, 16, 16); },
    vfx() { return { draw(ctx) { calls.vfx++; if (throwing) throw new Error('vfx boom'); ctx.fillRect(0, 0, 1, 1); } }; },
    drawStatus() { calls.status++; },
    palette() { return { main: '#fff', light: '#fff', dark: '#000', glow: '#fff' }; },
  };
}
