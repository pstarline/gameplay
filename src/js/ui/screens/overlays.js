// Overlays over a duel: pause menu, first-duel hint, and the duel result (승리 / 패배). Canvas UI.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { SHAPE_GLYPH, josa, fmtTime } from '../text.js';
import { runState, relicInfo, MODE_NAME } from '../modes.js';
import { drawRunMap } from '../run-map.js';
import { modalCard } from './title.js';
import { statGrid } from './parts.js';
import { C, T } from '../cui/theme.js';

const RAR_C = { common: C.common, rare: C.rare, epic: C.epic };

/** Pause menu. Run modes: progress map, relic list, 포기. Practice: 연습 끝내기. Tutorial: 건너뛰기. */
export function pauseScene(app, { element, game, mode = 'm1', onQuit }) {
  const e = app.element(element);
  const s = game.state;
  const isRun = mode === 'run' || mode === 'daily';
  const resume = () => app.scenes.pop();
  const quitText = {
    run: ['모험을 포기할까요?', '지금까지의 기록으로 모험이 끝나요.', '포기'],
    daily: ['오늘의 결투를 포기할까요?', '오늘은 다시 도전할 수 없어요.', '포기'],
    practice: ['연습을 끝낼까요?', '', '끝내기'],
    tutorial: ['훈련을 건너뛸까요?', '설정에서 언제든 다시 할 수 있어요.', '건너뛰기'],
    m1: ['결투를 그만둘까요?', '이번 결투 기록은 남지 않아요.', '그만두기'],
  }[mode] || ['그만둘까요?', '', '그만두기'];
  const quit = () => app.scenes.push('confirm', {
    title: quitText[0], text: quitText[1], ok: quitText[2], danger: isRun,
    onOk: () => { if (onQuit) { app.scenes.pop(); onQuit(); } else app.go('title'); },
  });
  const run = isRun ? runState(game) : null;
  const relics = run ? run.relics.map((id) => relicInfo(app, id)) : [];
  return {
    overlay: true,
    render(ctx, t, ui) {
      ui.dim(0.75);
      const relH = run ? (relics.length ? Math.min(84, relics.length * 28) : 22) + 14 : 0;
      const h = 150 + (run ? 48 + relH : 0) + (mode === 'm1' ? 26 : 0);
      const c = modalCard(ui, 196, h);
      const X = c.x + 10, W = c.w - 20;
      let y = c.y + 10;
      ui.text('일시정지', VIEW_W / 2, y, { size: T.xl, bold: true, align: 'center', color: C.gold }); y += 18;
      const info = [MODE_NAME[mode] || '결투', e ? e.name : null, s.enemy ? `${josa(s.enemy.name, '과/와')}의 결투` : null].filter(Boolean).join(' · ');
      ui.text(info, VIEW_W / 2, y, { size: T.xs, align: 'center', color: C.muted, small: true, w: W }); y += 12;
      if (run) {
        y += drawRunMap(ui, run, X, y + 2, W, { compact: true }) + 6;
        ui.text(`유물 ${relics.length}개`, X, y, { size: T.s, color: C.gold }); y += 12;
        if (relics.length) {
          const lh = Math.min(84, relics.length * 28);
          ui.scroll('pause-relics', X, y, W, lh, (top) => {
            let yy = top;
            for (const r of relics) {
              ui.frame(X, yy, W - 3, 26, { dark: true, border: RAR_C[r.rarity] });
              ui.icon('relic', r.id, X + 5, yy + 5, 16);
              ui.text(r.name, X + 25, yy + 3, { size: T.s, bold: true });
              ui.text(r.desc || '', X + 25, yy + 3 + ui.lineH(T.s), { size: T.xs, color: C.muted, small: true, w: W - 32, maxLines: 1 });
              yy += 28;
            }
            return yy - top;
          });
          y += lh + 4;
        } else { ui.text('아직 유물이 없어요. 결투에서 이기면 얻을 수 있어요.', X, y, { size: T.xs, color: C.muted, small: true, w: W }); y += 14; }
      }
      y = c.y + c.h - (mode === 'm1' ? 112 : 86);
      ui.button('b-resume', '계속하기', X, y, W, 26, resume, { kind: 'primary' }); y += 30;
      const bw = (W - 6) / 2;
      ui.button('b-hint', '결투 요령', X, y, bw, 22, () => app.scenes.push('hint', { element }));
      ui.button('b-settings', '설정', X + bw + 6, y, bw, 22, () => app.scenes.push('settings', { inRun: true })); y += 26;
      if (mode === 'm1') { ui.button('b-restart', '다시 하기', X, y, W, 22, () => app.startDuel(element)); y += 26; }
      ui.button('b-quit', isRun ? '포기' : quitText[2], X, y, W, 22, quit, { kind: 'ghost' });
    },
  };
}

