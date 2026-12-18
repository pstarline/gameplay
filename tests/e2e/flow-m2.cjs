// M2 e2e steps shared by ui.e2e.cjs: tutorial, home, run (intro → duel → reward → next duel → pause → end),
// spellbook, achievements, practice, daily, settings. Works with the stubs and with the real modules
// (real engine: the duel is won / lost through Game._G; stub engine: through game.debug).
const { check, sceneIs, auditLayout, shot } = require('./helpers.cjs');

const stack = (page) => page.evaluate(() => window.__rc.scenes.stack.map((s) => s.id).join('>'));
const top = (page) => page.evaluate(() => window.__rc.scenes.id);

async function winDuel(page) {
  return page.evaluate(() => {
    const g = window.__rc.game; if (!g) return false;
    if (g.debug && g.debug.win) { g.debug.win(); return true; }
    if (g._G && g._G.checkEnemy) { g._G.state.enemy.hp = 0; g._G.checkEnemy(); return true; }
    return false;
  });
}
async function loseRun(page) {
  return page.evaluate(() => {
    const g = window.__rc.game; if (!g) return false;
    if (g.debug && g.debug.lose) { g.debug.lose(); return true; }
    if (g._G && g._G.hurtPlayer) { g._G.hurtPlayer(99999, 'strike'); return true; }
    return false;
  });
}
async function closeHint(page) {
  if ((await top(page)) === 'hint') { await page.click('.b-hint-ok'); await page.waitForTimeout(200); }
}

/** First launch after the reveal: the interactive tutorial (or skip it when it can't be driven). */
async function tutorial(page, tag) {
  check(await sceneIs(page, 'duel'), `${tag}: reveal leads to the tutorial duel`);
  const m = await page.evaluate(() => { const s = window.__rc.scenes.top; return s.debug && s.debug.mode; });
  check(m === 'tutorial', `${tag}: tutorial mode (${m})`);
  await page.waitForTimeout(500);
  const txt = await page.evaluate(() => { const t = document.querySelector('.tut-text'); return t && t.textContent; });
  check(!!txt, `${tag}: tutorial shows the step text (${txt})`);
  check(await page.locator('.tut-dot').count() >= 3, `${tag}: tutorial step dots`);
  await auditLayout(page, `${tag} tutorial`); await shot(page, `${tag}-04-tutorial`);
  const drivable = await page.evaluate(() => !!(window.__rc.game.debug && window.__rc.game.debug.tutorialStep));
  if (drivable) {
    const steps = await page.evaluate(() => window.__rc.game.state.tutorial.steps);
    const seen = new Set([txt]);
    for (let i = 0; i < steps; i++) {
      await page.evaluate(() => window.__rc.game.debug.tutorialStep()); await page.waitForTimeout(150);
      seen.add(await page.evaluate(() => document.querySelector('.tut-text').textContent));
    }
    check(seen.size >= steps, `${tag}: tutorial advances through ${steps} steps (${seen.size} texts)`);
    check(await sceneIs(page, 'confirm', 4000), `${tag}: tutorial completion card`);
    await shot(page, `${tag}-05-tutorial-done`);
    await page.click('.b-cancel'); // 홈으로
  } else {
    await page.click('.b-skip-tut'); await sceneIs(page, 'confirm'); await page.click('.b-ok');
  }
  check(await sceneIs(page, 'title'), `${tag}: tutorial ends on the home screen`);
  check(await page.evaluate(() => window.__rc.save.data.tutorialDone === true), `${tag}: tutorialDone saved`);
}

async function home(page, tag) {
  await page.waitForTimeout(300);
  for (const c of ['.b-run', '.b-daily', '.b-practice', '.b-book', '.b-achv', '.b-settings', '.home-el']) check(await page.locator(c).count() === 1, `${tag}: home has ${c}`);
  await auditLayout(page, `${tag} home`); await shot(page, `${tag}-06-home`);
}

