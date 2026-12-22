// Tutorial panel at the bottom of the arena (mode 'tutorial'; kept clear of the foe's attack warning at the top), canvas:
// step dots, the step text (state.tutorial.text), the rune to draw (expect) with its glyph, advice after a wrong
// answer, and 건너뛰기. Calls onDone once done.
import { ARENA, RUNE_NAME } from '../contract.js';
import { SHAPE_GLYPH } from './text.js';
import { C, T } from './cui/theme.js';

export function createTutorialPanel(app, game, { element, onSkip, onDone }) {
  let step = null, doneCalled = false, bumpAt = -9;
  const skip = () => app.scenes.push('confirm', { title: '훈련을 건너뛸까요?', text: '설정에서 언제든 다시 할 수 있어요.', ok: '건너뛰기', onOk: onSkip });
  return {
    update() {
      const tu = game.state.tutorial;
      if (!tu) return;
      if (step !== null && tu.step !== step) { bumpAt = app.ui.t; app.audio.play('perfect'); app.juice.buzz('perfect'); }
      step = tu.step;
      if (tu.done && !doneCalled) { doneCalled = true; onDone(); }
    },
    render(ctx, t, ui) {
      const tu = game.state.tutorial;
      if (!tu) return;
      const x = ARENA.x + 6, w = ARENA.w - 12, iw = w - 12;
      const textL = ui.wrap(tu.text || '', iw, T.m, true).length;
      const want = tu.expect && !tu.done;
      const advL = tu.advice ? ui.wrap(tu.advice, iw, T.xs).length : 0;
      const h = 22 + textL * ui.lineH(T.m) + (want ? 16 : 0) + advL * ui.lineH(T.xs) + 4;
      const y = ARENA.y + ARENA.h - 3 - h;
      const k = Math.max(0, 1 - (t - bumpAt) * 5);
      ctx.save(); ctx.globalAlpha = 0.92;
      ui.frame(x - k * 2, y - k * 2, w + k * 4, h + k * 4, { fill: 'rgba(42,29,61,0.9)', border: tu.done ? C.gold : null });
      ctx.restore();
      ui.text('훈련', x + 6, y + 6, { size: T.s, color: C.gold });
      for (let i = 0; i < (tu.steps || 0); i++) {
        const dx = x + 32 + i * 8;
        ctx.fillStyle = C.edge; ctx.fillRect(dx, y + 7, 6, 6);
        ctx.fillStyle = i < tu.step || tu.done ? C.focus : i === tu.step && Math.floor(t * 3.3) % 2 === 0 ? C.gold : C.panel3; ctx.fillRect(dx + 1, y + 8, 4, 4);
      }
      ui.button('b-skip-tut', '건너뛰기', x + w - 50, y + 3, 46, 15, skip, { kind: 'ghost', size: T.xs });
      let yy = y + 21;
      yy += ui.text(tu.text || '', x + 6, yy, { size: T.m, bold: true, w: iw }).h;
      if (want) {
        const c = ui.elColors(element);
        ctx.fillStyle = C.edge; ctx.fillRect(x + 6, yy + 1, 14, 14);
        ui.icon('shape', tu.expect, x + 7, yy + 2, 16, 12);
        ui.text(`${SHAPE_GLYPH[tu.expect] || ''} ${RUNE_NAME[tu.expect] || tu.expect}`, x + 24, yy + 3, { size: T.s, color: c.light || c.main });
        yy += 16;
      }
      if (tu.advice) ui.text(tu.advice, x + 6, yy, { size: T.xs, w: iw, small: true, color: '#ffb0a0' });
    },
    destroy() {},
  };
}
