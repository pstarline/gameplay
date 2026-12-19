// Arena renderer: uses the ART API when present (drawArena, drawFoe, drawHands, vfx, has) and falls
// back to readable placeholder shapes. Any art call that throws is disabled for the rest of the game,
// so missing or broken art can never crash a frame.
import { ARENA, THEMES } from '../contract.js';

const CX = ARENA.x + ARENA.w / 2;
const FOOT_Y = ARENA.y + 164; // keeps a 125 px foe clear of the UI intent icon (y 23–57)
const CAM_Y = ARENA.y + ARENA.h - 14;
const STAFF = { x: CX + 46, y: ARENA.y + ARENA.h - 30 };
const FOE_HANDS_Y = FOOT_Y - 70;
const GLYPH = { strike: '○', heavy: '○', missile: 'V', volley: 'V', channel: '—', guard: 'ρ', curse: '!', feint: '○' };
const KIND_COLOR = { strike: '#ff6a4a', heavy: '#ff2a2a', missile: '#6ab8ff', volley: '#6ab8ff', channel: '#c07aff', guard: '#e8d27a', curse: '#3a3a5a' };
const FOE_COLOR = { fire: '#a8432a', ice: '#5a8eb0', water: '#2e5ea8', wind: '#5aa08a', earth: '#7a5a3a', lightning: '#a8902a', light: '#c8b88a', shadow: '#4a3a6a', nature: '#3a7a3a', arcane: '#8a3a8a' };

/** Call art[fn](...args) safely; returns true when art drew. */
function tryArt(G, fn, args) {
  const a = G.art;
  if (!a || G.artOff[fn] || typeof a[fn] !== 'function') return false;
  try { a[fn](...args); return true; } catch (e) { G.artOff[fn] = true; return false; }
}

function vfxFor(G, key) {
  const a = G.art;
  if (!a || G.artOff.vfx || typeof a.vfx !== 'function') return null;
  try {
    if (typeof a.has === 'function' && !a.has(key) && !a.has('vfx.' + key)) return null;
    const v = a.vfx(key);
    return v && typeof v.draw === 'function' ? v : null;
  } catch (e) { G.artOff.vfx = true; return null; }
}

function drawVfx(G, ctx, key, fx, t) {
  const v = vfxFor(G, key);
  if (!v) return false;
  try { v.draw(ctx, fx, t); return true; } catch (e) { G.artOff.vfx = true; return false; }
}

function backdrop(ctx, floor) {
  const theme = THEMES[floor] || 'crypt';
  const sky = { crypt: '#1c1826', library: '#241a14', tower: '#121a2e' }[theme];
  const ground = { crypt: '#2c2834', library: '#3a2a1c', tower: '#1e2a44' }[theme];
  ctx.fillStyle = sky; ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h);
  ctx.fillStyle = ground; ctx.fillRect(ARENA.x, FOOT_Y - 10, ARENA.w, ARENA.y + ARENA.h - FOOT_Y + 10);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'; ctx.lineWidth = 1;
  for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(CX + i * 8, FOOT_Y - 10); ctx.lineTo(CX + i * 60, ARENA.y + ARENA.h); ctx.stroke(); }
}

