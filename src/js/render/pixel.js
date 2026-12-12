// Pixel-art renderer for the first-person fishing view (contract: src/data/schema.js).
//   export createRenderer(canvas) -> { resize(w, h, dpr), draw(view) }
// The scene is drawn into a ~180 px wide offscreen canvas and scaled to the
// screen by a whole-number factor with smoothing off; leftovers are letterboxed
// in the zone's sea colour. Positions follow the vector prototype in index.html.
import { fishSprite, shadowSprite, normalizeSprite } from './sprites.js';
import { FISH_BODIES } from './sprite-bodies.js';
import { makeBackdrop, makeGunwale, drawSky, drawSea, zonePalette } from './pixel-scene.js';
import { drawRod, drawReel, drawGrip } from './pixel-rig.js';
import { rgbCss, mixRgb } from './sprite-util.js';

const ART_W = 180;
const FOAM = [234, 246, 244], CORAL = [255, 106, 77];
const BUBBLE = ['.kkkkkkkk.', 'kwwwwwwwwk', 'kwwwrrwwwk', 'kwwwrrwwwk', 'kwwwrrwwwk', 'kwwwRRwwwk', 'kwwwwwwwwk',
  'kwwwrrwwwk', 'kwwwRRwwwk', 'kggggggggk', '.kkkgkkkk.', '...kgk....', '....k.....'];
