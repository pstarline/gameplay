// 룬 캐스터 — boot: view, save, audio, module loading (real modules or stubs), scenes, main loop.
import { PAD, VIEW_W, VIEW_H } from './contract.js';
import { createView } from './ui/view.js';
import { createSave } from './ui/save.js';
import { createScenes } from './ui/scenes.js';
import { loadModules } from './ui/modules.js';
import { createDataView } from './ui/data.js';
import { setClickSound, iconEl, h } from './ui/dom.js';
import { installPlatform } from './ui/platform.js';
import { registerScenes } from './ui/screens/index.js';
import { createAudio } from './audio/index.js';
import { VERSION } from './ui/text.js';
import { createJuice } from './ui/juice.js';

const app = {
  version: VERSION,
  loading: { p: 0, label: '준비하는 중' },
  mods: null, art: null, data: null, input: null, game: null,
};
window.__rc = app; // debugging / e2e handle (read-only use)

app.view = createView(document.getElementById('game'));
app.save = createSave();
app.settings = app.save.data.settings;
app.audio = createAudio(app.settings);
setClickSound((k) => { app.audio.play(k); if (app.juice) app.juice.buzz('tap'); });
app.hud = document.getElementById('hud');
app.scenes = createScenes(app, document.getElementById('screens'));
app.juice = createJuice(app);
/** Replace the whole scene stack with a pixel-wipe transition. */
app.go = (id, params) => { app.juice.wipe(); return app.scenes.go(id, params); };
registerScenes(app.scenes);

app.toast = (text, cls = '') => {
  const box = document.getElementById('toasts');
  const t = h(`div.toast.frame${cls ? `.${cls}` : ''}`, text);
  box.appendChild(t);
  setTimeout(() => t.remove(), 2500);
  while (box.children.length > 3) box.firstChild.remove();
};
/** Plays a cue the audio module may not have yet (feature-detected), else the fallback cue. */
app.cue = (name, opts, fallback) => {
  const has = typeof app.audio.has === 'function' ? app.audio.has(name) : false;
  if (has) app.audio.play(name, opts); else if (fallback) app.audio.play(fallback, opts);
};
app.element = (id) => (app.data && app.data.element(id)) || null;
app.icon = (kind, id, size = 16, cls = 'icon') => {
  try { return iconEl(app.art.icon(kind, id, size), cls); } catch (e) { console.warn('[ui] icon', kind, id, e); return iconEl(null, cls); }
};
app.portrait = (el, size = 64, cls = 'icon portrait') => {
  try { return iconEl(app.art.portrait(el, size), cls); } catch (e) { console.warn('[ui] portrait', el, e); return iconEl(null, cls); }
};
/** Sets --el/--el-l/--el-d CSS vars on a node from the element palette. */
app.tint = (node, el) => {
  const e = app.element(el); if (!e) return node;
  const c = e.colors;
  node.style.setProperty('--el', c.main); node.style.setProperty('--el-l', c.light || c.glow); node.style.setProperty('--el-d', c.dark);
  return node;
};
app.applySettings = () => {
  const s = app.settings;
  app.audio.setVolumes({ sfx: s.sfx, music: s.music });
  app.audio.setHaptics(s.haptics);
  document.body.classList.toggle('lefty', !!s.lefty);
  document.body.classList.toggle('reduce-motion', !!s.reduceMotion);
  document.documentElement.classList.toggle('text-large', s.textSize === 'large');
};
app.startDuel = (element, opts = {}) => {
  app.save.data.lastElement = element; app.save.flush();
  app.go('duel', { mode: 'm1', ...opts, element });
};

// ── main loop: rAF, dt clamp 0.05, paused while hidden ──
let last = performance.now();
let running = true;
function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - last) / 1000; last = now;
  if (!running) return;
  if (dt > 0.05) dt = 0.05; else if (dt < 0) dt = 0;
  try {
    app.scenes.update(dt);
    const ctx = app.view.begin(true);
    ctx.fillStyle = '#140c1c'; ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    try { app.scenes.render(ctx, now / 1000); } finally { app.view.end(); }
  } catch (err) {
    running = false;
    window.__rcFatal(err);
  }
}
app.setRunning = (v) => { running = v; last = performance.now(); };
window.__rcOnFatal = () => { running = false; try { app.audio.music(null); } catch { /* ignore */ } };

async function boot() {
  installPlatform(app);
  app.scenes.go('loading');
  requestAnimationFrame(frame);
  const progress = (p, label) => { app.loading.p = p; if (label) app.loading.label = label; };
  app.mods = await loadModules(progress);
  progress(0.5, '픽셀 그림을 그리는 중');
  app.art = await app.mods.loadArt();
  app.data = createDataView(app.mods.DATA, app.art);
  if (app.mods.stubs.length) console.info(`[rune-caster] stubs in use: ${app.mods.stubs.join(', ')}`);
  progress(0.85, '글꼴을 불러오는 중');
  try {
    await Promise.race([
      Promise.all(['400 12px Galmuri11', '700 12px Galmuri11', '400 12px Galmuri9'].map((f) => document.fonts.load(f, '룬캐스터'))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch { /* system font fallback */ }
  app.input = app.mods.createInput(app.view.canvas, { view: app.view.inputView, pad: PAD });
  app.input.setEnabled(false);
  app.applySettings();
  progress(1, '준비 완료');
  app.scenes.go('title');
  registerServiceWorker();
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator) || location.protocol === 'file:' || /[?&]nosw\b/.test(location.search)) return;
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js').then((reg) => {
    reg.addEventListener('updatefound', () => {
      const w = reg.installing; if (!w) return;
      w.addEventListener('statechange', () => {
        if (w.state === 'activated' && hadController) app.toast('새 버전을 받았어요. 다시 열면 적용돼요.');
      });
    });
    // hand the worker every file this page loaded (other teams' sub-modules included) for offline play
    return navigator.serviceWorker.ready.then((r) => {
      const urls = [location.href.split('?')[0], ...performance.getEntriesByType('resource').map((e) => e.name)];
      if (r.active) r.active.postMessage({ type: 'cache-urls', urls });
    });
  }).catch((e) => console.info('[sw] not registered', e && e.message));
}

boot().catch((e) => window.__rcFatal(e));
