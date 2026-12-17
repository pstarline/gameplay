// Props: chest, dummy, rock, earth wall, crystal, plant growth, shadow decoy, door, torch, candles.
import { Pix, C } from './pix.js';
import { OUT, WOOD, GOLD, METAL, STONE, MOSS, RAMPS, WHITE } from './palette.js';
import { buildWizard } from './wizard.js';

const ER = RAMPS.earth.r, NR = RAMPS.nature.r, IR = RAMPS.ice.r, LR = RAMPS.light.r;

function chest(open, k) {
  const p = new Pix(24, 22);
  const x0 = 3, y0 = 9; // body 18×10
  p.box(x0, y0, 18, 10, [WOOD[0], WOOD[1], WOOD[2], WOOD[3], WOOD[4]]);
  for (let x = x0 + 1; x < x0 + 17; x += 4) p.rect(x, y0 + 1, 1, 8, WOOD[1]);
  p.rect(x0, y0, 2, 10, GOLD[2]); p.rect(x0 + 16, y0, 2, 10, GOLD[1]); p.rect(x0, y0, 1, 10, GOLD[3]);
  p.rect(x0, y0 + 9, 18, 1, GOLD[1]);
  if (!open) {
    // lid: rounded top
    for (let y = 2; y < 9; y++) for (let x = x0; x < x0 + 18; x++) {
      const dy = 9 - y, dx = x - (x0 + 8.5);
      if (y < 5 && (dx * dx) / 81 + ((5 - y) * (5 - y)) / 9 > 1) continue;
      p.set(x, y, y === 8 ? WOOD[1] : y < 4 ? WOOD[4] : x < x0 + 3 ? WOOD[4] : WOOD[3]);
      void dy;
    }
    p.rect(x0, 7, 18, 2, GOLD[2]); p.rect(x0, 7, 18, 1, GOLD[3]);
    for (let y = 2; y < 9; y++) { p.over(x0 + 1, y, GOLD[3]); p.over(x0 + 16, y, GOLD[1]); }
    // lock
    p.rect(x0 + 7, 7, 4, 5, GOLD[3]); p.rect(x0 + 8, 8, 2, 2, GOLD[1]); p.set(x0 + 8, 10, OUT); p.set(x0 + 7, 7, GOLD[4]);
  } else {
    p.rect(x0 + 1, y0, 16, 3, '#2a1018');
    p.rect(x0, 1, 18, 7, WOOD[1]); p.rect(x0 + 1, 2, 16, 5, WOOD[0]); p.rect(x0, 1, 18, 1, GOLD[2]); p.rect(x0, 7, 18, 1, GOLD[3]);
    p.rect(x0 + 2, y0, 14, 2, GOLD[3]); p.set(x0 + 5, y0, GOLD[4]); p.set(x0 + 10, y0 - 1, '#8affd8'); p.set(x0 + 12, y0, '#ff6ad0');
  }
  p.outline(OUT);
  // glints (no outline)
  if (!open) { const gx = [5, 12, 19, 8][k], gy = [6, 4, 10, 12][k]; if (k < 3) { p.set(gx, gy, WHITE); p.set(gx - 1, gy, GOLD[4]); p.set(gx + 1, gy, GOLD[4]); p.set(gx, gy - 1, GOLD[4]); p.set(gx, gy + 1, GOLD[4]); } }
  else for (let i = 0; i < 5; i++) { const x = 6 + i * 3, y = 7 - ((k * 3 + i * 5) % 8); p.set(x, y, i % 2 ? GOLD[4] : WHITE); }
  return p;
}

