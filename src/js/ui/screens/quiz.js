// Personality test: intro → 8 questions (one per screen, 5 big answers, progress dots, back)
// → tie-break question if scoreQuiz reports a tie → element reveal.
import { h, btn, clear } from '../dom.js';
import { createBackdrop } from './backdrop.js';

export function quizScene(app) {
  const Q = app.data.questions || [];
  const picks = [];
  let idx = -1; // -1 = intro
  let tb = null; // {question, tied}
  let lock = false;
  const bd = createBackdrop(app, { theme: 'library', dim: 0.7 });
  const body = h('div.quiz-body');
  const el = h('div.quiz', body);

  function dots() {
    return h('div.dots', { 'aria-label': `${Math.min(idx + 1, Q.length)} / ${Q.length}` },
      Q.map((_, i) => h(`span.dot${i < idx ? '.done' : ''}${i === idx ? '.on' : ''}`)),
      tb ? h('span.dot.on.tb') : null);
  }
  function header(label) {
    return h('div.title-bar.quiz-head',
      btn('뒤로', () => back(), { kind: 'ghost', cls: 'back-btn b-back', sound: 'ui.back' }),
      h('div.grow.quiz-count', label), dots());
  }

  function showIntro() {
    clear(body).appendChild(h('div.quiz-intro.frame',
      h('h2', '나에게 맞는 마법은?'),
      h('p', `${Q.length}가지 상황에서 마음이 먼저 가는 답을 골라 주세요. 정답은 없어요.`),
      h('p.muted', '결과는 추천일 뿐, 어떤 속성으로도 모험을 시작할 수 있어요.'),
      h('div.row.quiz-intro-btns',
        btn('나중에', () => app.scenes.pop(), { kind: 'ghost', sound: 'ui.back' }),
        btn('테스트 시작', () => { idx = 0; show(); }, { kind: 'primary', cls: 'b-quiz-start' }))));
  }

  function renderQuestion(q, label, answers, onPick, extra = '') {
    clear(body);
    const list = h('div.answers', answers.map((a, i) => {
      const b = btn(h('span.ans-text', a.text), () => onPick(i, b), { cls: `answer${picks[idx] === i && !tb ? ' picked' : ''}`, sound: 'ui.select',
        attrs: { 'data-el': (a.el || []).join(','), 'data-i': String(i) } });
      b.prepend(h('span.ans-key', String.fromCharCode(65 + i)));
      return b;
    }));
    body.append(header(label), h(`div.quiz-main${extra}`,
      h('div.question.frame', h('div.q-label.small', tb ? '동점이에요!' : `질문 ${idx + 1}`), h('p.q-text', q)),
      list));
    body.classList.remove('slide'); void body.offsetWidth; body.classList.add('slide');
  }

  function show() {
    if (idx < 0) return showIntro();
    if (tb) {
      return renderQuestion(tb.question.q, '마지막 질문', tb.question.answers, (i, b) => pickTie(i, b), '.tb');
    }
    const q = Q[idx];
    renderQuestion(q.q, `${idx + 1} / ${Q.length}`, q.answers, (i, b) => pick(i, b));
  }

  function pick(i, b) {
    if (lock) return; lock = true;
    picks[idx] = i; picks.length = idx + 1;
    b.classList.add('picked', 'pressed');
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
  function pickTie(i, b) {
    if (lock) return; lock = true;
    b.classList.add('picked', 'pressed');
    const a = tb.question.answers[i];
    setTimeout(() => { lock = false; finish(a.el[0]); }, 220);
  }

  function back() {
    if (tb) { tb = null; show(); return true; }
    if (idx <= 0) { app.audio.play('ui.back'); app.scenes.pop(); return true; }
    idx--; show(); return true;
  }

  show();
  return {
    el, music: 'title',
    render(ctx, t) { bd.render(ctx, t); },
    back,
    /** e2e helper: answers that include element `el` */
    debugPickFor: (target) => Q.map((q) => Math.max(0, q.answers.findIndex((a) => (a.el || []).includes(target)))),
  };
}
