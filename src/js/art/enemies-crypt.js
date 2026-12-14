// Floor 1 (crypt) enemies: slime, skeleton archer, bat, mushroom shaman, bone knight, fire wisp.
import { OUT, BONE, WOOD, METAL, RAMPS, CLOTH, RED, WHITE } from './palette.js';
import { wave } from './enemy-kit.js';

const SL = ['#0e3a2e', '#1a6a48', '#2ea860', '#6ade78', '#c8ffb8'];
const BAT = ['#1e1030', '#3a1e58', '#5e3488', '#8a56b8', '#b88ae0'];
const CAP = ['#4a0e2a', '#8a1e3e', '#c83a52', '#f06a6a', '#ffb0a0'];
const FIRE = RAMPS.fire.r;

function eyes2(p, x, y, gap, shut, col = OUT) {
  for (const ex of [x, x + gap]) {
    if (shut) { p.set(ex, y + 1, col); p.set(ex + 1, y + 1, col); }
    else { p.set(ex, y, WHITE); p.set(ex + 1, y, col); p.set(ex, y + 1, col); p.set(ex + 1, y + 1, col); }
  }
}

export const slime = ({
  w: 20, h: 16, shadow: 6, puff: [SL[3], SL[4], '#e0ffe0'],
  draw(p, s) {
    let rx = 6, ry = 4.5, lift = 0, dx = 0;
    if (s.a === 'idle') { rx += wave(s.t) * 0.6; ry -= wave(s.t) * 0.6; }
    if (s.a === 'walk') { [rx, ry, lift] = [[7.2, 3.4, 0], [5.2, 5.6, 1], [5.6, 5, 3], [6.8, 3.8, 0]][s.i]; }
    if (s.a === 'tell') { rx = 7.6; ry = 3.1; dx = s.i % 2 ? 1 : -1; }
    if (s.a === 'attack') { [rx, ry, dx, lift] = [[5, 6, 1, 1], [5.4, 5.4, 3, 2], [6.5, 4, 2, 0]][s.i]; }
    if (s.a === 'hurt') { rx = 7; ry = 3.6; dx = -1; }
    const cy = 14.5 - ry - lift, cx = 10 + dx;
    p.ball(cx, cy, rx, ry, SL, { hi: false });
    p.ell(cx - 1, cy + ry * 0.45, rx * 0.65, 1, SL[1]);
    p.set(cx - rx * 0.55, cy - ry * 0.45, SL[4]); p.set(cx - rx * 0.55 + 1, cy - ry * 0.6, SL[4]); p.set(cx - rx * 0.55, cy - ry * 0.2, SL[3]);
    p.set(cx - 3, cy + 1, BONE[3]); p.set(cx - 2, cy + 1, BONE[2]); // swallowed bone
    const ey = Math.round(cy - 1);
    eyes2(p, Math.round(cx), ey, 3, s.a === 'hurt' || (s.a === 'idle' && s.i === 3));
    if (s.a === 'tell' || s.a === 'attack') { p.set(cx + 1, ey + 3, OUT); p.set(cx + 2, ey + 3, OUT); p.set(cx + 3, ey + 3, OUT); p.set(cx + 2, ey + 4, RED[3]); }
    else p.set(cx + 2, ey + 3, SL[1]);
  },
});

