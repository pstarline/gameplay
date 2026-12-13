// Smoke-test part: the player-facing side of the golden zone, perfect
// releases, combos, stun and the hook set. The page runs with ?test, which
// exposes window.__test = { G, step, view }: `step` wraps the engine step so
// these checks can drive the bite stage and force contract fields (gold,
// inGold, combo, stunT) whether or not the engine provides them yet.
// Called from smoke.mjs, which owns the browser, server and result list.

import { touch, center, reeling, passBite } from './smoke-controls.mjs';

/** In-page stub: owns the bite stage (nibbles, bite, hook on a fresh press), then
 *  defers to the real engine and lays window.__force over the fight each step. */
const STUB = () => {
  const S = window.__stub = { t: 0, prev: true, nib: 0, nibbles: 2, biteAt: 1.6, hold: false };
  window.__force = null; window.__forceEnd = null;
  window.__test.step = (F, dt, real) => {
    if (F.stage === 'bite') {
      S.t += dt;
      if (F.biteT < 0) {
        if (S.nib < S.nibbles && S.t > 0.5 * (S.nib + 1)) { S.nib++; F.events.push('nibble'); }
        if (S.biteAt != null && S.t >= S.biteAt) { F.biteT = 0; F.events.push('bite'); }
      } else F.biteT += dt;
      if (F.hold && !S.prev && F.biteT >= 0) {
        F.hookQ = F.biteT < 0.25 ? 'perfect' : 'good';
        F.events.push('hook-' + F.hookQ);
        F.stage = 'fight';
      }
      S.hold = S.hold || F.hold;
      S.prev = F.hold;
      return null;
    }
    if (window.__forceEnd) {
      F.result = 'snap';
      F.end = { reason: 'snap', t: F.t, D: F.D, Dmax: F.Dmax, holdRun: 2.1, dashHold: 0, slack: 0, lo: 15, limit: 99, rescue: false };
      F.events.push('snap');
      return 'snap';
    }
    const r = real(F, dt);
    if (window.__force) Object.assign(F, window.__force);
    return r;
  };
};

const rect = (page, sel) => page.$eval(sel, e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height }; });
const inside = (a, s) => a.l >= s.l - 0.5 && a.r <= s.r + 0.5 && a.t >= s.t - 0.5 && a.b <= s.b + 0.5;
const noHScroll = page => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth && document.body.scrollWidth <= window.innerWidth);

/** Fresh run to the first fight, paused at nothing: returns once the fight is on screen. */
async function toFight(page, BASE, sleep) {
  await page.goto(BASE.replace('speed=4', 'speed=1') + '&test=1');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForSelector('#card [data-a=start]');
  await sleep(350);
  await page.click('#card [data-a=start]');
  await page.waitForSelector('#card [data-a=spot]');
  await sleep(350);
  await page.click('#card [data-a=spot]');
  await page.waitForFunction(() => !document.getElementById('ov').classList.contains('on') && window.__test && window.__test.G.F);
}

/**
 * @param {{browser:any, BASE:string, ok:(c:boolean,m:string)=>void, watch:Function, shot:Function, sleep:Function, cardOn:Function}} ctx
 */
