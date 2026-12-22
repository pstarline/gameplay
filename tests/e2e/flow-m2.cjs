// M2 e2e steps shared by ui.e2e.cjs: tutorial, home, run (intro → duel → reward → next duel → pause → end),
// spellbook, achievements, practice, daily, settings. Works with the stubs and with the real modules
// (real engine: the duel is won / lost through Game._G; stub engine: through game.debug).
const { check, sceneIs, auditLayout, shot, tap, hasWidget, countWidgets, hasText } = require('./helpers.cjs');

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
  if ((await top(page)) === 'hint') { await tap(page, 'b-hint-ok'); await page.waitForTimeout(200); }
}

/** First launch after the reveal: the interactive tutorial (or skip it when it can't be driven). */
async function tutorial(page, tag) {
  check(await sceneIs(page, 'duel'), `${tag}: reveal leads to the tutorial duel`);
  const m = await page.evaluate(() => { const s = window.__rc.scenes.top; return s.debug && s.debug.mode; });
  check(m === 'tutorial', `${tag}: tutorial mode (${m})`);
  await page.waitForTimeout(500);
  const tutText = () => page.evaluate(() => { const t = window.__rc.game.state.tutorial; return t && t.text && window.__rc.ui.hasText(t.text.split(' ')[0]) ? t.text : null; });
  const txt = await tutText();
  check(!!txt, `${tag}: tutorial shows the step text (${txt})`);
  check(await page.evaluate(() => (window.__rc.game.state.tutorial.steps || 0) >= 3) && await hasWidget(page, 'b-skip-tut'), `${tag}: tutorial step dots and 건너뛰기`);
  await auditLayout(page, `${tag} tutorial`); await shot(page, `${tag}-04-tutorial`);
  const drivable = await page.evaluate(() => !!(window.__rc.game.debug && window.__rc.game.debug.tutorialStep));
  if (drivable) {
    const steps = await page.evaluate(() => window.__rc.game.state.tutorial.steps);
    const seen = new Set([txt]);
    for (let i = 0; i < steps; i++) {
      await page.evaluate(() => window.__rc.game.debug.tutorialStep()); await page.waitForTimeout(150);
      seen.add(await page.evaluate(() => window.__rc.game.state.tutorial.text));
    }
    check(seen.size >= steps, `${tag}: tutorial advances through ${steps} steps (${seen.size} texts)`);
    check(await sceneIs(page, 'confirm', 4000), `${tag}: tutorial completion card`);
    await shot(page, `${tag}-05-tutorial-done`);
    await tap(page, 'b-cancel'); // 홈으로
  } else {
    await tap(page, 'b-skip-tut'); await sceneIs(page, 'confirm'); await tap(page, 'b-ok');
  }
  check(await sceneIs(page, 'title'), `${tag}: tutorial ends on the home screen`);
  check(await page.evaluate(() => window.__rc.save.data.tutorialDone === true), `${tag}: tutorialDone saved`);
}

async function home(page, tag) {
  await page.waitForTimeout(300);
  for (const c of ['b-run', 'b-daily', 'b-practice', 'b-book', 'b-achv', 'b-settings', 'b-pick']) check(await hasWidget(page, c), `${tag}: home has ${c}`);
  check(await hasText(page, '내 속성'), `${tag}: home shows the element emblem`);
  await auditLayout(page, `${tag} home`); await shot(page, `${tag}-06-home`);
}