export const skelArcher = ({
  w: 22, h: 26, shadow: 5, puff: [BONE[3], BONE[2], '#d0c8e0'],
  draw(p, s) {
    const bob = s.a === 'idle' ? (s.i > 1 ? 1 : 0) : s.a === 'walk' ? (s.i % 2) : 0;
    const back = s.a === 'hurt' ? -1 : 0, cx = 9 + back;
    // legs
    const lp = s.a === 'walk' ? [[-1, 1], [1, -1], [1, -1], [-1, 1]][s.i] : [0, 0];
    p.line(cx - 1, 19, cx - 2 + lp[0], 24, BONE[2]); p.line(cx + 1, 19, cx + 2 + lp[1], 24, BONE[2]);
    p.set(cx - 3 + lp[0], 24, BONE[3]); p.set(cx + 3 + lp[1], 24, BONE[3]);
    // tattered cape
    p.poly([[cx - 3, 11 + bob], [cx + 2, 11 + bob], [cx + 1, 21], [cx - 5, 21 + (s.i % 2)], [cx - 6, 18]], CLOTH[2]);
    p.line(cx - 5, 20, cx - 2, 13 + bob, CLOTH[1]);
    // ribs + spine
    for (let y = 13 + bob; y < 18 + bob; y += 2) p.line(cx - 2, y, cx + 2, y, BONE[3]);
    p.line(cx, 12 + bob, cx, 19, BONE[2]); p.rect(cx - 2, 19, 5, 1, BONE[2]);
    // skull with hood
    const hy = 7 + bob + (s.a === 'hurt' ? 1 : 0);
    p.ball(cx, hy, 4.5, 4.2, CLOTH, { hi: false });
    p.ball(cx + 1, hy + 1, 3.2, 3, [BONE[1], BONE[2], BONE[3], BONE[4]], { hi: false });
    const glow = s.a === 'tell' || s.a === 'attack' ? RED[3] : '#ffcf4a';
    p.rect(cx, hy, 2, 2, OUT); p.rect(cx + 3, hy, 1, 2, OUT);
    if (s.a !== 'hurt') { p.set(cx + 1, hy, glow); p.set(cx + 3, hy, glow); }
    p.set(cx + 1, hy + 3, OUT); p.set(cx + 3, hy + 3, OUT);
    // bow + arrow
    const draw = s.a === 'tell' ? [2, 3, 4, 4][s.i] : s.a === 'attack' ? [0, 0, 0][s.i] : 0;
    const bx = cx + 6, top = 7 + bob, bot = 21 + bob;
    for (let y = top; y <= bot; y++) { const u = (y - top) / (bot - top); p.set(bx + Math.round(Math.sin(u * Math.PI) * 3), y, u < 0.5 ? WOOD[3] : WOOD[2]); }
    p.line(bx, top, bx - draw, (top + bot) / 2, '#e8e0d0'); p.line(bx - draw, (top + bot) / 2, bx, bot, '#e8e0d0');
    p.rect(cx + 2, 14 + bob, 3, 1, BONE[3]); // arm
    if (s.a === 'tell') { const ay = (top + bot) >> 1; p.line(bx - draw, ay, bx + 6, ay, WOOD[3]); p.set(bx + 7, ay, RED[3]); p.set(bx + 6, ay - 1, RED[2]); p.set(bx + 6, ay + 1, RED[2]); }
    if (s.a === 'attack' && s.i === 0) { const ay = (top + bot) >> 1; p.line(bx + 3, ay, bx + 10, ay, '#ffe0e0'); }
  },
});

export const bat = ({
  w: 26, h: 24, ax: 13, ay: 23, shadow: 5, puff: [BAT[3], BAT[4], '#e0d0f0'],
  draw(p, s) {
    const fl = s.a === 'tell' ? 0 : s.a === 'attack' ? 3 : s.a === 'hurt' ? 2 : s.i % 4;
    const lift = s.a === 'attack' ? [4, 2, 3][s.i] : s.a === 'hurt' ? 7 : 8 + [0, -1, -2, -1][s.i % 4];
    const cx = 13 + (s.a === 'attack' ? s.i : 0), cy = 22 - lift - 6;
    const wy = [-6, -2, 3, -1][fl];
    for (const d of [-1, 1]) {
      const ox = cx + d * 3;
      p.poly([[ox, cy - 2], [ox + d * 6, cy + wy - 1], [ox + d * 10, cy + wy + 1], [ox + d * 9, cy + wy + 4], [ox + d * 7, cy + wy / 2 + 3], [ox + d * 5, cy + wy / 2 + 4], [ox, cy + 3]], BAT[2]);
      p.line(ox, cy - 1, ox + d * 9, cy + wy + 1, BAT[3]);
    }
    p.ball(cx, cy, 4, 3.6, BAT, { hi: true });
    p.poly([[cx - 3, cy - 2], [cx - 3, cy - 7], [cx - 1, cy - 3]], BAT[3]); p.poly([[cx + 2, cy - 3], [cx + 4, cy - 7], [cx + 4, cy - 2]], BAT[2]);
    // single big eye
    const red = s.a === 'tell' || s.a === 'attack';
    if (s.a === 'hurt') { p.line(cx - 1, cy, cx + 2, cy, OUT); }
    else { p.rect(cx - 1, cy - 1, 3, 3, red ? RED[3] : '#ffe060'); p.set(cx, cy, OUT); p.set(cx, cy - 1, OUT); p.set(cx - 1, cy - 1, WHITE); }
    p.set(cx - 1, cy + 3, WHITE); p.set(cx + 2, cy + 3, WHITE);
  },
});

