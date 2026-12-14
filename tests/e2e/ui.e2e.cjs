// UI e2e (stubs for engine/input/art; real data when present):
// boot → title → quiz (every element reachable) → result → browser → practice → run → HUD →
// pause/resume → settings persist (lefty) → reward → death → codex; layout audit at 5 landscape
// sizes + portrait rotate screen; no console errors. Run: node tests/e2e/ui.e2e.cjs
const { start } = require('./server.cjs');
const { loadPlaywright, check, failures, watchConsole, sceneIs, auditLayout, shot } = require('./helpers.cjs');

const SIZES = [[640, 360], [740, 360], [844, 390], [932, 430], [1280, 720]];
const QUERY = process.env.QUERY || '?stub=game,input,art&nosw&nofs';

async function answerQuizFor(page, el) {
  // pick, on every question, an answer that gives points to `el`
  for (let i = 0; i < 12; i++) {
    const done = await page.evaluate(() => document.body.dataset.scene !== 'quiz');
    if (done) break;
    const idx = await page.evaluate((target) => {
      const btns = [...document.querySelectorAll('.scr-quiz .answer')];
      const k = btns.findIndex((b) => (b.dataset.el || '').split(',').includes(target));
      return k >= 0 ? k : 0;
    }, el);
    await page.click(`.scr-quiz .answer[data-i="${idx}"]`);
    await page.waitForTimeout(300);
  }
}

async function drawStroke(page, pts) {
  const r = await page.evaluate(() => window.__rc.view.rect);
  const P = ([x, y]) => [r.x + (x / 384) * r.w, r.y + (y / 216) * r.h];
  await page.mouse.move(...P(pts[0])); await page.mouse.down();
  for (const p of pts.slice(1)) { await page.mouse.move(...P(p), { steps: 6 }); }
  await page.mouse.up();
}

