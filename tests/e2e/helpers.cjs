// Shared helpers for the UI e2e scripts (plain Node + Playwright, no test runner).
const path = require('path');
const fs = require('fs');

const SHOTS = process.env.SHOTS || path.join(__dirname, 'out');
fs.mkdirSync(SHOTS, { recursive: true });

function loadPlaywright() {
  try { return require('playwright'); } catch { return require('/opt/node-tools/node_modules/playwright'); }
}

const failures = [];
function check(cond, msg) {
  if (!cond) { failures.push(msg); console.log(`  ✗ ${msg}`); } return !!cond;
}

/**
 * Collects console errors and page errors for a page. While another team's module is not merged yet,
 * the loader logs "<path> not available … using stub" and the browser logs one 404 for it: that pair
 * is expected and is not counted (every other 404 is).
 */
function watchConsole(page, tag) {
  const errors = [];
  let fallbacks = 0;
  page.on('console', (m) => {
    const text = m.text();
    if (m.type() === 'info' && /not available \(Failed to fetch dynamically imported module/.test(text)) {
      fallbacks++;
      const i = errors.findIndex((e) => /status of 404/.test(e));
      if (i >= 0) { errors.splice(i, 1); fallbacks--; }
    }
    if (m.type() === 'error') {
      if (/status of 404/.test(text) && fallbacks > 0) { fallbacks--; return; }
      errors.push(`[${tag}] console: ${text}`);
    }
  });
  page.on('pageerror', (e) => errors.push(`[${tag}] pageerror: ${e.message}`));
  return errors;
}

async function sceneIs(page, id, timeout = 6000) {
  try {
    await page.waitForFunction((s) => window.__rc && window.__rc.scenes && window.__rc.scenes.id === s, id, { timeout });
    return true;
  } catch { return check(false, `scene ${id} expected, got ${await page.evaluate(() => window.__rc && window.__rc.scenes && window.__rc.scenes.id)}`); }
}

// ── canvas UI (js/ui/cui): widgets are found by id through window.__rc.ui ──
const frames = (page, n = 2) => page.evaluate((k) => new Promise((r) => { let i = 0; const f = () => (++i >= k ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); }), n);

/** Waits for a widget id to be drawn (reachable). */
async function hasWidget(page, id, timeout = 3000) {
  try { await page.waitForFunction((x) => window.__rc.ui.ids().includes(x), id, { timeout }); return true; } catch { return false; }
}
/** Taps a canvas widget by id like a player: scrolls it into view, then clicks its centre. */
async function tap(page, id, { timeout = 4000 } = {}) {
  if (!(await hasWidget(page, id, timeout))) { check(false, `widget ${id} not on screen (scene ${await page.evaluate(() => window.__rc.scenes.id)}; ids ${await page.evaluate(() => window.__rc.ui.ids().join(','))})`); return false; }
  for (let i = 0; i < 40 && !(await page.evaluate((x) => window.__rc.ui.reveal(x), id)); i++) await frames(page, 2);
  await frames(page, 2);
  const c = await page.evaluate((x) => window.__rc.ui.center(x), id);
  if (!c) return check(false, `widget ${id} vanished`);
  await page.mouse.click(c.x, c.y);
  await frames(page, 2);
  return true;
}
/** Number of reachable widgets whose id starts with prefix. */
const countWidgets = (page, prefix) => page.evaluate((p) => window.__rc.ui.ids().filter((x) => x.startsWith(p)).length, prefix);
/** True when a drawn string (last frame) contains s. */
const hasText = (page, s) => page.evaluate((x) => window.__rc.ui.hasText(x), s);

/** Layout audit of the canvas UI: no text or widget drawn outside the logical screen; the page never scrolls. */
async function auditLayout(page, label) {
  await frames(page, 2);
  const issues = await page.evaluate(() => {
    const out = window.__rc.ui.audit();
    if (document.documentElement.scrollWidth > innerWidth + 1 || document.documentElement.scrollHeight > innerHeight + 1) out.push('document overflows');
    if (document.querySelectorAll('body *:not(canvas):not(script):not(noscript):not(noscript *):not(#safe-probe)').length > 0) out.push('HTML elements besides the game canvas');
    return out;
  });
  issues.slice(0, 8).forEach((i) => check(false, `${label}: ${i}`));
  return issues.length === 0;
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

module.exports = { loadPlaywright, check, failures, watchConsole, sceneIs, auditLayout, shot, SHOTS, tap, hasWidget, countWidgets, hasText, frames };
