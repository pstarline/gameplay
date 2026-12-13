// Smoke-test part: the one-thumb fight controls. Reel = hold anywhere on the
// sea; gear rail (tap = use, long-press / passive tap = details popover); the
// hold latch from the sea to a gear button; rarity frames on equipped slots;
// 왼손 모드; and the input.js state machine with explicit times.
// Called from smoke.mjs, which owns the browser, server and result list.

export const reeling = page => page.$eval('#shell', s => s.dataset.reel === '1');
/** Every text box inside the matched elements fits its own width (nothing cut off). */
export const noClip = (page, sel) => page.$$eval(sel, els => els.flatMap(e => [e, ...e.querySelectorAll('span,b')]).every(x => x.scrollWidth <= x.clientWidth + 1));
/** Synthetic pointer event on whatever element sits at (x, y), like a finger. */
export const touch = (page, type, id, x, y) => page.evaluate(([type, id, x, y]) => {
  const t = document.elementFromPoint(x, y);
  t.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 1, clientX: x, clientY: y, bubbles: true, cancelable: true }));
  return t.className || t.tagName;
}, [type, id, x, y]);
/**
 * Hook set: while the shell says data-stage=bite, taps the sea at (x, y) the
 * moment "지금! 탭!" shows. Resolves true once the fight stage is reached
 * (at once when the engine has no bite stage).
 */
export const passBite = (page, x, y, ms = 15000) => page.evaluate(([x, y, ms]) => new Promise(res => {
  const sh = document.getElementById('shell'), b = document.getElementById('bite'), t0 = performance.now();
  const fire = type => document.elementFromPoint(x, y).dispatchEvent(new PointerEvent(type, { pointerId: 77, pointerType: 'touch', clientX: x, clientY: y, bubbles: true, cancelable: true }));
  let down = false;
  const tick = () => {
    if (sh.dataset.stage !== 'bite') return res(true);
    if (performance.now() - t0 > ms) return res(false);
    if (b.classList.contains('now') && !down) { down = true; fire('pointerdown'); setTimeout(() => fire('pointerup'), 120); }
    requestAnimationFrame(tick);
  };
  tick();
}), [x, y, ms]);
export const center = async (page, sel) => { const b = await (await page.$(sel)).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };

/**
 * @param {{browser:any, BASE:string, ok:(c:boolean,m:string)=>void, watch:Function, shot:Function, sleep:Function, cardOn:Function}} ctx
 */
