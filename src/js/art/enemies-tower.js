// Floor 3 (star tower) enemies and summons: star eye, storm knight, void walker, crystal sentinel,
// comet bomber, seraph lantern, spiderling, ink droplet, star shard.
import { OUT, GOLD, METAL, RAMPS, RED, WHITE, MOSS } from './palette.js';
import { wave } from './enemy-kit.js';

const AR = RAMPS.arcane.r, LT = RAMPS.lightning.r, SH = RAMPS.shadow.r, FI = RAMPS.fire.r, LI = RAMPS.light.r;
const NAVY = ['#0c0e2a', '#1a2050', '#2a3478', '#3e50a8', '#6a84d8'];
const CRY = ['#1a2a6a', '#3a5ad0', '#6aa0f8', '#b0e0ff', '#ffffff'];
const isRed = (s) => s.a === 'tell' || s.a === 'attack';

export const star_eye = {
  w: 24, h: 28, ay: 27, shadow: 5, puff: [GOLD[3], AR[4], WHITE],
  draw(p, s) {
    const lift = 9 + [0, -1, -2, -1][s.i % 4] + (s.a === 'hurt' ? 2 : 0), cx = 12, cy = 26 - lift - 6;
    const spin = s.i * 0.3 + (s.a === 'tell' ? s.i * 0.4 : 0);
    for (let k = 0; k < 5; k++) {
      const a = -Math.PI / 2 + k * Math.PI * 2 / 5 + spin, l = s.a === 'tell' ? 10 : 8;
      p.poly([[cx + Math.cos(a - 0.35) * 5, cy + Math.sin(a - 0.35) * 5], [cx + Math.cos(a) * l, cy + Math.sin(a) * l], [cx + Math.cos(a + 0.35) * 5, cy + Math.sin(a + 0.35) * 5]], k % 2 ? GOLD[2] : GOLD[3]);
    }
    p.ball(cx, cy, 5.5, 5.5, ['#9a9ab8', '#d0d0e8', '#f4f4ff', '#ffffff', '#ffffff'], { hi: false });
    const open = s.a === 'hurt' ? 0 : 1;
    if (open) { p.ball(cx + 1, cy, 3, 3, [AR[1], AR[2], AR[3], AR[4]], { hi: false }); p.rect(cx, cy - 1, 2, 2, isRed(s) ? RED[3] : OUT); p.set(cx - 1, cy - 2, WHITE); }
    else { p.line(cx - 4, cy, cx + 4, cy, OUT); }
    if (s.a === 'attack' && s.i < 2) for (let x = cx + 6; x < 24; x++) p.set(x, cy, s.i ? AR[4] : WHITE);
  },
};

