// Player: movement (70 px/s), dodge roll (0.25 s i-frames, 1.2 s cd), hurt i-frames, ink & focus.
import { moveCircle, integrateKnock } from './physics.js';
import { burst, spawnFx } from './juice.js';
import { updateStatuses } from './statuses.js';

export const PLAYER = Object.freeze({
  speed: 70, r: 5, maxHp: 100, maxInk: 100, inkRegen: 14,
  dodgeDur: 0.25, dodgeCd: 1.2, dodgeSpeed: 200, hurtIframes: 0.6,
  maxFocus: 3, focusDrain: 1, focusRegen: 0.6, focusScale: 0.3,
});

export function createPlayer(element, x, y) {
  return {
    kind: 'player', x, y, r: PLAYER.r, element, sprite: 'wizard.' + element,
    hp: PLAYER.maxHp, maxHp: PLAYER.maxHp, ink: PLAYER.maxInk, maxInk: PLAYER.maxInk,
    focus: PLAYER.maxFocus, maxFocus: PLAYER.maxFocus,
    dirx: 1, diry: 0, mvx: 0, mvy: 0, moving: false, flip: false,
    dodgeT: 0, dodgeCd: 0, dodx: 0, dody: 0, iframes: 0, hurtT: 0, castT: 0, flash: 0,
    shield: 0, shieldMax: 0, shieldT: 0, reflect: 0, thorns: 0, wardEl: null,
    kx: 0, ky: 0, st: null, dead: false, animT: 0,
  };
}

/**
 * World-time update. `mx,my` joystick (|v| ≤ 1). Returns nothing.
 * Dodge is requested by G via startDodge (input event).
 */
export function updatePlayer(G, p, dt, mx, my) {
  p.animT += dt;
  p.iframes = Math.max(0, p.iframes - dt);
  p.hurtT = Math.max(0, p.hurtT - dt);
  p.castT = Math.max(0, p.castT - dt);
  p.flash = Math.max(0, p.flash - dt);
  p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  if (p.shieldT > 0) { p.shieldT -= dt; if (p.shieldT <= 0) { p.shield = 0; p.reflect = 0; p.thorns = 0; } }
  const world = G.world;
  if (p.dodgeT > 0) {
    p.dodgeT -= dt;
    moveCircle(world, p, p.dodx * PLAYER.dodgeSpeed * dt, p.dody * PLAYER.dodgeSpeed * dt, false);
    if (G.fxRng.next() < 0.6) burst(G, p.x, p.y - 2, 1, '#d8d8ff', 20, 0.3, 1, 0);
  } else {
    const l = Math.hypot(mx, my);
    if (l > 1) { mx /= l; my /= l; }
    const sm = p.st && p.st.chill && p.st.chill.on ? 1 - p.st.chill.p : 1;
    p.mvx = mx * PLAYER.speed * sm; p.mvy = my * PLAYER.speed * sm;
    p.moving = l > 0.1;
    if (p.moving) { p.dirx = mx / Math.max(l, 1e-6); p.diry = my / Math.max(l, 1e-6); if (Math.abs(mx) > 0.15) p.flip = mx < 0; }
    moveCircle(world, p, p.mvx * dt, p.mvy * dt, false);
  }
  integrateKnock(world, p, dt, false);
  updateStatuses(G, p, dt, NOOP_DOT);
  // ink regen (world time; slowed during focus)
  p.ink = Math.min(p.maxInk, p.ink + PLAYER.inkRegen * G.inkRegenMul * dt);
}
const NOOP_DOT = () => {};

/** Focus runs on real time: drains while drawing, regenerates otherwise. Returns world time scale. */
export function updateFocus(p, rdt, drawing) {
  if (drawing && p.focus > 0) {
    p.focus = Math.max(0, p.focus - PLAYER.focusDrain * rdt);
    return PLAYER.focusScale;
  }
  if (!drawing) p.focus = Math.min(p.maxFocus, p.focus + PLAYER.focusRegen * rdt);
  return 1;
}

export function startDodge(G, p, mx, my) {
  if (p.dodgeCd > 0 || p.dodgeT > 0 || p.dead) return false;
  let dx = mx, dy = my;
  const l = Math.hypot(dx, dy);
  if (l < 0.1) { dx = p.dirx; dy = p.diry; } else { dx /= l; dy /= l; }
  p.dodx = dx; p.dody = dy;
  p.dodgeT = PLAYER.dodgeDur; p.dodgeCd = PLAYER.dodgeCd;
  spawnFx(G, 'dodge', p.x, p.y - 6, 0.3, 10);
  G.emit('dodge');
  return true;
}

/** Current animation name for the wizard sprite. */
export function playerAnim(p) {
  if (p.dead) return 'die';
  if (p.dodgeT > 0) return 'dodge';
  if (p.hurtT > 0) return 'hurt';
  if (p.castT > 0) return 'cast';
  return p.moving ? 'walk' : 'idle';
}
