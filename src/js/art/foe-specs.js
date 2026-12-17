// Foe specs (materials + kit) and the shared humanoid pose library.
// Poses use x relative to the body centre and h = height above the floor (see foe-rig.js).
import { orb, limb } from './fig.js';
import { OUT } from './palette.js';

const STEEL = ['#121220', '#23263a', '#383e56', '#56607c', '#8290aa', '#c4d0e0'];
const BRONZE = ['#2a180a', '#5a3812', '#8e6026', '#c49446', '#ecd088'];
const LEATHER = ['#1a100c', '#341f16', '#523422', '#6e4a2e'];
const BLADE = ['#1c2030', '#46506a', '#7886a2', '#b2c0d4', '#eaf4ff'];
const BONE = ['#3a2e2e', '#6e6058', '#a89c88', '#d6ceb4', '#f4f0e0'];
const WOOD = ['#24140c', '#462a18', '#6a4424', '#906034'];

const P = (cx, cy) => (x, h) => [cx + x, cy - h];

export const SPECS = {
  grave_knight: {
    name: '무덤 기사', body: 'plate', head: 'helm', weapon: 'sword', off: 'shield', magic: 'soul',
    M: {
      body: STEEL, shield: ['#141424', '#262a40', '#3a405a', '#525c78', '#7a86a2'],
      cloak: ['#0c1216', '#16222a', '#22343a', '#30484a'], cloth: ['#1e0812', '#3a0f1e', '#5a1a2a', '#7c2c34'],
      trim: BRONZE, leather: LEATHER, blade: BLADE, eye: ['#6affd0', '#eafff8'], rim: '#7ab8c4',
    },
    emblem(p, [x, y]) { // bronze grave sigil: inverted crescent over a nail
      for (let i = -4; i <= 4; i++) p.set(x + i, y - 2 + Math.round((i * i) / 6), BRONZE[3]);
      for (let k = 0; k < 7; k++) p.set(x, y + k - 1, k === 0 ? BRONZE[4] : BRONZE[2]);
      p.set(x - 1, y + 1, BRONZE[1]); p.set(x + 1, y + 1, BRONZE[1]);
    },
    shieldMark(p, x, y, k) { // pale crescent moon + three coffin nails
      const r = 7 * k;
      for (let a = -1.9; a <= 1.9; a += 0.06) { const cx = Math.round(x + Math.sin(a) * r), cy = Math.round(y - 2 + -Math.cos(a) * r * 0.9); p.set(cx, cy, BONE[3]); p.set(cx, cy + 1, BONE[2]); }
      for (const dx of [-6, 0, 6]) { p.set(x + dx * k, y + 8 * k, BONE[4]); p.set(x + dx * k, y + 9 * k, BONE[1]); }
    },
  },
  hex_skeleton: {
    name: '저주 해골', body: 'bones', head: 'skull', weapon: 'staff', off: 'book', magic: 'hex', cloak: true,
    M: {
      body: BONE, bone: BONE, hand: BONE, cloak: ['#100c18', '#1e1628', '#2e2240', '#3e3058'], robe: ['#160e1e', '#2a1a34', '#40284a', '#583864'],
      trim: ['#1e1030', '#3c2060', '#6a3a9a', '#a070d0', '#e0c0ff'], leather: LEATHER, blade: BLADE, wood: BONE,
      gem: ['#3a0a4a', '#7a1aa0', '#c040f0', '#f0a0ff', '#ffffff'], book: ['#1a0a10', '#3a1420', '#5e2230', '#843a44'], eye: ['#d070ff', '#ffe8ff'], rim: '#a088c8',
    },
    hat(p, x, h) { // tattered hood
      const at = P(88, 188);
      for (let a = 0; a < Math.PI; a += 0.05) { const px = x + Math.cos(a) * 13, ph = h + 4 + Math.sin(a) * 13; p.set(...at(px, ph), '#2e2240'); p.set(...at(px, ph - 1), '#1e1628'); }
    },
    staffHead(p, x, y) { orb(p, x, y - 4, 4, 4, BONE); p.set(x - 2, y - 4, OUT); p.set(x + 1, y - 4, OUT); },
  },
  moss_witch: {
    name: '이끼 마녀', body: 'robe', head: 'hood', weapon: 'staff', off: 'lantern', magic: 'moss',
    M: {
      body: ['#142010', '#22381a', '#345424', '#4c7430', '#74a040', '#b0d870'], robe: ['#121a0e', '#1e3018', '#2e4a22', '#44682c', '#5e8a38'],
      cloak: ['#0e160c', '#1a2a14', '#28401e', '#3a5a28'], hand: ['#3a4a2a', '#5e7a40', '#8aa860', '#b8d088'],
      trim: ['#2a1a0a', '#584018', '#8a6a28', '#c0a048', '#e8d080'], leather: LEATHER, blade: BLADE, wood: WOOD,
      gem: ['#1a3a10', '#3a7a20', '#7ac040', '#c8f080', '#ffffff'], eye: ['#b8ff60', '#f8ffe0'], rim: '#a8d088',
    },
    face(p, x, h) { const at = P(88, 188); for (const dx of [-3, 3]) p.set(...at(x + dx, h - 6), '#5e7a40'); },
    hat(p, x, h) { // pointed witch hat with moss
      const at = P(88, 188);
      for (let k = 0; k < 26; k++) { const w = Math.max(0, 11 - k * 0.45), bend = k > 16 ? (k - 16) * 0.9 : 0; for (let i = -w; i <= w; i++) p.set(...at(x + i + bend, h + 10 + k), k > 22 ? '#4c7430' : i < -w + 2 ? '#3a5a28' : i > w - 2 ? '#1a2a14' : '#28401e'); }
      for (let i = -18; i <= 18; i++) { p.set(...at(x + i, h + 10), '#3a5a28'); p.set(...at(x + i, h + 9), '#1a2a14'); }
      for (const dx of [-14, -6, 4, 12]) { p.set(...at(x + dx, h + 8), '#74a040'); p.set(...at(x + dx, h + 7), '#4c7430'); }
    },
    staffHead(p, x, y) { for (let i = 0; i < 4; i++) limb(p, x, y, x + Math.cos(i * 1.6) * 6, y - 3 + Math.sin(i * 1.6) * 5, 1.1, 0.8, WOOD); orb(p, x, y, 3.5, 3.5, ['#1a3a10', '#3a7a20', '#7ac040', '#c8f080']); },
  },
};

