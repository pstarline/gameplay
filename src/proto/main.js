// 룬 캐스터 v3 P0 프로토타입 — app shell: canvas, input, flow (title → intro → play → result), bottom UI.
// The board is the 주문서: strokes are drawn straight onto it and preview their outcome before release.
import { loadLevel, cast, enemySteps, costOf, enemies, mageOf, unitAt, INKS, KINDS, INK_PER_TURN, W, H } from './sim.js';
import { actionOf, CELL } from './shapes.js';
import { LEVELS } from './levels.js';
import { BX, BY, text, wrapText, drawTiles, drawIntents, drawUnit, drawSkull, cellRect, inkColor, cx, cy, rr } from './draw.js';

const VW = 216, VH = 384;
const canvas = document.getElementById('game'), g = canvas.getContext('2d');
let scale = 1, ox = 0, oy = 0;
const save = (() => { try { return JSON.parse(localStorage.getItem('rc3-proto')) || { cleared: [] }; } catch { return { cleared: [] }; } })();
const persist = () => { try { localStorage.setItem('rc3-proto', JSON.stringify(save)); } catch { /* private mode */ } };

const app = { screen: 'title', overlay: null, L: null, s: null, snap: null, ink: null, stroke: null, preview: null,
  busy: false, steps: [], stepT: 0, msg: '', msgT: 0, fx: [], ghosts: [], disp: {}, shake: 0, buttons: [], t: 0 };
window.__rc3 = app;

function resize() {
  const dpr = window.devicePixelRatio || 1, w = window.innerWidth, h = window.innerHeight;
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  canvas.style.width = w + 'px'; canvas.style.height = h + 'px';
  scale = Math.min(w / VW, h / VH); ox = (w - VW * scale) / 2; oy = (h - VH * scale) / 2;
  g.setTransform(1, 0, 0, 1, 0, 0);
}
window.addEventListener('resize', resize); resize();
const toLogical = (e) => ({ x: (e.clientX - ox) / scale, y: (e.clientY - oy) / scale });

// ───────────────────────── flow ─────────────────────────
function startLevel(L) {
  app.L = L; app.s = loadLevel(L); app.snap = structuredClone(app.s);
  app.ink = L.inks[0]; app.fx = []; app.ghosts = []; app.disp = {}; app.busy = false; app.steps = [];
  app.screen = 'play'; app.overlay = 'intro'; app.preview = null; app.stroke = null; say('');
}
function say(m, secs = 0) { app.msg = m; app.msgT = secs; }

function commit(a) {
  const s = app.s;
  if (!cast(s, a)) return;
  drain(s);
  if (s.over) finish();
}

function endTurn() {
  if (app.busy || app.s.over) return;
  app.busy = true; app.steps = enemySteps(app.s); app.stepT = 0.15; say('적의 차례…');
}

function finish() {
  app.busy = false;
  const s = app.s;
  if (s.over === 'win' && !save.cleared.includes(app.L.id)) { save.cleared.push(app.L.id); persist(); }
  setTimeout(() => { if (app.s === s) app.overlay = 'result'; }, 700);
}

// render events → effects (staggered so chains read in order)
function drain(s) {
  let delay = 0;
  for (const e of s.ev) {
    const d = delay;
    if (e.t === 'dmg') app.fx.push({ k: 'num', x: e.x, y: e.y, s: '-' + e.n, c: '#ff5a4a', t: -d });
    else if (e.t === 'die') { app.ghosts.push({ u: { ...s.units.find((u) => u.id === e.id) }, x: e.x, y: e.y, t: -d }); }
    else if (e.t === 'react') { app.fx.push({ k: 'react', x: e.x, y: e.y, s: e.name, t: -d }); app.shake = Math.max(app.shake, 2.5); delay += 0.1; }
    else if (e.t === 'shot') { app.fx.push({ k: 'shot', ...e, t: -d }); delay += 0.06; }
    else if (e.t === 'boom') { app.fx.push({ k: 'boom', x: e.x, y: e.y, t: -d }); app.shake = 5; }
    else if (e.t === 'spawn') app.fx.push({ k: 'ring', x: e.x, y: e.y, t: -d });
    else if (e.t === 'move') delay += 0.04;
    delay += e.t === 'dmg' ? 0.05 : 0;
  }
  s.ev = [];
}

