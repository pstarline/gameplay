// Library (floor 2, frozen library) and tower (floor 3, star tower) tiles.
import { Pix, rng } from './pix.js';
import { OUT, GOLD, BONE } from './palette.js';
import { flags, speck, bricks, deco, crack } from './tilekit.js';
import { candle } from './tiles-crypt.js';

const LW = ['#1e1a30', '#382e48', '#54445e', '#705e78', '#9284a0'];
const FR = ['#7aa8d8', '#bfe4ff', '#ffffff'];
const SH = ['#1e1420', '#3a2418', '#5e3a22', '#7e5430', '#a2743e'];
const BOOKS = [['#7a1c2c', '#c43a3e'], ['#1c3a7a', '#3a6ad0'], ['#1e5a3a', '#3a9a5a'], ['#7a5a10', '#d8a830'], ['#4a1e6a', '#8a4ac0'], ['#1a5a6a', '#3aa8b8']];

function planks(seed, frost) {
  const p = new Pix(16, 16), r = rng(seed);
  for (let row = 0; row < 4; row++) {
    const y0 = row * 4, seam = (row * 7 + seed) % 16;
    for (let j = 0; j < 4; j++) for (let x = 0; x < 16; x++) {
      let c = j === 0 ? LW[3] : j === 3 ? LW[1] : LW[2];
      if (x === seam) c = LW[0];
      else if (r() < 0.08) c = LW[j === 3 ? 0 : 1];
      p.set(x, y0 + j, c);
    }
    p.set((seam + 2) % 16, y0 + 1, LW[0]);
  }
  for (let i = 0; i < frost; i++) {
    const x = Math.floor(r() * 15), y = Math.floor(r() * 15);
    p.set(x, y, FR[1]); if (r() < 0.6) p.set(x + 1, y, FR[0]); if (r() < 0.3) p.set(x, y + 1, FR[2]);
  }
  return p;
}

function shelf(seed) {
  const p = new Pix(16, 16), r = rng(seed);
  p.rect(0, 0, 16, 16, SH[1]);
  for (const sy of [1, 8]) {
    let x = 1;
    while (x < 15) {
      const w = r() < 0.3 ? 1 : 2, h = 5 + (r() < 0.4 ? 0 : 1), b = BOOKS[Math.floor(r() * BOOKS.length)];
      if (r() < 0.12) { x += 1; continue; }
      for (let i = 0; i < w && x + i < 15; i++) for (let j = 0; j < h; j++) p.set(x + i, sy + 6 - h + j, i === 0 ? b[1] : b[0]);
      if (h > 5) p.set(x, sy + 2, GOLD[3]);
      x += w;
    }
    p.rect(0, sy + 6, 16, 1, SH[4]); p.rect(0, sy + 7 > 15 ? 15 : sy + 7, 16, 1, SH[0]);
  }
  p.rect(0, 0, 1, 16, SH[3]); p.rect(15, 0, 1, 16, SH[0]);
  for (let x = 1; x < 15; x++) if (r() < 0.5) p.set(x, 7, FR[r() < 0.5 ? 1 : 2]);
  p.rect(0, 15, 16, 1, '#0c0814');
  return p;
}