/** Run: intro → duel → win → reward → next duel → pause (relics) → end → summary → home. */
async function run(page, tag, duelChecks) {
  await page.click('.b-run');
  check(await sceneIs(page, 'runSetup'), `${tag}: 모험 시작 opens the run setup`);
  check(await page.locator('.rs-easy .switch.on').count() === 1, `${tag}: 견습 모드 suggested for the first run`);
  await auditLayout(page, `${tag} run setup`); await shot(page, `${tag}-06b-setup`);
  await page.click('.rs-easy'); await page.click('.b-go');
  await closeHint(page);
  check(await sceneIs(page, 'intro'), `${tag}: run starts with the duel intro card`);
  check((await page.locator('.intro-name').textContent()).length > 0, `${tag}: intro shows the foe name`);
  check(await page.locator('.scr-intro .rm-node').count() === 12, `${tag}: progress strip 3×4 nodes`);
  check(await page.locator('.scr-intro .rm-node.cur').count() === 1, `${tag}: current node highlighted`);
  check(await page.locator('.scr-intro .rm-node.boss').count() === 3, `${tag}: boss nodes distinct`);
  await auditLayout(page, `${tag} intro`); await shot(page, `${tag}-07-intro`);
  await page.click('.b-fight');
  check(await sceneIs(page, 'duel'), `${tag}: fight closes the intro`);
  await page.waitForTimeout(1200);
  if (duelChecks) await duelChecks();
  check(await winDuel(page), `${tag}: duel can be won (test hook)`);
  check(await sceneIs(page, 'reward', 5000), `${tag}: win offers the reward choice`);
  const n = await page.locator('.rw-card').count();
  check(n >= 1 && n <= 3, `${tag}: ${n} reward cards`);
  await page.waitForTimeout(400);
  await auditLayout(page, `${tag} reward`); await shot(page, `${tag}-10-reward`);
  check(await page.locator('.b-take:disabled').count() === (n > 1 ? 1 : 0), `${tag}: 가져가기 waits for a pick`);
  await page.click('.rw-card[data-i="0"]'); await page.waitForTimeout(150);
  check(await page.locator('.rw-detail:not([hidden])').count() === 1, `${tag}: tapping a card shows its details`);
  await page.click('.b-take');
  check(await sceneIs(page, 'intro', 4000), `${tag}: next duel intro after the reward`);
  const pos = await page.evaluate(() => { const s = window.__rc.game.state; return `${(s.run && s.run.floor) || s.floor}-${(s.run && s.run.duel) || s.duel}`; });
  check(pos === '1-2', `${tag}: second duel of floor 1 (${pos})`);
  await page.click('.b-fight'); await sceneIs(page, 'duel'); await page.waitForTimeout(300);
  check(await page.locator('.stage-tag').textContent() === '1-2', `${tag}: HUD shows the stage`);
  await page.click('.hud-pause'); await sceneIs(page, 'pause');
  check(await page.locator('.scr-pause .run-map').count() === 1, `${tag}: pause shows the run map`);
  check(await page.locator('.scr-pause .pause-relics').count() === 1, `${tag}: pause lists relics`);
  await auditLayout(page, `${tag} pause`); await shot(page, `${tag}-11-pause`);
  await page.click('.scr-pause .b-resume'); await sceneIs(page, 'duel');
  check(await page.evaluate(() => !!(window.__rc.save.data.run && window.__rc.save.data.run.cp)) || await page.evaluate(() => window.__rc.game.uiFallback === 'stub' || !window.__rc.game._G),
    `${tag}: checkpoint saved at duel start`);
  check(await loseRun(page), `${tag}: run can be lost (test hook)`);
  check(await sceneIs(page, 'summary', 5000), `${tag}: defeat shows the run summary`);
  await page.waitForTimeout(500);
  check((await page.locator('.sum-title').textContent()).includes('쓰러졌어요'), `${tag}: defeat title`);
  for (const c of ['.s-floor', '.s-time', '.s-acc', '.s-combo', '.s-parry']) check(await page.locator(c).count() === 1, `${tag}: summary stat ${c}`);
  check(await page.locator('.b-retry-run').count() === 1, `${tag}: 다시 도전`);
  await auditLayout(page, `${tag} summary`); await shot(page, `${tag}-12-summary`);
  const rec = await page.evaluate(() => window.__rc.save.data.records);
  check(rec.runs === 1 && rec.bestFloor >= 1, `${tag}: run recorded (${rec.runs} runs, best ${rec.bestFloor})`);
  check(await page.evaluate(() => !!window.__rc.save.data.achievements.first_run || Object.keys(window.__rc.save.data.achievements).length > 0), `${tag}: an achievement unlocked`);
  await page.click('.b-home'); check(await sceneIs(page, 'title'), `${tag}: summary → home`);
}