const CORE = [
  ['flick', '공격', '빈틈이 보이면 위로 휙!'],
  ['circle', '방패', '칼을 치켜들면 (근접 공격)'],
  ['vee', '반사', '손에 구슬이 빛나면 (마법탄)'],
  ['line', '끊기', '마법진을 펼치면 (주문 준비)'],
];

/** First-duel hint: the four core answers and "the enemy's pose tells you which". */
export function hintScene(app, { element, onClose }) {
  const close = () => { app.scenes.pop(); if (onClose) onClose(); };
  return {
    overlay: true,
    back() { close(); return true; },
    render(ctx, t, ui) {
      ui.dim(0.75);
      const c = modalCard(ui, 196, 236, { border: ui.elColors(element).dark });
      const X = c.x + 10, W = c.w - 20;
      let y = c.y + 10;
      ui.text('결투 요령', VIEW_W / 2, y, { size: T.xl, bold: true, align: 'center', color: C.gold }); y += 18;
      y += ui.text('적의 자세를 보고 알맞은 룬을 아래 주문서에 그려요.', X, y, { size: T.s, w: W }).h + 4;
      for (const [shape, role, when] of CORE) {
        const sp = app.data.spell(element, shape);
        ui.frame(X, y, W, 28, { dark: true });
        ui.text(SHAPE_GLYPH[shape], X + 9, y + 8, { size: T.l, bold: true, align: 'center', color: C.gold });
        ui.icon('shape', shape, X + 18, y + 6, 16);
        ui.text(`${role} · ${sp.name}`, X + 38, y + 4, { size: T.s, bold: true });
        ui.text(when, X + 38, y + 4 + ui.lineH(T.s), { size: T.xs, color: C.muted, small: true });
        y += 31;
      }
      ui.text('적 머리 위의 아이콘과 둥근 시계가 무엇이 언제 오는지 알려 줘요. 맞기 직전에 그린 방패는 패링!', X, y + 2, { size: T.xs, w: W, color: C.muted, small: true });
      ui.button('b-hint-ok', '알겠어요', X, c.y + c.h - 30, W, 22, close, { kind: 'primary' });
    },
  };
}

/** Duel result: 승리 / 패배, stats, 다시 하기, 속성 바꾸기, 타이틀. */
export function outcomeScene(app, { won, stats = {}, element, foe }) {
  const e = app.element(element);
  const acc = stats.accuracy != null ? (stats.accuracy > 1 ? stats.accuracy / 100 : stats.accuracy) : null;
  return {
    overlay: true,
    back() { app.audio.play('ui.back'); app.scenes.go('title'); return true; },
    render(ctx, t, ui) {
      ui.dim(0.75);
      const c = modalCard(ui, 196, 196, { border: won ? C.gold : C.redD });
      const X = c.x + 10, W = c.w - 20;
      let y = c.y + 10;
      ui.text(foe ? `${josa(foe, '과/와')}의 결투` : '결투 결과', VIEW_W / 2, y, { size: T.xs, align: 'center', color: C.muted, small: true }); y += 10;
      ui.text(won ? '승리!' : '패배', VIEW_W / 2, y, { size: T.xxl, bold: true, align: 'center', color: won ? C.gold : C.red }); y += 20;
      y += ui.text(won ? `${e ? e.name : ''} 마법으로 이겼어요.` : '적의 자세를 읽고 알맞은 룬으로 답해 보세요.', VIEW_W / 2, y, { size: T.s, align: 'center', w: W }).h + 4;
      statGrid(ui, [['시간', fmtTime(stats.time)], ['정확도', acc != null ? `${Math.round(acc * 100)}%` : '-'], ['패링', `${stats.parries || 0}회`],
        ['완벽 반사', `${stats.perfectReflects || 0}회`], ['완벽 끊기', `${stats.perfectInterrupts || 0}회`], ['최고 콤보', `${stats.bestCombo || 0}`]], X, y, W);
      const by = c.y + c.h - 56;
      ui.button('b-again', '다시 하기', X, by, W, 24, () => app.startDuel(element), { kind: 'primary' });
      const bw = (W - 6) / 2;
      ui.button('b-change', '속성 바꾸기', X, by + 28, bw, 22, () => app.go('picker', { select: element }));
      ui.button('b-title', '홈으로', X + bw + 6, by + 28, bw, 22, () => app.go('title'), { sound: 'ui.back' });
    },
  };
}
