// Scenery for the pixel renderer: zone palettes, the cached backdrop (sky,
// sun or moon, stars, island, banded sea), per-frame sea animation, clouds,
// deep-zone sparkles and the boat gunwale. All coordinates are art pixels.
import { hexToRgb, mixRgb, rgbCss, makeRamp, makeNoise } from './sprite-util.js';

// keyframes for zone 1, 4, 7 and 10: sunset -> dusk -> night -> abyss
const KEYS = [
  { top: '#1b3550', mid: '#7a5a86', low: '#d9876d', hor: '#f6b98a', sun: '#ffe0a8', core: '#fff6dc', cloud: '#f2c09c', cloudDk: '#a06c88',
    isl: '#4a3a55', islRim: '#c88470', far: '#e7a383', sea1: '#3f8a92', sea2: '#145566', near: '#04161f', glit: '#ffdcaa', foam: '#eaf6f4' },
  { top: '#121c3c', mid: '#4a3a6a', low: '#9a5a7e', hor: '#d88a7a', sun: '#ffc890', core: '#ffe8c8', cloud: '#c88aa0', cloudDk: '#5a3e6a',
    isl: '#2a2442', islRim: '#9a6a7a', far: '#a06a80', sea1: '#2c6a82', sea2: '#123e58', near: '#031220', glit: '#ffcaa0', foam: '#e0eef0' },
  { top: '#060a1c', mid: '#0e1636', low: '#1c2a56', hor: '#34467a', sun: '#e8eef8', core: '#ffffff', cloud: '#3c4a78', cloudDk: '#1a2040',
    isl: '#0c1226', islRim: '#3a4a7a', far: '#3a5082', sea1: '#163a5c', sea2: '#0a2240', near: '#020812', glit: '#c8d8ff', foam: '#c8dcf0' },
  { top: '#020308', mid: '#05081a', low: '#0a1028', hor: '#16204a', sun: '#a8b8de', core: '#dce6fa', cloud: '#141a36', cloudDk: '#0a0c1e',
    isl: '#04060e', islRim: '#1a2448', far: '#18224c', sea1: '#0a1630', sea2: '#050c1e', near: '#010308', glit: '#7d9cff', foam: '#9ab4e0' },
];
const cache = new Map();

export function zonePalette(zone) {
  const z = Math.max(1, Math.min(10, Math.round(zone || 1)));
  if (cache.has(z)) return cache.get(z);
  const f = (z - 1) / 3, i = Math.min(2, Math.floor(f)), t = f - i, P = { zone: z };
  for (const k of Object.keys(KEYS[0])) P[k] = mixRgb(hexToRgb(KEYS[i][k]), hexToRgb(KEYS[i + 1][k]), t);
  P.night = z >= 6; P.stars = Math.max(0, z - 4) * 14; P.bio = z >= 8 ? (z - 7) * 16 : 0;
  P.bioCol = [[80, 255, 208], [120, 200, 255], [190, 140, 255]];
  cache.set(z, P);
  return P;
}

const hash = (a, b = 0) => { let n = Math.imul(a, 374761393) ^ Math.imul(b + 7, 668265263); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

/** ramp of n colours through the stops, used for banded gradients */
function bands(stops, n) {
  const out = [];
  for (let k = 0; k < n; k++) {
    const p = k / (n - 1) * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(p));
    out.push(mixRgb(stops[i], stops[i + 1], p - i));
  }
  return out;
}

/** layout shared with the renderer so positions match the prototype */
export function layout(W, H) {
  return { W, H, U: W / 360, hY: Math.round(H * .36), nearY: H * .84, sx: Math.round(W * .3), sr: Math.max(6, Math.round(Math.min(W, H) * .07)), gy: H * .9 };
}