// ───────────────────────── input ─────────────────────────
canvas.addEventListener('pointerdown', (e) => {
  const p = toLogical(e);
  canvas.setPointerCapture?.(e.pointerId);
  for (let i = app.buttons.length - 1; i >= 0; i--) {
    const b = app.buttons[i];
    if (p.x >= b.x && p.y >= b.y && p.x < b.x + b.w && p.y < b.y + b.h) { if (!b.off) b.on(); return; }
  }
  if (app.overlay === 'intro') { app.overlay = null; say(app.L.hint, 0); return; }
  if (app.overlay) return;
  if (app.screen !== 'play' || app.busy || app.s.over) return;
  if (p.x >= BX && p.y >= BY && p.x < BX + W * CELL && p.y < BY + H * CELL) app.stroke = { id: e.pointerId, pts: [p] };
});
canvas.addEventListener('pointermove', (e) => {
  if (!app.stroke || e.pointerId !== app.stroke.id) return;
  const list = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
  for (const ce of (list.length ? list : [e])) app.stroke.pts.push(toLogical(ce));
  updatePreview();
});
const up = (e) => {
  if (!app.stroke || e.pointerId !== app.stroke.id) return;
  const p = toLogical(e), pts = app.stroke.pts;
  app.stroke = null;
  const outside = p.x < BX - 6 || p.y < BY - 6 || p.x > BX + W * CELL + 6 || p.y > BY + H * CELL + 6;
  const pv = app.preview;
  app.preview = null;
  if (e.type === 'pointercancel' || outside) { say('취소했어요', 1.2); return; }
  const a = actionOf(app.s, pts, app.ink, BX, BY);
  if (!a.type) { if (a.tap) describe(a.tap); else if (a.label) say(a.label, 1.6); return; }
  if (costOf(a) > app.s.ink) { say(`잉크가 부족해요 (${costOf(a)} 필요)`, 1.6); return; }
  commit(a);
  if (pv && pv.reacts.length) say(pv.reacts.join(' '), 1.6); else say('', 0);
};
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
window.addEventListener('keydown', (e) => { if (e.key === 'Enter' && app.screen === 'play' && !app.overlay) endTurn(); });

function describe([x, y]) {
  const u = unitAt(app.s, x, y);
  if (!u) { const t = app.s.tiles[y * W + x]; say({ grass: '풀: 불이 붙으면 매 턴 번져요.', water: '물: 위에 있으면 젖어요. 번개가 물을 타고 퍼져요.', rock: '바위: 탄과 이동을 막아요. 밀려서 부딪히면 충돌 피해.', floor: '' }[t.k] + (t.fire ? ` 불길(${t.fire}턴): 들어오면 1 피해 + 화상.` : ''), 3); return; }
  const k = KINDS[u.kind];
  const st = [u.wet ? '젖음' : '', u.burn ? '화상' : '', u.armed ? '심지에 불 붙음!' : ''].filter(Boolean).join(', ');
  say(`${k.name} (체력 ${u.hp}/${u.max})${st ? ' · ' + st : ''} — ${k.info}`, 4);
}

function updatePreview() {
  const s = app.s, pts = app.stroke.pts;
  const a = actionOf(s, pts, app.ink, BX, BY);
  if (!a.type) { app.preview = { a, label: a.label || '', ok: false }; return; }
  const cost = costOf(a), afford = cost <= s.ink;
  const after = structuredClone({ ...s, ev: [] });
  const ok = afford && cast(after, a);
  const reacts = ok ? after.ev.filter((e) => e.t === 'react').map((e) => e.name) : [];
  app.preview = { a, cost, afford, ok, after: ok ? after : null, reacts, label: `${a.label} · 잉크 ${cost}` + (afford ? '' : ' (부족)') };
}

