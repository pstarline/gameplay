// Platform glue: landscape block on phones, fullscreen + portrait lock on first tap,
// Android back button / Esc → scene back, pause on visibilitychange.

/** True when a touch phone is held sideways (desktop windows just show the portrait frame). */
export function isPhoneLandscape(W, H, touch) {
  return touch && W > H * 1.1 && H < 600;
}

export function installPlatform(app) {
  const body = document.body;
  const touch = () => matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints || 0) > 0;

  // ── landscape on a phone → "세로로 돌려주세요" ──
  const checkOrientation = () => {
    const block = isPhoneLandscape(innerWidth, innerHeight, touch());
    if (block !== body.classList.contains('landscape-block')) {
      body.classList.toggle('landscape-block', block);
      if (block) autoPause(app);
    }
  };
  app.view.onResize(checkOrientation);
  checkOrientation();

  // ── first tap: fullscreen + portrait lock on touch devices ──
  const firstTap = () => {
    window.removeEventListener('pointerup', firstTap, true);
    if (!touch() || /[?&]nofs\b/.test(location.search)) return;
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    const lock = () => screen.orientation && screen.orientation.lock && screen.orientation.lock('portrait').catch(() => {});
    if (req && !document.fullscreenElement) Promise.resolve(req.call(el, { navigationUI: 'hide' })).then(lock).catch(() => {});
    else lock();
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

  // ── tab hidden → stop the loop, mute, pause a duel ──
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

/** Opens the pause menu if a duel is in progress. */
export function autoPause(app) {
  const t = app.scenes.top;
  if (t && t.autoPause) t.autoPause();
}
