// Run and practice scenes: owns the Game, wires input/HUD/audio/codex, and draws trail + fog.
import { VIEW_W } from '../../contract.js';
import { h } from '../dom.js';
import { createHud } from '../hud.js';
import { createTutorial } from '../tutorial.js';

/** Wraps Input so the UI sees 'pause'/'blocked' events the engine would otherwise swallow. */
function inputProxy(input, onPause, onBlocked) {
  const fwd = (name) => (...a) => (input[name] ? input[name](...a) : undefined);
  const p = {
    get move() { return input.move; }, get drawing() { return input.drawing; }, get stroke() { return input.stroke; },
    get preview() { return input.preview; }, get stick() { return input.stick; },
    muted: false,
    poll() {
      const evs = input.poll ? input.poll() : [];
      const out = [];
      for (const e of evs) {
        if (e.type === 'pause') { if (!p.muted) onPause(); continue; }
        if (e.type === 'blocked') onBlocked(e);
        out.push(e);
      }
      return out;
    },
  };
  for (const m of ['setLefty', 'setMirror', 'setBlocked', 'setAllowed', 'setEnabled', 'destroy', 'screenToLogical']) p[m] = fwd(m);
  return p;
}

export function playScene(app, params) {
  const mode = params.mode || 'run';
  const element = params.element || 'fire';
  const settings = app.settings;
  const save = app.save;
  const opts = { art: app.art, data: app.DATA, element, mode, reduceMotion: !!settings.reduceMotion };
  if (params.sub) opts.sub = params.sub;
  if (params.seed != null) opts.seed = params.seed;
  if (params.checkpoint) opts.checkpoint = params.checkpoint;
  const seed = params.seed != null ? params.seed : (Date.now() % 2147483647);
  if (mode === 'run' && opts.seed == null) opts.seed = seed;

  const game = app.mods.createGame(opts);
  app.game = game;
  let paused = false, ended = false, pausedAt = 0, t = 0;
  const upgrades = { ...(params.upgrades || {}) };

  const openPause = () => {
    if (paused || ended || app.scenes.top !== scene) return;
    paused = true; pausedAt = performance.now();
    game.pause(true);
    app.scenes.push('pause', { mode, element, game, params });
  };
  const resume = () => {
    paused = false; game.pause(false);
    proxy.muted = true; if (app.input.poll) app.input.poll(); proxy.muted = false; // drop stale events
  };
  const proxy = inputProxy(app.input, () => { if (performance.now() - pausedAt > 400) openPause(); }, (e) => hud.events.blocked(e.reason));
  const palette = (() => { try { return app.art.palette(element); } catch { return { main: '#f6c84c', light: '#fff0b0', glow: '#fff' }; } })();

  const hud = createHud(app, game, { mode, onPause: openPause });
  const tutorial = mode === 'practice' ? createTutorial(app, game, { element, step: params.tutorial ? 0 : -1, thenRun: params.thenRun, proxy }) : null;
  if (tutorial) hud.addCorner(tutorial.guideBtn);
  const el = h('div.play.pass', hud.el, tutorial ? tutorial.el : null);

  // ── events: audio, codex, reward, end of run, checkpoint ──
  const unbindAudio = app.audio.bindGame(game, element);
  const enemyId = (e) => e && ((e.def && e.def.id) || e.defId || e.kind || e.type || (typeof e.id === 'string' ? e.id : null));
  const handlers = {
    cast: (spell) => { if (spell && spell.id) save.discover('spells', spell.id); },
    kill: (e) => { const id = enemyId(e); if (id && id !== 'dummy') save.discover('enemies', id); },
    telegraph: (e) => { const id = enemyId(e); if (id && id !== 'dummy') save.discover('enemies', id); },
    bossStart: (b) => { const id = (b && (b.id || (b.def && b.def.id))) || null; if (id) save.discover('enemies', id); },
    reaction: (id) => save.discover('reactions', id),
    combo: (id) => save.discover('combos', id),
    reward: (choices) => {
      if (mode !== 'run' || !choices || !choices.length) return;
      setTimeout(() => { if (!ended && app.scenes.top === scene) app.scenes.push('reward', { choices, element, upgrades, game, onChoose }); }, 450);
    },
    roomStart: () => {
      if (mode !== 'run') return;
      try { save.setRun({ element, sub: game.state.sub || null, seed, checkpoint: game.checkpoint(), upgrades }); } catch (e) { console.warn('[ui] checkpoint', e); }
    },
    death: (stats) => end(false, stats),
    victory: (stats) => end(true, stats),
  };
  for (const [k, f] of Object.entries(handlers)) game.on(k, f);

  function onChoose(i, choice) {
    if (choice && choice.kind === 'upgrade' && choice.target) upgrades[choice.target] = (upgrades[choice.target] || 0) + 1;
    game.chooseReward(i);
  }
  function end(won, stats) {
    if (ended || mode !== 'run') return;
    ended = true;
    const s = { ...(game.stats || {}), ...(stats || {}) };
    save.clearRun();
    const before = { ...save.data.records };
    save.recordRun(s, won);
    setTimeout(() => app.scenes.go('results', { won, stats: s, element, before }), won ? 1400 : 1100);
  }

  const scene = {
    el, input: true, clip: true,
    music: () => {
      if (mode === 'practice') return 'title';
      if (game.state.boss) return 'boss';
      const fl = (app.DATA.FLOORS || [])[game.state.floor - 1];
      return (fl && fl.music) || `floor${Math.min(3, game.state.floor || 1)}`;
    },
    enter() {
      if (mode === 'run') { save.data.lastElement = element; save.commit(); handlers.roomStart(); } // first room may start inside createGame
      if (game.state.boss) app.audio.music('boss');
    },
    exit() {
      for (const [k, f] of Object.entries(handlers)) game.off(k, f);
      unbindAudio(); hud.destroy(); if (tutorial) tutorial.destroy();
      if (app.input.setBlocked) app.input.setBlocked([]);
      if (app.input.setMirror) app.input.setMirror(false);
      if (app.input.setAllowed) app.input.setAllowed(null);
      if (app.game === game) app.game = null;
    },
    /** Called by the scene stack when an overlay (pause, reward, settings) closes. */
    resume() { if (paused) resume(); },
    back() { openPause(); return true; },
    autoPause() { if (!ended) openPause(); },
    update(dt) {
      if (paused) return;
      t += dt;
      const s = game.state;
      // keep input twists in sync with the engine (idempotent per the input team)
      if (app.input.setBlocked) app.input.setBlocked(s.fog || []);
      if (app.input.setMirror) app.input.setMirror(s.twist === 'mirror');
      if (app.input.setAllowed && Array.isArray(s.shapes)) app.input.setAllowed(s.shapes);
      game.update(dt, proxy);
      // music follows the boss state (run)
      if (mode === 'run') { const m = scene.music(); if (app.audio.track !== m && !ended) app.audio.music(m); }
      hud.update(dt);
      if (tutorial) tutorial.update(dt);
    },
    render(ctx, time) {
      game.render(ctx);
      const s = game.state;
      if (s.fog && s.fog.length) drawFog(ctx, s.fog, time);
      if (s.twist === 'mirror') drawMirror(ctx, time);
      if (!paused) {
        try {
          app.mods.drawTrail(ctx, app.input, palette, time, { showPreview: settings.showPreview !== false });
          app.mods.drawStick(ctx, app.input, time);
        } catch (e) { console.warn('[ui] trail', e); }
      }
    },
  };
  return scene;
}

