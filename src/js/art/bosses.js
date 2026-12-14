// Floor bosses (crypt spider, mirror librarian, star eater) and the earth golem summon.
import { OUT, MOSS, STONE, BONE, GOLD, RAMPS, RED, WHITE, WOOD } from './palette.js';
import { wave } from './enemy-kit.js';

const BOSS_ANIMS = ['idle', 'walk', 'tell', 'attack', 'hurt', 'phase'];
const isRed = (s) => s.a === 'tell' || s.a === 'attack';
const CARA = ['#1e1426', '#3a2840', '#56405e', '#74607c', '#9a88a2'];
const LANT = ['#4a7a1a', '#a0e040', '#e8ff9a', '#ffffff'];

/** Jointed leg from hip to foot with a raised knee. */
function leg(p, hx, hy, fx, fy, lift, c, c2) {
  const kx = (hx + fx) / 2 + (fx > hx ? 1 : -1) * 2, ky = Math.min(hy, fy) - lift;
  p.thick(hx, hy, kx, ky, 0.9, c); p.thick(kx, ky, fx, fy, 0.6, c);
  p.set(kx, ky, c2);
}

export const crypt_spider = {
  w: 84, h: 58, ay: 56, shadow: 26, anims: BOSS_ANIMS, fps: { die: 6, idle: 4 }, puff: [MOSS[3], CARA[3], '#d8ffb0'], bw: 56, bh: 44,
  draw(p, s) {
    const bob = s.a === 'idle' ? [0, 0, 1, 1][s.i] : s.a === 'walk' ? [0, 1, 0, 1][s.i] : 0;
    const rear = s.a === 'tell' ? 3 : s.a === 'phase' ? [2, 5, 7, 7, 5, 2][s.i] : s.a === 'attack' ? [4, 0, 0][s.i] : 0;
    const cx = 42 + (s.a === 'attack' ? [0, 4, 3][s.i] : 0) + (s.a === 'hurt' ? -2 : 0), cy = 34 + bob;
    const step = s.a === 'walk' ? s.i % 2 : 0;
    // back legs (behind body)
    for (let k = 0; k < 4; k++) leg(p, cx - 2 + k * 3, cy - 2, cx - 34 + k * 7 + ((k + step) % 2) * 2, 54, 16 - k * 2, CARA[1], CARA[3]);
    // lantern on a silk thread from the abdomen tip
    const sw = Math.round(wave(s.t) * 2);
    p.line(cx - 22, cy - 6, cx - 26 + sw, cy + 4, '#c8c0d0');
    p.box(cx - 29 + sw, cy + 4, 7, 9, [GOLD[0], GOLD[1], GOLD[2], GOLD[3], GOLD[4]]);
    p.rect(cx - 28 + sw, cy + 5, 5, 7, LANT[1]); p.rect(cx - 27 + sw, cy + 6, 3, 5, LANT[2]); p.set(cx - 26 + sw, cy + 8, WHITE);
    p.rect(cx - 30 + sw, cy + 3, 9, 1, GOLD[2]); p.rect(cx - 30 + sw, cy + 13, 9, 1, GOLD[1]);
    // abdomen with a gravestone carapace and moss
    p.ball(cx - 10, cy - 6, 15, 12, CARA, { hi: false });
    p.box(cx - 18, cy - 20 - (rear >> 1), 14, 15, STONE.slice(1));
    p.ell(cx - 11, cy - 20 - (rear >> 1), 7, 3, STONE[3]); p.ell(cx - 11.5, cy - 21 - (rear >> 1), 5.5, 2, STONE[4]);
    p.rect(cx - 12, cy - 17 - (rear >> 1), 2, 8, STONE[1]); p.rect(cx - 15, cy - 14 - (rear >> 1), 8, 2, STONE[1]);
    for (let i = 0; i < 14; i++) { const x = cx - 24 + ((i * 7) % 26), y = cy - 8 + ((i * 5) % 9) - 3; p.over(x, y, MOSS[2 + (i % 3)]); p.over(x + 1, y, MOSS[3]); }
    for (let x = cx - 18; x < cx - 4; x += 2) p.set(x, cy - 6 - (rear >> 1) + (x % 4 ? 0 : 1), MOSS[3]);
    // cephalothorax + head
    const hx = cx + 8, hy = cy - 2 - rear;
    p.ball(hx, hy, 9, 7.5, CARA, { hi: true });
    // eyes: 2 big + 4 small
    const eg = isRed(s) || s.a === 'phase' ? RED[3] : '#ffd84a';
    if (s.a === 'hurt') { p.line(hx + 1, hy - 2, hx + 4, hy - 2, OUT); p.line(hx + 5, hy - 2, hx + 8, hy - 2, OUT); }
    else { p.rect(hx + 2, hy - 3, 2, 2, eg); p.rect(hx + 6, hy - 3, 2, 2, eg); p.set(hx + 2, hy - 3, WHITE); p.set(hx + 6, hy - 3, WHITE); }
    for (const [ex, ey] of [[0, -5], [4, -6], [8, -5], [9, 0]]) p.set(hx + ex, hy + ey, eg);
    // fangs (open on tell/attack)
    const fo = isRed(s) ? 2 : 0;
    p.line(hx + 5, hy + 4, hx + 4 - fo, hy + 8, BONE[3]); p.line(hx + 8, hy + 4, hx + 9 + fo, hy + 8, BONE[3]);
    // front legs (in front of body); raised on tell / slam on attack
    const fl = s.a === 'tell' ? 14 : s.a === 'attack' ? [12, 2, 4][s.i] : s.a === 'phase' ? 10 : 8;
    const reach = s.a === 'attack' ? [0, 10, 8][s.i] : 0;
    for (let k = 0; k < 4; k++) leg(p, cx + 4 + k * 2, cy, cx + 30 - k * 6 + reach * (k < 2 ? 1 : 0.3) - ((k + step) % 2) * 2, k < 2 && (s.a === 'tell' || s.a === 'phase') ? 54 - fl : 54, k < 2 ? fl + 4 : 13 - k * 2, CARA[2], CARA[4]);
  },
  post(p, s) {
    if (s.a === 'phase') for (let k = 0; k < 8; k++) { const a = k * 0.8 + s.i; p.set(46 + Math.round(Math.cos(a) * (10 + s.i * 2)), 26 + Math.round(Math.sin(a) * (6 + s.i)), k % 2 ? '#14142a' : '#3a3a7a'); }
    if (s.a !== 'hurt') { const sw = Math.round(wave(s.t) * 2); p.set(12 + sw, 40, LANT[2]); p.set(8 + sw, 44, LANT[1]); }
  },
};

