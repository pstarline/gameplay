// Paint passes for the sprite generator: pattern -> shaded ramp fill ->
// fin rays -> outline (selective) -> rim light and specular -> eyes.
import { M, F, distance, clamp, makeNoise } from './sprite-util.js';

export const R = { BASE: 0, BELLY: 1, FIN: 2, ACC: 3, BONE: 4, GLOW: 5, TEETH: 6, MOUTH: 7, GOLD: 8, SCAR: 9, GEM: 10, EYE: 11 };
const MAT_RAMP = [0, R.BASE, R.FIN, R.FIN, R.ACC, R.BONE, R.GLOW, R.TEETH, R.MOUTH, R.GOLD, R.SCAR, R.GEM];
const SHADED = new Set([M.BODY, M.SKIN, M.ACC, M.BONE, M.GOLD, M.SCAR, M.GEM]);
const LX = -.5, LY = -.72, LZ = .62, LN = Math.hypot(LX, LY, LZ);

/** returns {ramp: Uint8Array, dt: Int8Array} pattern decisions for body pixels */
function pattern(g, S, A, rng, big) {
  const n = g.w * g.h, ramp = new Uint8Array(n).fill(255), dt = new Int8Array(n);
  const noise = makeNoise(rng.int(1, 1e6)), seed = rng() * 6.28;
  const nb = rng.int(4, 6), cell = big ? 5 : 4, mk = .18 * 50 / Math.max(50, A.L);
  const spots = [];
  if (S.pattern === 'spots') {
    const cnt = Math.round(A.L * A.Hh / (big ? 26 : 16));
    for (let k = 0; k < cnt * 4 && spots.length < cnt; k++) {
      const x = A.x0 + A.L * rng.range(.15, .9), y = A.cy + A.Hh * rng.range(-.9, .5), r = big ? rng.range(1.4, 2.6) : rng.range(.8, 1.3);
      if (spots.every(s => Math.hypot(s[0] - x, s[1] - y) > s[2] + r + 1.5)) spots.push([x, y, r]);
    }
  }
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const i = y * g.w + x;
    if (g.m[i] !== M.BODY || g.r[i] !== 255 || g.u[i] < 0) continue;
    const u = g.u[i], v = g.v[i];
    const bl = .2 + .08 * Math.sin(u * 3 + 1);
    let belly = !A.noBelly && v > bl;
    if (!A.noBelly && big && Math.abs(v - bl) < .7 / A.Hh) belly = ((x + y) & 1) === 1;
    ramp[i] = belly ? R.BELLY : R.BASE;
    const head = A.kind === 'fish' && u < .16;
    switch (S.pattern) {
      case 'stripes': if (!belly && !head && ((v + 1) * 2.4 + .15) % 1 < .36) ramp[i] = R.ACC; break;
      case 'bands': { const fr = (u * nb + v * .18 + 10) % 1; if (u > .14 && u < .9 && fr < .2) { if (belly) dt[i] = -1; else ramp[i] = R.ACC; } break; }
      case 'tiger': { const fr = (u * nb * 1.3 + .14 * Math.sin(v * 4 + seed) + (noise(x * .3, y * .3) - .5) * .35 + 10) % 1; if (!belly && u > .1 && fr < .26) { ramp[i] = R.ACC; dt[i] = -1; } break; }
      case 'gradient': { const lim = -.3 + (noise(x * .2, 3) - .5) * .3 + (A.kind === 'fish' ? 0 : .3); if (v < lim) ramp[i] = R.ACC; else if (big && v < lim + 1.2 / A.Hh && (x + y) % 2) ramp[i] = R.ACC; break; }
      case 'marble': { const nv = noise(x * mk, y * mk) * 9 + u * 5; if (Math.abs(Math.sin(nv)) < .24) ramp[i] = R.ACC; break; }
      case 'dots': { const cx = Math.floor(x / cell), cy = Math.floor(y / cell), h = Math.abs(Math.sin(cx * 12.9898 + cy * 78.233) * 43758.5) % 1;
        if (h < .55 && x === cx * cell + Math.floor(h * 7) % cell && y === cy * cell + Math.floor(h * 13) % cell && !head) { ramp[i] = belly ? R.BASE : R.BELLY; dt[i] = 2; } break; }
      case 'scales': { if (u < .18 || u > .93) break; const sc = A.L > 80 ? 6 : big ? 4 : 3, c = Math.floor(x / sc), ly = (y + (c & 1) * (sc >> 1)) % sc, lx = x % sc;
        const d = Math.hypot(lx + .5, ly + .5 - sc / 2) - (sc - .6);
        if (d > -.5 && d <= .5) dt[i] = -1; else if (big && d > -1.5 && d <= -.5 && ly < sc / 2) dt[i] = 1; break; }
      case 'spots': for (const s of spots) { const d = Math.hypot(x + .5 - s[0], y + .5 - s[1]); if (d <= s[2]) { ramp[i] = belly ? R.BASE : R.ACC; if (d < s[2] * .45 && big) dt[i] = 1; } } break;
    }
  }
  return { ramp, dt };
}

