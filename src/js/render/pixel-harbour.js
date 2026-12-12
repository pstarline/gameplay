// Title screen: the home harbour at sunset. A striped lighthouse on a rocky
// point with a turning beam, a wooden pier with crates, a lantern and the
// harbour cat, the player's little boat bobbing at its mooring, gulls.
// Drawn in the upper part of the stage (the harbour card covers the bottom).
import { makeBackdrop, drawSky, drawSea } from './pixel-scene.js';
import { makeRamp, mixRgb, rgbCss, makeNoise } from './sprite-util.js';

const INK = [40, 22, 46];                       // dark plum outline, never black
const STONE = makeRamp('#6a5866'), WOOD = makeRamp('#8a5a3a'), DECK = makeRamp('#a87048');
const RED = makeRamp('#d8463a'), WHITE = makeRamp('#ece4d4'), TEAL = makeRamp('#2f6a70'), GLASS = makeRamp('#ffd27a', { warm: 60 });
const CAT = ['..k...k..', '.kok.kok.', '.kooooook', 'kowoooook', '.kooooooook', '..kooooook.', '..kk..kk...'];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + .5) / 16);
const GULL = [['k...k', '.k.k.', '..k..'], ['.....', 'kkkkk', '..k..']];
const BOAT = [
  '..............m...........',
  '..............m...........',
  '..............mf..........',
  '..............mff.........',
  '..............m...........',
  '......rrrrrrr.m...........',
  '......cccccccm............',
  '......cgggcgc.m...........',
  '......cgggcgc.m...........',
  '......ccccccc.m...........',
  'kkkkkkkkkkkkkkkkkkkkkkkkkk',
  '.kwwwwwwwwwwwwwwwwwwwwwwk.',
  '.kWWWWWWWWWWWWWWWWWWWWWWk.',
  '..kRRRRRRRRRRRRRRRRRRRRk..',
  '...kddddddddddddddddddk...',
  '....kkkkkkkkkkkkkkkkkk....',
];

function put(c, x, y, col) { c.fillStyle = rgbCss(col); c.fillRect(Math.round(x), Math.round(y), 1, 1); }
function sprite(c, rows, x, y, pal, flip = false) {
  for (let r = 0; r < rows.length; r++) for (let i = 0; i < rows[r].length; i++) {
    const ch = rows[r][flip ? rows[r].length - 1 - i : i];
    if (ch !== '.' && pal[ch]) put(c, x + i, y + r, pal[ch]);
  }
}