// ───────────────────────── UI helpers ─────────────────────────
function button(label, x, y, w, h, on, { color = '#5b3fa6', off = false, size = 8, sel = false } = {}) {
  app.buttons.push({ x, y, w, h, on, off });
  g.fillStyle = off ? '#3b3442' : color; rr(g, x, y, w, h, 4); g.fill();
  if (sel) { g.strokeStyle = '#fff'; g.lineWidth = 2; rr(g, x + 1, y + 1, w - 2, h - 2, 4); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 2, y + 2, w - 4, 2);
  text(g, label, x + w / 2, y + h / 2 + 0.5, { size, align: 'center', base: 'middle', color: off ? '#8a8294' : '#fff', bold: true });
}
function panel(x, y, w, h) { g.fillStyle = '#231a2e'; rr(g, x, y, w, h, 6); g.fill(); g.strokeStyle = '#6b55a0'; g.lineWidth = 1.5; rr(g, x, y, w, h, 6); g.stroke(); }
function dim() { g.fillStyle = 'rgba(10,6,16,.72)'; g.fillRect(0, 0, VW, VH); app.buttons.push({ x: 0, y: 0, w: VW, h: VH, on: () => {}, off: true }); }

// ───────────────────────── screens ─────────────────────────
function drawTitle() {
  g.fillStyle = '#1a1222'; g.fillRect(0, 0, VW, VH);
  text(g, '룬 캐스터', VW / 2, 34, { size: 20, align: 'center', bold: true, color: '#ffd84a' });
  text(g, 'v3 시험판 · 그린 자리에 마법이 일어나요', VW / 2, 60, { size: 7, align: 'center', color: '#cbbbe8' });
  LEVELS.forEach((L, i) => {
    const y = 84 + i * 40, done = save.cleared.includes(L.id);
    button('', 20, y, VW - 40, 34, () => startLevel(L), { color: '#3a2c52' });
    text(g, `${L.id}. ${L.name}${done ? '  ✓' : ''}`, 30, y + 6, { size: 9, bold: true, color: done ? '#9ff0a8' : '#fff' });
    text(g, L.inks.map((k) => INKS[k].name).join(' · ') + ' 잉크  ·  ' + (L.goal === 'survive' ? `${L.limit}턴 버티기` : '모두 처치'), 30, y + 20, { size: 6, color: '#b9a9d6' });
    L.inks.forEach((k, j) => { g.fillStyle = INKS[k].color; g.beginPath(); g.arc(VW - 34 - j * 10, y + 17, 3.5, 0, 7); g.fill(); });
  });
  button('그리기 규칙 보기', 40, 296, VW - 80, 26, () => { app.overlay = 'help'; }, { color: '#2c5a7a' });
  text(g, '진행 상황은 이 기기에만 저장돼요.', VW / 2, 360, { size: 6, align: 'center', color: '#7d6f96' });
}