export const shroomShaman = ({
  w: 24, h: 26, shadow: 6, puff: [CAP[3], '#c0f0a0', '#f0e0d0'],
  draw(p, s) {
    const bob = s.a === 'idle' ? [0, 1, 1, 0][s.i] : s.a === 'walk' ? [0, 1, 0, 1][s.i] : 0;
    const cx = 10 + (s.a === 'hurt' ? -1 : 0);
    // feet + stem body with leaf cloak
    const fp = s.a === 'walk' ? [[-1, 0], [0, -1], [1, 0], [0, -1]][s.i] : [0, 0];
    p.ell(cx - 2 + fp[0], 23.5, 1.5, 1, '#8a6a48'); p.ell(cx + 2 - fp[0], 23.5 + fp[1], 1.5, 1, '#8a6a48');
    p.ball(cx, 19 + bob * 0.5, 4, 4.5, ['#8a7058', '#c8b090', '#f0e0c0', '#fff8e8'], { hi: false });
    p.poly([[cx - 5, 23], [cx - 4, 18 + bob], [cx + 4, 18 + bob], [cx + 5, 23], [cx + 2, 21], [cx, 23], [cx - 2, 21]], RAMPS.nature.r[2]);
    p.line(cx - 4, 18 + bob, cx + 4, 18 + bob, RAMPS.nature.r[3]);
    // face under cap
    const fy = 14 + bob;
    eyes2(p, cx - 1, fy, 3, s.a === 'hurt');
    // cap
    const capY = 8 + bob + (s.a === 'tell' ? -1 : 0);
    p.ball(cx, capY, 7.5, 4, CAP, { hi: false });
    p.rect(cx - 7, capY + 3, 15, 1, CAP[1]);
    for (const [x, y] of [[-4, -1], [1, -2], [4, 0], [-1, 1]]) { p.set(cx + x, capY + y, '#fff0e0'); p.set(cx + x + 1, capY + y, '#f8d8c8'); }
    // staff
    const raise = s.a === 'tell' ? 4 : s.a === 'attack' ? [2, 0, 0][s.i] : 0;
    const sx = cx + 7 + (s.a === 'attack' ? s.i : 0), sy = 9 - raise + bob;
    p.line(sx, sy + 2, sx - (s.a === 'attack' ? s.i : 0), 23, WOOD[3]);
    p.rect(cx + 4, 17 + bob - (raise >> 1), 3, 2, '#f0e0c0');
    const og = s.a === 'tell' || s.a === 'attack' ? ['#6ae04a', '#c8ff8a', '#ffffff'] : ['#3a9a3a', '#7ad05a', '#d0ffb0'];
    p.ball(sx, sy, 2.2, 2.2, og, { hi: true });
  },
  post(p, s) {
    if (s.a === 'tell' || s.a === 'attack') for (let k = 0; k < 5; k++) p.set(17 + ((k * 7 + s.i * 3) % 7) - 3, 3 + ((k * 5 + s.i * 2) % 7), k % 2 ? '#c8ff8a' : '#ffffff');
  },
});

