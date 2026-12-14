// Generates the PWA icons (src/icons/*.png) by drawing pixel art in headless Chromium.
// Run: node tests/e2e/tools/make-icons.cjs
const fs = require('fs');
const path = require('path');
const { loadPlaywright } = require('../helpers.cjs');

const OUT = path.resolve(__dirname, '../../../src/icons');
const SIZES = [['icon-192.png', 192, false], ['icon-512.png', 512, false], ['icon-180.png', 180, false], ['icon-maskable-512.png', 512, true], ['favicon-32.png', 32, false]];

// Runs in the page: draws a G×G pixel emblem then scales it up with nearest neighbour.
function draw([size, maskable]) {
  const G = maskable ? 40 : 32; // maskable keeps the art inside the 80% safe zone
  const off = maskable ? 4 : 0;
  const c = document.createElement('canvas'); c.width = G; c.height = G; const g = c.getContext('2d');
  const px = (x, y, col) => { g.fillStyle = col; g.fillRect(x + off, y + off, 1, 1); };
  g.fillStyle = '#140c1c'; g.fillRect(0, 0, G, G);
  // panel with notched corners
  for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
    const corner = (x < 3 || x > 28) && (y < 3 || y > 28);
    if (!corner) px(x, y, y < 3 ? '#46336a' : '#2a1d3d');
  }
  // gold diamond ring
  for (let i = 0; i <= 12; i++) {
    const pts = [[16 + i, 3 + i], [16 - i, 3 + i], [16 + i, 29 - i], [16 - i, 29 - i]];
    for (const [x, y] of pts) { px(x, y, '#f6c84c'); px(x, y + 1, '#b0802a'); }
  }
  // pentagram, Bresenham lines
  const P = [0, 1, 2, 3, 4].map((i) => { const a = -Math.PI / 2 + i * Math.PI * 2 / 5; return [Math.round(16 + Math.cos(a) * 8.5), Math.round(16.5 + Math.sin(a) * 8.5)]; });
  const order = [0, 2, 4, 1, 3, 0];
  for (let k = 0; k < 5; k++) {
    let [x0, y0] = P[order[k]]; const [x1, y1] = P[order[k + 1]];
    const dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1, dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1; let err = dx + dy;
    for (;;) { px(x0, y0, '#fff0b0'); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  // sparkles
  [[6, 7], [25, 24], [7, 25]].forEach(([x, y]) => { px(x, y, '#4ab0f0'); });
  px(25, 6, '#e060d0'); px(16, 16, '#ffffff');
  const out = document.createElement('canvas'); out.width = size; out.height = size; const o = out.getContext('2d');
  o.imageSmoothingEnabled = false; o.drawImage(c, 0, 0, size, size);
  return out.toDataURL('image/png');
}

(async () => {
  const { chromium } = loadPlaywright();
  const b = await chromium.launch(); const page = await b.newPage();
  fs.mkdirSync(OUT, { recursive: true });
  for (const [name, size, mask] of SIZES) {
    const url = await page.evaluate(draw, [size, mask]);
    fs.writeFileSync(path.join(OUT, name), Buffer.from(url.split(',')[1], 'base64'));
    console.log('wrote', name);
  }
  await b.close();
})();