// Floor 2–3 duelists reuse the rig with their own materials (M1: recoloured kits).
const recolor = (base, over) => ({ ...base, ...over, M: { ...base.M, ...over.M } });
const K = SPECS.grave_knight, W = SPECS.moss_witch, H = SPECS.hex_skeleton;
Object.assign(SPECS, {
  frost_duelist: recolor(K, { name: '서리 결투가', weapon: 'rapier', magic: 'frost', M: { body: ['#1a2448', '#2a4078', '#4068a8', '#6a9ad0', '#a8d0f0', '#e8f8ff'], cloak: ['#141c38', '#1e2c54', '#2c4070', '#3c5890'], cloth: ['#1a3a6a', '#2a5a9a', '#4a8ac8', '#80c0f0'], eye: ['#a8ecff', '#ffffff'], rim: '#c8f0ff' } }),
  book_mimic: recolor(H, { name: '책 미믹', head: 'hood', body: 'robe', weapon: 'none', off: 'book', magic: 'ink', M: { robe: ['#1e120a', '#3a2414', '#5a3a20', '#7a5230', '#9a6c40'], cloak: ['#1a1008', '#2e1e10', '#4a3018', '#664422'], eye: ['#ffb040', '#fff0c0'], rim: '#d0a070' } }),
  ink_sorcerer: recolor(W, { name: '먹물 술사', off: 'book', magic: 'ink', hat: null, M: { robe: ['#08080e', '#12121e', '#1e1e32', '#2c2c48', '#3e3e60'], cloak: ['#06060c', '#0e0e18', '#18182a', '#24243c'], hand: ['#2a2a3a', '#4a4a60', '#707088', '#9a9ab0'], eye: ['#40a0ff', '#e0f0ff'], rim: '#6070a0', book: ['#08080e', '#1a1a2a', '#2a2a44', '#40406a'] } }),
  mirror_librarian: recolor(W, { name: '거울 사서', off: 'mirror', magic: 'mirror', hat: null, wide: 1.12, M: { robe: ['#1a1030', '#2e1c50', '#463078', '#6248a0', '#8a6cc8'], cloak: ['#120a24', '#20143c', '#302058', '#443078'], gem: ['#203050', '#4070a0', '#80b8e0', '#c8ecff', '#ffffff'], eye: ['#c0e8ff', '#ffffff'], rim: '#b8c8f0' } }),
  storm_knight: recolor(K, { name: '폭풍 기사', magic: 'storm', M: { body: ['#141428', '#262848', '#3c3e70', '#5a5ca0', '#8a8cd0', '#d0d0ff'], cloth: ['#3a2a06', '#6a4c0a', '#a07a10', '#d0a820'], eye: ['#fff36a', '#ffffff'], rim: '#fff0a0' } }),
  void_walker: recolor(W, { name: '공허 보행자', weapon: 'none', off: 'none', magic: 'void', hat: null, M: { robe: ['#06020c', '#100620', '#1c0c34', '#2c124c', '#401a68'], cloak: ['#04020a', '#0c0418', '#160828', '#220c3c'], hand: ['#1c0c34', '#2c124c', '#401a68', '#5a2a90'], eye: ['#ff4aff', '#ffffff'], rim: '#a040ff' } }),
  seraph_lantern: recolor(W, { name: '세라프 등불', off: 'lantern', magic: 'holy', hat: null, M: { robe: ['#4a3a24', '#8a7040', '#c8a860', '#ecd498', '#fff4d0'], cloak: ['#5a4428', '#8a6a3a', '#b8965a', '#e0c488'], hand: ['#a08060', '#d0b090', '#f0d8b8', '#fff4e0'], gem: ['#a07010', '#f0c030', '#fff090', '#ffffff', '#ffffff'], eye: ['#fff4b8', '#ffffff'], rim: '#fff8d0' } }),
  star_eater: recolor(K, { name: '별을 삼킨 자', magic: 'star', wide: 1.15, M: { body: ['#0a0818', '#16122e', '#241e4a', '#3a3070', '#5a50a0', '#9a90e0'], cloak: ['#06040e', '#0e0a1e', '#18122e', '#241c44'], cloth: ['#1a0a30', '#2e1450', '#4a2078', '#7040b0'], trim: ['#2a2040', '#4a4080', '#8080c0', '#c0c0f0', '#ffffff'], eye: ['#ffffff', '#ffffff'], rim: '#b0a0ff' } }),
});