export function makeHarbour(W, H) {
  const Hs = Math.max(120, Math.round(H * .7)), B = makeBackdrop(W, Hs, 1), P = B.P, hY = B.L.hY, u = Math.max(1, W / 180);
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const c = cv.getContext('2d'), noise = makeNoise(9);
  // rocky point under the lighthouse, lit from the sunset on the left
  const lx = Math.round(W * .8), rx0 = Math.round(W * .64);
  for (let x = rx0; x < W; x++) {
    const a = (x - rx0) / (W - rx0), top = hY - Math.round((8 + 6 * Math.sin(a * 3.1)) * u * Math.min(1, a * 4)) - Math.round(noise(x * .3, 1) * 3);
    for (let y = top; y < hY + 6 * u; y++) {
      const d = y - top, n = noise(x * .4, y * .4);
      const col = d === 0 ? INK : d === 1 && noise(x * .5, 3) > .3 ? mixRgb(STONE[4], P.sun, .35) : n > .7 ? STONE[3] : n < .25 ? STONE[1] : STONE[2];
      put(c, x, y, y >= hY ? mixRgb(col, P.sea2, .35 + (y - hY) * .08) : col);
    }
  }
  // lighthouse: tapered tower with red and white bands, lit side to the left
  const base = hY - Math.round(10 * u), top = base - Math.round(Math.min(58 * u, base - 24)), bw = 8 * u, tw = 5.5 * u;
  for (let y = top; y <= base; y++) {
    const k = (y - top) / (base - top), half = Math.round(tw + (bw - tw) * k), band = Math.floor((y - top) / (9 * u)) % 2;
    const R = band ? WHITE : RED;
    for (let x = -half; x <= half; x++) {
      let col = x === -half || x === half ? INK : x < -half + 2 ? R[5] : x > half - 3 ? R[1] : x > half / 3 ? R[2] : R[3];
      if (band === 0 && x > -half && x < half && (y - top) % Math.round(9 * u) === 0) col = R[0];
      put(c, lx + x, y, col);
    }
  }
  for (let y = base - 7; y < base; y++) for (let x = -2; x <= 1; x++) put(c, lx + x, y, y === base - 7 || x === -2 || x === 1 ? INK : TEAL[1]);
  for (let y = top + 18; y < top + 22; y++) put(c, lx - 1, y, GLASS[2]);
  // gallery, lantern room, dome
  const gy = top - 1, gw = Math.round(tw + 3);
  for (let x = -gw; x <= gw; x++) { put(c, lx + x, gy, INK); put(c, lx + x, gy - 1, x % 2 ? TEAL[2] : INK); }
  for (let y = gy - 7; y < gy - 1; y++) for (let x = -Math.round(tw) + 1; x <= Math.round(tw) - 1; x++) {
    const edge = Math.abs(x) === Math.round(tw) - 1;
    put(c, lx + x, y, edge || x === 0 ? INK : GLASS[y < gy - 4 ? 5 : 4]);
  }
  for (let r = 0; r < 4; r++) for (let x = -Math.round(tw) + r; x <= Math.round(tw) - r; x++) put(c, lx + x, gy - 8 - r, Math.abs(x) === Math.round(tw) - r ? INK : x < 0 ? RED[4] : RED[2]);
  put(c, lx, gy - 12, INK); put(c, lx, gy - 13, GLASS[5]);
  // pier from the left edge, with pilings and their reflections
  const py = hY + Math.round(14 * u), pEnd = Math.round(W * .5);
  for (let x = 0; x < pEnd; x++) {
    for (let d = 0; d < 4; d++) {
      const col = d === 0 ? DECK[5] : d === 3 ? INK : x % 7 === 0 ? DECK[1] : DECK[d === 1 ? 4 : 3];
      put(c, x, py + d, noise(x * .7, d) > .85 && d === 2 ? DECK[2] : col);
    }
    if (x % 14 === 4 || x === pEnd - 3) for (let d = 4; d < 14 * u; d++) {
      const col = d > 9 * u ? mixRgb(WOOD[1], P.sea2, .5) : x % 14 === 4 ? WOOD[2] : WOOD[1];
      put(c, x, py + d, col); put(c, x + 1, py + d, d > 9 * u ? mixRgb(WOOD[0], P.sea2, .5) : WOOD[1]);
    }
  }
  // crates, bollard, lantern post, rope coil
  const crate = (x, y, s) => {
    for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) {
      const e = i === 0 || j === 0 || i === s - 1 || j === s - 1, diag = i === j || i === s - 1 - j;
      put(c, x + i, y + j, e ? INK : diag ? WOOD[2] : j < 2 ? WOOD[5] : i < 2 ? WOOD[4] : WOOD[3]);
    }
  };
  const cs = Math.round(7 * u);
  crate(Math.round(W * .06), py - cs, cs); crate(Math.round(W * .06) + cs - 1, py - cs, cs); crate(Math.round(W * .06) + Math.round(cs / 2), py - cs * 2 + 1, cs);
  const bx = pEnd - 6;
  for (let y = py - 4; y < py; y++) for (let x = 0; x < 3; x++) put(c, bx + x, y, x === 0 ? INK : y === py - 4 ? STONE[5] : STONE[2]);
  put(c, bx - 1, py - 3, INK); put(c, bx + 3, py - 3, INK);
  const lp = Math.round(W * .3);
  for (let y = py - Math.round(20 * u); y < py; y++) put(c, lp, y, WOOD[1]);
  for (let x = Math.round(W * .2); x < Math.round(W * .26); x++) put(c, x, py - 1, x % 2 ? TEAL[3] : TEAL[1]);
  return { canvas: cv, back: B, P, hY, u, Hs, lx, gy, py, pEnd, lp, boatX: pEnd - 2, catX: Math.round(W * .38), W, H };
}

