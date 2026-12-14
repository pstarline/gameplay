// Crypt (floor 1, mossy catacomb) and practice-yard tiles.
import { Pix, rng } from './pix.js';
import { OUT, MOSS, BONE, WOOD, METAL, GOLD } from './palette.js';
import { flags, crack, speck, bricks, deco, over, stone } from './tilekit.js';

const CS = ['#1c1a2a', '#2e2a40', '#3e3852', '#544c6a', '#6c6488'];
const CW = ['#1a1726', '#2c2840', '#433b5a', '#5a5276', '#7a7098'];
const CT = ['#2a2640', '#463f62', '#5c547c', '#766e98', '#968eb8'];
const MORTAR = '#17121f';
const FL = { y: '#fff3a6', o: '#ffaa30', r: '#e0501e' };

export function candle(p, x, y, h, lit = 0) {
  p.rect(x, y - h, 2, h, BONE[3]); p.rect(x + 1, y - h, 1, h, BONE[2]);
  p.set(x - 1, y - 1, BONE[2]); p.set(x + 2, y - 1, BONE[1]);
  p.set(x, y - h - 1, '#3a2a20');
  const f = lit % 3;
  p.set(x, y - h - 2, FL.o); p.set(x, y - h - 3, FL.y); if (f !== 1) p.set(x + (f ? 1 : 0), y - h - 4, FL.y);
  if (f === 2) p.set(x + 1, y - h - 2, FL.r);
}

function mossy(p, seed, n = 10) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    const x = Math.floor(r() * 16), y = Math.floor(r() * 16);
    p.set(x, y, MOSS[2]); if (r() < 0.6) p.set(x + 1, y, MOSS[3]); if (r() < 0.4) p.set(x, y + 1, MOSS[1]);
  }
}

const BL = { w: BONE[3], b: BONE[2], d: BONE[1], k: OUT, m: MOSS[2], n: MOSS[3], t: '#3ee0c8', u: '#a0fff0', s: '#1a8a80', g: CT[3], h: CT[4], f: CT[1], e: CT[2] };