function dummy(tilt, hit) {
  const p = new Pix(22, 30);
  const cx = 11 + tilt;
  p.rect(10, 17, 2, 11, WOOD[2]); p.rect(10, 17, 1, 11, WOOD[3]);
  p.rect(6, 27, 10, 2, WOOD[1]); p.rect(6, 27, 10, 1, WOOD[3]);
  // straw body
  p.ball(cx, 15, 5.5, 6, ['#6a4a1a', '#a07a2a', '#d0aa48', '#f0d070', '#fff0a8'], { hi: false });
  for (let y = 10; y < 21; y += 2) p.set(cx - 3 + (y % 4 ? 1 : 0), y, '#a07a2a');
  // arms (crossbar)
  p.rect(cx - 9, 12, 18, 2, WOOD[3]); p.rect(cx - 9, 13, 18, 1, WOOD[1]);
  p.ball(cx - 9, 12.5, 1.5, 1.5, ['#a07a2a', '#d0aa48', '#f0d070']); p.ball(cx + 9, 12.5, 1.5, 1.5, ['#a07a2a', '#d0aa48', '#f0d070']);
  // target on chest
  p.ell(cx, 15.5, 3, 3, '#e8e0d0'); p.ell(cx, 15.5, 2, 2, '#d83a3a'); p.set(cx, 15, '#e8e0d0'); p.set(cx, 16, '#e8e0d0');
  // sack head
  p.ball(cx, 5.5, 4, 4, ['#6a5030', '#a08050', '#c8a878', '#e8d0a0'], { hi: false });
  p.rect(cx - 4, 8, 9, 1, '#8a3a2a');
  if (hit) { p.set(cx - 2, 5, OUT); p.set(cx - 1, 6, OUT); p.set(cx - 1, 4, OUT); p.set(cx + 2, 4, OUT); p.set(cx + 1, 5, OUT); p.set(cx + 2, 6, OUT); }
  else { p.set(cx - 1, 5, OUT); p.set(cx + 2, 5, OUT); p.set(cx, 7, '#6a3a2a'); p.set(cx + 1, 7, '#6a3a2a'); }
  p.set(cx + 3, 1, '#d0aa48'); p.set(cx + 4, 0, '#f0d070'); p.set(cx - 2, 1, '#f0d070');
  return p.outline(OUT);
}

function rock(seed) {
  const p = new Pix(18, 16);
  p.ball(9, 9, 7, 5.5, [STONE[1], STONE[2], STONE[3], STONE[4], STONE[5]], { hi: true });
  p.ball(5, 10, 3.5, 3, [STONE[1], STONE[2], STONE[3], STONE[4]], { hi: false });
  p.line(9, 6, 11, 10, STONE[1]); p.set(12, 11, STONE[1]);
  for (let x = 3; x < 15; x++) if ((x + seed) % 3) p.set(x, 14, MOSS[2 + (x % 2)]);
  return p.outline(OUT);
}

function earthWall(f) {
  const p = new Pix(18, 24), rise = [10, 4, 0, 0][f] ?? 0;
  const R = [ER[0], ER[1], ER[2], ER[3], ER[4], ER[5]];
  const poly = (pts, c) => p.poly(pts.map(([x, y]) => [x, Math.min(22, y + rise)]), c);
  poly([[2, 22], [3, 8], [6, 3], [9, 6], [12, 2], [15, 7], [16, 22]], R[2]);
  poly([[3, 22], [4, 9], [6, 4], [8, 8], [8, 22]], R[3]);
  poly([[5, 12], [6, 5], [7, 9]], R[4]);
  poly([[12, 22], [12, 5], [15, 8], [16, 22]], R[1]);
  for (let y = 10; y < 22; y += 4) p.line(4, Math.min(22, y + rise), 14, Math.min(22, y + 1 + rise), R[1]);
  p.rect(1, 21, 16, 2, R[1]);
  if (f === 0) for (let i = 0; i < 6; i++) p.set(2 + i * 3, 19 - (i % 2), R[3]);
  return p.outline(OUT);
}

function crystal(k) {
  const p = new Pix(14, 22);
  const R = ['#1a2a6a', '#3a6ad0', '#6ab0f8', '#b0e8ff', '#ffffff'];
  p.poly([[3, 20], [4, 8], [7, 2], [10, 8], [11, 20]], R[2]);
  p.poly([[4, 20], [5, 9], [7, 3], [7, 20]], R[3]);
  p.poly([[9, 20], [9, 9], [10, 10], [11, 20]], R[1]);
  p.poly([[1, 20], [1, 14], [3, 11], [4, 20]], R[2]); p.poly([[11, 20], [12, 13], [13, 20]], R[1]);
  p.line(7, 4, 7, 18, R[4]);
  p.outline(OUT);
  const sx = [6, 9, 5, 8][k], sy = [5, 9, 13, 7][k];
  p.set(sx, sy, WHITE); p.set(sx - 1, sy, R[3]); p.set(sx + 1, sy, R[3]);
  return p;
}

