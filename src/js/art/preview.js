// Art preview page (src/tools/art-preview.html). ?only=<section> &t=<seconds> &scale=<n> freezes time.
import { loadArt } from './index.js';
import { ELEMENTS, ENEMY_IDS, BOSS_IDS, SHAPES, KIND_OF, STATUSES } from '../legacy-contract.js';

const q = new URLSearchParams(location.search);
const ONLY = q.get('only');
const FIXED_T = q.has('t') ? parseFloat(q.get('t')) : null;
const SCALE = parseInt(q.get('scale') || '3', 10);
const ANIMS_HERO = ['idle', 'walk', 'cast', 'hurt', 'dodge', 'die'];
const ANIMS_ENEMY = ['idle', 'walk', 'tell', 'attack', 'hurt', 'die'];
const ANIMS_BOSS = ['idle', 'tell', 'attack', 'hurt', 'phase', 'die'];
const ZA = q.get('anim') || 'idle', ZT = parseFloat(q.get('ft') || '0');
const KINDS = ['bolt', 'slash', 'ward', 'chain', 'trap', 'pierce', 'field', 'ult'];

function frames(Art, id, anim) { const i = Art.animInfo ? Art.animInfo(id, anim) : null; return i ? i : { frames: 1, fps: 1 }; }

/** Draw every frame of each anim side by side (static strip). */
function strip(Art, g, id, anims, x0, y0, cell, cw) {
  let x = x0;
  for (const a of anims) {
    const info = frames(Art, id, a);
    g.fillStyle = '#ffffff55'; g.fillRect(x, y0 - cell + 2, 1, cell - 2);
    for (let f = 0; f < info.frames; f++) {
      Art.drawSprite(g, id, a, (f + 0.01) / info.fps, x + cw / 2 + 1, y0, {});
      x += cw;
    }
    x += 3;
  }
  return x;
}

function floorBg(g, w, h, theme = 'practice') {
  g.fillStyle = '#2a2438'; g.fillRect(0, 0, w, h);
  if (A.drawTile) for (let y = 0; y < h; y += 16) for (let x = 0; x < w; x += 16) A.drawTile(g, theme, 'floor' + (((x * 7 + y * 13) >> 4) % 4), x, y);
}

let A = null;
const sections = [];
function section(name, w, h, draw, animated = true) { sections.push({ name, w, h, draw, animated }); }

section('heroes', 720, 10 * 34 + 8, (g, t) => {
  floorBg(g, 720, 10 * 34 + 8);
  ELEMENTS.forEach((el, i) => {
    const y = 34 + i * 34;
    Art_text(g, el, 2, y - 20);
    strip(A, g, 'wizard.' + el, ANIMS_HERO, 34, y, 34, 26);
  });
});

section('hero-zoom', 300, 36, (g) => {
  g.fillStyle = '#3a3450'; g.fillRect(0, 0, 300, 36);
  ELEMENTS.forEach((el, i) => A.drawSprite(g, 'wizard.' + el, ZA, ZT, 15 + i * 29, 33, {}));
});

section('heroes-live', 384, 80, (g, t) => {
  floorBg(g, 384, 80);
  ELEMENTS.forEach((el, i) => {
    const a = ANIMS_HERO[Math.floor(t / 2) % 3];
    A.drawSprite(g, 'wizard.' + el, a === 'cast' ? 'cast' : a, a === 'cast' ? t % 0.6 : t, 20 + i * 36, 40, { flip: (Math.floor(t) % 4) === 3 });
    A.drawSprite(g, 'wizard.' + el, 'idle', t, 20 + i * 36, 74, { flash: i === 0 ? (Math.sin(t * 10) > 0 ? 1 : 0) : 0, tint: i === 1 ? '#40a0ff' : undefined, alpha: i === 2 ? 0.5 : 1, scale: 1 });
  });
});

section('enemies', 720, ENEMY_IDS.length * 34 + 8, (g) => {
  floorBg(g, 720, ENEMY_IDS.length * 34 + 8, 'crypt');
  ENEMY_IDS.forEach((id, i) => {
    const y = 34 + i * 34;
    Art_text(g, id, 2, y - 22);
    strip(A, g, 'enemy.' + id, ANIMS_ENEMY, 70, y, 34, 32);
  });
});

