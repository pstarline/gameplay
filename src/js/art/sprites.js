// Sprite registry: packs Pix animation frames into one sheet per sprite and draws them.
import { packFrames, makeCanvas, ctx2d } from './pix.js';

const DEFAULT_FPS = { idle: 5, walk: 10, attack: 10, tell: 10, hurt: 10, die: 8, cast: 12, dodge: 14, phase: 8 };
const ONE_SHOT = new Set(['cast', 'hurt', 'dodge', 'die', 'attack', 'phase']);

export class SpriteBank {
  constructor() { this.map = new Map(); this.shadows = new Map(); this.lazy = new Map(); }
  /** Register a sprite whose frames are built on first use (or by warm()). */
  addLazy(id, fn) { this.lazy.set(id, fn); }
  get(id) {
    let s = this.map.get(id);
    if (!s && this.lazy.has(id)) { const fn = this.lazy.get(id); this.lazy.delete(id); this.add(id, fn()); s = this.map.get(id); }
    return s;
  }
  /** Build up to n pending lazy sprites; returns how many remain. */
  warm(n = 1) { for (const id of [...this.lazy.keys()].slice(0, n)) this.get(id); return this.lazy.size; }
  /**
   * def: {ax, ay, shadow (half width, 0 = none), anims: {name: {frames:[Pix], fps?, loop?}}}
   */
  add(id, def) {
    const order = Object.keys(def.anims);
    const all = [], anims = {};
    for (const name of order) {
      const a = def.anims[name];
      anims[name] = { start: all.length, n: a.frames.length, fps: a.fps || DEFAULT_FPS[name] || 8, loop: a.loop ?? !ONE_SHOT.has(name) };
      all.push(...a.frames);
    }
    const { canvas, fw, fh } = packFrames(all);
    this.map.set(id, { id, canvas, fw, fh, ax: def.ax ?? (fw >> 1), ay: def.ay ?? fh, shadow: def.shadow ?? Math.round(fw / 3), anims, white: null, tints: null, w: def.w ?? fw, h: def.h ?? fh });
  }
  has(id) { return this.map.has(id) || this.lazy.has(id); }
  size(id) {
    const s = this.get(id);
    return s ? { w: s.w, h: s.h } : { w: 16, h: 16 };
  }
  info(id, anim) {
    const s = this.get(id);
    if (!s) return null;
    const a = s.anims[anim] || s.anims.idle || Object.values(s.anims)[0];
    return { frames: a.n, fps: a.fps, loop: a.loop, dur: a.n / a.fps };
  }
  shadowCanvas(r) {
    let c = this.shadows.get(r);
    if (!c) {
      const w = r * 2 + 1, h = Math.max(3, Math.round(r * 0.6) * 2 + 1);
      c = makeCanvas(w, h);
      const g = ctx2d(c);
      if (g) {
        g.fillStyle = 'rgba(14,6,24,0.42)';
        const ry = (h - 1) / 2;
        for (let y = 0; y < h; y++) {
          const t = (y - ry) / (ry + 0.5), half = Math.round(r * Math.sqrt(Math.max(0, 1 - t * t)));
          g.fillRect(r - half, y, half * 2 + 1, 1);
        }
      }
      this.shadows.set(r, c);
    }
    return c;
  }
  whiteOf(s) {
    if (!s.white) {
      const c = makeCanvas(s.canvas.width, s.canvas.height), g = ctx2d(c);
      if (g) { g.drawImage(s.canvas, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height); }
      s.white = c;
    }
    return s.white;
  }
  tintOf(s, tint) {
    s.tints = s.tints || new Map();
    let c = s.tints.get(tint);
    if (!c) {
      c = makeCanvas(s.canvas.width, s.canvas.height);
      const g = ctx2d(c);
      if (g) {
        g.drawImage(s.canvas, 0, 0); g.globalCompositeOperation = 'source-atop';
        g.globalAlpha = 0.55; g.fillStyle = tint; g.fillRect(0, 0, c.width, c.height);
      }
      s.tints.set(tint, c);
    }
    return c;
  }
  frameIndex(s, anim, t) {
    const a = s.anims[anim] || s.anims.idle || Object.values(s.anims)[0];
    let f = Math.floor(Math.max(0, t || 0) * a.fps);
    f = a.loop ? f % a.n : Math.min(f, a.n - 1);
    return a.start + f;
  }
  draw(ctx, id, anim, t, x, y, opts) {
    const s = this.get(id);
    if (!s || !ctx) return false;
    const o = opts || {};
    const sc = o.scale || 1, fi = this.frameIndex(s, anim, t);
    const X = Math.round(x), Y = Math.round(y);
    const alpha = o.alpha ?? 1;
    if (alpha <= 0) return true;
    const ga = ctx.globalAlpha;
    if (alpha < 1) ctx.globalAlpha = ga * alpha;
    if (s.shadow && o.shadow !== false) {
      const r = Math.round(s.shadow * sc), sh = this.shadowCanvas(r);
      ctx.drawImage(sh, X - r, Y - (sh.height >> 1) - 1);
    }
    const src = o.tint ? this.tintOf(s, o.tint) : s.canvas;
    const sx = fi * s.fw, dw = Math.round(s.fw * sc), dh = Math.round(s.fh * sc);
    const dx = Math.round(s.ax * sc), dy = Math.round(s.ay * sc);
    if (o.flip) {
      ctx.save(); ctx.translate(X, Y); ctx.scale(-1, 1);
      ctx.drawImage(src, sx, 0, s.fw, s.fh, -dx, -dy, dw, dh);
      if (o.flash > 0) { ctx.globalAlpha = ga * alpha * Math.min(1, o.flash); ctx.drawImage(this.whiteOf(s), sx, 0, s.fw, s.fh, -dx, -dy, dw, dh); }
      ctx.restore();
    } else {
      ctx.drawImage(src, sx, 0, s.fw, s.fh, X - dx, Y - dy, dw, dh);
      if (o.flash > 0) { ctx.globalAlpha = ga * alpha * Math.min(1, o.flash); ctx.drawImage(this.whiteOf(s), sx, 0, s.fw, s.fh, X - dx, Y - dy, dw, dh); }
    }
    ctx.globalAlpha = ga;
    return true;
  }
}
