// Run progress strip (canvas): 3 floors × 4 nodes (boss node distinct), done / current / ahead, and a
// foe portrait that animates the real foe art (intro card, floor clear, pause, summary).
import { FOES } from '../contract.js';
import { C, T } from './cui/theme.js';

const FLOOR_NAME = { 1: '묘지', 2: '서고', 3: '탑' };

/** run = {floor, duel} (current duel, 1-based); opts.cleared marks the current node as done too. Returns height. */
export function drawRunMap(ui, run, x, y, w, { cleared = false, compact = false } = {}) {
  const g = ui.ctx, rowH = 12, labelW = compact ? 22 : 38;
  [1, 2, 3].forEach((f, fi) => {
    const yy = y + fi * (rowH + 2);
    const cur = f === run.floor;
    ui.text(`${f}층${compact ? '' : ` ${FLOOR_NAME[f]}`}`, x, yy + 2, { size: T.xs, small: true, color: cur ? C.gold : f < run.floor ? C.muted : C.dim });
    const nx = x + labelW, nw = w - labelW, step = nw / 4;
    g.fillStyle = C.edge; g.fillRect(Math.round(nx + 4), yy + 5, Math.round(nw - step + 2), 2);
    FOES[f].forEach((id, i) => {
      const n = i + 1;
      const done = f < run.floor || (f === run.floor && (n < run.duel || (cleared && n === run.duel)));
      const now = f === run.floor && n === run.duel && !cleared;
      const boss = i === 3, s = boss ? 10 : 8;
      const cx = Math.round(nx + 4 + i * step), cy = yy + 6;
      g.fillStyle = C.edge; g.fillRect(cx - s / 2 - 1, cy - s / 2 - 1, s + 2, s + 2);
      g.fillStyle = done ? C.focusD : now ? C.gold : boss ? C.redD : C.panel2;
      g.fillRect(cx - s / 2, cy - s / 2, s, s);
      if (done) { g.fillStyle = C.focus; g.fillRect(cx - 2, cy, 1, 2); g.fillRect(cx - 1, cy + 1, 1, 1); g.fillRect(cx, cy - 1, 1, 2); g.fillRect(cx + 1, cy - 2, 1, 2); }
      if (now && Math.floor(ui.t * 3) % 2) { g.fillStyle = C.text; g.fillRect(cx - 1, cy - 1, 2, 2); }
      if (boss && !done) { g.fillStyle = now ? C.redD : C.red; g.fillRect(cx - 2, cy - 2, 1, 2); g.fillRect(cx + 1, cy - 2, 1, 2); g.fillRect(cx - 1, cy + 1, 2, 1); }
    });
  });
  return 3 * (rowH + 2);
}

/** Draws a foe (idle by default) standing on (cx, footY); the caller frames it. */
export function drawFoe(app, ui, id, cx, footY, t, { anim = 'idle', scale = 0.82 } = {}) {
  if (!app.art || !app.art.drawFoe || drawFoe.broken) return;
  const g = ui.ctx;
  g.save();
  try { app.art.drawFoe(g, id, anim, t, cx, footY, { scale }); } catch (e) { drawFoe.broken = true; console.warn('[ui] foe portrait', id, e); }
  g.restore();
}
