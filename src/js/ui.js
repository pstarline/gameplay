// DOM side: overlay card, header chip, fight HUD (vertical tension gauge),
// the gear rail with cooldown sweep, passive badges, the gear detail popover,
// and fish icons. Screen markup lives in screens.js, gear markup in gear-ui.js.

import { isEnraged, slackLimit } from './fight.js';
import { zoneInfo, SPARE_LINES, ENCOUNTERS } from './run.js';
import { esc, railGearHTML, badgesHTML, popHTML } from './gear-ui.js';
import { gimView } from './gimmicks.js';

export { esc };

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
  else if (how === 'attr-stage') node.dataset.stage = value; // shell: bite | fight | none
}

export function initUI() {
  el = {
    shell: $('shell'), stage: $('stage'), ov: $('ov'), card: $('card'), hud: $('hud'),
    fname: $('fname'), fzone: $('fzone'), sta: $('sta'), fx: $('fx'), dist: $('dist'),
    knob: $('knob'), gauge: $('gauge'), gear: $('gear'), passives: $('passives'),
    rail: $('rail'), pop: $('pop'), hint: $('hint'), tell: $('tell'), runinfo: $('runinfo'), pause: $('pause'), logbtn: $('logbtn'), mute: $('mute'),
    gslack: $('gslack'), gband: $('gband'), gdanger: $('gdanger'), ring: $('ring'), count: $('count'),
    ggold: $('ggold'), glabel: $('glabel'), combo: $('combo'), bite: $('bite'), popfx: $('popfx'),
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

/** Marks the shell with the current screen (the harbour hides the reel controls). */
export function setScene(s) { el.shell.dataset.scene = s; }

export function setMute(muted) {
  el.mute.setAttribute('aria-pressed', muted ? 'true' : 'false');
  el.mute.setAttribute('aria-label', muted ? '소리 켜기' : '소리 끄기');
  el.mute.classList.toggle('off', muted);
}

// ---------- gear rail ----------
let cdMul = 1;
export function renderGear(loadout) {
  el.gear.innerHTML = railGearHTML(loadout);
  el.gear._lo = loadout;
  for (const k of [...last.keys()]) if (k.startsWith('g')) last.delete(k);
}

export function renderPassives(loadout) {
  el.passives.innerHTML = badgesHTML(loadout);
  el.passives._lo = loadout;
}

/** Cooldown sweep (clockwise shadow that shrinks) plus whole seconds left; a pixel flash when ready. */
function updateGear(engine, t, fighting) {
  const btns = el.gear.children, lo = el.gear._lo;
  if (engine) cdMul = engine.cdMul || 1;
  for (let i = 0; i < btns.length; i++) {
    const p = fighting && engine ? engine.cooldown(i, t) : 0;
    const v = p > 0 ? p.toFixed(3) : '0';
    const k = 'g' + i;
    if (last.get(k) === v) continue;
    const was = last.get(k);
    last.set(k, v);
    const b = btns[i], buff = lo && lo.active[i];
    b.style.setProperty('--p', v);
    b.classList.toggle('cooling', p > 0);
    const n = b.querySelector('.cdn');
    if (n) n.textContent = p > 0 && buff ? String(Math.ceil(p * (buff.cd || 0) * cdMul)) : '';
    if (p === 0 && was && was !== '0' && fighting) {
      b.classList.remove('ready'); void b.offsetWidth; b.classList.add('ready');
    }
  }
}

/** Mirrors the rail to the left edge (and the gauge to the right). */
export function setLefty(on) { el.shell.classList.toggle('lefty', !!on); }

/** Reel state for CSS and tests. */
export function setReeling(on) { el.shell.dataset.reel = on ? '1' : '0'; }

/** First-time "바다를 누르고 있으면 감기" hint over the sea. */
export function setHint(on) { el.hint.classList.toggle('on', !!on); }

// ---------- gear detail popover ----------
/** Opens the popover for active slot (kind 'g') or passive slot ('p'). Returns false if empty. */
export function openPop(kind, i) {
  const lo = (kind === 'p' ? el.passives : el.gear)._lo;
  const b = lo && (kind === 'p' ? lo.passive : lo.active)[i];
  if (!b) return false;
  el.pop.innerHTML = popHTML(b);
  el.pop.dataset.for = kind + i;
  el.pop.hidden = false;
  return true;
}
export function closePop() { if (!el.pop.hidden) { el.pop.hidden = true; el.pop.innerHTML = ''; delete el.pop.dataset.for; } }
export const popOpen = () => !el.pop.hidden;

// ---------- gauge band, countdown ----------
/** Draws the green band [lo,hi] (percent, bottom = slack, top = snap) from zone data,
 *  and the golden zone [glo,ghi] as a gold strip inside it, when the engine has one. */
export function setBand(lo, hi, gold = null) {
  el.gslack.style.height = lo + '%';
  el.gband.style.bottom = lo + '%'; el.gband.style.height = (hi - lo) + '%';
  el.gdanger.style.bottom = hi + '%';
  const g = goldOf(gold);
  el.ggold.hidden = !g;
  if (g) {
    el.ggold.style.bottom = g[0] + '%'; el.ggold.style.height = (g[1] - g[0]) + '%';
    el.glabel.style.bottom = ((g[0] + g[1]) / 2) + '%';
  }
}

/** A valid [lo, hi] golden zone (0..100, lo < hi) or null. */
export function goldOf(g) {
  if (!Array.isArray(g) || g.length < 2) return null;
  const lo = Number(g[0]), hi = Number(g[1]);
  return isFinite(lo) && isFinite(hi) && hi > lo ? [Math.max(0, lo), Math.min(100, hi)] : null;
}

export function setCountdown(n) {
  el.count.textContent = n ? String(n) : '';
  el.count.classList.toggle('on', !!n);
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
  put(el.knob, 'bottom', Math.min(100, F.T).toFixed(1) + '%', 'style');
  put(el.gauge, 'aria-valuenow', String(Math.round(Math.min(100, F.T))), 'attr');
  el.gauge.classList.toggle('hot', fighting && (F.T > F.tol.hi || F.T < F.tol.lo));
  el.gauge.classList.toggle('flash', fighting && F.fs === 'tell');
  const gv = fighting ? gimView(F) : null; // boss gimmicks: ink/ram hide the needle, hypnosis flips the controls
  el.gauge.classList.toggle('blind', !!(gv && gv.hideGauge));
  el.shell.classList.toggle('invert', !!(gv && gv.invert));
  const lim = slackLimit(F), sf = fighting && F.slack > 0.8 ? Math.min(1, (F.slack - 0.8) / (lim - 0.8)) : 0;
  put(el.ring, '--s', sf.toFixed(3), 'style');
  el.ring.classList.toggle('on', sf > 0);
  updateGear(engine, F.t, fighting);
  let fx = '';
  if (engine && fighting) {
    const tm = engine.timers(F.t);
    fx = Object.keys(TIMER_TEXT).filter(k => tm[k] > 0).map(k => `${TIMER_TEXT[k]} ${tm[k].toFixed(1)}초`).join(' · ');
  }
  put(el.fx, 'fx', fx);
  const bite = F.stage === 'bite';
  put(el.shell, 'stage', bite ? 'bite' : 'fight', 'attr-stage');
  const [txt, cls] = fighting && !bite ? banner(F) : ['', ''];
  put(el.tell, 'text', txt);
  put(el.tell, 'cls', 'tell' + (txt ? ' on ' + cls : ''), 'class');
  // golden zone: the gauge glows gold and a "골든존 ×2" tag shows next to it
  const gold = fighting && !bite && !!F.inGold && !(gv && gv.hideGauge);
  el.gauge.classList.toggle('ingold', gold);
  el.glabel.classList.toggle('on', gold);
  const combo = F.combo | 0;
  put(el.combo, 'combo', fighting && combo >= 2 ? `콤보 ×${combo}` : '');
  // hook set: wait for the bite, then a strong "now" flash
  const now = bite && typeof F.biteT === 'number' && F.biteT >= 0;
  put(el.bite, 'text', fighting && bite ? (now ? '지금! 탭!' : '입질 기다리는 중…') : '');
  put(el.bite, 'cls', 'bite' + (fighting && bite ? (now ? ' on now' : ' on') : ''), 'class');
}

/** One status line at a time, most urgent first. */
function banner(F) {
  const m = F.mods || {};
  const dive = F.move === 'dive';
  if (F.banner) return F.banner; // boss gimmick warning / action / phase change
  if (F.stunT > 0) return ['기절! 지금 감으세요', 'stun'];
  if (F.capped && F.practice && F.hold) return ['너무 세요! 손을 떼세요', 'warn'];
  // a dive adds distance but barely any tension: the answer is to keep reeling
  if (F.fs === 'tell') return dive ? ['▼ 잠수 예고! 곧 감으세요', 'dive'] : [F.chain > 0 ? '또 돌진한다! 손을 떼세요' : '꼬리를 튼다! 손을 떼세요', 'warn'];
  if (F.fs === 'dash') return dive ? ['▼▼ 잠수! 계속 감으세요', 'dive'] : ['돌진 중!', 'warn'];
  if (F.twitch) return ['움찔! 곧 당긴다', 'warn'];
  if (F.T < F.tol.lo && F.slack > 0.8) return ['줄이 느슨해요! 감으세요', 'warn'];
  if (m.frozen) return ['먹물! 물고기가 멈췄다', 'go'];
  if (F.sta <= 0) return ['지쳤다! 지금 감으세요', 'go'];
  if (F.fs === 'rest') return ['쉬는 중, 감을 기회', 'go'];
  return ['', ''];
}

/** HUD outside fights: no fish card, idle gauge. */
export function idleHUD() {
  el.hud.hidden = true;
  put(el.tell, 'text', '');
  put(el.tell, 'cls', 'tell', 'class');
  put(el.knob, 'bottom', '30%', 'style');
  el.gauge.classList.remove('hot', 'flash', 'blind', 'ingold');
  el.glabel.classList.remove('on');
  put(el.combo, 'combo', '');
  put(el.bite, 'text', '');
  put(el.bite, 'cls', 'bite', 'class');
  put(el.shell, 'stage', 'none', 'attr-stage');
  el.shell.classList.remove('invert');
  el.ring.classList.remove('on');
  updateGear(null, 0, false);
}

// ---------- fish icons ----------
let spritesP = null;
/** Loads render/sprites.js once; resolves to null if it is missing or broken. */
function loadSprites() {
  if (!spritesP) {
    spritesP = import('./render/sprites.js')
      .then(m => (m && typeof m.fishIcon === 'function' && typeof m.fishSprite === 'function' ? m : null))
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

/** Canvas markup for a fish icon; paintIcons() fills it in after insertion.
 *  crisp: whole-number pixel scale; 'fitw' also resizes the canvas to the largest scale that fits its parent's width. */
export function iconHTML(fish, w, h, dark, cls = '', crisp = false) {
  return `<canvas class="${esc(cls)}" data-fish="${esc(fish.id)}" data-dark="${dark ? 1 : 0}"${crisp ? ' data-crisp="1"' : ''}${crisp === 'fitw' ? ' data-fit="w"' : ''} width="${w * 2}" height="${h * 2}" style="width:${w}px;height:${h}px" aria-hidden="true"></canvas>`;
}

const DARK = '#06161d';

/** Large sprite at a whole-number scale of CSS pixels, sized for the screen's DPR. */
function paintCrisp(c, sp) {
  if (!sp || !sp.box) return false;
  const b = sp.box;
  if (c.dataset.fit === 'w') { // boss intro: biggest whole-number scale for the card width, height kept to about a third of the screen
    const aw = (c.parentElement && c.parentElement.clientWidth) || 240, ah = Math.max(b.h, Math.floor((window.innerHeight || 640) * .34));
    const k = Math.max(1, Math.floor(Math.min(aw / b.w, ah / b.h)));
    c.style.width = b.w * k + 'px'; c.style.height = b.h * k + 'px';
  }
  const cw = c.clientWidth || parseFloat(c.style.width), ch = c.clientHeight || parseFloat(c.style.height);
  const k = Math.max(1, Math.floor(Math.min(cw / b.w, ch / b.h))), dpr = Math.max(1, Math.round(window.devicePixelRatio || 1));
  c.width = Math.round(cw * dpr); c.height = Math.round(ch * dpr);
  const ctx = c.getContext('2d'), s = k * dpr, w = b.w * s, h = b.h * s;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, c.width, c.height);
  ctx.drawImage(sp, b.x, b.y, b.w, b.h, Math.floor((c.width - w) / 2), Math.floor((c.height - h) / 2), w, h);
  return true;
}

/** Paints every canvas[data-fish] under root. Uses sprites.js when present. */
export async function paintIcons(root, byId) {
  const list = [...root.querySelectorAll('canvas[data-fish]')];
  if (!list.length) return;
  const mod = await loadSprites();
  for (const c of list) {
    const f = byId.get(c.dataset.fish);
    if (!f) continue;
    const dark = c.dataset.dark === '1';
    if (mod && c.dataset.crisp === '1' && paintCrisp(c, mod.fishSprite(f))) continue;
    const ctx = c.getContext('2d'), w = c.width, h = c.height;
    ctx.clearRect(0, 0, w, h);
    let drawn = false;
    if (mod) {
      try {
        // Draw the sprite's own box at a whole-number device-pixel scale so pixels stay crisp;
        // only sprites larger than the slot are scaled down (smoothly, never to a blurry fraction above 1).
        const sp = mod.fishSprite(f), b = sp && sp.box;
        if (b && b.w && b.h) {
          const fit = Math.min(w / b.w, h / b.h), k = fit >= 1 ? Math.floor(fit) : fit;
          const dw = Math.round(b.w * k), dh = Math.round(b.h * k);
          ctx.imageSmoothingEnabled = fit < 1;
          ctx.drawImage(sp, b.x, b.y, b.w, b.h, Math.floor((w - dw) / 2), Math.floor((h - dh) / 2), dw, dh);
          drawn = true;
        }
      } catch { drawn = false; }
    }
    if (mod && !drawn) {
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
