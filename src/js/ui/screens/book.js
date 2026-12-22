// 마법서 (spellbook): per element, the element rule and all 8 runes — rune glyph and name, spell name, chant,
// description, ink, how to draw, and an animated drawing guide. Runes not known at the start say so. Canvas UI.
import { SHAPES, START_SHAPES, RUNE_NAME, RUNE_HOW, ROLE_OF, ROLE_NAME, VIEW_W, VIEW_H } from '../../contract.js';
import { createBackdrop } from './backdrop.js';
import { runeGuide } from '../rune-guide.js';
import { SHAPE_GLYPH } from '../text.js';
import * as TPL from '../../input/templates.js';
import { C, T } from '../cui/theme.js';

export function bookScene(app, { element } = {}) {
  const list = app.data.elements;
  let cur = list.includes(element) ? element : list[0];
  const bd = createBackdrop(app, { theme: 'library', element: cur, dim: 0.75 });
  const howOf = (TPL.RUNE_GUIDE || {});
  const guides = Object.fromEntries(SHAPES.map((s) => [s, runeGuide(s, { size: 40 })]));
  const choose = (id) => { cur = id; bd.element = id; app.ui.scrollTo('book', 0); };
  return {
    music: 'title',
    render(ctx, t, ui) {
      bd.render(ctx, t);
      let y = ui.header('마법서', () => app.scenes.back());
      const X = 8, W = VIEW_W - 16, bw = (W - 9 * 2) / 10;
      list.forEach((id, i) => {
        const c = ui.elColors(id), on = id === cur, bx = X + i * (bw + 2);
        ui.button(`book-tab-${id}`, '', bx, y, bw, 20, () => choose(id), { fill: on ? c.dark : C.panel, border: on ? c.main : null, sound: 'ui.select' });
        ui.icon('element', id, bx + bw / 2 - 6, y + 4 + (ui.pressedId === `book-tab-${id}` ? 1 : 0), 16, 12);
      });
      y += 24;
      ui.scroll('book', 0, y, VIEW_W, VIEW_H - y - 4, (top) => {
        let yy = top;
        const e = app.element(cur), c = ui.elColors(cur);
        ui.frame(X, yy, 52, 52, { border: c.main });
        ui.img(ui.portraitOf(cur, 48), X + 2, yy + 2, 48, 48);
        ui.text(`${e.name}의 마법서`, X + 58, yy + 2, { size: T.l, bold: true, color: c.light || c.main });
        const rl = ui.wrap(e.ruleDesc || '', W - 70, T.xs);
        const rh = 8 + ui.lineH(T.s) + rl.length * ui.lineH(T.xs);
        ui.frame(X + 58, yy + 16, W - 58, rh, { dark: true });
        ui.text(`고유 규칙 · ${e.ruleName}`, X + 63, yy + 20, { size: T.s, color: C.gold });
        ui.text(e.ruleDesc || '', X + 63, yy + 20 + ui.lineH(T.s), { size: T.xs, w: W - 70, small: true });
        yy += Math.max(56, 20 + rh) + 4;
        SHAPES.forEach((shape, i) => {
          const sp = app.data.spell(cur, shape), start = START_SHAPES.includes(shape);
          const tw = W - 56;
          const parts = [
            sp.chant ? [`“${sp.chant}”`, T.xs, C.gold] : null,
            sp.desc ? [sp.desc, T.xs, C.text] : null,
            [`그리는 법: ${howOf[shape] || RUNE_HOW[shape] || ''}`, T.xs, C.muted],
          ].filter(Boolean);
          const ph = parts.reduce((s, [txt, sz]) => s + ui.wrap(txt, tw, sz).length * ui.lineH(sz), 0);
          const h = Math.max(50, 8 + ui.lineH(T.s) * 2 + ph + 2);
          ui.frame(X, yy, W - 3, h, { dark: true });
          const g = guides[shape]; g.tick(t + i * 0.3); ui.img(g, X + 5, yy + 5, 40, 40);
          let ty = yy + 4;
          ui.text(`${SHAPE_GLYPH[shape] || ''} ${RUNE_NAME[shape] || shape}`, X + 50, ty, { size: T.s, bold: true });
          ui.text(ROLE_NAME[ROLE_OF[shape]] || '', X + W - 8, ty, { size: T.xs, align: 'right', color: c.light || C.muted, small: true });
          ty += ui.lineH(T.s);
          ui.text(`${sp.name}${sp.ink != null ? ` · 잉크 ${sp.ink}` : ''}${start ? '' : ' · 모험에서 배움'}`, X + 50, ty, { size: T.s, color: start ? C.text : C.muted });
          ty += ui.lineH(T.s) + 1;
          for (const [txt, sz, col] of parts) ty += ui.text(txt, X + 50, ty, { size: sz, w: tw, color: col, small: true }).h;
          yy += h + 3;
        });
        return yy - top + 4;
      });
    },
  };
}