function drawPlay(dt) {
  const s = app.s, t = app.t;
  const shown = app.preview && app.preview.after ? app.preview.after : s;
  g.save();
  if (app.shake > 0) g.translate((Math.random() - 0.5) * app.shake, (Math.random() - 0.5) * app.shake);
  drawTiles(g, shown, t);
  drawIntents(g, shown, t);
  // preview overlays: cells the spell touches
  const pv = app.preview;
  if (pv && pv.a && pv.a.type) {
    const col = inkColor(pv.a.ink || 'arrow');
    if (pv.a.cells) for (const [x, y] of pv.a.cells) cellRect(g, x, y, pv.ok ? col : '#888', 0.4);
    if (pv.a.type === 'bolt') { const m = mageOf(s); let x = m.x, y = m.y; for (let i = 0; i < 9; i++) { x += pv.a.dir[0]; y += pv.a.dir[1]; if (x < 0 || y < 0 || x >= W || y >= H || s.tiles[y * W + x].k === 'rock') break; cellRect(g, x, y, col, 0.22); if (unitAt(s, x, y)) break; } }
  }
  // units: real positions (tweened); with a preview, the predicted position is a ghost + dashed line,
  // and HP pips the spell takes away blink.
  for (const u of s.units) {
    if (u.hp <= 0) continue;
    const d = app.disp[u.id] || (app.disp[u.id] = { x: u.x, y: u.y });
    const k = Math.min(1, dt * 14);
    d.x += (u.x - d.x) * k; d.y += (u.y - d.y) * k;
    const fut = pv && pv.after ? pv.after.units.find((v) => v.id === u.id) : null;
    if (fut && fut.hp > 0 && (fut.x !== u.x || fut.y !== u.y)) {
      drawUnit(g, fut, fut.x, fut.y, t, { ghost: 0.45 });
      g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 1.5; g.setLineDash([2, 2]);
      g.beginPath(); g.moveTo(cx(u.x), cy(u.y)); g.lineTo(cx(fut.x), cy(fut.y)); g.stroke(); g.setLineDash([]);
    }
    drawUnit(g, fut ? { ...u, wet: fut.wet, burn: fut.burn } : u, d.x, d.y, t, { preHp: fut ? fut.hp : null });
  }
  if (pv && pv.after) for (const u of s.units) { const a = pv.after.units.find((v) => v.id === u.id); if (u.hp > 0 && a && a.hp <= 0) drawSkull(g, u.x, u.y, t); }
  for (const gh of app.ghosts) { gh.t += dt; if (gh.t > 0) drawUnit(g, gh.u, gh.x, gh.y - gh.t * 0.6, t, { ghost: Math.max(0, 0.8 - gh.t * 1.4) }); }
  app.ghosts = app.ghosts.filter((gh) => gh.t < 0.6);
  drawStroke();
  drawFx(dt);
  g.restore();
  drawTop(); drawBottom();
}

function drawStroke() {
  if (!app.stroke) return;
  const pts = app.stroke.pts, col = inkColor(app.ink);
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const [w, c] of [[7, 'rgba(255,255,255,.35)'], [3.2, col]]) {
    g.strokeStyle = c; g.lineWidth = w; g.beginPath();
    pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y))); g.stroke();
  }
  const pv = app.preview, last = pts[pts.length - 1];
  if (pv && pv.label) {
    g.font = `bold 8px sans-serif`;
    const tw = Math.min(150, pv.label.length * 6 + 12), x = Math.max(4, Math.min(VW - tw - 4, last.x - tw / 2)), y = Math.max(BY, last.y - 30);
    g.fillStyle = pv.ok ? 'rgba(20,12,30,.85)' : 'rgba(60,60,60,.85)'; rr(g, x, y, tw, 14, 4); g.fill();
    text(g, pv.label, x + tw / 2, y + 7.5, { size: 7, align: 'center', base: 'middle', color: pv.ok ? '#fff' : '#ccc', bold: true });
  }
}

function drawFx(dt) {
  for (const f of app.fx) {
    f.t += dt;
    if (f.t < 0) continue;
    const a = 1 - f.t / (f.k === 'react' ? 1.3 : 0.8);
    if (a <= 0) continue;
    g.save(); g.globalAlpha = Math.min(1, a * 1.5);
    if (f.k === 'num') text(g, f.s, cx(f.x) + 6, cy(f.y) - 12 - f.t * 18, { size: 9, bold: true, color: f.c, align: 'center' });
    else if (f.k === 'react') { const sc = 1 + Math.max(0, 0.25 - f.t) * 2; g.translate(cx(f.x), cy(f.y) - 20 - f.t * 10); g.scale(sc, sc); text(g, f.s, 0, 0, { size: 10, bold: true, color: '#ffe14d', align: 'center', base: 'middle' }); }
    else if (f.k === 'shot') { g.strokeStyle = inkColor(f.ink); g.lineWidth = 3 * a + 1; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx(f.fx), cy(f.fy)); if (f.ink === 'zap') { const n = 5; for (let i = 1; i <= n; i++) { const px = cx(f.fx) + (cx(f.tx) - cx(f.fx)) * i / n, py = cy(f.fy) + (cy(f.ty) - cy(f.fy)) * i / n; g.lineTo(px + (i < n ? (Math.random() - 0.5) * 8 : 0), py + (i < n ? (Math.random() - 0.5) * 8 : 0)); } } else g.lineTo(cx(f.tx), cy(f.ty)); g.stroke(); }
    else if (f.k === 'boom') { g.fillStyle = '#ffb03a'; g.beginPath(); g.arc(cx(f.x), cy(f.y), 10 + f.t * 60, 0, 7); g.fill(); }
    else if (f.k === 'ring') { g.strokeStyle = '#ffd400'; g.lineWidth = 2; g.beginPath(); g.arc(cx(f.x), cy(f.y), 4 + f.t * 30, 0, 7); g.stroke(); }
    g.restore();
  }
  app.fx = app.fx.filter((f) => f.t < 1.3);
  app.shake = Math.max(0, app.shake - dt * 20);
}