const ROBE = ['#0e1a2a', '#1a3048', '#2a4a6a', '#3e6a8a', '#6a9ab8'];
const MIR = ['#5a7a9a', '#a8c8e0', '#e0f4ff', '#ffffff'];
export const mirror_librarian = {
  w: 72, h: 76, ay: 74, shadow: 14, anims: BOSS_ANIMS, fps: { die: 6, idle: 4 }, puff: [MIR[2], '#a8ecff', WHITE], bw: 50, bh: 60,
  draw(p, s) {
    const hover = 10 + [0, -1, -2, -1][s.i % 4] + (s.a === 'hurt' ? 2 : 0), cx = 36 + (s.a === 'hurt' ? -2 : 0), base = 74 - hover;
    // robe: tall bell shape with frosted hem
    p.poly([[cx - 7, base - 40], [cx + 7, base - 40], [cx + 14, base - 4], [cx + 9, base - 1], [cx + 4, base - 4], [cx, base], [cx - 5, base - 4], [cx - 10, base - 1], [cx - 14, base - 4]], ROBE[2]);
    p.poly([[cx - 7, base - 40], [cx - 2, base - 40], [cx - 6, base - 3], [cx - 13, base - 4]], ROBE[3]);
    p.poly([[cx + 4, base - 38], [cx + 7, base - 40], [cx + 14, base - 4], [cx + 9, base - 2]], ROBE[1]);
    for (let x = cx - 13; x <= cx + 13; x++) if ((x + s.i) % 3) p.over(x, base - 3, MIR[2]);
    p.line(cx, base - 36, cx, base - 6, GOLD[2]);
    // tall collar
    p.poly([[cx - 10, base - 46], [cx - 6, base - 38], [cx + 6, base - 38], [cx + 10, base - 46], [cx + 5, base - 41], [cx - 5, base - 41]], ROBE[4]);
    // head: hood with an oval mirror face
    const hy = base - 48;
    p.ball(cx, hy, 7, 8, ROBE, { hi: false });
    const crack = s.a === 'phase' && s.i >= 2;
    p.ball(cx + 1, hy + 1, 4.5, 5.5, MIR, { hi: false });
    p.line(cx - 1, hy - 3, cx + 1, hy - 1, WHITE);
    if (crack) { p.line(cx - 2, hy - 2, cx + 3, hy + 4, ROBE[0]); p.line(cx + 1, hy + 1, cx + 5, hy - 1, ROBE[0]); }
    const eg = isRed(s) || s.a === 'phase' ? RED[3] : '#40c8ff';
    if (s.a === 'hurt') p.line(cx, hy + 1, cx + 3, hy + 1, OUT); else { p.rect(cx + 1, hy, 2, 2, eg); p.set(cx + 1, hy, WHITE); }
    // arms holding an open glowing book
    const lift = s.a === 'tell' ? 6 : s.a === 'attack' ? [6, 2, 0][s.i] : s.a === 'phase' ? 8 : 0;
    const by = base - 26 - lift;
    p.thick(cx - 6, base - 36, cx - 6, by + 2, 1.6, ROBE[3]); p.thick(cx + 6, base - 36, cx + 8, by + 2, 1.6, ROBE[2]);
    p.poly([[cx - 9, by], [cx, by + 2], [cx + 9, by], [cx + 9, by + 6], [cx, by + 8], [cx - 9, by + 6]], '#f4ecd8');
    p.line(cx, by + 2, cx, by + 8, '#8a7a5a');
    p.rect(cx - 7, by + 2, 5, 1, '#8a7a5a'); p.rect(cx + 2, by + 2, 5, 1, '#8a7a5a'); p.rect(cx - 7, by + 4, 4, 1, '#8a7a5a'); p.rect(cx + 2, by + 4, 5, 1, '#8a7a5a');
    p.poly([[cx - 10, by + 6], [cx, by + 9], [cx + 10, by + 6], [cx + 10, by + 7], [cx, by + 10], [cx - 10, by + 7]], '#5a1a3a');
    // orbiting mirror shards and books
    const n = 5, spread = s.a === 'attack' ? [1, 1.4, 1.7][s.i] : s.a === 'tell' ? 0.85 : s.a === 'phase' ? 1 + s.i * 0.12 : 1;
    for (let k = 0; k < n; k++) {
      const a = s.t * Math.PI * 2 / n + k * Math.PI * 2 / n + (s.a === 'phase' ? s.i * 0.5 : 0), rx = 24 * spread, ry = 10 * spread;
      const x = Math.round(cx + Math.cos(a) * rx), y = Math.round(base - 34 + Math.sin(a) * ry);
      if (k % 2) { p.poly([[x - 2, y + 4], [x, y - 4], [x + 3, y + 3]], MIR[1]); p.line(x, y - 3, x, y + 2, WHITE); p.set(x + 1, y + 2, MIR[0]); }
      else { p.box(x - 3, y - 2, 6, 5, [ '#3a0a1a', '#6a1a2a', '#a02a3a', '#c84a4a', '#e07a6a']); p.rect(x - 2, y + 2, 4, 1, '#f4ecd8'); p.set(x, y, GOLD[3]); }
    }
  },
  post(p, s) {
    const hover = 10 + [0, -1, -2, -1][s.i % 4], base = 74 - hover;
    if (s.a === 'tell' || s.a === 'phase') for (let k = 0; k < 6; k++) p.set(36 + [-6, -3, 0, 3, 6, 1][k], base - 40 - (k % 3) * 3 - s.i % 2, k % 2 ? '#a8ecff' : WHITE);
  },
};