async function flow(browser, port, [w, h], { full, quizEl }) {
  const tag = `${w}x${h}`;
  console.log(`— ${tag}`);
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  const errors = watchConsole(page, tag);
  await page.goto(`http://127.0.0.1:${port}/${QUERY}`);
  await sceneIs(page, 'title', 10000);
  await page.waitForTimeout(300);
  await auditLayout(page, `${tag} title`); await shot(page, `${tag}-01-title`);

  await page.click('.b-quiz'); await sceneIs(page, 'quiz');
  await auditLayout(page, `${tag} quiz intro`); await shot(page, `${tag}-02-quiz-intro`);
  await page.click('.b-quiz-start'); await page.waitForTimeout(300);
  await auditLayout(page, `${tag} quiz q1`); await shot(page, `${tag}-03-quiz-q1`);
  // back button returns to the previous question
  await page.click('.scr-quiz .answer[data-i="0"]'); await page.waitForTimeout(300);
  await page.click('.scr-quiz .b-back'); await page.waitForTimeout(250);
  check(await page.evaluate(() => /질문 1/.test(document.querySelector('.q-label').textContent)), `${tag} quiz back goes to question 1`);
  await answerQuizFor(page, quizEl);
  await sceneIs(page, 'result');
  await page.waitForTimeout(1600);
  const name = await page.evaluate(() => document.querySelector('.result-name').textContent);
  const want = await page.evaluate((e) => window.__rc.element(e).name, quizEl);
  check(name === want, `${tag} quiz result ${quizEl}: got ${name}`);
  await auditLayout(page, `${tag} result`); await shot(page, `${tag}-04-result`);

  await page.click('.scr-result .b-browse'); await sceneIs(page, 'browser');
  check(await page.locator('.el-tab').count() === 10, `${tag} browser shows 10 elements`);
  check(await page.locator('.spell-row').count() === 8, `${tag} browser shows 8 spells`);
  check(await page.locator('.spell-row .lock-tag').count() === 5, `${tag} 5 locked shapes marked 판 중 습득`);
  await page.click('.el-tab[data-el="lightning"]'); await page.waitForTimeout(150);
  await auditLayout(page, `${tag} browser`); await shot(page, `${tag}-05-browser`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'result');

  await page.click('.scr-result .b-start-el'); await sceneIs(page, 'practice');
  await page.waitForTimeout(300);
  await auditLayout(page, `${tag} practice`); await shot(page, `${tag}-06-practice`);
  if (full) {
    // draw a triangle on the right side; the stub engine should register a cast or fizzle
    await drawStroke(page, [[290, 60], [330, 130], [250, 130], [290, 60]]);
    await page.waitForTimeout(200);
    const st = await page.evaluate(() => window.__rc.game.stats);
    check(st.casts + st.fizzles >= 1, `${tag} a drawn rune reaches the engine (casts ${st.casts}, fizzles ${st.fizzles})`);
    await page.click('.hud-guide'); await page.waitForTimeout(200);
    await auditLayout(page, `${tag} rune guide`); await shot(page, `${tag}-07-guide`);
    await page.click('.tut .b-guide-close');
  }
  await page.click('.tut .b-skip'); await page.waitForTimeout(150);
  await page.click('.tut .b-go'); await sceneIs(page, 'run');
  await page.waitForTimeout(500);
  check(await page.locator('.hud .hp').isVisible(), `${tag} HUD hp visible`);
  check(await page.locator('.hud .rule').isVisible(), `${tag} HUD rule gauge visible`);
  check(await page.locator('.hud .shape-slot').count() >= 3, `${tag} HUD known shapes`);
  await auditLayout(page, `${tag} run`); await shot(page, `${tag}-08-run`);

  await page.click('.hud-pause'); await sceneIs(page, 'pause');
  check(await page.evaluate(() => window.__rc.scenes.stack.find((s) => s.id === 'run') != null), `${tag} run stays under pause`);
  await auditLayout(page, `${tag} pause`); await shot(page, `${tag}-09-pause`);
  await page.click('.b-resume'); await sceneIs(page, 'run');
  await page.keyboard.press('Escape'); await sceneIs(page, 'pause');
  await page.click('.scr-pause .b-settings'); await sceneIs(page, 'settings');
  await auditLayout(page, `${tag} settings`); await shot(page, `${tag}-10-settings`);
  await page.click('.s-lefty'); await page.waitForTimeout(100);
  check(await page.evaluate(() => document.body.classList.contains('lefty')), `${tag} lefty applied`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'pause');
  await page.keyboard.press('Escape'); await sceneIs(page, 'run');

  if (full) {
    await page.evaluate(() => window.__rc.game.debug.boss());
    await page.evaluate(() => window.__rc.game.debug.twist('sequence'));
    await page.waitForTimeout(400);
    await auditLayout(page, `${tag} boss`); await shot(page, `${tag}-11-boss-sequence`);
    await page.evaluate(() => window.__rc.game.debug.twist('inkfog'));
    await page.waitForTimeout(200); await shot(page, `${tag}-12-inkfog`);
    await page.evaluate(() => window.__rc.game.debug.twist(null));
  }
  await page.evaluate(() => window.__rc.game.debug.reward()); await sceneIs(page, 'reward');
  await page.waitForTimeout(600);
  await auditLayout(page, `${tag} reward`); await shot(page, `${tag}-13-reward`);
  await page.click('.reward-card[data-i="0"]'); await sceneIs(page, 'run');
  await page.waitForTimeout(200);
  check(await page.locator('.hud .shape-slot').count() >= 4, `${tag} learned shape shows in HUD`);

  await page.evaluate(() => window.__rc.game.debug.die()); await sceneIs(page, 'results', 6000);
  await page.waitForTimeout(400);
  await auditLayout(page, `${tag} death`); await shot(page, `${tag}-14-death`);
  await page.click('.b-codex'); await sceneIs(page, 'codex');
  check(await page.locator('.spell-row').count() === 8, `${tag} codex lists spells`);
  await auditLayout(page, `${tag} codex`); await shot(page, `${tag}-15-codex`);
  await page.click('.t-enemies'); await page.waitForTimeout(100);
  await auditLayout(page, `${tag} codex enemies`); await shot(page, `${tag}-16-codex-enemies`);
  await page.click('.t-records'); await page.waitForTimeout(100);
  await auditLayout(page, `${tag} codex records`);

  // settings persist after reload
  await page.reload(); await sceneIs(page, 'title', 10000);
  check(await page.evaluate(() => window.__rc.settings.lefty === true && document.body.classList.contains('lefty')), `${tag} lefty persisted`);
  check(await page.locator('.b-continue').count() === 0, `${tag} no continue after death`);
  await page.click('.b-settings'); await sceneIs(page, 'settings');
  check(await page.locator('.s-lefty .switch.on').count() === 1, `${tag} settings shows lefty on`);
  check(/v\d/.test(await page.locator('.version').textContent()), `${tag} version string shown`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'title');

  errors.forEach((e) => check(false, e));
  await ctx.close();
}

async function reachability(browser, port) {
  console.log('— every element reachable as a quiz result');
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  const errors = watchConsole(page, 'quiz');
  await page.goto(`http://127.0.0.1:${port}/${QUERY}`);
  await sceneIs(page, 'title', 10000);
  const els = await page.evaluate(() => Object.keys(window.__rc.DATA.ELEMENT_DATA));
  for (const el of els) {
    await page.evaluate(() => { window.__rc.scenes.go('title'); window.__rc.scenes.push('quiz'); });
    await page.click('.b-quiz-start');
    await answerQuizFor(page, el);
    await sceneIs(page, 'result');
    const top = await page.evaluate(() => window.__rc.save.data.quiz.top);
    check(top === el, `quiz can recommend ${el} (got ${top})`);
  }
  errors.forEach((e) => check(false, e));
  await ctx.close();
}

async function portrait(browser, port) {
  console.log('— portrait 390x844');
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  const errors = watchConsole(page, 'portrait');
  await page.goto(`http://127.0.0.1:${port}/${QUERY}`);
  await sceneIs(page, 'title', 10000);
  check(await page.locator('#rotate').isVisible(), 'portrait shows the rotate screen');
  check((await page.locator('#rotate b').textContent()).includes('가로로 돌려주세요'), 'rotate text');
  await auditLayout(page, 'portrait'); await shot(page, 'portrait-390x844');
  errors.forEach((e) => check(false, e));
  await ctx.close();
}

