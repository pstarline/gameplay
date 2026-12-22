// Shared canvas pieces for menu screens: element tab grid, element rule + starting runes, stat grid.
import { START_SHAPES } from '../../contract.js';
import { SHAPE_GLYPH } from '../text.js';
import { C, T } from '../cui/theme.js';

/** 10 element tabs, 5 per row. Returns height. ids: `el-<id>`. */
export function elementTabs(app, ui, x, y, w, cur, onPick, { mark = null } = {}) {
  const list = app.data.elements, cols = 5, gap = 3;
  const bw = (w - gap * (cols - 1)) / cols, bh = 30;
  list.forEach((id, i) => {
    const bx = x + (i % cols) * (bw + gap), by = y + Math.floor(i / cols) * (bh + gap);
    const c = ui.elColors(id), on = id === cur;
    ui.button(`el-${id}`, '', bx, by, bw, bh, () => onPick(id), { fill: on ? c.dark : C.panel, border: on ? c.main : null, sound: 'ui.select' });
    const dy = ui.pressedId === `el-${id}` ? 1 : 0;
    ui.icon('element', id, bx + bw / 2 - 6, by + 4 + dy, 16, 12);
    ui.text(app.element(id).name, bx + bw / 2, by + 18 + dy, { size: T.xs, align: 'center', small: true, color: on ? c.light || C.text : C.muted });
    if (mark === id) { ui.ctx.fillStyle = C.gold; ui.ctx.fillRect(Math.round(bx + bw - 6), by + 3, 3, 3); }
  });
  return Math.ceil(list.length / cols) * (bh + gap) - gap;
}

/** Element rule box + the four starting runes. Returns height. */
export function elementDetails(app, ui, elId, x, y, w) {
  const e = app.element(elId), c = ui.elColors(elId);
  const top = y;
  const desc = ui.wrap(e.ruleDesc || '', w - 12, T.s);
  const rh = 10 + ui.lineH(T.s) + desc.length * ui.lineH(T.s);
  ui.frame(x, y, w, rh, { dark: true, border: c.dark });
  ui.text(`고유 규칙 · ${e.ruleName}`, x + 6, y + 5, { size: T.s, bold: true, color: C.gold });
  ui.text(e.ruleDesc || '', x + 6, y + 5 + ui.lineH(T.s), { size: T.s, w: w - 12 });
  y += rh + 6;
  ui.text('처음 쓰는 룬 4가지', x + 2, y, { size: T.xs, color: C.muted, small: true });
  y += ui.lineH(T.xs) + 2;
  for (const shape of START_SHAPES) {
    const sp = app.data.spell(elId, shape);
    const dl = sp.desc ? ui.wrap(sp.desc, w - 34, T.xs) : [];
    const h = Math.max(26, 8 + ui.lineH(T.s) + dl.length * ui.lineH(T.xs));
    ui.frame(x, y, w, h, { dark: true });
    ui.icon('shape', shape, x + 5, y + (h - 16) / 2, 16);
    ui.text(sp.name, x + 27, y + 4, { size: T.s, bold: true });
    const nw = ui.measure(sp.name, T.s, true);
    ui.text(`${SHAPE_GLYPH[shape]} ${sp.roleName}`, x + 31 + nw, y + 5, { size: T.xs, color: c.light || C.muted, small: true });
    if (sp.desc) ui.text(sp.desc, x + 27, y + 4 + ui.lineH(T.s), { size: T.xs, w: w - 34, color: C.muted, small: true });
    y += h + 3;
  }
  return y - top;
}

/** Grid of stat tiles: items [[label, value]], cols 2 or 3. Returns height. */
export function statGrid(ui, items, x, y, w, cols = 3) {
  const gap = 3, bw = (w - gap * (cols - 1)) / cols, bh = 26;
  items.forEach(([label, value], i) => {
    const bx = x + (i % cols) * (bw + gap), by = y + Math.floor(i / cols) * (bh + gap);
    ui.frame(bx, by, bw, bh, { dark: true });
    ui.text(label, bx + bw / 2, by + 4, { size: T.xs, align: 'center', color: C.muted, small: true });
    ui.text(value, bx + bw / 2, by + 12, { size: T.m, bold: true, align: 'center' });
  });
  return Math.ceil(items.length / cols) * (bh + gap) - gap;
}
