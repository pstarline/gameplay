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
      for (let i = 0; i <= 5; i++) { const a = t * 2 - Math.PI / 2 + i * Math.PI * 4 / 5; const x = 108 + Math.cos(a) * 10, y = 120 + Math.sin(a) * 10; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
    },
  };
}

export function titleScene(app) {
  const save = app.save;
  const quiz = save.data.quiz;
  const el = save.data.lastElement || (quiz && quiz.top) || null;
  const bd = createBackdrop(app, { theme: 'crypt', element: el, dim: 0.5 });

  let logo = null;
  try { logo = iconEl(app.art.logo(2), 'icon title-logo'); } catch { /* optional */ }

  const buttons = [];
  const e = el ? app.element(el) : null;
  if (e) {
    buttons.push(btn(h('span', '결투 시작', h('span.sub', `${e.name} 속성 · 묘지 기사`)), () => app.startDuel(el), { kind: 'primary', cls: 'b-duel' }));
    buttons.push(btn('성향 테스트 다시 하기', () => app.scenes.push('quiz'), { cls: 'b-quiz' }));
  } else {
    buttons.push(btn(h('span', '시작하기', h('span.sub', '성향 테스트로 내 속성 찾기')), () => app.scenes.push('quiz'), { kind: 'primary', cls: 'b-quiz b-start' }));
  }
  buttons.push(h('div.row.title-row',
    btn('속성 고르기', () => app.scenes.push('picker', { select: el || 'fire' }), { cls: 'b-pick grow' }),
    btn('설정', () => app.scenes.push('settings'), { cls: 'b-settings grow' })));

  const view = h('div.title',
    h('div.title-hero',
      logo,
      h('h1.title-name', '룬 캐스터'),
      h('p.title-tag', '주문서에 룬을 그려 맞서는 1:1 마법 결투'),
      e ? app.tint(h('p.title-rec.tag.el', `내 속성: ${e.name}`), el) : null),
    h('nav.title-menu', buttons),
    h('div.title-ver.small', `v${app.version}`));

  return {
    el: view, music: 'title',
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
  return { el, overlay: true, back() { if (p.lock) { close(); p.onCancel && p.onCancel(); return true; } return false; } };
}
