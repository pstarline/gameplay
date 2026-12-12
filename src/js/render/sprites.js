// Procedural pixel-art fish sprites driven by Fish.sprite (see src/data/schema.js).
// Pipeline: silhouette mask -> pattern -> shaded hue-shifted ramps -> fin rays
// -> selective outline -> rim light -> eyes. Deterministic per fish id.
//
// export fishSprite(fish)        -> cached canvas, facing left, mouth at left edge middle
// export fishIcon(fish, px)      -> px*px canvas, sprite scaled nearest-neighbour and centred
// export shadowSprite(fish)      -> same size as fishSprite, one dark-teal tone
// Each sprite canvas also carries .mouth {x,y} and .box {x,y,w,h} (art pixels).
import { Grid, M, F, hashStr, makeRng, makeRamp, glowRamp } from './sprite-util.js';
import { buildFish, FISH_BODIES } from './sprite-bodies.js';
import { CRITTERS, CRITTER_BODIES } from './sprite-critters.js';
import { paint, drawEyes, R } from './sprite-paint.js';

export const BODIES = [...FISH_BODIES, ...CRITTER_BODIES];
export const SIZES = { s: 32, m: 44, l: 60, xl: 96 };
const PATTERNS = ['none', 'stripes', 'bands', 'spots', 'dots', 'scales', 'gradient', 'tiger', 'marble'];
const DORSALS = ['none', 'low', 'tall', 'spiky', 'sail'];
const TAILS = ['fork', 'round', 'lunate', 'pointed', 'fan'];
const EXTRAS = ['barbels', 'lure', 'glow', 'teeth', 'whiskers', 'horn', 'crest', 'bill', 'armor', 'crown', 'scar'];
const HEX = /^#[0-9a-fA-F]{6}$/;

/** fill in defaults and drop unknown values so any data renders */
export function normalizeSprite(fish) {
  const s = (fish && fish.sprite) || {}, pal = s.palette || {};
  const pick = (v, list, d) => (list.includes(v) ? v : d);
  const body = pick(s.body, BODIES, 'fusiform');
  const extras = (Array.isArray(s.extras) ? s.extras : []).filter(e => EXTRAS.includes(e));
  if (body === 'angler' && !extras.includes('lure')) extras.push('lure');
  return {
    body, extras,
    size: pick(s.size, Object.keys(SIZES), fish && fish.boss ? 'xl' : 'm'),
    palette: {
      base: HEX.test(pal.base) ? pal.base : '#5f8fb0', belly: HEX.test(pal.belly) ? pal.belly : '#dfe8e4',
      fin: HEX.test(pal.fin) ? pal.fin : '#4a7090', accent: HEX.test(pal.accent) ? pal.accent : '#f0b050',
    },
    pattern: pick(s.pattern, PATTERNS, 'none'), dorsal: pick(s.dorsal, DORSALS, 'low'),
    tail: pick(s.tail, TAILS, 'fork'), eye: pick(s.eye, ['small', 'big', 'glow'], 'small'),
  };
}

function ramps(P) {
  const r = [];
  r[R.BASE] = makeRamp(P.base); r[R.BELLY] = makeRamp(P.belly); r[R.FIN] = makeRamp(P.fin);
  r[R.ACC] = makeRamp(P.accent); r[R.BONE] = makeRamp('#e4d8bc'); r[R.GLOW] = glowRamp(P.accent);
  r[R.TEETH] = makeRamp('#ece6d6'); r[R.MOUTH] = makeRamp('#6a2034'); r[R.GOLD] = makeRamp('#e8b032', { warm: 58 });
  r[R.SCAR] = makeRamp('#e2a294'); r[R.GEM] = makeRamp('#e0305a'); r[R.EYE] = makeRamp('#d8b040');
  return r;
}

