// 룬 캐스터 v3 P0 — board drawing (graybox art: shapes and colour only, but readable at a glance).
import { W, H, INKS, tileAt, intentOf, enemies, mageOf, dueSpawns } from './sim.js';
import { CELL } from './shapes.js';

export const BX = 12, BY = 24;
export const FONT = '"Galmuri11", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
const cx = (x) => BX + (x + 0.5) * CELL, cy = (y) => BY + (y + 0.5) * CELL;

export function text(g, str, x, y, { size = 8, color = '#fff', align = 'left', bold = false, shadow = true, base = 'top' } = {}) {
  g.font = `${bold ? 'bold ' : ''}${size}px ${FONT}`;
  g.textAlign = align; g.textBaseline = base;
  if (shadow) { g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(str, x + 0.6, y + 0.6); }
  g.fillStyle = color; g.fillText(str, x, y);
}
export function wrapText(g, str, x, y, w, opt = {}) {
  const size = opt.size || 8, lh = opt.lh || size + 3;
  g.font = `${opt.bold ? 'bold ' : ''}${size}px ${FONT}`;
  const lines = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const t = line ? line + ' ' + word : word;
      if (g.measureText(t).width > w && line) { lines.push(line); line = word; } else line = t;
    }
    lines.push(line);
  }
  if (opt.maxLines && lines.length > opt.maxLines) { lines.length = opt.maxLines; lines[lines.length - 1] += '…'; }
  lines.forEach((l, i) => text(g, l, opt.align === 'center' ? x + w / 2 : x, y + i * lh, opt));
  return lines.length * lh;
}

function rr(g, x, y, w, h, r) { g.beginPath(); g.roundRect(x, y, w, h, r); }

// ───────────────────────── tiles ─────────────────────────
export function drawTiles(g, s, t) {
  g.fillStyle = '#3a2a1c'; g.fillRect(BX - 4, BY - 4, W * CELL + 8, H * CELL + 8);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const tl = tileAt(s, x, y), px = BX + x * CELL, py = BY + y * CELL;
    g.fillStyle = (x + y) % 2 ? '#e6d6aa' : '#eddfb7';
    g.fillRect(px, py, CELL, CELL);
    if (tl.k === 'grass') {
      g.fillStyle = (x + y) % 2 ? '#86b456' : '#8fbe5e'; g.fillRect(px, py, CELL, CELL);
      g.strokeStyle = '#5f8c3a'; g.lineWidth = 1;
      for (const [ox, oy] of [[7, 22], [18, 12], [24, 25], [10, 9]]) { g.beginPath(); g.moveTo(px + ox, py + oy); g.lineTo(px + ox - 2, py + oy - 5); g.moveTo(px + ox, py + oy); g.lineTo(px + ox + 2, py + oy - 5); g.stroke(); }
    } else if (tl.k === 'water') {
      g.fillStyle = '#4c9fd9'; g.fillRect(px, py, CELL, CELL);
      g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 1;
      for (const oy of [9, 21]) { g.beginPath(); for (let i = 0; i <= 8; i++) { const wx = px + 4 + i * 3, wy = py + oy + Math.sin(t * 3 + i + x + oy) * 1.5; i ? g.lineTo(wx, wy) : g.moveTo(wx, wy); } g.stroke(); }
    } else if (tl.k === 'rock') {
      g.fillStyle = '#7a6f64'; rr(g, px + 2, py + 3, CELL - 4, CELL - 5, 5); g.fill();
      g.fillStyle = '#958a7e'; rr(g, px + 5, py + 5, CELL - 12, 8, 3); g.fill();
      g.fillStyle = '#5a5048'; g.fillRect(px + 3, py + CELL - 6, CELL - 6, 3);
    }
    if (tl.fire) drawFire(g, px, py, t + x * 1.7 + y, tl.fire);
    if (tl.zap) { g.strokeStyle = '#fff16a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(px + 6, py + 8); g.lineTo(px + 14, py + 16); g.lineTo(px + 11, py + 18); g.lineTo(px + 24, py + 26); g.stroke(); g.fillStyle = 'rgba(255,240,90,.18)'; g.fillRect(px, py, CELL, CELL); }
  }
  g.strokeStyle = 'rgba(80,55,30,.18)'; g.lineWidth = 1;
  for (let x = 1; x < W; x++) { g.beginPath(); g.moveTo(BX + x * CELL + 0.5, BY); g.lineTo(BX + x * CELL + 0.5, BY + H * CELL); g.stroke(); }
  for (let y = 1; y < H; y++) { g.beginPath(); g.moveTo(BX, BY + y * CELL + 0.5); g.lineTo(BX + W * CELL, BY + y * CELL + 0.5); g.stroke(); }
}

