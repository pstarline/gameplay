// Canvas UI widgets: pixel frames, buttons, bars, icons, toggles, sliders, segmented choices, headers.
// All coordinates are logical px. Buttons register hits; the pressed one draws sunk.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { C, T } from './theme.js';

const KIND = {
  '': { fill: C.btn, hi: C.btnHi, lo: C.btnLo, text: C.text },
  primary: { fill: C.primary, hi: C.primaryHi, lo: C.primaryLo, text: C.primaryText },
  danger: { fill: C.danger, hi: C.dangerHi, lo: C.dangerLo, text: C.text },
  ghost: { fill: C.panel, hi: C.hi, lo: C.edge, text: C.muted },
  dark: { fill: C.bg2, hi: '#2c2040', lo: C.edge, text: C.text },
};

export function installWidgets(ui, app) {
  const iconCache = new Map();

  /** Notched pixel frame: dark outline, inner top highlight, bottom shade. */
  ui.frame = (x, y, w, h, o = {}) => {
    const g = ui.ctx; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
    const fill = o.fill || (o.dark ? C.bg2 : C.panel), hi = o.hi || (o.dark ? '#2c2040' : C.hi);
    g.fillStyle = o.edge || C.edge;
    g.fillRect(x + 1, y, w - 2, h); g.fillRect(x, y + 1, w, h - 2);
    g.fillStyle = fill; g.fillRect(x + 1, y + 1, w - 2, h - 2);
    if (!o.flat) {
      g.fillStyle = hi; g.fillRect(x + 2, y + 1, w - 4, 1);
      g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(x + 1, y + h - 3, w - 2, 2);
    }
    if (o.border) { // coloured inner rim (gold / element / rarity)
      g.fillStyle = o.border;
      g.fillRect(x + 2, y + 1, w - 4, 1); g.fillRect(x + 2, y + h - 2, w - 4, 1);
      g.fillRect(x + 1, y + 2, 1, h - 4); g.fillRect(x + w - 2, y + 2, 1, h - 4);
    }
  };

  /** Pixel button. label may be a string; o: kind, sub, disabled, icon (canvas), size, color, accent, sound, selected. */
  ui.button = (id, label, x, y, w, h, onClick, o = {}) => {
    const k = KIND[o.kind || ''] || KIND[''];
    const down = ui.pressedId === id && !o.disabled;
    const yy = y + (down ? 1 : 0);
    const fill = o.disabled ? C.panel2 : o.fill || (down ? shade(o.accent ? o.accent : k.fill) : (o.kind ? k.fill : o.accent ? mix(k.fill, o.accent) : k.fill));
    ui.frame(x, yy, w, h - (down ? 1 : 0), { fill, hi: o.disabled ? C.panel3 : k.hi, border: o.selected ? C.focus : o.border });
    if (o.accent && !o.kind) { ui.ctx.fillStyle = o.accent; ui.ctx.fillRect(Math.round(x) + 1, Math.round(yy) + 2, 2, Math.round(h) - 5); }
    const tc = o.disabled ? C.dim : o.color || k.text;
    const size = o.size || T.m;
    const sub = o.sub;
    let ix = 0;
    if (o.icon) {
      const s = o.iconSize || 12;
      const lw = label ? ui.measure(label, size, o.bold !== false) : 0;
      const ox = o.align === 'left' ? x + 7 : x + w / 2 - (lw + s + 3) / 2;
      ui.img(o.icon, ox, yy + (h - s) / 2 - (sub ? 3 : 0), s, s);
      ix = s + 3;
    }
    const subH = sub ? ui.lineH(T.xs) : 0;
    const lh = ui.lineH(size);
    const ty = yy + (h - lh - subH) / 2 - 1;
    const shadow = o.kind === 'primary' ? null : C.edge;
    if (o.align === 'left') {
      ui.text(label, x + 7 + ix, ty, { size, color: tc, bold: o.bold !== false, shadow });
      if (sub) ui.text(sub, x + 7 + ix, ty + lh, { size: T.xs, color: o.kind === 'primary' ? '#5a3a10' : C.muted, shadow, small: true });
    } else {
      ui.text(label, x + w / 2 + ix / 2, ty, { size, color: tc, bold: o.bold !== false, align: 'center', shadow });
      if (sub) ui.text(sub, x + w / 2, ty + lh, { size: T.xs, color: o.kind === 'primary' ? '#5a3a10' : C.muted, align: 'center', shadow, small: true, w: w - 8, maxLines: 1 });
    }
    ui.hit(id, x, y, w, h, o.disabled ? (o.onDisabled || null) : onClick, { sound: o.sound });
  };

  /** Small round-ish icon button (pause, back, close). glyph: '<' | 'x' | '||' | '?' or text. */
  ui.iconButton = (id, glyph, x, y, onClick, o = {}) => {
    const s = o.size || 16;
    ui.button(id, '', x, y, s, s, onClick, { kind: o.kind || 'dark', sound: o.sound });
    const g = ui.ctx, cx = Math.round(x + s / 2), cy = Math.round(y + s / 2) + (ui.pressedId === id ? 1 : 0);
    g.fillStyle = o.color || C.text;
    if (glyph === '||') { g.fillRect(cx - 3, cy - 3, 2, 6); g.fillRect(cx + 1, cy - 3, 2, 6); }
    else if (glyph === '<') { for (let i = 0; i < 4; i++) g.fillRect(cx - 2 + i, cy - i - 1, 1, 2 * i + 2); }
    else if (glyph === 'x') { for (let i = -3; i <= 3; i++) { g.fillRect(cx + i, cy + i, 1, 1); g.fillRect(cx + i, cy - i, 1, 1); g.fillRect(cx + i - 1, cy + i, 1, 1); g.fillRect(cx + i - 1, cy - i, 1, 1); } }
    else ui.text(glyph, cx, cy - 4, { size: T.s, align: 'center', bold: true });
  };

  /** Draws an art canvas (pixelated). */
  ui.img = (src, x, y, w, h, alpha = 1) => {
    if (!src || !src.width) return;
    const g = ui.ctx;
    if (alpha !== 1) { g.save(); g.globalAlpha *= alpha; }
    g.drawImage(src, Math.round(x), Math.round(y), Math.round(w ?? src.width), Math.round(h ?? src.height));
    if (alpha !== 1) g.restore();
  };
  /** Art icon (cached per kind/id/size). */
  ui.iconOf = (kind, id, size = 16) => {
    const key = `${kind}|${id}|${size}`;
    if (!iconCache.has(key)) {
      let c = null;
      try { c = copy(app.art.icon(kind, id, size)); } catch (e) { console.warn('[ui] icon', kind, id, e); }
      iconCache.set(key, c);
    }
    return iconCache.get(key);
  };
  ui.portraitOf = (el, size = 64) => {
    const key = `portrait|${el}|${size}`;
    if (!iconCache.has(key)) { let c = null; try { c = copy(app.art.portrait(el, size)); } catch (e) { console.warn('[ui] portrait', el, e); } iconCache.set(key, c); }
    return iconCache.get(key);
  };
  ui.icon = (kind, id, x, y, size = 16, draw = size) => ui.img(ui.iconOf(kind, id, size), x, y, draw, draw);

  /** Horizontal bar: back, fill (frac 0..1), optional centred label. */
  ui.bar = (x, y, w, h, frac, color, o = {}) => {
    const g = ui.ctx; x = Math.round(x); y = Math.round(y);
    g.fillStyle = C.edge; g.fillRect(x, y, w, h);
    g.fillStyle = o.back || '#1a1024'; g.fillRect(x + 1, y + 1, w - 2, h - 2);
    const f = Math.max(0, Math.min(1, frac || 0));
    if (f > 0) {
      g.fillStyle = color; g.fillRect(x + 1, y + 1, Math.max(1, Math.round((w - 2) * f)), h - 2);
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 1, y + 1, Math.max(1, Math.round((w - 2) * f)), 1);
    }
    if (o.label) ui.text(o.label, x + w / 2, y + (h - ui.lineH(o.size || T.xs)) / 2 + 0.5, { size: o.size || T.xs, align: 'center', small: true });
  };

  /** Full-screen dim + block (modals). */
  ui.dim = (alpha = 0.72) => { ui.ctx.fillStyle = `rgba(11,6,18,${alpha})`; ui.ctx.fillRect(0, 0, VIEW_W, VIEW_H); ui.block(); };

  /** Screen header: back button + title. Returns the y below it. */
  ui.header = (title, onBack, o = {}) => {
    if (onBack) ui.iconButton('back', '<', 6, 6, onBack, { sound: 'ui.back' });
    ui.text(title, VIEW_W / 2, 9, { size: T.l, bold: true, align: 'center', color: o.color || C.gold });
    return 28;
  };

  /** On/off switch row (o.desc adds a muted description under the label). Returns its height. */
  ui.toggle = (id, label, x, y, w, value, onChange, o = {}) => {
    const dl = o.desc ? ui.wrap(o.desc, w - 44, T.xs) : [];
    const h = o.h || Math.max(20, 8 + ui.lineH(T.s) + dl.length * ui.lineH(T.xs));
    ui.frame(x, y, w, h, { dark: true });
    ui.text(label, x + 6, y + 4, { size: T.s, w: w - 44 });
    if (dl.length) ui.text(o.desc, x + 6, y + 4 + ui.lineH(T.s), { size: T.xs, w: w - 44, color: C.muted, small: true });
    const sx = x + w - 30, sy = y + (h - 10) / 2, g = ui.ctx;
    g.fillStyle = C.edge; g.fillRect(sx, sy, 24, 10);
    g.fillStyle = value ? C.focusD : C.panel2; g.fillRect(sx + 1, sy + 1, 22, 8);
    g.fillStyle = value ? C.focus : C.dim; g.fillRect(value ? sx + 13 : sx + 2, sy + 2, 9, 6);
    ui.hit(id, x, y, w, h, () => onChange(!value), { sound: o.sound || 'ui.select' });
    return h;
  };

  /** 0..1 slider row; drag anywhere on the track. */
  ui.slider = (id, label, x, y, w, value, onChange, o = {}) => {
    const h = o.h || 24, g = ui.ctx;
    ui.frame(x, y, w, h, { dark: true });
    ui.text(label, x + 6, y + 3, { size: T.s });
    ui.text(`${Math.round(value * 100)}%`, x + w - 6, y + 3, { size: T.s, align: 'right', color: C.muted });
    const tx = x + 6, tw = w - 12, ty = y + h - 8;
    g.fillStyle = C.edge; g.fillRect(tx, ty, tw, 4);
    g.fillStyle = C.ink; g.fillRect(tx + 1, ty + 1, Math.round((tw - 2) * value), 2);
    g.fillStyle = C.text; g.fillRect(Math.round(tx + (tw - 4) * value), ty - 2, 4, 8);
    const val = (px) => Math.max(0, Math.min(1, Math.round(((px - tx) / tw) * 20) / 20));
    ui.hit(id, x, y, w, h, null, { onDrag: (px) => onChange(val(px), false), onRelease: (px) => onChange(val(px), true), sound: null });
    return h;
  };

  /** Segmented choice row: options [{ v, label }]. */
  ui.choice = (id, label, x, y, w, options, value, onChange, o = {}) => {
    const h = o.h || 30;
    ui.frame(x, y, w, h, { dark: true });
    ui.text(label, x + 6, y + 3, { size: T.s });
    const bw = (w - 8) / options.length;
    options.forEach((op, i) => {
      ui.button(`${id}-${op.v}`, op.label, x + 4 + i * bw, y + 13, bw - 2, 14, () => onChange(op.v), { size: T.xs, kind: op.v === value ? 'primary' : 'ghost' });
    });
    return h;
  };

  /** Element palette helper. */
  ui.elColors = (el) => { const e = app.element(el); return e ? e.colors : { main: C.gold, light: '#fff0b0', dark: '#6a4a10' }; };
}

function copy(src) {
  if (!src || !src.width) return null;
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const g = c.getContext('2d'); g.imageSmoothingEnabled = false; g.drawImage(src, 0, 0);
  return c;
}
function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function rgb(a) { return `#${a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`; }
function shade(c) { try { return rgb(hex(c).map((v) => v * 0.8)); } catch { return c; } }
function mix(a, b) { try { const x = hex(a), y = hex(b); return rgb(x.map((v, i) => v * 0.75 + y[i] * 0.25)); } catch { return a; } }
