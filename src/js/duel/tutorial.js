// Mode 'tutorial' (contract M2): scripted first duel vs training_golem. DATA.tutorial steps teach, in order,
// flick attack, circle ward/parry, vee reflect, line interrupt, then one free exchange. The golem repeats the
// step's move until the player answers with `expect`; wrong answers only show advice. The golem cannot kill
// the player (hurtPlayer clamps at 1 HP in this mode) and cannot die before the free step.
// state.tutorial = { step, steps, text, expect, advice, count, need, done }; event 'tutorial'(step).

const GOLEM_FLOOR = 0.45;   // golem HP fraction kept until the free step
const NEXT_DELAY = 1.0;     // pause before the golem starts the next step

export function installTutorial(G) {
  const steps = (G.data.tutorial && G.data.tutorial.length) ? G.data.tutorial : [];
  const st = G.state;
  st.tutorial = { step: 0, steps: steps.length, text: '', expect: null, advice: null, count: 0, need: 1, done: false };
  const T = st.tutorial;

  function show(i, quiet) {
    const s = steps[i] || {};
    T.step = i; T.text = s.text || ''; T.expect = s.expect ?? null; T.advice = null; T.count = 0; T.need = s.count || 1;
    if (!quiet) G.emit('tutorial', i);
  }
  function free() { return !steps[T.step] || steps[T.step].expect == null; }
  function progress(shape) {
    if (T.done || T.expect !== shape) return;
    T.count++;
    T.advice = null;
    if (T.count < T.need) return;
    if (T.step + 1 < steps.length) {
      show(T.step + 1);
      const ai = G.ai;
      if (ai && ai.phase !== 'stagger') { ai.phase = 'idle'; ai.timer = NEXT_DELAY; }
    }
  }
  function advise() { if (!T.done && steps[T.step]) T.advice = steps[T.step].advice || null; }

  G.tutorial = {
    /** Foe AI hook: the move to start now, null = stay open, undefined = normal AI (free step). */
    pick() {
      if (free()) return undefined;
      const id = steps[T.step].move;
      return id ? G.ai.moves[id] || null : null;
    },
    /** Called before the golem's HP can hit 0 during the scripted steps. */
    clampFoe(e) { if (!free() && e.hp < e.maxHp * GOLEM_FLOOR) e.hp = e.maxHp * GOLEM_FLOOR; },
    finish() { T.done = true; T.text = '수련 완료! 이제 탑에 오를 준비가 됐어요.'; T.advice = null; G.emit('tutorial', steps.length); },
  };

  G.on('cast', (spell, g, outcome) => {
    if (outcome === 'wrong') advise();
    else if (spell.role === 'attack' && outcome === 'hit') progress('flick');
  });
  G.on('parry', () => progress('circle'));
  G.on('block', () => { if (T.expect === 'circle' && G.state.missiles.length === 0) progress('circle'); });
  G.on('reflect', () => progress('vee'));
  G.on('interrupt', () => progress('line'));
  G.on('hurt', () => advise());
  G.on('fizzle', () => { if (!T.done && steps[T.step]) T.advice = '모양이 흐려요. 천천히 크게 그려 보세요.'; });
  show(0, true); // step 0 is announced on the first update, with duelStart
}
