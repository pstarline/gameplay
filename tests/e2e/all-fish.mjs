// All-fish browser test: serves src/, loads the game page and, inside it,
//   (a) builds fishSprite / fishIcon(64) / shadowSprite for all 100 fish and checks sizes,
//       opaque pixels, the mouth anchor and the shadow mask;
//   (b) draws the pixel renderer for every fish at D = dist, dist/2, 1 × T 30/90 × every fs,
//       plus every boss gimmick (warn + act, held and released) through the real engine
//       (plus the other modes) and checks that the fish is visible up close;
//   (c) applies every buff (starters + 100 fish buffs, actives and passives) through the
//       real buff engine in a fight against a fish of the buff's zone and checks that each
//       effect changes the fight the way its kind says (EFFECTS in src/data/schema.js),
//       and that cooldowns start and end;
//   (d) fails on any console error or page error.
//
//   node tests/e2e/all-fish.mjs

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(here, '../../src');

function loadPlaywright() {
  const req = createRequire(import.meta.url);
  try { return req('playwright'); } catch { /* fall back to a global install */ }
  const root = execSync('npm root -g').toString().trim();
  return createRequire(path.join(root, 'noop.js'))('playwright');
}
const { chromium } = loadPlaywright();

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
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
const BASE = `http://127.0.0.1:${server.address().port}/index.html`;

// ---------------- (a) sprites ----------------
async function spriteChecks() {
  const S = await import('/js/render/sprites.js');
  const { FISH } = await import('/data/fish.js');
  const fails = [], info = { n: 0, minOpaque: Infinity, minFill: Infinity };
  const BASE_W = { s: 32, m: 44, l: 60, xl: 96 };
  const opaque = (cv, th = 0) => {
    const d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, cv.width, cv.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > th) n++;
    return n;
  };
  const alphaAt = (cv, x, y) => cv.getContext('2d').getImageData(x, y, 1, 1).data[3];
  for (const f of FISH) {
    const id = `${f.zone}존 ${f.id}`;
    try {
      const sp = S.fishSprite(f), ic = S.fishIcon(f, 64), sh = S.shadowSprite(f);
      info.n++;
      // longest visible side (box) follows the size class; the canvas is padded
      // symmetrically around the mouth row, so it may be up to 2x the box height
      // body length follows the size class: horizontal for fish, vertical for upright critters
      const w = sp.width, h = sp.height, bw = BASE_W[f.sprite.size];
      const upright = ['seahorse', 'jelly'].includes(f.sprite.body), len = upright && sp.box ? sp.box.h : w;
      if (!(len >= bw * 0.6 && len <= bw * 1.4)) fails.push(`${id}: body length ${len} not in ${bw}±40% (size ${f.sprite.size})`);
      if (!(h >= 5 && sp.box && h <= sp.box.h * 2 + 1)) fails.push(`${id}: canvas height ${h} not sane for visible height ${sp.box && sp.box.h}`);
      const op = opaque(sp), fill = op / (w * h);
      info.minOpaque = Math.min(info.minOpaque, op); info.minFill = Math.min(info.minFill, fill);
      if (op < 80 || fill < 0.2) fails.push(`${id}: only ${op} opaque px (${Math.round(fill * 100)}% of ${w}x${h})`);
      if (S.fishSprite(f) !== sp) fails.push(`${id}: fishSprite is not cached`);
      const m = sp.mouth, b = sp.box;
      if (!m || !(m.x >= 0 && m.x < w && m.y >= 0 && m.y < h)) fails.push(`${id}: mouth ${JSON.stringify(m)} outside ${w}x${h}`);
      else if (!alphaAt(sp, m.x, m.y)) fails.push(`${id}: mouth pixel (${m.x},${m.y}) is transparent`);
      if (!b || b.x < 0 || b.y < 0 || b.x + b.w > w || b.y + b.h > h || b.w < 1 || b.h < 1) fails.push(`${id}: box ${JSON.stringify(b)} outside ${w}x${h}`);
      if (ic.width !== 64 || ic.height !== 64) fails.push(`${id}: icon is ${ic.width}x${ic.height}, want 64x64`);
      const io = opaque(ic);
      if (io < 120) fails.push(`${id}: icon has only ${io} opaque px`);
      if (sh.width !== w || sh.height !== h) fails.push(`${id}: shadow ${sh.width}x${sh.height} != sprite ${w}x${h}`);
      const so = opaque(sh), so200 = opaque(sp, 200);
      if (so !== so200) fails.push(`${id}: shadow has ${so} px, sprite has ${so200} solid px`);
    } catch (e) { fails.push(`${id}: exception ${e && e.stack || e}`); }
  }
  return { fails, info };
}