export function drawHarbour(ctx, S, t) {
  const { back: B, P, hY, u, lx, gy, py, W, H, Hs } = S;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = rgbCss(P.near); ctx.fillRect(0, 0, W, H);
  ctx.drawImage(B.canvas, 0, 0);
  drawSky(ctx, B, t);
  drawSea(ctx, B, t);
  // gulls
  for (let k = 0; k < 3; k++) {
    const x = ((t * (6 + k * 2) + k * 70) % (W + 20)) - 10, y = hY * (.25 + k * .13) + Math.sin(t * 1.3 + k) * 2;
    sprite(ctx, GULL[Math.floor(t * 4 + k) % 2], Math.round(x), Math.round(y), { k: mixRgb(INK, P.hor, .25) });
  }
  // turning beam: a soft cone from the lamp, bright core fading to an ordered-dither fringe
  // toward its edges and its far end; its length follows the lamp's rotation
  const a = Math.cos(t * 1.4), len = Math.round(Math.abs(a) * W * .6), dir = Math.sign(a), ly = gy - 4;
  const beam = mixRgb(P.hor, [255, 240, 190], .55), core = mixRgb(beam, [255, 250, 225], .5);
  for (let i = 3; i < len; i++) {
    const along = 1 - i / len, half = 1 + i * .17 * (.55 + .45 * Math.abs(a)), x = lx + dir * i;
    if (x < 0 || x >= W) continue;
    for (let j = Math.floor(-half); j <= Math.ceil(half); j++) {
      const y = ly + j;
      if (y < 0 || y >= hY) continue;
      const across = 1 - Math.pow(Math.abs(j) / (half + .5), 1.6), I = Math.pow(along, .6) * across;
      if (I <= 0 || I < BAYER[(y & 3) * 4 + (x & 3)] * .5) continue; // dithered falloff
      ctx.fillStyle = I > .62 ? rgbCss(core, .55) : I > .34 ? rgbCss(beam, .38) : rgbCss(beam, .22);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  ctx.drawImage(S.canvas, 0, 0);
  // lamp flare when the beam faces us
  if (Math.abs(a) < .25) { ctx.fillStyle = rgbCss([255, 250, 220]); ctx.fillRect(lx - 2, ly - 1, 5, 3); ctx.fillRect(lx, ly - 3, 1, 7); }
  // the boat, bobbing at its mooring, with a rippling reflection
  const bob = Math.round(Math.sin(t * 1.6) * 1), bx = S.boatX, by = py + Math.round(6 * u) + bob;
  const pal = { k: INK, w: WHITE[4], W: WHITE[2], R: RED[3], d: RED[1], c: WHITE[3], g: mixRgb(GLASS[4], P.sun, .3), r: TEAL[2], m: [92, 64, 48], f: RED[4] };
  for (let r = 10; r < BOAT.length; r++) for (let i = 0; i < BOAT[r].length; i++) {
    const ch = BOAT[r][i];
    if (ch === '.' || !pal[ch]) continue;
    const ry = by + (BOAT.length - 1) + (BOAT.length - r) + 1;
    if (ry >= Hs || (i + Math.floor(t * 3) + r) % 3 === 0) continue;
    ctx.fillStyle = rgbCss(mixRgb(pal[ch], P.sea2, .65)); ctx.fillRect(bx + i + Math.round(Math.sin(t * 3 + r) * .8), ry, 1, 1);
  }
  sprite(ctx, BOAT, bx, by, pal);
  for (let i = 0; i < BOAT[0].length; i += 1) if ((i + Math.floor(t * 4)) % 4 < 2) { ctx.fillStyle = rgbCss(mixRgb(P.sea1, [234, 246, 244], .6)); ctx.fillRect(bx + i, by + BOAT.length, 1, 1); }
  // mooring rope from the bollard to the bow
  for (let i = 0; i <= 6; i++) { ctx.fillStyle = rgbCss([200, 180, 140]); ctx.fillRect(S.pEnd - 5 + Math.round(i * .5), py - 2 + Math.round(Math.sin(i / 6 * Math.PI) * 2 + i * (by + 10 - py) / 6), 1, 1); }
  // lantern with a flickering glow
  const fl = .6 + .4 * Math.sin(t * 9) * Math.sin(t * 2.3);
  const lyy = py - Math.round(20 * u) - 3;
  for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (Math.abs(i) + Math.abs(j) === 3 || (Math.abs(i) === 2 && Math.abs(j) === 2 && fl > .7)) { ctx.fillStyle = rgbCss(GLASS[4], .35 * fl); ctx.fillRect(S.lp + i, lyy + 1 + j, 1, 1); }
  ctx.fillStyle = rgbCss(INK); ctx.fillRect(S.lp - 1, lyy - 1, 3, 1); ctx.fillRect(S.lp - 1, lyy + 3, 3, 1);
  ctx.fillStyle = rgbCss(mixRgb(GLASS[3], GLASS[5], fl)); ctx.fillRect(S.lp - 1, lyy, 3, 3);
  // the harbour cat, tail flicking, staring at the water
  const tail = Math.sin(t * 2.2) > .3;
  sprite(ctx, CAT, S.catX, py - CAT.length, { k: INK, o: [232, 150, 84], w: [250, 236, 210] });
  ctx.fillStyle = rgbCss(INK);
  ctx.fillRect(S.catX - 1, py - 3 - (tail ? 1 : 0), 1, 1); ctx.fillRect(S.catX - 2, py - 4 - (tail ? 2 : 0), 1, 1);
}
