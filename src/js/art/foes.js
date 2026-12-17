// First-person foes: builds each foe's frames lazily (grave_knight eagerly) and draws them with
// runtime overlays (tell cues, flash, tint, alpha, scale, shake). See contract.js art API.
import { makeCanvas, ctx2d, toCanvas } from './pix.js';
import { buildFrame, buildHeap, FW, FH, GX, GY } from './foe-rig.js';
import { SPECS, POSES, ANIMS } from './foe-specs.js';
import { SPIDER } from './foe-spider.js';
import { backFx, frontFx, maskFx, MAGIC } from './foe-fx.js';

const ALL = { ...SPECS, crypt_spider: SPIDER };
const built = new Map();

function build(id) {
  const spec = ALL[id] || ALL.grave_knight;
  const names = [], index = {};
  for (const [anim, a] of Object.entries(ANIMS)) index[anim] = a.f.map((n) => { let i = names.indexOf(n); if (i < 0) { i = names.length; names.push(n); } return i; });
  // custom rigs (spec.frame + spec.poses) share the humanoid anim table and pose names
  const make = spec.frame ? (n) => () => spec.frame(spec.poses[n] || spec.poses.idle0) : (n) => () => (n === 'heap' ? buildHeap(spec) : buildFrame(spec, POSES[n]));
  return makeRig(spec, names.map(make), index, ANIMS);
}

/** A rig whose frames are built on first use. makers[i]() → {pix, masks, anchors}. */
export function makeRig(spec, makers, index, anims, fw = FW, fh = FH, gx = GX, gy = GY) {
  const frames = makers.map(() => null);
  const R = { spec, index, anims, fw, fh, gx, gy, size: null, pending: makers.length };
  R.frame = (i) => {
    let f = frames[i];
    if (!f) {
      const b = makers[i](), masks = {};
      for (const [k, m] of Object.entries(b.masks || {})) masks[k] = toCanvas(m);
      f = frames[i] = { canvas: toCanvas(b.pix), masks, anchors: b.anchors, pix: b.pix };
      R.pending--;
    }
    return f;
  };
  R.warm = (n = 1) => { for (let i = 0; i < frames.length && n > 0; i++) if (!frames[i]) { R.frame(i); n--; } return R.pending; };
  // measured silhouette (idle frame 0) for foeSize
  const p0 = R.frame(index.idle[0]).pix;
  let top = fh, l = fw, r = 0;
  for (let y = 0; y < fh; y++) for (let x = 0; x < fw; x++) if (p0.d[y * fw + x]) { if (y < top) top = y; if (x < l) l = x; if (x > r) r = x; }
  R.size = { w: r - l + 1, h: gy - top };
  return R;
}

function rig(id) {
  let r = built.get(id);
  if (!r) { r = build(id); built.set(id, r); }
  return r;
}

let scratch = null, sg = null, scratch2 = null, sg2 = null;
function scratchFor(w, h) {
  if (!scratch || scratch.width < w || scratch.height < h) {
    scratch = makeCanvas(w, h); sg = ctx2d(scratch); scratch2 = makeCanvas(w, h); sg2 = ctx2d(scratch2);
  }
  return sg;
}

/** Which frame of an anim to show at time t (seconds since the anim began). */
function frameAt(R, anim, t) {
  const a = R.anims[anim] ? anim : 'idle', list = R.index[a] || R.index.idle, def = R.anims[a] || {};
  const n = list.length, fps = def.fps || 6;
  let i = Math.floor(Math.max(0, t) * fps);
  i = def.loop ? i % n : Math.min(i, n - 1);
  return { anim: a, fi: list[i], k: i };
}