export const storm_knight = {
  w: 28, h: 32, shadow: 8, puff: [LT[4], NAVY[4], WHITE],
  draw(p, s) {
    const bob = s.a === 'idle' ? (s.i > 1 ? 1 : 0) : s.a === 'walk' ? [0, 1, 0, 1][s.i] : 0, cx = 12 + (s.a === 'hurt' ? -1 : 0) + (s.a === 'attack' ? s.i : 0);
    const lp = s.a === 'walk' ? [[-1, 0], [0, -1], [1, 0], [0, -1]][s.i] : [0, 0];
    p.rect(cx - 4 + lp[0], 25, 3, 5, NAVY[1]); p.rect(cx + 1 - lp[0], 25 + lp[1], 3, 5, NAVY[2]);
    // cape
    p.poly([[cx - 4, 14 + bob], [cx + 2, 14 + bob], [cx - 1, 27], [cx - 8, 27 + (s.i % 2)]], '#6a1a3a');
    p.ball(cx, 20 + bob, 5.5, 5.5, NAVY, { hi: true });
    p.rect(cx - 4, 22 + bob, 9, 1, GOLD[2]);
    p.poly([[cx, 17 + bob], [cx + 2, 19 + bob], [cx, 19 + bob], [cx + 1, 22 + bob]], LT[4]);
    // helmet with bolt crest
    const hy = 11 + bob;
    p.ball(cx, hy, 4.5, 4.5, NAVY, { hi: true });
    p.rect(cx, hy, 5, 2, OUT); const eg = isRed(s) ? RED[3] : LT[4];
    if (s.a !== 'hurt') { p.set(cx + 1, hy, eg); p.set(cx + 3, hy, eg); }
    p.poly([[cx - 1, hy - 4], [cx + 2, hy - 10], [cx + 1, hy - 6], [cx + 4, hy - 7], [cx + 1, hy - 3]], LT[3]);
    // spear
    const pose = s.a === 'tell' ? 'up' : s.a === 'attack' ? ['back', 'thrust', 'thrust'][s.i] : 'rest';
    const [hx, hy2, tx, ty] = { rest: [cx + 6, 21, cx + 8, 3], up: [cx + 5, 14, cx + 3, -2], back: [cx + 3, 19, cx + 15, 13], thrust: [cx + 7, 19, cx + 24, 17] }[pose];
    p.line(hx - (tx - hx) * 0.3, hy2 - (ty - hy2) * 0.3 + bob, tx, ty + bob, '#8a6a4a');
    p.thick(tx, ty + bob, tx + (tx - hx) * 0.12, ty + bob + (ty - hy2) * 0.12, 0.6, METAL[4]);
    p.rect(hx - 1, hy2 - 1 + bob, 3, 3, NAVY[3]);
  },
  post(p, s) { if (s.a === 'tell') for (let k = 0; k < 3; k++) p.set(13 + k * 3 - (s.i % 2), 1 + (k % 2) * 2, k % 2 ? LT[4] : WHITE); },
};

export const void_walker = {
  w: 26, h: 32, shadow: 7, puff: [SH[3], SH[4], '#1a0a2a'],
  draw(p, s) {
    const sway = s.a === 'idle' ? [0, 1, 0, -1][s.i] : s.a === 'walk' ? [0, 1, 0, -1][s.i] : 0, cx = 12 + (s.a === 'hurt' ? -1 : 0);
    // legs (thin, long)
    p.line(cx - 2, 20, cx - 3 + sway, 30, SH[2]); p.line(cx + 2, 20, cx + 3 - sway, 30, SH[3]);
    // body: tall slender wisp
    p.poly([[cx - 4, 21], [cx - 3, 9], [cx, 5], [cx + 3, 9], [cx + 4, 21], [cx + 2, 23], [cx, 21], [cx - 2, 23]], SH[3]);
    p.poly([[cx - 3, 20], [cx - 2, 10], [cx, 6], [cx - 1, 20]], SH[4]);
    p.line(cx + 3, 10, cx + 3, 20, SH[2]);
    // void hole with stars
    p.ell(cx, 15, 2.2, 3, '#05020a'); p.set(cx - 1, 14, WHITE); p.set(cx + 1, 16, '#a8c0ff'); p.set(cx, 13 + (s.i % 2) * 3, '#ffe0ff');
    // arms
    const spread = s.a === 'tell' ? 6 : s.a === 'attack' ? [4, 8, 9][s.i] : 2;
    p.line(cx - 3, 11, cx - 5 - spread * 0.5, 19 - spread * 0.6, SH[3]); p.line(cx + 3, 11, cx + 5 + spread, 19 - spread * 0.5, SH[3]);
    const clawX = cx + 5 + spread, clawY = 19 - spread * 0.5;
    p.line(clawX, clawY, clawX + 2, clawY + 2, SH[4]); p.line(clawX, clawY, clawX + 3, clawY, SH[4]);
    // head + eyes
    p.ball(cx, 5, 3.5, 3.5, [SH[0], SH[1], SH[2], SH[3]], { hi: false });
    p.poly([[cx - 3, 4], [cx - 5, -1 + 0 * sway], [cx - 1, 2]], SH[2]); p.poly([[cx + 1, 2], [cx + 5, -1], [cx + 3, 4]], SH[1]);
    const eg = isRed(s) ? RED[3] : WHITE;
    if (s.a === 'hurt') { p.set(cx - 1, 5, SH[4]); p.set(cx + 2, 5, SH[4]); } else { p.set(cx - 1, 5, eg); p.set(cx + 2, 5, eg); p.set(cx - 1, 6, SH[4]); p.set(cx + 2, 6, SH[4]); }
  },
};

