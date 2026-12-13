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
import { createFx, drawFloat, leapPose, FOAM } from './pixel-fx.js';
import { makeHarbour, drawHarbour } from './pixel-harbour.js';
import { gimLift, inkFloat, drawGimWater, drawGimFront } from './pixel-gim.js';

const ART_W = 180;
const MIN_FISH_W = 16; // art px: a far fish never shrinks below this width
const CORAL = [255, 106, 77];
const BUBBLE = ['.kkkkkkkk.', 'kwwwwwwwwk', 'kwwwrrwwwk', 'kwwwrrwwwk', 'kwwwrrwwwk', 'kwwwRRwwwk', 'kwwwwwwwwk',
  'kwwwrrwwwk', 'kwwwRRwwwk', 'kggggggggk', '.kkkgkkkk.', '...kgk....', '....k.....'];
const BUB_C = { k: [58, 20, 16], w: [255, 248, 236], g: [200, 212, 216], r: CORAL, R: [200, 58, 42] };
const DIVE_C = { r: [70, 150, 230], R: [34, 80, 160] }; // the "!" turns blue for a dive

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const off = document.createElement('canvas'), oc = off.getContext('2d');
  let W = 0, H = 0, K = 1, OX = 0, OY = 0, back = null, front = null, zoneKey = 0, reelA = 0, harbour = null;
  let fcache = { fish: null };
  const fx = createFx(), scaled = new Map();
  // per-fight presentation state: smoothed x, velocity, facing, float position, last state
  const st = { x: null, vel: 0, flip: false, dir: 1, bx: 0, by: 0, zr: 0, s: 1, fs: null, twitch: false, wakeIn: 0, land: false,
    gim: null, hits: 0, jolt: null };

  function resize(w, h, dpr = 1) {
    const dw = Math.max(1, Math.round(w * dpr)), dh = Math.max(1, Math.round(h * dpr));
    canvas.width = dw; canvas.height = dh;
    K = Math.max(1, Math.round(dw / ART_W));
    W = Math.max(60, Math.floor(dw / K)); H = Math.max(80, Math.floor(dh / K));
    OX = Math.floor((dw - W * K) / 2); OY = Math.floor((dh - H * K) / 2);
    off.width = W; off.height = H; back = null; harbour = null;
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

  function fishInfo(f) {
    if (fcache.fish !== f) {
      const S = normalizeSprite(f);
      fcache = { fish: f, S, key: `${f.id}|${JSON.stringify(f.sprite || {})}`, wiggle: FISH_BODIES.includes(S.body) };
    }
    return fcache;
  }

  /** one-shot effects on state changes (works at any ?speed) */
  function onChange(view, st, U) {
    const fs = view.mode === 'fight' ? view.fs : null;
    if (fs !== st.fs) {
      if (fs === 'dash') {
        st.dir = st.x < W * .5 ? 1 : -1;
        if (view.move === 'dive') { fx.ring(st.bx, st.by, 2, 14 * U * 2, .6); fx.splash(st.bx, st.by, 6, .8, U); }
        else { fx.splash(st.bx, st.by, 14, Math.max(.8, st.s), U); fx.ring(st.bx, st.by, 3, 22 * U * 2, .7); if (st.zr > .35) fx.shake(1, .2); }
      }
      st.fs = fs;
    }
    if (view.twitch && !st.twitch) fx.ring(st.bx, st.by, 1, 10 * U * 2, .45);
    st.twitch = !!view.twitch;
    // boss gimmicks and the dash jolt
    const g = view.mode === 'fight' && view.gimmick, gs = g && g.id ? `${g.id}|${g.st}` : null;
    if (gs !== st.gim) {
      if (st.gim === 'leap|act') { fx.splash(st.x, st.wy, 30, 1.4, U); fx.ring(st.x, st.wy, 4, 40 * U * 2, .8); fx.shake(2, .3); }
      if (g && g.st === 'warn') fx.ring(st.bx, st.by, 2, 30 * U * 2, .7, [255, 214, 112]);
      if (g && g.id === 'freeze' && g.st === 'act') fx.flash(.06);
      st.gim = gs; st.hits = 0;
    }
    if (g && g.hits > st.hits) { st.hits = g.hits; fx.shake(3, .3); fx.flash(.07); fx.splash(W * .5, H - 6, 18, 1.2, U); }
    if (view.jolt != null && view.jolt < .05 && st.jolt !== view.joltN) { st.jolt = view.joltN; fx.shake(2, .25); fx.splash(st.bx, st.by, 10, 1, U); }
  }

  function draw(view) {
    if (!W || !view) return;
    const t = view.t || 0, dt = Math.min(.05, view.dt || 0), zone = view.zone || 1;
    if (view.scene === 'harbour') {
      if (!harbour) harbour = makeHarbour(W, H);
      drawHarbour(oc, harbour, t);
      fx.clear(); st.land = false;
      return blit(harbour.P.near, dt);
    }
    if (!back || zoneKey !== zone) { back = makeBackdrop(W, H, zone); front = makeGunwale(W, H, zone); zoneKey = zone; }
    const { L, P } = back, { U, hY, nearY } = L, fight = view.mode === 'fight';
    oc.imageSmoothingEnabled = false;
    oc.drawImage(back.canvas, 0, 0);
    drawSky(oc, back, t);
    drawSea(oc, back, t);

    // ---- fish position: smoothed so dashes read as a run, not a jump ----
    const f = view.fish, D = Math.max(0, view.D ?? 20), zr = 3 / (D + 3);
    const T = Math.max(0, view.T || 0), kT = Math.min(100, T) / 100;
    const dash = fight && view.fs === 'dash', tell = fight && view.fs === 'tell', dive = dash && view.move === 'dive';
    const breach = fight && D < 2, landing = view.mode === 'catch' && view.landT != null;
    const fy = hY + (nearY - hY) * zr, s = (.3 + 1.5 * zr) * Math.max(.8, Math.min(1.5, W / 180));
    const span = W * (.18 + .32 * zr);
    let tx = W * .5 + (Math.sin(t * .8) * .55 + (fight ? (view.swing || 0) * .75 : 0)) * span;
    if (dash && !dive) tx = W * .5 + st.dir * W * (.2 + .18 * zr) + Math.sin(t * 7) * 2 * U;
    tx = Math.max(W * .1, Math.min(W * .9, tx)) + (tell ? Math.sin(t * 60) * 2 * U : 0);
    if (st.x == null || view.mode === 'title') st.x = tx;
    const prevX = st.x;
    st.x += (tx - st.x) * Math.min(1, dt * (dash ? 3.2 : 2.4));
    if (dt > 0) st.vel += ((st.x - prevX) / dt - st.vel) * Math.min(1, dt * 8);
    if (Math.abs(st.vel) > 2) st.flip = st.vel > 0;
    st.zr = zr; st.s = s;
    if (landing && !st.land) { st.land = true; st.lx = st.x; st.ly = fy; st.apex = false; fx.splash(st.x, fy, 34, 1.5, U); fx.ring(st.x, fy, 4, 40 * U * 2, .8); fx.shake(3, .35); }
    if (!landing) st.land = false;
    const pose = landing ? leapPose(view.landT, st.lx, st.ly, L) : null;
    const lift = fight ? gimLift(view, H, zr) : 0, air = lift > 3; // leap gimmick: the boss is in the air
    st.wy = fy;
    const frozen = pose && pose.phase === 'hold';
    if (frozen && !st.apex) { st.apex = true; fx.flash(.1); if (view.rare) for (let k = 0; k < 18; k++) fx.spark(pose.x, pose.y, 22 * U * 2, U); }

    let mouth = { x: st.x, y: fy }, top = fy, shown = !landing || !!pose;
    if (f && shown) {
      const { S, key, wiggle: wig } = fishInfo(f), sp = fishSprite(f), flip = pose ? (pose.phase === 'down' ? !st.flip : st.flip) : st.flip;
      let sc = Math.min(1, (.3 + 1.5 * zr) / 1.8);
      if (sc > .9) sc = 1;
      sc = Math.min(1, Math.max(sc, MIN_FISH_W * Math.max(1, W / 180) / sp.box.w)); // readable from far away
      if (pose) sc = sp.box.w <= 48 ? 2 : 1;
      else if (air) sc = Math.max(sc, .75); // a leaping boss is shown big enough to read
      const img = sc > 1 ? upscale(sp, key, sc, flip) : scaledSprite(sp, key, sc, flip);
      const shd = scaledSprite(shadowSprite(f), key + '#s', Math.min(1, sc), flip);
      const cx = pose ? pose.x : st.x, cy = pose ? pose.y : fy - lift;
      const bob = pose ? 0 : Math.round(Math.sin(t * (view.tired ? 1.2 : 2.4)) * (sc > .5 ? 1 : .6)) + (view.tired ? 1 : 0);
      const dx = Math.round(cx - img.width / 2), dy = Math.round(cy - (sp.box.y + sp.box.h / 2) * sc) + bob;
      const wiggle = wig && sc >= .45 && !frozen, tw = Math.round(Math.sin(t * (pose || breach ? 26 : dash ? 18 : view.fs === 'rest' ? 4 : 9)));
      const blit1 = (im, a) => {
        oc.globalAlpha = a;
        if (!wiggle || !tw) { oc.drawImage(im, dx, dy); oc.globalAlpha = 1; return; }
        const cut = Math.round(im.width * .7), w = im.width, h = im.height;
        if (!flip) { oc.drawImage(im, 0, 0, cut, h, dx, dy, cut, h); oc.drawImage(im, cut, 0, w - cut, h, dx + cut, dy + tw, w - cut, h); }
        else { oc.drawImage(im, w - cut, 0, cut, h, dx + w - cut, dy, cut, h); oc.drawImage(im, 0, 0, w - cut, h, dx, dy + tw, w - cut, h); }
        oc.globalAlpha = 1;
      };
      if (pose) blit1(img, 1);
      else {
        if (!dive && !air) blit1(shd, breach ? .35 : .5 + .3 * (1 - zr));
        blit1(img, breach || air || zr > .75 ? 1 : dive ? .12 : Math.min(.95, .12 + zr * 1.3));
      }
      mouth = { x: dx + (flip ? img.width - sp.mouth.x * sc : sp.mouth.x * sc), y: dy + sp.mouth.y * sc };
      top = dy + sp.box.y * sc;
      if (breach && Math.random() < dt * 7) { fx.splash(cx + (Math.random() - .5) * img.width * .8, cy + 2, 3, s * .8, U); }
      if (breach) { const wl = Math.round(dy + sp.box.y * sc + sp.box.h * sc * .72); waterline(dx, wl, img.width, t, P); }
      if (pose && pose.phase !== 'hold' && Math.random() < dt * 30) fx.splash(cx + (Math.random() - .5) * img.width * .6, dy + img.height * .7, 1, .5, U);
      if (frozen && view.rare && Math.random() < dt * 20) fx.spark(cx, cy, img.width * .7, U);
      if (view.inked && !pose) ink(st.x, fy, Math.max(img.width, 16) * .6, t);
      if (view.tired && !pose && Math.random() < dt * 3) fx.bubble(mouth.x, mouth.y - 2, U * 2);
    }

    // ---- the float where the line enters the water ----
    const showFloat = !landing && !breach && !air && !!f;
    st.bx = Math.round(mouth.x);
    st.by = Math.max(hY + 3, Math.round(Math.min(top - 1, mouth.y - (3 + 8 * zr) * U * 2)));
    if (breach || landing || air) st.by = Math.round(mouth.y);
    onChange(view, st, U);
    if (fight && f) {
      st.wakeIn -= dt;
      const v = Math.abs(st.vel);
      if (!dive && v > 3 && st.wakeIn <= 0) { fx.wake(st.bx, st.by, st.vel, U); st.wakeIn = Math.max(.03, .14 - v * .003); }
      if (dash && !dive && Math.random() < dt * 40) fx.splash(st.bx - Math.sign(st.vel) * 2, st.by, 1, Math.max(.6, s), U);
      if (dive && Math.random() < dt * 22) fx.sink(st.bx, st.by, U);
      if (dive && Math.random() < dt * 6) fx.bubble(st.bx + (Math.random() - .5) * 4, st.by - 1, U * 2);
      if (tell && Math.random() < dt * 18) fx.splash(st.bx, st.by, 1, Math.max(.45, s * .7), U);
    }
    // ripple rings at the entry point
    if (!landing) for (let k = 0; k < 3; k++) {
      const r = (t * .8 + k / 3) % 1, a = (1 - r) * (.2 + .3 * zr) * 1.6, base = back.rowCol[Math.min(H - 1, Math.max(hY, st.by))] || P.near;
      ring(st.bx, st.by + 1, (3 + r * 30) * Math.max(.5, s) * U, (1 + r * 9) * Math.max(.5, s) * U, mixRgb(base, FOAM, Math.min(.8, a)));
    }
    fx.draw(oc, frozen ? 0 : dt, back.rowCol, P.near, hY, ring);
    const seaAt = y => back.rowCol[Math.max(hY, Math.min(H - 1, Math.round(y)))] || P.near;
    if (fight && view.gimmick) drawGimWater(oc, view, { W, H, U, hY, t, ring, sea: seaAt, waterY: Math.round(fy),
      fish: { x: st.x, y: fy - lift, w: f ? fishSprite(f).box.w * Math.min(1, (.3 + 1.5 * zr) / 1.8) : 16 }, float: { x: st.bx, y: st.by } });
    const sea = back.rowCol[Math.min(H - 1, st.by)] || P.near;
    if (showFloat) {
      const sink = dive ? 1 : dash ? .55 : st.twitch ? (Math.sin(t * 40) > 0 ? .35 : 0) : tell ? (Math.sin(t * 30) > .6 ? .2 : 0) : 0;
      const lean = dash ? -Math.sign(st.vel) : Math.max(-1, Math.min(1, st.vel / 25));
      const fl = inkFloat(view, { big: zr > .18, sink, lean, lying: view.tired && !dash, glow: P.night, t });
      drawFloat(oc, st.bx + (tell ? Math.round(Math.sin(t * 50)) : 0), st.by + Math.round(Math.sin(t * 2.6) * .6), sea, fl);
      if (dive) { oc.fillStyle = rgbCss(mixRgb(sea, [4, 18, 30], .5)); oc.fillRect(st.bx - 1, st.by + 1, 3, 1); }
      // underwater line from the float down to the mouth
      if (Math.abs(mouth.y - st.by) > 2) line({ x: st.bx, y: st.by + 1 }, { x: (st.bx + mouth.x) / 2, y: (st.by + mouth.y) / 2 }, mouth, mixRgb(sea, [150, 190, 190], .35));
    }

    oc.drawImage(front, 0, 0);
    // line from rod tip to the float (or the leaping fish)
    const end = showFloat ? { x: st.bx, y: st.by - (zr > .18 ? 6 : 3) } : landing && !shown ? { x: W * .5, y: H + 4 } : mouth;
    const tip = { x: W * .6 + (end.x - W * .6) * .3, y: hY - H * .1 + kT * H * .1 };
    const hot = T > 80 && fight, jit = hot ? (Math.random() - .5) * (T - 80) / 2 * U : 0, sag = (1 - kT) * 70 * U;
    const ctl = { x: (tip.x + end.x) / 2 + jit, y: (tip.y + end.y) / 2 + sag + jit };
    const jolted = fight && view.jolt != null && view.jolt < .3 && Math.sin(t * 40) > 0;
    line(tip, ctl, end, hot || jolted ? CORAL : mixRgb([150, 178, 178], FOAM, kT));
    if (hot) line({ x: tip.x + 1, y: tip.y }, ctl, { x: end.x + 1, y: end.y }, mixRgb(CORAL, [120, 30, 20], .4));
    if (fight && !(view.gimmick && view.gimmick.frozen)) reelA += dt * (view.hold ? 14 : -3); // a frozen reel stops
    const rod = drawRod(oc, L, tip, kT);
    drawReel(oc, L, rod, reelA, view.hold);
    drawGrip(oc, L, rod);
    if (fight && view.gimmick) {
      const [ox, oy] = rod.at(.2);
      drawGimFront(oc, view, { W, artH: H, U, t, reel: { x: Math.round(ox - 16 * U), y: Math.round(oy), r: Math.max(5, Math.round(22 * U)) }, line: { tip, ctl, end } });
    }
    if (tell) {
      const bx = Math.round(st.bx - BUBBLE[0].length / 2), by = Math.round(st.by - 10 - BUBBLE.length - Math.abs(Math.sin(t * 12)) * 2);
      for (let y = 0; y < BUBBLE.length; y++) for (let x = 0; x < BUBBLE[y].length; x++) {
        const c = BUBBLE[y][x]; if (c === '.') continue;
        oc.fillStyle = rgbCss(view.move === 'dive' && (c === 'r' || c === 'R') ? DIVE_C[c] : BUB_C[c]); oc.fillRect(bx + x, by + y, 1, 1);
      }
    }
    blit(P.near, dt);
  }

  function blit(bg, dt) {
    const [sx, sy] = fx.offset(dt);
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = rgbCss(bg);
    if (OX || OY || sx || sy) ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(off, 0, 0, W, H, OX + sx * K, OY + sy * K, W * K, H * K);
    const a = fx.flashAlpha(dt);
    if (a > 0) { ctx.fillStyle = `rgba(255,248,226,${a.toFixed(3)})`; ctx.fillRect(0, 0, canvas.width, canvas.height); }
  }

  /** foam band across a breaching fish's lower body */
  function waterline(x, y, w, t, P) {
    for (let i = -2; i < w + 2; i++) {
      const n = Math.sin(i * 1.7 + t * 14) + Math.sin(i * .6 - t * 9);
      if (n < -.4) continue;
      oc.fillStyle = rgbCss(n > .9 ? FOAM : mixRgb(P.sea1, FOAM, .55));
      oc.fillRect(x + i, y + (n > 1.2 ? -1 : 0), 1, 1);
    }
  }

  /** integer nearest-neighbour upscale (catch leap) */
  function upscale(src, key, k, flip) {
    const id = `${key}|x${k}|${flip}`;
    let cv = scaled.get(id);
    if (cv) return cv;
    cv = document.createElement('canvas'); cv.width = src.width * k; cv.height = src.height * k;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false;
    if (flip) { c.translate(cv.width, 0); c.scale(-1, 1); }
    c.drawImage(src, 0, 0, cv.width, cv.height);
    scaled.set(id, cv);
    return cv;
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