export async function ui2Checks({ browser, BASE, ok, watch, shot, sleep, cardOn }) {
  for (const [w, h] of [[360, 640], [390, 780], [412, 915]]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
    const page = await ctx.newPage();
    watch(page, 'ui2-' + w);
    await toFight(page, BASE, sleep);
    const engineBite = await page.evaluate(() => window.__test.G.F.stage === 'bite');
    // hand the bite stage to the stub (deterministic timing whatever the engine does)
    await page.evaluate(STUB);
    await page.evaluate(() => { const F = window.__test.G.F; F.stage = 'bite'; F.biteT = -1; F.hookQ = null; });
    const st = await rect(page, '#stage');
    const [sx, sy] = [st.l + st.w * 0.45, st.t + st.h * 0.82];

    // ---- nibbles: waiting prompt, gear rail off, no latch ----
    await page.waitForFunction(() => window.__stub.nib >= 1, null, { timeout: 4000 });
    await sleep(60);
    const wait = await page.evaluate(() => {
      const b = document.getElementById('bite');
      return { on: b.classList.contains('on'), now: b.classList.contains('now'), text: b.textContent, stage: document.getElementById('shell').dataset.stage,
        rail: parseFloat(getComputedStyle(document.getElementById('rail')).opacity), tell: document.getElementById('tell').textContent,
        hint: document.getElementById('hint').textContent };
    });
    ok(wait.on && !wait.now && /입질 기다리는 중/.test(wait.text) && wait.stage === 'bite', `[${w}] bite stage shows "입질 기다리는 중…" (${wait.text})`);
    ok(wait.rail < 0.5, `[${w}] gear rail is dimmed during the bite (opacity ${wait.rail})`);
    ok(wait.tell === '', `[${w}] no fight banner during the bite`);
    ok(/챔질/.test(wait.hint), `[${w}] reel hint explains the hook set`);
    ok(inside(await rect(page, '#bite'), st), `[${w}] bite prompt fits on screen`);
    if (w === 390) await shot(page, 'ui2-390-nibble');
    const [gx, gy] = await center(page, '#gear [data-g="0"]');
    await touch(page, 'pointerdown', 41, gx, gy); await sleep(60);
    const gearReel = await reeling(page);
    await touch(page, 'pointerup', 41, gx, gy); await sleep(80);
    const afterGear = await page.evaluate(() => ({ stage: window.__test.G.F.stage, cooling: document.querySelector('#gear [data-g="0"]').classList.contains('cooling'), hold: window.__stub.hold }));
    ok(!gearReel && afterGear.stage === 'bite' && !afterGear.cooling && !afterGear.hold, `[${w}] a gear tap during the bite neither fires the gear nor sets the hook`);
    await page.keyboard.press('Digit1'); await sleep(60);
    ok(!(await page.$eval('#gear [data-g="0"]', b => b.classList.contains('cooling'))), `[${w}] gear keys are off during the bite`);
    // the one-thumb latch must not turn a lift + gear tap into a hook-set press
    await page.evaluate(() => { window.__stub.biteAt = null; }); // hold the bite back while we poke
    await touch(page, 'pointerdown', 42, sx, sy); await touch(page, 'pointerup', 42, sx, sy);
    await touch(page, 'pointerdown', 43, gx, gy);
    const latched = await reeling(page);
    await touch(page, 'pointerup', 43, gx, gy);
    ok(!latched, `[${w}] no hold latch during the bite`);
    // pause → countdown → bite: a hold begun in the countdown carries over but is not a hook-set press
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await page.waitForSelector('#card [data-a=resume]');
    await sleep(350);
    await page.click('#card [data-a=resume]');
    await touch(page, 'pointerdown', 44, sx, sy);
    await page.waitForFunction(() => document.getElementById('count').textContent === '', null, { timeout: 5000 });
    await sleep(150);
    const carried = await page.evaluate(() => ({ g: window.__test.G.hold, f: window.__test.G.F.hold, stage: window.__test.G.F.stage }));
    ok(carried.g && !carried.f && carried.stage === 'bite', `[${w}] a hold carried out of the countdown is not fed to the bite stage`);
    await touch(page, 'pointerup', 44, sx, sy);
    await page.evaluate(() => { window.__stub.biteAt = window.__stub.t; });
    await page.waitForSelector('#bite.now', { timeout: 3000 });
    const now = await page.$eval('#bite', b => ({ now: b.classList.contains('now'), text: b.textContent }));
    ok(now.now && now.text === '지금! 탭!', `[${w}] the bite flashes "지금! 탭!"`);
    ok(inside(await rect(page, '#bite'), st), `[${w}] "지금! 탭!" fits on screen`);
    if (w === 390) await shot(page, 'ui2-390-bite');
    // ---- tap the sea: hook set, result toast, fight stage ----
    await touch(page, 'pointerdown', 45, sx, sy); await sleep(100);
    const hooked = await page.evaluate(() => ({ stage: window.__test.G.F.stage, shell: document.getElementById('shell').dataset.stage,
      pop: document.getElementById('popfx').textContent, bite: document.getElementById('bite').classList.contains('on'), view: window.__test.view && window.__test.view.stage }));
    await touch(page, 'pointerup', 45, sx, sy);
    ok(hooked.stage === 'fight' && hooked.shell === 'fight' && !hooked.bite, `[${w}] tapping the sea on the bite sets the hook and starts the fight`);
    ok(/챔질/.test(hooked.pop), `[${w}] hook-set result toast (${hooked.pop})`);
    ok(hooked.view === 'fight', `[${w}] renderer view carries the stage`);
    if (w === 390) await shot(page, 'ui2-390-hooked');

    // ---- golden zone strip at the top of the band, glow + label while inside ----
    await page.evaluate(() => {
      const F = window.__test.G.F, [lo, hi] = F.band || [F.tol.lo, F.tol.hi];
      window.__force = { gold: [hi - 8, hi], inGold: true, combo: 0, stunT: 0 };
    });
    await sleep(150);
    const gold = await page.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect(), g = document.getElementById('ggold');
      return { hidden: g.hidden, gt: r('#ggold').top, gb: r('#ggold').bottom, bt: r('#gband').top, band: r('#gband'),
        cls: document.getElementById('gauge').classList.contains('ingold'), label: getComputedStyle(document.getElementById('glabel')).visibility,
        labelText: document.getElementById('glabel').textContent, view: window.__test.view.gold };
    });
    ok(!gold.hidden && Math.abs(gold.gt - gold.bt) <= 1 && gold.gb < gold.band.bottom, `[${w}] golden strip sits at the top of the green band (${Math.round(gold.gt)} vs ${Math.round(gold.bt)})`);
    ok(gold.cls && gold.label === 'visible' && /골든존 ×2/.test(gold.labelText), `[${w}] in the golden zone the gauge glows and shows "골든존 ×2"`);
    ok(gold.view === true, `[${w}] renderer view carries gold`);
    ok(inside(await rect(page, '#glabel'), st), `[${w}] golden-zone label fits on screen`);
    // the strip follows a moved band
    await page.evaluate(() => { const F = window.__test.G.F; F.band = [30, 70]; window.__force.band = [30, 70]; window.__force.gold = [62, 70]; });
    await sleep(150);
    const moved = await page.evaluate(() => [document.getElementById('ggold').style.bottom, document.getElementById('gband').getBoundingClientRect().top, document.getElementById('ggold').getBoundingClientRect().top]);
    ok(moved[0] === '62%' && Math.abs(moved[1] - moved[2]) <= 1, `[${w}] golden strip follows band moves (${moved[0]})`);

    // ---- perfect, combo, combo counter, combo break, stun banner ----
    await page.evaluate(() => { window.__force.combo = 3; const F = window.__test.G.F; F.combo = 3; F.events.push('perfect', 'combo'); });
    await sleep(120);
    const perf = await page.evaluate(() => ({ pop: [...document.querySelectorAll('#popfx .pf')].map(p => p.textContent), combo: document.getElementById('combo').textContent, view: window.__test.view.combo }));
    ok(perf.pop.includes('퍼펙트! ×3'), `[${w}] a perfect pops "퍼펙트! ×3" (${perf.pop.join('|')})`);
    ok(perf.pop.includes('연속 퍼펙트!'), `[${w}] a combo adds "연속 퍼펙트!"`);
    ok(perf.combo === '콤보 ×3' && perf.view === 3, `[${w}] HUD combo counter (${perf.combo})`);
    ok(inside(await rect(page, '#popfx'), st) && inside(await rect(page, '#combo'), st), `[${w}] perfect pop and combo counter fit on screen`);
    if (w === 390 || w === 360) await shot(page, `ui2-${w}-perfect`);
    await page.evaluate(() => { window.__force.combo = 0; window.__force.stunT = 1.2; window.__test.G.F.events.push('combo-break'); });
    await sleep(120);
    const brk = await page.evaluate(() => ({ pop: document.getElementById('popfx').textContent, combo: document.getElementById('combo').textContent,
      tell: document.getElementById('tell').textContent, view: window.__test.view.stun }));
    ok(/콤보 끊김/.test(brk.pop) && brk.combo === '', `[${w}] a combo break shows "콤보 끊김" and hides the counter`);
    ok(brk.tell === '기절! 지금 감으세요' && brk.view > 0, `[${w}] stun banner (${brk.tell})`);
    await page.evaluate(() => { window.__test.G.F.banner = ['보스 기믹!', 'warn']; window.__force.banner = ['보스 기믹!', 'warn']; });
    await sleep(80);
    ok((await page.$eval('#tell', e => e.textContent)) === '보스 기믹!', `[${w}] a gimmick banner outranks the stun banner`);
    if (w === 390) await shot(page, 'ui2-390-stun');
    ok(await noHScroll(page), `[${w}] no horizontal overflow during the fight`);

    // ---- snap inside the golden zone: the fail screen says so ----
    if (w === 390) {
      await page.evaluate(() => { window.__force = { gold: [70, 78], inGold: true, banner: null }; window.__test.G.F.banner = null; });
      await sleep(80);
      await page.evaluate(() => { window.__forceEnd = true; });
      await page.waitForFunction(() => document.getElementById('ov').classList.contains('on'));
      const fail = await page.$eval('#card', c => c.textContent);
      ok(/골든존에서 욕심을 냈어요/.test(fail), 'a snap in the golden zone adds the greed hint to the fail screen');
      await shot(page, 'ui2-390-fail');
    }
    ok(await noHScroll(page), `[${w}] no horizontal overflow`);
    await ctx.close();

    // ---- the real engine's bite stage (when it has one) resolves into the fight ----
    if (w === 390) {
      const c2 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
      const p2 = await c2.newPage();
      watch(p2, 'ui2-engine');
      await toFight(p2, BASE, sleep);
      const passed = await passBite(p2, sx, sy, 20000);
      ok(passed, `engine hook set ${engineBite ? 'reaches the fight stage' : 'absent: fight starts at once'}`);
      await c2.close();
    }
  }
  // fail copy, pure
  const c3 = await browser.newContext();
  const p3 = await c3.newPage();
  watch(p3, 'ui2-copy');
  await p3.goto(BASE);
  const copy = await p3.evaluate(async () => {
    const { failCause, harbourHTML } = await import('./js/screens.js');
    const g = failCause({ reason: 'snap', gold: true, holdRun: 1, dashHold: 0 })[1];
    const n = failCause({ reason: 'snap', holdRun: 1, dashHold: 0 })[1];
    const s = failCause({ reason: 'slack', gold: true, lo: 15, slack: 2.5 })[1];
    const help = harbourHTML({ caught: 0, total: 1, deepest: 1, zones: [], saved: null });
    return { g, n, s, help };
  });
  ok(/골든존/.test(copy.g) && !/골든존/.test(copy.n) && !/골든존/.test(copy.s), 'greed hint only for a snap in the golden zone');
  ok(/골든존/.test(copy.help) && /퍼펙트/.test(copy.help) && /0\.25초/.test(copy.help) && /챔질/.test(copy.help), 'harbour help explains 골든존, 퍼펙트 and 챔질');
  await c3.close();
  void cardOn;
}