export const crystal_sentinel = {
  w: 26, h: 28, shadow: 9, puff: [CRY[3], CRY[2], WHITE],
  draw(p, s) {
    const glow = s.a === 'tell' ? 1 + s.i % 2 : s.a === 'attack' ? 2 : 0, cx = 13 + (s.a === 'hurt' ? -1 : 0), bob = s.a === 'idle' ? [0, 0, 1, 1][s.i] : 0;
    // stone base with brass rim
    p.box(cx - 8, 19, 16, 7, ['#1e1a2c', '#35304a', '#504a68', '#716a8a', '#9a94b0']);
    p.rect(cx - 8, 19, 16, 1, GOLD[3]); p.rect(cx - 8, 25, 16, 1, GOLD[1]);
    if (s.a === 'walk') p.rect(cx - 6 + s.i, 26, 3, 1, '#35304a');
    // floating shards
    for (const d of [-1, 1]) { const x = cx + d * 8, y = 12 + bob + (d > 0 ? 1 : 0) - (glow ? 1 : 0); p.poly([[x - 2, y + 3], [x, y - 4], [x + 2, y + 3]], d > 0 ? CRY[1] : CRY[2]); }
    // big crystal core
    p.poly([[cx - 5, 19], [cx - 4, 9 + bob], [cx, 2 + bob], [cx + 4, 9 + bob], [cx + 5, 19]], CRY[2]);
    p.poly([[cx - 4, 19], [cx - 3, 9 + bob], [cx, 3 + bob], [cx, 19]], CRY[3]);
    p.poly([[cx + 2, 19], [cx + 3, 10 + bob], [cx + 5, 19]], CRY[1]);
    p.line(cx - 1, 5 + bob, cx - 1, 17, WHITE);
    // eye
    const ey = 12 + bob;
    p.rect(cx - 1, ey, 3, 2, OUT); p.set(cx, ey, s.a === 'hurt' ? OUT : glow ? RED[3] : '#40ffe0');
  },
  post(p, s) { if (s.a === 'tell' || s.a === 'attack') for (let k = 0; k < 6; k++) { const a = k * 1.05 + s.i; p.set(13 + Math.round(Math.cos(a) * 9), 10 + Math.round(Math.sin(a) * 7), k % 2 ? WHITE : CRY[3]); } },
};

