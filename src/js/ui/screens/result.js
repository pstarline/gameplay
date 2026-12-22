// Element reveal after the quiz: portrait, element name, reason line from the deciding answers, rule,
// the four starting runes with their spells; buttons 결투 시작 / 다른 속성 / 다시 테스트. Canvas UI.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { createBackdrop } from './backdrop.js';
import { josa } from '../text.js';
import { elementDetails } from './parts.js';
import { C, T } from '../cui/theme.js';

export function reasonLine(reasons, e) {
  const rs = [...new Set((reasons || []).filter(Boolean))].slice(0, 2);
  if (!rs.length) return e.blurb || `${josa(e.style || e.name, '을/를')} 즐기는 당신에게 어울리는 속성이에요.`;
  const clean = rs.map((r) => String(r).trim().replace(/[.。!?]+$/, ''));
  if (clean.every((r) => r.endsWith('당신'))) return `${clean.join(', ')}. 그런 당신에게는 ${e.name}의 마법이 어울려요.`;
  const quoted = clean.map((r) => `‘${r}’`).join(', ');
  return `${quoted}${rs.length > 1 ? ' 같은' : '라는'} 선택이 ${e.name} 속성을 가리켰어요.`;
}

export function resultScene(app, { result }) {
  const elId = result.top;
  const e = app.element(elId);
  const runner = app.element(result.runnerUp);
  const bd = createBackdrop(app, { theme: 'tower', element: elId, dim: 0.65 });
  let t0 = -1;
  // first launch: the tutorial next; later: back home with the new element
  const start = () => {
    app.save.data.lastElement = elId; app.save.flush();
    if (!app.save.data.tutorialDone) app.go('duel', { mode: 'tutorial', element: elId });
    else app.go('title');
  };
  return {
    music: 'title',
    enter() { app.audio.play('ui.reveal'); },
    render(ctx, t, ui) {
      if (t0 < 0) t0 = t;
      bd.render(ctx, t);
      const c = ui.elColors(elId), X = 10, W = VIEW_W - 20;
      const fade = (d) => (app.settings.reduceMotion ? 1 : Math.max(0, Math.min(1, (t - t0 - d) * 3)));
      ui.scroll('result', 0, 0, VIEW_W, VIEW_H - 80, (top) => {
        let y = top + 12;
        ctx.save(); ctx.globalAlpha = fade(0);
        ui.text('당신에게 어울리는 속성은', VIEW_W / 2, y, { size: T.s, align: 'center', color: C.muted }); y += 14;
        ui.frame(VIEW_W / 2 - 37, y, 74, 74, { border: c.main });
        ui.img(ui.portraitOf(elId, 64), VIEW_W / 2 - 32, y + 5, 64, 64);
        y += 80; ctx.restore();
        ctx.save(); ctx.globalAlpha = fade(0.3);
        ui.text(e.name, VIEW_W / 2, y, { size: T.xxl, bold: true, align: 'center', color: c.light || c.main }); y += 20;
        if (e.style) { ui.text(e.style, VIEW_W / 2, y, { size: T.s, align: 'center', color: c.main }); y += 12; }
        ctx.restore();
        ctx.save(); ctx.globalAlpha = fade(0.6);
        y += ui.text(reasonLine(result.reasons, e), VIEW_W / 2, y + 4, { size: T.s, align: 'center', w: W - 8 }).h + 10;
        y += elementDetails(app, ui, elId, X, y, W) + 4;
        if (runner) { ui.text(`2순위 ${runner.name}`, VIEW_W / 2, y, { size: T.s, align: 'center', color: C.muted }); y += 14; }
        ctx.restore();
        return y - top + 4;
      });
      const by = VIEW_H - 74;
      ui.button('b-start-el', app.save.data.tutorialDone ? '이 속성으로 정하기' : '이 속성으로 훈련 시작', X, by, W, 30, start, { kind: 'primary' });
      const bw = (W - 6) / 2;
      ui.button('b-pick', '다른 속성', X, by + 36, bw, 24, () => app.scenes.push('picker', { select: elId }));
      ui.button('b-retry', '다시 테스트', X + bw + 6, by + 36, bw, 24, () => app.scenes.replace('quiz'));
    },
  };
}
