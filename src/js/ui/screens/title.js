// Loading and title screens.
import { h, btn, iconEl } from '../dom.js';
import { createBackdrop } from './backdrop.js';

export function loadingScene(app) {
  const bar = h('div.load-fill');
  const label = h('div.load-label', app.loading.label);
  const el = h('div.load', h('div.load-title', '룬 캐스터'), h('div.load-bar.frame.dark', bar), label);
  let shown = 0;
  return {
    el, music: null,
    update(dt) {
      shown += (app.loading.p - shown) * Math.min(1, dt * 10);
      bar.style.width = `${Math.round(shown * 100)}%`;
      if (label.textContent !== app.loading.label) label.textContent = app.loading.label;
    },
    render(ctx, t) {
      // tiny spinning rune while the art isn't ready
      ctx.strokeStyle = '#f6c84c'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= 5; i++) { const a = t * 2 - Math.PI / 2 + i * Math.PI * 4 / 5; const x = 192 + Math.cos(a) * 10, y = 70 + Math.sin(a) * 10; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    },
  };
}

export function titleScene(app) {
  const save = app.save;
  const run = save.getRun();
  const quiz = save.data.quiz;
  const bd = createBackdrop(app, { theme: 'crypt', element: quiz ? quiz.top : null, dim: 0.35 });

  let logo = null;
  try { logo = iconEl(app.art.logo(2), 'icon title-logo'); } catch { /* optional */ }

  const buttons = [];
  if (run) {
    const e = app.element(run.element);
    const where = run.checkpoint && run.checkpoint.floor ? `${run.checkpoint.floor}층 ${run.checkpoint.room || 1}번째 방` : '저장된 방';
    buttons.push(btn(h('span', '이어하기', h('span.sub', `${e ? e.name : ''} · ${where}`)), () => app.startRun({ element: run.element, sub: run.sub, checkpoint: run.checkpoint, seed: run.seed, upgrades: run.upgrades }),
      { kind: 'primary', cls: 'b-continue' }));
  }
  const startNew = () => {
    const go = () => (quiz ? app.scenes.push('browser', { pick: true, select: quiz.top }) : app.scenes.push('quiz'));
    if (run) {
      app.scenes.push('confirm', { title: '새 모험을 시작할까요?', text: '이어하던 모험 기록은 사라져요.', ok: '새로 시작', danger: true,
        onOk: () => { save.clearRun(); go(); } });
    } else go();
  };
  buttons.push(btn(quiz ? '새 모험' : '모험 시작', startNew, { kind: run ? '' : 'primary', cls: 'b-start' }));
  buttons.push(btn(quiz ? '성향 테스트 다시 하기' : '성향 테스트', () => app.scenes.push('quiz'), { cls: 'b-quiz' }));
  buttons.push(h('div.row.title-row',
    btn('속성 둘러보기', () => app.scenes.push('browser', { select: quiz ? quiz.top : 'fire' }), { cls: 'b-browse grow' }),
    btn('연습방', () => app.scenes.push('practice', { element: (quiz && quiz.top) || save.data.lastElement || 'fire' }), { cls: 'b-practice grow' })));
  buttons.push(h('div.row.title-row',
    btn('도감', () => app.scenes.push('codex'), { cls: 'b-codex grow' }),
    btn('설정', () => app.scenes.push('settings'), { cls: 'b-settings grow' })));

  const rec = quiz ? app.element(quiz.top) : null;
  const el = h('div.title',
    h('div.title-left',
      logo,
      h('h1.title-name', '룬 캐스터'),
      h('p.title-tag', '그려서 싸우는 마법사의 탑 오르기'),
      rec ? app.tint(h('p.title-rec.tag.el', `추천 속성: ${rec.name}`), quiz.top) : null),
    h('nav.title-menu', buttons),
    h('div.title-ver.small', `v${app.version}`));

  return {
    el, music: 'title',
    render(ctx, t) { bd.render(ctx, t); },
    back() { return false; },
  };
}

/** Generic confirm dialog: {title, text, ok, cancel, danger, onOk, onCancel} */
export function confirmScene(app, p) {
  const close = () => app.scenes.pop();
  const el = h('div.dialog-wrap',
    h('div.dialog.frame', { role: 'dialog', 'aria-modal': 'true' },
      h('h3', p.title || '확인'),
      p.text ? h('p.muted', p.text) : null,
      h('div.row.dialog-btns',
        btn(p.cancel || '취소', () => { close(); p.onCancel && p.onCancel(); }, { cls: 'grow b-cancel', sound: 'ui.back' }),
        btn(p.ok || '확인', () => { close(); p.onOk && p.onOk(); }, { kind: p.danger ? 'danger' : 'primary', cls: 'grow b-ok' }))));
  return { el, overlay: true };
}
