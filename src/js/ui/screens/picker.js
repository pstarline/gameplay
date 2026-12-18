// Element picker (속성 고르기 / 속성 바꾸기): 10 element tabs in a grid, the selected element's
// rule and starting runes, and 이 속성으로 결투.
import { h, btn, clear } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { elementDetails } from './result.js';

export function pickerScene(app, { select = 'fire' } = {}) {
  const list = app.data.elements;
  let cur = list.includes(select) ? select : list[0];
  const bd = createBackdrop(app, { theme: 'library', element: cur, dim: 0.7 });
  const quizTop = app.save.data.quiz && app.save.data.quiz.top;

  const tabs = h('div.el-grid', list.map((id) => {
    const e = app.element(id);
    const b = btn(h('span.el-tab-in', app.icon('element', id, 16, 'icon'), h('span.el-tab-name', e.name)), () => choose(id),
      { cls: 'el-tab', sound: 'ui.select', attrs: { 'data-el': id, 'aria-pressed': 'false' } });
    app.tint(b, id);
    if (id === quizTop) b.appendChild(h('i.rec-dot', { title: '추천' }));
    return b;
  }));
  const detail = h('div.picker-detail');
  const startBtn = btn('이 속성으로 정하기', () => {
    app.save.data.lastElement = cur; app.save.flush();
    if (!app.save.data.tutorialDone) app.go('duel', { mode: 'tutorial', element: cur }); else app.go('title');
  }, { kind: 'primary', cls: 'b-start-el' });

  function choose(id) {
    cur = id; bd.element = id;
    const e = app.element(id);
    tabs.querySelectorAll('.el-tab').forEach((b) => { const on = b.dataset.el === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    clear(detail).append(
      h('div.picker-head', app.portrait(id, 48, 'icon portrait'), h('div.grow', h('h3.picker-name', e.name), e.style ? h('span.tag.el', e.style) : null,
        id === quizTop ? h('span.tag', '성향 테스트 추천') : null)),
      ...elementDetails(app, id));
    app.tint(view, id);
  }

  const view = h('div.picker',
    h('div.title-bar', btn('뒤로', () => app.scenes.back(), { kind: 'ghost', cls: 'back-btn b-back', sound: '' }), h('h2', '속성 고르기')),
    tabs,
    h('div.scroll.picker-scroll', detail),
    h('div.picker-btns', startBtn));
  choose(cur);
  return { el: view, music: 'title', render(ctx, t) { bd.render(ctx, t); } };
}
