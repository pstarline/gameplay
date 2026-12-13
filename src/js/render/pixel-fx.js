// Game-feel effects for the pixel renderer (art-pixel coordinates):
// the float (bobber) where the line enters the water, its wake, splashes,
// rising and sinking bubble trails, rare-catch sparkles, rings, the catch-leap
// path and screen shake. Colours are hue-shifted ramps with dark-hue outlines.
import { rgbCss, mixRgb } from './sprite-util.js';

export const FOAM = [234, 246, 244];
const SPARK = [[255, 244, 196], [255, 214, 110], [232, 150, 60]];
const rnd = (a, b) => a + Math.random() * (b - a);

let rm = null;
/** prefers-reduced-motion, cached and kept live */
export function reducedMotion() {
  if (rm === null) {
    try {
      const q = matchMedia('(prefers-reduced-motion: reduce)');
      rm = q.matches;
      q.addEventListener('change', e => { rm = e.matches; });
    } catch { rm = false; }
  }
  return rm;
}

// Float sprites, top row first; the last row sits at the waterline.
// a antenna, R/r/d red ramp, w/W white band, k dark red-brown outline.
const FLOAT_BIG = ['..a..', '..a..', '.kRk.', 'kRrrk', 'krrdk', 'kwwWk', 'kwwWk', '.kdk.'];
const FLOAT_SMALL = ['.a.', 'kRk', 'krk', 'kwk', '.k.'];
const FLOAT_LYING = ['..kkkk..', '.kRrwWk.', 'akrrwWkk', '..kkkk..'];
const FC = { R: [255, 156, 112], r: [222, 62, 46], d: [150, 36, 40], w: [248, 242, 228], W: [196, 200, 204], k: [84, 22, 34] };