const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export function createFoes() {
  const knight = rig('grave_knight');
  for (const i of knight.index.idle) knight.frame(i);
  const errors = { count: 0, last: null };
  // build the rest of the M1 foe in the background, one frame per task
  const step = () => { if (knight.warm(1) > 0) setTimeout(step, 8); };
  if (typeof setTimeout !== 'undefined') setTimeout(step, 50);
  return {
    errors,
    ids: Object.keys(ALL),
    has: (id) => id in ALL,
    /** Build every frame of a foe now (loading screens, tests). */
    warm(id) { rig(ALL[id] ? id : 'grave_knight').warm(Infinity); },
    size(id) { return { ...rig(ALL[id] ? id : 'grave_knight').size }; },
    /** drawFoe(ctx, id, anim, t, cx, footY, opts) */
    draw(ctx, id, anim, t, cx, footY, opts) {
      if (!ctx) return;
      ctx.save();
      try { drawFoe(ctx, rig(ALL[id] ? id : 'grave_knight'), String(anim || 'idle'), +t || 0, +cx || 0, +footY || 0, opts || {}); } catch (e) { errors.count++; errors.last = e; }
      ctx.restore();
    },
  };
}

function drawFoe(ctx, R, anim, t, cx, footY, o) {
  const { anim: a, fi } = frameAt(R, anim, t);
  const mag = MAGIC[R.spec.magic] || MAGIC.soul;
  let alpha = o.alpha ?? 1, sc = o.scale || 1, ox = 0, oy = 0, flash = o.flash || 0;
  // built-in motion
  if (a === 'attack') { const e = Math.min(1, t / 0.12) * Math.max(0, 1 - Math.max(0, t - 0.35) / 0.3); sc *= 1 + 0.07 * e; oy += 2 * e; }
  if (a === 'hurt') { const e = Math.max(0, 1 - t / 0.3); ox += -3 * e; oy -= 1 * e; flash = Math.max(flash, t < 0.07 ? 0.85 : 0); }
  if (a === 'stagger') ox += Math.round(Math.sin(t * 5) * 2);
  if (a === 'phase') { const s = Math.max(0, 1 - t / 1.2) * 2; ox += Math.round((hash(Math.floor(t * 30)) - 0.5) * 2 * s); }
  if (a === 'die' && t > 1.4) alpha *= Math.max(0, 1 - (t - 1.4) / 0.8);
  if (a === 'tell.heavy') oy += Math.round(Math.sin(t * 22) * 0.6);
  if (o.shake) { const s = +o.shake; ox += Math.round((hash(t * 60 + 1) - 0.5) * 2 * s); oy += Math.round((hash(t * 60 + 7) - 0.5) * 2 * s); }
  if (alpha <= 0) return;
  const X = Math.round(cx + ox), Y = Math.round(footY + oy);
  const F = R.frame(fi);
  const S = { X, Y, sc, gx: R.gx, gy: R.gy, anchors: F.anchors, mag, spec: R.spec, size: R.size };
  ctx.globalAlpha *= alpha;
  // shadow
  ctx.fillStyle = 'rgba(8,4,16,0.45)';
  const sw = Math.round(R.size.w * 0.42 * sc);
  for (let i = -3; i <= 3; i++) { const w = Math.round(sw * Math.sqrt(1 - (i / 4) ** 2)); ctx.fillRect(X - w, Y + i - 1, w * 2, 1); }
  backFx(ctx, a, t, S, o);
  // body into scratch: masks (sheen / glow), flash, tint
  const g = scratchFor(R.fw, R.fh);
  g.clearRect(0, 0, R.fw, R.fh);
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.drawImage(F.canvas, 0, 0);
  maskFx(g, sg2, scratch2, F.masks, a, t, S, o);
  if (o.tint) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = 0.5; g.fillStyle = o.tint; g.fillRect(0, 0, R.fw, R.fh); }
  if (flash > 0) { g.globalCompositeOperation = 'source-atop'; g.globalAlpha = Math.min(1, flash); g.fillStyle = '#ffffff'; g.fillRect(0, 0, R.fw, R.fh); }
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  const dw = Math.round(R.fw * sc), dh = Math.round(R.fh * sc);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(scratch, 0, 0, R.fw, R.fh, X - Math.round(R.gx * sc), Y - Math.round(R.gy * sc), dw, dh);
  frontFx(ctx, a, t, S, o);
}
