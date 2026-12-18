// 마법서 (spellbook): per element, the element rule and all 8 runes — rune glyph and name, spell name, chant,
// description, ink, how to draw, and an animated drawing guide. Runes not known at the start say so.
import { SHAPES, START_SHAPES, RUNE_NAME, RUNE_HOW, ROLE_OF, ROLE_NAME } from '../../contract.js';
import { h, btn, clear } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { runeGuide } from '../rune-guide.js';
import { SHAPE_GLYPH } from '../text.js';
import * as TPL from '../../input/templates.js';

export function bookScene(app, { element } = {}) {
  const list = app.data.elements;
  let cur = list.includes(element) ? element : list[0];
  const bd = createBackdrop(app, { theme: 'library', element: cur, dim: 0.75 });
  const guide = (TPL.RUNE_GUIDE || {});
  let guides = [];
  const body = h('div.book-body');
  const tabs = h('div.book-tabs', list.map((id) => {
    const e = app.element(id);
    const b = btn(app.icon('element', id, 16, 'icon'), () => choose(id), { cls: 'book-tab', sound: 'ui.select', attrs: { 'data-el': id, 'aria-label': e.name, title: e.name } });
    return app.tint(b, id);
  }));
  function choose(id) {
    cur = id; bd.element = id;
    const e = app.element(id);
    tabs.querySelectorAll('.book-tab').forEach((b) => { const on = b.dataset.el === id; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    guides = [];
    const cards = SHAPES.map((shape) => {
      const sp = app.data.spell(id, shape);
      const g = runeGuide(shape, { size: 40 });
      guides.push(g);
      const start = START_SHAPES.includes(shape);
      return h('div.book-rune.frame.dark', { dataset: { shape } },
        h('div.br-guide', g),
        h('div.grow.br-text',
          h('div.br-head', h('span.br-glyph', SHAPE_GLYPH[shape] || ''), h('b.br-rune', RUNE_NAME[shape] || shape), h('span.tag', ROLE_NAME[ROLE_OF[shape]] || '')),
          h('div.br-spell', h('b', sp.name), sp.ink != null ? h('span.small.muted', ` · 잉크 ${sp.ink}`) : null, start ? null : h('span.tag.br-learn', '모험에서 배움')),
          sp.chant ? h('i.br-chant.small', `“${sp.chant}”`) : null,
          sp.desc ? h('p.small.br-desc', sp.desc) : null,
          h('p.small.muted.br-how', `그리는 법: ${guide[shape] || RUNE_HOW[shape] || ''}`)));
    });
    clear(body).append(
      h('div.book-head', app.portrait(id, 48, 'icon portrait'), h('div.grow', h('h3.book-name', `${e.name}의 마법서`),
        h('div.rule-box.frame.dark', h('div.rule-name.gold', `고유 규칙 · ${e.ruleName}`), h('p.rule-desc.small', e.ruleDesc)))),
      ...cards);
    app.tint(view, id);
  }
  const view = h('div.book',
    h('div.title-bar', btn('뒤로', () => app.scenes.back(), { kind: 'ghost', cls: 'back-btn b-back', sound: '' }), h('h2', '마법서')),
    tabs,
    h('div.scroll.book-scroll', body));
  choose(cur);
  return {
    el: view, music: 'title',
    render(ctx, t) { bd.render(ctx, t); guides.forEach((g, i) => g.tick(t + i * 0.3)); },
  };
}
