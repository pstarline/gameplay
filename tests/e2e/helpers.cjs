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
    await page.waitForFunction((s) => document.body.dataset.scene === s, id, { timeout });
    return true;
  } catch { return check(false, `scene ${id} expected, got ${await page.evaluate(() => document.body.dataset.scene)}`); }
}

/**
 * Text clipping + overflow audit of the visible top screen.
 * - every element with its own text: scrollWidth ≤ clientWidth (no horizontal clipping)
 * - interactive/text elements outside scroll containers stay inside the viewport
 * - the document itself never scrolls
 */
async function auditLayout(page, label) {
  const issues = await page.evaluate(() => {
    const out = [];
    const W = innerWidth, H = innerHeight;
    if (document.documentElement.scrollWidth > W + 1 || document.documentElement.scrollHeight > H + 1) out.push(`document overflows (${document.documentElement.scrollWidth}x${document.documentElement.scrollHeight})`);
    const roots = [...document.querySelectorAll('#screens > .screen:not(.under), #rotate, #toasts, #fatal')];
    const visible = (el) => { const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return false; const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
    const inScroll = (el) => { for (let p = el.parentElement; p; p = p.parentElement) { const o = getComputedStyle(p).overflowY; if (o === 'auto' || o === 'scroll') return p; } return null; };
    for (const root of roots) {
      if (!visible(root)) continue;
      for (const el of root.querySelectorAll('*')) {
        if (!visible(el)) continue;
        const hasText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (hasText && el.clientWidth > 0 && el.scrollWidth > el.clientWidth + 1) out.push(`clipped text "${el.textContent.trim().slice(0, 30)}" (${el.scrollWidth}>${el.clientWidth}) .${el.className}`);
        if ((hasText || el.matches('button, .btn, input')) && !el.closest('.banner')) {
          const r = el.getBoundingClientRect();
          const sc = inScroll(el);
          if (sc) {
            const s = sc.getBoundingClientRect();
            if (r.left < s.left - 1 || r.right > s.right + 1) out.push(`overflows scroll box horizontally "${el.textContent.trim().slice(0, 30)}"`);
          } else if (r.left < -1 || r.top < -1 || r.right > W + 1 || r.bottom > H + 1) {
            out.push(`outside viewport "${el.textContent.trim().slice(0, 30)}" [${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}] .${el.className}`);
          }
        }
      }
    }
    return out;
  });
  issues.slice(0, 8).forEach((i) => check(false, `${label}: ${i}`));
  return issues.length === 0;
}

async function shot(page, name) {
  await page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
}

module.exports = { loadPlaywright, check, failures, watchConsole, sceneIs, auditLayout, shot, SHOTS };
