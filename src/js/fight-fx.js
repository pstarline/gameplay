// Fight event cues: every event the engine pushes to F.events gets its sound
// and vibration (through feedback.js / sfx.js), and a few get a pop text over
// the sea: 퍼펙트! (with the combo count), 연속 퍼펙트!, 콤보 끊김 and the
// hook-set result. Every engine field is optional: events that never arrive
// simply never show anything.

import { vibrate } from './feedback.js';

// Boss gimmick and dash-jolt cues: sound through the existing cues, own vibration patterns.
const GIM_CUE = {
  'gim-warn': ['tell', [60, 40, 60, 40, 60]], 'gim-act': ['dash', [90]], 'gim-hit': ['dash', [70]],
  'gim-miss': ['snap', [40, 30, 120]], 'gim-phase': ['tell', [120, 60, 120]], jolt: ['snap', [30, 20, 160]],
};

/** Pop text and class per event; F is the fight (combo count). */
const POP = {
  perfect: F => [(F.combo | 0) >= 2 ? `퍼펙트! ×${F.combo | 0}` : '퍼펙트!', 'perfect'],
  combo: () => ['연속 퍼펙트!', 'combo'],
  'combo-break': () => ['콤보 끊김', 'break'],
  'hook-perfect': () => ['완벽한 챔질! 기절', 'hook best'],
  'hook-good': () => ['챔질 성공', 'hook'],
  'hook-miss': () => ['챔질 실패! 바로 돌진한다', 'hook miss'],
};
const POP_MS = { perfect: 900, combo: 1100, break: 800, hook: 1400 };
const MAX_POPS = 3;

/**
 * @param fb  feedback.js instance (cue(name, F) plays sound + vibration)
 * @param box element that holds the pop texts (#popfx)
 */
export function createCues(fb, box) {
  function pop(text, cls) {
    if (!box) return;
    while (box.children.length >= MAX_POPS) box.firstChild.remove();
    const s = document.createElement('span');
    s.className = 'pf ' + cls;
    s.textContent = text;
    box.appendChild(s);
    const ms = POP_MS[cls.split(' ')[0]] || 900;
    setTimeout(() => s.remove(), ms); // timer, not animationend: works with reduced motion too
  }

  /** One engine event. */
  function cue(e, F) {
    const g = GIM_CUE[e];
    if (g) { fb.cue(g[0], F); vibrate(g[1]); return; }
    fb.cue(e, F);
    const p = POP[e];
    if (p && F) pop(...p(F));
  }

  /** Removes every pop (screen changes). */
  function clear() { if (box) box.textContent = ''; }

  return { cue, pop, clear };
}
