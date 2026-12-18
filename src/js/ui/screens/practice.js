// 연습: pick a foe (any of the 12, by floor) and an element, then a practice duel (foe never falls, you never die).
import { FOES } from '../../contract.js';
import { h, btn } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { foeInfo } from '../modes.js';
import { foePortrait } from '../run-map.js';

export function practiceScene(app, { element } = {}) {
  const list = app.data.elements;
  let el = list.includes(element) ? element : list[0];
  let foe = 'grave_knight';
  const bd = createBackdrop(app, { theme: 'library', element: el, dim: 0.72 });
  const seen = new Set(app.save.data.records.bestFloor ? [1, 2, 3].filter((f) => f <= app.save.data.records.bestFloor).flatMap((f) => FOES[f]) : []);
  const foeName = h('b.pr-foe-name');
  const foeLine = h('p.small.muted.pr-foe-line');

  const foeBtns = [1, 2, 3].map((f) => h('div.pr-floor',
    h('div.small.gold', `${f}층`),
    h('div.pr-foes', FOES[f].map((id) => {
      const info = foeInfo(app, id);
      const p = foePortrait(app, id, { w: 40, h: 44, scale: 0.36 });
      const b = btn(h('span.pr-foe-in', p, h('span.pr-foe-n', info.name)), () => pickFoe(id), { cls: `pr-foe${info.boss ? ' boss' : ''}`, sound: 'ui.select', attrs: { 'data-foe': id } });
      if (!seen.has(id) && f > 1) b.classList.add('unseen');
      return b;
    }))));
  const elTabs = h('div.el-grid.pr-els', list.map((id) => {
    const e = app.element(id);
    const b = btn(h('span.el-tab-in', app.icon('element', id, 16, 'icon'), h('span.el-tab-name', e.name)), () => pickEl(id),
      { cls: 'el-tab', sound: 'ui.select', attrs: { 'data-el': id } });
    return app.tint(b, id);
  }));
  function pickFoe(id) {
    foe = id;
    const info = foeInfo(app, id);
    foeName.textContent = `${info.name}${info.boss ? ' (보스)' : ''}`; foeLine.textContent = info.intro || info.title;
    view.querySelectorAll('.pr-foe').forEach((b) => b.classList.toggle('on', b.dataset.foe === id));
  }
  function pickEl(id) {
    el = id; bd.element = id;
    elTabs.querySelectorAll('.el-tab').forEach((b) => { const on = b.dataset.el === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    app.tint(view, id);
  }
  const view = h('div.practice',
    h('div.title-bar', btn('뒤로', () => app.scenes.back(), { kind: 'ghost', cls: 'back-btn b-back', sound: '' }), h('h2', '연습')),
    h('div.scroll.pr-scroll',
      h('div.small.muted', '상대를 골라요. 연습에서는 쓰러지지 않아요.'),
      foeBtns,
      h('div.pr-sel.frame.dark', foeName, foeLine),
      h('div.small.gold', '속성'),
      elTabs),
    btn('연습 시작', () => app.go('duel', { mode: 'practice', element: el, foe, easy: !!app.save.data.easy }), { kind: 'primary', cls: 'b-start-practice' }));
  pickFoe(foe); pickEl(el);
  return { el: view, music: 'title', render(ctx, t) { bd.render(ctx, t); } };
}
