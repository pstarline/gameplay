// Run flow inside the duel scene (modes 'run' and 'daily'): intro card before each duel (boss banner),
// reward choice after each win, floor clear with the heal, checkpoint at each duel start, and the end
// of the run (records, achievements, summary). The duel scene supplies overlay() and finish().
import { foeInfo, runState } from './modes.js';

export function createRunFlow(app, game, ctl) {
  const { mode } = ctl;
  let floorCleared = 0, rewardTimer = 0, ended = false;
  const s = game.state;

  function showIntro() {
    const E = s.enemy || {};
    const foe = foeInfo(app, E.id, s.intro);
    saveCheckpoint();
    ctl.overlay('intro', { foe, run: runState(game), mode, onGo: () => {} });
  }
  function saveCheckpoint() {
    let cp = null;
    try { cp = game.checkpoint ? game.checkpoint() : null; } catch (e) { console.warn('[ui] checkpoint', e); }
    if (!cp || game.uiFallback === 'stub') return;
    app.save.data.run = { mode, element: s.element || ctl.element, ascension: ctl.ascension || 0, seed: ctl.seed || 0, easy: !!ctl.easy, cp, at: Date.now(),
      date: mode === 'daily' ? String(ctl.seed) : null };
    app.save.commit();
  }
  function offerReward() {
    rewardTimer = 0;
    const choices = s.pendingReward;
    if (ended || !choices || !choices.length) { if (!ended && !s.over) pick(-1); return; }
    if (app.scenes.top !== ctl.scene) { rewardTimer = setTimeout(offerReward, 300); return; }
    const last = s.run && s.run.floor ? s.run : s;
    const boss = last.duel === (last.duelsPerFloor || 4);
    ctl.overlay('reward', { choices, element: s.element || ctl.element, title: boss ? '보스의 보물' : '보상을 고르세요', onPick: pick });
  }
  function pick(i) {
    const hpFrom = s.player.hp;
    floorCleared = 0;
    game.chooseReward(i);
    if (s.over || ended) return;
    if (floorCleared) {
      const f = floorCleared;
      ctl.overlay('floorClear', { floor: f, hpFrom, hpTo: s.player.hp, maxHp: s.player.maxHp, run: runState(game), onNext: showIntro });
    } else showIntro();
  }

  const on = {
    duelWin: () => { clearTimeout(rewardTimer); rewardTimer = setTimeout(offerReward, 1300); },
    floorClear: (f) => { floorCleared = f || s.floor; },
    bossPhase: () => app.juice.buzz('bossPhase'),
  };
  for (const [k, f] of Object.entries(on)) game.on(k, f);

  return {
    start() { showIntro(); },
    stop() { ended = true; clearTimeout(rewardTimer); for (const [k, f] of Object.entries(on)) game.off(k, f); },
    /** Builds the run summary from engine stats + UI counters. */
    summary(won, ui) {
      const st = game.stats || {};
      const run = runState(game);
      const acc = st.accuracy != null ? st.accuracy : (ui.casts ? (ui.casts - (ui.wrong || 0)) / Math.max(1, ui.casts + ui.fizzles) : 0);
      return {
        mode, won, easy: !!ctl.easy, element: s.element || ctl.element, ascension: ctl.ascension || 0, date: mode === 'daily' ? String(ctl.seed) : null,
        floor: run.floor, duel: run.duel, time: st.time || ui.time || 0, accuracy: acc,
        bestCombo: Math.max(st.bestCombo || 0, ui.bestCombo || 0), parries: st.parries ?? ui.parries ?? 0,
        perfectReflects: st.perfectReflects ?? ui.perfectReflects ?? 0, perfectInterrupts: st.perfectInterrupts ?? ui.perfectInterrupts ?? 0,
        relics: run.relics.slice(), duelsWon: st.duelsWon ?? (won ? 12 : run.history.length), damageTaken: st.damageTaken ?? ui.damageTaken ?? 0,
      };
    },
  };
}
