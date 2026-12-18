// STUB — stands in for src/js/art (art team) when the real module fails to import (or ?stub=art);
// its duel functions also fill in any the real art lacks (ui/modules.js patchArt).
// Implements the Art API from src/js/contract.js with simple procedural pixels.
import { drawArena, drawFoe, foeSize, drawHands, padArt } from './stub-art-duel.js';

const PAL = {
  fire: ['#e8562a', '#ffb066', '#7a1f14', '#ffe08a'], ice: ['#5cc8f0', '#c8f4ff', '#1f4f8a', '#e8fcff'],
  water: ['#3a7ee8', '#8cc4ff', '#183a7a', '#c8e8ff'], wind: ['#7ee0b0', '#d0ffe8', '#2a7a5a', '#f0fff8'],
  earth: ['#b08850', '#e8c890', '#5a3a1a', '#f8e0b0'], lightning: ['#f0d830', '#fff8a0', '#8a6a10', '#ffffe0'],
  light: ['#fff0a0', '#ffffff', '#c0a040', '#fffff0'], shadow: ['#7a4ab0', '#b890e8', '#2a1440', '#d8c0ff'],
  nature: ['#5ab040', '#a8e870', '#24501a', '#e0ffc0'], arcane: ['#e060d0', '#ffa8f0', '#6a1a70', '#ffd8fa'],
};
const palette = (el) => {
  const p = PAL[el] || ['#a0a0c0', '#e0e0ff', '#404060', '#ffffff'];
  return { main: p[0], light: p[1], dark: p[2], glow: p[3] };
};
function cv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function px(g, x, y, w, h, c) { g.fillStyle = c; g.fillRect(x, y, w, h); }

// 16×20 wizard as a char map: o outline, r robe, l light, d dark, s skin, h hat band, e eye, t staff, g gem
const WIZ = [
  '......o.........', '.....oro........', '....orrlo.......', '...orrrrlo......', '..orrrrrrro.....',
  '.ohhhhhhhhho..g.', '..osssssso...ogo', '..oseesseo...ot.', '..osssssso...ot.', '...oooooo....ot.',
  '..orrrlrrro..ot.', '.orrrrlrrrro.ot.', '.orrdrlrdrrooot.', '.osrrrlrrrsoot..', '..orrrlrrro..t..',
  '..orrrrrrro..t..', '.orrrrrrrrro.t..', '.orrdrrrdrro.t..', '..ooo..ooo...t..', '................',
];
function wizard(el, flip) {
  const p = palette(el); const c = cv(16, 20); const g = c.getContext('2d');
  const col = { o: '#140c1c', r: p.main, l: p.light, d: p.dark, s: '#f0c8a0', h: p.dark, e: '#140c1c', t: '#8a5a30', g: p.glow };
  WIZ.forEach((row, y) => [...row].forEach((ch, x) => { if (col[ch]) px(g, flip ? 15 - x : x, y, 1, 1, col[ch]); }));
  return c;
}
const wizCache = new Map();

function drawShape(g, shape, s, color, lw) {
  g.strokeStyle = color; g.lineWidth = lw; g.lineJoin = 'miter'; g.lineCap = 'square';
  const m = s * 0.22, a = m, b = s - m, c = s / 2;
  g.beginPath();
  switch (shape) {
    case 'flick': g.moveTo(c - s * 0.1, b); g.lineTo(c + s * 0.1, a); break;
    case 'line': g.moveTo(a, b); g.lineTo(b, a); break;
    case 'circle': g.arc(c, c, (b - a) / 2, 0, Math.PI * 2); break;
    case 'zig': g.moveTo(c + s * 0.15, a); g.lineTo(c - s * 0.15, c); g.lineTo(c + s * 0.15, c); g.lineTo(c - s * 0.15, b); break;
    case 'vee': g.moveTo(a, a); g.lineTo(c, b); g.lineTo(b, a); break;
    case 'spear': g.moveTo(c, b); g.lineTo(c, a + s * 0.18); g.arc(c, a + s * 0.09, s * 0.09, Math.PI / 2, Math.PI * 2.5); break;
    case 'spiral': for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 4; const r = (b - a) / 2 * (i / 40); const x = c + Math.cos(t) * r, y = c + Math.sin(t) * r; i ? g.lineTo(x, y) : g.moveTo(x, y); } break;
    case 'star': for (let i = 0; i <= 5; i++) { const t = -Math.PI / 2 + i * Math.PI * 4 / 5; const x = c + Math.cos(t) * (b - a) / 2, y = c + Math.sin(t) * (b - a) / 2; i ? g.lineTo(x, y) : g.moveTo(x, y); } break;
    default: g.arc(c, c, (b - a) / 4, 0, Math.PI * 2);
  }
  g.stroke();
}

