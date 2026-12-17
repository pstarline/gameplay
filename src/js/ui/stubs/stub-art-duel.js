// STUB art for the first-person duel: arena backdrop, a front-facing foe with a distinct tell pose per
// move kind, the player's hands + staff, and the parchment 주문서. Used when the art module lacks a
// function (feature-detected in ui/modules.js) or under ?stub=art. Plain pixel rects, no assets.
import { ARENA } from '../../contract.js';

const R = (ctx, x, y, w, h, c) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
const THEMES = {
  crypt: { sky: ['#120c1c', '#1d1530', '#2a2040'], wall: '#2b2638', brick: '#211c2c', floor: ['#1a1624', '#241e32'], torch: '#ff9a3a' },
  library: { sky: ['#0e1424', '#16203a', '#22304e'], wall: '#2a3048', brick: '#1e2438', floor: ['#1a1e2c', '#23293c'], torch: '#9fd8ff' },
  tower: { sky: ['#0c0a1e', '#1a1440', '#2c2260'], wall: '#2c2650', brick: '#201c3c', floor: ['#18142c', '#221c3e'], torch: '#d0a0ff' },
};

export function drawArena(ctx, theme, t = 0, rect = ARENA) {
  const T = THEMES[theme] || THEMES.crypt;
  const { x, y, w, h } = rect;
  const horizon = y + Math.round(h * 0.62);
  // back wall bands
  const band = Math.ceil((horizon - y) / 3);
  T.sky.forEach((c, i) => R(ctx, x, y + i * band, w, band, c));
  // bricks
  for (let row = 0; row * 8 < horizon - y; row++) {
    const yy = y + row * 8, off = row % 2 ? 6 : 0;
    for (let col = -1; col * 12 < w; col++) R(ctx, x + col * 12 + off, yy, 1, 7, T.brick);
    R(ctx, x, yy + 7, w, 1, T.brick);
  }
  // arch behind the foe
  const ax = x + w / 2;
  for (let i = 0; i < 40; i++) {
    const a = Math.PI * i / 39, rx = 46, ry = 70;
    R(ctx, ax - Math.cos(a) * rx - 2, horizon - 60 - Math.sin(a) * ry * 0.6, 4, 3, T.wall);
  }
  R(ctx, ax - 44, horizon - 62, 88, 62, '#0b0812');
  // floor with perspective lines
  R(ctx, x, horizon, w, y + h - horizon, T.floor[0]);
  for (let i = 1; i < 8; i++) {
    const yy = horizon + Math.round(Math.pow(i / 8, 1.8) * (y + h - horizon));
    R(ctx, x, yy, w, 1, T.floor[1]);
  }
  for (let i = -6; i <= 6; i++) {
    for (let k = 0; k < 24; k++) {
      const f = k / 24, yy = horizon + f * (y + h - horizon);
      R(ctx, ax + i * (8 + f * 34), yy, 1, 1, T.floor[1]);
    }
  }
  // torches
  for (const side of [-1, 1]) {
    const tx = ax + side * 78, ty = horizon - 52;
    R(ctx, tx - 1, ty, 3, 10, '#3a2a1a');
    const fl = Math.sin(t * 13 + side) > 0 ? 1 : 0;
    R(ctx, tx - 2, ty - 5 - fl, 5, 5 + fl, T.torch);
    R(ctx, tx - 1, ty - 7 - fl, 3, 3, '#fff0b0');
    ctx.save(); ctx.globalAlpha = 0.08 + 0.03 * fl; R(ctx, tx - 14, ty - 16, 29, 29, T.torch); ctx.restore();
  }
  // drifting dust
  ctx.save(); ctx.globalAlpha = 0.35;
  for (let i = 0; i < 10; i++) {
    const dx = (i * 47 + t * (4 + i % 3)) % w, dy = (i * 31 + Math.sin(t + i) * 6) % (h - 20);
    R(ctx, x + dx, y + 10 + dy, 1, 1, '#c8b8e8');
  }
  ctx.restore();
}

export function foeSize() { return { w: 84, h: 112 }; }

const TELL_COL = { strike: '#ff5a4a', heavy: '#ff9a2a', missile: '#6ac8ff', volley: '#6ac8ff', channel: '#c46cf0', curse: '#3a2a50', guard: '#f6e07a' };

