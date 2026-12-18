// Duel scene for every mode ('run' | 'daily' | 'practice' | 'tutorial' | 'm1'): owns the Game, wires input /
// HUD / 주문서 / relic bar / tutorial panel / audio / juice; run modes hand the flow to run-flow.js.
// Render order: arena (game.render, clipped, shaken) → HUD canvas layer → 주문서.
import { ARENA, VIEW_W, VIEW_H } from '../../contract.js';
import { h } from '../dom.js';
import { createHud } from '../hud.js';
import { createPad } from '../pad.js';
import { OUTCOME_TEXT } from '../text.js';
import { createGameFor, runState } from '../modes.js';
import { createRunFlow } from '../run-flow.js';
import { createRelicBar } from '../relic-bar.js';
import { createTutorialPanel } from '../tutorial-panel.js';
import { evaluateAchievements, showUnlocks } from '../achievements.js';
import { fxOf } from '../juice.js';

/** Wraps Input so the UI sees 'pause' / 'blocked' events the engine would otherwise swallow. */
function inputProxy(input, onPause, onBlocked) {
  const p = {
    get drawing() { return input.drawing; }, get stroke() { return input.stroke; },
    get preview() { return input.preview; }, get last() { return input.last; },
    muted: false,
    poll() {
      const evs = input.poll ? input.poll() : [];
      const out = [];
      for (const e of evs) {
        if (e.type === 'pause') { if (!p.muted) onPause(); continue; }
        if (e.type === 'blocked') { onBlocked(e.reason); continue; }
        out.push(e);
      }
      return out;
    },
  };
  for (const m of ['setMirror', 'setBlocked', 'setAllowed', 'setEnabled', 'destroy']) p[m] = (...a) => (input[m] ? input[m](...a) : undefined);
  return p;
}