export function paint(g, S, A, ramps, rng, big) {
  const { w, h } = g, n = w * h, P = pattern(g, S, A, rng, big);
  const D = distance(g, m => SHADED.has(m));
  let maxD = 0; for (let i = 0; i < n; i++) if (D[i] > maxD) maxD = D[i];
  const Rd = clamp(maxD * .8, 2, big ? 9 : 5), H = new Float32Array(n);
  for (let i = 0; i < n; i++) if (D[i]) { const k = 1 - Math.min(D[i], Rd) / Rd; H[i] = Math.sqrt(1 - k * k) * Rd; }
  const hAt = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : H[y * w + x]);
  const tone = new Int8Array(n), ramp = new Uint8Array(n), bright = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, m = g.m[i];
    if (!m) continue;
    ramp[i] = g.r[i] !== 255 ? g.r[i] : (m === M.BODY && P.ramp[i] !== 255 ? P.ramp[i] : MAT_RAMP[m]);
    let T;
    if (SHADED.has(m)) {
      const nx = (hAt(x - 1, y) - hAt(x + 1, y)) / 2, ny = (hAt(x, y - 1) - hAt(x, y + 1)) / 2, nl = Math.hypot(nx, ny, 1);
      const b = (nx * LX + ny * LY + LZ) / nl / LN;
      bright[i] = b;
      T = 3 + (b - LZ / LN) * 3.4;
      if (m === M.BODY && A.kind === 'fish' && g.u[i] >= 0) T -= g.v[i] * .5;
    } else if (m === M.FIN) {
      const fr = g.fins[g.fin[i] - 1], ov = fr && fr.over ? 1 : 0;
      T = (g.f[i] & F.RAY ? 2 : 3) + ov;
    } else T = { [M.GLOW]: 4, [M.TEETH]: 4, [M.MOUTH]: 2 }[m] ?? 3;
    if (g.f[i] & F.BACK) T -= 1;
    T += P.dt[i];
    const fl = T - Math.floor(T);
    T = big && fl > .44 && fl < .56 ? ((x + y) & 1 ? Math.ceil(T) : Math.floor(T)) : Math.round(T);
    T += g.t[i];
    tone[i] = clamp(T, g.t[i] <= -3 ? 0 : 1, m === M.BODY || m === M.SKIN ? 4 : 5);
  }
  // fin roots and overlapping fins get a dark separating edge
  const nb4 = (x, y) => [g.get(x - 1, y), g.get(x + 1, y), g.get(x, y - 1), g.get(x, y + 1)];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (g.m[i] !== M.FIN || (g.f[i] & F.NOLINE)) continue;
    const [l, r, u, d] = nb4(x, y).map(v => v === M.BODY || v === M.SKIN), fr = g.fins[g.fin[i] - 1];
    if (fr && fr.over) { if (r || d) tone[i] = 1; else if (l || u) tone[i] = 4; }
    else if (l || r || u || d) tone[i] = Math.min(tone[i], 2);
  }
  // outline: inner edge pixels, softer on the lit (top-left) side
  const edge = new Uint8Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, m = g.m[i];
    if (!m || m === M.GLOW || (g.f[i] & F.NOLINE)) continue;
    const [l, r, u, d] = nb4(x, y);
    if (l && r && u && d) continue;
    edge[i] = 1;
    const lit = (!l || !u) && r && d;
    if (m === M.FIN) tone[i] = lit ? 2 : 1;
    else if (m === M.TEETH) tone[i] = 3;
    else tone[i] = lit ? 1 : 0;
  }
  // rim light along the top edge and a short specular streak
  for (let y = 1; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, m = g.m[i];
    if ((m !== M.BODY && m !== M.SKIN) || edge[i] || !edge[i - w] || g.m[i - w] === M.FIN) continue;
    const u = g.u[i];
    if (A.kind === 'fish' ? (u > .06 && u < .85) : bright[i] > .7) tone[i] = Math.max(tone[i], 4);
    if (A.kind === 'fish' && u > .14 && u < (big ? .32 : .26)) tone[i] = 5;
  }
  if (A.kind !== 'fish') {
    let bi = -1, bb = 0;
    for (let i = 0; i < n; i++) if ((g.m[i] === M.BODY) && !edge[i] && bright[i] > bb) { bb = bright[i]; bi = i; }
    if (bi >= 0) { tone[bi] = 5; if (big && g.m[bi + 1] === M.BODY) tone[bi + 1] = 5; }
  }
  // compose
  const img = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    if (!g.m[i]) continue;
    const c = ramps[ramp[i]][tone[i]];
    img[i * 4] = c[0]; img[i * 4 + 1] = c[1]; img[i * 4 + 2] = c[2]; img[i * 4 + 3] = 255;
  }
  // glow halos: lighten solid neighbours, soft pixels on transparent ones
  const gl = ramps[R.GLOW];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (g.m[y * w + x] !== M.GLOW) continue;
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      const X = x + dx, Y = y + dy; if (!g.inb(X, Y)) continue;
      const j = Y * w + X;
      if (g.m[j] === M.GLOW) continue;
      if (img[j * 4 + 3]) for (let k = 0; k < 3; k++) img[j * 4 + k] = (img[j * 4 + k] + gl[3][k]) >> 1;
      else { img[j * 4] = gl[2][0]; img[j * 4 + 1] = gl[2][1]; img[j * 4 + 2] = gl[2][2]; img[j * 4 + 3] = 110; }
    }
  }
  return img;
}