/** A front-facing armoured knight, 112 px tall at scale 1. anim: idle | tell.* | guard | attack | cast | hurt | stagger | die | phase */
export function drawFoe(ctx, id, anim = 'idle', t = 0, cx = 108, footY = 200, opts = {}) {
  const s = opts.scale || 1;
  const kind = anim.startsWith('tell.') ? anim.slice(5) : null;
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha = opts.alpha;
  let ox = 0, tilt = 0;
  if (opts.shake) ox += Math.round(Math.sin(t * 60) * opts.shake);
  if (anim === 'hurt') ox += Math.sin(t * 50) > 0 ? 2 : -2;
  if (anim === 'stagger') tilt = 0.08;
  if (anim === 'die') { ctx.globalAlpha *= 0.5; }
  ctx.translate(cx + ox, footY);
  if (tilt) ctx.rotate(tilt);
  ctx.scale(s, s);
  const bob = anim === 'idle' || anim === 'guard' ? Math.round(Math.sin(t * 3)) : 0;
  const flash = opts.flash || anim === 'hurt';
  const C = flash ? { o: '#ffffff', a: '#ffffff', a2: '#e8e8ff', d: '#ffffff', cape: '#ffffff' }
    : { o: '#0b0812', a: '#7c7894', a2: '#a6a2bc', d: '#4a4660', cape: '#5a1e2e' };
  const P = (x, y, w, h, c) => R(ctx, x, y, w, h, c);
  // cape + legs
  P(-30, -78 + bob, 60, 64, C.o); P(-28, -76 + bob, 56, 60, C.cape);
  P(-18, -30, 14, 30, C.o); P(4, -30, 14, 30, C.o);
  P(-16, -28, 10, 26, C.d); P(6, -28, 10, 26, C.d);
  P(-20, -4, 16, 4, C.o); P(4, -4, 16, 4, C.o);
  // torso
  P(-24, -80 + bob, 48, 52, C.o); P(-22, -78 + bob, 44, 48, C.a);
  P(-22, -78 + bob, 44, 6, C.a2); P(-2, -72 + bob, 4, 40, C.d);
  P(-22, -40 + bob, 44, 5, C.d);
  // helmet
  P(-14, -106 + bob, 28, 28, C.o); P(-12, -104 + bob, 24, 24, C.a); P(-12, -104 + bob, 24, 5, C.a2);
  const eye = kind ? TELL_COL[kind] || '#ff5a4a' : anim === 'stagger' ? '#ffe066' : '#d04a4a';
  P(-9, -94 + bob, 18, 4, C.o); P(-7, -93 + bob, 14, 2, flash ? '#fff' : eye);
  P(-2, -112 + bob, 4, 8, C.cape);
  // arms, weapon and shield by pose
  const sword = (x, y, len, up) => {
    if (up) { P(x - 2, y - len, 5, len, C.o); P(x - 1, y - len + 1, 3, len - 2, '#d8d8e8'); P(x - 6, y - 2, 13, 4, C.o); P(x - 5, y - 1, 11, 2, '#c8a040'); }
    else { P(x - 2, y, 5, len, C.o); P(x - 1, y + 1, 3, len - 2, '#d8d8e8'); P(x - 6, y - 2, 13, 4, C.o); P(x - 5, y - 1, 11, 2, '#c8a040'); }
  };
  const shield = (x, y, w, h) => { P(x, y, w, h, C.o); P(x + 2, y + 2, w - 4, h - 4, flash ? '#fff' : '#3a4a7a'); P(x + w / 2 - 2, y + 4, 4, h - 8, '#c8a040'); };
  if (kind === 'strike' || kind === 'heavy') {
    // sword raised overhead, glowing edge
    P(10, -100 + bob, 10, 24, C.o); P(12, -98 + bob, 6, 20, C.a);
    sword(16, -100 + bob, kind === 'heavy' ? 54 : 44, true);
    ctx.save(); ctx.globalAlpha *= 0.5 + 0.3 * Math.sin(t * 20); P(14, -100 - (kind === 'heavy' ? 54 : 44) + bob, 7, kind === 'heavy' ? 54 : 44, TELL_COL[kind]); ctx.restore();
    shield(-38, -74 + bob, 18, 30);
  } else if (kind === 'missile' || kind === 'volley') {
    P(-34, -70 + bob, 14, 10, C.o); P(-32, -68 + bob, 10, 6, C.a);
    const n = kind === 'volley' ? 3 : 1;
    for (let i = 0; i < n; i++) {
      const r = 5 + Math.round(Math.sin(t * 14 + i) + 1);
      const gx = -40 + i * 9, gy = -76 + bob - i * 3;
      P(gx - r, gy - r, r * 2, r * 2, '#1a4a7a'); P(gx - r + 2, gy - r + 2, r * 2 - 4, r * 2 - 4, TELL_COL.missile); P(gx - 1, gy - 1, 2, 2, '#ffffff');
    }
    sword(28, -50 + bob, 34, false);
  } else if (kind === 'channel') {
    const r = 34 + Math.round(Math.sin(t * 6) * 2);
    ctx.save(); ctx.globalAlpha *= 0.8;
    for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2 + t; P(Math.cos(a) * r - 1, -60 + Math.sin(a) * r * 0.5 - 1, 2, 2, TELL_COL.channel); }
    for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 4 / 5 + t * 0.5; P(Math.cos(a) * r * 0.6 - 1, -60 + Math.sin(a) * r * 0.3 - 1, 3, 3, '#f0c8ff'); }
    ctx.restore();
    P(-34, -92 + bob, 10, 18, C.o); P(24, -92 + bob, 10, 18, C.o); P(-32, -90 + bob, 6, 14, C.a); P(26, -90 + bob, 6, 14, C.a);
  } else if (anim === 'guard') {
    shield(-26, -84 + bob, 52, 58);
    sword(30, -60 + bob, 30, false);
  } else if (kind === 'curse') {
    for (let i = 0; i < 4; i++) P(-30 + i * 18, -60 + ((t * 30 + i * 7) % 30), 4, 6, '#1a1024');
    P(-34, -76 + bob, 12, 12, C.o); P(22, -76 + bob, 12, 12, C.o);
    sword(28, -50 + bob, 34, false);
  } else if (anim === 'attack') {
    sword(-4, -40, 46, false);
    P(-10, -48, 20, 10, C.o);
    shield(-40, -70, 18, 30);
  } else {
    // idle / cast / stagger: sword low on the right, shield on the left
    sword(28, -54 + bob, 40, false);
    shield(-40, -74 + bob, 18, 32);
    if (anim === 'stagger') for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1; P(Math.cos(a) * 16 - 1, -116 + Math.sin(a) * 4, 3, 3, '#ffe066'); }
  }
  if (opts.tint) { ctx.save(); ctx.globalAlpha *= 0.25; P(-30, -112, 60, 112, opts.tint); ctx.restore(); }
  ctx.restore();
}