export function buildLibrary() {
  const T = {};
  T.floor0 = planks(3, 2); T.floor1 = planks(9, 6); T.floor2 = planks(14, 1);
  T.floor3 = planks(5, 3);
  // frozen patch
  T.floor3.ell(8, 9, 3, 1.5, '#8ab8e0'); T.floor3.ell(7, 8.5, 1.5, 0.6, FR[1]); T.floor3.set(6, 8, FR[2]); crack(T.floor3, 10, 7, 4, '#5a88c0', 3);
  T.wall = shelf(5);
  const top = new Pix(16, 16);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) top.set(x, y, (y % 5 === 4) ? SH[1] : (y % 5 === 0 ? SH[4] : SH[3]));
  for (let x = 0; x < 16; x++) { top.set(x, 12, FR[2]); top.set(x, 13, x % 3 ? FR[1] : FR[0]); top.set(x, 14, SH[2]); top.set(x, 15, SH[1]); }
  speck(top, 8, [FR[1], FR[2]], 4, [0, 0, 16, 11]);
  top.set(3, 14, FR[1]); top.set(3, 15, FR[0]); top.set(10, 14, FR[1]); top.set(10, 15, FR[1]);
  T.wallTop = top;
  const door = shelf(7);
  door.rect(2, 1, 12, 15, SH[0]); door.rect(3, 2, 10, 14, SH[3]);
  for (let x = 3; x < 13; x += 2) door.rect(x, 2, 1, 14, SH[2]);
  door.rect(3, 6, 10, 1, '#4a5a7a'); door.rect(3, 11, 10, 1, '#4a5a7a');
  door.rect(3, 2, 10, 1, FR[1]); door.set(5, 3, FR[2]); door.set(9, 3, FR[0]); door.set(10, 9, GOLD[3]);
  T.door = door;
  const dop = shelf(7); dop.rect(2, 1, 12, 15, SH[0]); dop.rect(3, 2, 10, 14, '#0c0c1c'); dop.rect(3, 13, 10, 3, '#1c2a4a'); dop.set(6, 14, FR[0]);
  T.doorOpen = dop;
  const pl = new Pix(16, 32);
  for (let y = 5; y < 29; y++) for (let x = 4; x < 12; x++) { const u = (x - 4) / 7; pl.set(x, y, u < 0.25 ? SH[4] : u < 0.6 ? SH[3] : SH[2]); }
  pl.rect(2, 2, 12, 4, SH[3]); pl.rect(2, 2, 12, 1, FR[2]); pl.rect(2, 3, 12, 1, FR[1]); pl.rect(2, 5, 12, 1, SH[1]);
  for (const x of [3, 6, 9, 12]) { pl.set(x, 6, FR[1]); pl.set(x, 7, FR[0]); if (x % 2) pl.set(x, 8, FR[0]); }
  pl.rect(2, 27, 12, 3, SH[2]); pl.rect(2, 27, 12, 1, SH[4]); pl.rect(4, 14, 8, 1, SH[1]); pl.rect(4, 15, 8, 1, GOLD[2]);
  pl.outline(OUT); T.pillar = pl;
  const L = { a: BOOKS[0][1], b: BOOKS[1][1], c: BOOKS[2][1], d: BOOKS[3][1], e: BOOKS[4][1], A: BOOKS[0][0], B: BOOKS[1][0], C: BOOKS[2][0], w: '#f4ecd8', p: '#d8ccb0', f: FR[1], F: FR[2], i: FR[0], k: OUT, g: GOLD[3] };
  T.deco0 = deco(['..bbbbbbb.', '..BBBBBBB.', '.aaaaaaa..', '.AAgAAAA..', '..ccccccc.', '..CCCCCCC.'], L, 3, 8);
  T.deco1 = deco(['....F...', '...Ffi..', '.F.Ffi..', '.FfFfiF.', 'FffFfiFi', '.iiiiii.'], L, 4, 8);
  T.deco2 = deco(['.wwwwww.wwwwww.', 'wppppppwppppppw', 'wpwwwwpwpwwwwpw', 'wppppppwppppppw', 'wpwwwpwwwpwwwpw', '.wwwwwwBwwwwww.'], L, 1, 8);
  const c = new Pix(16, 16); candle(c, 5, 14, 6, 1); candle(c, 9, 14, 4, 0); c.rect(4, 14, 8, 1, BONE[1]); c.outline(OUT);
  T.deco3 = c;
  const d4 = new Pix(16, 16); d4.ell(8, 10, 6, 3, '#9ac8f0'); d4.ell(7, 9.5, 4, 1.5, FR[1]); d4.set(5, 9, FR[2]); d4.set(6, 9, FR[2]); T.deco4 = d4;
  T.deco5 = deco(['..wwwww.', '.wppppww', 'wpwwwpw.', 'wppppw..', '.wwwww..'], L, 4, 8);
  return T;
}

