// UI e2e (v2.2 full game). For each size × module set (?stub=all and the real modules):
// boot with no console errors → home → quiz (8 questions) → element reveal → interactive tutorial → home →
// run: intro card → duel (a synthetic circle in the 주문서 shows the live chip, the stamp, and casts; a stroke
// outside the pad does not) → reward choice → next duel → pause → defeat summary → spellbook → achievements
// and records → practice → settings (큰 글씨) → daily (once per day). Flow steps: flow-m2.cjs. Plus: the landscape
// overlay at 844×390, a desktop window, the service-worker precache list, the error card, offline.
// Screenshots: tests/e2e/out/ (not committed). Run: node tests/e2e/ui.e2e.cjs  (ONLY=flow,landscape,…)
const fs = require('fs');
const path = require('path');
const { start } = require('./server.cjs');
const { loadPlaywright, check, failures, watchConsole, sceneIs, auditLayout, shot, tap, hasWidget, countWidgets, hasText } = require('./helpers.cjs');
const M2 = require('./flow-m2.cjs');

const SIZES = (process.env.SIZES ? process.env.SIZES.split(';').map((s) => s.split('x').map(Number)) : [[360, 640, 3], [390, 844, 3], [768, 1024, 2]]);
const MODES = { stub: '?stub=all&nosw&nofs', real: '?nosw&nofs' };
const PAD = { x: 8, y: 250, w: 200, h: 128 };

/** Logical-px polyline as real pointer events on the canvas, dispatched in the page at ~10 ms per point (a
 *  Playwright mouse.move round trip can take >100 ms on a slow CI box, past the 2.5 s stroke limit).
 *  `hold(i)` can inspect mid-stroke (the stroke pauses there). */
async function drawStroke(page, pts, { hold } = {}) {
  const send = (seg, down, up) => page.evaluate(async ([seg, down, up]) => {
    const c = document.getElementById('game'), v = window.__rc.view;
    const ev = (type, [x, y]) => { const p = v.toClient(x, y); c.dispatchEvent(new PointerEvent(type, { clientX: p.x, clientY: p.y, pointerId: 7, pointerType: 'mouse', isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true, cancelable: true })); };
    if (down) ev('pointerdown', seg[0]);
    for (const p of seg.slice(down ? 1 : 0)) { ev('pointermove', p); await new Promise((r) => setTimeout(r, 10)); }
    if (up) ev('pointerup', seg[seg.length - 1]);
  }, [seg, down, up]);
  const cut = hold ? 30 : pts.length;
  await send(pts.slice(0, Math.min(cut + 1, pts.length)), true, cut + 1 >= pts.length);
  if (cut + 1 < pts.length) { await hold(30); await send(pts.slice(cut + 1), false, true); }
}
const circle = (cx, cy, r, n = 36, turns = 1.06) => Array.from({ length: n + 1 }, (_, i) => {
  const a = -Math.PI / 2 + (i / n) * Math.PI * 2 * turns; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
});

async function answerQuiz(page) {
  for (let i = 0; i < 12; i++) {
    if (await page.evaluate(() => window.__rc.scenes.id !== 'quiz')) break;
    await tap(page, 'answer-1');
    await page.waitForTimeout(280);
  }
}

const duelUi = (page) => page.evaluate(() => { const s = window.__rc.scenes.stack.find((x) => x.id === 'duel'); return s ? { ...s.debug.ui } : null; });

