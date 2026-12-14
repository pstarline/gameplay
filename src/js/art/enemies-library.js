// Floor 2 (frozen library) enemies: ice imp, book mimic, ink blob, frost mage, candle golem, paper swarm.
import { OUT, BONE, GOLD, RAMPS, RED, WHITE } from './palette.js';
import { wave } from './enemy-kit.js';

const IC = RAMPS.ice.r;
const INK = ['#0a0a1c', '#1c1c40', '#2e2e66', '#4a4a9a', '#8a8ae8'];
const LEATHER = ['#2a0c18', '#5a1a2a', '#8a2a3a', '#b84a4a', '#e07a6a'];
const WAX = ['#6a5040', '#b09070', '#e8d4b0', '#fff4dc', '#ffffff'];
const FL = RAMPS.fire.r;
const PAPER = ['#8a7e6a', '#c8bca0', '#f0e8d4', '#ffffff'];

const isRed = (s) => s.a === 'tell' || s.a === 'attack';

export const ice_imp = {
  w: 22, h: 22, shadow: 5, puff: [IC[4], IC[3], WHITE],
  draw(p, s) {
    const bob = s.a === 'idle' ? [0, -1, -1, 0][s.i] : s.a === 'walk' ? [0, -1, 0, -1][s.i] : 0, cx = 11 + (s.a === 'hurt' ? -1 : 0);
    const by = 15 + bob;
    // tail
    p.line(cx - 3, by + 2, cx - 8, by + 1 + (s.i % 2), IC[2]); p.set(cx - 9, by + (s.i % 2), IC[4]); p.set(cx - 8, by - 1 + (s.i % 2), IC[4]);
    // little wings
    const wf = s.i % 2;
    p.poly([[cx - 2, by - 3], [cx - 8, by - 7 + wf], [cx - 6, by - 2]], IC[1]); p.poly([[cx + 2, by - 3], [cx + 7, by - 8 + wf], [cx + 6, by - 2]], IC[1]);
    // legs
    p.rect(cx - 3, by + 3, 2, 3, IC[1]); p.rect(cx + 1, by + 3 - (s.a === 'walk' && s.i % 2 ? 1 : 0), 2, 3, IC[1]);
    // body + head
    p.ball(cx, by, 4.5, 4.5, IC.slice(1, 6), { hi: true });
    // horns
    p.poly([[cx - 3, by - 3], [cx - 5, by - 9], [cx - 1, by - 4]], WHITE); p.poly([[cx + 2, by - 4], [cx + 5, by - 9], [cx + 4, by - 3]], IC[4]);
    // face
    const ey = by - 1;
    if (s.a === 'hurt') { p.set(cx - 1, ey, OUT); p.set(cx + 2, ey, OUT); }
    else { p.rect(cx - 1, ey - 1, 1, 2, isRed(s) ? RED[3] : '#ffe040'); p.rect(cx + 2, ey - 1, 1, 2, isRed(s) ? RED[3] : '#ffe040'); }
    p.line(cx - 1, ey + 2, cx + 3, ey + 2, OUT); p.set(cx, ey + 3, WHITE); p.set(cx + 2, ey + 3, WHITE);
    // claws / ice shard
    const arm = s.a === 'tell' ? -5 : s.a === 'attack' ? [1, 3, 2][s.i] : 0;
    p.rect(cx + 4, by + (arm < 0 ? arm : 0), 2, 2, IC[3]); p.set(cx + 6 + (arm > 0 ? arm : 0), by + (arm < 0 ? arm : 0), WHITE);
    if (s.a === 'tell') p.poly([[cx + 5, by - 7], [cx + 7, by - 12 - s.i % 2], [cx + 9, by - 7]], IC[4]);
  },
};

