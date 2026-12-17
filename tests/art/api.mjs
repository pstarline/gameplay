// Art API tests: run with `node tests/art/api.mjs` (uses Playwright Chromium for a real canvas).
// The repo is served to the page through request routing (no server needed).
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = await import('/opt/node-tools/node_modules/playwright/index.mjs')); }

const browser = await chromium.launch();
const page = await browser.newPage();
await page.route('http://art.test/**', async (r) => {
  const p = decodeURIComponent(new URL(r.request().url()).pathname);
  try {
    const body = await readFile(path.join(ROOT, p));
    await r.fulfill({ body, contentType: p.endsWith('.js') ? 'text/javascript' : 'text/html' });
  } catch { await r.fulfill({ status: 404, body: 'not found' }); }
});
const pageErrors = [];
page.on('pageerror', (e) => pageErrors.push(String(e)));
await page.goto('http://art.test/src/tools/art-preview.html?only=none');

const result = await page.evaluate(async () => {
  const C = await import('/src/js/legacy-contract.js');
  const { loadArt } = await import('/src/js/art/index.js');
  const out = { fails: [], checks: 0 };
  const ok = (cond, msg) => { out.checks++; if (!cond) out.fails.push(msg); };
  const times = [];
  let Art;
  for (let i = 0; i < 3; i++) { const t0 = performance.now(); Art = await loadArt(); times.push(performance.now() - t0); }
  out.buildMs = Math.min(...times);
  ok(out.buildMs < 400, `build ${out.buildMs.toFixed(1)} ms ≥ 400`);
  const cv = document.createElement('canvas'); cv.width = 384; cv.height = 216;
  const g = cv.getContext('2d');
  const painted = () => { const d = g.getImageData(0, 0, 384, 216).data; let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n; };
  const clear = () => g.clearRect(0, 0, 384, 216);
  // sprites
  const HERO = { idle: 4, walk: 6, cast: 4, hurt: 2, dodge: 4, die: 6 };
  for (const el of C.ELEMENTS) {
    const id = 'wizard.' + el;
    ok(Art.has(id), 'missing ' + id);
    for (const [a, n] of Object.entries(HERO)) { const info = Art.animInfo(id, a); ok(info && info.frames === n, `${id}.${a} frames ${info && info.frames} ≠ ${n}`); }
  }
  const ids = [...C.ENEMY_IDS.map((e) => 'enemy.' + e), ...C.BOSS_IDS.map((b) => 'boss.' + b), 'chest', 'chest.open', 'dummy', 'rock', 'wall.earth', 'crystal', 'plant', 'decoy', 'golem', 'torch', 'door'];
  for (const id of ids) ok(Art.has(id), 'missing sprite ' + id);
  for (const id of C.ENEMY_IDS.map((e) => 'enemy.' + e)) for (const a of ['idle', 'walk', 'attack', 'tell', 'hurt', 'die']) ok(!!Art.animInfo(id, a) && Art.animInfo(id, a).frames >= 2, `${id} lacks anim ${a}`);
  for (const id of C.BOSS_IDS.map((e) => 'boss.' + e)) for (const a of ['idle', 'attack', 'tell', 'hurt', 'phase', 'die']) ok(!!Art.animInfo(id, a), `${id} lacks anim ${a}`);
  for (const id of [...ids, ...C.ELEMENTS.map((e) => 'wizard.' + e)]) {
    if (!Art.has(id)) continue;
    for (const a of ['idle', 'walk', 'cast', 'hurt', 'dodge', 'attack', 'tell', 'die', 'phase', 'bogus']) {
      clear(); Art.drawSprite(g, id, a, 0.37, 100, 100, { flip: true, flash: 0.5, tint: '#ff0000', alpha: 0.9, scale: 1 });
      ok(painted() > 0, `${id}.${a} draws nothing`);
    }
    const s = Art.spriteSize(id); ok(s.w > 0 && s.h > 0, 'size ' + id);
  }
  clear(); Art.drawSprite(g, 'no.such.sprite', 'idle', 0, 50, 50); // must not throw
  // tiles
  const TILE_IDS = ['floor0', 'floor1', 'floor2', 'floor3', 'wall', 'wallTop', 'door', 'doorOpen', 'pillar', 'deco0', 'deco1', 'deco2', 'deco3', 'deco4', 'deco5'];
  for (const th of ['crypt', 'library', 'tower', 'practice']) for (const tid of TILE_IDS) { clear(); Art.drawTile(g, th, tid, 32, 32); ok(painted() > 0, `tile ${th}.${tid} empty`); }
  // vfx
  const keys = [];
  for (const el of C.ELEMENTS) for (const k of Object.values(C.KIND_OF)) keys.push(`${el}.${k}`);
  for (const el of C.ELEMENTS) keys.push('hit.' + el, 'eproj.' + el);
  keys.push('death', 'dodge', 'heal', 'shield', 'fizzle', 'telegraph', 'combo.steamburst', 'combo.unknown_combo', 'reaction.electrocute', 'reaction.whatever', 'totally.unknown', '', 'fire.tri');
  const before = Art.debug.errors.count;
  for (const key of keys) {
    const v = Art.vfx(key);
    ok(v && typeof v.draw === 'function', 'vfx missing ' + key);
    let drew = 0;
    for (let i = 0; i <= 10; i++) {
      clear();
      const life = 1, fx = { x: 192, y: 108, angle: 0.5, len: 40, radius: 16, life, age: i / 10 * life, seed: 7, x2: 240, y2: 90, a: 'fire', b: 'ice', width: 10 };
      try { v.draw(g, fx, i * 0.1); } catch (e) { ok(false, `vfx ${key} threw ${e}`); }
      if (i < 9) drew += painted() > 0 ? 1 : 0;
    }
    ok(drew > 0, `vfx ${key} never draws anything`);
    try { v.draw(g, {}, 0); v.draw(g, { x: 1, y: 1 }, 0); } catch (e) { ok(false, `vfx ${key} threw on sparse fx`); }
  }
  ok(Art.debug.errors.count === before, `vfx internal errors: ${Art.debug.errors.count - before} (${Art.debug.errors.last})`);
  // statuses
  for (const s of C.STATUSES) { clear(); Art.drawStatus(g, s, 100, 100, 0.3); ok(painted() > 0, 'status draws nothing: ' + s); }
  Art.drawStatus(g, 'nope', 1, 1, 0);
  // icons, portraits, palette, logo
  for (const el of C.ELEMENTS) { const c = Art.icon('element', el, 32); ok(c.width === 32 && c.height === 32, 'element icon size ' + el); const p = Art.palette(el); ok(/^#[0-9a-f]{6}$/.test(p.main) && p.light && p.dark && p.glow, 'palette ' + el); ok(Art.portrait(el, 64).width === 64, 'portrait ' + el); }
  for (const sh of C.SHAPES) ok(Art.icon('shape', sh, 16).width === 16, 'shape icon ' + sh);
  for (const el of C.ELEMENTS) for (const sh of C.SHAPES) ok(Art.icon('spell', `${el}.${sh}`, 24).width === 24, 'spell icon');
  for (const id of [...C.ENEMY_IDS, ...C.BOSS_IDS]) ok(Art.icon('enemy', id, 24).width === 24, 'enemy icon ' + id);
  for (const r of ['shape', 'upgrade', 'sub', 'maxHp', 'maxInk', 'heal']) ok(Art.icon('reward', r, 16).width === 16, 'reward icon ' + r);
  ok(Art.logo(2).width === 128, 'logo');
  ok(Art.palette('nope').main.length === 7, 'palette fallback');
  return out;
});

await browser.close();
const fails = [...result.fails, ...pageErrors.map((e) => 'page error: ' + e)];
console.log(`art api: ${result.checks} checks, build ${result.buildMs.toFixed(1)} ms`);
if (fails.length) { console.log('FAIL\n' + fails.slice(0, Number(process.env.SHOW || 40)).join('\n') + (fails.length > 40 ? `\n… ${fails.length - 40} more` : '')); process.exit(1); }
console.log('PASS');
