// Rune lab (src/tools/rune-lab.html): draw runes by hand, see the recogniser's verdict, per-shape
// scores, the fitted ghost and a live confusion matrix against the rune you meant to draw.
import { SHAPES, VIEW_W, VIEW_H } from '../legacy-contract.js';
import { createInput, STICK_ZONE } from './index.js';
import { recognize, ghostPath } from './recognizer.js';
import { drawTrail, drawStick, rasterize } from './trail.js';
import { RUNE_GUIDE } from './templates.js';

const NAMES = { tri: '삼각형', line: '직선', circle: '원', zig: '지그재그', vee: '브이', arrow: '화살', spiral: '나선', star: '별' };
const QNAMES = { perfect: '완벽', good: '좋음', faint: '희미', fail: '불발' };
const PAL = { main: '#a58bff', light: '#f4eeff', glow: '#6b4fd8' };
const FOG = [{ x: 250, y: 20, w: 90, h: 80 }];
const $ = (id) => document.getElementById(id);

const canvas = $('view');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const state = {
  intent: null, mirror: false, lefty: false, fog: false,
  allowed: new Set(SHAPES), conf: {}, last: null, flash: null,
};
window.__lab = { input, state };

function fit() {
  const s = Math.max(1, Math.min(3, Math.floor(Math.min((window.innerWidth - 400) / VIEW_W, (window.innerHeight - 20) / VIEW_H))));
  canvas.style.width = VIEW_W * s + 'px';
  canvas.style.height = VIEW_H * s + 'px';
}
window.addEventListener('resize', fit);
fit();

function button(label, on, click) {
  const b = document.createElement('button');
  b.textContent = label;
  b.className = on ? 'on' : '';
  b.onclick = () => { click(b); };
  return b;
}

function buildControls() {
  const intent = $('intent');
  intent.innerHTML = '';
  for (const s of [...SHAPES, 'garbage']) {
    intent.appendChild(button(s === 'garbage' ? '낙서' : NAMES[s], state.intent === s, () => {
      state.intent = state.intent === s ? null : s; buildControls();
    }));
  }
  const al = $('allowed');
  al.innerHTML = '';
  for (const s of SHAPES) {
    al.appendChild(button(NAMES[s], state.allowed.has(s), () => {
      if (state.allowed.has(s)) state.allowed.delete(s); else state.allowed.add(s);
      input.setAllowed([...state.allowed]); buildControls();
    }));
  }
  $('guide').innerHTML = SHAPES.map((s) => `<div><b>${NAMES[s]}</b> ${RUNE_GUIDE[s]}</div>`).join('');
}

function toggle(id, key, apply) {
  const b = $(id);
  b.onclick = () => { state[key] = !state[key]; b.className = state[key] ? 'on' : ''; apply(state[key]); };
}
toggle('mirror', 'mirror', (v) => input.setMirror(v));
toggle('lefty', 'lefty', (v) => input.setLefty(v));
toggle('fog', 'fog', (v) => input.setBlocked(v ? FOG : []));
$('reset').onclick = () => { state.conf = {}; renderMatrix(); };

function onCast(g) {
  const res = recognize(g.points, SHAPES, { detail: true });
  let ghost = ghostPath(g.points, res);
  let pts = g.points;
  if (g.mirrored) {
    const flip = (p) => ({ x: 2 * g.center.x - p.x, y: p.y });
    pts = pts.map(flip);
    ghost = ghost && ghost.map(flip);
  }
  state.last = { g, res, ghost, pts };
  const label = g.shape ? NAMES[g.shape] : (res.guess ? `? (${NAMES[res.guess]}?)` : '?');
  $('result').innerHTML = `<span class="${g.quality}">${label} · ${QNAMES[g.quality]}</span> <small>${g.score.toFixed(2)}</small>` +
    (g.reason ? ` <small class="fail">${g.reason}</small>` : '');
  const d = g.dir;
  $('detail').innerHTML = `<small>크기 ${g.size.toFixed(0)}px · 길이 ${g.length.toFixed(0)}px · ${(g.duration * 1000).toFixed(0)}ms · ` +
    `방향 (${d.x.toFixed(2)}, ${d.y.toFixed(2)})${g.mirrored ? ' · 거울' : ''}</small>`;
  const sc = res.scores || {};
  $('scores').innerHTML = SHAPES.map((s) => `<div><small style="display:inline-block;width:56px">${NAMES[s]}</small>` +
    `<span class="bar" style="width:${Math.round((sc[s] || 0) * 200)}px"></span> <small>${(sc[s] || 0).toFixed(2)}</small></div>`).join('');
  if (state.intent) {
    const col = g.quality === 'fail' ? 'fail' : g.shape;
    const row = (state.conf[state.intent] ||= {});
    row[col] = (row[col] || 0) + 1;
    renderMatrix();
  }
}

