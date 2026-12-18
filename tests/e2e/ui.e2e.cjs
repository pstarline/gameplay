// UI e2e (portrait duel, v2). For each size × module set (?stub=all and the real modules):
// boot with no console errors → title → quiz (8 questions) → element reveal → duel (first-duel hint) →
// a synthetic circle in the 주문서 shows the live chip, then the stamp, and fires a cast → a stroke
// started outside the pad does not cast → pause / settings → result screen. Plus: the landscape
// overlay at 844×390, a desktop window, the service-worker precache list, the error card, offline.
// Screenshots: tests/e2e/out/ (not committed). Run: node tests/e2e/ui.e2e.cjs  (ONLY=flow,landscape,…)
const fs = require('fs');
const path = require('path');
const { start } = require('./server.cjs');
const { loadPlaywright, check, failures, watchConsole, sceneIs, auditLayout, shot } = require('./helpers.cjs');

const SIZES = [[360, 640, 3], [390, 844, 3], [768, 1024, 2]];
const MODES = { stub: '?stub=all&nosw&nofs', real: '?nosw&nofs' };
const PAD = { x: 8, y: 250, w: 200, h: 128 };

async function toClient(page, x, y) { return page.evaluate(([a, b]) => window.__rc.view.toClient(a, b), [x, y]); }

/** Logical-px polyline through the mouse; `hold(i)` can inspect mid-stroke. */
async function drawStroke(page, pts, { hold } = {}) {
  let c = await toClient(page, ...pts[0]);
  await page.mouse.move(c.x, c.y); await page.mouse.down();
  for (let i = 1; i < pts.length; i++) {
    c = await toClient(page, ...pts[i]);
    await page.mouse.move(c.x, c.y, { steps: 2 });
    if (hold) await hold(i);
  }
  await page.mouse.up();
}
const circle = (cx, cy, r, n = 36, turns = 1.06) => Array.from({ length: n + 1 }, (_, i) => {
  const a = -Math.PI / 2 + (i / n) * Math.PI * 2 * turns; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
});