section('bosses', 2000, 3 * 80 + 10, (g) => {
  floorBg(g, 2000, 3 * 80 + 10, 'tower');
  BOSS_IDS.forEach((id, i) => {
    const y = 80 + i * 80;
    strip(A, g, 'boss.' + id, [...ANIMS_BOSS, 'die'], 4, y, 80, 82);
  });
});

section('props', 420, 60, (g, t) => {
  floorBg(g, 420, 60, 'crypt');
  const ids = ['chest', 'chest.open', 'dummy', 'rock', 'wall.earth', 'crystal', 'plant', 'decoy', 'door', 'torch', 'golem'];
  ids.forEach((id, i) => {
    Art_text(g, id, 4 + i * 37, 4);
    A.drawSprite(g, id, id === 'plant' ? 'idle' : (id === 'dummy' ? (Math.floor(t) % 2 ? 'hurt' : 'idle') : 'idle'), id === 'plant' ? t * 0.5 : t, 20 + i * 37, 48, {});
  });
});

function room(g, theme, ox, oy, t) {
  const W = 12, H = 7;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = ox + x * 16, py = oy + y * 16;
    if (y === 0) A.drawTile(g, theme, x === 6 ? 'door' : 'wall', px, py);
    else if (x === 0 || x === W - 1) A.drawTile(g, theme, 'wallTop', px, py);
    else { const h = (x * 73 + y * 151 + x * y * 7) % 10; A.drawTile(g, theme, 'floor' + (h < 6 ? 0 : h - 6), px, py); }
  }
  for (let x = 0; x < W; x++) A.drawTile(g, theme, 'wallTop', ox + x * 16, oy - 16);
  A.drawTile(g, theme, 'pillar', ox + 3 * 16, oy + 3 * 16);
  for (let i = 0; i < 6; i++) A.drawTile(g, theme, 'deco' + i, ox + (2 + i * 1.5 | 0) * 16, oy + (i % 2 ? 5 : 2) * 16);
  if (A.drawTileAnim) A.drawTileAnim(g, theme, 'torch', ox + 2 * 16, oy, t);
  A.drawSprite(g, 'wizard.fire', 'idle', t, ox + 96, oy + 80, {});
}
section('tiles', 4 * 200 + 8, 150, (g, t) => {
  g.fillStyle = '#0c0814'; g.fillRect(0, 0, 808, 150);
  ['crypt', 'library', 'tower', 'practice'].forEach((th, i) => { Art_text(g, th, 4 + i * 200, 2); room(g, th, 4 + i * 200, 28, t); });
});

section('tilesheet', 4 * 200, 4 * 40, (g) => {
  g.fillStyle = '#0c0814'; g.fillRect(0, 0, 800, 160);
  const ids = ['floor0', 'floor1', 'floor2', 'floor3', 'wall', 'wallTop', 'door', 'doorOpen', 'pillar', 'deco0', 'deco1', 'deco2', 'deco3', 'deco4', 'deco5'];
  ['crypt', 'library', 'tower', 'practice'].forEach((th, j) => ids.forEach((id, i) => A.drawTile(g, th, id, 4 + i * 20, 20 + j * 36)));
});

