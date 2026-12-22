// Loading screen and the generic confirm dialog (the home screen is home.js). Canvas UI.
import { VIEW_W, VIEW_H } from '../../contract.js';
import { C, T } from '../cui/theme.js';

export function loadingScene(app) {
  let shown = 0;
  return {
    music: null,
    update(dt) { shown += (app.loading.p - shown) * Math.min(1, dt * 10); },
    render(ctx, t, ui) {
      ctx.strokeStyle = C.gold; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i <= 5; i++) { const a = t * 2 - Math.PI / 2 + i * Math.PI * 4 / 5; const x = 108 + Math.cos(a) * 10, y = 120 + Math.sin(a) * 10; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
      ctx.stroke();
      ui.text('룬 캐스터', VIEW_W / 2, 150, { size: T.xxl, bold: true, align: 'center', color: C.gold });
      ui.bar(48, 180, 120, 8, shown, C.gold);
      ui.text(app.loading.label, VIEW_W / 2, 194, { size: T.s, align: 'center', color: C.muted });
    },
  };
}

/** Centered modal card. Returns { x, y, w, h } and draws the frame. */
export function modalCard(ui, w, h, o = {}) {
  const x = Math.round((VIEW_W - w) / 2), y = Math.round(o.y ?? (VIEW_H - h) / 2);
  ui.frame(x, y, w, h, { border: o.border });
  return { x, y, w, h };
}

/** Generic confirm dialog: {title, text, ok, cancel, danger, onOk, onCancel} */
export function confirmScene(app, p) {
  const close = () => app.scenes.pop();
  return {
    overlay: true,
    render(ctx, t, ui) {
      ui.dim(0.72);
      const w = 184, inner = w - 20;
      const th = p.text ? ui.wrap(p.text, inner, T.s).length * ui.lineH(T.s) : 0;
      const h = 22 + ui.lineH(T.l) + (th ? th + 8 : 0) + 30;
      const c = modalCard(ui, w, h);
      let y = c.y + 12;
      ui.text(p.title || '확인', VIEW_W / 2, y, { size: T.l, bold: true, align: 'center', w: inner, color: C.gold });
      y += ui.lineH(T.l) + 6;
      if (p.text) { ui.text(p.text, VIEW_W / 2, y, { size: T.s, align: 'center', w: inner, color: C.muted }); y += th + 8; }
      const bw = (inner - 6) / 2;
      ui.button('b-cancel', p.cancel || '취소', c.x + 10, y, bw, 22, () => { close(); p.onCancel && p.onCancel(); }, { sound: 'ui.back' });
      ui.button('b-ok', p.ok || '확인', c.x + 16 + bw, y, bw, 22, () => { close(); p.onOk && p.onOk(); }, { kind: p.danger ? 'danger' : 'primary' });
    },
    back() { if (p.lock) { close(); p.onCancel && p.onCancel(); return true; } return false; },
  };
}
