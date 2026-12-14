// Quiz result reveal: portrait, element name, reason line from the deciding answers, rule,
// 3 signature spells, runner-up; buttons 이 속성으로 시작 / 다른 속성 둘러보기 / 다시 테스트.
import { h, btn } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { KIND_NAME, josa } from '../text.js';

const SIGNATURE = ['tri', 'spiral', 'star'];

export function reasonLine(reasons, e) {
  const rs = [...new Set((reasons || []).filter(Boolean))].slice(0, 2);
  if (!rs.length) return `${josa(e.style || e.name, '을/를')} 즐기는 당신에게 어울리는 속성이에요.`;
  const clean = rs.map((r) => String(r).trim().replace(/[.。!?]+$/, ''));
  // design's reasons read like "문을 부수고 들어가는 당신" → "A, B. 그런 당신에게는 …"
  if (clean.every((r) => r.endsWith('당신'))) return `${clean.join(', ')}. 그런 당신에게는 ${e.name}의 마법이 어울려요.`;
  const quoted = clean.map((r) => `‘${r}’`).join(', ');
  return `${quoted}${rs.length > 1 ? ' 같은' : '라는'} 선택이 ${e.name} 속성을 가리켰어요.`;
}

export function resultScene(app, { result }) {
  const elId = result.top;
  const e = app.element(elId);
  const runner = app.element(result.runnerUp);
  const bd = createBackdrop(app, { theme: 'tower', element: elId, dim: 0.5 });
  const spells = app.spellsOf(elId);
  const sig = (e.signature || SIGNATURE).map((s) => spells.find((sp) => sp.shape === s || sp.id === s)).filter(Boolean).slice(0, 3);

  const start = () => {
    app.save.data.lastElement = elId; app.save.flush();
    if (!app.save.data.tutorialDone) app.scenes.go('practice', { element: elId, tutorial: true, thenRun: true });
    else app.startRun({ element: elId });
  };

  const el = app.tint(h('div.result',
    h('div.result-hero.reveal-1',
      h('div.portrait-frame.frame.el', app.portrait(elId, 64, 'icon portrait big')),
      h('div.result-kicker.small.reveal-2', '당신에게 어울리는 속성은'),
      h('h2.result-name.reveal-2', e.name),
      h('div.tag.el.reveal-2', e.style)),
    h('div.result-info.reveal-3',
      h('div.scroll.result-scroll',
        h('p.result-reason', reasonLine(result.reasons, e)),
        h('div.rule-box.frame.dark',
          h('div.rule-name', h('span.gold', `고유 규칙 · ${e.rule}`)),
          h('p.rule-desc', e.ruleDesc)),
        h('div.sig-head.small.muted', '대표 마법'),
        h('div.sig-list', sig.map((sp) => h('div.sig.frame.dark',
          app.icon('spell', sp.id, 16, 'icon sig-icon'),
          h('div.grow', h('div.sig-name', sp.name, h('span.tag', KIND_NAME[sp.kind] || sp.kind)), h('p.sig-desc.small', sp.desc))))),
        runner ? h('div.runner.small', h('span.muted', '2순위 '), h('b', runner.name), h('span.muted', ` · ${runner.style}`),
          btn('살펴보기', () => app.scenes.push('browser', { select: result.runnerUp }), { kind: 'ghost', cls: 'b-runner' })) : null),
      h('div.result-btns',
        btn('이 속성으로 시작', start, { kind: 'primary', cls: 'b-start-el' }),
        h('div.row',
          btn('다른 속성 둘러보기', () => app.scenes.push('browser', { pick: true, select: elId }), { cls: 'grow b-browse' }),
          btn('다시 테스트', () => app.scenes.replace('quiz'), { cls: 'grow b-retry' }))))), elId);

  return {
    el, music: 'title',
    enter() { app.audio.play('ui.reveal'); },
    render(ctx, t) { bd.render(ctx, t); },
  };
}
