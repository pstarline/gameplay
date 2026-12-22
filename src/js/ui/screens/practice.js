// 연습: pick a foe (any of the 12, by floor) and an element, then a practice duel (foe never falls, you never die). Canvas UI.
import { FOES, VIEW_W, VIEW_H } from '../../contract.js';
import { createBackdrop } from './backdrop.js';
import { foeInfo } from '../modes.js';
import { drawFoe } from '../run-map.js';
import { elementTabs } from './parts.js';
import { C, T } from '../cui/theme.js';

export function practiceScene(app, { element } = {}) {
  const list = app.data.elements;
  let el = list.includes(element) ? element : list[0];
  let foe = 'grave_knight';
  const bd = createBackdrop(app, { theme: 'library', element: el, dim: 0.72 });
  const seen = new Set(app.save.data.records.bestFloor ? [1, 2, 3].filter((f) => f <= app.save.data.records.bestFloor).flatMap((f) => FOES[f]) : []);
  return {
    music: 'title',
    render(ctx, t, ui) {
      bd.render(ctx, t);
      const top = ui.header('연습', () => app.scenes.back());
      const X = 8, W = VIEW_W - 16;
      ui.scroll('practice', 0, top, VIEW_W, VIEW_H - top - 40, (y0) => {
        let y = y0;
        ui.text('상대를 골라요. 연습에서는 쓰러지지 않아요.', X, y, { size: T.s, color: C.muted }); y += 14;
        for (const f of [1, 2, 3]) {
          ui.text(`${f}층`, X, y, { size: T.s, color: C.gold }); y += 11;
          const bw = (W - 9) / 4, bh = 52;
          FOES[f].forEach((id, i) => {
            const info = foeInfo(app, id), bx = X + i * (bw + 3), on = foe === id;
            const dim = !seen.has(id) && f > 1;
            ui.button(`pr-foe-${id}`, '', bx, y, bw, bh, () => { foe = id; }, { fill: on ? C.panel3 : C.panel, border: on ? C.gold : info.boss ? C.redD : null, sound: 'ui.select' });
            ctx.save(); ctx.beginPath(); ctx.rect(bx + 1, y + 1, bw - 2, bh - 14); ctx.clip();
            if (dim) ctx.globalAlpha = 0.45;
            drawFoe(app, ui, id, bx + bw / 2, y + bh - 15, t, { scale: 0.36 });
            ctx.restore();
            ui.text(info.name, bx + bw / 2, y + bh - 11, { size: T.xs, align: 'center', small: true, w: bw - 2, maxLines: 1, color: on ? C.gold : C.text });
          });
          y += bh + 6;
        }
        const info = foeInfo(app, foe);
        const line = info.intro || info.title || '';
        const lh = 12 + ui.lineH(T.m) + ui.wrap(line, W - 12, T.xs).length * ui.lineH(T.xs);
        ui.frame(X, y, W, lh, { dark: true });
        ui.text(`${info.name}${info.boss ? ' (보스)' : ''}`, X + 6, y + 5, { size: T.m, bold: true });
        ui.text(line, X + 6, y + 5 + ui.lineH(T.m), { size: T.xs, w: W - 12, color: C.muted, small: true });
        y += lh + 6;
        ui.text('속성', X, y, { size: T.s, color: C.gold }); y += 11;
        y += elementTabs(app, ui, X, y, W - 3, el, (id) => { el = id; bd.element = id; });
        return y - y0 + 6;
      });
      ui.button('b-start-practice', '연습 시작', X, VIEW_H - 34, W, 28, () => app.go('duel', { mode: 'practice', element: el, foe, easy: !!app.save.data.easy }), { kind: 'primary' });
    },
  };
}
