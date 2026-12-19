// Tutorial panel at the bottom of the arena (mode 'tutorial'; kept clear of the foe's attack warning at the top): step dots, the step text (state.tutorial.text), the rune
// to draw (expect) with its glyph, advice after a wrong answer, and 건너뛰기. Calls onDone once done.
import { ARENA, RUNE_NAME, VIEW_H } from '../contract.js';
import { h, btn, clear } from './dom.js';
import { SHAPE_GLYPH } from './text.js';

const lp = (v) => `calc(var(--u) * ${v})`;

export function createTutorialPanel(app, game, { onSkip, onDone }) {
  const dots = h('div.tut-dots');
  const text = h('p.tut-text');
  const want = h('div.tut-want');
  const advice = h('p.tut-advice.small', { hidden: true });
  const skip = btn('건너뛰기', () => app.scenes.push('confirm', {
    title: '훈련을 건너뛸까요?', text: '설정에서 언제든 다시 할 수 있어요.', ok: '건너뛰기', onOk: onSkip,
  }), { kind: 'ghost', cls: 'b-skip-tut pe' });
  const el = h('div.tut-panel.frame', { style: { bottom: lp(VIEW_H - (ARENA.y + ARENA.h) + 3), left: lp(6), width: lp(ARENA.w - 12) } },
    h('div.tut-head', h('span.tut-kicker.small.gold', '훈련'), dots, skip), text, want, advice);
  let key = '', doneCalled = false;
  return {
    el,
    update() {
      const tu = game.state.tutorial;
      if (!tu) return;
      const k = `${tu.step}|${tu.text}|${tu.expect}|${tu.advice || ''}|${tu.done}`;
      if (k === key) return;
      const stepChanged = key && key.split('|')[0] !== String(tu.step);
      key = k;
      clear(dots);
      for (let i = 0; i < (tu.steps || 0); i++) dots.appendChild(h(`i.tut-dot${i < tu.step || tu.done ? '.done' : ''}${i === tu.step && !tu.done ? '.on' : ''}`));
      text.textContent = tu.text || '';
      clear(want);
      if (tu.expect && !tu.done) {
        want.append(app.icon('shape', tu.expect, 16, 'icon tut-ic'), h('span', `${SHAPE_GLYPH[tu.expect] || ''} ${RUNE_NAME[tu.expect] || tu.expect}`));
        want.hidden = false;
      } else want.hidden = true;
      advice.hidden = !tu.advice; advice.textContent = tu.advice || '';
      el.classList.toggle('done', !!tu.done);
      if (stepChanged) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); app.audio.play('perfect'); app.juice.buzz('perfect'); }
      if (tu.done && !doneCalled) { doneCalled = true; onDone(); }
    },
    destroy() { el.remove(); },
  };
}