export function makeBackdrop(W, H, zone) {
  const P = zonePalette(zone), L = layout(W, H), { hY, sx, sr } = L;
  const img = new ImageData(W, H), d = img.data, rowCol = [];
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const i = (y * W + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; };
  // sky: banded with a one-row checker dither at each band edge
  const skyB = bands([P.top, P.mid, P.low, P.hor], 9), bh = hY / skyB.length;
  for (let y = 0; y < hY; y++) {
    const b = Math.min(skyB.length - 1, Math.floor(y / bh)), edge = y === Math.floor((b + 1) * bh) - 1 && b < skyB.length - 1;
    for (let x = 0; x < W; x++) put(x, y, edge && (x + y) & 1 ? skyB[b + 1] : skyB[b]);
  }
  // stars
  for (let k = 0; k < P.stars; k++) {
    const x = Math.floor(hash(k, 1) * W), y = Math.floor(hash(k, 2) * hY * .75), c = mixRgb(P.top, [255, 255, 240], .5 + hash(k, 3) * .5);
    put(x, y, c);
    if (hash(k, 4) > .9) { const c2 = mixRgb(P.top, c, .5); put(x - 1, y, c2); put(x + 1, y, c2); put(x, y - 1, c2); put(x, y + 1, c2); }
  }
  // sun on the horizon, or a moon higher up at night
  const glowC = mixRgb(P.hor, P.sun, .35);
  if (!P.night) {
    for (let y = hY - sr * 2; y < hY; y++) for (let x = sx - sr * 2; x <= sx + sr * 2; x++) {
      const r = Math.hypot(x + .5 - sx, y + .5 - hY);
      if (r <= sr) put(x, y, r < sr * .55 ? P.core : r > sr - 1.2 ? mixRgb(P.sun, P.hor, .3) : P.sun);
      else if (r < sr * 1.6 && (x + y) % 2 === 0) put(x, y, glowC);
      else if (r < sr * 1.3) put(x, y, glowC);
    }
  } else {
    const my = Math.round(hY * .34), mr = Math.round(sr * .8);
    for (let y = my - mr * 2; y <= my + mr * 2; y++) for (let x = sx - mr * 2; x <= sx + mr * 2; x++) {
      const r = Math.hypot(x + .5 - sx, y + .5 - my);
      if (r <= mr) {
        const crater = Math.hypot(x - sx + mr * .3, y - my + mr * .2) < mr * .28 || Math.hypot(x - sx - mr * .35, y - my - mr * .3) < mr * .18;
        const shade = (x - sx) + (y - my) > mr * .7;
        put(x, y, crater || shade ? mixRgb(P.sun, P.top, .3) : r < mr - 1 ? P.core : P.sun);
      } else if (r < mr * 1.5 && (x + y) % 2 === 0) put(x, y, mixRgb(P.low, P.sun, .18));
    }
  }
  // distant island with a rim light toward the sun and a tiny lighthouse
  const isl = x => {
    const a = (x - W * .6) / (W * .36);
    if (a < 0 || a > 1) return -1;
    return Math.max(0, 24 * L.U * Math.sin(Math.PI * Math.min(1, a / .55)) * (a < .55 ? 1 : 0), 16 * L.U * Math.sin(Math.PI * Math.max(0, (a - .38) / .62)));
  };
  for (let x = Math.floor(W * .6); x < W * .96; x++) {
    const h = Math.round(isl(x));
    for (let y = hY - h; y < hY; y++) put(x, y, y === hY - h && isl(x - 1) < h + .5 ? P.islRim : P.isl);
  }
  const lx = Math.round(W * .86), lh = Math.round(isl(lx)), lt = hY - lh;
  for (let y = lt - 6; y < lt; y++) { put(lx, y, (y & 2) ? P.islRim : P.isl); put(lx + 1, y, P.isl); }
  put(lx, lt - 7, P.sun); put(lx + 1, lt - 7, P.sun);
  // sea: perspective bands from the bright horizon to the dark foreground
  const seaB = bands([P.far, P.sea1, P.sea1, P.sea2, P.sea2, P.near], 12);
  for (let y = hY; y < H; y++) {
    const p = (y - hY) / (H - hY), q = Math.sqrt(p) * (seaB.length - 1), b = Math.min(seaB.length - 1, Math.floor(q));
    const edge = b < seaB.length - 1 && q - b > .82;
    rowCol[y] = seaB[b];
    for (let x = 0; x < W; x++) put(x, y, edge && (x + y) & 1 ? seaB[b + 1] : seaB[b]);
  }
  for (let x = 0; x < W; x++) put(x, hY, mixRgb(P.far, P.hor, .6));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  cv.getContext('2d').putImageData(img, 0, 0);
  return { canvas: cv, rowCol, P, L, clouds: makeClouds(P, L) };
}

function makeClouds(P, L) {
  const out = [], noise = makeNoise(P.zone * 31 + 5);
  for (let k = 0; k < 3; k++) {
    const w = Math.round(L.W * (.2 + .06 * k)), h = Math.max(4, Math.round(w * .22));
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const a = (x + .5) / w * 2 - 1, b = (y + .5) / h, top = .15 + .7 * Math.pow(Math.abs(a), 1.6) - (noise(x * .25 + k * 9, 1) - .5) * .5;
      if (b < top || Math.abs(a) > 1) continue;
      c.fillStyle = rgbCss(b > .78 ? P.cloud : b < top + .18 ? mixRgb(P.cloudDk, P.cloud, .45) : P.cloudDk);
      c.fillRect(x, y, 1, 1);
    }
    out.push(cv);
  }
  return out;
}

export function drawSky(ctx, B, t) {
  const { L, clouds } = B;
  clouds.forEach((cv, i) => {
    const x = Math.round(((i * .37 + t * .004) % 1.2 - .1) * L.W - cv.width / 2), y = Math.round(L.hY * (.3 + i * .17) - cv.height / 2);
    ctx.drawImage(cv, x, y);
  });
}