const VOID = ['#0a0626', '#1e1450', '#36247a', '#5640a8', '#8068d8', '#b8a8ff'];
export const star_eater = {
  w: 88, h: 76, ay: 74, shadow: 28, anims: BOSS_ANIMS, fps: { die: 6, idle: 4 }, puff: ['#ffffff', '#a8c0ff', VOID[4]], bw: 64, bh: 62,
  draw(p, s) {
    const sw = wave(s.t), lunge = s.a === 'attack' ? [-4, 8, 5][s.i] : s.a === 'tell' ? -3 : 0, rise = s.a === 'phase' ? [2, 5, 8, 8, 5, 2][s.i] : 0;
    // coiled body: discs along a curve from tail (back) to neck
    const pts = [];
    for (let k = 0; k <= 26; k++) {
      const u = k / 26, a = u * Math.PI * 2.3 + 0.4;
      const x = 36 + Math.cos(a) * (20 - u * 8) + u * 10 + sw * u * 2, y = 60 - Math.sin(a) * (7 - u * 3) - u * u * 26 - rise * u;
      pts.push([x, y, 2.5 + u * 5.5]);
    }
    for (const [x, y, r] of pts) p.ball(x, y, r, r * 0.9, VOID.slice(1), { hi: false });
    for (let k = 2; k < pts.length; k += 3) { const [x, y, r] = pts[k]; p.set(x - r * 0.3, y - r * 0.5, k % 2 ? '#ffffff' : '#a8c0ff'); p.set(x + r * 0.4, y + r * 0.2, '#d8c8ff'); p.set(x, y + r * 0.75, VOID[5]); }
    // head
    const [nx, ny] = pts[pts.length - 1], hx = Math.round(nx + 8 + lunge), hy = Math.round(ny - 6);
    const open = s.a === 'tell' ? 6 : s.a === 'attack' ? [7, 9, 4][s.i] : s.a === 'phase' ? 8 : 2 + (s.i % 2);
    p.ball(hx, hy - 2, 10, 8, VOID.slice(1), { hi: true });
    // lower jaw
    p.poly([[hx - 6, hy + 2], [hx + 12, hy + 2 + open], [hx + 9, hy + 6 + open], [hx - 4, hy + 6]], VOID[2]);
    // void maw full of stars
    p.poly([[hx - 2, hy + 1], [hx + 12, hy], [hx + 11, hy + 1 + open], [hx - 2, hy + 4]], '#000006');
    for (let k = 0; k < 4; k++) p.set(hx + 1 + k * 3, hy + 2 + (k % 2) * Math.max(1, open - 2), k % 2 ? '#ffffff' : '#ffe0ff');
    for (let x = hx; x <= hx + 10; x += 2) { p.set(x, hy, WHITE); p.set(x + 1, hy + 1 + open, WHITE); }
    // star crown / horns
    for (let k = 0; k < 4; k++) { const bx = hx - 7 + k * 4, l = 5 + (k % 2) * 3; p.poly([[bx - 1, hy - 8], [bx + 1 - k * 0.5, hy - 8 - l], [bx + 2, hy - 8]], k % 2 ? GOLD[3] : GOLD[2]); }
    // eyes
    const eg = isRed(s) || s.a === 'phase' ? RED[3] : '#ffe060';
    if (s.a === 'hurt') p.line(hx + 1, hy - 5, hx + 5, hy - 4, OUT);
    else { p.rect(hx + 2, hy - 6, 3, 2, eg); p.set(hx + 4, hy - 6, OUT); p.set(hx + 2, hy - 6, WHITE); }
  },
  post(p, s) {
    if (s.a === 'phase' || s.a === 'tell') {
      const pts = [[10, 10], [22, 4], [36, 8], [52, 3], [70, 9]];
      for (let k = 1; k < pts.length; k++) if ((k + s.i) % 2 === 0 || s.a === 'phase') p.line(pts[k - 1][0], pts[k - 1][1] + (s.i % 2), pts[k][0], pts[k][1], '#6a70c0');
      for (const [x, y] of pts) { p.set(x, y, WHITE); p.set(x - 1, y, '#a8c0ff'); p.set(x + 1, y, '#a8c0ff'); }
    }
  },
};