export function buildCrypt() {
  const T = {};
  T.floor0 = flags([[0, 0, 8, 8], [8, 0, 8, 8], [0, 8, 5, 8], [5, 8, 11, 8]], CS, MORTAR, 11);
  T.floor1 = flags([[0, 0, 16, 7], [0, 7, 10, 9], [10, 7, 6, 9]], CS, MORTAR, 23);
  crack(T.floor1, 4, 1, 7, CS[0], 5); crack(T.floor1, 12, 9, 5, CS[0], 9);
  T.floor2 = flags([[0, 0, 6, 9], [6, 0, 10, 9], [0, 9, 16, 7]], CS, MORTAR, 37);
  mossy(T.floor2, 4, 9); T.floor2.rect(6, 8, 6, 1, MOSS[1]); T.floor2.rect(7, 8, 3, 1, MOSS[2]);
  T.floor3 = flags([[0, 0, 9, 6], [9, 0, 7, 6], [0, 6, 7, 10], [7, 6, 9, 10]], CS, MORTAR, 41);
  speck(T.floor3, 6, [CS[0], CS[4]], 3);
  // front wall face: bricks, moss drips, dark foot
  const wall = new Pix(16, 16);
  bricks(wall, 0, 14, 4, 8, CW, MORTAR, 7);
  const r = rng(99);
  for (let x = 0; x < 16; x++) {
    const d = r() < 0.45 ? Math.floor(r() * 5) : 0;
    for (let y = 0; y < d; y++) wall.set(x, y, y === d - 1 ? MOSS[1] : MOSS[2 + (y === 0 ? 1 : 0)]);
  }
  wall.rect(0, 14, 16, 1, '#120e1a'); wall.rect(0, 15, 16, 1, '#0c0812');
  T.wall = wall;
  // wall top (3/4 top face)
  const top = flags([[0, 0, 8, 6], [8, 0, 8, 6], [0, 6, 11, 6], [11, 6, 5, 6]], CT, CW[1], 17);
  top.rect(0, 12, 16, 1, CT[4]); top.rect(0, 13, 16, 3, CW[3]); top.rect(0, 15, 16, 1, CW[2]);
  mossy(top, 21, 5);
  for (let x = 0; x < 16; x += 3) top.set(x + (x % 2), 13, MOSS[3]);
  T.wallTop = top;
  // door + open door
  const arch = (open) => {
    const p = wall.copy();
    for (let y = 2; y < 16; y++) for (let x = 2; x < 14; x++) {
      const dx = x - 7.5, dy = y - 6;
      if (dy < 0 && dx * dx + dy * dy * 1.8 > 36) continue;
      p.set(x, y, CT[3]);
    }
    for (let y = 3; y < 16; y++) for (let x = 3; x < 13; x++) {
      const dx = x - 7.5, dy = y - 7;
      if (dy < 0 && dx * dx + dy * dy * 1.8 > 22) continue;
      if (open) p.set(x, y, y > 12 ? '#2a1c3c' : '#0c0814');
      else {
        let c = (x % 3 === 0) ? WOOD[1] : (x % 3 === 1 ? WOOD[3] : WOOD[2]);
        if (y === 6 || y === 12) c = METAL[1];
        p.set(x, y, c);
      }
    }
    if (open) { p.set(6, 14, '#5a3a7a'); p.set(9, 13, '#4a2e6a'); p.set(7, 15, '#6a4a8a'); }
    else { p.set(10, 9, GOLD[3]); p.set(10, 10, GOLD[1]); p.set(9, 9, GOLD[2]); }
    p.set(7, 2, MOSS[3]); p.set(8, 2, MOSS[2]); p.set(2, 8, MOSS[2]);
    return p;
  };
  T.door = arch(false); T.doorOpen = arch(true);
  // pillar 16×32 (drawn with its foot at the tile bottom)
  const pl = new Pix(16, 32);
  for (let y = 4; y < 29; y++) for (let x = 3; x < 13; x++) {
    const u = (x - 3) / 9;
    pl.set(x, y, u < 0.2 ? CT[4] : u < 0.5 ? CT[3] : u < 0.8 ? CT[2] : CT[1]);
  }
  for (let y = 7; y < 29; y += 5) for (let x = 3; x < 13; x++) pl.set(x, y, CW[1]);
  pl.ell(7.5, 3, 6, 2.2, CT[4]); pl.ell(7.5, 3, 4, 1.2, CT[3]);
  pl.rect(1, 5, 14, 2, CT[2]); pl.rect(1, 5, 14, 1, CT[4]);
  pl.rect(1, 27, 14, 3, CT[2]); pl.rect(1, 27, 14, 1, CT[4]); pl.rect(1, 29, 14, 1, CW[1]);
  crack(pl, 9, 10, 6, CW[0], 2);
  for (let x = 2; x < 14; x++) if (x % 3) pl.set(x, 26 - (x % 2), MOSS[2]);
  pl.set(4, 9, MOSS[3]); pl.set(4, 10, MOSS[2]); pl.set(5, 11, MOSS[2]);
  pl.outline(OUT);
  T.pillar = pl;
  // decorations (transparent overlays)
  T.deco0 = deco([
    '..ww.......',
    '..wbw...ww.',
    '...wbbbbwbw',
    '....wwwbbw.',
    '...wb...w..',
    '..wbw.wbw..',
    '..ww.wbbww.',
    '.....ww.ww.',
  ], BL, 3, 5);
  T.deco1 = deco([
    '..wwww..',
    '.wwwwwb.',
    'wwwwwwbb',
    'wkkwkkbb',
    'wkkwkkbd',
    '.wwkwwb.',
    '..wbwb..',
    '..bdbd..',
  ], BL, 4, 5);
  const c = new Pix(16, 16); candle(c, 3, 14, 5, 0); candle(c, 7, 15, 7, 1); candle(c, 11, 14, 4, 2);
  c.rect(2, 14, 12, 1, BONE[1]); c.outline(OUT); T.deco2 = c;
  T.deco3 = deco([
    '...uu......',
    '..tuut.....',
    '..tttt..u..',
    '...ss..tut.',
    '.n.s.n..s..',
    'nmnsnmn.s.n',
    '.mmmmnmmmmn',
  ], BL, 2, 7);
  const d4 = new Pix(16, 16);
  d4.ell(8, 11, 5, 2.2, '#241c38'); d4.ell(7, 10.5, 3, 1.2, '#3a3060'); d4.set(5, 10, '#8a80c0'); d4.set(6, 10, '#5a5090');
  crack(d4, 3, 2, 6, CS[0], 12); T.deco4 = d4;
  T.deco5 = deco([
    '...gggg...',
    '..ghhgge..',
    '.ghggggge.',
    '.gggkgggf.',
    '.ggkkkgef.',
    '.gggkggef.',
    '.ggggggef.',
    '.mnggggmf.',
    'mnmnmnmnmm',
  ], BL, 3, 6);
  return T;
}

