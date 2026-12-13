// Boss gimmick visuals for the pixel renderer (art-pixel coordinates).
// view.gimmick comes from gimView() in src/js/gimmicks.js:
//   { id, st: 'warn'|'act'|'idle', t, k (0..1 through the phase), phase, phases,
//     phaseNew, name, hideGauge, invert, frozen, hits }
// drawGimWater() runs after the fish and before the float (so the ink can cover
// everything but the float); drawGimFront() runs after the rod and reel.
import { rgbCss, mixRgb } from './sprite-util.js';

const INK = [14, 8, 26], KELP = [[40, 92, 44], [74, 140, 60], [132, 186, 88]], FROST = [[200, 236, 255], [150, 200, 240], [250, 254, 255]];
const HEAT = [[255, 196, 92], [255, 120, 52], [200, 52, 40]], MOON = [[246, 236, 190], [196, 170, 236], [120, 96, 190]];
const HOLE = [[34, 10, 52], [90, 40, 140], [190, 150, 255]], LANTERN = [[255, 246, 180], [255, 214, 92], [222, 140, 40]];
const PLATE = { bg: [10, 22, 30], edge: [234, 246, 244] };
const ACCENT = { leap: [255, 170, 110], kelp: KELP[2], ram: [255, 106, 77], decoy: LANTERN[1], ink: [170, 140, 220],
  freeze: FROST[0], heat: HEAT[1], hypno: MOON[1], blackhole: HOLE[2] };

function px(c, x, y, col) { c.fillStyle = rgbCss(col); c.fillRect(Math.round(x), Math.round(y), 1, 1); }
function disc(c, cx, cy, r, col, dither = false) {
  c.fillStyle = rgbCss(col);
  for (let y = Math.floor(cy - r); y <= cy + r; y++) for (let x = Math.floor(cx - r); x <= cx + r; x++) {
    const d = Math.hypot(x + .5 - cx, y + .5 - cy) / r;
    if (d < .75 || (d <= 1 && (!dither || (x + y) % 2 === 0))) c.fillRect(x, y, 1, 1);
  }
}
const qp = (a, b, c, u) => (1 - u) * (1 - u) * a + 2 * (1 - u) * u * b + u * u * c;

/** Height (art px) the leaping boss is lifted above the water this frame. */
export function gimLift(view, H, zr = .5) {
  const g = view.gimmick;
  if (!g || g.id !== 'leap') return 0;
  if (g.st === 'warn') return Math.round(Math.max(0, Math.sin(view.t * 18)) * 1.5 * g.k);
  if (g.st === 'act') return Math.round(H * (.06 + .08 * zr) * Math.sin(Math.PI * Math.min(1, g.k)));
  return 0;
}

/** Tension-coded float for the ink: sink with tension, lie flat when slack, blink when high. */
export function inkFloat(view, fl) {
  const g = view.gimmick;
  if (!g || g.id !== 'ink' || g.st !== 'act') return fl;
  const T = view.T || 0, lo = (view.band || [20])[0];
  return { ...fl, sink: Math.max(0, Math.min(.85, (T - 35) / 50)), lying: T < lo, hot: T > 72 && Math.sin(view.t * 22) > 0 };
}

/**
 * Water-level effects. o = { W, H, U, hY, t, fish: {x, y, w}, float: {x, y}, ring(cx, cy, rx, ry, col), sea(y) }
 */