function drawTop() {
  const s = app.s, L = app.L;
  g.fillStyle = '#1a1222'; g.fillRect(0, 0, VW, 20);
  text(g, `${L.id}. ${L.name}`, 8, 6, { size: 8, bold: true });
  const goal = s.goal === 'survive' ? `${s.turn}/${s.limit}턴 버티기` : `턴 ${s.turn} · 남은 적 ${enemies(s).length + s.spawns.length}`;
  text(g, goal, VW - 26, 6, { size: 7, align: 'right', color: '#ffd84a' });
  button('≡', VW - 22, 2, 18, 16, () => { app.overlay = 'menu'; }, { color: '#3a2c52', size: 9 });
}

function drawBottom() {
  const s = app.s, pv = app.preview;
  g.fillStyle = '#1a1222'; g.fillRect(0, 284, VW, VH - 284);
  // message line
  const msg = pv && app.stroke ? (pv.reacts && pv.reacts.length ? pv.reacts.join(' ') + '  ' : '') + (pv.label || '') : app.msg;
  if (msg) wrapText(g, msg, 8, 287, VW - 16, { size: 6.5, lh: 8.5, maxLines: 3, color: pv && app.stroke && pv.reacts && pv.reacts.length ? '#ffe14d' : '#e8dcff' });
  // ink dots
  const spend = pv && pv.ok ? pv.cost : 0;
  text(g, '잉크', 8, 318, { size: 7, color: '#cbbbe8', bold: true });
  for (let i = 0; i < INK_PER_TURN; i++) {
    const has = i < s.ink, going = has && i >= s.ink - spend;
    g.fillStyle = '#0d0912'; g.beginPath(); g.arc(36 + i * 12, 322, 4.5, 0, 7); g.fill();
    if (has) { g.fillStyle = going ? (Math.sin(app.t * 12) > 0 ? '#fff' : inkColor(app.ink)) : inkColor(app.ink); g.beginPath(); g.arc(36 + i * 12, 322, 3.6, 0, 7); g.fill(); }
  }
  // mage HP
  const m = mageOf(s);
  text(g, '체력', 116, 318, { size: 7, color: '#cbbbe8', bold: true });
  for (let i = 0; i < m.max; i++) { g.fillStyle = i < m.hp ? '#5fe07a' : '#2c2433'; g.fillRect(140 + i * 13, 318, 10, 8); }
  // ink choice + actions
  s.inks.forEach((k, i) => button(INKS[k].name, 8 + i * 38, 336, 34, 24, () => { app.ink = k; say(inkHelp(k), 3); }, { color: INKS[k].color, sel: app.ink === k, off: app.busy }));
  button(`되돌리기 ${s.undo}`, 124, 336, 40, 24, () => { if (s.undo > 0) { const u = s.undo - 1; app.s = structuredClone(app.snap); app.s.undo = u; app.disp = {}; say('이번 턴을 되돌렸어요', 1.5); } }, { color: '#4a3f5a', off: app.busy || s.undo <= 0, size: 6.5 });
  button('턴 끝', 168, 336, 40, 24, endTurn, { color: '#b8443a', off: app.busy });
  text(g, '탭: 정보 · 판 밖에서 손을 떼면 취소', 8, 369, { size: 6, color: '#7d6f96' });
  button('?', VW - 26, 365, 18, 16, () => { app.overlay = 'help'; }, { color: '#2c5a7a' });
}

