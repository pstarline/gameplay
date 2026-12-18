// Art preview (src/tools/art-preview.html) for the first-person duel art (contract v2).
// Params: ?only=<section,...> &t=<seconds> (freeze) &scale=<n> &foe=<id> &el=<element>
import { loadArt } from './index.js';
import { ELEMENTS, SHAPES, FOE_IDS, ARENA, PAD } from '../contract.js';
import { RELIC_SAMPLES, ACHV_SAMPLES } from './preview-data.js';

const q = new URLSearchParams(location.search);
const ONLY = q.get('only');
const FIXED_T = q.has('t') ? parseFloat(q.get('t')) : null;
const SCALE = parseInt(q.get('scale') || '2', 10);
const FOE = q.get('foe') || 'grave_knight';
const EL = q.get('el');
const PHASE = parseInt(q.get('phase') || '1', 10);
export const FOE_ANIMS = ['idle', 'tell.strike', 'tell.heavy', 'tell.missile', 'tell.volley', 'tell.channel', 'tell.curse', 'guard', 'attack', 'cast', 'hurt', 'stagger', 'die', 'phase'];
export const HAND_ANIMS = ['idle', 'draw', 'cast', 'ward', 'reflect', 'hurt', 'ult'];
export const ROLES = ['attack', 'ward', 'reflect', 'interrupt', 'break', 'burst', 'curse', 'ult'];
export const MISC = ['clash', 'parry', 'reflect', 'interrupt', 'guardBreak', 'hurt', 'channel', 'smear', 'fizzle', 'stamp'];
const ANIM_LEN = { attack: 0.8, hurt: 0.6, cast: 0.6, die: 2.6, phase: 0.9 };

let A = null;
const sections = [];
const section = (name, w, h, draw) => sections.push({ name, w, h, draw });
const label = (g, s, x, y, c = '#ffffffcc') => { g.fillStyle = c; g.font = '7px monospace'; g.textBaseline = 'top'; g.fillText(s, x, y); };
const elAt = (t) => EL || ELEMENTS[Math.floor(t / 3) % ELEMENTS.length];

// Full mock duel screen: cycles foe tells and the player's answers.
const SCRIPT = [
  ['idle', 'idle', null], ['tell.strike', 'draw', null], ['attack', 'ward', 'ward'], ['tell.missile', 'draw', 'missile'],
  ['tell.channel', 'cast', 'interrupt'], ['stagger', 'cast', 'burst'], ['tell.heavy', 'ward', 'ward'], ['guard', 'cast', 'break'],
  ['tell.curse', 'idle', 'smear'], ['tell.volley', 'reflect', 'reflect'], ['hurt', 'cast', 'attack'], ['idle', 'ult', 'ult'],
];
section('duel', 216, 384, (g, t) => {
  const el = elAt(t), step = Math.floor(t / 1.6) % SCRIPT.length, lt = t % 1.6, [fa, ha, fxk] = SCRIPT[step];
  g.fillStyle = '#0c0814'; g.fillRect(0, 0, 216, 384);
  A.drawArena(g, ['crypt', 'library', 'tower'][Math.floor(t / (1.6 * SCRIPT.length)) % 3], t, ARENA);
  A.drawFoe(g, FOE, fa, lt, 108, 184, { p: lt / 1.4 });
  const tip = A.staffTip(el, ha, ARENA), fx = { x: tip.x, y: tip.y, tx: 108, ty: 120, life: 1, age: lt, seed: step + 1 };
  if (fxk === 'missile') A.vfx('foe.missile.shadow').draw(g, { x: 150, y: 104, tx: 108, ty: 214, z: Math.min(1, lt / 1.2), life: 1.2, age: lt }, lt);
  else if (fxk === 'smear') A.vfx('smear').draw(g, { x: 80, y: 320, life: 1.6, age: lt, seed: 3 }, lt);
  else if (fxk === 'ward') A.vfx(el + '.ward').draw(g, { x: 108, y: 176, life: 0.8, age: lt % 0.8 }, lt);
  else if (fxk === 'reflect') A.vfx(el + '.reflect').draw(g, { x: 108, y: 172, life: 0.6, age: lt % 0.6 }, lt);
  else if (fxk) A.vfx(el + '.' + fxk).draw(g, { ...fx, life: fxk === 'ult' ? 1.6 : 1 }, lt);
  A.drawHands(g, el, ha, lt, ARENA);
  if (fa === 'hurt') A.vfx('hurt').draw(g, { life: 0.6, age: lt }, lt);
  g.fillStyle = '#1a1226'; g.fillRect(0, 232, 216, 16); label(g, `${el} · ${fa} → ${ha}`, 4, 236);
  g.drawImage(A.padArt(PAD.w, PAD.h), PAD.x, PAD.y);
  label(g, '주문서', PAD.x + 86, PAD.y + 58, '#5a463299');
});