async function flow(browser, port, [w, h, dpr], mode) {
  const tag = `${mode}-${w}x${h}`;
  console.log(`— ${tag}`);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, hasTouch: false });
  const page = await ctx.newPage();
  const errors = watchConsole(page, tag);
  await page.goto(`http://127.0.0.1:${port}/${MODES[mode]}`);
  await sceneIs(page, 'title', 15000);
  await page.waitForTimeout(300);
  const v = await page.evaluate(() => ({ k: window.__rc.view.k, integer: window.__rc.view.integer, rect: window.__rc.view.rect, stubs: window.__rc.mods.stubs }));
  console.log(`  view k=${v.k} integer=${v.integer} frame ${Math.round(v.rect.w)}×${Math.round(v.rect.h)} stubs=[${v.stubs}]`);
  check(v.rect.w >= 0.95 * (await page.evaluate(() => innerWidth)) || v.rect.h >= 0.95 * (await page.evaluate(() => innerHeight)), `${tag}: game fills the screen (k=${v.k})`);
  check(v.rect.x >= -0.5 && v.rect.y >= -0.5 && v.rect.x + v.rect.w <= w + 0.5 && v.rect.y + v.rect.h <= h + 0.5, `${tag}: frame inside the viewport`);
  await auditLayout(page, `${tag} title`); await shot(page, `${tag}-01-title`);

  // ── quiz → reveal ──
  await tap(page, 'b-quiz'); await sceneIs(page, 'quiz');
  await tap(page, 'b-quiz-start'); await page.waitForTimeout(300);
  await auditLayout(page, `${tag} quiz`); await shot(page, `${tag}-02-quiz`);
  const nQ = await page.evaluate(() => window.__rc.data.questions.length);
  check(nQ === 8, `${tag}: 8 quiz questions (${nQ})`);
  await answerQuiz(page);
  check(await sceneIs(page, 'reveal'), `${tag}: quiz completes to the element reveal`);
  await page.waitForTimeout(1300);
  const el = await page.evaluate(() => window.__rc.save.data.quiz && window.__rc.save.data.quiz.top);
  check(!!el, `${tag}: quiz result saved (${el})`);
  check(await page.evaluate(() => { const e = window.__rc.save.data.quiz.top; return ['flick', 'circle', 'vee', 'line'].every((s) => window.__rc.ui.hasText(window.__rc.data.spell(e, s).name)); }), `${tag}: reveal lists the 4 starting runes`);
  await auditLayout(page, `${tag} reveal`); await shot(page, `${tag}-03-reveal`);

  // ── tutorial → home → run (the duel checks run inside the first run duel) ──
  await tap(page, 'b-start-el');
  await M2.tutorial(page, tag);
  await M2.home(page, tag);
  await M2.run(page, tag, () => duelChecks(page, tag));
  await M2.screens(page, tag);
  await M2.daily(page, tag);
  await M2.resumeAndWin(page, tag);
  errors.forEach((e) => check(false, e));
  await ctx.close();
}