const inkHelp = (k) => ({
  fire: '불 잉크: 맞은 적에게 화상(다음 턴 1 피해). 풀에 붙으면 번지고, 폭탄 도깨비는 터져요. 젖은 적은 증기 폭발!',
  water: '물 잉크: 탄은 2칸 밀어내고, 줄기는 물길을 만들어요. 적을 적시고 불을 꺼요.',
  zap: '번개 잉크: 탄 2 피해. 젖은 적·물 위 적에게 2배로 퍼져요. 적들을 지그재그로 이으면 연쇄!',
}[k]);

function drawOverlay() {
  const o = app.overlay;
  if (!o) return;
  dim();
  if (o === 'intro') {
    const L = app.L;
    panel(16, 92, VW - 32, 180);
    text(g, `${L.id}. ${L.name}`, VW / 2, 104, { size: 13, bold: true, align: 'center', color: '#ffd84a' });
    text(g, L.goal === 'survive' ? `목표: ${L.limit}턴 버티기` : '목표: 적을 모두 처치', VW / 2, 124, { size: 7.5, align: 'center', color: '#fff' });
    wrapText(g, L.hint, 28, 142, VW - 56, { size: 7, lh: 10, color: '#e8dcff' });
    text(g, '화면을 탭해서 시작', VW / 2, 254, { size: 7, align: 'center', color: Math.sin(app.t * 4) > 0 ? '#ffd84a' : '#a08cc8' });
    app.buttons.pop();
  } else if (o === 'help') {
    panel(8, 22, VW - 16, 340);
    text(g, '그리기 규칙', VW / 2, 32, { size: 11, bold: true, align: 'center', color: '#ffd84a' });
    const rows = [
      ['마법사에서 선', '탄: 그 방향으로 날아가 처음 닿는 적을 맞히고 1칸 밀어요.'],
      ['적 위에서 선', '밀기: 그은 방향·길이(최대 3칸)만큼 밀어요. 부딪히면 둘 다 1 피해.'],
      ['빈 칸에 선', '줄기: 지나간 빈 칸에 불길 / 물길 / 전기를 깔아요.'],
      ['동그라미', '영역: 원 안의 칸 전부에 마법. 크게 그릴수록 비싸요.'],
      ['번개로 지그재그', '연쇄: 지나간 적들을 차례로 감전(가까운 적끼리만).'],
      ['반응', '젖음+번개 = 감전(2배, 물 따라 퍼짐) · 젖음+불 = 증기 폭발 · 불+풀 = 들불 · 불+폭탄 = 유폭'],
      ['턴', '매 턴 잉크 6. 빨간 칸은 적이 턴 끝에 때릴 곳. 숫자는 적이 움직이는 순서.'],
    ];
    let y = 50;
    for (const [a, b] of rows) {
      text(g, a, 18, y, { size: 7.5, bold: true, color: '#9fd8ff' });
      y += 11 + wrapText(g, b, 18, y + 11, VW - 40, { size: 6.5, lh: 9, color: '#e8dcff' });
      y += 6;
    }
    button('닫기', VW / 2 - 40, 330, 80, 24, () => { app.overlay = null; });
  } else if (o === 'menu') {
    panel(36, 120, VW - 72, 130);
    text(g, '일시 정지', VW / 2, 132, { size: 11, bold: true, align: 'center', color: '#ffd84a' });
    button('계속하기', 52, 152, VW - 104, 24, () => { app.overlay = null; });
    button('처음부터 다시', 52, 182, VW - 104, 24, () => startLevel(app.L), { color: '#4a3f5a' });
    button('전투 목록', 52, 212, VW - 104, 24, () => { app.screen = 'title'; app.overlay = null; }, { color: '#4a3f5a' });
  } else if (o === 'result') {
    const s = app.s, win = s.over === 'win', idx = LEVELS.indexOf(app.L), next = LEVELS[idx + 1];
    panel(16, 70, VW - 32, 230);
    text(g, win ? '승리!' : '패배…', VW / 2, 84, { size: 16, bold: true, align: 'center', color: win ? '#ffd84a' : '#ff7a7a' });
    text(g, `턴 ${s.turn} · 쓴 잉크 ${s.stats.inkUsed} · 그린 획 ${s.stats.strokes} · 남은 체력 ${mageOf(s).hp}`, VW / 2, 108, { size: 6.5, align: 'center', color: '#e8dcff' });
    const rs = Object.entries(s.stats.reacts).filter(([k]) => !['치익', '불 꺼짐', '진화'].includes(k));
    text(g, '일으킨 반응', 30, 124, { size: 7.5, bold: true, color: '#9fd8ff' });
    wrapText(g, rs.length ? rs.map(([k, n]) => `${k} ×${n}`).join('   ') : '없음 — 다음엔 잉크를 섞어 보세요!', 30, 136, VW - 60, { size: 7, lh: 10, color: '#fff' });
    if (!win) wrapText(g, '되돌리기는 전투마다 1번. 빨간 칸을 비우는 방법은 막기·밀기·먼저 처치, 여러 가지예요.', 30, 168, VW - 60, { size: 6.5, lh: 9, color: '#cbbbe8' });
    if (win && !next) wrapText(g, '시험판 끝! 이런 점을 알려 주세요:\n1. 버튼 대신 그리는 게 더 재밌었나요?\n2. 같은 전투를 다른 방법으로 풀어 보고 싶었나요?\n3. 감전·충돌 같은 반응을 처음 냈을 때 "오!" 했나요?\n4. 한 턴 생각 시간은 적당했나요?', 30, 162, VW - 60, { size: 6.5, lh: 9.5, color: '#ffe9a8' });
    button('다시', 28, 262, 74, 26, () => startLevel(app.L), { color: '#4a3f5a' });
    if (win && next) button('다음 전투', 114, 262, 74, 26, () => startLevel(next));
    else button('전투 목록', 114, 262, 74, 26, () => { app.screen = 'title'; app.overlay = null; });
  }
}