function plant(stage, k) {
  const p = new Pix(20, 22), G = [NR[1], NR[2], NR[3], NR[4]];
  p.ell(10, 20, 5, 1.5, '#4a3020'); p.ell(10, 19.5, 3, 1, '#6a4a30');
  if (stage === 0) { p.line(10, 19, 10, 16, G[1]); p.ell(8.5, 15.5, 1.5, 1, G[2]); p.ell(11.5, 15, 1.5, 1, G[3]); }
  else if (stage === 1) { p.line(10, 19, 10, 12, G[1]); p.ball(7, 15, 2.5, 1.5, G); p.ball(13, 14, 2.5, 1.5, G); p.ball(10, 10, 2, 2.5, ['#6a1a3a', '#b03a6a', '#f070a8', '#ffc0dc']); }
  else if (stage === 2) {
    p.thick(10, 19, 10 + (k % 2), 10, 0.6, G[1]); p.ball(6, 15, 3.5, 2, G); p.ball(14, 13, 3.5, 2, G);
    p.ball(10.5, 8, 4, 3.5, ['#6a1a3a', '#b03a6a', '#f070a8', '#ffc0dc']); p.rect(8, 8, 5, 1, '#4a0a1a'); p.set(9, 9, WHITE); p.set(11, 9, WHITE);
  } else {
    const o = k % 2;
    p.thick(10, 19, 11 + o, 10, 0.8, G[1]); p.ball(5, 15, 4, 2, G); p.ball(15, 14, 4, 2, G); p.ball(4, 12, 2.5, 1.5, G);
    p.ball(11 + o, 7, 6, 5, ['#6a1a3a', '#b03a6a', '#f070a8', '#ffc0dc']);
    p.rect(7 + o, 7, 9, 2, '#3a0a1a'); for (let x = 7 + o; x < 16 + o; x += 2) { p.set(x, 6, WHITE); p.set(x + 1, 9, WHITE); }
    for (let i = 0; i < 4; i++) p.set(6 + o + i * 3, 2 + (i % 2), '#fff090');
  }
  return p.outline(OUT);
}

function decoyFrames(dw, anim) {
  const w = dw.anims[anim];
  return w.frames.map((f, i) => {
    const p = f.copy();
    const dark = [C('#120a24'), C('#24143e'), C('#3a2264'), C('#5a3a90')];
    p.each((c) => {
      const r = c & 255, g = (c >> 8) & 255, b = (c >> 16) & 255, l = (r * 3 + g * 6 + b) / 10;
      if (r > 200 && g < 140) return C('#ff5aff');
      return dark[Math.min(3, Math.floor(l / 48))];
    });
    for (let x = 4; x < 24; x += 3) p.set(x, 29 - ((x + i) % 3), '#7a4ac0');
    return p;
  });
}

function door(open) {
  const p = new Pix(32, 34);
  p.poly([[1, 33], [1, 10], [6, 3], [16, 0], [26, 3], [31, 10], [31, 33]], STONE[3]);
  p.poly([[4, 33], [4, 11], [8, 6], [16, 3], [24, 6], [28, 11], [28, 33]], STONE[1]);
  if (!open) {
    p.poly([[5, 33], [5, 12], [9, 7], [16, 4], [23, 7], [27, 12], [27, 33]], WOOD[2]);
    for (let x = 7; x < 27; x += 3) p.rect(x, 8, 1, 25, WOOD[1]);
    p.rect(16, 4, 1, 30, OUT);
    p.rect(5, 14, 22, 2, METAL[2]); p.rect(5, 26, 22, 2, METAL[2]); p.rect(5, 14, 22, 1, METAL[3]); p.rect(5, 26, 22, 1, METAL[3]);
    p.ell(16, 20, 4, 4, '#2a1a4a'); p.ell(16, 20, 3, 3, '#8a4ae0'); p.ell(16, 20, 1.5, 1.5, '#ff9af0');
  } else {
    p.poly([[5, 33], [5, 12], [9, 7], [16, 4], [23, 7], [27, 12], [27, 33]], '#0a0612');
    p.rect(8, 28, 16, 5, '#1e1236'); p.rect(11, 31, 10, 2, '#3a2a5a');
  }
  for (let x = 2; x < 31; x += 3) p.set(x, 9 + (x % 2), MOSS[2]);
  return p.outline(OUT);
}