function scene(g, theme, t, cast) {
  const W = 24, H = 14;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const px = x * 16, py = y * 16 - 8;
    if (y === 0) A.drawTile(g, theme, 'wallTop', px, py);
    else if (y === 1) A.drawTile(g, theme, x === 12 ? 'door' : 'wall', px, py);
    else if (x === 0 || x === W - 1) A.drawTile(g, theme, 'wallTop', px, py);
    else { const h = (x * 73 + y * 151 + x * y * 7) % 10; A.drawTile(g, theme, 'floor' + (h < 6 ? 0 : h - 6), px, py); }
  }
  [[3, 4, 0], [19, 9, 1], [7, 11, 2], [16, 3, 3], [21, 5, 4], [4, 9, 5]].forEach(([x, y, d]) => A.drawTile(g, theme, 'deco' + d, x * 16, y * 16 - 8));
  A.drawSprite(g, 'torch', 'idle', t, 6 * 16, 22, { shadow: false }); A.drawSprite(g, 'torch', 'idle', t + 0.3, 18 * 16, 22, { shadow: false });
  A.drawTile(g, theme, 'pillar', 5 * 16, 6 * 16 - 8); A.drawTile(g, theme, 'pillar', 18 * 16, 6 * 16 - 8);
  const en = cast.enemies;
  A.vfx('telegraph').draw(g, { x: 300, y: 150, radius: 18, life: 1, age: (t * 0.8) % 1 }, t);
  A.vfx(cast.el + '.field').draw(g, { x: 250, y: 90, radius: 26, life: 3, age: 1.2, seed: 3 }, t);
  en.forEach(([id, x, y, an], i) => { A.drawSprite(g, id, an, an === 'die' ? (t % 1.2) : t + i * 0.3, x, y, { flip: x > 150 }); if (i === 1) A.drawStatus(g, 'burn', x, y, t, 14); if (i === 2) A.drawStatus(g, 'stun', x, y, t, 18); });
  A.drawSprite(g, 'wizard.' + cast.el, 'cast', (t % 0.8), 120, 120, {});
  A.drawStatus(g, 'wet', 120, 120, t, 20);
  const bt = (t % 0.7) / 0.7;
  A.vfx(cast.el + '.bolt').draw(g, { x: 130 + bt * 120, y: 108 - bt * 30, angle: -0.24, radius: 4, life: 0.7, age: bt * 0.7, seed: 1 }, t);
  A.vfx(cast.el + '.slash').draw(g, { x: 150, y: 160, x2: 220, y2: 140, life: 0.8, age: (t % 0.8), seed: 2 }, t);
  A.vfx('hit.' + cast.el).draw(g, { x: 262, y: 76, radius: 10, life: 0.4, age: (t % 0.4), seed: 5 }, t);
  A.vfx('eproj.shadow').draw(g, { x: 200 - (t * 60) % 60, y: 70, radius: 3, life: 1, age: 0.5 }, t);
  A.vfx('eproj.fire').draw(g, { x: 230 - (t * 60) % 60, y: 180, radius: 3, life: 1, age: 0.5 }, t);
}
section('scene-crypt', 384, 216, (g, t) => scene(g, 'crypt', t, { el: 'fire', enemies: [['enemy.slime', 260, 110, 'walk'], ['enemy.skel_archer', 300, 80, 'tell'], ['enemy.bone_knight', 320, 150, 'idle'], ['enemy.bat', 200, 60, 'walk'], ['enemy.wisp', 80, 170, 'idle'], ['enemy.shroom_shaman', 60, 90, 'attack']] }));
section('scene-library', 384, 216, (g, t) => scene(g, 'library', t, { el: 'ice', enemies: [['enemy.ice_imp', 260, 110, 'walk'], ['enemy.book_mimic', 300, 80, 'tell'], ['enemy.candle_golem', 320, 160, 'idle'], ['enemy.paper_swarm', 200, 64, 'walk'], ['enemy.ink_blob', 80, 170, 'idle'], ['enemy.frost_mage', 60, 90, 'attack']] }));
section('scene-tower', 384, 216, (g, t) => scene(g, 'tower', t, { el: 'lightning', enemies: [['enemy.star_eye', 260, 110, 'walk'], ['enemy.storm_knight', 300, 80, 'tell'], ['boss.star_eater', 330, 190, 'idle'], ['enemy.comet_bomber', 200, 64, 'walk'], ['enemy.void_walker', 80, 170, 'idle'], ['enemy.seraph_lantern', 60, 90, 'attack']] }));

section('vfx', 8 * 48 + 8, 10 * 48 + 8, (g, t) => {
  g.fillStyle = '#1a1626'; g.fillRect(0, 0, 400, 500);
  ELEMENTS.forEach((el, j) => KINDS.forEach((k, i) => {
    const cx = 4 + i * 48 + 24, cy = 4 + j * 48 + 24, life = k === 'ult' ? 2 : 1.2, age = (t + j * 0.07) % life;
    g.save(); g.beginPath(); g.rect(cx - 24, cy - 24, 48, 48); g.clip();
    const fx = { x: cx, y: cy, angle: -0.4, len: 30, radius: k === 'ult' ? 22 : k === 'bolt' ? 4 : k === 'pierce' ? 3 : 14, life, age, seed: j * 31 + i, x2: cx + 18, y2: cy - 10 };
    if (k === 'bolt' || k === 'pierce') { fx.x = cx - 16 + (age / life) * 28; fx.y = cy + 6 - (age / life) * 12; }
    if (k === 'slash' || k === 'chain') { fx.x = cx - 16; fx.y = cy + 10; fx.x2 = cx + 16; fx.y2 = cy - 10; }
    A.vfx(el + '.' + k).draw(g, fx, t);
    g.restore();
  }));
});