export function drawGimWater(c, view, o) {
  const g = view.gimmick;
  if (!g || !g.id) return;
  const { W, H, U, hY, t } = o, f = o.fish, fl = o.float;
  if (g.id === 'leap' && g.st === 'warn') {          // the water bulges where it will break out
    for (let k = 0; k < 3; k++) { const r = ((t * 1.6 + k / 3) % 1); o.ring(f.x, f.y + 2, (4 + r * 18 * g.k) * U * 2, (1 + r * 5) * U * 2, mixRgb(o.sea(f.y), [255, 220, 180], .7 * (1 - r))); }
  }
  if (g.id === 'leap' && g.st === 'act') {           // shadow on the water under the airborne boss
    c.fillStyle = rgbCss(mixRgb(o.sea(o.waterY), [0, 0, 0], .35));
    const w = Math.max(6, f.w * (.5 + .3 * Math.sin(Math.PI * g.k)));
    for (let x = -w / 2; x <= w / 2; x++) if ((x + Math.round(t * 20)) % 3) c.fillRect(Math.round(f.x + x), o.waterY + 1, 1, 1);
  }
  if (g.id === 'decoy') {                            // fake lure lights bobbing round the angler
    const n = 4, a = g.st === 'warn' ? 1 : 1 - g.k * .6;
    for (let i = 0; i < n; i++) {
      const ang = t * 1.4 + i * Math.PI * 2 / n, r = f.w * .55 * a + 6;
      const x = f.x + Math.cos(ang) * r, y = f.y - 2 + Math.sin(ang) * r * .4, on = Math.sin(t * 9 + i * 1.7) > -.2;
      if (on) { disc(c, x, y, 3.2, mixRgb(o.sea(y), LANTERN[2], .45), true); disc(c, x, y, 1.6, LANTERN[1]); px(c, x, y, LANTERN[0]); }
    }
  }
  if (g.id === 'hypno') {                            // moon rings spreading from the float
    const sp = g.st === 'act' ? 1.4 : .8;
    for (let k = 0; k < 4; k++) {
      const r = (t * .5 * sp + k / 4) % 1, col = MOON[k % 2 ? 1 : 0];
      o.ring(fl.x, fl.y + 1, (4 + r * W * .45) * (g.st === 'warn' ? g.k : 1), (2 + r * 22) * (g.st === 'warn' ? g.k : 1), mixRgb(o.sea(fl.y), col, .8 * (1 - r)));
    }
  }
  if (g.id === 'blackhole') swirl(c, fl.x, fl.y + 4, (g.st === 'warn' ? 6 + 14 * g.k : 22) * Math.max(1, U * 2), t, g.st === 'act' ? 1 : g.k, o);
  if (g.id === 'heat') {                             // red glow on the water round the float
    for (let y = -4; y <= 4; y++) for (let x = -14; x <= 14; x++) {
      if ((x + y + Math.round(t * 12)) % 2 || Math.hypot(x / 14, y / 4) > 1) continue;
      c.fillStyle = rgbCss(mixRgb(o.sea(fl.y + y), HEAT[2], .35)); c.fillRect(Math.round(fl.x + x), Math.round(fl.y + y + 1), 1, 1);
    }
  }
  if (g.id === 'ink') ink(c, view, o, g);
  if (g.id === 'ram' && g.st === 'warn') {           // the armoured head charging up under the hull
    const y = H - 8 - Math.round(g.k * 18), r = 6 + g.k * 10;
    disc(c, W * .5, y, r, mixRgb(o.sea(y), [8, 10, 18], .7), true);
    if (Math.sin(t * 16) > 0) { px(c, W * .5 - r * .4, y - 1, [255, 120, 90]); px(c, W * .5 + r * .4, y - 1, [255, 120, 90]); }
  }
}

function swirl(c, cx, cy, R, t, a, o) {
  disc(c, cx, cy, R * .28, HOLE[0]);
  for (let arm = 0; arm < 3; arm++) for (let i = 0; i < 40; i++) {
    const u = i / 40, ang = t * 3 + arm * Math.PI * 2 / 3 + u * 5, r = R * (.25 + u * .75);
    const x = cx + Math.cos(ang) * r, y = cy + Math.sin(ang) * r * .45;
    if (y < o.hY) continue;
    c.fillStyle = rgbCss(mixRgb(o.sea(y), HOLE[u < .4 ? 2 : 1], a * (1 - u * .5)));
    c.fillRect(Math.round(x), Math.round(y), 2, 1);   // 2 px wide arms read at a distance
  }
  for (let i = 0; i < 5; i++) {                      // star specks falling in
    const u = 1 - ((t * .7 + i / 5) % 1), ang = i * 2.4 + t, r = R * u;
    px(c, cx + Math.cos(ang) * r, cy + Math.sin(ang) * r * .45, [255, 250, 220]);
  }
}

/** Ink cloud over the whole sea; only a small window round the float stays clear. */
function ink(c, view, o, g) {
  const { W, H, hY } = o, fl = o.float;
  const grow = g.st === 'warn' ? g.k : g.k > .9 ? 1 - (g.k - .9) * 10 : 1;
  if (g.st === 'warn') {                             // a jet of ink rising from the fish
    for (let i = 0; i < 6; i++) disc(c, o.fish.x + Math.sin(i * 2 + o.t * 3) * 6 * grow, o.fish.y - i * 3 * grow, 3 + grow * 3, INK, true);
    return;
  }
  const hole = 11 * Math.max(1, o.U * 2), top = Math.max(hY + 1, Math.round(hY + (1 - grow) * (H - hY)));
  for (let y = top; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot(x - fl.x, (y - fl.y) * 1.6);
    if (d < hole) continue;
    if (d < hole + 3 && (x + y) % 2) continue;
    const n = Math.sin(x * .3 + o.t * 1.3) + Math.sin(y * .45 - o.t);
    c.fillStyle = rgbCss(n > 1.4 ? [30, 18, 48] : INK);
    c.fillRect(x, y, 1, 1);
  }
}

/**
 * Effects drawn over the gear. o adds { reel: {x, y, r}, line: {tip, ctl, end}, artH }
 */