export function createFx() {
  const parts = [];
  let shakeT = 0, shakeA = 0, flashT = 0;

  const add = p => { if (parts.length < 420) parts.push(p); };

  return {
    parts,
    /** droplets thrown up from (x,y); p scales speed and size */
    splash(x, y, n, p, U, col = FOAM) {
      for (let i = 0; i < n; i++) {
        add({ kind: 'drop', x: x + rnd(-2, 2) * p, y, vx: rnd(-1, 1) * 70 * p * U, vy: -rnd(50, 130) * p * U, life: rnd(.4, .8), r: Math.max(1, Math.round(rnd(1.2, 3.2) * p * U)), g: 300 * U, col });
      }
    },
    /** foam V-wake arm pieces trailing a moving float */
    wake(x, y, vel, U) {
      const s = Math.sign(vel) || 1, sp = Math.min(1, Math.abs(vel) / 40);
      for (const side of [-1, 1]) add({ kind: 'wake', x: x - s * 2, y: y + (side > 0 ? 1 : 0), vx: -s * (6 + 10 * sp) * U * 2, vy: side * (2 + 6 * sp) * U * 2, life: .5 + .4 * sp, max: .9, w: sp > .5 ? 2 : 1, g: 0 });
    },
    /** rising bubbles (tired fish, surfacing air) */
    bubble(x, y, U) { add({ kind: 'bubble', x, y, vx: 0, vy: -20 * U, life: 1.2, g: 0 }); },
    /** bubbles that sink from the entry point: the diving trail */
    sink(x, y, U) { add({ kind: 'sink', x: x + rnd(-1.5, 1.5), y: y + 2, vx: rnd(-3, 3) * U, vy: rnd(26, 44) * U * 2, life: rnd(.8, 1.3), max: 1.3, g: -24 * U * 2 }); },
    /** expanding ellipse ring */
    ring(x, y, r0, r1, life, col = FOAM) { add({ kind: 'ring', x, y, r0, r1, life, max: life, col, g: 0, vx: 0, vy: 0 }); },
    /** twinkling four-point stars around a rare catch */
    spark(x, y, spread, U) {
      add({ kind: 'spark', x: x + rnd(-spread, spread), y: y + rnd(-spread * .6, spread * .6), vx: rnd(-8, 8) * U, vy: rnd(-16, -4) * U, life: rnd(.5, 1.1), max: 1.1, g: 0, c: Math.floor(rnd(0, 3)) });
    },
    shake(a, dur) { if (reducedMotion()) return; shakeA = Math.max(shakeA, a); shakeT = Math.max(shakeT, dur); },
    flash(dur) { if (!reducedMotion()) flashT = Math.max(flashT, dur); },
    /** integer art-pixel camera offset for this frame */
    offset(dt) {
      if (shakeT <= 0) return [0, 0];
      shakeT -= dt;
      const a = shakeA * Math.max(0, Math.min(1, shakeT / .25));
      if (shakeT <= 0) shakeA = 0;
      return [Math.round(rnd(-a, a)), Math.round(rnd(-a, a))];
    },
    flashAlpha(dt) { if (flashT <= 0) return 0; flashT -= dt; return Math.max(0, Math.min(.45, flashT * 6)); },
    clear() { parts.length = 0; shakeT = 0; flashT = 0; },

    /** advances and draws every particle; rowCol gives the sea colour per row, hY the horizon */
    draw(ctx, dt, rowCol, near, hY, ringFn) {
      for (let i = parts.length - 1; i >= 0; i--) {
        const p = parts[i];
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
        if (p.kind === 'sink') p.vy = Math.max(4, p.vy);
        if (p.life <= 0) { parts.splice(i, 1); continue; }
        const bx = Math.round(p.x), by = Math.round(p.y), sea = rowCol[Math.max(hY, Math.min(rowCol.length - 1, by))] || near;
        if (p.kind === 'ring') {
          const u = 1 - p.life / p.max;
          ringFn(p.x, p.y, p.r0 + (p.r1 - p.r0) * u, (p.r0 + (p.r1 - p.r0) * u) * .32, mixRgb(sea, p.col, .85 * (1 - u)));
          continue;
        }
        if (p.kind === 'wake') {
          if (by <= hY) continue;
          ctx.fillStyle = rgbCss(mixRgb(sea, FOAM, Math.min(.85, p.life / p.max + .15)));
          ctx.fillRect(bx, by, p.w + (p.life > .4 ? 1 : 0), 1);
          continue;
        }
        if (p.kind === 'bubble' || p.kind === 'sink') {
          if (by <= hY) continue;
          const k = p.kind === 'sink' ? p.life / p.max : .6;
          ctx.fillStyle = rgbCss(mixRgb(sea, FOAM, .25 + .5 * k));
          const x = bx + Math.round(Math.sin(p.life * 9));
          if (k > .45) { ctx.fillRect(x, by - 1, 1, 1); ctx.fillRect(x - 1, by, 1, 1); ctx.fillRect(x + 1, by, 1, 1); ctx.fillRect(x, by + 1, 1, 1); ctx.fillStyle = rgbCss(FOAM); ctx.fillRect(x - 1, by - 1, 1, 1); }
          else ctx.fillRect(x, by, 1, 1);
          continue;
        }
        if (p.kind === 'spark') {
          const tw = Math.sin(p.life * 22) > -.2, c = SPARK[p.c];
          ctx.fillStyle = rgbCss(c);
          ctx.fillRect(bx, by, 1, 1);
          if (tw && p.life > .3) {
            ctx.fillStyle = rgbCss(mixRgb(c, SPARK[2], .5));
            ctx.fillRect(bx - 1, by, 1, 1); ctx.fillRect(bx + 1, by, 1, 1); ctx.fillRect(bx, by - 1, 1, 1); ctx.fillRect(bx, by + 1, 1, 1);
            if (p.life > .7) { ctx.fillRect(bx - 2, by, 1, 1); ctx.fillRect(bx + 2, by, 1, 1); ctx.fillRect(bx, by - 2, 1, 1); ctx.fillRect(bx, by + 2, 1, 1); }
          }
          continue;
        }
        const col = p.col || FOAM;
        ctx.fillStyle = rgbCss(p.life > .25 ? col : mixRgb(col, sea, .5));
        ctx.fillRect(bx, by, p.r, p.r);
        if (p.r >= 2 && p.life > .3) { ctx.fillStyle = rgbCss(mixRgb(col, [120, 170, 190], .35)); ctx.fillRect(bx, by + p.r - 1, p.r, 1); }
      }
    },
  };
}

