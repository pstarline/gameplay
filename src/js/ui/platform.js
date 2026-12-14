// Platform glue: portrait block screen, fullscreen + orientation lock on first tap,
// Android back button / Esc → scene back, pause on visibilitychange.

export function installPlatform(app) {
  const body = document.body;

  // ── portrait on a phone → "가로로 돌려주세요" ──
  const checkOrientation = () => {
    const vv = window.visualViewport;
    const W = vv ? vv.width : innerWidth, H = vv ? vv.height : innerHeight;
    const block = H > W && Math.min(W, H) < 700;
    if (block !== body.classList.contains('portrait-block')) {
      body.classList.toggle('portrait-block', block);
      if (block) autoPause(app);
    }
  };
  app.view.onResize(checkOrientation);
  checkOrientation();

  // ── first tap: fullscreen + landscape lock on touch devices ──
  const coarse = matchMedia('(pointer: coarse)').matches;
  const firstTap = () => {
    window.removeEventListener('pointerup', firstTap, true);
    if (!coarse || /[?&]nofs\b/.test(location.search)) return;
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req && !document.fullscreenElement) {
      Promise.resolve(req.call(el, { navigationUI: 'hide' }))
        .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape'))
        .catch(() => {});
    } else if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
  };
  window.addEventListener('pointerup', firstTap, true);

  // ── back button (history) and Esc ──
  const guard = () => { try { history.pushState({ rc: 1 }, ''); } catch { /* ignore */ } };
  guard();
  window.addEventListener('popstate', () => {
    const handled = app.scenes.back();
    if (handled || app.scenes.id !== 'title') guard();
    else history.back(); // leave the app from the title screen
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (e.repeat) return;
      e.preventDefault();
      app.scenes.back();
    }
  });

  // ── tab hidden → stop the loop, mute, pause a run ──
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      autoPause(app);
      app.setRunning(false);
      app.audio.suspend(true);
    } else {
      app.setRunning(true);
      app.audio.suspend(false);
    }
  });
  window.addEventListener('pagehide', () => app.save.flush());
}

/** Opens the pause menu if a run/practice is in progress. */
export function autoPause(app) {
  const t = app.scenes.top;
  if (t && t.autoPause) t.autoPause();
}
