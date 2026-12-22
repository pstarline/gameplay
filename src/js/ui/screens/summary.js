// End of a run (victory: credits-like roll; defeat): floor reached, time, accuracy, best combo, parries,
// relics collected, achievements unlocked; 다시 도전 / 홈. Daily runs show today's result instead of a retry. Canvas UI.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { createBackdrop } from './backdrop.js';
import { drawRunMap } from '../run-map.js';
import { relicInfo, MODE_NAME } from '../modes.js';
import { fmtTime } from '../text.js';
import { statGrid } from './parts.js';
import { C, T } from '../cui/theme.js';

export function summaryScene(app, { summary: s, unlocked = [], newAscension = 0, onRetry }) {
  const won = !!s.won;
  const bd = createBackdrop(app, { theme: won ? 'tower' : 'crypt', element: s.element, dim: won ? 0.55 : 0.78 });
  const e = app.element(s.element);
  const acc = s.accuracy > 1 ? s.accuracy / 100 : s.accuracy || 0;
  const relics = (s.relics || []).map((id) => relicInfo(app, id));
  const kicker = `${MODE_NAME[s.mode] || '모험'}${s.easy ? ' · 견습' : ''}${s.ascension ? ` · 승천 ${s.ascension}` : ''}${e ? ` · ${e.name}` : ''}`;
  return {
    music: won ? 'victory' : 'defeat',
    enter() { app.audio.play(won ? 'victory' : 'death'); app.juice.buzz(won ? 'victory' : 'death'); },
    back() { app.go('title'); return true; },
    render(ctx, t, ui) {
      bd.render(ctx, t);
      const X = 10, W = VIEW_W - 20;
      ui.scroll('summary', 0, 0, VIEW_W, VIEW_H - (onRetry ? 66 : 40), (top) => {
        let y = top + 14;
        ui.text(kicker, VIEW_W / 2, y, { size: T.xs, align: 'center', color: C.muted, small: true, w: W }); y += 12;
        ui.text(won ? '탑 정복!' : s.gaveUp ? '모험을 멈췄어요' : '쓰러졌어요', VIEW_W / 2, y, { size: T.xxl, bold: true, align: 'center', color: won ? C.gold : C.red }); y += 22;
        y += ui.text(won ? '별을 삼킨 자를 물리치고 탑의 꼭대기에 섰어요.'
          : `${s.floor}층 ${s.duel}번째 결투에서 ${s.gaveUp ? '모험을 멈췄어요' : '쓰러졌어요'}. ${s.mode === 'daily' ? '내일 ' : ''}다시 도전해 봐요!`, VIEW_W / 2, y, { size: T.s, align: 'center', w: W }).h + 8;
        ui.frame(X, y, W, 50, { dark: true });
        drawRunMap(ui, { floor: s.floor, duel: s.duel }, X + 8, y + 4, W - 16, { cleared: won }); y += 56;
        if (newAscension) { ui.frame(X, y, W, 20, { fill: C.goldBg, border: C.gold }); ui.text(`승천 ${newAscension}단계가 열렸어요!`, VIEW_W / 2, y + 6, { size: T.s, bold: true, align: 'center', color: C.gold }); y += 26; }
        y += statGrid(ui, [['도달한 층', `${s.floor}층`], ['시간', fmtTime(s.time)], ['정확도', `${Math.round(acc * 100)}%`],
          ['최고 콤보', `${s.bestCombo || 0}`], ['패링', `${s.parries || 0}회`], ['완벽 반사·끊기', `${(s.perfectReflects || 0) + (s.perfectInterrupts || 0)}회`]], X, y, W) + 8;
        ui.text(`모은 유물 ${relics.length}개`, X, y, { size: T.s, color: C.gold }); y += 12;
        if (relics.length) {
          relics.forEach((r, i) => { const rx = X + (i % 9) * 22, ry = y + Math.floor(i / 9) * 22; ui.frame(rx, ry, 20, 20, { dark: true }); ui.icon('relic', r.id, rx + 2, ry + 2, 16); });
          y += Math.ceil(relics.length / 9) * 22 + 6;
        } else { ui.text('이번 모험에서는 유물을 얻지 못했어요.', X, y, { size: T.xs, color: C.muted, small: true }); y += 14; }
        if (unlocked.length) {
          ui.text(`새 업적 ${unlocked.length}개`, X, y, { size: T.s, color: C.gold }); y += 12;
          for (const a of unlocked) { ui.icon('achv', a.id, X, y, 16); ui.text(a.name, X + 20, y + 3, { size: T.s }); y += 18; }
        }
        if (won) {
          y += 8;
          for (const l of ['룬 캐스터', '기획·전투·그림·소리·화면', '모두 주문서 위에서 태어났어요', '플레이해 줘서 고마워요!']) { ui.text(l, VIEW_W / 2, y, { size: T.s, align: 'center', color: C.muted }); y += 12; }
        }
        return y - top + 6;
      });
      let by = VIEW_H - (onRetry ? 60 : 34);
      if (onRetry) { ui.button('b-retry-run', '다시 도전', X, by, W, 26, onRetry, { kind: 'primary' }); by += 30; }
      ui.button('b-home', '홈으로', X, by, W, onRetry ? 24 : 28, () => app.go('title'), { kind: onRetry ? '' : 'primary', sound: 'ui.back' });
    },
  };
}