// ───────────────────────── loop ─────────────────────────
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; app.t += dt;
  if (app.msgT > 0) { app.msgT -= dt; if (app.msgT <= 0 && !app.busy) app.msg = app.L && app.screen === 'play' ? '' : app.msg; }
  if (app.busy && app.steps.length) {
    app.stepT -= dt;
    if (app.stepT <= 0) {
      const f = app.steps.shift();
      f();
      const n = app.s.ev.length;
      drain(app.s);
      app.stepT = n ? 0.45 : 0.05;
      if (app.s.over === 'lose') app.steps = [];
    }
  } else if (app.busy && app.stepT > -0.3) app.stepT -= dt;
  else if (app.busy) {
    app.busy = false;
    if (app.s.over) finish();
    else { app.snap = structuredClone({ ...app.s, ev: [] }); say(`턴 ${app.s.turn} — 잉크 ${INK_PER_TURN} 충전`, 1.5); }
  }
  const dpr = window.devicePixelRatio || 1;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = '#0e0a14'; g.fillRect(0, 0, canvas.width, canvas.height);
  g.setTransform(scale * dpr, 0, 0, scale * dpr, ox * dpr, oy * dpr);
  g.save(); g.beginPath(); g.rect(0, 0, VW, VH); g.clip();
  app.buttons = [];
  if (app.screen === 'title') drawTitle(); else drawPlay(dt);
  drawOverlay();
  g.restore();
  requestAnimationFrame(frame);
}

const fontUrls = ['./fonts/Galmuri11.woff2', '../fonts/Galmuri11.woff2']; // standalone build, then the repo layout
(async () => {
  for (const u of fontUrls) {
    try { const f = new FontFace('Galmuri11', `url(${u})`); document.fonts.add(await f.load()); break; } catch { /* try next */ }
  }
})();
requestAnimationFrame(frame);