function placeholderFoe(G, ctx, e, t) {
  const col = FOE_COLOR[G.foe.el] || '#777';
  const h = G.foe.boss ? 120 : 100, w = G.foe.boss ? 70 : 52;
  const shake = e.anim === 'stagger' ? Math.sin(t * 40) * 2 : 0;
  const x = CX - w / 2 + shake, y = FOOT_Y - h;
  ctx.save();
  if (e.anim === 'die') ctx.globalAlpha = 0.35;
  ctx.fillStyle = e.anim === 'hurt' ? '#ffffff' : col;
  ctx.fillRect(x, y + 24, w, h - 24);
  ctx.beginPath(); ctx.arc(CX + shake, y + 14, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffe14a'; ctx.fillRect(CX - 7 + shake, y + 10, 4, 3); ctx.fillRect(CX + 3 + shake, y + 10, 4, 3);
  const a = e.anim;
  ctx.strokeStyle = '#ddd'; ctx.lineWidth = 3;
  if (a === 'tell.strike' || a === 'tell.heavy') {
    ctx.strokeStyle = KIND_COLOR[a.slice(5)];
    ctx.beginPath(); ctx.moveTo(x + w, y + 40); ctx.lineTo(x + w + 18, y - (a === 'tell.heavy' ? 26 : 10)); ctx.stroke();
  } else if (a === 'tell.missile' || a === 'tell.volley') {
    ctx.fillStyle = KIND_COLOR.missile;
    const n = a === 'tell.volley' ? 3 : 1;
    for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.arc(CX - 10 * (n - 1) + 20 * i, FOE_HANDS_Y, 5 + Math.sin(t * 12) * 1.5, 0, Math.PI * 2); ctx.fill(); }
  } else if (a === 'tell.channel') {
    ctx.strokeStyle = KIND_COLOR.channel; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(CX, y + h / 2, w * 0.9 + Math.sin(t * 6) * 2, 0, Math.PI * 2); ctx.stroke();
  } else if (a === 'guard') {
    ctx.fillStyle = e.guard ? '#e8d27a' : 'rgba(232,210,122,0.5)';
    ctx.fillRect(CX - 20, y + 34, 40, 46);
  } else if (a === 'stagger') {
    ctx.fillStyle = '#ffe14a';
    for (let i = 0; i < 3; i++) { const an = t * 5 + i * 2.1; ctx.fillRect(CX + Math.cos(an) * 16 - 1, y - 6 + Math.sin(an) * 4, 3, 3); }
  } else if (a === 'tell.curse') {
    ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(CX, FOE_HANDS_Y, 8, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function telegraph(G, ctx, e, t) {
  const it = e.intent;
  if (!it) return;
  if (G.settings && G.settings.uiHud) return; // the UI HUD draws intent, countdown and channel bar
  const col = KIND_COLOR[it.kind] || '#fff';
  // wind-up bar under the foe (time to impact)
  const tellFrac = Math.min(1, it.t / Math.max(0.01, it.tell));
  ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(CX - 30, FOOT_Y + 4, 60, 4);
  ctx.fillStyle = col; ctx.fillRect(CX - 30, FOOT_Y + 4, 60 * tellFrac, 4);
  if (e.channel != null) {
    const y = FOOT_Y - 132;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(CX - 40, y, 80, 6);
    ctx.fillStyle = 'rgba(255,225,74,0.35)'; ctx.fillRect(CX - 40 + 80 * 0.7, y, 80 * 0.3, 6);
    ctx.fillStyle = KIND_COLOR.channel; ctx.fillRect(CX - 40, y, 80 * e.channel, 6);
  }
  if (G.state.showIntent) {
    const y = FOOT_Y - 144 + Math.sin(t * 6) * 1.5;
    ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(CX - 9, y - 9, 18, 16);
    ctx.fillStyle = col; ctx.font = '10px Galmuri11, monospace'; ctx.textAlign = 'center';
    ctx.fillText(GLYPH[it.kind] || '?', CX, y + 3);
  }
}

function missiles(G, ctx, t) {
  for (const m of G.state.missiles) {
    if (m.t < 0) continue;
    const z = m.z, x = CX + m.x * (1 - z) * 0.5, y = FOE_HANDS_Y + (CAM_Y - 40 - FOE_HANDS_Y) * z;
    const fx = { x, y, z, scale: 0.4 + 1.6 * z, life: z };
    if (drawVfx(G, ctx, `foe.missile.${m.el}`, fx, t)) continue;
    const r = 2 + 14 * z;
    ctx.fillStyle = 'rgba(106,184,255,0.35)'; ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#cfe8ff'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}

function playerFx(G, ctx, t) {
  const p = G.state.player, el = G.state.element;
  const color = (G.data.elements && G.data.elements[el] && G.data.elements[el].color) || '#fff';
  for (const v of G.vis) {
    const k = Math.min(1, v.t / v.life);
    if (v.role === 'attack' || v.role === 'burst' || v.role === 'break' || v.role === 'interrupt' || v.role === 'ult' || v.role === 'curse') {
      const x = STAFF.x + (CX - STAFF.x) * k, y = STAFF.y + (FOOT_Y - 60 - STAFF.y) * k;
      if (drawVfx(G, ctx, v.key, { x: STAFF.x, y: STAFF.y, tx: CX, ty: FOOT_Y - 60, z: 1 - k, life: k }, t)) continue;
      ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, v.role === 'ult' ? 10 : 4 + 3 * (1 - k), 0, Math.PI * 2); ctx.fill();
    }
  }
  if (p.shield && !drawVfx(G, ctx, `${el}.ward`, { x: CX, y: CAM_Y - 30, z: 1, life: p.shield.age }, t)) {
    ctx.save(); ctx.globalAlpha = p.shield.parry > 0 ? 0.7 : 0.4;
    ctx.strokeStyle = color; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(CX, CAM_Y + 30, 80, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke();
    ctx.restore();
  }
  if (p.reflect && !drawVfx(G, ctx, `${el}.reflect`, { x: CX, y: CAM_Y - 30, z: 1, life: p.reflect.age }, t)) {
    ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#e8f6ff';
    ctx.fillRect(CX - 50, CAM_Y - 44, 100, 3); ctx.restore();
  }
}

function placeholderHands(G, ctx, t) {
  const el = G.state.element;
  const color = (G.data.elements && G.data.elements[el] && G.data.elements[el].color) || '#fff';
  const bob = Math.sin(t * 2) * 1.5 + (G.hands.anim === 'cast' ? -6 : 0);
  ctx.fillStyle = '#e0b48a';
  ctx.fillRect(ARENA.x + 30, ARENA.y + ARENA.h - 18 + bob, 22, 18);
  ctx.fillRect(STAFF.x - 8, STAFF.y + 12 + bob, 20, 18);
  ctx.strokeStyle = '#7a5a3a'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(STAFF.x + 2, ARENA.y + ARENA.h + bob); ctx.lineTo(STAFF.x, STAFF.y + bob); ctx.stroke();
  ctx.fillStyle = color; ctx.beginPath(); ctx.arc(STAFF.x, STAFF.y - 4 + bob, 5, 0, Math.PI * 2); ctx.fill();
}

// Curse: dark-violet motes orbiting the foe and drifting up, so a landed 소용돌이 인장 is plain to see.
function curseAura(ctx, t) {
  if (typeof ctx.fillRect !== 'function') return;
  const cy = FOOT_Y - 62;
  ctx.save();
  for (let i = 0; i < 14; i++) {
    const a = t * 1.6 + (i * Math.PI * 2) / 14, r = 46 + Math.sin(t * 3 + i) * 6;
    const x = Math.round(CX + Math.cos(a) * r), y = Math.round(cy + Math.sin(a) * r * 0.55 - ((t * 18 + i * 7) % 22));
    ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 5 + i);
    ctx.fillStyle = i % 3 ? '#8a3ad0' : '#d890ff';
    ctx.fillRect(x, y, i % 4 ? 2 : 3, i % 4 ? 2 : 3);
  }
  ctx.restore();
}

function texts(G, ctx) {
  ctx.textAlign = 'center'; ctx.font = '10px Galmuri11, monospace';
  for (const f of G.fx) {
    const k = f.t / f.life;
    ctx.globalAlpha = 1 - k * k;
    ctx.fillStyle = f.color || '#fff';
    ctx.fillText(f.text, CX + f.x, FOOT_Y - 80 + f.y - 18 * k);
  }
  ctx.globalAlpha = 1;
}

export function renderArena(G, ctx) {
  if (!ctx) return;
  const st = G.state, e = st.enemy, t = st.time;
  ctx.save();
  if (typeof ctx.beginPath === 'function' && typeof ctx.rect === 'function' && typeof ctx.clip === 'function') {
    ctx.beginPath(); ctx.rect(ARENA.x, ARENA.y, ARENA.w, ARENA.h); ctx.clip();
  }
  if (!tryArt(G, 'drawArena', [ctx, THEMES[st.floor] || 'crypt', t, ARENA])) backdrop(ctx, st.floor);
  if (e) {
    // art wants t = seconds since the current anim began (die / phase / tell progress), on a real-time clock
    if (e.anim !== G.animName || e.id !== G.animFoe) { G.animName = e.anim; G.animFoe = e.id; G.animStart = G.clock; }
    const at = G.clock - G.animStart;
    const it = e.intent;
    const opts = {
      // 움직임 줄이기 also promises less flashing: no full-white hit flash (art keeps its own brief one)
      flash: e.anim === 'hurt' && !(G.settings && G.settings.reduceMotion), shake: e.staggered > 0 ? 2 : 0,
      tint: e.vulnerable > 0 ? '#ff8a8a' : e.statuses.some((s) => s.id === 'curse') ? '#b47aff' : undefined,
      phase: e.phase, p: it ? Math.min(1, it.t / Math.max(0.01, it.tell)) : undefined,
    };
    if (!tryArt(G, 'drawFoe', [ctx, e.id, e.anim, at, CX, FOOT_Y, opts])) placeholderFoe(G, ctx, e, t);
    // status overlays (curse skulls, burn flames, …) on the foe's body
    for (const s of e.statuses) tryArt(G, 'drawStatus', [ctx, s.id, CX, FOOT_Y - 20, t, 90]);
    if (e.statuses.some((s) => s.id === 'curse')) curseAura(ctx, t);
    telegraph(G, ctx, e, t);
  }
  missiles(G, ctx, t);
  playerFx(G, ctx, t);
  if (!tryArt(G, 'drawHands', [ctx, st.element, G.hands.anim, t, ARENA])) placeholderHands(G, ctx, t);
  if (!(G.settings && G.settings.uiHud)) texts(G, ctx);
  ctx.restore();
}