export const book_mimic = {
  w: 24, h: 22, shadow: 7, puff: [PAPER[2], LEATHER[3], WHITE],
  draw(p, s) {
    const open = s.a === 'tell' ? [3, 5, 6, 6][s.i] : s.a === 'attack' ? [7, 2, 0][s.i] : s.a === 'idle' ? [0, 0, 1, 0][s.i] : s.a === 'walk' ? [1, 0, 1, 0][s.i] : 2;
    const hop = s.a === 'walk' ? [0, -2, -3, -1][s.i] : s.a === 'attack' ? [-1, -2, 0][s.i] : 0;
    const cx = 12 + (s.a === 'attack' ? s.i : 0), base = 20 + hop;
    // bottom cover (closed book lying, spine to the left)
    p.box(cx - 8, base - 5, 16, 5, LEATHER);
    p.rect(cx - 7, base - 5, 14, 1, PAPER[2]); p.rect(cx - 7, base - 4, 14, 1, PAPER[1]);
    for (const x of [cx - 8, cx + 7]) { p.set(x, base - 1, GOLD[3]); p.set(x, base - 5, GOLD[3]); }
    // mouth interior + teeth
    if (open > 0) {
      p.rect(cx - 6, base - 5 - open, 12, open, '#3a0a1a');
      for (let x = cx - 6; x < cx + 6; x += 2) { p.set(x, base - 5 - open, WHITE); p.set(x + 1, base - 6, WHITE); }
      if (open > 3) { p.rect(cx - 2, base - 6, 4, 1, RED[3]); p.set(cx + 2, base - 7, RED[3]); }
    }
    // top cover hinged at the back
    const ty = base - 9 - open;
    p.box(cx - 8, ty, 16, 4, LEATHER);
    p.rect(cx - 7, ty + 3, 14, 1, PAPER[1]);
    p.set(cx - 8, ty, GOLD[3]); p.set(cx + 7, ty, GOLD[3]); p.rect(cx - 2, ty + 1, 4, 2, GOLD[2]); p.set(cx - 1, ty + 1, GOLD[4]);
    // eye in the gold clasp
    p.set(cx, ty + 1, isRed(s) ? RED[3] : '#40e0ff'); p.set(cx, ty + 2, OUT);
    if (s.a === 'hurt') { p.set(cx - 1, ty + 1, OUT); p.set(cx + 1, ty + 2, OUT); }
    // bookmark ribbon
    p.line(cx + 5, base - 4, cx + 6, base + 1, RED[2]);
  },
};

export const ink_blob = {
  w: 22, h: 18, shadow: 7, puff: [INK[3], INK[4], '#a0a0e0'],
  draw(p, s) {
    let rx = 6.5, ry = 5, dx = 0, lift = 0;
    if (s.a === 'idle') { rx += wave(s.t) * 0.5; ry -= wave(s.t) * 0.5; }
    if (s.a === 'walk') [rx, ry, dx] = [[7.5, 4.2, 0], [6, 5.5, 1], [6.5, 5, 1], [7.3, 4.4, 0]][s.i];
    if (s.a === 'tell') { rx = 5.5; ry = 6.5; lift = 1; }
    if (s.a === 'attack') [rx, ry, dx] = [[7.5, 4, 1], [8, 3.6, 2], [7, 4.5, 1]][s.i];
    if (s.a === 'hurt') { rx = 7.5; ry = 4; dx = -1; }
    const cx = 11 + dx, cy = 16.5 - ry - lift;
    p.ball(cx, cy, rx, ry, INK, { hi: false });
    // puddle + drips
    p.ell(cx, 16, rx + 1.5, 1, INK[1]);
    p.set(cx - rx + 1, cy + 2, INK[2]); p.set(cx - rx + 1, cy + 3 + (s.i % 2), INK[2]);
    // sheen
    p.set(cx - rx * 0.5, cy - ry * 0.55, INK[4]); p.set(cx - rx * 0.5 + 1, cy - ry * 0.55, '#a0a0ff'); p.set(cx - rx * 0.5, cy - ry * 0.35, INK[3]);
    const ey = Math.round(cy - 1);
    if (s.a === 'hurt') { p.line(cx, ey + 1, cx + 1, ey + 1, WHITE); p.line(cx + 3, ey + 1, cx + 4, ey + 1, WHITE); }
    else { for (const ex of [cx, cx + 3]) { p.rect(ex, ey, 2, 2, WHITE); p.set(ex + 1, ey + 1, isRed(s) ? RED[3] : INK[0]); } }
    if (s.a === 'attack' && s.i === 1) for (let k = 0; k < 3; k++) p.set(cx + rx + 2 + k * 2, cy - k, INK[2]);
  },
};

