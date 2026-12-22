// Personality test: intro → 8 questions (one per screen, 5 big answers, progress dots, back)
// → tie-break question if scoreQuiz reports a tie → element reveal. Canvas UI.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { createBackdrop } from './backdrop.js';
import { modalCard } from './title.js';
import { C, T } from '../cui/theme.js';

export function quizScene(app) {
  const Q = app.data.questions || [];
  const picks = [];
  let idx = -1; // -1 = intro
  let tb = null; // {question, tied}
  let lock = false, picked = -1, shownAt = 0;
  const bd = createBackdrop(app, { theme: 'library', dim: 0.7 });

  const show = () => { picked = -1; shownAt = app.ui.t; };
  function pick(i) {
    if (lock) return; lock = true;
    picks[idx] = i; picks.length = idx + 1; picked = i;
    setTimeout(() => {
      lock = false;
      if (idx < Q.length - 1) { idx++; show(); return; }
      finish();
    }, 220);
  }
  function finish(tbEl) {
    let r;
    try { r = tbEl ? app.data.scoreQuiz(picks, tbEl) : app.data.scoreQuiz(picks); } catch (e) { console.error(e); r = null; }
    if (!r) { app.toast('결과를 계산하지 못했어요. 다시 시도해 주세요.'); return; }
    const tied = r.tied || (Array.isArray(r.tie) ? r.tie : null);
    if (!tbEl && (r.tie === true || Array.isArray(r.tie)) && tied && tied.length >= 2 && app.data.tieBreak) {
      tb = { tied, question: app.data.tieBreak(tied[0], tied[1]) };
      show();
      return;
    }
    const result = { top: r.top, runnerUp: r.runnerUp || (r.ranked && r.ranked[1]), reasons: r.reasons || [], scores: r.scores || {}, at: Date.now() };
    app.save.data.quiz = result; app.save.flush();
    app.scenes.replace('reveal', { result });
  }
  function pickTie(i) {
    if (lock) return; lock = true; picked = i;
    const a = tb.question.answers[i];
    setTimeout(() => { lock = false; finish(a.el[0]); }, 220);
  }
  function back() {
    if (tb) { tb = null; show(); return true; }
    if (idx <= 0) { app.audio.play('ui.back'); app.scenes.pop(); return true; }
    idx--; show(); return true;
  }

  function drawIntro(ui) {
    const c = modalCard(ui, 188, 150);
    let y = c.y + 14;
    ui.text('나에게 맞는 마법은?', VIEW_W / 2, y, { size: T.xl, bold: true, align: 'center', color: C.gold }); y += 22;
    y += ui.text(`${Q.length}가지 상황에서 마음이 먼저 가는 답을 골라 주세요. 정답은 없어요.`, VIEW_W / 2, y, { size: T.s, align: 'center', w: 164 }).h + 6;
    ui.text('결과는 추천일 뿐, 어떤 속성으로도 모험을 시작할 수 있어요.', VIEW_W / 2, y, { size: T.s, align: 'center', w: 164, color: C.muted });
    const bw = (c.w - 26) / 2, by = c.y + c.h - 32;
    ui.button('b-later', '나중에', c.x + 10, by, bw, 22, () => app.scenes.pop(), { kind: 'ghost', sound: 'ui.back' });
    ui.button('b-quiz-start', '테스트 시작', c.x + 16 + bw, by, bw, 22, () => { idx = 0; show(); }, { kind: 'primary' });
  }

  function drawQuestion(ui, t) {
    const q = tb ? tb.question : Q[idx];
    const label = tb ? '마지막 질문' : `${idx + 1} / ${Q.length}`;
    ui.iconButton('back', '<', 6, 6, () => back(), { sound: 'ui.back' });
    ui.text(label, 28, 10, { size: T.s, color: C.muted });
    // progress dots
    const n = Q.length + (tb ? 1 : 0), dx = VIEW_W - 8 - n * 7;
    for (let i = 0; i < n; i++) {
      ui.ctx.fillStyle = C.edge; ui.ctx.fillRect(dx + i * 7, 11, 5, 5);
      ui.ctx.fillStyle = i < idx ? C.gold : i === idx || (tb && i === n - 1) ? C.text : C.panel2;
      ui.ctx.fillRect(dx + i * 7 + 1, 12, 3, 3);
    }
    const slide = app.settings.reduceMotion ? 0 : Math.max(0, 1 - (t - shownAt) * 6) * 20;
    const X = 10 + slide, W = VIEW_W - 20;
    let y = 30;
    const qh = 14 + ui.lineH(T.xs) + ui.wrap(q.q, W - 16, T.m).length * ui.lineH(T.m);
    ui.frame(X, y, W, qh, { border: tb ? C.gold : null });
    ui.text(tb ? '동점이에요!' : `질문 ${idx + 1}`, X + 8, y + 6, { size: T.xs, color: C.gold, small: true });
    ui.text(q.q, X + 8, y + 6 + ui.lineH(T.xs) + 2, { size: T.m, w: W - 16 });
    y += qh + 8;
    const answers = q.answers;
    const avail = VIEW_H - 8 - y, gap = 4;
    answers.forEach((a, i) => {
      const lines = ui.wrap(a.text, W - 30, T.s);
      const h = Math.max(28, Math.min((avail - gap * (answers.length - 1)) / answers.length, 10 + lines.length * ui.lineH(T.s)));
      const on = picked === i || (!tb && picked < 0 && picks[idx] === i);
      const down = ui.pressedId === `answer-${i}`;
      ui.frame(X, y + (down ? 1 : 0), W, h - (down ? 1 : 0), { fill: on ? C.panel3 : C.panel, border: on ? C.gold : null });
      ui.ctx.fillStyle = on ? C.gold : C.edge; ui.ctx.fillRect(X + 5, y + h / 2 - 6, 13, 12);
      ui.text(String.fromCharCode(65 + i), X + 11.5, y + h / 2 - 4, { size: T.s, bold: true, align: 'center', color: on ? C.primaryText : C.muted, shadow: null });
      ui.text(a.text, X + 24, y + (h - lines.length * ui.lineH(T.s)) / 2, { size: T.s, w: W - 30 });
      ui.hit(`answer-${i}`, X, y, W, h, () => (tb ? pickTie(i) : pick(i)), { sound: 'ui.select' });
      y += h + gap;
    });
  }

  show();
  return {
    music: 'title',
    render(ctx, t, ui) {
      bd.render(ctx, t);
      if (idx < 0) drawIntro(ui); else drawQuestion(ui, t);
    },
    back,
    /** e2e helper: answers that include element `el` */
    debugPickFor: (target) => Q.map((q) => Math.max(0, q.answers.findIndex((a) => (a.el || []).includes(target)))),
  };
}