async function screens(page, tag) {
  await page.click('.b-book'); await sceneIs(page, 'book'); await page.waitForTimeout(600);
  check(await page.locator('.book-rune').count() === 8, `${tag}: spellbook lists 8 runes`);
  check(await page.locator('.rune-guide').count() === 8, `${tag}: spellbook drawing guides`);
  await auditLayout(page, `${tag} book`); await shot(page, `${tag}-13-book`);
  await page.click('.book-tab[data-el="ice"]'); await page.waitForTimeout(200);
  check((await page.locator('.book-name').textContent()).length > 0, `${tag}: spellbook element tab`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'title');

  await page.click('.b-achv'); await sceneIs(page, 'achv'); await page.waitForTimeout(300);
  const nb = await page.locator('.achv-badge').count();
  check(nb >= 20, `${tag}: ${nb} achievement badges`);
  check(await page.locator('.achv-badge.on').count() >= 1, `${tag}: unlocked badge shown`);
  check(await page.locator('.achv-badge.locked').count() >= 1, `${tag}: locked badges shown`);
  await page.click('.achv-badge >> nth=0'); await page.waitForTimeout(100);
  await auditLayout(page, `${tag} achv`); await shot(page, `${tag}-14-achv`);
  await page.click('.t-rec'); await page.waitForTimeout(200);
  check(await page.locator('.rec-el').count() === 10, `${tag}: records per element`);
  await auditLayout(page, `${tag} records`); await shot(page, `${tag}-15-records`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'title');

  await page.click('.b-practice'); await sceneIs(page, 'practice'); await page.waitForTimeout(300);
  check(await page.locator('.pr-foe').count() === 12, `${tag}: practice lists 12 foes`);
  await page.click('.pr-foe[data-foe="moss_witch"]'); await page.click('.pr-els .el-tab[data-el="earth"]');
  await auditLayout(page, `${tag} practice`); await shot(page, `${tag}-16-practice`);
  await page.click('.b-start-practice'); await sceneIs(page, 'duel'); await closeHint(page); await page.waitForTimeout(800);
  const pr = await page.evaluate(() => ({ el: window.__rc.game.state.element, foe: window.__rc.game.state.enemy.id, mode: window.__rc.scenes.top.debug && window.__rc.scenes.top.debug.mode }));
  check(pr.el === 'earth' && pr.mode === 'practice', `${tag}: practice duel (${JSON.stringify(pr)})`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'pause');
  await page.click('.scr-pause .b-quit'); await sceneIs(page, 'confirm'); await page.click('.b-ok');
  check(await sceneIs(page, 'title'), `${tag}: practice ends on home`);

  // settings: text size, then a layout audit of home with large text
  await page.click('.b-settings'); await sceneIs(page, 'settings');
  await page.click('.s-text'); await page.waitForTimeout(150);
  check(await page.evaluate(() => document.documentElement.classList.contains('text-large')), `${tag}: 큰 글씨 applies`);
  await auditLayout(page, `${tag} settings large`); await shot(page, `${tag}-17-settings-large`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'title'); await page.waitForTimeout(250);
  await auditLayout(page, `${tag} home large`);
  await page.click('.b-settings'); await page.click('.s-text'); await page.keyboard.press('Escape'); await sceneIs(page, 'title');
}