// ───────── poses ─────────
const R0 = { e: [-33, 64], h: [-32, 56] }, L0 = { e: [33, 64], h: [30, 50] };
const lower = (a, d) => ({ e: [a.e[0], a.e[1] - d], h: [a.h[0], a.h[1] - d], big: a.big });
export const POSES = {
  idle0: { R: R0, L: L0, wa: 2.2, seed: 1 },
  idle1: { R: lower(R0, 1), L: lower(L0, 1), wa: 2.2, dy: 1, seed: 1 },
  idle2: { R: lower(R0, 1), L: lower(L0, 1), wa: 2.2, dy: 1, seed: 2 },
  idle3: { R: R0, L: L0, wa: 2.2, seed: 2 },
  strikeA: { lean: 1, R: { e: [-40, 76], h: [-42, 88] }, L: { e: [30, 64], h: [24, 54] }, wa: -1.95 },
  strikeB: { lean: 2, head: [1, 0], R: { e: [-42, 84], h: [-48, 98] }, L: { e: [28, 64], h: [20, 56] }, wa: -2.05 },
  heavyA: { crouch: 2, R: { e: [-26, 90], h: [-12, 104] }, L: { e: [24, 90], h: [-2, 102] }, off: 'back', wa: -1.2, front: 'R' },
  heavyB: { crouch: 4, lean: -1, head: [0, 1], R: { e: [-22, 94], h: [-8, 110] }, L: { e: [20, 94], h: [2, 108] }, off: 'back', wa: -1.3, front: 'R' },
  missileA: { lean: -1, R: R0, wa: 2.2, L: { e: [38, 70], h: [46, 86], palm: true }, off: 'back', palm: true },
  volleyA: { lean: -1, head: [0, 2], R: lower(R0, 2), wa: 2.25, L: { e: [36, 92], h: [32, 108] }, off: 'back', palm: true },
  channelA: { head: [0, -3], R: { e: [-24, 66], h: [-3, 62] }, L: { e: [24, 66], h: [3, 62] }, off: 'back', wa: Math.PI / 2, front: 'R' },
  curseA: { lean: 1, head: [2, -1], R: R0, wa: 2.2, L: { e: [40, 76], h: [50, 84], big: true }, off: 'back', palm: true },
  guardA: { crouch: 3, head: [0, -2], off: 'up', shieldAt: [6, 74], L: { e: [24, 62], h: [12, 64] }, R: { e: [-36, 66], h: [-34, 80] }, wa: -1.75 },
  atkA: { lean: 3, R: { e: [-14, 80], h: [2, 78] }, L: { e: [30, 62], h: [26, 52] }, wa: 0.9, front: 'R' },
  atkB: { lean: 4, crouch: 2, R: { e: [8, 64], h: [22, 56] }, L: { e: [30, 60], h: [26, 50] }, wa: 0.45, front: 'R' },
  castA: { lean: 2, R: R0, wa: 2.2, L: { e: [30, 76], h: [18, 80], big: true }, off: 'back', palm: true },
  hurtA: { lean: -4, head: [-2, 1], R: { e: [-38, 70], h: [-44, 62] }, L: { e: [38, 70], h: [44, 64] }, wa: 2.5 },
  staggerA: { crouch: 8, lean: 5, head: [6, -8], R: { e: [-28, 50], h: [-26, 32] }, L: { e: [34, 50], h: [36, 36] }, wa: 2.75, seed: 3 },
  staggerB: { crouch: 8, lean: -4, head: [-6, -8], R: { e: [-34, 50], h: [-34, 32] }, L: { e: [26, 50], h: [24, 36] }, wa: 2.6, seed: 4 },
  dieA: { crouch: 9, lean: -2, head: [-3, -7], R: { e: [-34, 48], h: [-36, 34] }, L: { e: [32, 48], h: [34, 34] }, wa: 2.4, seed: 5 },
  dieB: { crouch: 20, kneel: true, head: [2, -9], R: { e: [-30, 36], h: [-28, 40] }, L: { e: [26, 40], h: [22, 28] }, wa: 1.75, seed: 6 },
  phaseA: { head: [0, 3], R: { e: [-42, 86], h: [-50, 100] }, L: { e: [42, 86], h: [48, 100] }, wa: -2.0, palm: true },
};

/** anim → frames (pose names; 'heap' = collapsed), fps, loop, per-anim timing. */
export const ANIMS = {
  idle: { f: ['idle0', 'idle1', 'idle2', 'idle3'], fps: 2.5, loop: true },
  'tell.strike': { f: ['strikeA', 'strikeB'], fps: 8 },
  'tell.heavy': { f: ['heavyA', 'heavyB'], fps: 6 },
  'tell.missile': { f: ['missileA'] },
  'tell.volley': { f: ['volleyA'] },
  'tell.channel': { f: ['channelA'] },
  'tell.curse': { f: ['curseA'] },
  guard: { f: ['guardA'] },
  attack: { f: ['atkA', 'atkB'], fps: 12 },
  cast: { f: ['castA'] },
  hurt: { f: ['hurtA'] },
  stagger: { f: ['staggerA', 'staggerB'], fps: 2.5, loop: true },
  die: { f: ['dieA', 'dieB', 'heap'], fps: 3 },
  phase: { f: ['phaseA'] },
};