/** Run: intro → duel → win → reward → next duel → pause (relics) → end → summary → home. */
async function run(page, tag, duelChecks) {
  await tap(page, 'b-run');
  check(await sceneIs(page, 'runSetup'), `${tag}: 모험 시작 opens the run setup`);
  check(await hasWidget(page, 'rs-easy'), `${tag}: 견습 모드 suggested for the first run`);
  await auditLayout(page, `${tag} run setup`); await shot(page, `${tag}-06b-setup`);
  await tap(page, 'rs-easy'); await tap(page, 'b-go');
  await closeHint(page);
  check(await sceneIs(page, 'intro'), `${tag}: run starts with the duel intro card`);
  check(await page.evaluate(() => window.__rc.ui.hasText(window.__rc.game.state.enemy.name)), `${tag}: intro shows the foe name`);
  check(await hasText(page, '1층 묘지') && await hasText(page, '3층 탑'), `${tag}: progress strip of the 3 floors`);
  await auditLayout(page, `${tag} intro`); await shot(page, `${tag}-07-intro`);
  await tap(page, 'b-fight');
  check(await sceneIs(page, 'duel'), `${tag}: fight closes the intro`);
  await page.waitForTimeout(1200);
  if (duelChecks) await duelChecks();
  check(await winDuel(page), `${tag}: duel can be won (test hook)`);
  check(await sceneIs(page, 'reward', 5000), `${tag}: win offers the reward choice`);
  await page.waitForTimeout(200);
  const n = await countWidgets(page, 'rw-card-');
  check(n >= 1 && n <= 3, `${tag}: ${n} reward cards`);
  await page.waitForTimeout(400);
  await auditLayout(page, `${tag} reward`); await shot(page, `${tag}-10-reward`);
  if (n > 1) { await tap(page, 'b-take'); await page.waitForTimeout(150); check(await top(page) === 'reward', `${tag}: 가져가기 waits for a pick`); }
  await tap(page, 'rw-card-0'); await page.waitForTimeout(150);
  check(await page.evaluate(() => { const c = window.__rc.game.state.pendingReward; return !!c && window.__rc.ui.texts().filter((t) => t === c[0].name).length >= 2; }), `${tag}: tapping a card shows its details`);
  await tap(page, 'b-take');
  check(await sceneIs(page, 'intro', 4000), `${tag}: next duel intro after the reward`);
  const pos = await page.evaluate(() => { const s = window.__rc.game.state; return `${(s.run && s.run.floor) || s.floor}-${(s.run && s.run.duel) || s.duel}`; });
  check(pos === '1-2', `${tag}: second duel of floor 1 (${pos})`);
  await tap(page, 'b-fight'); await sceneIs(page, 'duel'); await page.waitForTimeout(300);
  check(await page.evaluate(() => window.__rc.ui.texts().some((t) => /^1-2( 견습)?$/.test(t))), `${tag}: HUD shows the stage`);
  await tap(page, 'hud-pause'); await sceneIs(page, 'pause');
  check(await hasText(page, '1층') && await hasText(page, '3층'), `${tag}: pause shows the run map`);
  check(await hasText(page, '유물 '), `${tag}: pause lists relics`);
  await auditLayout(page, `${tag} pause`); await shot(page, `${tag}-11-pause`);
  await tap(page, 'b-resume'); await sceneIs(page, 'duel');
  check(await page.evaluate(() => !!(window.__rc.save.data.run && window.__rc.save.data.run.cp)) || await page.evaluate(() => window.__rc.game.uiFallback === 'stub' || !window.__rc.game._G),
    `${tag}: checkpoint saved at duel start`);
  check(await loseRun(page), `${tag}: run can be lost (test hook)`);
  check(await sceneIs(page, 'summary', 5000), `${tag}: defeat shows the run summary`);
  await page.waitForTimeout(500);
  check(await hasText(page, '쓰러졌어요'), `${tag}: defeat title`);
  for (const c of ['도달한 층', '시간', '정확도', '최고 콤보', '패링']) check(await hasText(page, c), `${tag}: summary stat ${c}`);
  check(await hasWidget(page, 'b-retry-run'), `${tag}: 다시 도전`);
  await auditLayout(page, `${tag} summary`); await shot(page, `${tag}-12-summary`);
  const rec = await page.evaluate(() => window.__rc.save.data.records);
  check(rec.runs === 1 && rec.bestFloor >= 1, `${tag}: run recorded (${rec.runs} runs, best ${rec.bestFloor})`);
  check(await page.evaluate(() => !!window.__rc.save.data.achievements.first_run || Object.keys(window.__rc.save.data.achievements).length > 0), `${tag}: an achievement unlocked`);
  await tap(page, 'b-home'); check(await sceneIs(page, 'title'), `${tag}: summary → home`);
}