export const frost_mage = {
  w: 22, h: 28, shadow: 6, puff: [IC[4], IC[2], WHITE],
  draw(p, s) {
    const bob = s.a === 'idle' ? [0, 0, -1, -1][s.i] : s.a === 'walk' ? [0, -1, 0, -1][s.i] : 0, cx = 10 + (s.a === 'hurt' ? -1 : 0);
    // long robe (floats slightly, no feet)
    p.poly([[cx - 4, 12 + bob], [cx + 4, 12 + bob], [cx + 6, 25], [cx + 3, 24 + (s.i % 2)], [cx, 25], [cx - 3, 24], [cx - 6, 25]], IC[2]);
    p.poly([[cx - 4, 12 + bob], [cx - 1, 12 + bob], [cx - 3, 25], [cx - 6, 25]], IC[3]);
    p.line(cx + 1, 14 + bob, cx + 2, 24, IC[1]);
    for (let x = cx - 6; x <= cx + 6; x++) p.over(x, 24, WHITE);
    // hood + mask
    const hy = 9 + bob;
    p.ball(cx, hy, 5, 5, [IC[0], IC[1], IC[2], IC[3], IC[4]], { hi: false });
    p.poly([[cx - 1, hy - 4], [cx + 2, hy - 9], [cx + 3, hy - 3]], IC[2]);
    p.ball(cx + 1, hy + 1, 3, 3, ['#9aa8c8', '#d8e0f0', '#f4f8ff', WHITE], { hi: false });
    const eg = isRed(s) ? RED[3] : '#40d0ff';
    if (s.a === 'hurt') { p.set(cx, hy + 1, OUT); p.set(cx + 2, hy + 1, OUT); }
    else { p.rect(cx, hy, 1, 2, eg); p.rect(cx + 2, hy, 1, 2, eg); }
    p.set(cx + 1, hy + 3, '#9aa8c8');
    // sleeves + floating orb
    const raise = s.a === 'tell' ? 6 : s.a === 'attack' ? [3, 0, 0][s.i] : 0;
    p.ball(cx + 5, 16 + bob - (raise >> 1), 1.8, 2, IC.slice(1, 5), { hi: false });
    const ox = cx + 8 + (s.a === 'attack' ? s.i * 2 : 0), oy = 13 + bob - raise + Math.round(wave(s.t));
    const big = s.a === 'tell' ? 3.2 : 2.4;
    p.ball(ox, oy, big, big, ['#3a6ad0', '#6ab0f8', '#b0e8ff', WHITE], { hi: true });
  },
  post(p, s) { if (s.a === 'tell') for (let k = 0; k < 4; k++) p.set(17 + [0, 3, 1, -2][k], 2 + [1, 3, -1, 2][k] + s.i % 2, k % 2 ? IC[4] : WHITE); },
};