export function drawGimFront(c, view, o) {
  const g = view.gimmick;
  if (!g) return;
  const { t } = o;
  if (g.id === 'kelp' && g.st !== 'idle') kelp(c, o, g);
  if (g.id === 'heat' && g.st === 'act') {           // heat shimmer rising off the line
    const L = o.line;
    for (let i = 0; i < 40; i++) {
      const u = .35 + i / 40 * .62, x = qp(L.tip.x, L.ctl.x, L.end.x, u), y = qp(L.tip.y, L.ctl.y, L.end.y, u);
      const off = Math.round(Math.sin(t * 14 + i * .9) * 1.5), up = ((t * 30 + i * 3) % 9);
      px(c, x + off, y - up, HEAT[(i + Math.floor(t * 8)) % 3]);
    }
  }
  if (g.id === 'freeze' && g.st !== 'idle') frost(c, o.reel, g, t);
  if (g.id === 'hypno' && g.st === 'act') {          // violet vignette: the controls are inverted
    const { W, artH: H } = o;
    c.fillStyle = rgbCss(MOON[2]);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, W - 1 - x, y, H - 1 - y);
      if (e < 3 && (x + y + Math.floor(t * 6)) % 2) c.fillRect(x, y, 1, 1);
    }
  }
  plate(c, view, o, g);
}

function kelp(c, o, g) {
  const L = o.line, a = g.st === 'warn' ? g.k : 1;
  for (let i = 0; i < 26 * a; i++) {                 // fronds wound round the lower line
    const u = 1 - i / 34, x = qp(L.tip.x, L.ctl.x, L.end.x, u), y = qp(L.tip.y, L.ctl.y, L.end.y, u);
    const s = Math.sin(i * 1.3 + o.t * 3);
    px(c, x + Math.round(s * 1.5), y, KELP[i % 3]);
    if (i % 4 === 0) { px(c, x + Math.round(s * 1.5) + 1, y - 1, KELP[1]); px(c, x + Math.round(s * 1.5) + 2, y - 1, KELP[0]); }
  }
  const f = L.end;                                   // strands reaching up from below the float
  for (let k = -1; k <= 1; k++) for (let i = 0; i < 9 * a; i++) {
    px(c, f.x + k * 4 + Math.round(Math.sin(i * .7 + o.t * 2 + k) * 1.5), f.y + 10 - i, KELP[(i + k + 3) % 3]);
  }
}

function frost(c, reel, g, t) {
  const a = g.st === 'warn' ? g.k : 1, r = reel.r;
  for (let i = 0; i < 60 * a; i++) {                 // frost creeping round the spool rim inward
    const ang = i * 2.399, rr = r * (1 - (i % 7) / 14);
    px(c, reel.x + Math.cos(ang) * rr, reel.y + Math.sin(ang) * rr, FROST[i % 3]);
  }
  if (g.st === 'act') {
    for (let k = -2; k <= 2; k++) for (let j = 0; j < 3 + ((k + 5) % 3); j++) px(c, reel.x + k * r * .35, reel.y + r + 1 + j, FROST[j ? 1 : 2]); // icicles
    if (Math.sin(t * 7) > .6) { px(c, reel.x - r * .5, reel.y - r * .5, [255, 255, 255]); px(c, reel.x - r * .5 + 1, reel.y - r * .5 - 1, FROST[0]); }
  }
}

/** Small plate under the HUD: gimmick name with a telegraph bar (fills toward the act) or the time left. */
function plate(c, view, o, g) {
  const name = g.st === 'idle' ? `${g.phase}단계!` : g.name + (g.st === 'warn' ? '!' : '');
  if (!name) return;
  const acc = g.st === 'idle' ? [255, 106, 77] : ACCENT[g.id] || PLATE.edge;
  c.font = '11px Galmuri11, monospace';
  const tw = Math.ceil(c.measureText(name).width), w = tw + 16 + (g.invert ? 10 : 0), h = 17;
  const x = Math.round(o.W / 2 - w / 2), y = Math.round(o.artH * .27);
  const blink = g.st === 'warn' && Math.sin(o.t * 20) > .3;
  c.fillStyle = rgbCss(PLATE.bg); c.fillRect(x + 1, y, w - 2, h); c.fillRect(x, y + 1, w, h - 2);
  c.fillStyle = rgbCss(blink ? PLATE.edge : acc);
  c.fillRect(x + 1, y, w - 2, 1); c.fillRect(x + 1, y + h - 1, w - 2, 1); c.fillRect(x, y + 1, 1, h - 2); c.fillRect(x + w - 1, y + 1, 1, h - 2);
  c.fillStyle = rgbCss(PLATE.edge); c.textBaseline = 'top';
  c.fillText(name, x + 8, y + 3);
  if (g.invert) {                                    // up/down arrows: inverted controls
    const ax = x + w - 12;
    for (let i = 0; i < 4; i++) { px(c, ax + 1, y + 4 + i, MOON[0]); px(c, ax + 5, y + 6 + i, MOON[0]); }
    px(c, ax, y + 5, MOON[0]); px(c, ax + 2, y + 5, MOON[0]); px(c, ax + 4, y + 8, MOON[0]); px(c, ax + 6, y + 8, MOON[0]);
  }
  if (g.st === 'idle') return;
  const fill = Math.round((w - 6) * (g.st === 'warn' ? g.k : 1 - g.k));
  c.fillStyle = rgbCss(mixRgb(PLATE.bg, acc, .35)); c.fillRect(x + 3, y + h - 4, w - 6, 2);
  c.fillStyle = rgbCss(acc); c.fillRect(x + 3, y + h - 4, fill, 2);
}