const PS = ['#5a4030', '#8a6a48', '#b8936a', '#d8b888', '#f0d8a8'];
const GR = ['#1e4a2a', '#2e6e2e', '#4c9a34', '#7cc444', '#b4e870'];
export function buildPractice() {
  const T = {};
  const grass = (seed) => {
    const p = new Pix(16, 16), r = rng(seed);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const n = r(); p.set(x, y, n < 0.12 ? GR[1] : n > 0.9 ? GR[3] : GR[2]); }
    for (let i = 0; i < 6; i++) { const x = Math.floor(r() * 15), y = 1 + Math.floor(r() * 14); p.set(x, y, GR[4]); p.set(x, y - 1, GR[3]); p.set(x + 1, y, GR[1]); }
    return p;
  };
  T.floor0 = grass(3);
  T.floor1 = grass(8); [[3, 4], [11, 10]].forEach(([x, y]) => { T.floor1.set(x, y, '#ffe680'); T.floor1.set(x + 1, y, '#fff6c0'); T.floor1.set(x, y + 1, '#e0a020'); });
  T.floor2 = flags([[0, 0, 8, 8], [8, 0, 8, 8], [0, 8, 10, 8], [10, 8, 6, 8]], PS, GR[1], 5, { round: true });
  T.floor3 = grass(13); T.floor3.ell(9, 9, 4, 3, PS[2]); stone(T.floor3, 6, 7, 6, 4, PS, rng(2), { round: true });
  const wall = new Pix(16, 16);
  for (let x = 0; x < 16; x += 4) { wall.rect(x, 1, 3, 13, WOOD[3]); wall.rect(x, 1, 1, 13, WOOD[4]); wall.rect(x + 2, 1, 1, 13, WOOD[2]); wall.rect(x, 0, 3, 1, WOOD[4]); wall.rect(x + 3, 0, 1, 14, WOOD[0]); }
  wall.rect(0, 4, 16, 2, WOOD[2]); wall.rect(0, 4, 16, 1, WOOD[4]); wall.rect(0, 10, 16, 2, WOOD[2]); wall.rect(0, 10, 16, 1, WOOD[4]);
  wall.rect(0, 14, 16, 2, '#2a3a1e'); T.wall = wall;
  const top = grass(31); for (let x = 0; x < 16; x++) { top.set(x, 13, GR[1]); top.set(x, 14, WOOD[4]); top.set(x, 15, WOOD[3]); }
  for (let i = 0; i < 16; i += 5) { top.ell(i + 2, 6, 3, 2.5, GR[3]); top.ell(i + 1.5, 5.5, 1.5, 1, GR[4]); }
  T.wallTop = top;
  const door = wall.copy(); door.rect(3, 0, 10, 16, '#3a2a1a'); door.rect(4, 1, 8, 15, WOOD[2]); for (let x = 4; x < 12; x += 2) door.rect(x, 1, 1, 15, WOOD[3]); door.rect(4, 5, 8, 1, METAL[2]); door.rect(4, 11, 8, 1, METAL[2]);
  T.door = door;
  const dopen = wall.copy(); dopen.rect(3, 0, 10, 16, GR[2]); dopen.rect(3, 0, 10, 2, GR[1]); T.doorOpen = dopen;
  const pl = new Pix(16, 32);
  pl.rect(6, 8, 4, 22, WOOD[3]); pl.rect(6, 8, 1, 22, WOOD[4]); pl.rect(9, 8, 1, 22, WOOD[1]);
  pl.ell(8, 8, 5, 5, '#f0e8d8'); pl.ell(8, 8, 3.5, 3.5, '#d83a3a'); pl.ell(8, 8, 2, 2, '#f0e8d8'); pl.ell(8, 8, 0.8, 0.8, '#d83a3a');
  pl.rect(4, 29, 8, 2, WOOD[2]); pl.outline(OUT); T.pillar = pl;
  const L = { r: '#ff6a8a', p: '#ffd0e0', y: '#ffe060', g: GR[3], h: GR[1], o: '#ffb040', w: '#ffffff', b: '#7ab0ff', c: WOOD[3], d: WOOD[1], e: WOOD[4], s: PS[3], t: PS[1] };
  T.deco0 = deco(['.r.....y..', 'ryr...yoy.', '.r..b..y..', '.g.bwb.g..', '.g..b..g..', 'hg..g.hg..', '.hg.gh.g..'], L, 3, 6);
  T.deco1 = deco(['....g..g...', '.g..gh.g.g.', '.gh.g.hg.gh', 'hgghgghgghg'], L, 2, 10);
  T.deco2 = deco(['..eeeee...', '.ecccccd..', '.edddddd..', '.ecccccd..', '.ecccccd..', '.edddddd..', '.ecccccd..', '..ddddd...'], L, 3, 5);
  T.deco3 = deco(['.ssst..', 'sssstt.', 'ssttttt', '.tttt..'], L, 5, 9);
  T.deco4 = deco(['..yyyyy..', '.yyoyyoy.', 'yoyyyyyoy', '.yyyoyyy.', '..dcccd..', '..dcccd..'], L, 3, 7);
  T.deco5 = deco(['eeeeeeee', 'ecwcwcwd', 'eddddddd', '...cd...', '...cd...', '...cd...'], L, 4, 6);
  return T;
}