const ER = RAMPS.earth.r;
export const golem = {
  w: 34, h: 38, shadow: 11, puff: [ER[3], ER[2], '#d8c8a0'], bw: 28, bh: 32,
  draw(p, s) {
    const bob = s.a === 'idle' ? (s.i > 1 ? 1 : 0) : s.a === 'walk' ? [0, 1, 0, 1][s.i] : 0, cx = 17 + (s.a === 'hurt' ? -1 : 0);
    const R = [ER[0], ER[1], ER[2], ER[3], ER[4]];
    const lp = s.a === 'walk' ? [[-1, 0], [0, -1], [1, 0], [0, -1]][s.i] : [0, 0];
    p.ball(cx - 5 + lp[0], 33, 3.5, 3, R, { hi: false }); p.ball(cx + 5 - lp[0], 33 + lp[1], 3.5, 3, R, { hi: false });
    p.ball(cx, 21 + bob, 10, 9, R, { hi: true });
    p.line(cx - 4, 16 + bob, cx + 1, 24 + bob, ER[1]); p.line(cx + 4, 19 + bob, cx + 6, 26 + bob, ER[1]);
    p.ell(cx + 1, 21 + bob, 2, 2, '#7affb0'); p.set(cx, 20 + bob, WHITE);
    for (let x = cx - 9; x < cx + 9; x += 3) p.set(x, 13 + bob + (x % 2), MOSS[3]);
    // fists
    const pose = s.a === 'tell' ? 'up' : s.a === 'attack' ? ['up', 'down', 'down'][s.i] : 'rest';
    const fy = { rest: 26, up: 8, down: 31 }[pose] + bob;
    p.ball(cx - 13, fy, 4.5, 4, R, { hi: true }); p.ball(cx + 13, fy, 4.5, 4, R, { hi: true });
    // head
    const hy = 8 + bob;
    p.ball(cx, hy, 5.5, 4.5, R, { hi: true });
    const eg = isRed(s) ? RED[3] : '#7affb0';
    if (s.a === 'hurt') { p.line(cx - 3, hy, cx - 1, hy, OUT); p.line(cx + 1, hy, cx + 3, hy, OUT); }
    else { p.rect(cx - 3, hy - 1, 2, 2, eg); p.rect(cx + 1, hy - 1, 2, 2, eg); }
    p.set(cx - 2, hy - 4, MOSS[3]); p.set(cx - 1, hy - 5, MOSS[2]); p.set(cx + 2, hy - 4, MOSS[2]);
  },
  post(p, s) { if (s.a === 'attack' && s.i > 0) for (let k = 0; k < 6; k++) p.set(4 + k * 5, 36 - (k % 2), WOOD[4]); },
};
void BONE;
