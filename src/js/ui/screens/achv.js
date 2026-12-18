// 업적 / 기록: achievement badges (locked / unlocked, tap for details) and the records (runs, best floor,
// per-element stats, today's daily result).
import { h, btn, clear, fmtTime } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { achievementList } from '../modes.js';
import { todayKey } from '../save.js';

export function achvScene(app, { tab = 'achv' } = {}) {
  const save = app.save, rec = save.data.records;
  const bd = createBackdrop(app, { theme: 'tower', dim: 0.75 });
  const list = achievementList(app);
  const got = list.filter((a) => save.data.achievements[a.id]).length;
  const detail = h('div.achv-detail.frame.dark', h('p.small.muted', '배지를 누르면 자세히 볼 수 있어요.'));
  const body = h('div.scroll.achv-scroll');
  const tabBtns = {
    achv: btn(`업적 ${got}/${list.length}`, () => show('achv'), { cls: 'grow tab-btn t-achv', sound: 'ui.select' }),
    rec: btn('기록', () => show('rec'), { cls: 'grow tab-btn t-rec', sound: 'ui.select' }),
  };
  function badges() {
    return h('div.achv-grid', list.map((a) => {
      const on = !!save.data.achievements[a.id];
      const b = btn(h('span.ab-in', h('span.ab-ic', app.icon('achv', a.id, 24, 'icon')), h('span.ab-name', a.name)),
        () => { clear(detail).append(h('b', a.name), h('p.small', a.desc || ''), h('p.small.muted', on ? '달성했어요!' : '아직 잠겨 있어요.'));
          body.querySelectorAll('.achv-badge').forEach((x) => x.classList.toggle('sel', x === b)); },
        { cls: `achv-badge${on ? ' on' : ' locked'}`, sound: 'ui.select', attrs: { 'data-achv': a.id, 'aria-label': `${a.name}${on ? '' : ' (잠김)'}` } });
      return b;
    }));
  }
  function records() {
    const row = (l, v, cls = '') => h(`div.rec-row${cls}`, h('span.muted', l), h('b', v));
    const d = rec.daily && rec.daily.date === todayKey() ? rec.daily.result : null;
    return h('div.rec',
      h('div.rec-box.frame.dark',
        row('모험', `${rec.runs}회 · 클리어 ${rec.runWins}회`),
        row('최고 층', rec.bestFloor ? `${rec.bestFloor}층` : '-'),
        row('가장 빠른 클리어', rec.bestRunTime ? fmtTime(rec.bestRunTime) : '-'),
        row('열린 승천', `${rec.ascensionUnlocked}단계`),
        row('최고 콤보', `${rec.bestCombo}`),
        row('패링', `${rec.parries}회`),
        row('완벽 반사 · 끊기', `${rec.perfectReflects}회 · ${rec.perfectInterrupts}회`),
        row('모은 유물', `${rec.relicsFound}개`)),
      h('div.small.gold', '오늘의 결투'),
      h('div.rec-box.frame.dark.rec-daily', d ? row('오늘 결과', d.pending ? '도전 중' : d.won ? '정복!' : `${d.floor}층에서 쓰러짐`) : row('오늘 결과', '아직 도전하지 않았어요'),
        row('지금까지', `${rec.dailyPlayed}회 도전 · ${rec.dailyWins}회 정복`)),
      h('div.small.gold', '속성별 기록'),
      h('div.rec-els', app.data.elements.map((id) => {
        const e = app.element(id), p = rec.perElement[id] || { runs: 0, wins: 0, bestFloor: 0 };
        return app.tint(h(`div.rec-el${p.runs ? '' : '.none'}`, { dataset: { el: id } }, app.icon('element', id, 16, 'icon'), h('span.rec-el-n', e.name),
          h('span.small', p.runs ? `${p.runs}회 · 클리어 ${p.wins} · 최고 ${p.bestFloor}층` : '기록 없음')), id);
      })));
  }
  function show(t) {
    tab = t;
    Object.entries(tabBtns).forEach(([k, b]) => { b.classList.toggle('on', k === t); b.setAttribute('aria-pressed', String(k === t)); });
    clear(body).append(...(t === 'achv' ? [badges()] : [records()]));
    detail.hidden = t !== 'achv';
  }
  const view = h('div.achv',
    h('div.title-bar', btn('뒤로', () => app.scenes.back(), { kind: 'ghost', cls: 'back-btn b-back', sound: '' }), h('h2', '업적과 기록')),
    h('div.row.tabs', tabBtns.achv, tabBtns.rec),
    body, detail);
  show(tab);
  return { el: view, music: 'title', render(ctx, t) { bd.render(ctx, t); } };
}