export const comet_bomber = {
  w: 26, h: 28, ay: 27, shadow: 5, puff: [FI[4], FI[3], '#605070'],
  draw(p, s) {
    const lift = 10 + [0, -1, -2, -1][s.i % 4], cx = 13, cy = 26 - lift - 5;
    // flame tail (trails behind = left/up)
    for (let k = 6; k >= 1; k--) p.ell(cx - 3 - k * 1.5, cy - k + (k % 2 ? 0 : 1) * (s.i % 2), Math.max(0.6, 3.2 - k * 0.45), Math.max(0.6, 3 - k * 0.4), k > 4 ? FI[2] : k > 2 ? FI[3] : FI[4]);
    // rocky body
    p.ball(cx, cy, 5, 4.5, ['#2a1a30', '#4a3050', '#6a4a70', '#8a6a90', '#b090b8'], { hi: true });
    p.set(cx - 2, cy + 2, '#2a1a30'); p.set(cx + 2, cy - 2, '#2a1a30');
    // face
    if (s.a === 'hurt') { p.line(cx, cy, cx + 1, cy, OUT); p.line(cx + 3, cy, cx + 4, cy, OUT); }
    else { p.rect(cx, cy - 1, 2, 2, WHITE); p.rect(cx + 3, cy - 1, 2, 2, WHITE); p.set(cx + 1, cy, isRed(s) ? RED[3] : OUT); p.set(cx + 4, cy, isRed(s) ? RED[3] : OUT); }
    p.line(cx + 1, cy + 2, cx + 3, cy + 2, OUT);
    // bomb held below / raised
    const by = s.a === 'tell' ? cy - 9 : s.a === 'attack' ? [cy - 6, cy + 2, cy + 8][s.i] : cy + 7, bx = cx + (s.a === 'attack' ? 2 + s.i * 3 : 1);
    if (!(s.a === 'attack' && s.i === 2)) {
      p.ball(bx, by, 2.6, 2.6, ['#0a0a14', '#22222e', '#3a3a4a', '#6a6a80'], { hi: true });
      p.set(bx + 1, by - 3, '#8a6a4a'); p.set(bx + 2, by - 4, s.i % 2 ? FI[4] : WHITE);
    }
  },
};

export const seraph_lantern = {
  w: 26, h: 30, ay: 29, shadow: 5, puff: [LI[4], GOLD[3], WHITE],
  draw(p, s) {
    const lift = 9 + [0, -1, -2, -1][s.i % 4] + (s.a === 'hurt' ? 2 : 0), cx = 13, by = 28 - lift;
    const flap = s.i % 2, bright = s.a === 'tell' || s.a === 'attack';
    // wings
    for (const d of [-1, 1]) {
      p.poly([[cx + d * 3, by - 9], [cx + d * 11, by - 14 + flap * 3], [cx + d * 10, by - 8 + flap], [cx + d * 8, by - 5], [cx + d * 3, by - 5]], WHITE);
      p.line(cx + d * 4, by - 7, cx + d * 9, by - 11 + flap * 2, '#d8d0e8');
    }
    // lantern frame
    p.rect(cx - 2, by - 17, 5, 2, GOLD[2]); p.set(cx, by - 19, GOLD[3]); p.set(cx, by - 18, GOLD[2]);
    p.box(cx - 4, by - 15, 9, 11, [GOLD[0], GOLD[1], GOLD[2], GOLD[3], GOLD[4]]);
    p.rect(cx - 3, by - 14, 7, 9, bright ? WHITE : LI[3]);
    p.rect(cx - 2, by - 13, 5, 7, bright ? LI[4] : '#ffd84a');
    p.ball(cx, by - 10, 1.6, 2, bright ? [WHITE, WHITE, WHITE] : [FI[3], FI[4], FI[5]], { hi: false });
    p.rect(cx - 4, by - 4, 9, 2, GOLD[2]);
    p.rect(cx, by - 14, 1, 9, GOLD[1]);
    // face on the glass
    if (s.a === 'hurt') { p.set(cx - 2, by - 11, OUT); p.set(cx + 2, by - 11, OUT); }
    else { p.set(cx - 2, by - 12, isRed(s) ? RED[3] : OUT); p.set(cx + 2, by - 12, isRed(s) ? RED[3] : OUT); }
  },
  post(p, s) {
    const lift = 9 + [0, -1, -2, -1][s.i % 4], by = 28 - lift;
    for (let x = 9; x <= 17; x++) p.set(x, by - 22, x < 13 ? '#fff6b0' : GOLD[3]);
    if (s.a === 'tell') for (let k = 0; k < 4; k++) p.set(13 + [-8, 8, -6, 6][k], by - 10 + [-3, -2, 4, 3][k], WHITE);
  },
};

