// Duel scene: owns the Game, wires input / HUD / 주문서 / audio, detects the end of the duel.
// Render order: arena (game.render, clipped, shaken) → HUD canvas layer → 주문서.
import { ARENA } from '../../contract.js';
import { h } from '../dom.js';
import { createHud } from '../hud.js';
import { createPad } from '../pad.js';
import { OUTCOME_TEXT } from '../text.js';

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
  const element = params.element || app.save.data.lastElement || 'fire';
  const settings = app.settings;
  const game = app.mods.createGame({
    art: app.art, data: app.data.raw, element, mode: 'm1',
    settings: { uiHud: true, showIntent: true, alwaysIntent: !!settings.alwaysIntent, reduceMotion: !!settings.reduceMotion },
  });
  app.game = game;
  let paused = false, ended = false, t = 0, endT = 0;
  const ui = { casts: 0, fizzles: 0, parries: 0, perfectReflects: 0, perfectInterrupts: 0, bestCombo: 0, damageTaken: 0, hits: 0 };

  const openPause = () => {
    if (paused || ended || app.scenes.top !== scene) return;
    paused = true;
    game.pause(true);
    app.scenes.push('pause', { element, game });
  };
  const hud = createHud(app, game, { element, onPause: openPause });
  const pad = createPad(app, game, { element });
  const proxy = inputProxy(app.input, openPause, (reason) => pad.onBlocked(reason));
  const el = h('div.duel.pass', hud.el, pad.el);
  app.tint(el, element);
  const S = app.data.duelStrings || {};

  // ── events: stats, pad stamp, end of duel ──
  const unbindAudio = app.audio.bindGame(game, element);
  const handlers = {
    cast: (spell, g, outcome) => { ui.casts++; pad.onCast(spell, g, outcome, OUTCOME_TEXT[outcome] || (S.OUTCOME && S.OUTCOME[outcome])); },
    fizzle: (reason) => { ui.fizzles++; pad.onFizzle(reason); },
    parry: () => { ui.parries++; pad.onWardResult(OUTCOME_TEXT.parry); },
    block: (leak) => pad.onWardResult(leak > 0 ? `막음 (-${Math.round(leak)})` : OUTCOME_TEXT.block),
    reflect: (perfect) => { if (perfect) ui.perfectReflects++; pad.onWardResult(OUTCOME_TEXT[perfect ? 'perfectReflect' : 'reflect']); },
    feint: () => pad.onWardResult('속임수에 낭비', true),
    interrupt: (perfect) => { if (perfect) ui.perfectInterrupts++; },
    combo: (n) => { ui.bestCombo = Math.max(ui.bestCombo, n || 0); },
    hurt: (dmg) => { ui.damageTaken += dmg || 0; pad.onWardResult('막지 못했어요', true); },
    hit: () => { ui.hits++; },
    duelWin: () => end(true),
    victory: () => end(true),
    death: () => end(false),
  };
  for (const [k, f] of Object.entries(handlers)) game.on(k, f);

  // first duel: explain the four core answers once
  const showHint = !app.save.data.hintSeen && !params.noHint;

  function end(won) {
    if (ended) return;
    ended = true; endT = 0;
    const st = { ...ui, ...(game.stats || {}) };
    st.time = st.time || t;
    st.bestCombo = Math.max(st.bestCombo || 0, ui.bestCombo);
    app.save.recordDuel(st, won);
    app.input.setEnabled(false);
    setTimeout(() => { if (app.scenes.top === scene) app.scenes.push('outcome', { won, stats: st, element, foe: game.state.enemy && game.state.enemy.name }); }, won ? 1300 : 1000);
  }

  const scene = {
    el, input: true,
    music: 'floor1',
    enter() {
      if (showHint) { paused = true; game.pause(true); app.scenes.push('hint', { element, onClose: () => { app.save.data.hintSeen = true; app.save.flush(); } }); }
    },
    exit() {
      for (const [k, f] of Object.entries(handlers)) game.off(k, f);
      unbindAudio(); hud.destroy(); pad.destroy();
      app.input.setBlocked([]); app.input.setMirror(false); app.input.setAllowed(null);
      if (app.game === game) app.game = null;
    },
    /** Called by the scene stack when an overlay (pause, hint, settings) closes. */
    resume() {
      if (!paused || ended) return;
      paused = false; game.pause(false);
      proxy.muted = true; app.input.poll(); proxy.muted = false; // drop stale events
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
      if (ended) endT += dt;
      hud.update(dt);
      pad.update(dt, app.input);
    },
    render(ctx, time) {
      const sh = hud.shake;
      ctx.save();
      ctx.beginPath(); ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h); ctx.clip();
      ctx.translate(sh.x, sh.y);
      game.render(ctx);
      ctx.restore();
      hud.render(ctx, time);
      pad.render(ctx, time);
    },
    debug: { pad, hud, ui },
  };
  return scene;
}