function drawFire(g, px, py, t, n) {
  g.fillStyle = 'rgba(255,120,40,.28)'; g.fillRect(px, py, CELL, CELL);
  for (let i = 0; i < 3; i++) {
    const fx = px + 7 + i * 9, h = 10 + Math.sin(t * 9 + i * 2) * 3;
    g.fillStyle = '#ff7a2d'; g.beginPath(); g.moveTo(fx - 4, py + 27); g.quadraticCurveTo(fx, py + 27 - h * 1.6, fx + 4, py + 27); g.fill();
    g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(fx - 2, py + 27); g.quadraticCurveTo(fx, py + 27 - h, fx + 2, py + 27); g.fill();
  }
  text(g, String(n), px + CELL - 3, py + 2, { size: 6, align: 'right', color: '#fff3c0' });
}

// ───────────────────────── intents & spawns ─────────────────────────
export function drawIntents(g, s, t) {
  const m = mageOf(s), pulse = 0.55 + Math.sin(t * 6) * 0.25;
  for (const p of dueSpawns(s)) {
    const px = BX + p.x * CELL, py = BY + p.y * CELL;
    g.setLineDash([3, 3]); g.strokeStyle = '#ffd400'; g.lineWidth = 1.5; g.strokeRect(px + 2.5, py + 2.5, CELL - 5, CELL - 5); g.setLineDash([]);
    text(g, '!', px + CELL / 2, py + 9, { size: 12, align: 'center', color: '#ffd400', bold: true });
  }
  enemies(s).forEach((u, i) => {
    const it = intentOf(s, u);
    if (!it) return;
    g.fillStyle = 'rgba(220,40,40,.13)';
    for (const [x, y] of it.path) g.fillRect(BX + x * CELL + 1, BY + y * CELL + 1, CELL - 2, CELL - 2);
    if (u.kind !== 'bomber' && u.dir) {
      g.strokeStyle = 'rgba(200,30,30,.85)'; g.lineWidth = 2;
      const pts = [[u.x, u.y], ...it.path];
      for (const [x, y] of pts.slice(1)) chevron(g, cx(x), cy(y), u.dir);
      if (u.kind === 'archer') { const e = it.hit[0] || it.path[it.path.length - 1]; if (e) { g.setLineDash([2, 3]); g.beginPath(); g.moveTo(cx(u.x), cy(u.y)); g.lineTo(cx(e[0]), cy(e[1])); g.stroke(); g.setLineDash([]); } }
    }
    for (const [x, y] of it.hit) {
      const onMage = x === m.x && y === m.y;
      g.fillStyle = onMage ? `rgba(255,30,30,${pulse})` : 'rgba(230,40,40,.42)';
      g.fillRect(BX + x * CELL + 1, BY + y * CELL + 1, CELL - 2, CELL - 2);
      text(g, String(it.dmg), BX + x * CELL + CELL - 3, BY + y * CELL + CELL - 10, { size: 7, align: 'right', bold: true, color: '#fff' });
    }
    g.fillStyle = '#b8202a'; g.beginPath(); g.arc(BX + u.x * CELL + 5, BY + u.y * CELL + 5, 4, 0, 7); g.fill();
    text(g, String(i + 1), BX + u.x * CELL + 5, BY + u.y * CELL + 5.5, { size: 6, color: '#fff', align: 'center', base: 'middle', shadow: false, bold: true });
  });
}

function chevron(g, x, y, [dx, dy]) {
  const a = Math.atan2(dy, dx);
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.moveTo(-4, -5); g.lineTo(2, 0); g.lineTo(-4, 5); g.stroke();
  g.restore();
}

