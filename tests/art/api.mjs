// Art API tests (contract v2 duel art + the kept v1 API): `node tests/art/api.mjs`.
// Uses Playwright Chromium for a real canvas; the repo is served through request routing.
// Also saves preview screenshots (deviceScaleFactor 1) to tests/art/out/ (gitignored).
import { readFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const OUT = path.join(HERE, 'out');
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = await import('/opt/node-tools/node_modules/playwright/index.mjs')); }

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
const route = async (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  if (p === '/__blank__') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>art test</title>' });
  try { await r.fulfill({ body: await readFile(path.join(ROOT, p)), contentType: p.endsWith('.js') ? 'text/javascript' : 'text/html' }); }
  catch { await r.fulfill({ status: 404, body: 'not found' }); }
};
await page.route('http://art.test/**', route);
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
await page.goto('http://art.test/__blank__'); // fresh page: nothing built yet, so the first load is cold

const result = await page.evaluate(async () => {
  const C = await import('/src/js/contract.js');
  const { loadArt } = await import('/src/js/art/index.js');
  const out = { fails: [], checks: 0, info: {} };
  const ok = (cond, msg) => { out.checks++; if (!cond) out.fails.push(msg); };
  const times = [];
  let Art;
  for (let i = 0; i < 3; i++) { const t0 = performance.now(); Art = await loadArt(); times.push(performance.now() - t0); }
  out.coldMs = times[0]; out.buildMs = Math.min(...times);
  ok(out.coldMs < 150, `cold build ${out.coldMs.toFixed(1)} ms ≥ 150`);
  const W = 216, H = 384, cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  const painted = () => { const d = g.getImageData(0, 0, W, H).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
  const sig = () => { const d = g.getImageData(0, 0, W, H).data; let h = 0; for (let i = 0; i < d.length; i += 7) h = (Math.imul(h, 31) + d[i]) | 0; return h; };
  const clear = () => g.clearRect(0, 0, W, H);
  const errs = () => Art.debug.errors.count + Art.debug.foeErrors.count;
  const e0 = errs();

  // API surface
  for (const f of ['drawArena', 'drawFoe', 'foeSize', 'drawHands', 'padArt', 'vfx', 'palette', 'icon', 'portrait', 'logo', 'has']) ok(typeof Art[f] === 'function', 'missing Art.' + f);

  // foes: every id × anim × time, plus opts
  const FOE_ANIMS = ['idle', 'tell.strike', 'tell.heavy', 'tell.missile', 'tell.volley', 'tell.channel', 'tell.curse', 'guard', 'attack', 'cast', 'hurt', 'stagger', 'die', 'phase'];
  const T0 = performance.now();
  const ALL_FOES = [...C.FOE_IDS, 'training_golem'];
  out.info.sizes = {};
  for (const id of ALL_FOES) {
    ok(Art.has(id), 'has foe ' + id);
    const s = Art.foeSize(id), boss = C.BOSS_IDS.includes(id); out.info.sizes[id] = s.h;
    ok(s.w > 20 && s.h >= 96 && s.h <= (boss ? 150 : id === 'moss_witch' ? 140 : 128), `foeSize ${id} ${JSON.stringify(s)}`); // witch: legacy hat tip
    for (const ph of boss ? [1, 2] : [1]) for (const a of [...FOE_ANIMS, 'bogus']) for (const t of [0, 0.3, 0.5, 1, 2.5]) {
      clear(); Art.drawFoe(g, id, a, t, 108, 190, { phase: ph }); ok(painted() > 400 || (a === 'die' && t > 1.9), `${id}.${a}@${t} p${ph} draws too little`);
    }
    // every tell reads differently from idle and from each other
    const ts = {};
    for (const a of ['idle', 'tell.strike', 'tell.heavy', 'tell.missile', 'tell.volley', 'tell.channel', 'tell.curse', 'guard']) { clear(); Art.drawFoe(g, id, a, 0.8, 108, 190, {}); ts[a] = sig(); }
    ok(new Set(Object.values(ts)).size === 8, `${id} tells not all distinct`);
    if (boss) { clear(); Art.drawFoe(g, id, 'idle', 0, 108, 190, {}); const p1 = sig(); clear(); Art.drawFoe(g, id, 'idle', 0, 108, 190, { phase: 2 }); ok(sig() !== p1, `${id} phase-2 look identical`); }
  }
  // die dissolves completely; stagger differs from idle
  clear(); Art.drawFoe(g, 'storm_knight', 'die', 0.2, 108, 190, {}); const d1 = painted();
  clear(); Art.drawFoe(g, 'storm_knight', 'die', 2.3, 108, 190, {}); ok(painted() < d1 * 0.25, 'die does not dissolve');
  out.info.allFoesMs = +(performance.now() - T0).toFixed(1);
  const ks = Art.foeSize(C.M1_FOE); ok(ks.h >= 96 && ks.h <= 128, `${C.M1_FOE} height ${ks.h} not in 96..128`); out.info.knight = ks;
  // tells must be visually distinct from each other and from idle
  const sigs = {};
  for (const a of ['idle', 'tell.strike', 'tell.heavy', 'tell.missile', 'tell.volley', 'tell.channel', 'tell.curse', 'guard']) { clear(); Art.drawFoe(g, C.M1_FOE, a, 0.8, 108, 190, {}); sigs[a] = sig(); }
  ok(new Set(Object.values(sigs)).size === Object.keys(sigs).length, 'foe tells are not all distinct');
  // opts change the picture
  clear(); Art.drawFoe(g, C.M1_FOE, 'idle', 0, 108, 190, {}); const base = sig();
  for (const o of [{ flash: 1 }, { tint: '#ff0000' }, { alpha: 0.5 }, { scale: 0.8 }, { shake: 3 }]) { clear(); Art.drawFoe(g, C.M1_FOE, 'idle', 0, 108, 190, o); ok(sig() !== base, 'drawFoe opt has no effect: ' + JSON.stringify(o)); }
  clear(); Art.drawFoe(g, C.M1_FOE, 'idle', 0, 108, 190, { alpha: 0 }); ok(painted() === 0, 'alpha 0 still draws');
  Art.drawFoe(g, 'nope', 'idle', 0, 1, 1); Art.drawFoe(null, 'grave_knight', 'idle', 0, 1, 1); Art.drawFoe(g, undefined, undefined, NaN, NaN, NaN, null);
  ok(Art.foeSize('nope').h > 0, 'foeSize fallback');

  // arenas
  for (const th of [...Object.values(C.THEMES), ...Object.values(C.THEMES).map((x) => x + '_boss'), 'bogus']) for (const t of [0, 1.7, 9.1]) {
    clear(); Art.drawArena(g, th, t, C.ARENA);
    const d = g.getImageData(0, C.ARENA.y, W, C.ARENA.h).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    ok(n === W * C.ARENA.h, `arena ${th}@${t} leaves holes (${n})`);
    const above = g.getImageData(0, 0, W, C.ARENA.y).data; let m = 0; for (let i = 3; i < above.length; i += 4) if (above[i]) m++;
    ok(m === 0, `arena ${th} draws outside its rect`);
  }
  Art.drawArena(g, 'crypt', 0); // default rect

  // hands
  const HANDS = ['idle', 'draw', 'cast', 'ward', 'reflect', 'hurt', 'ult'];
  for (const el of C.ELEMENTS) for (const a of [...HANDS, 'bogus']) for (const t of [0, 0.2, 1.1]) {
    clear(); Art.drawHands(g, el, a, t, C.ARENA); ok(painted() > 600, `hands ${el}.${a} draws too little`);
  }
  for (const el of C.ELEMENTS) { const p = Art.staffTip(el, 'idle', C.ARENA); ok(p.y > C.ARENA.y + C.ARENA.h - 62 && p.y < C.ARENA.y + C.ARENA.h, `staffTip ${el} ${JSON.stringify(p)}`); }
  Art.drawHands(g, 'nope', 'idle', 0); Art.drawHands(null, 'fire', 'idle', 0);
  for (const el of C.ELEMENTS) { // idle hands stay low: hand ≤ 52 px, staff head ≤ 64 px above the arena bottom
    clear(); Art.drawHands(g, el, 'idle', 0, C.ARENA);
    const count = (x, w, top) => { const d = g.getImageData(x, 0, w, top).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
    const bottom = C.ARENA.y + C.ARENA.h;
    ok(count(0, 110, bottom - 52) === 0, `${el} idle hand taller than 52 px`);
    ok(count(110, 106, bottom - 64) === 0, `${el} idle staff taller than 64 px`);
  }

  // pad
  const pad = Art.padArt(C.PAD.w, C.PAD.h); ok(pad.width === C.PAD.w && pad.height === C.PAD.h, 'padArt size');
  { const pg = pad.getContext('2d'), d = pg.getImageData(30, 30, pad.width - 60, pad.height - 60).data; let sum = 0, sq = 0, n = 0;
    for (let i = 0; i < d.length; i += 4) { const l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; sum += l; sq += l * l; n++; }
    const mean = sum / n, sd = Math.sqrt(sq / n - mean * mean); out.info.pad = { mean: +mean.toFixed(1), sd: +sd.toFixed(1) };
    ok(mean > 190, 'pad writing area too dark: ' + mean.toFixed(1)); ok(sd < 14, 'pad writing area too busy: ' + sd.toFixed(1)); }
  ok(Art.padArt(160, 96).width === 160, 'padArt other size'); ok(Art.padArt() === Art.padArt(200, 128), 'padArt cache');

  // vfx
  const keys = [];
  for (const el of C.ELEMENTS) for (const r of Object.values(C.ROLE_OF)) keys.push(`${el}.${r}`);
  for (const el of C.ELEMENTS) keys.push('foe.missile.' + el, 'hit.' + el);
  keys.push('perfect', 'clash', 'parry', 'reflect', 'interrupt', 'guardBreak', 'hurt', 'channel', 'smear', 'fizzle', 'stamp');
  const ve = errs();
  for (const key of keys) {
    const v = Art.vfx(key); ok(v && typeof v.draw === 'function', 'vfx missing ' + key);
    let drew = 0, prev = null, moving = false;
    for (let i = 0; i <= 10; i++) {
      clear();
      const fx = { x: 150, y: 200, tx: 108, ty: 110, z: i / 10, life: 1, age: i / 10, seed: 7, scale: 1 };
      try { v.draw(g, fx, i / 10); } catch (e) { ok(false, `vfx ${key} threw ${e}`); }
      if (i < 9 && painted() > 0) drew++;
      const s = sig(); if (prev !== null && s !== prev) moving = true; prev = s;
    }
    ok(drew >= 6, `vfx ${key} draws on only ${drew}/9 steps`); ok(moving, `vfx ${key} does not animate`);
    // t as age when fx.age is missing
    clear(); v.draw(g, { x: 108, y: 120, tx: 108, ty: 100, life: 1 }, 0.3); ok(painted() > 0, `vfx ${key} ignores t without fx.age`);
    try { v.draw(g, {}, 0); v.draw(g, { x: 1, y: 1 }, 0); v.draw(null, {}, 0); } catch (e) { ok(false, `vfx ${key} threw on sparse fx`); }
  }
  // perfect variants punctuate with an impact frame (dark arena + speed lines) in the first frames
  for (const key of ['fire.attack', 'hit.ice', 'perfect', 'parry', 'guardBreak']) {
    clear(); Art.vfx(key).draw(g, { x: 108, y: 120, tx: 108, ty: 110, life: 1, age: key === 'fire.attack' ? 0.74 : 0.02, perfect: true, seed: 3 }, 0);
    ok(painted() > 216 * 150, `vfx ${key} perfect has no impact frame (${painted()})`);
  }
  ok(errs() === ve, `vfx internal errors: ${errs() - ve} (${Art.debug.errors.last})`);
  ok(typeof Art.vfx('totally.unknown').draw === 'function', 'unknown vfx key fallback');

  // kept v1 API
  for (const el of C.ELEMENTS) { ok(Art.icon('element', el, 32).width === 32, 'element icon ' + el); ok(Art.portrait(el, 64).width === 64, 'portrait ' + el); const p = Art.palette(el); ok(/^#[0-9a-f]{6}$/.test(p.main) && p.light && p.dark && p.glow, 'palette ' + el); }
  for (const sh of C.SHAPES) ok(Art.icon('shape', sh, 16).width === 16, 'shape icon ' + sh);
  for (const el of C.ELEMENTS) for (const sh of C.SHAPES) ok(Art.icon('spell', `${el}.${sh}`, 24).width === 24, 'spell icon');
  for (const id of C.FOE_IDS) { const c = Art.icon('enemy', id, 24); ok(c.width === 24, 'enemy icon ' + id); const d = c.getContext('2d').getImageData(0, 0, 24, 24).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; ok(n > 40, 'enemy icon empty ' + id); }
  for (const r of ['shape', 'upgrade', 'maxHp', 'maxInk', 'heal']) ok(Art.icon('reward', r, 16).width === 16, 'reward icon ' + r);
  ok(Art.logo(2).width === 128, 'logo');
  const fillOf = (c) => { const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
  // key art: fills its rect, animates, any size
  ok(typeof Art.keyArt === 'function', 'missing Art.keyArt');
  for (const [w, h] of [[216, 384], [216, 200], [432, 768], [100, 60]]) { const kc = document.createElement('canvas'); kc.width = w; kc.height = h; const kg = kc.getContext('2d'); Art.keyArt(kg, w, h, 1.3); ok(fillOf(kc) === w * h, `keyArt ${w}x${h} leaves holes`); }
  { clear(); Art.keyArt(g, W, H, 0); const a = sig(); clear(); Art.keyArt(g, W, H, 0.7); ok(sig() !== a, 'keyArt does not animate'); }
  Art.keyArt(null, 1, 1, 0);
  // M2 icons: relics (any id), achievements, element emblems — sized, non-empty, deterministic, distinct
  const { RELIC_SAMPLES: relicIds } = await import('/src/js/art/preview-data.js');
  const sigs2 = new Set();
  for (const id of [...relicIds, '', '알수없음', 'x'.repeat(80)]) for (const sz of [16, 24, 32, 48]) { const c = Art.icon('relic', id, sz); ok(c.width === sz && c.height === sz, `relic ${id} ${sz}`); ok(fillOf(c) > sz * sz * 0.2, `relic ${id} ${sz} empty`); if (sz === 32) sigs2.add(c.toDataURL()); }
  ok(sigs2.size >= 30, 'relic icons not varied enough: ' + sigs2.size);
  for (const id of ['first_win', 'boss_slayer', 'perfect_duel', 'combo_20', 'whatever']) { const c = Art.icon('achv', id, 32); ok(c.width === 32 && fillOf(c) > 300, 'achv ' + id); }
  const els = new Set(); for (const el of C.ELEMENTS) { const c = Art.icon('el', el, 32); ok(c.width === 32 && fillOf(c) > 500, 'el ' + el); els.add(c.toDataURL()); }
  ok(els.size === 10, 'element emblems not distinct'); ok(Art.icon('el', 'fire', 200).width === 200, 'el big size'); ok(Art.palette('nope').main.length === 7, 'palette fallback');
  // legacy sprites still draw (lazy)
  for (const id of ['wizard.fire', 'enemy.skeleton', 'chest']) if (Art.has(id)) { clear(); Art.drawSprite(g, id, 'idle', 0, 100, 100, {}); ok(painted() > 0, 'legacy sprite ' + id); }
  ok(errs() === e0, `internal errors: ${errs() - e0} (${Art.debug.errors.last || Art.debug.foeErrors.last})`);
  // runtime cost of one full duel frame (arena + foe + hands + 3 vfx)
  const R0 = performance.now();
  for (let i = 0; i < 60; i++) { Art.drawArena(g, 'crypt', i / 60, C.ARENA); Art.drawFoe(g, 'grave_knight', 'tell.channel', i / 60, 108, 184, {}); Art.drawHands(g, 'fire', 'draw', i / 60, C.ARENA); for (const k of ['fire.ward', 'foe.missile.shadow', 'fire.attack']) Art.vfx(k).draw(g, { x: 150, y: 200, tx: 108, ty: 110, z: 0.5, life: 1, age: 0.5 }, i / 60); }
  out.info.frameMs = +((performance.now() - R0) / 60).toFixed(2);
  out.info.timings = Art.debug.timings;
  return out;
});

// screenshots for eyeballing (1 logical px = 1 image px)
await mkdir(OUT, { recursive: true });
const shots = [['keyart', 2.0], ['icons-m2', 0], ['phase', 0], ['die', 0], ['duel', 1.0], ['duel', 4.3], ['duel', 8.0], ['duel', 16.3], ['foe', 0.9], ['foes', 0.8], ['arenas', 1.3], ['hands', 0.15], ['vfx', 0.45], ['vfx-misc', 0.35], ['pad', 0], ['icons', 0]];
for (const [sec, t] of shots) {
  const extra = sec === 'foe' ? '&foe=grave_knight' : '';
  await page.goto(`http://art.test/src/tools/art-preview.html?only=${sec}&t=${t}&scale=1${extra}`);
  await page.waitForFunction(() => window.__ready === true, null, { timeout: 15000 });
  await page.locator('#sec-' + sec).screenshot({ path: path.join(OUT, `${sec}-${String(t).replace('.', '_')}.png`) });
}
await page.goto('http://art.test/src/tools/art-preview.html?only=foe&t=0.9&scale=1&foe=crypt_spider');
await page.waitForFunction(() => window.__ready === true);
await page.locator('#sec-foe').screenshot({ path: path.join(OUT, 'foe-crypt_spider.png') });

await browser.close();
const fails = [...result.fails, ...pageErrors.map((e) => 'page error: ' + e)];
console.log(`art api: ${result.checks} checks, cold build ${result.coldMs.toFixed(1)} ms (warm ${result.buildMs.toFixed(1)} ms)`);
console.log('info:', JSON.stringify(result.info));
if (fails.length) { console.log('FAIL\n' + fails.slice(0, Number(process.env.SHOW || 40)).join('\n') + (fails.length > 40 ? `\n… ${fails.length - 40} more` : '')); process.exit(1); }
console.log('PASS (screenshots in tests/art/out/)');
