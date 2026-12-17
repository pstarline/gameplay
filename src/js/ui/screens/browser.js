// Element browser: all 10 elements with portrait, rule, matchups and all 8 spells
// (icon, name, kind, ink cost, full description). Shapes not known at the start show "판 중 습득".
import { ELEMENTS, START_SHAPES } from '../../legacy-contract.js';
import { h, btn, clear } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { KIND_NAME, SHAPE_NAME } from '../text.js';

export function spellRow(app, sp, { locked = false, level = 0, seen = true } = {}) {
  return h(`div.spell-row.frame.dark${locked ? '.locked' : ''}`, { dataset: { spell: sp.id } },
    h('div.spell-ic', app.icon('spell', sp.id, 16, 'icon spell-icon'), app.icon('shape', sp.shape, 16, 'icon shape-icon')),
    h('div.grow',
      h('div.spell-top',
        h('b.spell-name', seen ? sp.name : '???'),
        h('span.tag', KIND_NAME[sp.kind] || sp.kind),
        h('span.tag.shape-tag', SHAPE_NAME[sp.shape] || sp.shape),
        sp.cost != null ? h('span.tag.ink-tag', `잉크 ${sp.cost}`) : null,
        level ? h('span.tag.el', `강화 ${level}`) : null,
        locked ? h('span.tag.lock-tag', '판 중 습득') : null),
      h('p.spell-desc', seen ? sp.desc : '아직 써 보지 못한 마법이에요.')));
}

export function browserScene(app, { select = 'fire', pick = false } = {}) {
  let cur = ELEMENTS.includes(select) ? select : 'fire';
  const bd = createBackdrop(app, { theme: 'library', element: cur, dim: 0.6 });
  const rec = app.save.data.quiz && app.save.data.quiz.top;
  const tabs = h('div.el-tabs', { role: 'tablist' });
  const detail = h('div.el-detail');
  const startBtn = pick ? btn('이 속성으로 시작', () => start(), { kind: 'primary', cls: 'b-start-el' }) : null;

  ELEMENTS.forEach((id) => {
    const e = app.element(id);
    const t = btn(h('span.tab-inner', app.icon('element', id, 16, 'icon tab-icon'), h('span.tab-name', e.name)), () => choose(id),
      { cls: `el-tab${id === rec ? ' rec' : ''}`, sound: 'ui.select', attrs: { role: 'tab', 'data-el': id } });
    app.tint(t, id);
    tabs.appendChild(t);
  });

  function start() {
    app.save.data.lastElement = cur; app.save.flush();
    if (!app.save.data.tutorialDone) app.scenes.go('practice', { element: cur, tutorial: true, thenRun: true });
    else app.startRun({ element: cur });
  }

  function choose(id) {
    cur = id; bd.element = id;
    for (const t of tabs.children) t.classList.toggle('on', t.dataset.el === id);
    const e = app.element(id);
    const strong = (e.strong || []).map((s) => app.element(s)).filter(Boolean).map((x) => x.name).join(', ');
    app.tint(el, id);
    clear(detail).append(
      h('div.el-card.frame.el',
        h('div.el-card-top',
          h('div.portrait-frame.frame.dark', app.portrait(id, 48, 'icon portrait')),
          h('div.grow',
            h('h3.el-name', e.name, id === rec ? h('span.tag.el.rec-tag', '추천') : null),
            h('div.tag', e.style))),
        h('div.scroll.el-card-body',
          h('div.rule-name.gold', `고유 규칙 · ${e.rule}`),
          h('p.rule-desc', e.ruleDesc),
          strong ? h('p.small', h('span.muted', '강한 상대 '), strong) : null,
          e.weakness ? h('p.small', h('span.muted', '약점 '), e.weakness) : null),
        h('div.row.el-card-btns',
          btn('연습해 보기', () => app.scenes.push('practice', { element: id }), { cls: 'grow b-practice' }))),
      h('div.scroll.spell-list', app.spellsOf(id).map((sp) => spellRow(app, sp, { locked: !START_SHAPES.includes(sp.shape) }))));
    const on = tabs.querySelector('.on');
    if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  const el = h('div.browser',
    h('div.title-bar',
      btn('뒤로', () => app.scenes.back(), { kind: 'ghost', cls: 'back-btn b-back', sound: '' }),
      h('h2', pick ? '속성 고르기' : '속성 둘러보기'), startBtn),
    tabs, detail);
  choose(cur);

  return {
    el, music: 'title',
    render(ctx, t) { bd.render(ctx, t); },
  };
}
