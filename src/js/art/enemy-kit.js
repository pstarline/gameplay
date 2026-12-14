// Shared enemy animation builder. Each enemy supplies draw(p, s) for a pose:
//   s = {a:'idle'|'walk'|'tell'|'attack'|'hurt', i (frame), t (0..1 cycle phase)}
// The kit adds outlines, a blinking red outline on 'tell' (wind-up is always readable),
// and a generic squash + dissolve + smoke 'die'.
import { Pix, C, rng } from './pix.js';
import { OUT } from './palette.js';

export const TELL_OUT = '#ff2448';
const FR = { idle: 4, walk: 4, tell: 4, attack: 3, hurt: 2, phase: 6 };
const FPS = { idle: 5, walk: 8, tell: 10, attack: 10, hurt: 10, die: 10, phase: 8 };

function squash(src, sy, sx = 1) {
  const p = new Pix(src.w, src.h), cx = src.w / 2;
  for (let y = 0; y < src.h; y++) for (let x = 0; x < src.w; x++) {
    const fy = src.h - 1 - (src.h - 1 - y) / sy, fx = cx + (x - cx) / sx;
    const c = src.get(Math.round(fx), Math.round(fy));
    if (c) p.d[y * p.w + x] = c;
  }
  return p;
}

function dissolve(src, amt, seed, puffCols) {
  const p = src.copy(), r = rng(seed);
  for (let i = 0; i < p.d.length; i++) if (p.d[i] && r() < amt) p.d[i] = 0;
  // smoke puffs
  const n = Math.round(4 + amt * 8), cx = p.w / 2, cy = p.h * 0.65;
  for (let k = 0; k < n; k++) {
    const a = r() * Math.PI * 2, d = (2 + r() * p.w * 0.35) * (0.5 + amt);
    const x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d * 0.6 - amt * 3);
    const c = puffCols[k % puffCols.length];
    p.set(x, y, c); if (amt > 0.5 && k % 2) { p.set(x + 1, y, c); p.set(x, y - 1, c); }
  }
  return p;
}

/**
 * def: {w, h, ax?, ay?, shadow?, draw(p,s), frames?:{anim:n}, fps?:{}, puff?:[hex], noTell?:bool}
 * Returns a SpriteBank definition.
 */
export function buildEnemy(def) {
  const frames = { ...FR, ...(def.frames || {}) }, fps = { ...FPS, ...(def.fps || {}) };
  const mk = (a, i) => {
    const p = new Pix(def.w, def.h);
    def.draw(p, { a, i, t: i / frames[a] });
    const red = a === 'tell' && i % 2 === 0;
    p.outline(red ? TELL_OUT : OUT);
    if (def.post) def.post(p, { a, i, t: i / frames[a] });
    return p;
  };
  const anims = {};
  for (const a of def.anims || ['idle', 'walk', 'tell', 'attack', 'hurt']) {
    anims[a] = { frames: Array.from({ length: frames[a] }, (_, i) => mk(a, i)), fps: fps[a], loop: a === 'idle' || a === 'walk' || a === 'tell' };
  }
  const base = def.dieBase ? mk('hurt', 1) : anims.hurt.frames[0];
  const puff = (def.puff || ['#e8e0f0', '#b0a8c8']).map(C);
  anims.die = {
    frames: [base, squash(base, 0.75, 1.15), dissolve(squash(base, 0.6, 1.25), 0.35, 3, puff), dissolve(squash(base, 0.45, 1.3), 0.7, 5, puff), dissolve(squash(base, 0.3, 1.3), 0.97, 7, puff)],
    fps: fps.die, loop: false,
  };
  return { ax: def.ax ?? (def.w >> 1), ay: def.ay ?? def.h, shadow: def.shadow ?? Math.round(def.w / 3), w: def.bw ?? def.w - 4, h: def.bh ?? def.h - 4, anims };
}

/** Common 2px eye with a glint. */
export function eye(p, x, y, iris = OUT, glint = '#ffffff') { p.set(x, y, iris); p.set(x, y + 1, iris); p.set(x, y, glint === null ? iris : glint); p.set(x, y + 1, iris); }
/** Wave helper for cycle phase t. */
export const wave = (t, k = 1) => Math.sin(t * Math.PI * 2 * k);