function icon(kind, id, size = 16) {
  const c = cv(size, size); const g = c.getContext('2d');
  const [el, shape] = String(id).includes('.') ? String(id).split('.') : [kind === 'element' ? id : 'arcane', id];
  const p = palette(el);
  px(g, 1, 0, size - 2, size, '#140c1c'); px(g, 0, 1, size, size - 2, '#140c1c');
  px(g, 1, 1, size - 2, size - 2, kind === 'element' ? p.dark : '#2a1d3d');
  if (kind === 'element') {
    const s = size; g.fillStyle = p.main; g.beginPath(); g.moveTo(s / 2, 3); g.lineTo(s - 4, s / 2); g.lineTo(s / 2, s - 3); g.lineTo(4, s / 2); g.fill();
    px(g, Math.floor(s / 2) - 1, Math.floor(s / 2) - 2, 2, 2, p.glow);
  } else if (kind === 'spell' || kind === 'shape') {
    drawShape(g, shape, size, kind === 'spell' ? p.light : '#f4eee0', Math.max(1, Math.round(size / 10)));
  } else {
    g.fillStyle = kind === 'enemy' ? '#e04a4a' : '#f6c84c'; g.fillRect(size / 4, size / 4, size / 2, size / 2);
  }
  return c;
}

export async function loadArt() {
  return {
    drawArena,
    drawFoe,
    foeSize,
    drawHands(ctx, element, anim, t, rect) { drawHands(ctx, element, anim, t, rect, palette(element)); },
    padArt,
    has() { return true; },
    vfx(key) {
      const el = String(key).split('.')[0]; const p = palette(el);
      return { draw(ctx, fx, t) {
        const a = Math.max(0, Math.min(1, fx.life == null ? 1 : fx.life));
        ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = p.light;
        const r = Math.max(2, (fx.radius || 4) * (fx.scale || 1)); ctx.fillRect(Math.round(fx.x - r / 2), Math.round(fx.y - r / 2), r, r);
        ctx.restore();
      } };
    },
    icon,
    portrait(el, size = 48) {
      const c = cv(size, size); const g = c.getContext('2d'); const p = palette(el);
      g.fillStyle = p.dark; g.fillRect(0, 0, size, size);
      g.fillStyle = p.main; g.globalAlpha = 0.35; g.fillRect(0, size * 0.7, size, size * 0.3); g.globalAlpha = 1;
      const k = Math.max(1, Math.floor(size / 22));
      g.imageSmoothingEnabled = false; g.drawImage(wizard(el), Math.round((size - 16 * k) / 2), size - 20 * k - 1, 16 * k, 20 * k);
      return c;
    },
    palette,
    logo(scale = 1) {
      const c = cv(32 * scale, 32 * scale); const g = c.getContext('2d'); g.scale(scale, scale);
      g.fillStyle = '#f6c84c'; g.beginPath(); g.moveTo(16, 2); g.lineTo(30, 16); g.lineTo(16, 30); g.lineTo(2, 16); g.fill();
      g.fillStyle = '#2a1d3d'; g.fillRect(10, 10, 12, 12); drawShape(g, 'star', 32, '#f6c84c', 2);
      return c;
    },
  };
}