export const boneKnight = ({
  w: 28, h: 30, shadow: 8, puff: [BONE[3], METAL[3], '#d0c8e0'],
  frames: { attack: 3 },
  draw(p, s) {
    const bob = s.a === 'idle' ? (s.i > 1 ? 1 : 0) : s.a === 'walk' ? [0, 1, 0, 1][s.i] : 0;
    const cx = 13 + (s.a === 'hurt' ? -1 : 0) + (s.a === 'attack' ? 1 : 0);
    const lp = s.a === 'walk' ? [[-1, 0], [0, -1], [1, 0], [0, -1]][s.i] : [0, 0];
    // legs (armored greaves)
    p.rect(cx - 3 + lp[0], 23, 3, 5, METAL[1]); p.rect(cx + 1 - lp[0], 23 + lp[1], 3, 5, METAL[2]);
    // body: breastplate over ribs
    p.ball(cx, 19 + bob, 5.5, 5, METAL, { hi: true });
    p.rect(cx - 4, 21 + bob, 9, 1, METAL[0]); p.set(cx, 18 + bob, RED[3]);
    // sword arm
    const sw = s.a === 'tell' ? 'up' : s.a === 'attack' ? ['up', 'mid', 'down'][s.i] : 'rest';
    const hand = { rest: [cx + 6, 20 + bob], up: [cx + 5, 13], mid: [cx + 8, 15], down: [cx + 8, 21] }[sw];
    const tip = { rest: [cx + 7, 9 + bob], up: [cx + 2, 1], mid: [cx + 17, 10], down: [cx + 16, 26] }[sw];
    p.thick(hand[0], hand[1], tip[0], tip[1], 0.5, METAL[3]); p.line(hand[0], hand[1], tip[0], tip[1], METAL[4]);
    p.rect(hand[0] - 1, hand[1] - 1, 3, 3, BONE[3]); p.set(hand[0], hand[1], GOLD_HILT);
    // helmet + skull face
    const hy = 10 + bob + (s.a === 'hurt' ? 1 : 0);
    p.ball(cx, hy, 5, 4.5, METAL, { hi: true });
    p.rect(cx - 1, hy - 1, 6, 4, OUT);
    p.rect(cx, hy, 4, 2, BONE[3]);
    const eg = s.a === 'tell' || s.a === 'attack' ? RED[3] : '#6ae0ff';
    if (s.a !== 'hurt') { p.set(cx + 1, hy, eg); p.set(cx + 3, hy, eg); } else { p.set(cx + 1, hy, OUT); p.set(cx + 3, hy, OUT); }
    // plume
    p.poly([[cx - 2, hy - 4], [cx - 7, hy - 7 + (s.i % 2)], [cx - 8, hy - 3], [cx - 3, hy - 2]], RED[2]); p.line(cx - 3, hy - 4, cx - 7, hy - 6 + (s.i % 2), RED[3]);
    // tower shield (left, in front)
    const shx = cx - 9 + (s.a === 'tell' ? -1 : 0);
    p.box(shx, 13 + bob, 6, 12, ['#2a1a30', '#4a2e3e', '#7a4a4a', '#a06a5a', '#c89070']);
    p.rect(shx, 13 + bob, 6, 1, METAL[3]); p.rect(shx, 24 + bob, 6, 1, METAL[1]);
    p.rect(shx + 2, 16 + bob, 2, 5, BONE[3]); p.rect(shx + 1, 17 + bob, 4, 1, BONE[3]);
  },
  post(p, s) { if (s.a === 'tell' && s.i % 2) { p.set(15, 0, WHITE); p.set(14, 1, WHITE); p.set(16, 1, WHITE); } },
});
const GOLD_HILT = '#ffd84a';

export const wisp = ({
  w: 18, h: 26, ay: 25, shadow: 4, puff: [FIRE[4], FIRE[3], '#605070'],
  draw(p, s) {
    const big = s.a === 'tell' ? 1 + (s.i % 2) * 0.5 : s.a === 'attack' ? 1.3 : 1;
    const sway = [0, 1, 0, -1][s.i % 4], lift = 6 + [0, -1, -1, 0][s.i % 4] + (s.a === 'hurt' ? -1 : 0);
    const cx = 9 + (s.a === 'attack' ? s.i : 0), by = 24 - lift;
    const hgt = Math.round(12 * big), wid = 4.6 * big;
    for (let y = 0; y < hgt; y++) {
      const u = y / hgt, half = wid * Math.sin(Math.pow(u, 0.75) * Math.PI * 0.62 + 0.25) * (u > 0.6 ? (1 - (u - 0.6) * 0.7) : 1);
      const off = Math.round(sway * (1 - u) * 2);
      for (let x = -Math.round(half); x <= Math.round(half); x++) {
        const e = Math.abs(x) / Math.max(1, half);
        const c = e > 0.8 ? FIRE[2] : e > 0.5 ? FIRE[3] : u < 0.4 ? FIRE[4] : FIRE[5];
        p.set(cx + x + off, by - hgt + y + Math.round(u * 0) + 0, c);
      }
    }
    p.set(cx + sway * 2 - 1, by - hgt - 1, FIRE[3]); p.set(cx + sway * 3, by - hgt - 2, FIRE[4]);
    const ey = by - Math.round(hgt * 0.38);
    if (s.a === 'hurt') { p.line(cx - 2, ey + 1, cx - 1, ey + 1, OUT); p.line(cx + 1, ey + 1, cx + 2, ey + 1, OUT); }
    else { p.rect(cx - 2, ey, 1, 2, OUT); p.rect(cx + 2, ey, 1, 2, OUT); }
    if (s.a === 'tell' || s.a === 'attack') { p.rect(cx - 1, ey + 3, 3, 1, OUT); }
    else p.set(cx, ey + 3, FIRE[1]);
  },
});

export const CRYPT_ENEMIES = { slime, skel_archer: skelArcher, bat, shroom_shaman: shroomShaman, bone_knight: boneKnight, wisp };