async function screens(page, tag) {
  await tap(page, 'b-book'); await sceneIs(page, 'book'); await page.waitForTimeout(600);
  check(await page.evaluate(() => ['flick', 'line', 'circle', 'zig', 'vee', 'spear', 'spiral', 'star'].every((s) => window.__rc.ui.texts().some((t) => t.includes(window.__rc.data.spell(window.__rc.game ? window.__rc.game.state.element : window.__rc.save.data.lastElement, s).name)))), `${tag}: spellbook lists 8 runes`);
  check(await hasText(page, '그리는 법'), `${tag}: spellbook drawing guides`);
  await auditLayout(page, `${tag} book`); await shot(page, `${tag}-13-book`);
  await tap(page, 'book-tab-ice'); await page.waitForTimeout(200);
  check(await page.evaluate(() => window.__rc.ui.hasText(`${window.__rc.element('ice').name}의 마법서`)), `${tag}: spellbook element tab`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'title');

  await tap(page, 'b-achv'); await sceneIs(page, 'achv'); await page.waitForTimeout(300);
  const nb = await countWidgets(page, 'achv-');
  check(nb >= 20, `${tag}: ${nb} achievement badges`);
  const got = await page.evaluate(() => Object.keys(window.__rc.save.data.achievements).length);
  check(got >= 1, `${tag}: unlocked badge shown`);
  check(got < nb, `${tag}: locked badges shown`);
  const first = await page.evaluate(() => window.__rc.ui.ids().find((x) => x.startsWith('achv-')));
  await tap(page, first); await page.waitForTimeout(100);
  check(await hasText(page, '달성했어요!') || await hasText(page, '아직 잠겨 있어요.'), `${tag}: badge details`);
  await auditLayout(page, `${tag} achv`); await shot(page, `${tag}-14-achv`);
  await tap(page, 't-rec'); await page.waitForTimeout(200);
  check(await page.evaluate(() => window.__rc.data.elements.every((e) => window.__rc.ui.hasText(window.__rc.element(e).name))), `${tag}: records per element`);
  await auditLayout(page, `${tag} records`); await shot(page, `${tag}-15-records`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'title');

  await tap(page, 'b-practice'); await sceneIs(page, 'practice'); await page.waitForTimeout(300);
  check(await countWidgets(page, 'pr-foe-') === 12, `${tag}: practice lists 12 foes`);
  await tap(page, 'pr-foe-moss_witch'); await tap(page, 'el-earth');
  await auditLayout(page, `${tag} practice`); await shot(page, `${tag}-16-practice`);
  await tap(page, 'b-start-practice'); await sceneIs(page, 'duel'); await closeHint(page); await page.waitForTimeout(800);
  const pr = await page.evaluate(() => ({ el: window.__rc.game.state.element, foe: window.__rc.game.state.enemy.id, mode: window.__rc.scenes.top.debug && window.__rc.scenes.top.debug.mode }));
  check(pr.el === 'earth' && pr.mode === 'practice', `${tag}: practice duel (${JSON.stringify(pr)})`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'pause');
  await tap(page, 'b-quit'); await sceneIs(page, 'confirm'); await tap(page, 'b-ok');
  check(await sceneIs(page, 'title'), `${tag}: practice ends on home`);

  // settings: text size, then a layout audit of home with large text
  await tap(page, 'b-settings'); await sceneIs(page, 'settings');
  await tap(page, 's-text'); await page.waitForTimeout(150);
  check(await page.evaluate(() => window.__rc.ui.textScale > 1), `${tag}: 큰 글씨 applies`);
  await auditLayout(page, `${tag} settings large`); await shot(page, `${tag}-17-settings-large`);
  await page.keyboard.press('Escape'); await sceneIs(page, 'title'); await page.waitForTimeout(250);
  await auditLayout(page, `${tag} home large`);
  await tap(page, 'b-settings'); await tap(page, 's-text'); await page.keyboard.press('Escape'); await sceneIs(page, 'title');
}

