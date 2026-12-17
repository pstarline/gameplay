// 룬 캐스터 — boot: view, save, audio, module loading (real modules or stubs), scenes, main loop.
import { SHAPES } from './legacy-contract.js';
import { createView } from './ui/view.js';
import { createSave } from './ui/save.js';
import { createScenes } from './ui/scenes.js';
import { loadModules } from './ui/modules.js';
import { setClickSound, iconEl, h } from './ui/dom.js';
import { installPlatform } from './ui/platform.js';
import { registerScenes, startRun } from './ui/screens/index.js';
import { createAudio } from './audio/index.js';
import { VERSION } from './ui/text.js';

const app = {
  version: VERSION,
  loading: { p: 0, label: '준비하는 중' },
  mods: null, art: null, DATA: null, input: null,
};
window.__rc = app; // debugging / e2e handle (read-only use)

app.view = createView(document.getElementById('game'));
app.save = createSave();
app.settings = app.save.data.settings;
app.audio = createAudio(app.settings);
setClickSound((k) => app.audio.play(k));
app.scenes = createScenes(app, document.getElementById('screens'));
registerScenes(app.scenes);

app.toast = (text, cls = '') => {
  const box = document.getElementById('toasts');
  const t = h(`div.toast.frame${cls ? `.${cls}` : ''}`, text);
  box.appendChild(t);
  setTimeout(() => t.remove(), 2500);
  while (box.children.length > 3) box.firstChild.remove();
};
app.startRun = (opts) => startRun(app, opts);
app.element = (id) => (app.DATA && app.DATA.ELEMENT_DATA[id]) || null;
app.spellsOf = (el) => SHAPES.map((s) => app.DATA.SPELLS.find((sp) => sp.id === `${el}.${s}`) || app.DATA.SPELLS.find((sp) => sp.element === el && sp.shape === s)).filter(Boolean);
app.spell = (id) => app.DATA.SPELLS.find((sp) => sp.id === id) || null;
app.icon = (kind, id, size = 16, cls = 'icon') => {
  try { return iconEl(app.art.icon(kind, id, size), cls); } catch (e) { console.warn('[ui] icon', kind, id, e); return iconEl(null, cls); }
};
app.portrait = (el, size = 64, cls = 'icon portrait') => {
  try { return iconEl(app.art.portrait(el, size), cls); } catch (e) { console.warn('[ui] portrait', el, e); return iconEl(null, cls); }
};
/** Sets --el/--el-l/--el-d CSS vars on a node (or root) from the element palette. */
app.tint = (node, el) => {
  const e = app.element(el); if (!e) return node;
  const c = e.colors || (app.art && app.art.palette(el)) || {};
  node.style.setProperty('--el', c.main); node.style.setProperty('--el-l', c.light || c.glow); node.style.setProperty('--el-d', c.dark);
  return node;
};
app.applySettings = () => {
  const s = app.settings;
  app.audio.setVolumes({ sfx: s.sfx, music: s.music });
  app.audio.setHaptics(s.haptics);
  if (app.input && app.input.setLefty) app.input.setLefty(!!s.lefty);
  document.body.classList.toggle('lefty', !!s.lefty);
  document.body.classList.toggle('reduce-motion', !!s.reduceMotion);
  if (app.game && app.game.setReduceMotion) app.game.setReduceMotion(!!s.reduceMotion);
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
    const clip = app.scenes.stack.some((s) => s.clip); // the game world clips to 384×216; menus bleed
    const ctx = app.view.begin(clip);
    if (clip) { ctx.fillStyle = '#140c1c'; ctx.fillRect(0, 0, 384, 216); }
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
  app.DATA = app.mods.DATA;
  if (app.mods.stubs.length) console.info(`[rune-caster] stubs in use: ${app.mods.stubs.join(', ')}`);
  progress(0.5, '픽셀 그림을 그리는 중');
  app.art = await app.mods.loadArt();
  progress(0.85, '글꼴을 불러오는 중');
  try {
    await Promise.race([
      Promise.all(['400 12px Galmuri11', '700 12px Galmuri11', '400 12px Galmuri9'].map((f) => document.fonts.load(f, '룬캐스터'))),
      new Promise((r) => setTimeout(r, 2500)),
    ]);
  } catch { /* system font fallback */ }
  app.input = app.mods.createInput(app.view.canvas, { lefty: !!app.settings.lefty, view: app.view.inputView });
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