/** Inside a duel: HUD, relic bar, strokes outside / inside the 주문서, rune guide, pause → settings. */
async function duelChecks(page, tag) {
  const st = await page.evaluate(() => { const s = window.__rc.game.state; return { foe: s.enemy && s.enemy.name, hp: s.player.hp, shapes: s.shapes }; });
  check(!!st.foe && st.hp > 0, `${tag}: duel state (foe ${st.foe})`);
  check(await countWidgets(page, 'rune-') === st.shapes.length, `${tag}: known-rune strip shows ${st.shapes.length} runes`);
  check(await hasText(page, st.foe), `${tag}: top HUD shows the foe name`);
  check(await page.evaluate(() => { const s = window.__rc.scenes.stack.find((x) => x.id === 'duel'); return !!s && s.debug.mode === 'run'; }), `${tag}: relic bar in the duel HUD (run mode)`);
  await auditLayout(page, `${tag} duel`); await shot(page, `${tag}-08-duel`);

  // a stroke started outside the pad (in the arena) never casts
  const before = await duelUi(page);
  const lastBefore = await page.evaluate(() => window.__rc.input.last && window.__rc.input.last.t);
  await drawStroke(page, circle(108, 130, 40));
  await page.waitForTimeout(250);
  const after = await duelUi(page);
  check(after.casts === before.casts && after.fizzles === before.fizzles, `${tag}: arena stroke does not cast (${JSON.stringify(after)})`);
  check(await page.evaluate((t) => (window.__rc.input.last && window.__rc.input.last.t) === t, lastBefore), `${tag}: arena stroke leaves Input.last alone`);

  // a circle inside the pad: live chip while drawing → stamp on release → cast
  // the real foe may smear the pad or stagger the player mid-test: clear smears, retry once
  let chip = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.evaluate(() => { const s = window.__rc.game.state; if (s.smears) s.smears.length = 0; });
    const c0 = (await duelUi(page)).casts;
    chip = null;
    await drawStroke(page, circle(PAD.x + 92, PAD.y + 66, 36), {
      hold: async (i) => {
        if (i === 30) {
          await page.waitForTimeout(90);
          chip = await page.evaluate(() => { const s = window.__rc.scenes.stack.find((x) => x.id === 'duel'); return (s && s.debug.pad.chip) || null; });
        }
      },
    });
    await page.waitForTimeout(120);
    if ((await duelUi(page)).casts > c0 && chip) break;
    if (process.env.DBG) console.log('  retry stroke', await page.evaluate(() => JSON.stringify(window.__rc.input.last && window.__rc.input.last.g.reason)));
    await page.waitForTimeout(900);
  }
  const after2 = await duelUi(page);
  check(!!chip, `${tag}: live chip shows while drawing (${chip})`);
  const stamp = await page.evaluate(() => { const s = window.__rc.scenes.stack.find((x) => x.id === 'duel'); return (s && s.debug.pad.stamp) || null; });
  check(!!stamp, `${tag}: stamp after release`);
  check(stamp && /(완벽|좋음|흐림)/.test(stamp) && !/불발/.test(stamp), `${tag}: circle stamps as a spell (${stamp})`);
  await shot(page, `${tag}-09-stamp`);
  const cast = after2;
  check(cast.casts >= after.casts + 1, `${tag}: the circle fires a cast (${cast.casts - after.casts})`);

  // rune guide from the strip
  await tap(page, 'rune-flick'); await page.waitForTimeout(700);
  check(await page.evaluate(() => window.__rc.ui.hasText(window.__rc.data.spell(window.__rc.game.state.element, 'flick').name)), `${tag}: tapping a known rune shows its guide`);

  // pause → settings → back → resume
  await tap(page, 'hud-pause'); await sceneIs(page, 'pause');
  await tap(page, 'b-settings'); await sceneIs(page, 'settings');
  await auditLayout(page, `${tag} settings`);
  await tap(page, 's-intent'); await page.keyboard.press('Escape'); await sceneIs(page, 'pause');
  check(await page.evaluate(() => window.__rc.settings.alwaysIntent === true), `${tag}: 항상 의도 표시 toggles`);
  await tap(page, 'b-resume'); await sceneIs(page, 'duel');
}

async function landscape(browser, port) {
  console.log('— landscape phone 844x390');
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = watchConsole(page, 'landscape');
  await page.goto(`http://127.0.0.1:${port}/${MODES.stub}`);
  await sceneIs(page, 'title', 15000);
  await page.waitForTimeout(200);
  check(await page.evaluate(() => window.__rc.landscapeBlock === true), 'landscape phone shows the rotate overlay');
  check(await hasText(page, '세로로 돌려주세요'), 'rotate text 세로로 돌려주세요');
  await auditLayout(page, 'landscape'); await shot(page, 'landscape-844x390');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  check(!(await hasText(page, '세로로 돌려주세요')), 'portrait hides the rotate overlay');
  errors.forEach((e) => check(false, e));
  await ctx.close();
}

async function desktop(browser, port) {
  console.log('— desktop window 1280x800');
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errors = watchConsole(page, 'desktop');
  await page.goto(`http://127.0.0.1:${port}/${MODES.stub}`);
  await sceneIs(page, 'title', 15000);
  check(!(await hasText(page, '세로로 돌려주세요')), 'desktop window: no rotate overlay');
  const r = await page.evaluate(() => window.__rc.view.rect);
  check(Math.abs(r.x + r.w / 2 - 640) < 2, `desktop: portrait frame centred (${Math.round(r.x)}, ${Math.round(r.w)}×${Math.round(r.h)})`);
  await auditLayout(page, 'desktop title'); await shot(page, 'desktop-1280x800-title');
  await page.evaluate(() => { window.__rc.save.data.hintSeen = true; window.__rc.startDuel('lightning'); });
  await sceneIs(page, 'duel'); await page.waitForTimeout(1500);
  await auditLayout(page, 'desktop duel'); await shot(page, 'desktop-1280x800-duel');
  await page.keyboard.press('Escape'); check(await sceneIs(page, 'pause'), 'desktop: Esc pauses');
  errors.forEach((e) => check(false, e));
  await ctx.close();
}