export const spiderling = {
  w: 18, h: 14, shadow: 4, puff: [MOSS[3], '#2a2a3a', WHITE],
  draw(p, s) {
    const cx = 9 + (s.a === 'attack' ? s.i : 0) + (s.a === 'hurt' ? -1 : 0), cy = 9 - (s.a === 'tell' ? 1 : 0);
    for (let k = 0; k < 4; k++) {
      const ph = (s.i + k) % 2, dy = s.a === 'walk' ? ph : 0, spread = 2 + k * 1.3;
      p.line(cx - 1, cy, cx - spread - 2, cy - 2 + k + dy, '#1a1a24'); p.line(cx - spread - 2, cy - 2 + k + dy, cx - spread - 3, cy + 2 + k * 0.5, '#1a1a24');
      p.line(cx + 1, cy, cx + spread + 2, cy - 2 + k + (1 - dy), '#1a1a24'); p.line(cx + spread + 2, cy - 2 + k + (1 - dy), cx + spread + 3, cy + 2 + k * 0.5, '#1a1a24');
    }
    p.ball(cx - 2, cy, 3, 2.6, ['#1a2a1a', '#2e4a24', '#4c7a2c', '#78a83a'], { hi: false });
    p.set(cx - 3, cy - 1, '#a0ff60'); p.set(cx - 2, cy, '#c8ff90');
    p.ball(cx + 2, cy, 2, 2, ['#1a1a24', '#2a2a3a', '#3a3a50', '#5a5a78'], { hi: false });
    p.set(cx + 2, cy - 1, isRed(s) ? RED[3] : '#ffe060'); p.set(cx + 3, cy - 1, isRed(s) ? RED[3] : '#ffe060');
  },
};

export const ink_droplet = {
  w: 14, h: 14, shadow: 3, puff: ['#3a3a7a', '#6a6ad0', '#a0a0e0'],
  draw(p, s) {
    const sq = s.a === 'walk' ? [0, 1, 0, 1][s.i] : s.a === 'idle' ? (s.i > 1 ? 1 : 0) : s.a === 'tell' ? 1 : 0;
    const cx = 7 + (s.a === 'attack' ? s.i : 0), base = 12;
    p.poly([[cx, base - 9 + sq], [cx + 4, base - 3], [cx, base], [cx - 4, base - 3]], '#22224a');
    p.ball(cx, base - 3, 3.6 + sq * 0.4, 3 - sq * 0.3, ['#06060f', '#14142a', '#22224a', '#3a3a7a', '#6a6ad0'], { hi: false });
    p.set(cx - 2, base - 5, '#a0a0ff');
    if (s.a === 'hurt') { p.set(cx - 1, base - 3, WHITE); p.set(cx + 1, base - 3, WHITE); }
    else { p.set(cx - 1, base - 4, WHITE); p.set(cx + 1, base - 4, WHITE); p.set(cx - 1, base - 3, isRed(s) ? RED[3] : OUT); p.set(cx + 1, base - 3, isRed(s) ? RED[3] : OUT); }
  },
};

export const star_shard = {
  w: 16, h: 18, ay: 17, shadow: 3, puff: [GOLD[4], '#a8c0ff', WHITE],
  draw(p, s) {
    const cx = 8, cy = 8 + [0, -1, -1, 0][s.i % 4] - (s.a === 'attack' ? s.i : 0), rot = s.i * 0.32 + (s.a === 'tell' ? s.i * 0.6 : 0);
    const pts = [];
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5 + rot, r = k % 2 ? 2.4 : 5.4; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    p.poly(pts, GOLD[3]);
    p.ball(cx, cy, 2.2, 2.2, [GOLD[2], GOLD[3], GOLD[4], WHITE], { hi: false });
    if (s.a === 'hurt') p.set(cx, cy, OUT);
    else { p.set(cx - 1, cy, isRed(s) ? RED[3] : OUT); p.set(cx + 1, cy, isRed(s) ? RED[3] : OUT); }
  },
  post(p, s) { if (s.i % 2) { p.set(2, 3, WHITE); p.set(13, 12, '#a8c0ff'); } },
};
void wave;
