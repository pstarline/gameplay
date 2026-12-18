// Loading screen and the generic confirm dialog (the home screen is home.js).
import { h, btn } from '../dom.js';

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