// ---------------- (b) pixel renderer ----------------
async function rendererChecks() {
  const { createRenderer } = await import('/js/render/pixel.js');
  const { FISH } = await import('/data/fish.js');
  const fails = [];
  let draws = 0;
  const cv = document.createElement('canvas');
  const R = createRenderer(cv);
  R.resize(390, 780, 1);
  for (const f of FISH) {
    const dist = f.stats.dist;
    for (const D of [dist, dist / 2, 1]) for (const T of [30, 90]) for (const fs of ['pull', 'tell', 'dash', 'rest']) {
      const view = { t: draws / 60, dt: 1 / 60, mode: 'fight', fish: f, zone: f.zone, D, Dmax: dist, T, fs,
        hold: fs === 'rest', tired: D === 1, inked: fs === 'rest' && D !== 1 };
      try { R.draw(view); draws++; } catch (e) { fails.push(`${f.id} D=${D} T=${T} fs=${fs}: ${e && e.stack || e}`); }
    }
    for (const mode of ['title', 'catch', 'fail', 'paused']) {
      try { R.draw({ t: draws / 60, dt: 1 / 60, mode, fish: f, zone: f.zone, D: dist / 2, Dmax: dist, T: 40, fs: 'pull' }); draws++; }
      catch (e) { fails.push(`${f.id} mode=${mode}: ${e && e.stack || e}`); }
    }
    // the fish must be visible up close: diff against the same frame without a fish
    try {
      const pair = [null, f].map(fish => {
        const c = document.createElement('canvas'), r = createRenderer(c);
        r.resize(390, 780, 1);
        r.draw({ t: 1, dt: 0, mode: 'fight', fish, zone: f.zone, D: 1, Dmax: dist, T: 30, fs: 'pull', hold: false });
        return c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
      });
      let diff = 0;
      for (let i = 0; i < pair[0].length; i += 4) if (pair[0][i] !== pair[1][i] || pair[0][i + 1] !== pair[1][i + 1] || pair[0][i + 2] !== pair[1][i + 2]) diff++;
      if (diff < 200) fails.push(`${f.id}: fish barely visible at D=1 (${diff} screen px differ)`);
    } catch (e) { fails.push(`${f.id} visibility: ${e && e.stack || e}`); }
  }
  // boss gimmicks: run each gimmick through the real engine and draw every frame
  const { createFight, update } = await import('/js/fight.js');
  const { gimmickOf, startGim, gimView, GIMMICK_IDS } = await import('/js/gimmicks.js');
  const seen = new Set();
  for (const f of FISH.filter(x => x.boss)) {
    const spec = gimmickOf(f);
    const ids = spec.id === 'remix' ? [...new Set(spec.phases.flatMap(p => p.ids))] : [spec.id];
    for (const id of ids) for (const hold of [true, false]) {
      const F = createFight(f, null, { practice: true });
      F.t = 2; startGim(F, id);
      for (let i = 0; i < 60 * 9 && !F.result; i++) {
        F.hold = hold;
        update(F, 1 / 60);
        const g = gimView(F);
        if (g && g.st === 'act') seen.add(id);
        const view = { t: F.t, dt: 1 / 60, mode: 'fight', fish: f, zone: f.zone, D: F.D, Dmax: F.Dmax, T: F.T, fs: F.fs,
          hold, tired: false, inked: false, band: F.band, gimmick: g, banner: F.banner, jolt: F.t - F.joltAt, joltN: F.jolts };
        try { R.draw(view); draws++; } catch (e) { fails.push(`${f.id} gimmick ${id}: ${e && e.stack || e}`); break; }
      }
    }
  }
  for (const id of GIMMICK_IDS) if (!seen.has(id)) fails.push(`gimmick ${id} never reached its act in the renderer pass`);
  return { fails, draws };
}

