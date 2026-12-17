// Camera: smoothed follow, room clamping, screen shake, logical screen ↔ world conversion.
import { VIEW_W, VIEW_H, TILE } from '../legacy-contract.js';

export function createCamera() {
  return { x: 0, y: 0, ox: 0, oy: 0, shake: 0, shakeT: 0, w: VIEW_W, h: VIEW_H };
}

function targetOf(cam, world, px, py) {
  const rw = world.w * TILE, rh = world.h * TILE;
  let tx = px - VIEW_W / 2, ty = py - VIEW_H / 2;
  tx = rw <= VIEW_W ? (rw - VIEW_W) / 2 : Math.max(0, Math.min(rw - VIEW_W, tx));
  ty = rh <= VIEW_H ? (rh - VIEW_H) / 2 : Math.max(0, Math.min(rh - VIEW_H, ty));
  return [tx, ty];
}

/** Snap the camera onto the player (room entry). */
export function snapCamera(cam, world) {
  const p = world.player; if (!p) return;
  const [tx, ty] = targetOf(cam, world, p.x, p.y);
  cam.x = tx; cam.y = ty; cam.shake = 0; cam.ox = cam.oy = 0;
}

/** dt = real seconds (camera keeps moving during hit-stop for feel). */
export function updateCamera(cam, world, dt, reduceMotion, rng) {
  const p = world.player; if (!p) return;
  const look = 14;
  const [tx, ty] = targetOf(cam, world, p.x + p.dirx * look, p.y + p.diry * look * 0.6);
  const k = 1 - Math.exp(-7 * dt);
  cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * k;
  if (cam.shake > 0 && !reduceMotion) {
    cam.ox = (rng.next() * 2 - 1) * cam.shake; cam.oy = (rng.next() * 2 - 1) * cam.shake;
    cam.shake = Math.max(0, cam.shake - dt * 30);
  } else { cam.ox = cam.oy = 0; cam.shake = 0; }
}

export function addShake(cam, amt, reduceMotion) {
  if (reduceMotion) return;
  cam.shake = Math.min(6, Math.max(cam.shake, amt));
}

/** Logical screen → world (ignores shake so aiming is stable). */
export function toWorld(cam, sx, sy, out) { out.x = sx + cam.x; out.y = sy + cam.y; return out; }
export function toScreen(cam, wx, wy, out) { out.x = wx - cam.x; out.y = wy - cam.y; return out; }
/** Integer render offset (world → screen translation incl. shake). */
export function renderOffsetX(cam) { return Math.round(-cam.x + cam.ox); }
export function renderOffsetY(cam) { return Math.round(-cam.y + cam.oy); }
