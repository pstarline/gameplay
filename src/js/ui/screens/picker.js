// Element picker (속성 고르기 / 속성 바꾸기): 10 element tabs in a grid, the selected element's
// rule and starting runes, and 이 속성으로 정하기. Canvas UI.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { createBackdrop } from './backdrop.js';
import { elementTabs, elementDetails } from './parts.js';
import { C, T } from '../cui/theme.js';

export function pickerScene(app, { select = 'fire' } = {}) {
  const list = app.data.elements;
  let cur = list.includes(select) ? select : list[0];
  const bd = createBackdrop(app, { theme: 'library', element: cur, dim: 0.7 });
  const quizTop = app.save.data.quiz && app.save.data.quiz.top;
  const choose = (id) => { cur = id; bd.element = id; app.ui.scrollTo('picker', 0); };
  const start = () => {
    app.save.data.lastElement = cur; app.save.flush();
    if (!app.save.data.tutorialDone) app.go('duel', { mode: 'tutorial', element: cur }); else app.go('title');
  };
  return {
    music: 'title',
    render(ctx, t, ui) {
      bd.render(ctx, t);
      let y = ui.header('속성 고르기', () => app.scenes.back());
      const X = 8, W = VIEW_W - 16;
      y += elementTabs(app, ui, X, y, W, cur, choose, { mark: quizTop }) + 6;
      ui.scroll('picker', 0, y, VIEW_W, VIEW_H - y - 40, (top) => {
        let yy = top;
        const e = app.element(cur), c = ui.elColors(cur);
        ui.frame(X, yy, 52, 52, { border: c.main });
        ui.img(ui.portraitOf(cur, 48), X + 2, yy + 2, 48, 48);
        ui.text(e.name, X + 60, yy + 6, { size: T.xl, bold: true, color: c.light || c.main });
        if (e.style) ui.text(e.style, X + 60, yy + 22, { size: T.s, color: c.main });
        if (cur === quizTop) ui.text('성향 테스트 추천', X + 60, yy + 34, { size: T.xs, color: C.gold, small: true });
        yy += 58;
        yy += elementDetails(app, ui, cur, X, yy, W - 4);
        return yy - top + 4;
      });
      ui.button('b-start-el', '이 속성으로 정하기', X, VIEW_H - 34, W, 28, start, { kind: 'primary' });
    },
  };
}