// ---------------- (c) buffs through the real engine ----------------
async function buffChecks() {
  const B = await import('/js/buffs.js'), Fi = await import('/js/fight.js'), Run = await import('/js/run.js');
  const { FISH, ZONES } = await import('/data/fish.js');
  const DT = 1 / 60, fails = [], counts = {};
  const owner = new Map(FISH.map(f => [f.buff.id, f]));
  const zoneOf = id => ZONES.find(z => z.id === id);
  const foeFor = b => { const z = owner.has(b.id) ? owner.get(b.id).zone : 1; return FISH.find(f => f.zone === z && !f.boss); };
  const near = (a, b, tol) => Math.abs(a - b) <= tol;
  const r3 = x => Math.round(x * 1000) / 1000;
  const fight = (buff, foe) => {
    const lo = B.createLoadout();
    if (buff && !B.equipBuff(lo, buff, 0)) throw new Error('equipBuff refused');
    const E = B.createBuffEngine(lo), F = Fi.createFight(foe, E, { zone: zoneOf(foe.zone) });
    Fi.update(F, DT); F.events.length = 0;
    return { E, F };
  };
  const force = (F, fs, T) => { F.fs = fs; F.ft = 1e9; F.move = 'dash'; F.chain = 0; F.fake = false; F.twitch = false; if (T != null) F.T = T; };
  const step = (F, sec, hold, each) => { F.hold = hold; for (let t = 0; t < sec - 1e-9 && !F.result; t += DT) { Fi.update(F, DT); if (each) each(F); } };
  // test vs control: same fish, same state, same steps; returns [test delta, control delta]
  const pair = (one, foe, fs, T, sec, hold, val, before) => {
    const a = fight(one, foe), c = fight(null, foe);
    for (const x of [a, c]) { force(x.F, fs, T); if (before) before(x); }
    if (one.type === 'active') a.E.use(0, a.F);
    const v0 = [val(a.F), val(c.F)];
    step(a.F, sec, hold); step(c.F, sec, hold);
    return { d: val(a.F) - v0[0], dc: val(c.F) - v0[1], a, c };
  };
  const ratio = (name, got, want, tol = 0.03) => (near(got, want, tol * Math.max(1, want)) ? null : `${name}: ratio ${r3(got)}, want ${want}`);

  const CHECK = {
    pullIn(e, one, foe) {
      const { E, F } = fight(one, foe); force(F, 'pull'); F.D = 30; F.T = 40; E.use(0, F);
      return near(F.D, Math.max(0, 30 - e.m), 1e-9) && near(F.T, 40 + e.tension, 1e-9) ? null : `D 30->${r3(F.D)} (want -${e.m}), T 40->${r3(F.T)} (want +${e.tension})`;
    },
    tensionDrop(e, one, foe) {
      const { E, F } = fight(one, foe); force(F, 'pull'); F.T = 60; E.use(0, F);
      return near(F.T, Math.max(0, 60 - e.amount), 1e-9) ? null : `T 60->${r3(F.T)}, want -${e.amount}`;
    },
    reelBoost(e, one, foe) {
      const p = pair(one, foe, 'pull', 30, Math.min(0.5, e.dur * 0.8), true, F => F.D);
      const bad = ratio('reel', p.d / p.dc, e.mul);
      if (bad) return bad;
      step(p.a.F, e.dur, false);
      return p.a.F.mods.reel === 1 || p.a.F.result ? null : `reel boost still ${p.a.F.mods.reel} after ${e.dur}s`;
    },
    noSnap(e, one, foe) {
      const { E, F } = fight(one, foe); force(F, 'dash', 90); E.use(0, F);
      let maxT = 0; step(F, e.dur - 0.1, true, x => { maxT = Math.max(maxT, x.T); });
      if (F.result || maxT > Fi.PRACTICE_CAP) return `holding through a dash under noSnap: result ${F.result}, max T ${r3(maxT)}`;
      step(F, 4, true);
      return F.result === 'snap' ? null : `after noSnap (${e.dur}s) ended, holding through a dash gave ${F.result} instead of a snap`;
    },
    freeze(e, one, foe) {
      const { E, F } = fight(one, foe); force(F, 'pull', 40); E.use(0, F);
      if (F.fs !== 'rest' || !near(F.ft, e.dur, 1e-6)) return `fs=${F.fs} ft=${r3(F.ft)}, want rest for ${e.dur}s`;
      const D0 = F.D; step(F, Math.min(0.5, e.dur * 0.8), false);
      if (!F.mods.frozen || F.D !== D0) return `frozen=${F.mods.frozen}, D ${r3(D0)}->${r3(F.D)} while frozen and released`;
      step(F, e.dur, true);
      return F.mods.frozen && !F.result ? `still frozen after ${e.dur}s` : null;
    },
    cancelDash(e, one, foe) {
      let { E, F } = fight(one, foe); Fi.setState(F, 'tell'); E.use(0, F);
      const wantRest = Math.max(e.rest, (F.tol && F.tol.restAfterDash) || 0); // never below the zone's post-dash rest
      if (F.fs !== 'rest' || !near(F.ft, wantRest, 1e-6)) return `on a telegraph: fs=${F.fs} ft=${r3(F.ft)}, want rest ${wantRest}s`;
      ({ E, F } = fight(one, foe)); force(F, 'dash'); F.ft = 1; E.use(0, F);
      if (F.fs !== 'rest') return `during a dash: fs=${F.fs}, want rest`;
      ({ E, F } = fight(one, foe)); force(F, 'pull', 50); E.use(0, F);
      return near(F.T, 42, 1e-9) ? null : `outside a dash: T 50->${r3(F.T)}, want 42`;
    },
    staminaHit(e, one, foe) {
      const { E, F } = fight(one, foe); F.sta = F.staMax; E.use(0, F);
      return near(F.sta, Math.max(0, F.staMax * (1 - e.pct)), 1e-9) ? null : `sta ${F.staMax}->${r3(F.sta)}, want -${e.pct * 100}%`;
    },
    slow(e, one, foe) {
      const p = pair(one, foe, 'pull', 30, Math.min(0.5, e.dur * 0.8), false, F => F.D);
      return ratio('fish run (released)', p.d / p.dc, e.mul) || (p.a.F.mods.pullMul === e.mul ? null : `pullMul ${p.a.F.mods.pullMul}`);
    },
    slackGrace(e, one, foe) {
      const { F } = fight(one, foe), want = Math.min(5, Fi.SLACK_LOSE + e.sec);
      if (!near(Fi.slackLimit(F), want, 1e-9)) return `slackLimit ${Fi.slackLimit(F)}, want ${want}`;
      force(F, 'rest', 0); step(F, 10, false);
      return F.result === 'slack' && near(F.end.slack, want, 2 * DT) ? null : `slack fail after ${r3(F.end && F.end.slack)}s (${F.result}), want ${want}s`;
    },
    tensionGain(e, one, foe) { const p = pair(one, foe, 'pull', 30, 0.3, true, F => F.T); return ratio('tension gain', p.d / p.dc, e.mul); },
    restReel(e, one, foe) { const p = pair(one, foe, 'rest', 40, 0.5, true, F => -F.D); return ratio('rest reel', p.d / p.dc, e.mul); },
    dashWarn(e, one, foe) {
      const { F } = fight(one, foe); Fi.setState(F, 'tell');
      return near(F.ft, F.tol.tell + e.sec, 1e-9) ? null : `telegraph ${r3(F.ft)}s, want ${F.tol.tell}+${e.sec}`;
    },
    staminaDrain(e, one, foe) { const p = pair(one, foe, 'pull', 50, 0.3, true, F => -F.sta); return ratio('stamina drain', p.d / p.dc, e.mul); },
    lineLength(e, one, foe) {
      const a = fight(one, foe), c = fight(null, foe), lim = a.F.Dmax * Fi.LINE_OUT;
      const D = e.mul > 1 ? lim * (1 + (e.mul - 1) / 2) : lim * (1 + e.mul) / 2;
      for (const x of [a, c]) { force(x.F, 'rest', 40); x.F.D = D; step(x.F, DT, false); }
      const wantA = e.mul > 1 ? null : 'line', wantC = e.mul > 1 ? 'line' : null;
      return a.F.result === wantA && c.F.result === wantC ? null : `at D=${r3(D)} (limit ${r3(lim)}): with buff ${a.F.result}, without ${c.F.result}`;
    },
    luck(e, one) {
      const lo = B.createLoadout(); B.equipBuff(lo, one, 0);
      const luck = B.passiveMods(lo).luck, share = w => ['rare', 'epic', 'legendary'].reduce((s, k) => s + w[k], 0) / Object.values(w).reduce((s, v) => s + v, 0);
      const base = share(Run.rarityWeights(0)), got = share(Run.rarityWeights(luck));
      return near(luck, e.pct, 1e-9) && near(got - base, Math.min(e.pct, 0.9 - base), 1e-6) ? null : `luck ${luck}, rare share ${r3(base)}->${r3(got)}`;
    },
  };

  const all = [...B.buffIndex(FISH).values()];
  for (const buff of all) {
    const foe = foeFor(buff), tag = `${buff.id}(${buff.type}, vs ${foe.id})`;
    try {
      const effs = B.effectsOf(buff);
      if (effs.length !== buff.effects.length) fails.push(`${tag}: ${buff.effects.length - effs.length} effect(s) dropped by effectsOf (wrong kind for type)`);
      for (const e of effs) {
        counts[e.kind] = (counts[e.kind] || 0) + 1;
        const one = { ...buff, effects: [e] };
        const bad = CHECK[e.kind](e, one, foe);
        if (bad) fails.push(`${tag} ${e.kind}${JSON.stringify(e).replace(/"kind":"\w+",?/, '')}: ${bad}`);
      }
      // whole buff, then cooldown behaviour (actives) with and without the zone bonus (x0.9)
      if (buff.type === 'active') {
        for (const cdMul of [1, 0.9]) {
          const lo = B.createLoadout(); B.equipBuff(lo, buff, 0);
          const E = B.createBuffEngine(lo, { cdMul }), F = Fi.createFight(foe, E, { zone: zoneOf(foe.zone) });
          step(F, 0.5, true);
          if (!E.use(0, F)) { fails.push(`${tag}: use() refused on a fresh slot`); continue; }
          const cd = buff.cd * cdMul;
          if (!near(E.cooldown(0, F.t), 1, 1e-9)) fails.push(`${tag}: cooldown ${E.cooldown(0, F.t)} right after use, want 1`);
          if (E.use(0, F)) fails.push(`${tag}: fired twice inside its cooldown`);
          if (!near(E.cooldown(0, F.t + cd / 2), 0.5, 1e-6)) fails.push(`${tag} cdMul ${cdMul}: cooldown at half time ${r3(E.cooldown(0, F.t + cd / 2))}, want 0.5`);
          F.t += cd + 1e-6;
          if (E.cooldown(0, F.t) !== 0 || !E.use(0, F)) fails.push(`${tag} cdMul ${cdMul}: not ready after ${cd}s`);
          step(F, 0.5, false);
        }
      }
    } catch (e) { fails.push(`${tag}: exception ${e && e.stack || e}`); }
  }
  return { fails, buffs: all.length, actives: all.filter(b => b.type === 'active').length, passives: all.filter(b => b.type === 'passive').length, counts };
}

