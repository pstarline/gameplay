// Generated icons drawn at native resolution (no blurry scaling): relics (any id → a hand-made motif per
// category, chosen by keywords in the id or a deterministic hash), achievement badges and element emblems.
// All drawing happens in a 16-unit space scaled by k = size / 16.
import { Pix } from './pix.js';
import { RAMPS, OUT, GOLD, WHITE } from './palette.js';

const EL = ['fire', 'ice', 'water', 'wind', 'earth', 'lightning', 'light', 'shadow', 'nature', 'arcane'];
const SILVER = ['#2a2c40', '#5a6080', '#9aa4c0', '#d4dcf0', '#ffffff'];
const BRONZE = ['#2a1408', '#6a3a18', '#a8642c', '#d89a5a', '#f8d0a0'];
const CRYSTAL = ['#1a2a5a', '#3a6ab0', '#7ab8f0', '#c8f0ff', '#ffffff'];
const PARCH = ['#5a4630', '#a08a64', '#d8c8a0', '#f4ecd4'];

export function hashStr(s) { let h = 2166136261; for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Normalised painter over a Pix: coordinates in 0..16. */
function painter(size) {
  const p = new Pix(size, size), k = size / 16, S = (v) => v * k;
  return {
    p, k,
    ball: (x, y, rx, ry, ramp, hi = true) => p.ball(S(x), S(y), S(rx), S(ry), ramp, { hi }),
    ell: (x, y, rx, ry, c) => p.ell(S(x), S(y), S(rx), S(ry), c),
    poly: (pts, c) => p.poly(pts.map(([x, y]) => [S(x), S(y)]), c),
    th: (x0, y0, x1, y1, r, c) => p.thick(S(x0), S(y0), S(x1), S(y1), Math.max(0.35, S(r)), c),
    ln: (x0, y0, x1, y1, c) => p.line(S(x0), S(y0), S(x1), S(y1), c),
    dot: (x, y, c) => { const r = Math.max(1, Math.round(k * 0.6)); p.rect(Math.round(S(x)), Math.round(S(y)), r, r, c); },
    ring: (x, y, r, w, c) => { for (let a = 0; a < 6.3; a += 0.4 / Math.max(1, S(r))) p.thick(S(x) + Math.cos(a) * S(r), S(y) + Math.sin(a) * S(r), S(x) + Math.cos(a) * S(r), S(y) + Math.sin(a) * S(r), Math.max(0.3, S(w) / 2), c); },
    sparkle: (x, y, s) => { const n = Math.max(1, Math.round(S(s))); for (let i = -n; i <= n; i++) { p.set(S(x) + i, S(y), WHITE); p.set(S(x), S(y) + i, WHITE); } },
    done: () => { p.outline(OUT); return p; },
  };
}

// ───────── relics ─────────
const CATS = [
  ['gem', /gem|jewel|ruby|sapphire|emerald|crystal|shard|diamond|opal|garnet|stone/], ['ring', /ring|band|loop|signet/],
  ['scroll', /scroll|page|letter|map|seal|edict|writ/], ['potion', /potion|vial|flask|elixir|tonic|brew|bottle|tear|ink/],
  ['feather', /feather|quill|plume|wing/], ['orb', /orb|sphere|pearl|eye|globe|marble/], ['bell', /bell|chime/],
  ['key', /key|lock/], ['mask', /mask|face|veil/], ['coin', /coin|medal|token|sigil|crest/],
  ['amulet', /amulet|pendant|locket|necklace|charm|talisman|heart/], ['tome', /book|tome|codex|grimoire|diary/],
  ['hourglass', /hourglass|clock|sand|time|watch/], ['candle', /candle|lamp|lantern|ember|torch|wick/],
];
const ELW = { fire: /fire|flame|ember|blaze|ash|heat|sun_?fire|phoenix/, ice: /ice|frost|snow|glacier|cold|winter/, water: /water|tide|wave|sea|rain|tear|ocean/,
  wind: /wind|gale|breeze|storm_?wind|sky|cloud|feather/, earth: /earth|stone|rock|clay|iron|mountain|root_?stone/, lightning: /lightning|thunder|bolt|spark|storm/,
  light: /light|sun|dawn|holy|halo|radiant|gold/, shadow: /shadow|night|dark|void|shade|moon|blood/, nature: /nature|leaf|thorn|vine|seed|bloom|moss|root|forest/,
  arcane: /arcane|rune|star|astral|mana|echo|mystic/ };

export function relicTheme(id) {
  const s = String(id).toLowerCase(), h = hashStr(s);
  let el = EL.find((e) => s.includes(e)) || Object.keys(ELW).find((e) => ELW[e].test(s)) || EL[h % EL.length];
  let cat = (CATS.find(([, re]) => re.test(s)) || [CATS[(h >>> 4) % CATS.length][0]])[0];
  const metal = [GOLD, SILVER, BRONZE][(h >>> 9) % 3], v = (h >>> 12) % 3;
  return { el, cat, metal, v, h };
}

const RELIC = {
  gem(d, C, M, v) {
    if (v === 0) { d.poly([[8, 2], [13.5, 6], [8, 14.5], [2.5, 6]], C[2]); d.poly([[8, 2], [13.5, 6], [8, 6.5]], C[4]); d.poly([[2.5, 6], [8, 6.5], [8, 14.5]], C[3]); d.poly([[8, 6.5], [13.5, 6], [8, 14.5]], C[1]); }
    else if (v === 1) { d.poly([[4, 3], [12, 3], [14.5, 7], [8, 14], [1.5, 7]], C[2]); d.poly([[4, 3], [12, 3], [10.5, 7], [5.5, 7]], C[4]); d.poly([[1.5, 7], [5.5, 7], [8, 14]], C[3]); d.poly([[10.5, 7], [14.5, 7], [8, 14]], C[1]); }
    else { d.poly([[8, 1.5], [12, 4], [12, 12], [8, 14.5], [4, 12], [4, 4]], C[2]); d.poly([[8, 1.5], [12, 4], [8, 6]], C[4]); d.poly([[4, 4], [8, 6], [8, 14.5], [4, 12]], C[3]); d.poly([[12, 12], [8, 14.5], [8, 10]], C[1]); }
    d.sparkle(5.5, 5, 1.2);
  },
  ring(d, C, M) { d.ring(8, 10, 4.6, 1.8, M[2]); d.ring(8, 10.3, 4.6, 0.7, M[1]); d.ring(7.4, 9.6, 4.6, 0.5, M[3]); d.ball(8, 4.5, 3, 2.8, C.slice(1, 5)); d.th(5.5, 6.5, 10.5, 6.5, 0.6, M[3]); d.dot(7, 3.5, WHITE); },
  scroll(d, C, M, v) {
    d.poly([[3, 4], [13, 4], [13, 12], [3, 12]], PARCH[2]);
    for (const y of [3.6, 12.4]) { d.th(2.5, y, 13.5, y, 1.5, PARCH[1]); d.th(2.5, y - 0.4, 13.5, y - 0.4, 0.6, PARCH[3]); }
    for (let i = 0; i < 3; i++) d.ln(5, 6 + i * 2, 11 - (i === 2 ? 3 : 0), 6 + i * 2, PARCH[0]);
    d.ball(11, 11, 2.4, 2.4, C.slice(1, 5)); if (v) d.th(11, 13, 10, 15, 0.5, C[2]);
  },
  potion(d, C, M, v) {
    if (v === 0) { d.ball(8, 10.5, 5, 4.6, ['#2a3040', '#5a6478', '#9aa8bc', '#dde6f0']); d.ball(8, 11.4, 4.2, 3.4, C.slice(1, 5), false); d.poly([[6.5, 2.5], [9.5, 2.5], [9.5, 6.4], [6.5, 6.4]], '#9aa8bc'); }
    else if (v === 1) { d.poly([[5.5, 4.5], [10.5, 4.5], [11.5, 14.5], [4.5, 14.5]], '#9aa8bc'); d.poly([[5.3, 8], [10.7, 8], [11.2, 14], [4.8, 14]], C[3]); d.poly([[5.3, 8], [7, 8], [6.4, 14], [4.8, 14]], C[4]); }
    else { d.poly([[4, 6], [12, 6], [12, 14.5], [4, 14.5]], '#9aa8bc'); d.poly([[4.6, 9], [11.4, 9], [11.4, 14], [4.6, 14]], C[2]); d.poly([[4.6, 9], [11.4, 9], [11.4, 10], [4.6, 10]], C[4]); d.poly([[6.5, 3], [9.5, 3], [9.5, 6], [6.5, 6]], '#9aa8bc'); }
    d.poly([[6.4, 1.5], [9.6, 1.5], [9.4, 3.6], [6.6, 3.6]], '#8a5a32'); d.dot(6, 9, WHITE); d.dot(10, 12, C[5]);
  },
  feather(d, C) {
    for (let i = 0; i < 10; i++) { const t = i / 9, x = 4 + t * 8, y = 13 - t * 10.5; d.th(x - 2.6 * (1 - t * 0.6), y - 0.8, x + 2.4 * (1 - t * 0.6), y + 0.6, 0.9, C[2 + (i % 2)]); }
    d.th(3, 15, 12.5, 2, 0.45, C[5]); d.th(3, 15, 5, 12, 0.5, '#f4ecd4');
  },
  orb(d, C, M) { d.poly([[4, 13], [12, 13], [11, 15], [5, 15]], M[2]); for (const x of [4.5, 11.5]) d.th(x, 13, x + (x < 8 ? 1 : -1), 9.5, 0.6, M[3]); d.ball(8, 8, 5, 5, C.slice(0, 5)); d.ring(8, 8, 2.4, 0.5, C[5]); d.sparkle(6, 6, 1); },
  bell(d, C, M) { d.poly([[8, 2.5], [11.5, 5], [12.2, 11], [14, 13], [2, 13], [3.8, 11], [4.5, 5]], M[2]); d.poly([[8, 2.5], [6, 4], [5, 11], [3.6, 12.4], [5, 12.4], [6.4, 5]], M[3]); d.ball(8, 14, 1.6, 1.4, M); d.th(6, 2, 10, 2, 0.7, C[3]); d.th(8, 7, 8, 10, 0.5, M[1]); },
  key(d, C, M) { d.ring(5, 5, 3, 1.3, M[2]); d.ball(5, 5, 1.4, 1.4, C.slice(2, 5)); d.th(7, 7, 13, 13, 0.9, M[2]); d.th(7.2, 6.8, 13, 12.6, 0.35, M[3]); d.th(11, 13, 9.5, 14.5, 0.7, M[2]); d.th(13, 11, 14.5, 9.5, 0.7, M[2]); },
  mask(d, C, M, v) {
    d.poly([[2.5, 4], [8, 2.5], [13.5, 4], [12.5, 10], [8, 14.5], [3.5, 10]], C[3]); d.poly([[2.5, 4], [8, 2.5], [8, 14.5], [3.5, 10]], C[4]);
    for (const x of [5.6, 10.4]) d.poly([[x - 1.8, 6.5], [x + 1.8, 6.5], [x + (x < 8 ? 0.6 : -0.6) * 2, 8.6], [x - 0.4, 8.6]], OUT);
    if (v !== 1) { d.th(4.5, 11, 6.5, 12.5, 0.4, C[1]); d.th(11.5, 11, 9.5, 12.5, 0.4, C[1]); } d.th(8, 3, 8, 5.5, 0.5, M[3]);
  },
  coin(d, C, M) { d.ball(8, 8, 6.2, 6.2, M); d.ring(8, 8, 4.8, 0.5, M[1]); d.poly([[8, 4.6], [10.4, 8], [8, 11.4], [5.6, 8]], C[3]); d.poly([[8, 4.6], [8, 11.4], [5.6, 8]], C[4]); d.dot(5, 4.5, WHITE); },
  amulet(d, C, M) { for (let i = 0; i < 9; i++) { const a = Math.PI * (1.05 + i * 0.1125), b = a + 0.1; d.th(8 + Math.cos(a) * 5.6, 7 + Math.sin(a) * 5.4, 8 + Math.cos(b) * 5.6, 7 + Math.sin(b) * 5.4, 0.45, i % 2 ? M[3] : M[1]); } d.poly([[8, 6], [12, 10], [8, 15], [4, 10]], M[2]); d.poly([[8, 7.5], [10.6, 10], [8, 13.4], [5.4, 10]], C[3]); d.poly([[8, 7.5], [8, 13.4], [5.4, 10]], C[4]); },
  tome(d, C, M) { d.poly([[3, 3], [12.5, 2.5], [13, 13.5], [3.5, 14]], C[1]); d.poly([[3, 3], [11.5, 2.6], [12, 12.6], [3.4, 13]], C[2]); d.th(4.4, 3, 4.6, 13, 0.6, C[0]); d.poly([[12, 4], [13.6, 4], [13.8, 13.4], [12.4, 13.4]], PARCH[3]); d.ball(8, 7.5, 2.2, 2.2, M); d.th(6, 11, 10, 11, 0.4, M[3]); },
  hourglass(d, C, M) { for (const y of [2.5, 13.5]) d.th(3.5, y, 12.5, y, 1, M[2]); for (const x of [4, 12]) d.th(x, 2.5, x, 13.5, 0.4, M[1]); d.poly([[5, 3.5], [11, 3.5], [8.6, 8], [11, 12.5], [5, 12.5], [7.4, 8]], '#b0c0d8'); d.poly([[6, 4.2], [10, 4.2], [8, 7.4]], C[3]); d.poly([[5.8, 12.4], [10.2, 12.4], [8, 10.4]], C[3]); d.dot(8, 9, C[4]); },
  candle(d, C, M) { d.poly([[3.5, 13], [12.5, 13], [11, 15], [5, 15]], M[2]); d.poly([[6, 7], [10, 7], [10, 13], [6, 13]], '#f0e6d0'); d.poly([[6, 7], [7.4, 7], [7.4, 13], [6, 13]], WHITE); d.ball(8, 4, 1.8, 2.8, C.slice(2, 6), false); d.dot(8, 5, WHITE); },
};

export function relicPix(id, size) {
  const T = relicTheme(id), d = painter(size), C = RAMPS[T.el].r;
  (RELIC[T.cat] || RELIC.gem)(d, C, T.metal, T.v);
  return d.done();
}

// ───────── achievement badges ─────────
const GLYPH = {
  skull: (d, c, o) => { d.ball(8, 7.2, 3, 2.7, [o, c, c]); d.poly([[6.2, 9], [9.8, 9], [9.4, 11], [6.6, 11]], c); d.dot(6.8, 7, o); d.dot(8.6, 7, o); },
  crown: (d, c) => d.poly([[4.5, 10.5], [4.5, 5.5], [6.2, 7.5], [8, 4.5], [9.8, 7.5], [11.5, 5.5], [11.5, 10.5]], c),
  star: (d, c) => d.poly(Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 1.6 : 3.8; return [8 + Math.cos(a) * r, 8 + Math.sin(a) * r]; }), c),
  swords: (d, c) => { d.th(4.5, 4.5, 11.5, 11.5, 0.6, c); d.th(11.5, 4.5, 4.5, 11.5, 0.6, c); d.th(4, 10, 6, 12, 0.5, c); d.th(12, 10, 10, 12, 0.5, c); },
  shield: (d, c) => d.poly([[5, 4.5], [11, 4.5], [11, 8.5], [8, 12], [5, 8.5]], c),
  chain: (d, c) => { for (const x of [5.5, 8, 10.5]) d.ring(x, 8, 1.6, 0.4, c); },
  tower: (d, c) => { d.poly([[6, 12], [10, 12], [9.4, 5.5], [6.6, 5.5]], c); d.poly([[5.6, 6], [10.4, 6], [8, 3.5]], c); },
  sun: (d, c) => { d.ball(8, 8, 2.2, 2.2, [c, c]); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; d.th(8 + Math.cos(a) * 3, 8 + Math.sin(a) * 3, 8 + Math.cos(a) * 4.2, 8 + Math.sin(a) * 4.2, 0.4, c); } },
  up: (d, c) => { d.poly([[8, 3.8], [11.5, 7.5], [4.5, 7.5]], c); d.poly([[8, 7.6], [11.5, 11.3], [4.5, 11.3]], c); },
  glass: (d, c) => { d.poly([[5, 4], [11, 4], [8.6, 8], [11, 12], [5, 12], [7.4, 8]], c); },
  rune: (d, c) => { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * 4 * Math.PI / 5, b = a + 4 * Math.PI / 5; d.th(8 + Math.cos(a) * 3.6, 8 + Math.sin(a) * 3.6, 8 + Math.cos(b) * 3.6, 8 + Math.sin(b) * 3.6, 0.3, c); } },
  flame: (d, c) => d.poly([[8, 3.5], [10.8, 8], [10, 11.5], [8, 12.5], [6, 11.5], [5.2, 8.5], [7, 9]], c),
};
const ACHV_KEYS = [['skull', /death|die|dead|fall|lose/], ['crown', /boss|king|win|victory|clear|champion|master/], ['star', /perfect|flawless|star|all/],
  ['swords', /parry|duel|fight|kill|hit|strike/], ['shield', /ward|block|reflect|guard|defen/], ['chain', /combo|chain|streak/], ['tower', /floor|tower|climb|run/],
  ['sun', /daily|day|dawn/], ['up', /ascen|level|rank|up/], ['glass', /fast|speed|time|quick/], ['rune', /rune|learn|draw|spell|sigil|codex/], ['flame', /burn|fire|heat/]];

