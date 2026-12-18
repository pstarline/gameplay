// Renders the PWA / favicon icons from the art code (src/js/art/app-icon.js) with Playwright Chromium.
// Usage: node src/tools/gen-icons.mjs [outDir]   (default outDir: src/icons — same names and sizes)
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.resolve(process.argv[2] || path.join(ROOT, 'src/icons'));
const ICONS = [
  ['favicon-32.png', 32, 'full'],
  ['icon-180.png', 180, 'full'],
  ['icon-192.png', 192, 'any'],
  ['icon-512.png', 512, 'any'],
  ['icon-maskable-512.png', 512, 'mask'],
];

let chromium;
try { ({ chromium } = await import('playwright')); } catch { ({ chromium } = await import('/opt/node-tools/node_modules/playwright/index.mjs')); }
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  await page.route('http://icons.test/**', async (r) => {
    const p = decodeURIComponent(new URL(r.request().url()).pathname);
    if (p === '/') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>icons</title>' });
    try { await r.fulfill({ body: await readFile(path.join(ROOT, p)), contentType: 'text/javascript' }); }
    catch { await r.fulfill({ status: 404, body: 'not found' }); }
  });
  await page.goto('http://icons.test/');
  const urls = await page.evaluate(async (list) => {
    const { appIcon } = await import('/src/js/art/app-icon.js');
    return list.map(([, size, mode]) => appIcon(size, mode).toDataURL('image/png'));
  }, ICONS);
  await mkdir(OUT, { recursive: true });
  for (let i = 0; i < ICONS.length; i++) {
    await writeFile(path.join(OUT, ICONS[i][0]), Buffer.from(urls[i].split(',')[1], 'base64'));
    console.log('wrote', path.relative(ROOT, path.join(OUT, ICONS[i][0])));
  }
} finally { await browser.close(); }