// ---------------- run ----------------
const errors = [];
const warnings = [];
const lines = [];
const LOCAL = BASE.replace(/index\.html$/, '');
const browser = await chromium.launch();
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 } });
  const page = await ctx.newPage();
  // A failed request to another host (the web font CDN) is an environment/network
  // matter, reported as a warning; every other console error fails the test.
  page.on('requestfailed', r => { if (!r.url().startsWith(LOCAL)) warnings.push(`external request failed: ${r.url()} (${(r.failure() || {}).errorText})`); });
  page.on('console', m => {
    if (m.type() !== 'error') return;
    if (/Failed to load resource/.test(m.text()) && !((m.location() || {}).url || '').startsWith(LOCAL)) return;
    errors.push(`console error: ${m.text()} ${(m.location() || {}).url || ''}`);
  });
  page.on('pageerror', e => errors.push(`page error: ${e.message}`));
  await page.goto(BASE);
  await page.waitForSelector('#card [data-a=start]');

  const a = await page.evaluate(spriteChecks);
  lines.push(`(a) sprites: ${a.info.n}/100 fish built, min opaque ${a.info.minOpaque} px, min fill ${Math.round(a.info.minFill * 100)}% — ${a.fails.length} problem(s)`);
  errors.push(...a.fails.map(s => 'sprite ' + s));

  const b = await page.evaluate(rendererChecks);
  lines.push(`(b) renderer: ${b.draws} draws — ${b.fails.length} problem(s)`);
  errors.push(...b.fails.map(s => 'render ' + s));

  const c = await page.evaluate(buffChecks);
  lines.push(`(c) buffs: ${c.buffs} (${c.actives} active / ${c.passives} passive), effects checked ${JSON.stringify(c.counts)} — ${c.fails.length} problem(s)`);
  errors.push(...c.fails.map(s => 'buff ' + s));
  await ctx.close();
} catch (e) {
  errors.push('exception: ' + (e && e.stack || e));
} finally {
  await browser.close();
  server.close();
}
console.log(lines.join('\n'));
for (const w of warnings) console.log('WARN ' + w);
if (errors.length) {
  console.log(`\nFAIL — ${errors.length} problem(s):`);
  for (const e of errors) console.log('  - ' + e);
  process.exit(1);
}
console.log('\nall-fish: OK');