/* ---------- extras: drawn into the mask after the body, before painting ---------- */
function extras(g, S, A, rng, W, big) {
  const has = e => S.extras.includes(e), fish = A.kind === 'fish', U = Math.max(1, W / 44);
  const topAt = x => g.top(Math.round(x), [M.BODY, M.SKIN]);
  const [hx] = A.head;
  if (has('crest')) {
    const sp = Math.max(2, Math.round(2.4 * U));
    for (let k = 0; k < 3; k++) {
      const bx = hx - sp * 1.5 + k * sp, ty = topAt(bx);
      if (ty < 0) continue;
      g.finPoly([[bx - sp * .6, ty + 1], [bx + sp * .5, ty - (4.5 - k) * U], [bx + sp * .7, ty + 1]], bx, ty + 3, { ramp: R.ACC }, 2);
    }
  }
  if (has('horn')) {
    const bx = hx - 2 * U, ty = topAt(bx);
    if (ty >= 0) g.poly([[bx - U, ty + 1], [bx + 2.4 * U, ty + 1], [bx - 2.2 * U, ty - 5 * U]], M.BONE);
  }
  if (has('crown')) {
    const rows = S.size === 'xl' ? ['g.....g.....g', 'gg...ggg...gg', 'ggg.ggggg.ggg', 'ggggggggggggg', 'ggegggegggegg', 'ggggggggggggg', 'ggggggggggggg']
      : big ? ['g...g...g', 'gg.ggg.gg', 'ggggggggg', 'ggegggegg', 'ggggggggg', 'ggggggggg'] : ['g..g..g', 'gg.g.gg', 'ggggggg', 'gegggeg', 'ggggggg'];
    const cw = rows[0].length, ch = rows.length, cx = Math.round(hx + (has('horn') ? 3 * U : 0)), by = topAt(cx) + 1;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const c = rows[y][x]; if (!c || c === '.') continue;
      g.set(cx - (cw >> 1) + x, by - ch + y, c === 'e' ? M.GEM : M.GOLD, { over: true, tone: c === 'e' ? 1 : 0 });
    }
  }
  if (has('lure')) {
    const bx = hx + U, ty = topAt(bx), mx = A.mouth[0] + 2 * U, ly = ty - 7 * U;
    if (ty >= 0) {
      g.curve([[bx, ty], [bx + U, ty - 4 * U], [bx - 2 * U, ly - 1.5 * U], [mx + 2 * U, ly - U], [mx, ly + 1]], M.FIN, { ramp: R.FIN, tone: -1, flag: F.NOLINE });
      g.ellipse(mx, ly + 2, big ? 1.8 : 1.2, big ? 1.8 : 1.2, M.GLOW, { over: true, flag: F.NOLINE });
    }
  }
  if (has('barbels')) {
    const [cx, cy] = A.chin;
    for (let k = 0; k < 2; k++) g.curve([[cx + k * 2 * U, cy], [cx + k * 2 * U - U, cy + 2.5 * U], [cx + k * 2 * U + U, cy + 4.5 * U + k * U]], M.FIN, { ramp: R.FIN, tone: -1, flag: F.NOLINE });
  }
  if (has('whiskers')) {
    const mx = A.mouth[0] + 2, my = A.mouth[1];
    g.curve([[mx, my], [mx + U, my + 3 * U], [mx + 5 * U, my + 6 * U], [mx + 11 * U, my + 7 * U]], M.FIN, { ramp: R.FIN, tone: 0, flag: F.NOLINE });
    g.curve([[mx + U, my - 1], [mx + 3 * U, my - 3 * U], [mx + 8 * U, my - 3.5 * U], [mx + 14 * U, my - 2 * U]], M.FIN, { ramp: R.FIN, tone: 0, flag: F.NOLINE });
  }
  if (has('glow')) {
    if (fish) {
      for (let x = Math.round(A.x0 + A.L * .22); x < A.x0 + A.L * .86; x += big ? 4 : 3) {
        const b = g.bot(x); if (b > 0) g.set(x, b - (big ? 2 : 1), M.GLOW, { over: true, only: [M.BODY], flag: F.NOLINE });
      }
    } else {
      for (let k = 0; k < (big ? 9 : 5); k++) {
        const x = Math.round(A.x0 + A.L * rng.range(.15, .85)), t = g.top(x), b = g.bot(x);
        if (t >= 0) g.set(x, Math.round(t + (b - t) * rng.range(.25, .6)), M.GLOW, { over: true, only: [M.BODY], flag: F.NOLINE });
      }
    }
  }
  if (has('armor') && fish) {
    const step = Math.max(4, Math.round(A.L * .13));
    for (let x = Math.round(A.x0 + A.L * .3); x < A.x0 + A.L * .85; x += step)
      for (let y = 0; y < g.h; y++) if (g.get(x, y) === M.BODY) { g.mark(x, y, -2); g.mark(x - 1, y, 1, [M.BODY]); }
  }
  if (has('armor')) {
    for (let x = Math.round(A.x0 + A.L * .26); x < A.x0 + A.L * .82; x += big ? 4 : 3) {
      const t = topAt(x); if (t > 0) { g.set(x, t - 1, M.BONE); if (big) g.set(x + 1, t - 1, M.BONE); }
    }
  }
  if (has('scar')) {
    const x1 = A.x0 + A.L * (fish ? .34 : .3), t = topAt(x1), y1 = t + 2, x2 = x1 + A.L * .16, y2 = y1 + Math.max(4, A.Hh * .9);
    const px = g.curve([[x1, y1], [x2, y2]], M.SCAR, { over: true, only: [M.BODY, M.SKIN], flag: F.NOLINE, tone: 1 });
    px.forEach(([x, y], k) => { if (k % 2 === 1) { g.mark(x + 1, y - 1, -2, [M.BODY, M.SKIN]); g.mark(x - 1, y + 1, -2, [M.BODY, M.SKIN]); } });
  }
}