async function answerQuiz(page) {
  for (let i = 0; i < 12; i++) {
    if (await page.evaluate(() => document.body.dataset.scene !== 'quiz')) break;
    await page.click('.scr-quiz .answer[data-i="1"]');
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
  check(v.integer, `${tag}: integer pixel scale (k=${v.k})`);
  check(v.rect.x >= -0.5 && v.rect.y >= -0.5 && v.rect.x + v.rect.w <= w + 0.5 && v.rect.y + v.rect.h <= h + 0.5, `${tag}: frame inside the viewport`);
  await auditLayout(page, `${tag} title`); await shot(page, `${tag}-01-title`);

  // ── quiz → reveal ──
  await page.click('.b-quiz'); await sceneIs(page, 'quiz');
  await page.click('.b-quiz-start'); await page.waitForTimeout(300);
  await auditLayout(page, `${tag} quiz`); await shot(page, `${tag}-02-quiz`);
  const nQ = await page.evaluate(() => window.__rc.data.questions.length);
  check(nQ === 8, `${tag}: 8 quiz questions (${nQ})`);
  await answerQuiz(page);
  check(await sceneIs(page, 'reveal'), `${tag}: quiz completes to the element reveal`);
  await page.waitForTimeout(1300);
  const el = await page.evaluate(() => window.__rc.save.data.quiz && window.__rc.save.data.quiz.top);
  check(!!el, `${tag}: quiz result saved (${el})`);
  check(await page.locator('.scr-reveal .sig').count() === 4, `${tag}: reveal lists the 4 starting runes`);
  await auditLayout(page, `${tag} reveal`); await shot(page, `${tag}-03-reveal`);

  // ── duel ──
  await page.click('.scr-reveal .b-start-el');
  check(await sceneIs(page, 'hint'), `${tag}: first duel shows the hint overlay`);
  await page.waitForTimeout(250);
  await auditLayout(page, `${tag} hint`); await shot(page, `${tag}-04-hint`);
  await page.click('.b-hint-ok');
  check(await sceneIs(page, 'duel'), `${tag}: duel starts`);
  await page.waitForTimeout(1600);
  const st = await page.evaluate(() => { const s = window.__rc.game.state; return { foe: s.enemy && s.enemy.name, hp: s.player.hp, shapes: s.shapes }; });
  check(!!st.foe && st.hp > 0, `${tag}: duel state (foe ${st.foe})`);
  check(await page.locator('.pad-strip .rune-slot').count() === st.shapes.length, `${tag}: known-rune strip shows ${st.shapes.length} runes`);
  check((await page.locator('.foe-name').textContent()).length > 0, `${tag}: top HUD shows the foe name`);
  await auditLayout(page, `${tag} duel`); await shot(page, `${tag}-05-duel`);

  // a stroke started outside the pad (in the arena) never casts
  const before = await duelUi(page);
  const lastBefore = await page.evaluate(() => window.__rc.input.last && window.__rc.input.last.t);
  await drawStroke(page, circle(108, 130, 40));
  await page.waitForTimeout(250);
  const after = await duelUi(page);
  check(after.casts === before.casts && after.fizzles === before.fizzles, `${tag}: arena stroke does not cast (${JSON.stringify(after)})`);
  check(await page.evaluate((t) => (window.__rc.input.last && window.__rc.input.last.t) === t, lastBefore), `${tag}: arena stroke leaves Input.last alone`);
  check(await page.locator('.pad-stamp:not([hidden])').count() === 0, `${tag}: no stamp for an arena stroke`);

  // a circle inside the pad: live chip while drawing → stamp on release → cast
  let chip = null;
  await drawStroke(page, circle(PAD.x + 92, PAD.y + 66, 36), {
    hold: async (i) => {
      if (i === 30) {
        await page.waitForTimeout(90);
        chip = await page.evaluate(() => { const c = document.querySelector('.pad-chip'); return c && !c.hidden ? c.textContent : null; });
        await shot(page, `${tag}-06-drawing`);
      }
    },
  });
  check(!!chip, `${tag}: live chip shows while drawing (${chip})`);
  await page.waitForTimeout(120);
  const stamp = await page.evaluate(() => { const s = document.querySelector('.pad-stamp'); return s && !s.hidden ? { text: s.textContent, cls: s.className } : null; });
  check(!!stamp, `${tag}: stamp after release`);
  check(stamp && /q-(perfect|good|faint)/.test(stamp.cls), `${tag}: circle stamps as a spell (${stamp && stamp.text})`);
  await shot(page, `${tag}-07-stamp`);
  const cast = await duelUi(page);
  check(cast.casts === after.casts + 1, `${tag}: the circle fires a cast (${cast.casts - after.casts})`);
  await auditLayout(page, `${tag} stamp`);

  // rune guide from the strip
  await page.click('.pad-strip .rune-slot[data-shape="flick"]'); await page.waitForTimeout(700);
  check(await page.locator('.pad-caption:not([hidden])').count() === 1, `${tag}: tapping a known rune shows its guide`);
  await auditLayout(page, `${tag} guide`); await shot(page, `${tag}-08-guide`);

  // pause → settings → back → resume
  await page.click('.hud-pause'); await sceneIs(page, 'pause');
  await auditLayout(page, `${tag} pause`); await shot(page, `${tag}-09-pause`);
  await page.click('.scr-pause .b-settings'); await sceneIs(page, 'settings');
  await auditLayout(page, `${tag} settings`); await shot(page, `${tag}-10-settings`);
  await page.click('.s-intent'); await page.keyboard.press('Escape'); await sceneIs(page, 'pause');
  check(await page.evaluate(() => window.__rc.settings.alwaysIntent === true), `${tag}: 항상 의도 표시 toggles`);
  await page.click('.scr-pause .b-resume'); await sceneIs(page, 'duel');

  // result screen (stub game: debug win; real engine: wait is too long, so only with the stub)
  const canDebug = await page.evaluate(() => !!(window.__rc.game && window.__rc.game.debug));
  if (canDebug) {
    await page.evaluate(() => window.__rc.game.debug.win());
    check(await sceneIs(page, 'outcome', 4000), `${tag}: win shows the result screen`);
    check((await page.locator('.outcome-title').textContent()).includes('승리'), `${tag}: 승리 title`);
    await page.waitForTimeout(250);
    await auditLayout(page, `${tag} outcome`); await shot(page, `${tag}-11-outcome`);
    await page.click('.b-change'); check(await sceneIs(page, 'picker'), `${tag}: 속성 바꾸기 opens the picker`);
    check(await page.locator('.el-tab').count() === 10, `${tag}: picker shows 10 elements`);
    await page.click('.el-tab[data-el="water"]'); await page.waitForTimeout(150);
    await auditLayout(page, `${tag} picker`); await shot(page, `${tag}-12-picker`);
    await page.click('.scr-picker .b-start-el'); await sceneIs(page, 'duel');
    check(await page.evaluate(() => window.__rc.game.state.element === 'water'), `${tag}: duel restarts with the new element`);
    await page.evaluate(() => window.__rc.game.debug.lose());
    check(await sceneIs(page, 'outcome', 4000), `${tag}: loss shows the result screen`);
    check((await page.locator('.outcome-title').textContent()).includes('패배'), `${tag}: 패배 title`);
    await page.click('.b-again'); check(await sceneIs(page, 'duel'), `${tag}: 다시 하기 restarts the duel`);
  }
  errors.forEach((e) => check(false, e));
  await ctx.close();
}

async function landscape(browser, port) {
  console.log('— landscape phone 844x390');
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = watchConsole(page, 'landscape');
  await page.goto(`http://127.0.0.1:${port}/${MODES.stub}`);
  await sceneIs(page, 'title', 15000);
  check(await page.locator('#rotate').isVisible(), 'landscape phone shows the rotate overlay');
  check((await page.locator('#rotate b').textContent()).includes('세로로 돌려주세요'), 'rotate text 세로로 돌려주세요');
  await auditLayout(page, 'landscape'); await shot(page, 'landscape-844x390');
  await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(200);
  check(!(await page.locator('#rotate').isVisible()), 'portrait hides the rotate overlay');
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
  check(!(await page.locator('#rotate').isVisible()), 'desktop window: no rotate overlay');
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
  const shell = [...walk('js/ui'), ...walk('js/audio'), ...walk('js/input').filter((f) => !f.endsWith('lab.js')), ...walk('css'),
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
  check(await page.locator('#fatal').isVisible(), 'uncaught error shows the friendly error card');
  await auditLayout(page, 'error card'); await shot(page, 'error-card');
  await page.click('#fatal .btn'); await sceneIs(page, 'title', 15000);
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