const TS = ['#0b0a20', '#16153c', '#22205a', '#302f78', '#46489a'];
const NEB = ['#1a0e3a', '#3a1a6a', '#7a2a9a', '#c04ac0', '#5a7ae0'];
function starTile(seed, rects) {
  const p = flags(rects, TS, '#07061a', seed);
  p.set(15, 15, GOLD[2]); p.set(14, 15, GOLD[1]); p.set(15, 14, GOLD[1]);
  const r = rng(seed * 3);
  for (let i = 0; i < 2; i++) { const x = 1 + Math.floor(r() * 13), y = 1 + Math.floor(r() * 13); p.set(x, y, r() < 0.5 ? '#ffffff' : '#a8c0ff'); }
  return p;
}
export function buildTower() {
  const T = {};
  const quad = [[0, 0, 8, 8], [8, 0, 8, 8], [0, 8, 8, 8], [8, 8, 8, 8]];
  T.floor0 = starTile(2, quad);
  T.floor1 = starTile(5, [[0, 0, 16, 16]]);
  for (let a = 0; a < 24; a++) { const t = a / 24 * Math.PI * 2; T.floor1.set(7.5 + Math.cos(t) * 5.5, 7.5 + Math.sin(t) * 5.5, GOLD[2]); }
  T.floor1.set(7, 7, GOLD[4]); T.floor1.set(8, 7, GOLD[3]); T.floor1.set(7, 8, GOLD[3]); T.floor1.set(8, 8, GOLD[2]);
  T.floor2 = starTile(8, quad);
  for (const [x, y] of [[3, 4], [11, 3], [5, 12]]) { T.floor2.set(x, y, '#ffffff'); T.floor2.set(x - 1, y, '#8aa0ff'); T.floor2.set(x + 1, y, '#8aa0ff'); T.floor2.set(x, y - 1, '#8aa0ff'); T.floor2.set(x, y + 1, '#8aa0ff'); }
  T.floor3 = starTile(11, [[0, 0, 16, 8], [0, 8, 8, 8], [8, 8, 8, 8]]);
  T.floor3.line(1, 2, 6, 5, '#6a70c0'); T.floor3.line(6, 5, 12, 3, '#6a70c0'); for (const [x, y] of [[1, 2], [6, 5], [12, 3]]) T.floor3.set(x, y, '#ffffff');
  const wall = new Pix(16, 16);
  bricks(wall, 0, 14, 5, 8, TS.map((c, i) => TS[Math.min(4, i + 0)]), '#08071a', 3);
  // nebula window
  for (let y = 2; y < 13; y++) for (let x = 4; x < 12; x++) {
    const dx = x - 7.5, dy = y - 5;
    if (dy < 0 && dx * dx + dy * dy * 1.2 > 16) continue;
    wall.set(x, y, GOLD[2]);
  }
  for (let y = 3; y < 12; y++) for (let x = 5; x < 11; x++) {
    const dx = x - 7.5, dy = y - 5.5;
    if (dy < 0 && dx * dx + dy * dy * 1.2 > 8) continue;
    const n = Math.sin(x * 1.3 + y * 0.7) + Math.cos(y * 0.9 - x * 0.4);
    wall.set(x, y, n > 1 ? NEB[3] : n > 0.2 ? NEB[2] : n > -0.6 ? NEB[1] : NEB[0]);
  }
  wall.set(6, 5, '#ffffff'); wall.set(9, 8, '#ffffff'); wall.set(7, 10, '#a8c0ff'); wall.rect(5, 12, 6, 1, GOLD[3]);
  wall.rect(0, 14, 16, 1, GOLD[1]); wall.rect(0, 15, 16, 1, '#08071a');
  T.wall = wall;
  const top = flags([[0, 0, 16, 6], [0, 6, 8, 6], [8, 6, 8, 6]], TS.slice(1).concat(['#6a70c8']), '#0b0a20', 21);
  top.rect(0, 12, 16, 1, GOLD[4]); top.rect(0, 13, 16, 2, GOLD[2]); top.rect(0, 15, 16, 1, GOLD[1]);
  for (let x = 2; x < 16; x += 6) { top.set(x, 13, GOLD[4]); top.set(x, 14, GOLD[3]); }
  T.wallTop = top;
  const door = wall.copy();
  door.rect(3, 1, 10, 15, GOLD[1]); door.rect(4, 2, 8, 14, TS[3]); door.rect(7, 2, 2, 14, GOLD[2]);
  door.set(7, 7, '#ffffff'); door.set(8, 8, '#a8c0ff'); door.rect(4, 2, 8, 1, TS[4]);
  T.door = door;
  const dop = wall.copy(); dop.rect(3, 1, 10, 15, GOLD[1]); dop.rect(4, 2, 8, 14, '#05040f');
  dop.set(6, 6, '#ffffff'); dop.set(9, 4, '#8aa0ff'); dop.set(8, 11, '#ffffff'); T.doorOpen = dop;
  const pl = new Pix(16, 32);
  for (let y = 5; y < 28; y++) for (let x = 4; x < 12; x++) { const u = (x - 4) / 7; pl.set(x, y, u < 0.25 ? '#d8d4f0' : u < 0.6 ? '#a8a4d0' : '#7a76a8'); }
  for (let y = 8; y < 26; y += 2) pl.set(6 + (y % 4 ? 1 : 0), y, '#c4c0e8');
  pl.rect(2, 2, 12, 3, GOLD[2]); pl.rect(2, 2, 12, 1, GOLD[4]); pl.rect(2, 4, 12, 1, GOLD[1]);
  pl.rect(2, 27, 12, 3, GOLD[2]); pl.rect(2, 27, 12, 1, GOLD[4]); pl.rect(2, 29, 12, 1, GOLD[1]);
  pl.ell(8, 15, 2.5, 2.5, '#5a7ae0'); pl.ell(7.5, 14.5, 1, 1, '#d0e0ff'); pl.outline(OUT); T.pillar = pl;
  const L = { g: GOLD[3], G: GOLD[2], h: GOLD[1], w: '#ffffff', b: '#a8c0ff', c: '#6ae0ff', C: '#2a8ac0', p: '#c04ac0', P: '#7a2a9a', m: '#a8a4d0', M: '#6a66a0' };
  T.deco0 = deco(['...c...', '..cwC..', '.ccwCC.', '.cwwCC.', '..cCC..', 'mmmmmmm'], L, 4, 8);
  T.deco1 = deco(['.GGG.', 'GgwgG', 'Gw.wG', 'GgwgG', '.GGG.'], L, 5, 8);
  T.deco2 = deco(['..w..', '.wbw.', 'wbwbw', '.wbw.', '..w..'], L, 6, 9);
  T.deco3 = deco(['.hhhhh.', 'hGGGGGh', 'hgGhGgh', 'hGGGGGh', '.hhhhh.'], L, 4, 8);
  T.deco4 = deco(['...pp...', '..pPPp..', '.pPwPPp.', '..pPPp..', '...pp...'], L, 4, 8);
  T.deco5 = deco(['.mm.', 'mMMm', 'mMMm', '.MM.', 'MMMM'], L, 6, 9);
  return T;
}