async function continueRun(browser, port) {
  console.log('— continue a run from its checkpoint (이어하기)');
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  const errors = watchConsole(page, 'continue');
  await page.goto(`http://127.0.0.1:${port}/${QUERY}`);
  await sceneIs(page, 'title', 10000);
  await page.evaluate(() => window.__rc.startRun({ element: 'water' }));
  await sceneIs(page, 'run');
  check(await page.evaluate(() => !!localStorage.getItem('rune-caster.run.v1')), 'checkpoint saved at room start');
  await page.reload(); await sceneIs(page, 'title', 10000);
  check(await page.locator('.b-continue').count() === 1, 'title offers 이어하기');
  await auditLayout(page, 'title with continue'); await shot(page, '844x390-00-title-continue');
  await page.click('.b-continue'); await sceneIs(page, 'run');
  check(await page.evaluate(() => window.__rc.game.state.element === 'water'), 'continued run keeps its element');
  errors.forEach((e) => check(false, e));
  await ctx.close();
}

async function errorBoundary(browser, port) {
  console.log('— error boundary');
  const ctx = await browser.newContext({ viewport: { width: 640, height: 360 }, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${port}/${QUERY}`);
  await sceneIs(page, 'title', 10000);
  await page.evaluate(() => { setTimeout(() => { throw new Error('테스트용 오류'); }, 0); });
  await page.waitForTimeout(300);
  check(await page.locator('#fatal').isVisible(), 'uncaught error shows the friendly error card');
  check((await page.locator('#fatal .btn').textContent()).includes('다시 시작'), 'error card has 다시 시작');
  await auditLayout(page, 'error card'); await shot(page, '640x360-99-error');
  await page.click('#fatal .btn'); await sceneIs(page, 'title', 10000);
  check(!(await page.locator('#fatal').isVisible()), '다시 시작 reloads the game');
  await ctx.close();
}

async function offline(browser, port) {
  console.log('— offline after first load (service worker)');
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 } });
  const page = await ctx.newPage();
  const errors = watchConsole(page, 'offline');
  const q = QUERY.replace(/&?nosw/, '');
  await page.goto(`http://127.0.0.1:${port}/${q}`);
  await sceneIs(page, 'title', 10000);
  await page.waitForFunction(() => navigator.serviceWorker && navigator.serviceWorker.controller, null, { timeout: 8000 }).catch(() => {});
  // wait until the worker cached the modules the page loaded
  await page.waitForFunction(async () => {
    const keys = await caches.keys(); if (!keys.length) return false;
    const c = await caches.open(keys[0]);
    const urls = performance.getEntriesByType('resource').map((e) => e.name.split('?')[0]).filter((u) => u.startsWith(location.origin));
    for (const u of urls) if (!(await c.match(u))) return false;
    return true;
  }, null, { timeout: 10000, polling: 300 }).catch(() => check(false, 'service worker did not cache the loaded modules'));
  check(await page.evaluate(async () => (await caches.keys()).some((k) => k.startsWith('rune-caster-'))), 'versioned cache exists');
  await ctx.setOffline(true);
  if (process.env.DEBUG) page.on('response', (r) => { if (r.status() >= 400) console.log('  offline miss', r.status(), r.url()); });
  await page.reload();
  check(await sceneIs(page, 'title', 10000), 'title loads offline');
  if (await page.locator('.b-practice').count()) { await page.click('.b-practice'); check(await sceneIs(page, 'practice'), 'practice works offline'); }
  await ctx.setOffline(false);
  if (process.env.DEBUG) console.log(errors.join('\n'));
  errors.filter((e) => !/ERR_INTERNET_DISCONNECTED|Failed to load resource/.test(e)).forEach((e) => check(false, e));
  await ctx.close();
}

(async () => {
  const { chromium } = loadPlaywright();
  const srv = await start(0); const port = srv.address().port;
  const browser = await chromium.launch();
  const els = ['fire', 'ice', 'lightning', 'nature', 'arcane'];
  const only = (process.env.ONLY || '').split(',').filter(Boolean);
  const want = (k) => !only.length || only.includes(k);
  try {
    if (want('flow')) for (let i = 0; i < SIZES.length; i++) await flow(browser, port, SIZES[i], { full: i === 2 || i === 4, quizEl: els[i] });
    if (want('quiz')) await reachability(browser, port);
    if (want('portrait')) await portrait(browser, port);
    if (want('continue')) await continueRun(browser, port);
    if (want('error')) await errorBoundary(browser, port);
    if (want('offline')) await offline(browser, port);
  } catch (e) { check(false, `crashed: ${e.stack || e}`); }
  await browser.close(); srv.close();
  console.log(failures.length ? `\nFAILED (${failures.length})` : '\nall UI e2e checks passed');
  process.exit(failures.length ? 1 : 0);
})();