const BUB_C = { k: [58, 20, 16], w: [255, 248, 236], g: [200, 212, 216], r: CORAL, R: [200, 58, 42] };
const rnd = (a, b) => a + Math.random() * (b - a);

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const off = document.createElement('canvas'), oc = off.getContext('2d');
  let W = 0, H = 0, K = 1, OX = 0, OY = 0, back = null, front = null, zoneKey = 0, reelA = 0;
  const parts = [], scaled = new Map();

  function resize(w, h, dpr = 1) {
    const dw = Math.max(1, Math.round(w * dpr)), dh = Math.max(1, Math.round(h * dpr));
    canvas.width = dw; canvas.height = dh;
    K = Math.max(1, Math.round(dw / ART_W));
    W = Math.max(60, Math.floor(dw / K)); H = Math.max(80, Math.floor(dh / K));
    OX = Math.floor((dw - W * K) / 2); OY = Math.floor((dh - H * K) / 2);
    off.width = W; off.height = H; back = null;
  }

  /** sprite scaled by sc (cached); below 1 it is area-averaged with a hard alpha edge */
  function scaledSprite(src, key, sc, flip) {
    const w = Math.max(2, Math.round(src.width * sc)), h = Math.max(2, Math.round(src.height * sc)), id = `${key}|${w}|${flip}`;
    let cv = scaled.get(id);
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const c = cv.getContext('2d');
    c.imageSmoothingEnabled = w < src.width; c.imageSmoothingQuality = 'high';
    if (flip) { c.translate(w, 0); c.scale(-1, 1); }
    c.drawImage(src, 0, 0, w, h);
    if (w < src.width) {
      const d = c.getImageData(0, 0, w, h);
      for (let i = 3; i < d.data.length; i += 4) d.data[i] = d.data[i] >= 110 ? 255 : 0;
      c.setTransform(1, 0, 0, 1, 0, 0); c.putImageData(d, 0, 0);
    }
    if (scaled.size > 80) scaled.delete(scaled.keys().next().value);
    scaled.set(id, cv);
    return cv;
  }

  function splash(x, y, n, p, U) {
    for (let i = 0; i < n; i++) parts.push({ x, y, vx: rnd(-1, 1) * 70 * p * U, vy: -rnd(50, 130) * p * U, life: rnd(.4, .8), r: Math.max(1, Math.round(rnd(1.5, 3.5) * p * U)), g: 300 * U });
  }

  function ring(cx, cy, rx, ry, col) {
    oc.fillStyle = rgbCss(col);
    const n = Math.max(12, Math.ceil(Math.PI * 2 * Math.max(rx, ry))), seen = new Set();
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, x = Math.round(cx + Math.cos(a) * rx), y = Math.round(cy + Math.sin(a) * ry), k = x * 4096 + y;
      if (!seen.has(k)) { seen.add(k); oc.fillRect(x, y, 1, 1); }
    }
  }

  function line(a, c, b, col) {
    oc.fillStyle = rgbCss(col);
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) * 1.6) + 2, pts = [];
    for (let i = 0; i <= n; i++) {
      const u = i / n, x = Math.floor((1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * c.x + u * u * b.x), y = Math.floor((1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * c.y + u * u * b.y);
      const l = pts[pts.length - 1];
      if (l && l[0] === x && l[1] === y) continue;
      pts.push([x, y]);
      if (pts.length >= 3) { const p = pts[pts.length - 3], q = pts[pts.length - 1]; if (Math.abs(p[0] - q[0]) === 1 && Math.abs(p[1] - q[1]) === 1) pts.splice(pts.length - 2, 1); }
    }
    for (const [x, y] of pts) oc.fillRect(x, y, 1, 1);
  }

  function draw(view) {
    if (!W || !view) return;
    const t = view.t || 0, dt = Math.min(.05, view.dt || 0), zone = view.zone || 1;
    if (!back || zoneKey !== zone) { back = makeBackdrop(W, H, zone); front = makeGunwale(W, H, zone); zoneKey = zone; }
    const { L, P } = back, { U, hY, nearY } = L, fight = view.mode === 'fight';
    oc.imageSmoothingEnabled = false;
    oc.drawImage(back.canvas, 0, 0);
    drawSky(oc, back, t);
    drawSea(oc, back, t);

    // ---- fish ----
    const f = view.fish, D = Math.max(0, view.D ?? 20), zr = 3 / (D + 3);
    const T = Math.max(0, view.T || 0), kT = Math.min(100, T) / 100;
    const dash = fight && view.fs === 'dash', tell = fight && view.fs === 'tell';
    const fy = hY + (nearY - hY) * zr, s = (.3 + 1.5 * zr) * Math.max(.8, Math.min(1.5, W / 180));
    const wx = Math.sin(t * .8) * .55 + (dash ? Math.sin(t * 2.2) * .4 : 0);
    const fx = W * .5 + wx * W * (.18 + .32 * zr) + (tell ? Math.sin(t * 60) * 2 * U : 0);
    let mouth = { x: fx, y: fy };
    if (f) {
      const S = normalizeSprite(f), sp = fishSprite(f), key = `${f.id}|${JSON.stringify(f.sprite || {})}`;
      const flip = .44 * Math.cos(t * .8) + (dash ? .88 * Math.cos(t * 2.2) : 0) > 0;
      let sc = Math.min(1, (.3 + 1.5 * zr) / 1.8);
      if (sc > .9) sc = 1;
      const img = scaledSprite(sp, key, sc, flip), shd = scaledSprite(shadowSprite(f), key + '#s', sc, flip);
      const bob = Math.round(Math.sin(t * (view.tired ? 1.2 : 2.4)) * (sc > .5 ? 1 : .6)) + (view.tired ? 1 : 0);
      const dx = Math.round(fx - img.width / 2), dy = Math.round(fy - (sp.box.y + sp.box.h / 2) * sc) + bob;
      const wiggle = FISH_BODIES.includes(S.body) && sc >= .45, tw = Math.round(Math.sin(t * (dash ? 18 : view.fs === 'rest' ? 4 : 9)));
      const blit = (im, a) => {
        oc.globalAlpha = a;
        if (!wiggle || !tw) { oc.drawImage(im, dx, dy); oc.globalAlpha = 1; return; }
        const cut = Math.round(im.width * .7), w = im.width, h = im.height;
        if (!flip) { oc.drawImage(im, 0, 0, cut, h, dx, dy, cut, h); oc.drawImage(im, cut, 0, w - cut, h, dx + cut, dy + tw, w - cut, h); }
        else { oc.drawImage(im, w - cut, 0, cut, h, dx + w - cut, dy, cut, h); oc.drawImage(im, 0, 0, w - cut, h, dx, dy + tw, w - cut, h); }
        oc.globalAlpha = 1;
      };
      blit(shd, .5);
      blit(img, zr > .75 ? 1 : Math.min(.95, zr * 1.3));
      mouth = { x: dx + (flip ? img.width - sp.mouth.x * sc : sp.mouth.x * sc), y: dy + sp.mouth.y * sc };
      if (view.inked) ink(fx, fy, Math.max(img.width, 16) * .6, t);
      if (view.tired && Math.random() < dt * 3) parts.push({ x: mouth.x, y: mouth.y - 2, vx: 0, vy: -10 * U * 2, life: 1.2, r: 1, g: 0, bubble: true });
    }
    // ripple rings where the line enters the water
    for (let k = 0; k < 3; k++) {
      const r = (t * .8 + k / 3) % 1, a = (1 - r) * (.2 + .3 * zr) * 1.6;
      const base = back.rowCol[Math.min(H - 1, Math.max(hY, Math.round(mouth.y)))] || P.near;
      ring(mouth.x, mouth.y, (6 + r * 34) * s * U, (2 + r * 10) * s * U, mixRgb(base, FOAM, Math.min(.8, a)));
    }
    if (tell && Math.random() < .35 * dt * 60) splash(fx, fy, 1, s * .7, U);
    if (dash) splash(fx, fy, Math.round(2 * dt * 60) || 1, s, U);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      if (p.bubble) {
        oc.fillStyle = rgbCss(mixRgb(P.sea1, FOAM, .6));
        const bx = Math.round(p.x + Math.sin(p.life * 9)), by = Math.round(p.y);
        oc.fillRect(bx, by - 1, 1, 1); oc.fillRect(bx - 1, by, 1, 1); oc.fillRect(bx + 1, by, 1, 1); oc.fillRect(bx, by + 1, 1, 1);
        continue;
      }
      oc.fillStyle = rgbCss(p.life > .25 ? FOAM : mixRgb(FOAM, P.sea1, .5));
      oc.fillRect(Math.round(p.x), Math.round(p.y), p.r, p.r);
    }

    oc.drawImage(front, 0, 0);
    // line from rod tip to the mouth
    const tip = { x: W * .6 + (fx - W * .6) * .3, y: hY - H * .1 + kT * H * .1 };
    const hot = T > 80, jit = hot ? (Math.random() - .5) * (T - 80) / 2 * U : 0, sag = (1 - kT) * 70 * U;
    const ctl = { x: (tip.x + mouth.x) / 2 + jit, y: (tip.y + mouth.y) / 2 + sag + jit };
    line(tip, ctl, mouth, hot ? CORAL : mixRgb([150, 178, 178], FOAM, kT));
    if (hot) line({ x: tip.x + 1, y: tip.y }, ctl, { x: mouth.x + 1, y: mouth.y }, mixRgb(CORAL, [120, 30, 20], .4));
    if (fight) reelA += dt * (view.hold ? 14 : -3);
    const rod = drawRod(oc, L, tip, kT);
    drawReel(oc, L, rod, reelA, view.hold);
    drawGrip(oc, L, rod);
    if (tell) {
      const bx = Math.round(fx - BUBBLE[0].length / 2), by = Math.round(fy - Math.max(9, 15 * s) * U * 2 - BUBBLE.length - Math.abs(Math.sin(t * 12)) * 2);
      for (let y = 0; y < BUBBLE.length; y++) for (let x = 0; x < BUBBLE[y].length; x++) {
        const c = BUBBLE[y][x]; if (c === '.') continue;
        oc.fillStyle = rgbCss(BUB_C[c]); oc.fillRect(bx + x, by + y, 1, 1);
      }
    }

    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = rgbCss(P.near);
    if (OX || OY) ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, 0, 0, W, H, OX, OY, W * K, H * K);
  }

  function ink(cx, cy, r, t) {
    const dark = [26, 14, 38];
    for (let k = 0; k < 5; k++) {
      const a = k * 1.3 + t * .3, bx = cx + Math.cos(a) * r * .6, by = cy + Math.sin(a) * r * .3, br = r * (.35 + .1 * Math.sin(t + k));
      oc.fillStyle = rgbCss(dark);
      for (let y = Math.floor(by - br); y <= by + br; y++) for (let x = Math.floor(bx - br); x <= bx + br; x++) {
        const d = Math.hypot(x - bx, y - by) / br;
        if (d < .7 || (d < 1 && (x + y) % 2 === 0)) oc.fillRect(x, y, 1, 1);
      }
    }
  }

  return { resize, draw, get artSize() { return { w: W, h: H, scale: K }; } };
}
export { zonePalette };
