// DOM side: overlay card, header chip, fight HUD, gear buttons with cooldown
// sweep, passive chips, and fish icons. Screen markup lives in screens.js.

import { isEnraged, SLACK_BAND } from './fight.js';
import { zoneInfo, SPARE_LINES, ENCOUNTERS } from './run.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapes text for insertion into HTML (content and attribute values). */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);

const $ = id => document.getElementById(id);
let el = null;
const last = new Map();

/** Sets a property only when it changed (the HUD runs every frame). */
function put(node, key, value, how = 'text') {
  const k = node.id + '|' + key;
  if (last.get(k) === value) return;
  last.set(k, value);
  if (how === 'text') node.textContent = value;
  else if (how === 'class') node.className = value;
  else if (how === 'style') node.style.setProperty(key, value);
  else if (how === 'attr') node.setAttribute(key, value);
}

export function initUI() {
  el = {
    shell: $('shell'), stage: $('stage'), ov: $('ov'), card: $('card'), hud: $('hud'),
    fname: $('fname'), fzone: $('fzone'), sta: $('sta'), fx: $('fx'), dist: $('dist'),
    knob: $('knob'), gauge: $('gauge'), gear: $('gear'), passives: $('passives'),
    hold: $('hold'), tell: $('tell'), runinfo: $('runinfo'), pause: $('pause'), logbtn: $('logbtn'),
  };
  return el;
}

export const els = () => el;

// ---------- overlay ----------
export function showCard(html) {
  el.card.innerHTML = html;
  el.card.scrollTop = 0;
  el.ov.classList.add('on');
  const first = el.card.querySelector('[data-focus]') || el.card.querySelector('button.cta');
  if (first) { try { first.focus({ preventScroll: true }); } catch { /* old browsers */ } }
}
export function hideCard() { el.ov.classList.remove('on'); }
export function cardOpen() { return el.ov.classList.contains('on'); }

// ---------- header ----------
export function setRunInfo(run, caught, total) {
  if (!run) { el.runinfo.textContent = `도감 ${caught}/${total}`; return; }
  const z = zoneInfo(run.zone);
  const step = Math.min(run.encounter + 1, ENCOUNTERS + 1);
  const lines = '●'.repeat(run.lines) + '○'.repeat(Math.max(0, SPARE_LINES - run.lines));
  el.runinfo.innerHTML = `${esc(z.id)}구역 ${step}/${ENCOUNTERS + 1} · 줄 <span class="ln">${lines}</span>`;
  el.runinfo.setAttribute('aria-label', `${z.name}, ${step}번째 낚시터, 여분 줄 ${run.lines}개`);
}

export function setPauseEnabled(on) { el.pause.disabled = !on; }

// ---------- gear ----------
export function renderGear(loadout) {
  el.gear.innerHTML = loadout.active.map((b, i) => b
    ? `<button type="button" data-g="${i}" class="${b.starter ? '' : 'charm'}" aria-label="${esc(b.name)}: ${esc(b.desc)} (${i + 1}번 키)">`
      + `<span class="key">${i + 1}</span>${esc(b.name)}<small>${esc(b.desc)}</small></button>`
    : `<button type="button" data-g="${i}" disabled>빈 칸</button>`).join('');
  for (const k of [...last.keys()]) if (k.startsWith('g')) last.delete(k);
}

export function renderPassives(loadout) {
  el.passives.innerHTML = '<span>패시브</span>' + loadout.passive.map(b => b
    ? `<span class="pchip" title="${esc(b.desc)}">${esc(b.name)} · ${esc(b.desc)}</span>`
    : '<span class="pchip empty">빈 칸</span>').join('');
}

function updateGear(engine, t, fighting) {
  const btns = el.gear.children;
  for (let i = 0; i < btns.length; i++) {
    const p = fighting && engine ? engine.cooldown(i, t) : 0;
    const v = p > 0 ? p.toFixed(3) : '0';
    const k = 'g' + i;
    if (last.get(k) !== v) { last.set(k, v); btns[i].style.setProperty('--p', v); }
  }
}

// ---------- HUD ----------
const TIMER_TEXT = { reelBoost: '감기 강화', noSnap: '안 끊김', freeze: '멈춤', slow: '약화' };