export function duelScene(app, params) {
  const mode = params.mode || 'm1';
  const isRun = mode === 'run' || mode === 'daily';
  const cp = params.resume || null;
  // a fresh adventure gets its own seed (the engine's default is a fixed 1: every run would offer the same rewards)
  const seed = params.seed ?? (mode === 'run' && !cp ? Math.floor(Math.random() * 1e9) || 1 : undefined);
  const game = createGameFor(app, { mode, element: params.element || app.save.data.lastElement || 'fire', ascension: params.ascension || 0,
    foe: params.foe, seed, checkpoint: cp, easy: !!params.easy });
  const easy = !!params.easy || !!(cp && cp.easy) || !!game.state.easy;
  const element = game.state.element || params.element || 'fire';
  app.game = game;
  let paused = false, ended = false, t = 0;
  const ui = { casts: 0, fizzles: 0, wrong: 0, parries: 0, perfectReflects: 0, perfectInterrupts: 0, bestCombo: 0, damageTaken: 0, hits: 0 };

  const openPause = () => {
    if (paused || ended || app.scenes.top !== scene) return;
    overlay('pause', { element, game, mode, onQuit: quit });
  };
  /** Pushes an overlay over the duel and holds the engine until it closes (scene.resume). */
  function overlay(id, p) { paused = true; game.pause(true); app.scenes.push(id, p); }

  const runLabel = () => { const r = runState(game); return `${isRun ? `${r.floor}-${r.duel}` : mode === 'practice' ? '연습' : mode === 'tutorial' ? '훈련' : ''}${easy && mode !== 'tutorial' ? ' 견습' : ''}`.trim(); };
  const hud = createHud(app, game, { element, onPause: openPause, label: runLabel });
  const pad = createPad(app, game, { element });
  const relics = isRun ? createRelicBar(app, game) : null;
  const tut = mode === 'tutorial' ? createTutorialPanel(app, game, { element, onSkip: () => skipTutorial(), onDone: () => tutorialDone() }) : null;
  const proxy = inputProxy(app.input, openPause, (reason) => pad.onBlocked(reason));
  const el = h('div.duel.pass', hud.el, relics && relics.el, tut && tut.el, pad.el);
  app.tint(el, element);
  const S = app.data.duelStrings || {};

  const flow = isRun ? createRunFlow(app, game, { mode, element, ascension: params.ascension || 0, seed, easy, overlay, get scene() { return scene; } }) : null;

  // ── events: stats, pad stamp, juice, end of duel ──
  const unbindAudio = app.audio.bindGame(game, element);
  const buzz = (k) => app.juice.buzz(k);
  const handlers = {
    cast: (spell, g, outcome) => { ui.casts++; if (outcome === 'wrong') { ui.wrong++; buzz('wrong'); } pad.onCast(spell, g, outcome, OUTCOME_TEXT[outcome] || (S.OUTCOME && S.OUTCOME[outcome])); },
    fizzle: (reason) => { ui.fizzles++; pad.onFizzle(reason); },
    parry: () => { ui.parries++; pad.onWardResult(OUTCOME_TEXT.parry); },
    block: (leak) => pad.onWardResult(leak > 0 ? `막음 (-${Math.round(leak)})` : OUTCOME_TEXT.block),
    reflect: (perfect) => { if (perfect) { ui.perfectReflects++; buzz('perfect'); } pad.onWardResult(OUTCOME_TEXT[perfect ? 'perfectReflect' : 'reflect']); },
    feint: () => pad.onWardResult('속임수에 낭비', true),
    interrupt: (perfect) => { if (perfect) ui.perfectInterrupts++; buzz(perfect ? 'perfect' : 'interrupt'); },
    guardBreak: () => buzz('guardBreak'),
    combo: (n) => { ui.bestCombo = Math.max(ui.bestCombo, n || 0); },
    hurt: (dmg) => { ui.damageTaken += dmg || 0; pad.onWardResult('막지 못했어요', true); },
    hit: (dmg, crit) => { ui.hits++; if (crit) buzz('crit'); },
    learn: () => buzz('learn'),
    duelWin: () => { if (!isRun) end(true); },
    victory: () => end(true),
    death: () => end(false),
  };
  for (const [k, f] of Object.entries(handlers)) game.on(k, f);

  // first duel without the tutorial: explain the four core answers once
  const showHint = !app.save.data.hintSeen && !params.noHint && mode !== 'tutorial';

  function end(won) {
    if (ended || mode === 'tutorial' || mode === 'practice') return;
    ended = true;
    app.input.setEnabled(false);
    if (flow) {
      const sum = flow.summary(won, { ...ui, time: t });
      flow.stop();
      finishRun(sum);
      return;
    }
    const st = { ...ui, ...(game.stats || {}) };
    st.time = st.time || t;
    st.bestCombo = Math.max(st.bestCombo || 0, ui.bestCombo);
    app.save.recordDuel(st, won);
    setTimeout(() => { if (app.scenes.top === scene) app.scenes.push('outcome', { won, stats: st, element, foe: game.state.enemy && game.state.enemy.name }); }, won ? 1300 : 1000);
  }
  function finishRun(sum, delay = sum.won ? 1500 : 1100) {
    const before = app.save.data.records.ascensionUnlocked;
    app.save.recordRun(mode, sum);
    const after = app.save.data.records.ascensionUnlocked;
    const unlocked = evaluateAchievements(app, sum);
    const retry = mode !== 'run' ? null : () => { // pick 견습 / ascension again
      app.go('title');
      app.scenes.push('runSetup', { element: sum.element, onStart: (asc, ez) => app.go('duel', { mode: 'run', element: sum.element, ascension: asc, easy: ez }) });
    };
    setTimeout(() => {
      if (!app.scenes.stack.includes(scene)) return;
      app.go('summary', { summary: sum, unlocked, newAscension: after > before ? after : 0, onRetry: retry });
      showUnlocks(app, unlocked);
    }, delay);
  }
  /** 포기 (run) / 연습 끝내기 / 튜토리얼 건너뛰기 from the pause menu. */
  function quit() {
    if (flow && !ended) {
      ended = true; flow.stop(); app.input.setEnabled(false);
      finishRun({ ...flow.summary(false, { ...ui, time: t }), gaveUp: true }, 0);
      return;
    }
    if (mode === 'tutorial') { skipTutorial(); return; }
    app.go('title');
  }
  function skipTutorial() {
    app.save.data.tutorialDone = true; app.save.flush();
    app.go('title');
  }
  function tutorialDone() {
    if (ended) return;
    ended = true;
    Object.assign(app.save.data, { tutorialDone: true, hintSeen: true }); app.save.flush();
    app.audio.play('victory'); app.juice.buzz('victory');
    setTimeout(() => {
      if (app.scenes.top !== scene) return;
      app.scenes.push('confirm', { title: '훈련 완료!', text: '적의 자세를 읽고 알맞은 룬으로 답하면 돼요. 이제 탑에 도전해 볼까요?',
        ok: '모험 시작', cancel: '홈으로', lock: true, onCancel: () => app.go('title'),
        onOk: () => { // through the run setup, so the first run is offered 견습 모드 like from home
          app.go('title');
          if (app.save.data.run) return; // a replayed tutorial must not overwrite the adventure in progress: home offers 이어하기 / 새 모험
          app.scenes.push('runSetup', { element, onStart: (asc, ez) => app.go('duel', { mode: 'run', element, ascension: asc, easy: ez }) });
        } });
    }, 1200);
  }

  const scene = {
    el, input: true,
    music: () => (mode === 'tutorial' ? 'tutorial' : mode === 'practice' ? 'floor1' : `floor${Math.min(3, game.state.floor || 1)}`),
    enter() {
      if (mode === 'daily' && !cp) app.save.startDaily(element);
      if (showHint) overlay('hint', { element, onClose: () => { app.save.data.hintSeen = true; app.save.flush(); if (flow && !ended) flow.start(); } });
      else if (flow) flow.start();
    },
    exit() {
      ended = true;
      if (flow) flow.stop();
      for (const [k, f] of Object.entries(handlers)) game.off(k, f);
      unbindAudio(); hud.destroy(); pad.destroy(); if (relics) relics.destroy(); if (tut) tut.destroy();
      app.input.setBlocked([]); app.input.setMirror(false); app.input.setAllowed(null);
      if (app.game === game) app.game = null;
    },
    /** Called by the scene stack when an overlay (pause, hint, intro, reward…) closes. */
    resume() {
      if (!paused) return;
      paused = false; game.pause(false);
      proxy.muted = true; app.input.poll(); proxy.muted = false; // drop stale events
      app.input.setEnabled(!ended);
    },
    back() { openPause(); return true; },
    autoPause() { if (!ended) openPause(); },
    update(dt) {
      if (paused) return;
      t += dt;
      const s = game.state;
      // keep input twists in sync with the engine (idempotent)
      app.input.setBlocked(s.smears || []);
      app.input.setMirror(s.twist === 'mirror');
      if (Array.isArray(s.shapes)) app.input.setAllowed(s.shapes);
      game.update(dt, proxy);
      if (!ended && s.over) end(s.over === 'victory');
      hud.update(dt);
      pad.update(dt, app.input);
      if (relics) relics.update();
      if (tut) tut.update(dt);
    },
    render(ctx, time) {
      const sh = hud.shake, fx = fxOf(game);
      let ox = sh.x, oy = sh.y;
      if (fx && fx.shake > 0.02 && !app.settings.reduceMotion) { const a = fx.shake * 4; ox += Math.round((Math.random() * 2 - 1) * a); oy += Math.round((Math.random() * 2 - 1) * a); }
      ctx.save();
      ctx.beginPath(); ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h); ctx.clip();
      ctx.translate(ox, oy);
      game.render(ctx);
      ctx.restore();
      if (fx && fx.flash > 0.02) {
        ctx.globalAlpha = Math.min(app.settings.reduceMotion ? 0.12 : 0.35, fx.flash * 0.4); ctx.fillStyle = fx.flashColor;
        ctx.fillRect(0, 0, VIEW_W, VIEW_H); ctx.globalAlpha = 1;
      }
      hud.render(ctx, time);
      pad.render(ctx, time);
    },
    debug: { pad, hud, ui, mode },
  };
  return scene;
}