/**
 * The float. (x, y) is the waterline point. o: { big, sink 0..1, lean -1..1,
 * lying, glow (night light stick), hot (coral side marks), t }. Draws a foam collar at the waterline.
 */
export function drawFloat(ctx, x, y, sea, o = {}) {
  const rows = o.lying ? FLOAT_LYING : o.big ? FLOAT_BIG : FLOAT_SMALL, h = rows.length, w = rows[0].length;
  const sinkRows = Math.round((o.sink || 0) * (h - 1));
  const tipCol = o.glow ? mixRgb([120, 255, 196], [255, 255, 255], .3 + .3 * Math.sin((o.t || 0) * 5)) : [255, 214, 112];
  const x0 = Math.round(x - (w - 1) / 2), y0 = Math.round(y) - h + 1 + sinkRows;
  for (let r = 0; r < h; r++) {
    const yy = y0 + r;
    if (yy > Math.round(y)) break; // under water
    const shear = o.lying ? 0 : Math.round((o.lean || 0) * (h - 1 - r) / 3);
    for (let c = 0; c < w; c++) {
      const ch = rows[r][c];
      if (ch === '.') continue;
      const col = ch === 'a' ? tipCol : FC[ch];
      ctx.fillStyle = rgbCss(yy === Math.round(y) ? mixRgb(col, sea, .45) : col);
      ctx.fillRect(x0 + c + shear, yy, 1, 1);
    }
  }
  if (o.glow && sinkRows < h - 2) {
    const tx = x0 + (w >> 1) + (o.lying ? -3 : Math.round((o.lean || 0) * (h - 1) / 3)), ty = o.lying ? y0 + 2 : y0;
    ctx.fillStyle = rgbCss(mixRgb(sea, tipCol, .45));
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [-1, -1], [1, -1], [0, -2]]) ctx.fillRect(tx + dx, ty + dy, 1, 1);
  }
  if (o.hot) {                                      // ink gimmick: a deep, high-tension float blinks coral
    ctx.fillStyle = rgbCss([255, 106, 77]);
    for (let r = Math.max(0, sinkRows - 1); r < h; r++) { ctx.fillRect(x0 - 1, y0 + r, 1, 1); ctx.fillRect(x0 + w, y0 + r, 1, 1); }
  }
  // foam collar
  const cw = Math.max(2, (w >> 1) + 1 + (o.sink > .5 ? 1 : 0));
  ctx.fillStyle = rgbCss(mixRgb(sea, FOAM, .7));
  ctx.fillRect(Math.round(x) - cw, Math.round(y) + 1, 1, 1); ctx.fillRect(Math.round(x) + cw, Math.round(y) + 1, 1, 1);
  ctx.fillStyle = rgbCss(mixRgb(sea, FOAM, .4));
  ctx.fillRect(Math.round(x) - cw + 1, Math.round(y) + 1, cw * 2 - 1, 1);
}

/**
 * Catch-leap pose at time u (seconds since the catch). The fish jumps from
 * (x0, y0) in an arc toward the boat, holds still for a beat at the apex
 * (freeze frame) and drops in. Returns null once it is aboard.
 */
export const LEAP = { up: .42, hold: .14, down: .38 };
export function leapPose(u, x0, y0, L) {
  const { W, H } = L, apexY = H * .28, endX = W * .5, endY = H * 1.05;
  const t1 = LEAP.up, t2 = t1 + LEAP.hold, t3 = t2 + LEAP.down;
  if (u >= t3) return null;
  if (u < t1) {
    const a = u / t1, e = 1 - (1 - a) * (1 - a);
    return { x: x0 + (W * .5 - x0) * a * .6, y: y0 + (apexY - y0) * e, phase: 'up', a };
  }
  const ax = x0 + (W * .5 - x0) * .6;
  if (u < t2) return { x: ax, y: apexY, phase: 'hold', a: (u - t1) / LEAP.hold };
  const a = (u - t2) / LEAP.down;
  return { x: ax + (endX - ax) * a, y: apexY + (endY - apexY) * a * a, phase: 'down', a };
}
export const LEAP_END = LEAP.up + LEAP.hold + LEAP.down;