/* ---------- eyes ---------- */
const EYES = {
  small2: ['wp', 'pp'],
  small4: ['.ii.', 'iwpi', 'ippi', '.kk.'],
  big4: ['.ss.', 'swps', 'spps', '.kk.'],
  big6: ['.ssss.', 'siiiis', 'siwpis', 'sippis', 'kiiiik', '.kkkk.'],
  big8: ['..ssss..', '.siiiis.', 'siiiiiis', 'siiwppis', 'siipppis', 'kiiiiiik', '.kiiiik.', '..kkkk..'],
};
export function drawEyes(img, g, S, A, ramps, size) {
  if (!A.eyes.length) return;
  const glow = S.eye === 'glow', big = S.eye === 'big' || glow;
  let key = size === 's' || size === 'm' ? (big ? 'big4' : 'small2') : (big ? (size === 'xl' ? 'big8' : 'big6') : 'small4');
  if (A.crab || A.seahorse || A.ray) key = big && !A.ray ? 'big4' : (size === 'xl' ? 'small4' : 'small2');
  const st = EYES[key], ox = Math.floor(st[0].length / 2), oy = Math.floor(st.length / 2);
  const gr = ramps[R.GLOW], er = ramps[R.EYE], base = ramps[R.BASE];
  const pal = {
    w: [255, 255, 250], p: glow ? gr[0] : [16, 10, 28], k: base[0],
    i: glow ? gr[4] : big ? er[3] : er[4], s: glow ? gr[4] : [236, 232, 220], // light glow ring reads on any back colour
  };
  for (const [ex, ey] of A.eyes) {
    if (A.crab) { // stalk tips: a small light knob around the eye
      for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (x * x + y * y <= 4) put(img, g, ex + x, ey + y, base[1]);
    }
    for (let y = 0; y < st.length; y++) for (let x = 0; x < st[y].length; x++) {
      const ch = st[y][x]; if (ch === '.') continue;
      put(img, g, ex - ox + x, ey - oy + y, pal[ch]);
    }
    if (glow) for (const [dx, dy] of [[-ox - 1, 0], [st[0].length - ox, 0], [0, -oy - 1], [0, st.length - oy]]) {
      const X = ex + dx, Y = ey + dy;
      if (g.inb(X, Y) && img[(Y * g.w + X) * 4 + 3]) put(img, g, X, Y, gr[3]);
    }
  }
}
function put(img, g, x, y, c) {
  if (!g.inb(x, y)) return;
  const i = (y * g.w + x) * 4;
  img[i] = c[0]; img[i + 1] = c[1]; img[i + 2] = c[2]; img[i + 3] = 255;
}
