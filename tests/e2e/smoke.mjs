// End-to-end smoke test: serves src/ over http, plays with a simple bot,
// catches a fish and a boss, swaps gear on the compare screen, checks
// pause/countdown, reload + "이어하기", the fish log, the zone band, the
// practice line, a readable slack failure, and the one-thumb controls (reel
// anywhere on the sea, gear rail, hold latch, detail popover, rarity frames,
// 왼손 모드). Fails on any console error or page error.
//
//   node tests/e2e/smoke.mjs            (SHOTS_DIR=dir to keep screenshots)

import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { controlsChecks, noClip } from './smoke-controls.mjs';
import { ui2Checks } from './smoke-ui2.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, '../../src');
const SHOTS = process.env.SHOTS_DIR || fs.mkdtempSync(path.join(os.tmpdir(), 'deep-angler-shots-'));
fs.mkdirSync(SHOTS, { recursive: true });

function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch { /* fall back to a global install */ }
  const root = execSync('npm root -g').toString().trim();
  return createRequire(path.join(root, 'noop.js'))('playwright');
}
const { chromium } = loadPlaywright();

// ---------- static server for src/ ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const file = path.normalize(path.join(SRC, decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname)));
  if (!file.startsWith(SRC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, buf) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(buf);
  });
});
await new Promise(r => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/index.html?speed=4`;

// Missing optional modules owned by other agents are allowed to 404.
const OPTIONAL = ['js/render/sprites.js'].filter(p => !fs.existsSync(path.join(SRC, p)));

const errors = [];
const checks = [];
const ok = (cond, msg) => { checks.push((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) errors.push('check failed: ' + msg); };
const sleep = ms => new Promise(r => setTimeout(r, ms));

function watch(page, label) {
  page.on('console', m => {
    if (m.type() !== 'error') return;
    const url = (m.location() && m.location().url) || '';
    if (/404/.test(m.text()) && OPTIONAL.some(p => url.endsWith(p))) return;
    errors.push(`[${label}] console error: ${m.text()} ${url}`);
  });
  page.on('pageerror', e => errors.push(`[${label}] page error: ${e.message}`));
}

// The bot: hold while the needle is under 70% and no warning banner is up;
// tap gear 2 (cancel dash) on a telegraph and gear 3 (drag) when tension is high.
const BOT = () => {
  if (window.__bot) return;
  const key = (type, code) => window.dispatchEvent(new KeyboardEvent(type, { code, bubbles: true }));
  let holding = false;
  window.__bot = setInterval(() => {
    const card = document.getElementById('ov').classList.contains('on');
    const t = parseFloat(document.getElementById('knob').style.bottom) || 0;
    const tell = document.getElementById('tell');
    const warn = tell.classList.contains('warn');
    const bite = document.getElementById('bite').classList;
    // hook set: hands off while it nibbles, a fresh press on "지금! 탭!"
    const want = !card && (bite.contains('on') ? bite.contains('now') : t < 70 && !warn);
    if (want !== holding) { key(want ? 'keydown' : 'keyup', 'Space'); holding = want; }
    if (!card && warn && /꼬리|돌진한다/.test(tell.textContent)) key('keydown', 'Digit2');
    if (!card && t > 88) key('keydown', 'Digit3');
  }, 16);
};

const actions = page => page.$$eval('#card [data-a]', bs => bs.filter(b => !b.disabled).map(b => b.dataset.a));
const cardOn = page => page.$eval('#ov', o => o.classList.contains('on'));
const cardText = page => page.$eval('#card', c => c.textContent.replace(/\s+/g, ' ').trim());

async function shot(page, name) { await page.screenshot({ path: path.join(SHOTS, name + '.png') }); }

/**
 * Compare screen after a catch: the new buff card on top, every current slot of
 * its type as a full card. Replaces a filled slot (actives) or fills an empty
 * one directly (passives), then checks the rail. Returns 'swapped' | 'filled' | ''.
 */
async function compareAndSwap(page, done) {
  await sleep(350); // double-tap guard on freshly swapped cards
  await page.click('#card [data-a=compare]');
  await page.waitForSelector('#card .cmp');
  const info = await page.evaluate(() => {
    const c = document.getElementById('card');
    const nb = c.querySelector('.newcard');
    return {
      type: nb.classList.contains('passive') ? 'passive' : 'active',
      name: nb.querySelector('.bc-name').textContent, cls: [...nb.classList].find(k => /^fr-/.test(k)),
      slots: c.querySelectorAll('.cmp .bcard').length, filled: [...c.querySelectorAll('.cmp [data-a=pick]')].map(b => Number(b.dataset.slot)),
      empty: [...c.querySelectorAll('.cmp [data-a=equip]')].map(b => Number(b.dataset.slot)),
      descs: [...c.querySelectorAll('.cmp [data-a=pick]')].every(b => b.querySelector('.bc-desc').textContent.length > 0 && b.querySelector('.bc-fx').textContent.length > 0),
      swapOff: c.querySelector('[data-a=swap]').disabled,
    };
  });
  const group = info.type === 'passive' ? '#passives [data-p]' : '#gear [data-g]';
  const names = () => page.$$eval(group, bs => bs.map(b => b.textContent.replace(/\s+/g, ' ').trim()));
  const before = await names();
  let res = '';
  if (info.type === 'active' && !done.equipped && info.filled.length) {
    ok(info.slots === 3 && info.descs, `compare screen shows all 3 active slots as full cards (${info.slots})`);
    ok(info.swapOff, '교체 stays disabled until a slot is picked');
    ok(await noClip(page, '#card .bcard'), 'compare cards wrap their full text (no truncation)');
    await shot(page, '390-compare');
    const slot = info.filled[info.filled.length - 1];
    await sleep(350);
    await page.click(`#card .cmp [data-slot="${slot}"]`);
    ok(!(await page.$eval('#card [data-a=swap]', b => b.disabled)), 'picking a slot arms 교체');
    await sleep(350);
    await page.click('#card [data-a=swap]');
    await page.waitForSelector('#card [data-a=next]');
    const after = await names();
    ok(after[slot].includes(info.name) && after.every((n, i) => i === slot || n === before[i]), `compare screen replaces only the chosen slot (${slot + 1}번: ${info.name})`);
    const cls = await page.$eval(`#gear [data-g="${slot}"]`, b => [...b.classList].find(k => /^fr-/.test(k)));
    ok(cls && cls === info.cls && cls !== 'fr-starter', `equipped slot keeps the fish's rarity frame (${cls})`);
    ok(/장착 완료/.test(await cardText(page)), 'catch card confirms the swap');
    ok(before.join() !== after.join(), 'equipping a buff changes the gear bar');
    res = 'swapped';
  } else if (info.type === 'passive' && !done.filled && info.empty.length) {
    ok(info.slots === 2, `compare screen shows both passive slots (${info.slots})`);
    await sleep(350);
    await page.click(`#card .cmp [data-a=equip][data-slot="${info.empty[0]}"]`);
    await page.waitForSelector('#card [data-a=next]');
    const after = await names();
    ok(after[info.empty[0]].includes(info.name), 'an empty slot card fills directly');
    const cls = await page.$eval(`#passives [data-p="${info.empty[0]}"]`, b => [...b.classList].find(k => /^fr-/.test(k)));
    ok(cls === info.cls, `passive badge keeps the fish's rarity frame (${cls})`);
    res = 'filled';
  } else {
    await sleep(350);
    await page.click('#card [data-a=keep]');
    return 'kept';
  }
  return res;
}