section('vfx-misc', 384, 110, (g, t) => {
  g.fillStyle = '#1a1626'; g.fillRect(0, 0, 384, 110);
  const keys = ['hit.fire', 'hit.ice', 'hit.lightning', 'hit.shadow', 'death', 'dodge', 'heal', 'shield', 'fizzle', 'telegraph', 'combo.steam', 'reaction.electrocute', 'eproj.fire', 'eproj.ice', 'eproj.shadow', 'eproj.arcane', 'nope.unknown'];
  keys.forEach((k, i) => {
    const cx = 22 + (i % 9) * 42, cy = 28 + Math.floor(i / 9) * 52, life = 0.8, age = (t % 1.2);
    const fx = { x: cx, y: cy, angle: 0.3, len: 20, radius: 12, life, age: Math.min(age, life), seed: i, a: 'fire', b: 'ice', color: '#ff70e0', x2: cx + 14, y2: cy };
    A.vfx(k).draw(g, fx, t);
  });
});

section('status', 384, 50, (g, t) => {
  floorBg(g, 384, 50, 'practice');
  STATUSES.forEach((s, i) => {
    const x = 16 + i * 30;
    A.drawSprite(g, 'enemy.slime', 'idle', t, x, 40, {});
    A.drawStatus(g, s, x, 40, t);
  });
});

section('icons', 720, 210, (g) => {
  g.fillStyle = '#231c30'; g.fillRect(0, 0, 720, 210);
  ELEMENTS.forEach((el, i) => g.drawImage(A.icon('element', el, 16), 4 + i * 20, 4));
  SHAPES.forEach((s, i) => g.drawImage(A.icon('shape', s, 16), 220 + i * 20, 4));
  ['shape', 'upgrade', 'sub', 'maxHp', 'maxInk', 'heal'].forEach((r, i) => g.drawImage(A.icon('reward', r, 16), 400 + i * 20, 4));
  ELEMENTS.forEach((el, j) => SHAPES.forEach((s, i) => g.drawImage(A.icon('spell', el + '.' + s, 16), 4 + i * 20, 26 + j * 18)));
  ENEMY_IDS.forEach((id, i) => g.drawImage(A.icon('enemy', id, 24), 180 + (i % 11) * 28, 30 + Math.floor(i / 11) * 28));
  BOSS_IDS.forEach((id, i) => g.drawImage(A.icon('enemy', id, 24), 180 + i * 28, 90));
  ELEMENTS.forEach((el, i) => g.drawImage(A.portrait(el, 48), 180 + (i % 5) * 52, 120 + Math.floor(i / 5) * 0 - 0 + 0 * i));
  g.drawImage(A.logo(1), 450, 30);
});

section('portraits', 10 * 68 + 8, 76, (g) => {
  g.fillStyle = '#231c30'; g.fillRect(0, 0, 700, 76);
  ELEMENTS.forEach((el, i) => g.drawImage(A.portrait(el, 64), 4 + i * 68, 6));
});

function Art_text(g, s, x, y) { g.fillStyle = '#ffffffaa'; g.font = '6px monospace'; g.textBaseline = 'top'; g.fillText(s, x, y); }

async function main() {
  A = await loadArt();
  const stats = document.getElementById('stats');
  stats.textContent = `build ${A.buildMs.toFixed(1)} ms`;
  const root = document.getElementById('root');
  const live = [];
  for (const s of sections) {
    if (ONLY && !ONLY.split(',').includes(s.name)) continue;
    const h = document.createElement('h2'); h.textContent = s.name; root.appendChild(h);
    const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; c.id = 'sec-' + s.name;
    c.style.width = s.w * SCALE + 'px'; c.style.height = s.h * SCALE + 'px';
    root.appendChild(c);
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    live.push({ s, g });
  }
  const t0 = performance.now();
  const frame = () => {
    const t = FIXED_T ?? (performance.now() - t0) / 1000;
    for (const { s, g } of live) {
      try { s.draw(g, t); } catch (e) { g.fillStyle = '#f00'; g.fillText(String(e.message || e), 4, 12); console.error(s.name, e); }
    }
    if (FIXED_T === null) requestAnimationFrame(frame); else window.__ready = true;
  };
  frame();
}
main().catch((e) => { document.getElementById('stats').textContent = 'ERROR ' + e.stack; console.error(e); });
void KIND_OF;