/** Player's hands + staff at the bottom of the arena. anim: idle | draw | cast | ward | reflect | hurt | ult */
export function drawHands(ctx, element, anim = 'idle', t = 0, rect = ARENA, pal) {
  const p = pal || { main: '#c46cf0', light: '#ffa8f0', glow: '#ffd8fa', dark: '#6a1a70' };
  const by = rect.y + rect.h;
  const lift = anim === 'cast' || anim === 'ult' ? 10 : anim === 'draw' ? 4 : 0;
  const sh = anim === 'hurt' ? (Math.sin(t * 60) > 0 ? 2 : -2) : 0;
  const bob = Math.round(Math.sin(t * 2.2) * 1.5);
  const skin = '#e8b890', skinD = '#a87050', o = '#0b0812';
  // left hand (open palm)
  const lx = rect.x + 30 + sh, ly = by - 18 + bob - (anim === 'ward' || anim === 'reflect' ? 10 : 0);
  R(ctx, lx - 1, ly - 1, 22, 20, o); R(ctx, lx, ly, 20, 18, skin); R(ctx, lx, ly + 12, 20, 6, skinD);
  for (let i = 0; i < 4; i++) { R(ctx, lx + i * 5, ly - 7, 4, 8, o); R(ctx, lx + i * 5 + 1, ly - 6, 2, 7, skin); }
  R(ctx, lx - 6, ly + 14, 30, 12, p.dark);
  // staff in the right hand
  const sx = rect.x + rect.w - 44 + sh, sy = by - 40 - lift + bob;
  R(ctx, sx - 1, sy - 1, 6, 60, o); R(ctx, sx, sy, 4, 58, '#8a5a30'); R(ctx, sx, sy, 1, 58, '#b07a40');
  const gr = anim === 'draw' || anim === 'cast' || anim === 'ult' ? 7 : 5;
  R(ctx, sx + 2 - gr, sy - gr * 2, gr * 2, gr * 2, o); R(ctx, sx + 3 - gr, sy - gr * 2 + 1, gr * 2 - 2, gr * 2 - 2, p.main);
  R(ctx, sx, sy - gr - 2, 3, 3, p.glow);
  if (anim !== 'idle') { ctx.save(); ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 18); R(ctx, sx - 10, sy - 22, 24, 24, p.light); ctx.restore(); }
  R(ctx, sx - 7, sy + 22, 18, 16, o); R(ctx, sx - 6, sy + 23, 16, 14, skin); R(ctx, sx - 6, sy + 32, 16, 5, skinD);
  R(ctx, sx - 10, sy + 36, 26, 14, p.dark);
}

/** Parchment 주문서: warm paper, speckles, darker edges, rolled ends top and bottom. */
export function padArt(w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d');
  const P = (x, y, ww, hh, col) => { g.fillStyle = col; g.fillRect(x, y, ww, hh); };
  P(0, 4, w, h - 8, '#3a2614');
  P(1, 5, w - 2, h - 10, '#e9d6a6');
  // edge darkening
  for (let i = 0; i < 4; i++) {
    g.globalAlpha = 0.12; P(1 + i, 5, 1, h - 10, '#8a6a3a'); P(w - 2 - i, 5, 1, h - 10, '#8a6a3a');
  }
  g.globalAlpha = 1;
  let s = 99;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < w * h / 40; i++) { g.globalAlpha = 0.25; P(2 + Math.floor(rnd() * (w - 4)), 6 + Math.floor(rnd() * (h - 12)), 1, 1, rnd() > 0.5 ? '#b89a62' : '#fff4d0'); }
  g.globalAlpha = 1;
  // rolled ends
  for (const y of [0, h - 7]) {
    P(0, y, w, 7, '#3a2614'); P(1, y + 1, w - 2, 5, '#c8a870'); P(1, y + 1, w - 2, 1, '#f0dcae'); P(1, y + 5, w - 2, 1, '#8a6a3a');
    P(0, y - 1, 3, 9, '#3a2614'); P(w - 3, y - 1, 3, 9, '#3a2614');
  }
  return c;
}
