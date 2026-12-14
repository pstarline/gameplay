// End-of-run results (death / victory): stats, new records, codex progress, next actions.
import { h, btn, fmtTime } from '../dom.js';
import { createBackdrop } from './backdrop.js';

export function resultsScene(app, { won, stats = {}, element, before = {} }) {
  const e = app.element(element);
  const bd = createBackdrop(app, { theme: won ? 'tower' : 'crypt', element, dim: won ? 0.45 : 0.7 });
  const rec = app.save.data.records;
  const acc = stats.accuracy != null ? (stats.accuracy > 1 ? stats.accuracy / 100 : stats.accuracy) : null;
  const isNew = {
    combo: (stats.bestCombo || 0) > (before.bestCombo || 0),
    floor: (stats.floor || 0) > (before.bestFloor || 0),
    time: won && stats.time && (!before.bestTime || stats.time < before.bestTime),
    acc: acc != null && acc > (before.bestAccuracy || 0),
  };
  const stat = (label, value, nw) => h(`div.stat.frame.dark${nw ? '.new' : ''}`, h('span.stat-l.small', label), h('b.stat-v', value), nw ? h('span.new-tag', '신기록') : null);
  const codex = app.save.data.codex;
  const total = (app.DATA.SPELLS || []).length;
  const el = app.tint(h(`div.results.${won ? 'won' : 'lost'}`,
    h('div.results-head',
      h('div.portrait-frame.frame.el', app.portrait(element, 48, 'icon portrait')),
      h('div.grow',
        h('div.small.muted', won ? '별의 탑 꼭대기에서' : `${stats.floor || 1}층에서`),
        h('h2.results-title', won ? '탑을 정복했어요!' : '쓰러지고 말았어요'),
        h('p.small', won ? `${e ? e.name : ''} 속성의 마법으로 별을 삼킨 자를 물리쳤어요.` : '룬을 더 또박또박 그리면 더 강한 마법이 나와요. 다시 도전해 볼까요?'))),
    h('div.scroll.results-body',
      h('div.stats',
        stat('플레이 시간', fmtTime(stats.time), isNew.time),
        stat('정확도', acc != null ? `${Math.round(acc * 100)}%` : '-', isNew.acc),
        stat('완벽 판정', `${stats.perfect || 0}회`),
        stat('클리어한 방', `${stats.rooms || 0}개`, isNew.floor),
        stat('최고 콤보', `${stats.bestCombo || 0}`, isNew.combo),
        stat('처치', `${stats.kills || 0}마리`)),
      h('p.small.muted.results-codex', `도감 · 마법 ${codex.spells.length}/${total} · 만난 적 ${codex.enemies.length} · 지금까지 ${rec.runs}번 도전, ${rec.wins}번 정복`)),
    h('div.row.results-btns',
      btn('타이틀로', () => app.scenes.go('title'), { kind: 'ghost', cls: 'b-title', sound: 'ui.back' }),
      btn('도감 보기', () => app.scenes.push('codex'), { cls: 'b-codex' }),
      btn('다른 속성으로', () => app.scenes.go('browser', { pick: true, select: element }), { cls: 'b-other' }),
      btn('다시 도전', () => app.startRun({ element }), { kind: 'primary', cls: 'b-retry' }))), element);
  return {
    el, music: null,
    render(ctx, t) { bd.render(ctx, t); },
    back() { app.audio.play('ui.back'); app.scenes.go('title'); return true; },
  };
}