function torch(k) {
  const p = new Pix(10, 20);
  p.rect(3, 10, 4, 2, METAL[2]); p.rect(4, 12, 2, 6, WOOD[2]); p.rect(4, 12, 1, 6, WOOD[3]); p.rect(2, 9, 6, 2, METAL[3]);
  p.outline(OUT);
  const F = ['#c4301e', '#f7782a', '#ffbd45', '#fff3a6'];
  const h = [6, 7, 5, 7][k], sw = [0, 1, 0, -1][k];
  for (let y = 0; y < h; y++) {
    const w = Math.max(0, Math.round((y + 1) * 3 / h));
    for (let x = -w; x <= w; x++) p.set(5 + x + (y < 2 ? sw : 0), 9 - h + y, Math.abs(x) === w ? F[0] : Math.abs(x) === w - 1 ? F[1] : y > h - 3 ? F[2] : F[3]);
  }
  p.set(5 + sw * 2, 9 - h - 2, F[2]);
  return p;
}

export function buildProps(bank, shadowWizard) {
  const four = (fn) => [0, 1, 2, 3].map(fn);
  bank.add('chest', { ax: 12, ay: 21, shadow: 9, w: 18, h: 18, anims: { idle: { frames: four((k) => chest(false, k)), fps: 4 }, hurt: { frames: [chest(false, 3)], fps: 4 } } });
  bank.add('chest.open', { ax: 12, ay: 21, shadow: 9, w: 18, h: 18, anims: { idle: { frames: four((k) => chest(true, k)), fps: 6 } } });
  bank.add('dummy', { ax: 11, ay: 30, shadow: 6, w: 18, h: 28, anims: {
    idle: { frames: [dummy(0, false), dummy(0, false), dummy(1, false), dummy(0, false)], fps: 2 },
    hurt: { frames: [dummy(2, true), dummy(-1, true), dummy(1, false)], fps: 12, loop: false },
    die: { frames: [dummy(3, true), dummy(4, true)], fps: 6, loop: false },
  } });
  bank.add('rock', { ax: 9, ay: 16, shadow: 7, w: 14, h: 12, anims: { idle: { frames: [rock(1)] }, hurt: { frames: [rock(2)] } } });
  bank.add('wall.earth', { ax: 9, ay: 24, shadow: 8, w: 16, h: 20, anims: {
    idle: { frames: [earthWall(2)] }, tell: { frames: [earthWall(0), earthWall(1), earthWall(2)], fps: 14, loop: false },
    die: { frames: [earthWall(1), earthWall(0)], fps: 8, loop: false },
  } });
  bank.add('crystal', { ax: 7, ay: 22, shadow: 5, w: 12, h: 20, anims: { idle: { frames: four(crystal), fps: 5 } } });
  bank.add('plant', { ax: 10, ay: 22, shadow: 5, w: 16, h: 18, anims: {
    idle: { frames: [plant(0, 0), plant(1, 0), plant(2, 0), plant(3, 0)], fps: 0.8, loop: false },
    attack: { frames: [plant(3, 0), plant(3, 1)], fps: 8 },
  } });
  bank.addLazy('decoy', () => { const dw = shadowWizard || buildWizard('shadow'); return { ax: dw.ax, ay: dw.ay, shadow: 6, w: 16, h: 22, anims: { idle: { frames: decoyFrames(dw, 'idle'), fps: 4 }, walk: { frames: decoyFrames(dw, 'walk'), fps: 12 }, die: { frames: decoyFrames(dw, 'hurt'), fps: 6, loop: false } } }; });
  bank.add('door', { ax: 16, ay: 34, shadow: 0, w: 32, h: 34, anims: { idle: { frames: [door(false)] }, die: { frames: [door(true)] } } });
  bank.add('door.open', { ax: 16, ay: 34, shadow: 0, w: 32, h: 34, anims: { idle: { frames: [door(true)] } } });
  bank.add('torch', { ax: 5, ay: 20, shadow: 0, w: 10, h: 20, anims: { idle: { frames: four(torch), fps: 8 } } });
  void IR; void LR;
}