/** Per-frame HUD while a fight exists (fighting, paused or just ended). */
export function updateHUD(F, engine, fighting) {
  el.hud.hidden = false;
  const f = F.fish, z = zoneInfo(f.zone);
  put(el.fname, 'name', f.boss ? `보스 · ${f.name}` : f.name);
  put(el.fzone, 'zone', z.name);
  put(el.dist, 'dist', Math.max(0, F.D).toFixed(1));
  put(el.sta, 'width', (F.sta / F.staMax * 100).toFixed(1) + '%', 'style');
  el.sta.parentNode.classList.toggle('rage', isEnraged(F));
  put(el.knob, 'left', Math.min(100, F.T).toFixed(1) + '%', 'style');
  put(el.gauge, 'aria-valuenow', String(Math.round(Math.min(100, F.T))), 'attr');
  el.gauge.classList.toggle('hot', fighting && (F.T > 80 || F.T < SLACK_BAND));
  updateGear(engine, F.t, fighting);
  let fx = '';
  if (engine && fighting) {
    const tm = engine.timers(F.t);
    fx = Object.keys(TIMER_TEXT).filter(k => tm[k] > 0).map(k => `${TIMER_TEXT[k]} ${tm[k].toFixed(1)}초`).join(' · ');
  }
  put(el.fx, 'fx', fx);
  let txt = '', cls = '';
  if (fighting) {
    const m = F.mods || {};
    if (F.fs === 'tell') { txt = F.chain > 0 ? '또 돌진한다! 손을 떼세요' : '꼬리를 튼다! 손을 떼세요'; cls = 'warn'; }
    else if (F.fs === 'dash') { txt = '돌진 중!'; cls = 'warn'; }
    else if (F.T < SLACK_BAND && F.slack > 0.8) { txt = '줄이 느슨해요! 감으세요'; cls = 'warn'; }
    else if (m.frozen) { txt = '먹물! 물고기가 멈췄다'; cls = 'go'; }
    else if (F.sta <= 0) { txt = '지쳤다! 지금 감으세요'; cls = 'go'; }
    else if (F.fs === 'rest') { txt = '쉬는 중, 감을 기회'; cls = 'go'; }
  }
  put(el.tell, 'text', txt);
  put(el.tell, 'cls', 'tell' + (txt ? ' on ' + cls : ''), 'class');
  el.hold.classList.toggle('on', !!F.hold && fighting);
}

/** HUD outside fights: no fish card, idle gauge. */
export function idleHUD() {
  el.hud.hidden = true;
  put(el.tell, 'text', '');
  put(el.tell, 'cls', 'tell', 'class');
  put(el.knob, 'left', '30%', 'style');
  el.gauge.classList.remove('hot');
  el.hold.classList.remove('on');
  updateGear(null, 0, false);
}

// ---------- fish icons ----------
let spritesP = null;
/** Loads render/sprites.js once; resolves to null if it is missing or broken. */
function loadSprites() {
  if (!spritesP) {
    spritesP = import('./render/sprites.js')
      .then(m => (m && typeof m.fishIcon === 'function' ? m : null))
      .catch(() => null);
  }
  return spritesP;
}

const SIL = { // width, height of the fallback body ellipse (fractions of the box)
  round: [0.42, 0.42], puffer: [0.44, 0.44], flat: [0.6, 0.3], ray: [0.62, 0.3], tall: [0.46, 0.5],
  eel: [0.78, 0.16], long: [0.7, 0.2], octopus: [0.36, 0.42], squid: [0.62, 0.24], jelly: [0.4, 0.38],
  crab: [0.5, 0.32], turtle: [0.5, 0.34], seahorse: [0.26, 0.56], angler: [0.48, 0.42],
};

function silhouette(ctx, fish, w, h, col) {
  const body = (fish.sprite && fish.sprite.body) || 'fusiform';
  const [bw, bh] = SIL[body] || [0.58, 0.28];
  const cx = w * 0.46, cy = h / 2, rx = (w * bw) / 2, ry = (h * bh) / 2 * 1.4;
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.ellipse(cx, cy, rx, Math.min(ry, h * 0.42), 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(cx + rx * 0.85, cy); ctx.lineTo(cx + rx + w * 0.14, cy - h * 0.2);
  ctx.lineTo(cx + rx + w * 0.14, cy + h * 0.2); ctx.closePath(); ctx.fill();
}

/** Canvas markup for a fish icon; paintIcons() fills it in after insertion. */
export function iconHTML(fish, w, h, dark, cls = '') {
  return `<canvas class="${esc(cls)}" data-fish="${esc(fish.id)}" data-dark="${dark ? 1 : 0}" width="${w * 2}" height="${h * 2}" style="width:${w}px;height:${h}px" aria-hidden="true"></canvas>`;
}

const DARK = '#06161d';

/** Paints every canvas[data-fish] under root. Uses sprites.js when present. */
export async function paintIcons(root, byId) {
  const list = [...root.querySelectorAll('canvas[data-fish]')];
  if (!list.length) return;
  const mod = await loadSprites();
  for (const c of list) {
    const f = byId.get(c.dataset.fish);
    if (!f) continue;
    const dark = c.dataset.dark === '1';
    const ctx = c.getContext('2d'), w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);
    let drawn = false;
    if (mod) {
      try {
        const ic = mod.fishIcon(f, Math.max(w, h));
        if (ic && ic.width && ic.height) {
          const k = Math.min(w / ic.width, h / ic.height);
          const dw = ic.width * k, dh = ic.height * k;
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(ic, (w - dw) / 2, (h - dh) / 2, dw, dh);
          drawn = true;
        }
      } catch { drawn = false; }
    }
    if (!drawn) silhouette(ctx, f, w, h, dark ? DARK : (f.sprite && f.sprite.palette && f.sprite.palette.base) || '#a9cfe0');
    else if (dark) {
      ctx.globalCompositeOperation = 'source-in';
      ctx.fillStyle = DARK; ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
    }
  }
}