function precacheList() {
  console.log('— service worker precache list');
  const src = path.resolve(__dirname, '../../src');
  const sw = fs.readFileSync(path.join(src, 'sw.js'), 'utf8');
  const core = [...sw.match(/const CORE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((u) => u !== './');
  for (const f of core) check(fs.existsSync(path.join(src, f)), `precache entry exists: ${f}`);
  check(new Set(core).size === core.length, 'precache list has no duplicates');
  const walk = (d) => fs.readdirSync(path.join(src, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]));
  const shell = [...walk('js/ui'), ...walk('js/audio'), ...walk('js/input').filter((f) => !f.endsWith('lab.js')), 
    ...walk('fonts').filter((f) => f.endsWith('.woff2')), ...walk('icons'), 'js/main.js', 'js/contract.js', 'index.html', 'manifest.webmanifest'];
  for (const f of shell) check(core.includes(f), `precache lists ${f}`);
  check(/const VERSION = '2\./.test(sw), 'service worker cache version is 2.x');
  const man = JSON.parse(fs.readFileSync(path.join(src, 'manifest.webmanifest'), 'utf8'));
  check(man.orientation === 'portrait', 'manifest orientation is portrait');
}

async function errorBoundary(browser, port) {
  console.log('— error boundary');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/${MODES.stub}`);
  await sceneIs(page, 'title', 15000);
  await page.evaluate(() => { setTimeout(() => { throw new Error('테스트용 오류'); }, 0); });
  await page.waitForTimeout(300);
  await shot(page, 'error-card');
  check(await page.evaluate(() => { const c = document.getElementById('game'), g = c.getContext('2d'); const d = g.getImageData(Math.round(c.width / 2), 0, 1, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] > 230 && d[i + 1] > 180 && d[i + 2] < 110) return true; return false; }), 'uncaught error shows the friendly error card (canvas)');
  await page.mouse.click(195, 500); await sceneIs(page, 'title', 15000);
  await ctx.close();
}

async function offline(browser, port) {
  console.log('— offline after first load (service worker)');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = watchConsole(page, 'offline');
  await page.goto(`http://127.0.0.1:${port}/?nofs`);
  await sceneIs(page, 'title', 15000);
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 8000 }).catch(() => {});
  await page.waitForFunction(async () => {
    const keys = await caches.keys(); if (!keys.length) return false;
    const c = await caches.open(keys[0]);
    const urls = performance.getEntriesByType('resource').map((e) => e.name.split('?')[0]).filter((u) => u.startsWith(location.origin) && !u.endsWith('/duel/index.js'));
    for (const u of urls) if (!(await c.match(u))) return false;
    return true;
  }, null, { timeout: 12000, polling: 300 }).catch(() => check(false, 'service worker did not cache the loaded modules'));
  await ctx.setOffline(true);
  await page.reload();
  check(await sceneIs(page, 'title', 15000), 'title loads offline');
  await page.evaluate(() => { window.__rc.save.data.hintSeen = true; window.__rc.startDuel('fire'); });
  check(await sceneIs(page, 'duel'), 'duel works offline');
  await ctx.setOffline(false);
  errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)).forEach((e) => check(false, e));
  await ctx.close();
}

(async () => {
  const { chromium } = loadPlaywright();
  const srv = await start(0); const port = srv.address().port;
  const browser = await chromium.launch();
  const only = (process.env.ONLY || '').split(',').filter(Boolean);
  const want = (k) => !only.length || only.includes(k);
  const modes = (process.env.MODES || 'stub,real').split(',');
  try {
    if (want('flow')) for (const mode of modes) for (const size of SIZES) await flow(browser, port, size, mode);
    if (want('landscape')) await landscape(browser, port);
    if (want('desktop')) await desktop(browser, port);
    if (want('pwa')) precacheList();
    if (want('error')) await errorBoundary(browser, port);
    if (want('offline')) await offline(browser, port);
  } catch (e) { check(false, `crashed: ${e.stack || e}`); }
  await browser.close(); srv.close();
  console.log(failures.length ? `\nFAILED (${failures.length})` : '\nall UI e2e checks passed');
  process.exit(failures.length ? 1 : 0);
})();