/** Daily: confirm → run with the daily seed → give up → result on home; second try is refused. */
async function daily(page, tag) {
  await tap(page, 'b-daily'); await sceneIs(page, 'confirm'); await tap(page, 'b-ok');
  await closeHint(page);
  check(await sceneIs(page, 'intro'), `${tag}: daily starts with the intro`);
  check(await page.evaluate(() => window.__rc.save.dailyDone()), `${tag}: daily attempt recorded at start`);
  await tap(page, 'b-fight'); await sceneIs(page, 'duel');
  await tap(page, 'hud-pause'); await tap(page, 'b-quit'); await sceneIs(page, 'confirm'); await tap(page, 'b-ok');
  check(await sceneIs(page, 'summary', 4000), `${tag}: giving up the daily shows the summary`);
  check(!(await hasWidget(page, 'b-retry-run', 300)), `${tag}: no retry for the daily`);
  await tap(page, 'b-home'); await sceneIs(page, 'title');
  check(await hasText(page, '오늘 결과') || await hasText(page, '오늘 도전함'), `${tag}: home shows today's daily result`);
  await tap(page, 'b-daily'); await page.waitForTimeout(200);
  check(await top(page) === 'title', `${tag}: daily is once per day`);
}

/** Resume after a reload (checkpoint), then (stub engine) a full victory → 탑 정복 → ascension select. */
async function resumeAndWin(page, tag) {
  await tap(page, 'b-run'); await closeHint(page);
  if (await top(page) === 'runSetup') await tap(page, 'b-go');
  await sceneIs(page, 'intro'); await tap(page, 'b-fight'); await sceneIs(page, 'duel');
  await winDuel(page); await sceneIs(page, 'reward', 5000); await tap(page, 'rw-card-0'); await tap(page, 'b-take');
  await sceneIs(page, 'intro'); await page.waitForTimeout(400);
  await page.reload(); await sceneIs(page, 'title', 15000);
  check(await hasWidget(page, 'b-resume-run'), `${tag}: home offers 이어하기 after a reload`);
  await tap(page, 'b-resume-run'); await closeHint(page);
  check(await sceneIs(page, 'intro'), `${tag}: resume shows the intro card`);
  const pos = await page.evaluate(() => { const s = window.__rc.game.state; return `${(s.run && s.run.floor) || s.floor}-${(s.run && s.run.duel) || s.duel}`; });
  check(pos === '1-2', `${tag}: resumed at the saved duel (${pos})`);
  await tap(page, 'b-fight'); await sceneIs(page, 'duel');
  const canWin = await page.evaluate(() => !!(window.__rc.game.debug && window.__rc.game.debug.winRun));
  if (!canWin) { await loseRun(page); await sceneIs(page, 'summary', 5000); await tap(page, 'b-home'); await sceneIs(page, 'title'); return; }
  await page.evaluate(() => window.__rc.game.debug.winRun());
  check(await sceneIs(page, 'summary', 6000), `${tag}: victory shows the summary`);
  await page.waitForTimeout(300);
  check(await hasText(page, '탑 정복'), `${tag}: 탑 정복 title`);
  check(await hasText(page, '승천 1단계가 열렸어요!'), `${tag}: ascension 1 unlocked on the first win`);
  check(await hasText(page, '플레이해 줘서 고마워요!'), `${tag}: credits roll on victory`);
  await page.waitForTimeout(400); await auditLayout(page, `${tag} victory`); await shot(page, `${tag}-18-victory`);
  await tap(page, 'b-retry-run');
  check(await sceneIs(page, 'runSetup'), `${tag}: 다시 도전 opens the ascension select`);
  await page.waitForTimeout(200);
  check(await countWidgets(page, 'asc-') === 2, `${tag}: base + ascension 1 to choose`);
  await auditLayout(page, `${tag} ascension`); await shot(page, `${tag}-19-ascension`);
  await tap(page, 'asc-1'); await tap(page, 'b-go');
  check(await sceneIs(page, 'intro'), `${tag}: ascension run starts`);
  check(await page.evaluate(() => window.__rc.save.data.lastAscension === 1), `${tag}: ascension level remembered`);
  await tap(page, 'b-fight'); await sceneIs(page, 'duel');
  await tap(page, 'hud-pause'); await tap(page, 'b-quit'); await tap(page, 'b-ok');
  await sceneIs(page, 'summary', 4000); await tap(page, 'b-home'); await sceneIs(page, 'title');
}

module.exports = { tutorial, home, run, screens, daily, resumeAndWin, stack, winDuel, loseRun };