/** Ink fog rects (logical px): dark ink blobs with a wobbling pixel edge. */
function drawFog(ctx, rects, t) {
  ctx.save();
  for (const r of rects) {
    ctx.fillStyle = 'rgba(14,8,24,0.86)';
    ctx.fillRect(Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h));
    ctx.fillStyle = 'rgba(14,8,24,0.6)';
    for (let x = 0; x < r.w; x += 4) {
      const a = Math.round(2 + Math.sin(t * 2 + x * 0.3) * 2);
      ctx.fillRect(Math.round(r.x + x), Math.round(r.y - a), 4, a);
      ctx.fillRect(Math.round(r.x + x), Math.round(r.y + r.h), 4, Math.round(2 + Math.cos(t * 2 + x * 0.3) * 2));
    }
    ctx.fillStyle = 'rgba(122,74,176,0.35)';
    for (let i = 0; i < 4; i++) {
      const px = r.x + ((i * 37 + t * 9) % Math.max(1, r.w)), py = r.y + ((i * 23 + t * 5) % Math.max(1, r.h));
      ctx.fillRect(Math.round(px), Math.round(py), 2, 2);
    }
  }
  ctx.restore();
}

/** Mirror twist: a shimmering centre seam reminding the player that strokes are flipped. */
function drawMirror(ctx, t) {
  ctx.save();
  ctx.globalAlpha = 0.25 + 0.15 * Math.sin(t * 4);
  ctx.fillStyle = '#c8f4ff';
  for (let y = 0; y < 216; y += 6) ctx.fillRect(VIEW_W / 2 - 1, y + ((t * 20) % 6), 1, 3);
  ctx.restore();
}