export async function controlsChecks({ browser, BASE, ok, watch, shot, sleep, cardOn }) {
  // ================= one-thumb controls: rail, latch, popover, frames, 왼손 모드 =================
  for (const [w, h] of [[390, 780], [360, 640], [412, 915]]) {
    const c5 = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true });
    const p5 = await c5.newPage();
    watch(p5, 'controls-' + w);
    await p5.goto(BASE.replace('speed=4', 'speed=1'));
    // a saved run with one buff per tier: starter, rare, boss actives; the longest passive
    const lo = await p5.evaluate(async () => {
      const { FISH } = await import('./data/fish.js');
      const find = q => FISH.find(q);
      const rare = find(f => f.rarity === 'rare' && !f.boss && f.buff.type === 'active');
      const boss = find(f => f.boss && f.buff.type === 'active');
      const longP = FISH.filter(f => f.buff.type === 'passive').sort((a, b) => b.buff.desc.length - a.buff.desc.length)[0];
      localStorage.setItem('deep-angler-run-v1', JSON.stringify({ v: 1, startZone: 1, zone: 1, encounter: 0, lines: 3, catches: [], fails: 0, bossesCleared: [],
        startedAt: Date.now(), active: ['yank', rare.buff.id, boss.buff.id], passive: [longP.buff.id, null], spots: null, bossLosses: 0, rescueUsed: false }));
      return { rare: rare.rarity, passive: longP.buff, passiveRar: longP.boss ? 'boss' : longP.rarity };
    });
    await p5.reload();
    await p5.click('#card [data-a="resume-run"]');
    await p5.waitForSelector('#card [data-a=spot]');
    await sleep(350);
    await p5.click('#card [data-a=spot]');
    await p5.waitForFunction(() => !document.getElementById('ov').classList.contains('on'));
    const cls = await p5.$$eval('#gear [data-g]', bs => bs.map(b => [...b.classList].find(k => /^fr-/.test(k))));
    ok(cls.join() === `fr-starter,fr-${lo.rare},fr-boss`, `[${w}] rail frames follow the source fish (${cls})`);
    ok(await p5.$eval('#passives [data-p="0"]', (b, r) => b.classList.contains('fr-' + r), lo.passiveRar), `[${w}] passive badge has its rarity frame`);
    const geo = await p5.evaluate(() => {
      const r = s => document.querySelector(s).getBoundingClientRect(), st = r('#stage');
      const g = [...document.querySelectorAll('#gear [data-g]')].map(b => b.getBoundingClientRect());
      return { st, g, gauge: r('#gauge'), mid: (g[0].top + g[2].bottom) / 2 };
    });
    ok(geo.g.every(b => b.width >= 56 && b.height >= 56), `[${w}] gear buttons are at least 56 px (${Math.round(geo.g[0].width)})`);
    ok(geo.g.every(b => b.right <= geo.st.right && b.left > geo.st.left + geo.st.width / 2), `[${w}] rail sits on the right edge`);
    ok(Math.abs(geo.mid - (geo.st.top + geo.st.height / 2)) < geo.st.height * 0.2, `[${w}] rail is at mid height`);
    ok(geo.gauge.right < geo.st.left + geo.st.width / 3 && geo.gauge.height >= 140, `[${w}] tension gauge on the opposite edge (${Math.round(geo.gauge.height)} px tall)`);
    ok(await p5.$eval('#hint', e => getComputedStyle(e).display !== 'none'), `[${w}] first fight shows the reel hint`);
    if (w === 390) await shot(p5, '390-controls');
    // pause right away so the fish stays in its first pull, then run the latch checks during the countdown
    await p5.evaluate(() => window.dispatchEvent(new Event('blur')));
    await p5.waitForSelector('#card [data-a=resume]');
    await sleep(350);
    await p5.click('#card [data-a=resume]');
    const [sx, sy] = [geo.st.left + geo.st.width * 0.45, geo.st.top + geo.st.height * 0.82];
    const [gx, gy] = await center(p5, '#gear [data-g="0"]');
    // a gear tap alone never reels
    await touch(p5, 'pointerdown', 21, gx, gy);
    const tapReel = await reeling(p5);
    await touch(p5, 'pointerup', 21, gx, gy);
    ok(!tapReel && !(await reeling(p5)), `[${w}] a gear tap does not start the reel`);
    // latch: lift the reel finger, tap gear within 200 ms, re-press the sea within 300 ms
    await p5.evaluate(() => { window.__reelLog = []; const s = document.getElementById('shell'); new MutationObserver(() => window.__reelLog.push(s.dataset.reel)).observe(s, { attributes: true, attributeFilter: ['data-reel'] }); });
    await touch(p5, 'pointerdown', 22, sx, sy);
    const held = await reeling(p5);
    await touch(p5, 'pointerup', 22, sx, sy);
    await touch(p5, 'pointerdown', 23, gx, gy);
    const latched = await reeling(p5);
    await sleep(60);
    await touch(p5, 'pointerup', 23, gx, gy);
    await sleep(120);
    const between = await reeling(p5);
    await touch(p5, 'pointerdown', 24, sx, sy);
    await sleep(500);
    const after = await reeling(p5);
    await touch(p5, 'pointerup', 24, sx, sy);
    const log = await p5.evaluate(() => window.__reelLog.join(''));
    ok(held && latched && between && after && !(await reeling(p5)), `[${w}] hold latch carries the reel through a gear tap and back to the sea`);
    ok(/^1?0?1?0$/.test(log) && log.split('0').length <= 3, `[${w}] latch leaves no gap after the gear press (${log})`);
    // the latch ends 300 ms after the gear tap when the sea is not pressed again
    await touch(p5, 'pointerdown', 25, sx, sy); await touch(p5, 'pointerup', 25, sx, sy);
    await touch(p5, 'pointerdown', 26, gx, gy); await touch(p5, 'pointerup', 26, gx, gy);
    const l1 = await reeling(p5);
    await sleep(450);
    ok(l1 && !(await reeling(p5)), `[${w}] latch expires without a re-press`);
    // too slow (> 200 ms) from the sea to the gear: no latch
    await touch(p5, 'pointerdown', 27, sx, sy); await touch(p5, 'pointerup', 27, sx, sy);
    await sleep(300);
    await touch(p5, 'pointerdown', 28, gx, gy);
    ok(!(await reeling(p5)), `[${w}] no latch after 200 ms`);
    await touch(p5, 'pointerup', 28, gx, gy);
    // multi-touch: a second sea finger does not take over; only the reel finger releases
    await touch(p5, 'pointerdown', 29, sx, sy); await touch(p5, 'pointerdown', 30, sx - 40, sy); await touch(p5, 'pointerup', 30, sx - 40, sy);
    const kept = await reeling(p5);
    await touch(p5, 'pointerup', 29, sx, sy);
    ok(kept && !(await reeling(p5)), `[${w}] only the reel finger releases the reel`);
    await p5.waitForFunction(() => document.getElementById('count').textContent === '', null, { timeout: 5000 });
    ok(await passBite(p5, sx, sy), `[${w}] the hook-set stage (if any) ends in the fight`);
    await sleep(200);
    // in the fight: a quick tap fires the gear (on release), a long-press opens details instead
    await touch(p5, 'pointerdown', 31, gx, gy); await sleep(60); await touch(p5, 'pointerup', 31, gx, gy);
    await sleep(80);
    ok(await p5.$eval('#gear [data-g="0"]', b => b.classList.contains('cooling')), `[${w}] a tap on gear uses it`);
    const [g2x, g2y] = await center(p5, '#gear [data-g="1"]');
    await touch(p5, 'pointerdown', 32, g2x, g2y); await sleep(600);
    const popOn = await p5.$eval('#pop', e => !e.hidden && /재충전/.test(e.textContent));
    const popReel = await reeling(p5);
    await touch(p5, 'pointerup', 32, g2x, g2y);
    ok(popOn && !popReel, `[${w}] long-press shows gear details without reeling`);
    ok(!(await p5.$eval('#gear [data-g="1"]', b => b.classList.contains('cooling'))), `[${w}] long-press does not use the gear`);
    await sleep(300);
    ok(!(await cardOn(p5)) && !(await p5.$eval('#pause', b => b.disabled)) && !(await p5.$eval('#count', e => e.textContent)), `[${w}] the popover does not pause the fight`);
    // passive badge tap: full description, nothing cut off
    const [px, py] = await center(p5, '#passives [data-p="0"]');
    await touch(p5, 'pointerdown', 33, px, py); await touch(p5, 'pointerup', 33, px, py);
    const pop = await p5.$eval('#pop', e => ({ on: !e.hidden, text: e.textContent }));
    ok(pop.on && pop.text.includes(lo.passive.desc) && pop.text.includes(lo.passive.name) && !(await reeling(p5)), `[${w}] passive badge shows its full description`);
    ok(await noClip(p5, '#pop .bcard'), `[${w}] passive description is not truncated (scrollWidth <= clientWidth)`);
    ok(await p5.$eval('#pop', e => { const r = e.getBoundingClientRect(), s = document.getElementById('stage').getBoundingClientRect(); return r.left >= s.left && r.right <= s.right && r.top >= s.top && r.bottom <= s.bottom; }), `[${w}] popover fits on screen`);
    if (w === 390) await shot(p5, '390-popover');
    await touch(p5, 'pointerdown', 34, sx, sy);
    ok(await p5.$eval('#pop', e => e.hidden) && (await reeling(p5)), `[${w}] pressing the sea closes the popover and reels`);
    ok(await p5.$eval('#hint', e => getComputedStyle(e).display === 'none'), `[${w}] reel hint hides once the player reels`);
    await touch(p5, 'pointerup', 34, sx, sy);
    if (w === 390) {
      // 왼손 모드 from the pause card mirrors the rail and persists
      await p5.evaluate(() => window.dispatchEvent(new Event('blur')));
      await p5.waitForSelector('#card [data-a=lefty]');
      await sleep(350);
      await p5.click('#card [data-a=lefty]');
      const saved = await p5.evaluate(() => JSON.parse(localStorage.getItem('deep-angler-ui') || '{}').lefty);
      await sleep(350);
      await p5.click('#card [data-a=resume]');
      const r = await p5.evaluate(() => [document.querySelector('#gear [data-g]').getBoundingClientRect().left, document.getElementById('gauge').getBoundingClientRect().left, document.getElementById('stage').getBoundingClientRect().width]);
      ok(saved === true && r[0] < r[2] / 3 && r[1] > r[2] / 2, `왼손 모드 moves the rail left and the gauge right (${r.map(Math.round)})`);
      await shot(p5, '390-lefty');
      await p5.reload();
      await p5.waitForSelector('#card [data-a=lefty]');
      ok(await p5.$eval('#shell', s => s.classList.contains('lefty')), '왼손 모드 persists after reload');
    }
    await c5.close();
  }

  // input.js state machine with explicit times (deterministic)
  const c6 = await browser.newContext();
  const p6 = await c6.newPage();
  watch(p6, 'input');
  await p6.goto(BASE);
  const inp = await p6.evaluate(async () => {
    const { createReel } = await import('./js/input.js');
    let veto = false;
    const r = createReel({ canLatch: () => !veto });
    const o = {};
    r.seaDown(1, 0); r.seaUp(1, 100); o.latch = r.gearDown(2, 290); r.gearUp(2, 350); r.tick(600); o.window = r.hold; r.seaDown(3, 640); r.tick(2000); o.carry = r.hold && r.pointer === 3;
    r.seaUp(3, 2100); o.late = r.gearDown(4, 2301); r.gearUp(4, 2350);
    r.seaDown(5, 3000); r.seaUp(5, 3050); r.gearDown(6, 3100); r.gearUp(6, 3150); r.tick(3460); o.expired = !r.hold;
    veto = true; r.seaDown(7, 4000); r.seaUp(7, 4050); o.vetoed = !r.gearDown(8, 4100); r.gearUp(8, 4120); veto = false;
    r.seaDown(9, 5000); r.seaUp(9, 5050); r.gearDown(10, 5100); r.unlatch(10); o.unlatched = !r.hold;
    r.keyDown(); o.key = r.hold && r.source === 'key'; r.keyUp(); o.keyUp = !r.hold;
    return o;
  });
  ok(inp.latch && inp.window && inp.carry, 'input: gear press within 200 ms latches and a sea press within 300 ms carries on');
  ok(!inp.late && inp.expired && inp.vetoed && inp.unlatched, 'input: no latch after 200 ms, latch expires, can be vetoed and undone');
  ok(inp.key && inp.keyUp, 'input: Space holds the reel');
  await c6.close();
}