const browser = await chromium.launch();
try {
  // ================= main run =================
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage();
  watch(page, '390');
  await page.goto(BASE);
  await page.waitForSelector('#card [data-a=start]');
  await sleep(500);
  await shot(page, '390-harbour');
  ok((await page.$eval('#gslack', e => e.style.height)) === '15%', 'zone 1 band starts at 15%');
  ok((await page.$eval('#gdanger', e => e.style.bottom)) === '80%', 'zone 1 band ends at 80%');
  ok(!(await page.$('#hold')), 'no bottom reel bar: the whole sea is the reel');
  await page.click('#card [data-a=start]');
  await page.evaluate(BOT);

  let caught = 0, boss = false, equipped = false, pausedChecked = false, reloaded = false, shotFight = false, shotCatch = false, filled = false;
  const t0 = Date.now();
  while (Date.now() - t0 < 8 * 60_000 && !(caught >= 1 && boss && equipped && pausedChecked && reloaded)) {
    if (!(await cardOn(page))) {
      // in a fight: check pause + 3 s countdown once, mid-fight
      if (!pausedChecked && caught >= 1) {
        await sleep(400);
        await page.evaluate(() => window.dispatchEvent(new Event('blur')));
        await page.waitForSelector('#card [data-a=resume]', { timeout: 3000 });
        const d1 = await page.$eval('#dist', e => e.textContent);
        await page.click('#card [data-a=resume]');
        const count = await page.$eval('#count', e => e.textContent);
        const k1 = await page.$eval('#knob', e => e.style.bottom);
        await sleep(600);
        const k2 = await page.$eval('#knob', e => e.style.bottom);
        const d2 = await page.$eval('#dist', e => e.textContent);
        ok(count === '3', 'resume shows a 3-second countdown');
        ok(k1 === k2 && d1 === d2, 'tension and distance frozen during countdown');
        pausedChecked = true;
      }
      if (!shotFight) { await sleep(300); await shot(page, '390-fight'); shotFight = true; }
      await sleep(100);
      continue;
    }
    const acts = await actions(page);
    const text = await cardText(page);
    if (acts.includes('compare') || (acts.includes('next') && /낚음/.test(text))) {
      if (!shotCatch) { await sleep(200); await shot(page, '390-catch'); shotCatch = true; }
      caught++;
      if (/보스 격파/.test(text)) boss = true;
      if (acts.includes('compare') && (!equipped || !filled)) {
        const res = await compareAndSwap(page, { equipped, filled });
        equipped = equipped || res === 'swapped';
        filled = filled || res === 'filled';
        if (res === 'kept') { await sleep(80); continue; } // 지금 장비 유지 goes straight on
      }
      if (!reloaded && caught >= 2) {
        await page.reload();
        await page.waitForSelector('#card [data-a="resume-run"]', { timeout: 5000 });
        ok(true, 'reload offers 이어하기');
        await page.click('#card [data-a="resume-run"]');
        await page.waitForSelector('#card [data-a=spot]', { timeout: 5000 });
        await page.evaluate(BOT);
        reloaded = true;
        continue;
      }
      await page.click('#card [data-a=next]');
    } else if (acts.includes('spot')) {
      await page.click('#card [data-a=spot]');
    } else if (acts.includes('rescue')) {
      await page.click('#card [data-a=rescue]');
    } else if (acts.includes('retry')) {
      await page.click('#card [data-a=retry]');
    } else if (acts.includes('harbour')) {
      await page.click('#card [data-a=harbour]');
    } else if (acts.includes('start')) {
      await page.click('#card [data-a=start]');
    } else if (acts.includes('zone')) {
      await page.click('#card [data-a=zone]');
    } else if (acts.includes('next')) {
      await page.click('#card [data-a=next]');
    }
    await sleep(80);
  }
  ok(caught >= 1, `caught a fish (${caught})`);
  ok(boss, 'caught a zone boss');
  ok(equipped, 'swapped a gear slot on the compare screen');
  ok(pausedChecked, 'paused on blur and resumed');
  ok(reloaded, 'resumed a saved run after reload');

  // fish log
  while (!(await cardOn(page))) await sleep(100);
  await page.click('#logbtn');
  await page.waitForSelector('#card .loglist');
  await sleep(300);
  const items = await page.$$eval('#card .logitem', xs => xs.length);
  const known = await page.$$eval('#card .logitem:not(.unk):not(.seen)', xs => xs.length);
  const meta = await page.$$eval('#card .logitem:not(.unk):not(.seen) .sub', xs => xs.map(x => x.textContent).join('|'));
  const total = await page.evaluate(async () => (await import('./data/fish.js')).FISH.length);
  ok(items === total, `fish log lists every fish (${items}/${total})`);
  ok(known >= 2, `fish log shows caught entries (${known})`);
  ok(/cm/.test(meta) && /시도/.test(meta), 'log entries show size and attempts');
  await shot(page, '390-log');
  await page.click('#card [data-a=closelog]');
  await ctx.close();

  // ================= practice line + readable slack failure (360x640) =================
  const c2 = await browser.newContext({ viewport: { width: 360, height: 640 } });
  const p2 = await c2.newPage();
  watch(p2, '360');
  await p2.goto(BASE);
  await p2.waitForSelector('#card [data-a=start]');
  await sleep(400);
  await shot(p2, '360-harbour');
  await p2.click('#card [data-a=start]');
  await p2.waitForSelector('#card [data-a=spot]');
  await shot(p2, '360-spots');
  await sleep(350); // card taps within 300 ms of the previous one are ignored (double-tap guard)
  await p2.click('#card [data-a=spot]');
  // hold without letting go: the practice line must not snap
  await p2.keyboard.down('Space');
  let maxT = 0, snapped = false;
  for (let i = 0; i < 40; i++) {
    await sleep(50);
    maxT = Math.max(maxT, parseFloat(await p2.$eval('#knob', e => e.style.bottom)) || 0);
    if (await cardOn(p2)) { snapped = /끊어졌다/.test(await cardText(p2)); break; }
  }
  await shot(p2, '360-fight');
  await p2.keyboard.up('Space');
  ok(!snapped && maxT <= 95.01, `practice line never snaps (max tension ${maxT.toFixed(1)})`);
  // then leave the line slack until a fish escapes (move on after a catch)
  let failText = '';
  for (let i = 0; i < 6 && !failText; i++) {
    await p2.waitForSelector('#card [data-a]', { timeout: 30000 });
    const text = await cardText(p2), acts = await actions(p2);
    if (/빠졌다|끊어졌다|풀렸다/.test(text)) failText = text;
    else if (acts.includes('spot')) await p2.click('#card [data-a=spot]');
    else if (acts.includes('next')) await p2.click('#card [data-a=next]');
    else break;
    await sleep(100);
  }
  ok(/빠졌다|풀렸다/.test(failText), 'an idle line loses the fish (slack or line out)');
  ok(/\d+\.\d(초|m)/.test(failText), 'the fail screen names the cause with this fight\'s numbers');
  ok((await p2.$eval('#runinfo', e => e.textContent)).includes('●●○'), 'a failed fight costs one spare line');
  await shot(p2, '360-fail');
  await p2.click('#card [data-a=retry]');
  await sleep(300);
  await p2.click('#logbtn');
  await p2.waitForSelector('#card .loglist');
  const lost = (failText.match(/(\S+) · 여분 줄/) || [])[1] || '';
  const logText = await cardText(p2);
  ok(!!lost && logText.includes(lost), `a lost species appears in the log (${lost})`);
  ok(await p2.$eval('#card', c => !!c.querySelector('.logitem.seen') || !!c.querySelector('.logitem:not(.unk)')), 'log shows seen or caught entries');
  await sleep(300);
  await shot(p2, '360-log');
  await c2.close();

  await controlsChecks({ browser, BASE, ok, watch, shot, sleep, cardOn });
  await ui2Checks({ browser, BASE, ok, watch, shot, sleep, cardOn });

  // ================= engine rules (in-page, deterministic checks) =================
  const c4 = await browser.newContext();
  const p4 = await c4.newPage();
  watch(p4, 'rules');
  await p4.goto(BASE);
  const rules = await p4.evaluate(async () => {
    const { createFight, update, setState } = await import('./js/fight.js');
    const { FISH, ZONES } = await import('./data/fish.js');
    const Run = await import('./js/run.js');
    const { createLoadout } = await import('./js/buffs.js');
    const zone = id => ZONES.find(z => z.id === id);
    const out = { untold: 0, restShort: 0, chain3: 0, shallowChain: 0 };
    for (const f of FISH.filter(x => x.zone <= 3)) {
      for (let n = 0; n < 40; n++) {
        const F = createFight(f, null, { zone: zone(f.zone) });
        let seq = [], prev = null, restStart = 0, afterDash = false;
        while (!F.result && F.t < 120) {
          F.hold = F.T < 60 && F.fs !== 'tell' && F.fs !== 'dash';
          update(F, 1 / 60);
          for (const e of F.events) {
            if (!['pull', 'tell', 'dash', 'rest'].includes(e)) continue;
            if (e === 'dash' && prev !== 'tell') out.untold++;
            if (afterDash && prev === 'rest' && e !== 'rest' && F.t - restStart < 1.2 - 1e-6) out.restShort++;
            if (e === 'rest') { restStart = F.t; afterDash = prev === 'dash'; }
            seq.push(e); prev = e;
          }
          F.events.length = 0;
        }
        const s = seq.join(',');
        if (/dash,tell,dash,tell,dash/.test(s)) out.chain3++;
        if (!f.boss && /dash,tell/.test(s)) out.shallowChain++;
      }
    }
    // snap grace: tension pinned at 100 for 0.4 s (zone 1 grace 0.5) does not snap; 0.6 s does
    const g = (secs) => {
      const F = createFight(FISH.find(x => x.zone === 1 && !x.boss), null, { zone: zone(1) });
      setState(F, 'dash', 99); F.T = 100; F.hold = true;
      let t = 0; while (t < secs && !F.result) { update(F, 1 / 60); t += 1 / 60; }
      F.hold = false; for (let i = 0; i < 30 && !F.result; i++) update(F, 1 / 60);
      return F.result;
    };
    out.graceShort = g(0.4); out.graceLong = g(0.6);
    // practice line caps at 95 and never snaps
    const P = createFight(FISH[0], null, { zone: zone(1), practice: true });
    setState(P, 'dash', 99); P.hold = true;
    for (let i = 0; i < 300 && !P.result; i++) update(P, 1 / 60);
    out.practice = P.result; out.practiceMaxT = P.T;
    // boss band narrowed 2.5 each end
    const boss = FISH.find(x => x.boss && x.zone === 1);
    const B = createFight(boss, null, { zone: zone(1) });
    out.bossBand = [B.tol.lo, B.tol.hi]; out.bossTell = B.tol.tell;
    // pity: at 6 casts without rare+, a sparkle spot is offered
    let pityOk = 0;
    for (let i = 0; i < 30; i++) {
      const r = Run.createRun(1, createLoadout());
      Run.rollSpots(r, Math.random, { pity: 6, isCaught: () => false });
      if (r.spots.some(sp => Run.isRarePlus(sp.fish))) pityOk++;
    }
    out.pity = pityOk;
    // fail outcomes: rescue once, boss retry once, then over
    const r = Run.createRun(1, createLoadout());
    r.target = boss;
    out.outcomes = [Run.recordFail(r, { rescue: true }), Run.recordFail(r, { rescue: true }), Run.recordFail(r, {})];
    // repeat catches halve the start distance
    const H = createFight(FISH[0], null, { zone: zone(1), distMul: 0.5 });
    out.half = H.D === FISH[0].stats.dist / 2;
    return out;
  });
  ok(rules.untold === 0, 'every dash is telegraphed');
  ok(rules.restShort === 0, 'zones 1-3: every dash is followed by a rest of at least 1.2 s');
  ok(rules.chain3 === 0, 'no fish dashes three times in a row');
  ok(rules.shallowChain === 0, 'only bosses chain dashes');
  ok(rules.graceShort === null && rules.graceLong === 'snap', `snap grace 0.5 s in zone 1 (${rules.graceShort}, ${rules.graceLong})`);
  ok(rules.practice !== 'snap' && rules.practiceMaxT <= 95, 'practice line caps tension at 95');
  ok(rules.bossBand[0] === 17.5 && rules.bossBand[1] === 77.5 && rules.bossTell >= 1, `boss band narrowed and tell >= 1 s (${rules.bossBand}, ${rules.bossTell})`);
  ok(rules.pity === 30, `pity spot always offers a rare-or-better (${rules.pity}/30)`);
  ok(rules.outcomes.join() === 'rescue,bossRetry,over', `boss loss outcomes (${rules.outcomes})`);
  ok(rules.half, 'repeat catches halve the start distance');
  await c4.close();

  // ================= migration of the prototype key =================
  const c3 = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const p3 = await c3.newPage();
  watch(p3, 'migrate');
  await p3.goto(BASE);
  await p3.evaluate(() => { localStorage.clear(); localStorage.setItem('fish-dex', JSON.stringify(['sardine', 'octo'])); });
  await p3.reload();
  await p3.waitForSelector('#card [data-a=start]');
  const migrated = await p3.evaluate(() => JSON.parse(localStorage.getItem('deep-angler-v1') || '{}'));
  ok(migrated.caught && migrated.caught.sardine && migrated.caught.octopus, 'old fish-dex key migrates to deep-angler-v1');
  await c3.close();
} catch (e) {
  errors.push('exception: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}

console.log(checks.join('\n'));
console.log('screenshots:', SHOTS);
if (errors.length) {
  console.error('\nSMOKE FAILED\n' + errors.join('\n'));
  process.exit(1);
}
console.log('\nSMOKE PASSED');