export function achvPix(id, size) {
  const s = String(id).toLowerCase(), h = hashStr(s), d = painter(size);
  const tier = /ascen|master|all|flawless|champion|legend/.test(s) ? CRYSTAL : [GOLD, SILVER, BRONZE][h % 3];
  const glyph = (ACHV_KEYS.find(([, re]) => re.test(s)) || [Object.keys(GLYPH)[(h >>> 5) % 12]])[0];
  const el = EL.find((e) => s.includes(e)), C = el ? RAMPS[el].r : null, shape = (h >>> 9) % 3;
  // ribbon tails
  const rib = C ? C : ['#3a0a1a', '#7a1028', '#c4203a', '#ff4a5a', '#ffa0a0'];
  d.poly([[4, 10], [7, 10], [6, 15.5], [4.5, 14], [3, 15.5]], rib[2]); d.poly([[9, 10], [12, 10], [13, 15.5], [11.5, 14], [10, 15.5]], rib[3]);
  if (shape === 0) { d.ball(8, 7.5, 6.2, 6.2, tier); d.ring(8, 7.5, 4.9, 0.5, tier[1]); }
  else if (shape === 1) { d.poly([[2.5, 1.5], [13.5, 1.5], [13.5, 8], [8, 14], [2.5, 8]], tier[2]); d.poly([[2.5, 1.5], [8, 1.5], [8, 14], [2.5, 8]], tier[3]); }
  else { d.poly(Array.from({ length: 16 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 8, r = i % 2 ? 5.2 : 6.8; return [8 + Math.cos(a) * r, 7.5 + Math.sin(a) * r]; }), tier[2]); d.ball(8, 7.5, 4.6, 4.6, tier); }
  // glyph: dark drop shadow one pixel down, then the light mint on top
  const Cg = C ? C[4] : tier[4], put = (c, dy) => { const q = painter(size); GLYPH[glyph](q, c, OUT); for (let y = size - 1 - dy; y >= 0; y--) for (let x = 0; x < size; x++) { const v = q.p.d[y * size + x]; if (v) d.p.d[(y + dy) * size + x] = v; } };
  put(OUT, Math.max(1, Math.round(size / 24))); put(Cg, 0);
  d.sparkle(4.5, 3.5, 0.8);
  return d.done();
}