/** Daily: confirm → run with the daily seed → give up → result on home; second try is refused. */
async function daily(page, tag) {
  await page.click('.b-daily'); await sceneIs(page, 'confirm'); await page.click('.b-ok');
  await closeHint(page);
  check(await sceneIs(page, 'intro'), `${tag}: daily starts with the intro`);
  check(await page.evaluate(() => window.__rc.save.dailyDone()), `${tag}: daily attempt recorded at start`);
  await page.click('.b-fight'); await sceneIs(page, 'duel');
  await page.click('.hud-pause'); await page.click('.scr-pause .b-quit'); await sceneIs(page, 'confirm'); await page.click('.b-ok');
  check(await sceneIs(page, 'summary', 4000), `${tag}: giving up the daily shows the summary`);
  check(await page.locator('.b-retry-run').count() === 0, `${tag}: no retry for the daily`);
  await page.click('.b-home'); await sceneIs(page, 'title');
  check(await page.locator('.b-daily.done').count() === 1, `${tag}: home shows today's daily result`);
  await page.click('.b-daily'); await page.waitForTimeout(200);
  check(await top(page) === 'title', `${tag}: daily is once per day`);
}

/** Resume after a reload (checkpoint), then (stub engine) a full victory → 탑 정복 → ascension select. */
async function resumeAndWin(page, tag) {
  await page.click('.b-run'); await closeHint(page);
  if (await top(page) === 'runSetup') await page.click('.b-go');
  await sceneIs(page, 'intro'); await page.click('.b-fight'); await sceneIs(page, 'duel');
  await winDuel(page); await sceneIs(page, 'reward', 5000); await page.click('.rw-card[data-i="0"]'); await page.click('.b-take');
  await sceneIs(page, 'intro'); await page.waitForTimeout(400);
  await page.reload(); await sceneIs(page, 'title', 15000);
  check(await page.locator('.b-resume-run').count() === 1, `${tag}: home offers 이어하기 after a reload`);
  await page.click('.b-resume-run'); await closeHint(page);
  check(await sceneIs(page, 'intro'), `${tag}: resume shows the intro card`);
  const pos = await page.evaluate(() => { const s = window.__rc.game.state; return `${(s.run && s.run.floor) || s.floor}-${(s.run && s.run.duel) || s.duel}`; });
  check(pos === '1-2', `${tag}: resumed at the saved duel (${pos})`);
  await page.click('.b-fight'); await sceneIs(page, 'duel');
  const canWin = await page.evaluate(() => !!(window.__rc.game.debug && window.__rc.game.debug.winRun));
  if (!canWin) { await loseRun(page); await sceneIs(page, 'summary', 5000); await page.click('.b-home'); await sceneIs(page, 'title'); return; }
  await page.evaluate(() => window.__rc.game.debug.winRun());
  check(await sceneIs(page, 'summary', 6000), `${tag}: victory shows the summary`);
  check((await page.locator('.sum-title').textContent()).includes('탑 정복'), `${tag}: 탑 정복 title`);
  check(await page.locator('.sum-asc').count() === 1, `${tag}: ascension 1 unlocked on the first win`);
  check(await page.locator('.credits').count() === 1, `${tag}: credits roll on victory`);
  await page.waitForTimeout(400); await auditLayout(page, `${tag} victory`); await shot(page, `${tag}-18-victory`);
  await page.click('.b-retry-run');
  check(await sceneIs(page, 'runSetup'), `${tag}: 다시 도전 opens the ascension select`);
  check(await page.locator('.asc-row').count() === 2, `${tag}: base + ascension 1 to choose`);
  await auditLayout(page, `${tag} ascension`); await shot(page, `${tag}-19-ascension`);
  await page.click('.asc-row[data-asc="1"]'); await page.click('.b-go');
  check(await sceneIs(page, 'intro'), `${tag}: ascension run starts`);
  check(await page.evaluate(() => window.__rc.save.data.lastAscension === 1), `${tag}: ascension level remembered`);
  await page.click('.b-fight'); await sceneIs(page, 'duel');
  await page.click('.hud-pause'); await page.click('.scr-pause .b-quit'); await page.click('.b-ok');
  await sceneIs(page, 'summary', 4000); await page.click('.b-home'); await sceneIs(page, 'title');
}

module.exports = { tutorial, home, run, screens, daily, resumeAndWin, stack, winDuel, loseRun };