export const candle_golem = {
  w: 26, h: 32, shadow: 8, puff: [WAX[2], WAX[3], FL[3]],
  draw(p, s) {
    const bob = s.a === 'idle' ? (s.i > 1 ? 1 : 0) : s.a === 'walk' ? [0, 1, 0, 1][s.i] : 0, cx = 13 + (s.a === 'hurt' ? -1 : 0);
    // legs
    const lp = s.a === 'walk' ? [[-1, 0], [0, -1], [1, 0], [0, -1]][s.i] : [0, 0];
    p.rect(cx - 5 + lp[0], 25, 4, 5, WAX[1]); p.rect(cx + 1 - lp[0], 25 + lp[1], 4, 5, WAX[2]);
    // body: big melting wax block
    p.box(cx - 6, 13 + bob, 12, 13, [WAX[0], WAX[1], WAX[2], WAX[3], WAX[4]]);
    for (const [x, l] of [[-5, 3], [-2, 5], [2, 2], [4, 6]]) p.rect(cx + x, 13 + bob, 1, l, WAX[3]);
    p.rect(cx - 6, 13 + bob, 12, 1, WAX[4]);
    // arms
    const slam = s.a === 'tell' ? -6 : s.a === 'attack' ? [-4, 4, 6][s.i] : 0;
    p.box(cx - 10, 15 + bob + Math.min(0, slam), 4, 8, [WAX[0], WAX[1], WAX[2], WAX[3], WAX[4]]);
    p.box(cx + 6, 15 + bob + slam, 4, 8, [WAX[0], WAX[1], WAX[2], WAX[3], WAX[4]]);
    // face carved in wax
    const fy = 17 + bob;
    if (s.a === 'hurt') { p.line(cx - 3, fy, cx - 1, fy, OUT); p.line(cx + 1, fy, cx + 3, fy, OUT); }
    else { p.rect(cx - 3, fy - 1, 2, 2, OUT); p.rect(cx + 1, fy - 1, 2, 2, OUT); p.set(cx - 3, fy - 1, isRed(s) ? FL[3] : '#ffcf4a'); p.set(cx + 1, fy - 1, isRed(s) ? FL[3] : '#ffcf4a'); }
    p.rect(cx - 2, fy + 3, 4, 1, WAX[0]);
    // wick + flame on top
    p.rect(cx, 10 + bob, 1, 3, '#3a2a20');
    const fh = s.a === 'tell' ? 8 + s.i % 2 * 2 : 5 + (s.i % 2);
    for (let y = 0; y < fh; y++) { const w = Math.round(Math.sin((y + 1) / (fh + 1) * Math.PI) * 2); for (let x = -w; x <= w; x++) p.set(cx + x, 10 + bob - fh + y, Math.abs(x) === w ? FL[2] : y > fh * 0.5 ? FL[4] : FL[3]); }
  },
};

export const paper_swarm = {
  w: 30, h: 26, ay: 25, shadow: 8, puff: [PAPER[2], PAPER[1], WHITE],
  draw(p, s) {
    const tight = s.a === 'tell' ? 0.55 : s.a === 'attack' ? 1.45 : 1;
    for (let k = 0; k < 4; k++) {
      const a = s.t * Math.PI * 2 + k * Math.PI / 2, r = (5 + (k % 2) * 3) * tight;
      const x = Math.round(15 + Math.cos(a) * r), y = Math.round(11 + Math.sin(a) * r * 0.55 + (s.a === 'hurt' ? 2 : 0));
      const flap = (s.i + k) % 2;
      // origami crane: body, raised wing, folded wing, neck + head
      p.poly([[x - 4, y], [x, y - 2], [x + 4, y], [x, y + 2]], PAPER[2]);
      p.poly([[x - 2, y - 1], [x - 1, y - 6 + flap * 4], [x + 2, y - 1]], PAPER[3]);
      p.poly([[x, y], [x + 2, y + 3 - flap], [x + 3, y]], PAPER[1]);
      p.line(x + 3, y - 1, x + 5, y - 3, PAPER[2]); p.set(x + 6, y - 3, PAPER[1]);
      p.line(x - 4, y, x - 6, y - 2, PAPER[1]);
      p.set(x + 5, y - 3, isRed(s) ? RED[3] : OUT);
    }
  },
};
void BONE;
