// Death dissolve: erases a foe frame in a dithered, top-weighted noise pattern (pixels "lift off" as
// motes, see foe-fx.js die). Threshold masks are built lazily per frame size and level.
import { makeCanvas, ctx2d } from './pix.js';

const LEVELS = 12;
const cache = new Map();

function masks(w, h) {
  const key = w + 'x' + h;
  let m = cache.get(key);
  if (!m) {
    // threshold per pixel: blocky 2×2 noise + ordered dither + top-first bias
    const thr = new Float32Array(w * h);
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    let s = 1234567;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const blocks = new Float32Array(Math.ceil(w / 2) * Math.ceil(h / 2)).map(rnd);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const b = blocks[(y >> 1) * Math.ceil(w / 2) + (x >> 1)];
      thr[y * w + x] = Math.min(0.999, 0.45 * b + 0.25 * (B[(y & 3) * 4 + (x & 3)] / 16) + 0.3 * (y / h));
    }
    m = { thr, lv: new Array(LEVELS + 1).fill(null) };
    cache.set(key, m);
  }
  return m;
}

function level(w, h, i) {
  const m = masks(w, h);
  if (!m.lv[i]) {
    const c = makeCanvas(w, h), g = ctx2d(c);
    if (g && typeof ImageData !== 'undefined') {
      const buf = new Uint32Array(w * h), k = i / LEVELS;
      for (let j = 0; j < buf.length; j++) if (m.thr[j] < k) buf[j] = 0xff000000;
      g.putImageData(new ImageData(new Uint8ClampedArray(buf.buffer), w, h), 0, 0);
    }
    m.lv[i] = c;
  }
  return m.lv[i];
}

/** Erase fraction k (0..1) of the w×h image on g (destination-out). */
export function dissolve(g, w, h, k) {
  if (!(k > 0)) return;
  const i = Math.min(LEVELS, Math.ceil(k * LEVELS));
  g.globalCompositeOperation = 'destination-out';
  g.globalAlpha = 1;
  if (i >= LEVELS) g.fillRect(0, 0, w, h); else g.drawImage(level(w, h, i), 0, 0);
  g.globalCompositeOperation = 'source-over';
}