// ───────── element emblems ─────────
const EMB = {
  fire: (d, R) => { d.poly([[8, 1.8], [12, 7], [12, 11], [8, 14.2], [4, 11], [4, 7.5], [6, 9], [6.4, 5]], R[3]); d.poly([[8, 6], [10.2, 9.5], [9.6, 12.4], [8, 13.2], [6.4, 12.4], [6, 10]], R[4]); d.poly([[8, 9], [9, 11.5], [8, 12.6], [7, 11.5]], R[5]); },
  ice: (d, R) => { for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; d.th(8 - Math.cos(a) * 5.5, 8 - Math.sin(a) * 5.5, 8 + Math.cos(a) * 5.5, 8 + Math.sin(a) * 5.5, 0.6, R[4]); } for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = 8 + Math.cos(a) * 3.6, y = 8 + Math.sin(a) * 3.6; d.th(x, y, x + Math.cos(a + 0.8) * 1.6, y + Math.sin(a + 0.8) * 1.6, 0.4, R[5]); d.th(x, y, x + Math.cos(a - 0.8) * 1.6, y + Math.sin(a - 0.8) * 1.6, 0.4, R[5]); } d.ball(8, 8, 1.4, 1.4, [R[5], WHITE]); },
  water: (d, R) => { d.poly([[8, 1.8], [11.6, 8], [11.8, 10.4], [10, 13.4], [8, 14.2], [6, 13.4], [4.2, 10.4], [4.4, 8]], R[3]); d.poly([[6.2, 9], [7.2, 9], [7.6, 12], [6.6, 11.6]], R[5]); d.th(5, 11, 11, 11, 0.4, R[2]); },
  wind: (d, R) => { for (const [y, l, r] of [[6, 9, 2.2], [9.5, 11, 2.4], [13, 7, 1.6]]) { const xe = 2.5 + l; d.th(2.5, y, xe, y, 0.55, R[4]); for (let a = -Math.PI; a <= Math.PI / 2; a += 0.15) d.th(xe + Math.cos(a) * r, y - r + Math.sin(a) * r, xe + Math.cos(a) * r, y - r + Math.sin(a) * r, 0.5, R[5]); } },
  earth: (d, R) => { d.poly([[1.5, 13], [6, 4], [8.5, 8], [10.5, 5.5], [14.5, 13]], R[2]); d.poly([[6, 4], [8.5, 8], [7, 9], [5, 7]], R[4]); d.poly([[10.5, 5.5], [14.5, 13], [11, 10]], R[3]); d.th(2, 13, 14, 13, 0.5, R[1]); },
  lightning: (d, R) => d.poly([[10, 1.5], [4.5, 9], [7.8, 9], [5.8, 14.5], [11.5, 6.6], [8.2, 6.6]], R[4]),
  light: (d, R) => { for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, l = i % 2 ? 5.2 : 6.6; d.th(8 + Math.cos(a) * 3, 8 + Math.sin(a) * 3, 8 + Math.cos(a) * l, 8 + Math.sin(a) * l, i % 2 ? 0.4 : 0.6, R[4]); } d.ball(8, 8, 3, 3, R.slice(3, 6)); },
  shadow: (d, R) => { d.ball(8, 8, 5.6, 5.6, R.slice(3, 6)); d.ball(10.2, 6.6, 4.8, 4.8, [R[0], R[1], R[1]], false); d.dot(4.4, 4, R[5]); d.dot(12.5, 12, R[4]); },
  nature: (d, R) => { d.poly([[3, 13], [3.6, 7], [7, 3.4], [13, 2.6], [12.4, 8.4], [9, 12], [5, 12.4]], R[3]); d.poly([[3, 13], [3.6, 7], [7, 3.4], [13, 2.6]], R[4]); d.th(3, 13, 11, 5, 0.45, R[1]); for (const t of [0.35, 0.6]) { const x = 3 + 8 * t, y = 13 - 8 * t; d.th(x, y, x + 2, y + 1.6, 0.3, R[1]); } },
  arcane: (d, R) => { d.ring(8, 8, 5.4, 0.5, R[4]); d.poly(Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 4, r = i % 2 ? 1.5 : 4.4; return [8 + Math.cos(a) * r, 8 + Math.sin(a) * r]; }), R[5]); d.dot(8, 8, R[2]); },
};

export function elPix(el, size) {
  const R = (RAMPS[el] || RAMPS.arcane).r, d = painter(size);
  d.ball(8, 8, 7.4, 7.4, [R[0], R[0], R[1], R[1], R[2]], false);
  d.ring(8, 8, 7, 0.45, R[2]);
  (EMB[el] || EMB.arcane)(d, R);
  return d.done();
}