section('foe', 5 * 176, 3 * 196, (g, t) => {
  g.fillStyle = '#2a2436'; g.fillRect(0, 0, 5 * 176, 3 * 196);
  FOE_ANIMS.forEach((a, i) => {
    const x = (i % 5) * 176, y = Math.floor(i / 5) * 196, len = ANIM_LEN[a] || 1.6;
    A.drawFoe(g, FOE, a, t % (len + 0.6), x + 88, y + 186, { phase: PHASE });
    label(g, a, x + 4, y + 4);
  });
});

section('foe-opts', 4 * 150, 190, (g, t) => {
  g.fillStyle = '#2a2436'; g.fillRect(0, 0, 600, 190);
  const o = [{ flash: Math.sin(t * 8) > 0 ? 1 : 0 }, { tint: '#40a0ff' }, { alpha: 0.5 + 0.5 * Math.sin(t * 2) }, { scale: 0.75, shake: 2 }];
  o.forEach((op, i) => { A.drawFoe(g, FOE, 'idle', t, 75 + i * 150, 180, op); label(g, Object.keys(op).join('+'), 4 + i * 150, 4); });
});

section('foes', 6 * 140, 2 * 190, (g, t) => {
  g.fillStyle = '#2a2436'; g.fillRect(0, 0, 840, 380);
  FOE_IDS.forEach((id, i) => { const x = (i % 6) * 140, y = Math.floor(i / 6) * 190; A.drawFoe(g, id, FOE_ANIMS[Math.floor(t / 1.6) % 8], t % 1.6, x + 70, y + 178, {}); label(g, id, x + 4, y + 4); });
});

section('phase', 7 * 150, 3 * 200, (g) => { // boss phase transitions + die sequence, fixed times
  g.fillStyle = '#2a2436'; g.fillRect(0, 0, 1050, 600);
  ['crypt_spider', 'mirror_librarian', 'star_eater'].forEach((id, j) => [0.1, 0.3, 0.44, 0.5, 0.6, 0.75, 0.95].forEach((tt, i) => {
    g.save(); g.beginPath(); g.rect(i * 150, j * 200, 150, 200); g.clip();
    A.drawFoe(g, id, 'phase', tt, i * 150 + 75, j * 200 + 190, { scale: 0.8 }); g.restore(); label(g, id.slice(0, 6) + ' ' + tt, i * 150 + 2, j * 200 + 2);
  }));
});

section('die', 7 * 150, 200, (g) => {
  g.fillStyle = '#2a2436'; g.fillRect(0, 0, 1050, 200);
  [0.05, 0.4, 0.8, 1.2, 1.5, 1.8, 2.2].forEach((tt, i) => { A.drawFoe(g, FOE, 'die', tt, i * 150 + 75, 190, { scale: 0.8 }); label(g, 'die ' + tt, i * 150 + 2, 2); });
});

