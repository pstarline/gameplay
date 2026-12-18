// App Store screenshots: 6 scenes × 2 sizes (iPhone 6.7" 1290×2796, 5.5" 1242×2208) into docs/store/screenshots/.
// Real modules (stubs fill in only what is missing). A caption is painted in the letterbox above the game.
// Run: node tests/e2e/tools/store-shots.cjs   (STUB=1 forces ?stub=all)
const fs = require('fs');
const path = require('path');
const { start } = require('../server.cjs');
const { loadPlaywright } = require('../helpers.cjs');

const OUT = path.resolve(__dirname, '../../../docs/store/screenshots');
const DEVICES = [{ id: '6.7', w: 1290, h: 2796, dpr: 3 }, { id: '5.5', w: 1242, h: 2208, dpr: 3 }];
const SHOTS = [
  ['01-title', '나만의 속성으로 펼치는 마법 결투'],
  ['02-parry', '적의 자세를 읽고 맞기 직전에 패링!'],
  ['03-stamp', '주문서에 룬을 그리면 주문이 완성돼요'],
  ['04-reward', '이길 때마다 새 룬과 유물을 골라요'],
  ['05-boss', '층마다 기다리는 강력한 보스'],
  ['06-book', '10가지 속성, 80가지 주문'],
];
const SAVE = { quiz: { top: 'fire', runnerUp: 'lightning' }, lastElement: 'fire', tutorialDone: true, hintSeen: true,
  records: { runs: 4, runWins: 1, bestFloor: 3, ascensionUnlocked: 1, parries: 41, bestCombo: 14 } };

async function caption(page, text) {
  await page.evaluate((t) => {
    document.getElementById('store-cap')?.remove();
    const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--gy')) || 0;
    if (top < 40) return; // no room above the game (5.5"): the game itself is the shot
    const d = document.createElement('div');
    d.id = 'store-cap';
    d.textContent = t;
    Object.assign(d.style, { position: 'fixed', left: '0', right: '0', top: '0', height: `${top}px`, display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '0 24px', textAlign: 'center', font: `700 ${Math.round(top * 0.2)}px Galmuri11, sans-serif`, color: '#f6c84c', zIndex: 99,
      textShadow: '0 3px 0 #6a4a10, 0 6px 0 #0b0612', background: 'linear-gradient(#2a1d3d, #07040b)', lineHeight: '1.3', wordBreak: 'keep-all' });
    document.body.appendChild(d);
  }, text);
}

const kill = (page) => page.evaluate(() => {
  const g = window.__rc.game;
  if (g.debug && g.debug.win) g.debug.win(); else { g._G.state.enemy.hp = 0; g._G.checkEnemy(); }
});
async function stroke(page, pts) {
  const c0 = await page.evaluate(([x, y]) => window.__rc.view.toClient(x, y), pts[0]);
  await page.mouse.move(c0.x, c0.y); await page.mouse.down();
  for (const p of pts.slice(1)) { const c = await page.evaluate(([x, y]) => window.__rc.view.toClient(x, y), p); await page.mouse.move(c.x, c.y); }
  await page.mouse.up();
}

async function device(browser, port, d) {
  const ctx = await browser.newContext({ viewport: { width: d.w / d.dpr, height: d.h / d.dpr }, deviceScaleFactor: d.dpr, isMobile: true, hasTouch: false });
  const page = await ctx.newPage();
  await page.addInitScript((s) => localStorage.setItem('rune-caster.save.v2', JSON.stringify(s)), SAVE);
  await page.goto(`http://127.0.0.1:${port}/?${process.env.STUB ? 'stub=all&' : ''}nosw&nofs`);
  await page.waitForFunction(() => document.body.dataset.scene === 'title', null, { timeout: 20000 });
  await page.waitForTimeout(1200);
  const snap = async (i) => { await caption(page, SHOTS[i][1]); await page.screenshot({ path: path.join(OUT, `${d.id}-${SHOTS[i][0]}.png`) }); };
  const scene = () => page.evaluate(() => window.__rc.scenes.id);

  await snap(0);
  // duel with a parry
  await page.click('.b-run'); await page.waitForTimeout(500);
  if (await scene() === 'runSetup') { await page.click('.b-go'); await page.waitForTimeout(500); }
  await page.click('.b-fight'); await page.waitForTimeout(1800);
  await page.evaluate(() => {
    const g = window.__rc.game, sc = window.__rc.scenes.stack.find((x) => x.id === 'duel');
    if (g._G) g._G.emit('parry'); else { sc.debug.hud.events.parry(); sc.debug.pad.onWardResult('패링!'); }
  });
  await page.waitForTimeout(160); await snap(1);
  // the 주문서 stamp with the chant
  await page.waitForTimeout(900);
  await stroke(page, Array.from({ length: 30 }, (_, i) => { const a = -Math.PI / 2 + (i / 29) * Math.PI * 2.1; return [100 + Math.cos(a) * 34, 316 + Math.sin(a) * 34]; }));
  await page.waitForTimeout(260); await snap(2);
  // reward choice
  await kill(page); await page.waitForFunction(() => document.body.dataset.scene === 'reward', null, { timeout: 6000 });
  await page.waitForTimeout(500); await page.click('.rw-card[data-i="1"]').catch(() => {}); await page.waitForTimeout(250); await snap(3);
  // boss intro: jump to the floor-1 boss
  for (let i = 0; i < 3; i++) {
    await page.click('.b-take'); await page.waitForFunction(() => document.body.dataset.scene === 'intro', null, { timeout: 6000 });
    if (await page.locator('.intro-card.boss').count()) break;
    await page.click('.b-fight'); await page.waitForTimeout(300); await kill(page);
    await page.waitForFunction(() => document.body.dataset.scene === 'reward', null, { timeout: 6000 }); await page.click('.rw-card[data-i="0"]');
  }
  await page.waitForTimeout(900); await snap(4);
  // spellbook
  await page.evaluate(() => window.__rc.go('book', { element: 'lightning' })); await page.waitForTimeout(1500); await snap(5);
  await ctx.close();
}

(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const { chromium } = loadPlaywright();
  const srv = await start(0);
  const browser = await chromium.launch();
  try { for (const d of DEVICES) { await device(browser, srv.address().port, d); console.log(`shots ${d.id}" done`); } } finally { await browser.close(); srv.close(); }
  console.log(`→ ${OUT}`);
})().catch((e) => { console.error(e); process.exit(1); });