/** per-frame: sun glitter, wave lines, bioluminescent sparkles */
export function drawSea(ctx, B, t) {
  const { L, P, rowCol } = B, { W, H, hY, sx, U } = L;
  const glit = P.night ? mixRgb(P.glit, P.near, .2) : P.glit;
  for (let i = 0; i < 40; i++) {
    const p = ((i / 40) + t * .03) % 1, y = Math.round(hY + 1 + p * p * (H - hY - 1)), w = Math.round((3 + p * 18) * (.6 + .4 * Math.sin(t * 3 + i * 7)) * U * 2);
    if (w < 1 || y >= H) continue;
    ctx.fillStyle = rgbCss(mixRgb(rowCol[y], glit, .75 * (1 - p) + .1));
    ctx.fillRect(Math.round(sx - w / 2 + Math.sin(i * 13.7 + t) * p * 15 * U * 2), y, w, 1);
  }
  for (let i = 0; i < 18; i++) {
    const p = ((i / 18) + t * .02) % 1, y0 = hY + 2 + p * p * (H - hY), amp = 1 + p * 4 * U * 2, f = .3 - p * .2;
    const fg = mixRgb(rowCol[Math.min(H - 1, Math.round(y0))] || P.near, P.foam, .14 + .2 * (1 - p));
    ctx.fillStyle = rgbCss(fg);
    for (let x = 0; x < W; x += 1) {
      const s = Math.sin(x * f + t * 1.5 + i * 2.1) + Math.sin(x * f * .37 + i * 5.3) * .6;
      if (s < .75) continue;
      ctx.fillRect(x, Math.round(y0 + Math.sin(x * f * .5 + t + i) * amp * .4), 1, 1);
    }
  }
  for (let k = 0; k < P.bio; k++) {
    const ph = t * (.6 + hash(k, 9)) + hash(k, 8) * 6.28, b = Math.sin(ph);
    if (b < .2) continue;
    const x = Math.floor(hash(k, 5) * W), p = .05 + hash(k, 6) * .95, y = Math.floor(hY + 3 + p * p * (H - hY - 3) + Math.sin(ph * .5) * 2);
    const c = P.bioCol[k % 3];
    ctx.fillStyle = rgbCss(mixRgb(rowCol[Math.min(H - 1, y)], c, b));
    ctx.fillRect(x, y, 1, 1);
    if (b > .85 && p > .4) { ctx.fillStyle = rgbCss(mixRgb(rowCol[Math.min(H - 1, y)], c, .45)); ctx.fillRect(x - 1, y, 1, 1); ctx.fillRect(x + 1, y, 1, 1); ctx.fillRect(x, y - 1, 1, 1); ctx.fillRect(x, y + 1, 1, 1); }
  }
}

/** boat gunwale: curved rail and planks with grain, nails and warm rim light */
export function makeGunwale(W, H, zone) {
  const P = zonePalette(zone), L = layout(W, H), cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), noise = makeNoise(77), dim = (zone - 1) / 9;
  const wood = makeRamp(rgbHex(mixRgb([132, 82, 50], [40, 34, 44], dim * .7)));
  const rail = makeRamp(rgbHex(mixRgb([168, 108, 64], [52, 44, 58], dim * .7)));
  const rim = mixRgb(P.sun, rail[5], .4);
  const top = x => { const a = x / W; return L.gy - 32 * L.U * a * (1 - a); };
  for (let x = 0; x < W; x++) {
    const y0 = Math.round(top(x));
    for (let y = y0; y < H; y++) {
      const dy = y - y0, railH = Math.max(3, Math.round(4 * L.U * 2));
      let col;
      if (dy === 0) col = rail[0];
      else if (dy === 1) col = rim;
      else if (dy < railH) col = dy === railH - 1 ? rail[1] : rail[dy === 2 ? 4 : 3];
      else if (dy === railH) col = wood[0];
      else {
        const pl = Math.max(4, Math.round(5 * L.U * 2)), py = (dy - railH - 1) % pl, plank = Math.floor((dy - railH - 1) / pl);
        const g = noise(x * .12 + plank * 17, (dy) * .9), shade = Math.min(4, 2 + (py === 0 ? 1 : 0)) - (y > H - 4 ? 1 : 0);
        col = py === pl - 1 ? wood[0] : wood[g > .72 ? 1 : g < .2 ? 3 : shade + (dy > railH + pl * 2 ? -1 : 0)];
        if (py === 2 && (x + plank * 23) % 37 === 0) col = rail[5];
      }
      c.fillStyle = rgbCss(col); c.fillRect(x, y, 1, 1);
    }
  }
  return cv;
}
const rgbHex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