section('arenas', 3 * 220, 2 * 216, (g, t) => {
  ['crypt', 'library', 'tower', 'crypt_boss', 'library_boss', 'tower_boss'].forEach((th, i) => { const x = (i % 3) * 220, y = Math.floor(i / 3) * 216; A.drawArena(g, th, t, { x, y, w: 216, h: 212 }); label(g, th, x + 4, y + 4); });
});

section('hands', 4 * 220, 5 * 80, (g, t) => {
  g.fillStyle = '#2a2436'; g.fillRect(0, 0, 880, 400);
  const el = elAt(t), cells = [...HAND_ANIMS.map((a) => [el, a]), ...ELEMENTS.map((e) => [e, 'idle'])];
  cells.forEach(([e, a], i) => { const x = (i % 4) * 220, y = Math.floor(i / 4) * 80; A.drawHands(g, e, a, t % 1.2, { x, y: y - 136, w: 216, h: 212 }); label(g, `${e}.${a}`, x + 4, y + 2); });
});

section('vfx', 10 * 96, 8 * 96, (g, t) => {
  g.fillStyle = '#1a1626'; g.fillRect(0, 0, 960, 768);
  ROLES.forEach((r, j) => ELEMENTS.forEach((el, i) => {
    const ox = i * 96, oy = j * 96, life = r === 'ult' ? 1.6 : r === 'ward' ? 0.8 : 1;
    g.save(); g.beginPath(); g.rect(ox, oy, 95, 95); g.clip(); g.fillStyle = '#2a2436'; g.fillRect(ox, oy, 95, 95);
    A.vfx(`${el}.${r}`).draw(g, { x: ox + 76, y: oy + 86, tx: ox + 40, ty: oy + 30, life, age: t % (life + 0.3), seed: i + 1, scale: 0.6, rect: { x: ox, y: oy, w: 95, h: 95 } }, t);
    g.restore();
    if (i === 0) label(g, r, ox + 2, oy + 2);
  }));
});

section('vfx-misc', 10 * 96, 3 * 96, (g, t) => {
  g.fillStyle = '#1a1626'; g.fillRect(0, 0, 960, 288);
  const cells = [...MISC.map((k) => [k, 0]), ...ELEMENTS.map((e) => ['foe.missile.' + e, 1]), ...ELEMENTS.map((e) => ['hit.' + e, 0])];
  cells.forEach(([k, miss], i) => {
    const ox = (i % 10) * 96, oy = Math.floor(i / 10) * 96, age = t % 1.3;
    g.save(); g.beginPath(); g.rect(ox, oy, 95, 95); g.clip(); g.fillStyle = k === 'smear' || k === 'fizzle' || k === 'stamp' ? '#e8d8b0' : '#2a2436'; g.fillRect(ox, oy, 95, 95);
    A.vfx(k).draw(g, miss ? { x: ox + 48, y: oy + 20, tx: ox + 48, ty: oy + 80, z: Math.min(1, age), life: 1, age } : { x: ox + 48, y: oy + 50, life: 1, age, seed: i, scale: 0.7, rect: { x: ox, y: oy, w: 95, h: 95 } }, t);
    g.restore(); label(g, k, ox + 2, oy + 2);
  });
});

section('icons-m2', 10 * 36, 4 * 36 + 8 * 26 + 60, (g) => {
  g.fillStyle = '#2a2436'; g.fillRect(0, 0, 360, 412);
  RELIC_SAMPLES.forEach((id, i) => g.drawImage(A.icon('relic', id, 32), 2 + (i % 10) * 36, 2 + Math.floor(i / 10) * 36));
  ACHV_SAMPLES.forEach((id, i) => g.drawImage(A.icon('achv', id, 32), 2 + (i % 10) * 36, 150 + Math.floor(i / 10) * 36));
  ELEMENTS.forEach((el, i) => { g.drawImage(A.icon('el', el, 32), 2 + i * 36, 226); g.drawImage(A.icon('el', el, 16), 10 + i * 36, 262); g.drawImage(A.icon('relic', RELIC_SAMPLES[i], 16), 10 + i * 36, 282); });
  ELEMENTS.forEach((el, i) => g.drawImage(A.icon('el', el, 64), 2 + (i % 5) * 70, 300 + Math.floor(i / 5) * 0) );
});

