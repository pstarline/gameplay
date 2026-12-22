// Settings: volumes, haptics, always-show intent, left-handed pad, reduce motion, data reset, version. Canvas UI.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { createBackdrop } from './backdrop.js';
import { C, T } from '../cui/theme.js';

export function settingsScene(app, { inRun = false } = {}) {
  const s = app.settings;
  const save = app.save;
  const bd = inRun ? null : createBackdrop(app, { theme: 'crypt', dim: 0.75 });
  const set = (k, v, persist = true) => { s[k] = v; app.applySettings(); if (persist) save.setSetting(k, v); };
  const X = 10, W = VIEW_W - 20;

  function group(ui, title, y, rows) {
    ui.text(title, X + 2, y, { size: T.m, bold: true, color: C.gold });
    y += ui.lineH(T.m) + 3;
    for (const r of rows) if (r) y += r(y) + 3;
    return y + 6;
  }

  function body(ui, top) {
    let y = top;
    y = group(ui, '소리와 진동', y, [
      (yy) => ui.slider('s-sfx', '효과음', X, yy, W, s.sfx, (v, done) => { set('sfx', v, done); if (done) app.audio.play('perfect'); }),
      (yy) => ui.slider('s-music', '배경음', X, yy, W, s.music, (v, done) => set('music', v, done)),
      (yy) => ui.toggle('s-haptics', '진동', X, yy, W, s.haptics, (v) => { set('haptics', v); if (v) app.juice.buzz('parry'); }, { desc: '맞거나 패링하거나 보상을 받을 때 휴대폰이 떨려요.' }),
    ]);
    y = group(ui, '조작과 화면', y, [
      (yy) => ui.toggle('s-intent', '항상 의도 표시', X, yy, W, s.alwaysIntent, (v) => set('alwaysIntent', v), { desc: '적이 무엇을 할지 알려 주는 아이콘을 모든 층에서 보여 줘요.' }),
      (yy) => ui.toggle('s-lefty', '왼손 모드', X, yy, W, s.lefty, (v) => set('lefty', v), { desc: '주문서의 룬 목록과 버튼을 반대쪽으로 옮겨요.' }),
      (yy) => ui.toggle('s-motion', '움직임 줄이기', X, yy, W, s.reduceMotion, (v) => set('reduceMotion', v), { desc: '화면 흔들림과 번쩍임, 화면 전환 효과를 줄여요.' }),
      (yy) => ui.toggle('s-text', '큰 글씨', X, yy, W, s.textSize === 'large', (v) => set('textSize', v ? 'large' : 'normal'), { desc: '메뉴와 안내 글씨를 크게 보여 줘요.' }),
      inRun ? null : (yy) => {
        const h = 26;
        ui.frame(X, yy, W, h, { dark: true });
        ui.text('훈련 다시 하기', X + 6, yy + 4, { size: T.s });
        ui.text('처음의 결투 훈련을 다시 해요.', X + 6, yy + 4 + ui.lineH(T.s), { size: T.xs, color: C.muted, small: true });
        ui.button('b-replay-tut', '시작', X + W - 46, yy + 4, 40, 18, () => app.go('duel', { mode: 'tutorial', element: app.save.data.lastElement || 'fire' }), { size: T.s });
        return h;
      },
    ]);
    y = group(ui, '데이터', y, [
      (yy) => ui.text('성향 테스트 결과, 기록, 업적, 진행 중인 모험을 모두 지워요. 설정은 그대로 남아요.', X + 2, yy, { size: T.xs, w: W - 4, color: C.muted, small: true }).h,
      (yy) => { ui.button('b-reset', '기록 초기화', X, yy, W, 22, () => app.scenes.push('confirm', {
        title: '정말 모든 기록을 지울까요?', text: '지운 기록은 되돌릴 수 없어요.', ok: '모두 지우기', danger: true,
        onOk: () => { save.reset(); app.toast('기록을 모두 지웠어요.'); app.go('title'); },
      }), { kind: 'danger' }); return 22; },
      (yy) => {
        let h = ui.text(`버전 v${app.version}`, X + 2, yy, { size: T.xs, color: C.muted, small: true }).h;
        h += ui.text('글꼴: 갈무리(Galmuri) · SIL 오픈 폰트 라이선스', X + 2, yy + h, { size: T.xs, color: C.dim, small: true }).h;
        if (app.mods && app.mods.stubs.length) h += ui.text(`임시 모듈: ${app.mods.stubs.join(', ')}`, X + 2, yy + h, { size: T.xs, color: C.dim, small: true, w: W }).h;
        return h;
      },
    ]);
    return y - top + 8;
  }

  return {
    overlay: inRun,
    render(ctx, t, ui) {
      if (bd) bd.render(ctx, t); else ui.dim(0.86);
      if (!bd) ui.block();
      const top = ui.header('설정', () => app.scenes.back());
      ui.scroll('settings', 0, top, VIEW_W, VIEW_H - top - 4, (y) => body(ui, y));
    },
    exit() { save.flush(); },
  };
}
