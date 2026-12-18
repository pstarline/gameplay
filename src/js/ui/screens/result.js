// Element reveal after the quiz: portrait, element name, reason line from the deciding answers, rule,
// the four starting runes with their spells; buttons 결투 시작 / 다른 속성 / 다시 테스트.
import { START_SHAPES } from '../../contract.js';
import { h, btn } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { SHAPE_GLYPH, josa } from '../text.js';

export function reasonLine(reasons, e) {
  const rs = [...new Set((reasons || []).filter(Boolean))].slice(0, 2);
  if (!rs.length) return e.blurb || `${josa(e.style || e.name, '을/를')} 즐기는 당신에게 어울리는 속성이에요.`;
  const clean = rs.map((r) => String(r).trim().replace(/[.。!?]+$/, ''));
  if (clean.every((r) => r.endsWith('당신'))) return `${clean.join(', ')}. 그런 당신에게는 ${e.name}의 마법이 어울려요.`;
  const quoted = clean.map((r) => `‘${r}’`).join(', ');
  return `${quoted}${rs.length > 1 ? ' 같은' : '라는'} 선택이 ${e.name} 속성을 가리켰어요.`;
}

/** Rule box + the four starting runes of an element (shared with the picker). */
export function elementDetails(app, elId) {
  const e = app.element(elId);
  return [
    h('div.rule-box.frame.dark', h('div.rule-name', h('span.gold', `고유 규칙 · ${e.ruleName}`)), h('p.rule-desc.small', e.ruleDesc)),
    h('div.sig-head.small.muted', '처음 쓰는 룬 4가지'),
    h('div.sig-list', START_SHAPES.map((shape) => {
      const sp = app.data.spell(elId, shape);
      return h('div.sig.frame.dark', { dataset: { shape } },
        app.icon('shape', shape, 16, 'icon sig-icon'),
        h('div.grow', h('div.sig-name', h('span', sp.name), h('span.tag', `${SHAPE_GLYPH[shape]} ${sp.roleName}`)),
          sp.desc ? h('p.sig-desc.small', sp.desc) : null));
    })),
  ];
}

export function resultScene(app, { result }) {
  const elId = result.top;
  const e = app.element(elId);
  const runner = app.element(result.runnerUp);
  const bd = createBackdrop(app, { theme: 'tower', element: elId, dim: 0.65 });
  // first launch: the tutorial next; later: back home with the new element
  const start = () => {
    app.save.data.lastElement = elId; app.save.flush();
    if (!app.save.data.tutorialDone) app.go('duel', { mode: 'tutorial', element: elId });
    else app.go('title');
  };

  const el = app.tint(h('div.result',
    h('div.scroll.result-scroll',
      h('div.result-hero.reveal-1',
        h('div.result-kicker.small', '당신에게 어울리는 속성은'),
        h('div.portrait-frame.frame.el', app.portrait(elId, 64, 'icon portrait big')),
        h('h2.result-name.reveal-2', e.name),
        e.style ? h('div.tag.el.reveal-2', e.style) : null),
      h('div.result-info.reveal-3',
        h('p.result-reason', reasonLine(result.reasons, e)),
        ...elementDetails(app, elId),
        runner ? h('p.runner.small', h('span.muted', '2순위 '), h('b', runner.name)) : null)),
    h('div.result-btns',
      btn(app.save.data.tutorialDone ? '이 속성으로 정하기' : '이 속성으로 훈련 시작', start, { kind: 'primary', cls: 'b-start-el' }),
      h('div.row',
        btn('다른 속성', () => app.scenes.push('picker', { select: elId }), { cls: 'grow b-pick' }),
        btn('다시 테스트', () => app.scenes.replace('quiz'), { cls: 'grow b-retry' })))), elId);

  return {
    el, music: 'title',
    enter() { app.audio.play('ui.reveal'); },
    render(ctx, t) { bd.render(ctx, t); },
  };
}