// ───────────────────────── units ─────────────────────────
export function drawUnit(g, u, x, y, t, { ghost = 0, preHp = null } = {}) {
  const px = BX + x * CELL, py = BY + y * CELL, mx = px + CELL / 2, bob = Math.sin(t * 3 + u.id) * 0.8;
  g.save();
  if (ghost) g.globalAlpha = ghost;
  g.fillStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.ellipse(mx, py + 27, 10, 3, 0, 0, 7); g.fill();
  const by = py + bob;
  if (u.kind === 'mage') {
    g.fillStyle = '#5b3fa6'; g.beginPath(); g.moveTo(mx - 9, by + 27); g.lineTo(mx + 9, by + 27); g.lineTo(mx + 5, by + 13); g.lineTo(mx - 5, by + 13); g.fill();
    g.fillStyle = '#f2c9a0'; g.beginPath(); g.arc(mx, by + 12, 4.5, 0, 7); g.fill();
    g.fillStyle = '#3e2a7a'; g.beginPath(); g.moveTo(mx - 9, by + 10); g.lineTo(mx + 9, by + 10); g.lineTo(mx + 2, by - 2); g.fill();
    g.fillStyle = '#ffd84a'; g.fillRect(mx + 1, by + 3, 2, 2);
    g.strokeStyle = '#8a5a2b'; g.lineWidth = 2; g.beginPath(); g.moveTo(mx + 10, by + 27); g.lineTo(mx + 12, by + 8); g.stroke();
    g.fillStyle = '#a0e8ff'; g.beginPath(); g.arc(mx + 12, by + 7, 2.5, 0, 7); g.fill();
  } else if (u.kind === 'charger') {
    g.fillStyle = '#b8443a'; rr(g, mx - 10, by + 8, 20, 18, 5); g.fill();
    g.fillStyle = '#e8e0d0'; g.beginPath(); g.moveTo(mx - 10, by + 10); g.lineTo(mx - 14, by + 3); g.lineTo(mx - 6, by + 8); g.fill();
    g.beginPath(); g.moveTo(mx + 10, by + 10); g.lineTo(mx + 14, by + 3); g.lineTo(mx + 6, by + 8); g.fill();
    g.fillStyle = '#2a1410'; g.fillRect(mx - 6, by + 13, 3, 3); g.fillRect(mx + 3, by + 13, 3, 3);
    g.fillStyle = '#7a2a24'; g.fillRect(mx - 5, by + 20, 10, 2);
  } else if (u.kind === 'archer') {
    g.fillStyle = '#3f7a4a'; g.beginPath(); g.moveTo(mx, by + 4); g.lineTo(mx + 9, by + 26); g.lineTo(mx - 9, by + 26); g.fill();
    g.fillStyle = '#1d2a20'; g.beginPath(); g.arc(mx, by + 13, 3.5, 0, 7); g.fill();
    g.fillStyle = '#ffef8a'; g.fillRect(mx - 2, by + 12, 1.5, 1.5); g.fillRect(mx + 1, by + 12, 1.5, 1.5);
    g.strokeStyle = '#8a5a2b'; g.lineWidth = 1.5; g.beginPath(); g.arc(mx + 9, by + 17, 7, -1.3, 1.3); g.stroke();
  } else if (u.kind === 'bomber') {
    g.fillStyle = '#2d2a33'; g.beginPath(); g.arc(mx, by + 18, 9, 0, 7); g.fill();
    g.fillStyle = '#4a4655'; g.beginPath(); g.arc(mx - 3, by + 15, 3, 0, 7); g.fill();
    g.strokeStyle = '#9a7a4a'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(mx + 4, by + 10); g.quadraticCurveTo(mx + 9, by + 4, mx + 6, by + 1); g.stroke();
    if (u.armed) { g.fillStyle = Math.sin(t * 20) > 0 ? '#ff4a1a' : '#ffd24a'; g.beginPath(); g.arc(mx + 6, by + 1, 3, 0, 7); g.fill(); }
    g.fillStyle = '#ff6a6a'; g.fillRect(mx - 4, by + 18, 2, 2); g.fillRect(mx + 2, by + 18, 2, 2);
  }
  g.restore();
  if (ghost) return;
  // HP pips (pre-preview HP shown as hollow red where the preview takes it away)
  const max = u.max, pw = Math.min(5, Math.floor(26 / max)), start = mx - (max * pw) / 2;
  for (let i = 0; i < max; i++) {
    const has = i < u.hp, lose = preHp !== null && i >= preHp && i < u.hp;
    g.fillStyle = '#1b1210'; g.fillRect(start + i * pw, py + 28, pw - 1, 3);
    if (has) { g.fillStyle = lose ? (Math.sin(t * 12) > 0 ? '#ff4040' : '#5a1010') : (u.kind === 'mage' ? '#5fe07a' : '#ff6a5a'); g.fillRect(start + i * pw, py + 28, pw - 1, 3); }
  }
  if (u.wet) { g.fillStyle = '#4fb3ff'; g.beginPath(); g.moveTo(px + 18, py + 3); g.quadraticCurveTo(px + 22, py + 9, px + 18, py + 10); g.quadraticCurveTo(px + 14, py + 9, px + 18, py + 3); g.fill(); }
  if (u.burn) { g.fillStyle = '#ff7a2d'; g.beginPath(); g.moveTo(px + 24, py + 11); g.quadraticCurveTo(px + 27, py + 2, px + 30, py + 11); g.fill(); }
}

/** Big red skull over a unit the preview kills. */
export function drawSkull(g, x, y, t) {
  const mx = cx(x), my = cy(y) - 2, a = 0.7 + Math.sin(t * 10) * 0.3;
  g.save(); g.globalAlpha = a;
  g.fillStyle = '#fff'; g.beginPath(); g.arc(mx, my, 6, 0, 7); g.fill(); g.fillRect(mx - 3.5, my + 3, 7, 4);
  g.fillStyle = '#c01818'; g.fillRect(mx - 3.5, my - 1.5, 2.5, 2.5); g.fillRect(mx + 1, my - 1.5, 2.5, 2.5);
  g.restore();
}

export function cellRect(g, x, y, color, alpha = 0.35) {
  g.save(); g.globalAlpha = alpha; g.fillStyle = color;
  g.fillRect(BX + x * CELL + 1, BY + y * CELL + 1, CELL - 2, CELL - 2);
  g.restore();
}

export function inkColor(ink) { return ink === 'arrow' ? '#c8b28a' : (INKS[ink] || {}).color || '#fff'; }
export { cx, cy, rr };