function renderMatrix() {
  const cols = [...SHAPES, 'fail'];
  const rows = Object.keys(state.conf);
  if (!rows.length) { $('matrix').innerHTML = '<small>의도한 룬을 고르고 그리면 쌓여요</small>'; return; }
  let h = '<table><tr><th></th>' + cols.map((c) => `<th>${c === 'fail' ? '불발' : NAMES[c]}</th>`).join('') + '<th>정확도</th></tr>';
  for (const r of rows) {
    const row = state.conf[r], n = Object.values(row).reduce((a, b) => a + b, 0);
    const ok = r === 'garbage' ? (row.fail || 0) : (row[r] || 0);
    h += `<tr><th>${r === 'garbage' ? '낙서' : NAMES[r]}</th>` + cols.map((c) => {
      const v = row[c] || 0;
      const cls = (c === r || (r === 'garbage' && c === 'fail')) ? 'diag' : v ? 'bad' : '';
      return `<td class="${cls}">${v || ''}</td>`;
    }).join('') + `<td>${Math.round(ok / n * 100)}%</td></tr>`;
  }
  $('matrix').innerHTML = h + '</table>';
}

function px(list, color, alpha) {
  ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.beginPath();
  for (const p of list) ctx.rect(p.x, p.y, 1, 1);
  ctx.fill(); ctx.globalAlpha = 1;
}

function render(t) {
  ctx.fillStyle = '#221d2c';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#2a2436';
  for (let x = 0; x < VIEW_W; x += 16) ctx.fillRect(x, 0, 1, VIEW_H);
  for (let y = 0; y < VIEW_H; y += 16) ctx.fillRect(0, y, VIEW_W, 1);
  const zx = Math.round(state.lefty ? VIEW_W * (1 - STICK_ZONE) : VIEW_W * STICK_ZONE);
  for (let y = 0; y < VIEW_H; y += 4) ctx.fillRect(zx, y, 1, 2);
  if (state.fog) {
    ctx.fillStyle = '#0b0910'; ctx.globalAlpha = 0.75;
    for (const r of FOG) ctx.fillRect(r.x, r.y, r.w, r.h);
    ctx.globalAlpha = 1;
  }
  if (state.last && !input.drawing) {
    px(rasterize(state.last.pts), '#8a8298', 0.8);
    if (state.last.ghost) px(rasterize(state.last.ghost).filter((_, i) => i % 2 === 0), '#ffe066', 0.9);
  }
  drawTrail(ctx, input, PAL, t, { showPreview: true });
  drawStick(ctx, input, t);
  if (input.drawing && input.preview) {
    $('result').innerHTML = `<small>미리보기: ${NAMES[input.preview.shape]} ${input.preview.score.toFixed(2)}${input.preview.locked ? ' (잠김)' : ''}</small>`;
  }
  if (state.flash && t - state.flash.t < 0.8) {
    ctx.fillStyle = '#ffe066';
    ctx.font = '10px sans-serif';
    ctx.fillText(state.flash.text, 6, 12);
  }
}

function frame(ms) {
  const t = ms / 1000;
  for (const e of input.poll()) {
    if (e.type === 'cast') onCast(e.g);
    else if (e.type === 'tap') state.flash = { t, text: `탭 (${e.x.toFixed(0)}, ${e.y.toFixed(0)})` };
    else if (e.type === 'dodge') state.flash = { t, text: '구르기!' };
    else if (e.type === 'pause') state.flash = { t, text: '일시정지' };
    else if (e.type === 'blocked') { state.flash = { t, text: e.reason }; $('result').innerHTML = `<span class="fail">${e.reason}</span>`; }
  }
  render(t);
  requestAnimationFrame(frame);
}

buildControls();
renderMatrix();
requestAnimationFrame(frame);