section('keyart', 216 + 8 + 432, 384 + 0, (g, t) => { g.fillStyle = '#000'; g.fillRect(0, 0, 656, 384); A.keyArt(g, 216, 384, t); g.save(); g.translate(224, 0); A.keyArt(g, 432, 240, t); g.restore(); });

section('impact', 4 * 220, 5 * 216, (g, t) => { // impact frames + element ult seal, fixed ages
  const rows = [['perfect', {}], ['parry', {}], ['guardBreak', {}], ['fire.attack', { perfect: true, life: 1 }], [(EL || 'lightning') + '.ult', { life: 1.6 }]];
  rows.forEach(([k, o], j) => [0.02, 0.07, 0.2, 0.5].forEach((age, i) => {
    const R = { x: i * 220, y: j * 216, w: 216, h: 212 }; A.drawArena(g, 'tower', 0, R); A.drawFoe(g, 'storm_knight', 'hurt', 0.2, R.x + 108, R.y + 170, {});
    const off = k === 'fire.attack' ? 0.72 : k.endsWith('.ult') ? age * 2 : 0;
    A.vfx(k).draw(g, { x: R.x + 108, y: R.y + 110, tx: R.x + 108, ty: R.y + 100, age: age + off, seed: 3, rect: R, ...o }, age); label(g, k + ' ' + age, R.x + 3, R.y + 3);
  }));
});

section('pad', 380, 140, (g) => {
  g.fillStyle = '#14101c'; g.fillRect(0, 0, 380, 140);
  g.drawImage(A.padArt(200, 128), 4, 6); g.drawImage(A.padArt(160, 96), 214, 6);
});

section('icons', 700, 100, (g) => {
  g.fillStyle = '#2a2436'; g.fillRect(0, 0, 700, 100);
  ELEMENTS.forEach((el, i) => { g.drawImage(A.icon('element', el, 32), 4 + i * 36, 4); g.drawImage(A.portrait(el, 32), 4 + i * 36, 40); });
  SHAPES.forEach((s, i) => g.drawImage(A.icon('shape', s, 16), 370 + i * 20, 4));
  FOE_IDS.forEach((id, i) => g.drawImage(A.icon('enemy', id, 24), 370 + (i % 6) * 26, 28 + Math.floor(i / 6) * 26));
  g.drawImage(A.logo(1), 540, 20);
});

async function main() {
  A = await loadArt();
  document.getElementById('stats').textContent = `build ${A.buildMs.toFixed(1)} ms`;
  const root = document.getElementById('root'), live = [];
  for (const s of sections) {
    if (ONLY && !ONLY.split(',').includes(s.name)) continue;
    const h = document.createElement('h2'); h.textContent = s.name; root.appendChild(h);
    const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; c.id = 'sec-' + s.name;
    c.style.width = s.w * SCALE + 'px'; c.style.height = s.h * SCALE + 'px';
    root.appendChild(c);
    const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
    live.push({ s, g });
  }
  if (ONLY && ONLY.includes('foe')) A.warmFoe(FOE);
  const t0 = performance.now();
  const frame = () => {
    const t = FIXED_T ?? (performance.now() - t0) / 1000;
    for (const { s, g } of live) { try { s.draw(g, t); } catch (e) { g.fillStyle = '#f00'; g.fillText(String(e.message || e), 4, 12); console.error(s.name, e); } }
    if (FIXED_T === null) requestAnimationFrame(frame); else window.__ready = true;
  };
  frame();
}
main().catch((e) => { document.getElementById('stats').textContent = 'ERROR ' + e.stack; console.error(e); });