/* ---------- build ---------- */
function build(fish) {
  const S = normalizeSprite(fish), id = String((fish && fish.id) || JSON.stringify(S));
  const rng = makeRng(hashStr(id)), big = S.size === 'l' || S.size === 'xl';
  const W = S.size === 'xl' ? 96 + rng.int(0, 32) : SIZES[S.size] + rng.int(-2, 2);
  const pad = 4, g = new Grid(W + pad * 2 + 8, Math.ceil(W * 1.7) + 16);
  const A = CRITTERS[S.body] ? CRITTERS[S.body](g, S, rng, W, pad) : buildFish(g, S, rng, W, pad);
  g.clean([M.BODY, M.FIN, M.SKIN]);
  extras(g, S, A, rng, W, big);
  const rp = ramps(S.palette);
  const img = paint(g, S, A, rp, rng, big);
  drawEyes(img, g, S, A, rp, S.size);
  return crop(img, g, A);
}

function crop(img, g, A) {
  let x0 = g.w, y0 = g.h, x1 = -1, y1 = -1;
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (img[(y * g.w + x) * 4 + 3]) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 1; }
  const my = A.mouth[1], half = Math.max(my - y0, y1 - my), w = x1 - x0 + 1, h = half * 2 + 1;
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const out = new ImageData(w, h), dy = half - my;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const s = (y * g.w + x) * 4, d = ((y + dy) * w + (x - x0)) * 4;
    for (let k = 0; k < 4; k++) out.data[d + k] = img[s + k];
  }
  cv.getContext('2d').putImageData(out, 0, 0);
  cv.mouth = mouthAt(out.data, w, h, half);
  cv.box = { x: 0, y: y0 + dy, w, h: y1 - y0 + 1 };
  return cv;
}

/** line anchor: first solid pixel on the mouth row, unless that row is a gap between arms
 *  (squid, octopus) - then the left-edge pixel nearest the mouth row (arm or tentacle tip) */
function mouthAt(d, w, h, my) {
  const solid = (x, y) => d[(y * w + x) * 4 + 3] > 200;
  let mx = 0, xmin = w;
  while (mx < w - 1 && !solid(mx, my)) mx++;
  for (let y = 0; y < h; y++) for (let x = 0; x < Math.min(xmin, w); x++) if (solid(x, y)) { xmin = x; break; }
  if (mx - xmin <= 2) return { x: mx, y: my };
  let best = null, bc = Infinity;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!solid(x, y)) continue;
    const c = x + Math.abs(y - my) * .8;
    if (c < bc) { bc = c; best = { x, y }; }
    break; // only the leftmost solid pixel of each row is on the silhouette edge
  }
  return best || { x: mx, y: my };
}

const cache = new Map(), shadows = new Map();
const keyOf = fish => `${fish && fish.id}|${JSON.stringify((fish && fish.sprite) || {})}|${fish && fish.boss ? 1 : 0}`;

export function fishSprite(fish) {
  const k = keyOf(fish);
  let cv = cache.get(k);
  if (!cv) { cv = build(fish); cache.set(k, cv); }
  return cv;
}

export function shadowSprite(fish) {
  const k = keyOf(fish);
  let cv = shadows.get(k);
  if (cv) return cv;
  const src = fishSprite(fish), w = src.width, h = src.height;
  cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const d = src.getContext('2d').getImageData(0, 0, w, h), o = new ImageData(w, h);
  for (let i = 0; i < w * h; i++) if (d.data[i * 4 + 3] > 200) { o.data[i * 4] = 8; o.data[i * 4 + 1] = 52; o.data[i * 4 + 2] = 62; o.data[i * 4 + 3] = 255; }
  cv.getContext('2d').putImageData(o, 0, 0);
  cv.mouth = src.mouth; cv.box = src.box;
  shadows.set(k, cv);
  return cv;
}

/** px*px icon; integer nearest-neighbour upscale when it fits, else scaled down */
export function fishIcon(fish, px = 64) {
  const src = fishSprite(fish), b = src.box, size = Math.max(1, Math.round(px));
  const fit = size / Math.max(b.w, b.h), k = fit >= 1 ? Math.floor(fit) : fit;
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
  const w = Math.round(b.w * k), h = Math.round(b.h * k);
  c.drawImage(src, b.x, b.y, b.w, b.h, Math.floor((size - w) / 2), Math.floor((size - h) / 2), w, h);
  return cv;
}
