// End of a run (victory: credits-like roll; defeat): floor reached, time, accuracy, best combo, parries,
// relics collected, achievements unlocked; 다시 도전 / 홈. Daily runs show today's result instead of a retry.
import { h, btn, fmtTime } from '../dom.js';
import { createBackdrop } from './backdrop.js';
import { runMap } from '../run-map.js';
import { relicInfo, MODE_NAME } from '../modes.js';

export function summaryScene(app, { summary: s, unlocked = [], newAscension = 0, onRetry }) {
  const won = !!s.won;
  const bd = createBackdrop(app, { theme: won ? 'tower' : 'crypt', element: s.element, dim: won ? 0.55 : 0.78 });
  const e = app.element(s.element);
  const acc = s.accuracy > 1 ? s.accuracy / 100 : s.accuracy || 0;
  const stat = (label, value, cls) => h(`div.stat.frame.dark.${cls}`, h('span.stat-l.small', label), h('b.stat-v', value));
  const relics = (s.relics || []).map((id) => relicInfo(app, id));
  const el = app.tint(h(`div.summary.${won ? 'won' : 'lost'}`,
    h('div.scroll.sum-scroll',
      h('div.sum-hero',
        h('div.sum-kicker.small', `${MODE_NAME[s.mode] || '모험'}${s.easy ? ' · 견습' : ''}${s.ascension ? ` · 승천 ${s.ascension}` : ''}${e ? ` · ${e.name}` : ''}`),
        h('h2.sum-title', won ? '탑 정복!' : s.gaveUp ? '모험을 멈췄어요' : '쓰러졌어요'),
        h('p.small.sum-line', won ? '별을 삼킨 자를 물리치고 탑의 꼭대기에 섰어요.'
          : `${s.floor}층 ${s.duel}번째 결투에서 ${s.gaveUp ? '모험을 멈췄어요' : '쓰러졌어요'}. ${s.mode === 'daily' ? '내일 ' : ''}다시 도전해 봐요!`)),
      runMap({ floor: s.floor, duel: s.duel }, { cleared: won }),
      newAscension ? h('div.sum-asc.frame.gold', `승천 ${newAscension}단계가 열렸어요!`) : null,
      h('div.stats.sum-stats',
        stat('도달한 층', `${s.floor}층`, 's-floor'),
        stat('시간', fmtTime(s.time), 's-time'),
        stat('정확도', `${Math.round(acc * 100)}%`, 's-acc'),
        stat('최고 콤보', `${s.bestCombo || 0}`, 's-combo'),
        stat('패링', `${s.parries || 0}회`, 's-parry'),
        stat('완벽 반사·끊기', `${(s.perfectReflects || 0) + (s.perfectInterrupts || 0)}회`, 's-perfect')),
      h('div.sum-sec',
        h('div.small.gold', `모은 유물 ${relics.length}개`),
        relics.length ? h('div.sum-relics', relics.map((r) => h(`span.sum-relic.r-${r.rarity}`, { title: r.name }, app.icon('relic', r.id, 16, 'icon'))))
          : h('p.small.muted', '이번 모험에서는 유물을 얻지 못했어요.')),
      unlocked.length ? h('div.sum-sec',
        h('div.small.gold', `새 업적 ${unlocked.length}개`),
        h('div.sum-achv', unlocked.map((a) => h('div.sum-achv-row', app.icon('achv', a.id, 16, 'icon'), h('span', a.name))))) : null,
      won ? h('div.credits.small', ['룬 캐스터', '기획·전투·그림·소리·화면', '모두 주문서 위에서 태어났어요', '플레이해 줘서 고마워요!'].map((l) => h('p', l))) : null),
    h('div.sum-btns',
      onRetry ? btn('다시 도전', onRetry, { kind: 'primary', cls: 'b-retry-run' }) : null,
      btn('홈으로', () => app.go('title'), { kind: onRetry ? '' : 'primary', cls: 'b-home', sound: 'ui.back' }))), s.element);
  return {
    el, music: won ? 'victory' : 'defeat',
    enter() { app.audio.play(won ? 'victory' : 'death'); app.juice.buzz(won ? 'victory' : 'death'); },
    render(ctx, t) { bd.render(ctx, t); },
    back() { app.go('title'); return true; },
  };
}
