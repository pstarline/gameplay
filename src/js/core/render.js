// World renderer (logical 384×216): tiles, ground effects, telegraphs, y-sorted sprites, VFX, particles,
// numbers, then screen-space fog and hurt flash. Never throws on missing art (coloured placeholders).
import { VIEW_W, VIEW_H, TILE } from '../legacy-contract.js';
import { renderOffsetX, renderOffsetY } from './camera.js';
import { tileId, decoId } from './rooms.js';
import { playerAnim } from './player.js';
import { activeStatuses } from './statuses.js';
import { drawNumbers, drawParticles, drawGlows, drawTelegraphs, drawPortals, drawFog, drawEdgeFlash, drawHpBar } from './render-fx.js';
import { elColor } from './util.js';

const TILE_COL = { wall: '#3a3448', wallTop: '#4c4560', pillar: '#5a5070', door: '#7a4a2a', doorOpen: '#2a1a10' };
const sprOpts = { flip: false, flash: 0, tint: null, alpha: 1, scale: 1, shadow: true };
const S = { x: 0, y: 0, angle: 0, len: 0, radius: 0, life: 1, age: 0, seed: 0, x2: undefined, y2: undefined, width: 0, armed: false, a: null, b: null, color: null };
const drawList = [];
const stTmp = [];
const sizeCache = new Map();
const vfxCache = new Map();
const bySortY = (a, b) => a.y - b.y;

function vfx(art, key) {
  let v = vfxCache.get(key);
  if (v === undefined) {
    v = null;
    try { v = art && art.vfx ? art.vfx(key) : null; } catch (err) { v = null; }
    vfxCache.set(key, v);
  }
  return v;
}

function drawVfx(G, ctx, key, fx) {
  const v = vfx(G.art, key);
  if (v && v.draw) { try { v.draw(ctx, fx, G.rtime); return; } catch (err) { /* fall through */ } }
  // primitive fallback
  ctx.globalAlpha = 0.7 * (1 - Math.min(1, fx.age / (fx.life || 1)));
  ctx.strokeStyle = fx.color || '#fff';
  ctx.beginPath();
  if (fx.x2 !== undefined) { ctx.moveTo(fx.x, fx.y); ctx.lineTo(fx.x2, fx.y2); } else ctx.arc(fx.x, fx.y, Math.max(1, fx.radius || 4), 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function spriteH(art, id, fallback) {
  let s = sizeCache.get(id);
  if (s === undefined) {
    s = fallback;
    try { if (art && art.has && art.has(id) && art.spriteSize) s = art.spriteSize(id).h || fallback; } catch (err) { s = fallback; }
    sizeCache.set(id, s);
  }
  return s;
}

/** Seconds since the entity's current anim started (art plays one-shot anims from t = 0). */
function animTime(G, d, anim) {
  if (d._anim !== anim) { d._anim = anim; d._animT0 = G.rtime; }
  return G.rtime - d._animT0;
}

function sprite(G, ctx, id, anim, t, x, y, r, color) {
  const art = G.art;
  if (art && art.has && art.has(id)) { art.drawSprite(ctx, id, anim, t, Math.round(x), Math.round(y), sprOpts); return; }
  shadow(ctx, x, y, r);
  const w = Math.max(4, r * 2), h = Math.round(w * 1.2);
  ctx.globalAlpha = sprOpts.alpha;
  ctx.fillStyle = sprOpts.flash > 0 ? '#ffffff' : sprOpts.tint || color || '#c0c';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y - h), w, h);
  ctx.fillStyle = '#000';
  ctx.fillRect(Math.round(x + (sprOpts.flip ? -w / 4 - 1 : w / 4 - 1)), Math.round(y - h * 0.75), 2, 2);
  ctx.globalAlpha = 1;
}

function shadow(ctx, x, y, r) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.fillRect(Math.round(x - r), Math.round(y - 1), Math.round(r * 2), 2);
}

function resetOpts() { sprOpts.flip = false; sprOpts.flash = 0; sprOpts.tint = null; sprOpts.alpha = 1; sprOpts.scale = 1; sprOpts.shadow = true; }

// Static tile layer cache: the whole room is drawn once into an offscreen canvas (re-drawn when the room
// or its doors change); each frame is then a single drawImage. Falls back to per-tile drawing without a canvas.
const tileCache = { canvas: null, ver: -1, room: null, theme: '', ok: true };

function makeCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  if (typeof document !== 'undefined' && document.createElement) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  return null;
}

function cachedTiles(G) {
  const w = G.world;
  if (tileCache.canvas && tileCache.ver === w.tilesVersion && tileCache.room === w.room && tileCache.theme === w.theme) return tileCache.canvas;
  if (!tileCache.ok || !G.art) return null;
  let c = tileCache.canvas;
  const W = w.w * TILE, H = w.h * TILE;
  if (!c || c.width < W || c.height < H) { c = makeCanvas(Math.max(W, 640), Math.max(H, 384)); if (!c) { tileCache.ok = false; return null; } }
  const cx = c.getContext('2d');
  if (!cx) { tileCache.ok = false; return null; }
  cx.clearRect(0, 0, c.width, c.height);
  cx.imageSmoothingEnabled = false;
  drawTileRange(G, cx, 0, 0, w.w - 1, w.h - 1);
  tileCache.canvas = c; tileCache.ver = w.tilesVersion; tileCache.room = w.room; tileCache.theme = w.theme;
  return c;
}

function drawTileRange(G, ctx, tx0, ty0, tx1, ty1) {
  const w = G.world, art = G.art, room = w.room;
  for (let ty = ty0; ty <= ty1; ty++) {
    for (let tx = tx0; tx <= tx1; tx++) {
      const id = tileId(room, tx, ty), x = tx * TILE, y = ty * TILE;
      if (art && art.drawTile) {
        if (id === 'pillar' || id === 'door' || id === 'doorOpen') art.drawTile(ctx, w.theme, 'floor0', x, y);
        art.drawTile(ctx, w.theme, id, x, y);
        const d = decoId(room, tx, ty);
        if (d) art.drawTile(ctx, w.theme, d, x, y);
      } else {
        ctx.fillStyle = TILE_COL[id] || ((tx + ty) & 1 ? '#22202c' : '#262330');
        ctx.fillRect(x, y, TILE, TILE);
      }
    }
  }
}

function drawTiles(G, ctx) {
  const w = G.world, cam = w.camera;
  const cache = cachedTiles(G);
  if (cache) ctx.drawImage(cache, 0, 0);
  else {
    const tx0 = Math.max(0, Math.floor(cam.x / TILE) - 1), ty0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const tx1 = Math.min(w.w - 1, Math.ceil((cam.x + VIEW_W) / TILE)), ty1 = Math.min(w.h - 1, Math.ceil((cam.y + VIEW_H) / TILE));
    drawTileRange(G, ctx, tx0, ty0, tx1, ty1);
  }
  // open exit beacon
  if (!w.doorsLocked && w.exit && G.mode !== 'practice') {
    const ex = (w.exit.tx + 0.5) * TILE, ey = (w.exit.ty + 0.5) * TILE, b = Math.sin(G.rtime * 6) * 2;
    ctx.fillStyle = '#ffe86a';
    ctx.fillRect(Math.round(ex - 12 + b), Math.round(ey - 1), 4, 2);
    ctx.fillRect(Math.round(ex - 10 + b), Math.round(ey - 3), 2, 6);
  }
}

function drawZones(G, ctx) {
  const zs = G.world.zones;
  for (let i = 0; i < zs.length; i++) {
    const z = zs[i];
    S.x = z.x; S.y = z.y; S.radius = z.radius || 8; S.life = z.life; S.age = z.age; S.seed = z.seed;
    S.x2 = z.x2; S.y2 = z.y2; S.width = z.width || 0; S.armed = !!z.armed; S.angle = 0; S.len = 0;
    S.a = S.b = null; S.color = elColor(G, z.el);
    if (z.x2 !== undefined) { S.angle = Math.atan2(z.y2 - z.y, z.x2 - z.x); S.len = Math.hypot(z.x2 - z.x, z.y2 - z.y); }
    drawVfx(G, ctx, z.vfx, S);
  }
  const ob = G.world.obstacles;
  for (let i = 0; i < ob.length; i++) {
    const o = ob[i]; if (o.type !== 'barrier') continue;
    S.x = o.x; S.y = o.y; S.radius = o.r; S.life = o.life; S.age = o.age; S.seed = o.seed; S.x2 = S.y2 = undefined;
    S.angle = 0; S.len = 0; S.color = elColor(G, o.el); S.armed = false;
    drawVfx(G, ctx, o.vfx, S);
  }
}

function collectSprites(G) {
  const w = G.world;
  drawList.length = 0;
  if (w.chest) drawList.push(w.chest);
  for (let i = 0; i < w.obstacles.length; i++) if (w.obstacles[i].type === 'rock') drawList.push(w.obstacles[i]);
  for (let i = 0; i < w.corpses.length; i++) drawList.push(w.corpses[i]);
  for (let i = 0; i < w.allies.length; i++) drawList.push(w.allies[i]);
  for (let i = 0; i < w.enemies.length; i++) drawList.push(w.enemies[i]);
  drawList.push(w.player);
  drawList.sort(bySortY);
}

function drawEnemy(G, ctx, e) {
  resetOpts();
  sprOpts.flip = e.flip; sprOpts.flash = e.flash > 0 ? 1 : 0;
  const frozen = e.st && e.st.freeze && e.st.freeze.on;
  if (frozen) sprOpts.tint = '#9fe8ff';
  else if (e.shielded) sprOpts.tint = '#bfe8ff';
  const anim = e.tele ? 'tell' : e.dash || e.atkT > 0 ? 'attack' : e.hurtT > 0 ? 'hurt' : e.moving ? 'walk' : 'idle';
  let x = e.x;
  if (e.tele) x += Math.sin(G.rtime * 60) * 0.8; // wind-up shiver
  const at = animTime(G, e, anim);
  sprite(G, ctx, e.sprite, anim, frozen ? e._frozenT || (e._frozenT = at) : (e._frozenT = 0, at), x, e.y, e.r, elColor(G, e.element));
  const h = spriteH(G.art, e.sprite, e.r * 2.4);
  if (e.shielded) {
    ctx.strokeStyle = '#bfe8ff'; ctx.globalAlpha = 0.5 + 0.3 * Math.sin(G.rtime * 5);
    ctx.beginPath(); ctx.arc(e.x, e.y - h / 2, Math.max(h, e.r * 2) * 0.7, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
  }
  if (e.hp < e.maxHp && !e.boss) drawHpBar(ctx, e.x, e.y - h - 4, Math.max(10, e.r * 2), e.hp / e.maxHp, false);
  activeStatuses(e, stTmp);
  if (stTmp.length && G.art && G.art.drawStatus) {
    for (let k = 0; k < stTmp.length; k++) G.art.drawStatus(ctx, stTmp[k], Math.round(e.x - (stTmp.length - 1) * 4 + k * 8), Math.round(e.y), G.rtime, h);
  }
}

function drawPlayer(G, ctx, p) {
  resetOpts();
  sprOpts.flip = p.flip; sprOpts.flash = p.flash > 0 ? 1 : 0;
  if (p.iframes > 0 && p.dodgeT <= 0) sprOpts.alpha = (G.rtime * 20 | 0) & 1 ? 0.45 : 1;
  const anim = playerAnim(p);
  sprite(G, ctx, p.sprite, anim, animTime(G, p, anim), p.x, p.y, 6, elColor(G, p.element));
}

export function renderGame(G, ctx) {
  const w = G.world, cam = w.camera, t = G.rtime;
  ctx.save();
  ctx.fillStyle = '#0c0a12';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(renderOffsetX(cam), renderOffsetY(cam));
  drawTiles(G, ctx);
  drawGlows(ctx, w.glows);
  drawZones(G, ctx);
  drawPortals(ctx, w.spawns, t);
  drawTelegraphs(ctx, w.enemies, t);
  collectSprites(G);
  for (let i = 0; i < drawList.length; i++) {
    const d = drawList[i];
    if (d.kind === 'enemy') drawEnemy(G, ctx, d);
    else if (d.kind === 'player') drawPlayer(G, ctx, d);
    else if (d.kind === 'ally') { resetOpts(); sprOpts.flip = d.flip; sprOpts.flash = d.flash > 0 ? 1 : 0; sprite(G, ctx, d.sprite, 'idle', d.age, d.x, d.y, d.r, elColor(G, d.el)); }
    else if (d.type === 'rock') { resetOpts(); sprOpts.alpha = d.life - d.age < 0.6 ? 0.5 : 1; sprite(G, ctx, d.sprite || 'rock', 'idle', d.age, d.x, d.y + d.r, d.r, '#8a6a40'); }
    else if (d.r != null && d.t != null) { resetOpts(); sprOpts.flip = d.flip; sprOpts.alpha = d.t < 0.35 ? 1 : 1 - (d.t - 0.35) / 0.15; sprite(G, ctx, d.sprite, 'die', d.t, d.x, d.y, d.r, '#888'); }
    else if (d.sprite) { resetOpts(); sprite(G, ctx, d.sprite, 'idle', t, d.x, d.y, 7, '#d0a040'); }
  }
  // projectiles
  const pr = w.projectiles;
  for (let i = 0; i < pr.length; i++) {
    const q = pr[i];
    S.x = q.x; S.y = q.y; S.angle = Math.atan2(q.vy, q.vx); S.radius = q.kind === 'pierce' ? (q.width || 6) / 2 : q.r + 1;
    S.len = q.len || 0; S.life = q.life; S.age = q.age; S.seed = q.seed; S.x2 = S.y2 = undefined; S.color = elColor(G, q.el); S.width = q.width;
    drawVfx(G, ctx, q.vfx, S);
  }
  // one-shot fx
  const F = w.fx.list;
  for (let i = 0; i < F.length; i++) {
    const f = F[i]; if (!f.active) continue;
    if (f.key === '!beam') {
      ctx.globalAlpha = 1 - f.age / f.life; ctx.strokeStyle = f.color || '#fff'; ctx.lineWidth = Math.max(1, f.width * (1 - f.age / f.life));
      ctx.beginPath(); ctx.moveTo(f.x, f.y); ctx.lineTo(f.x2, f.y2); ctx.stroke(); ctx.lineWidth = 1; ctx.globalAlpha = 1;
      continue;
    }
    drawVfx(G, ctx, f.key, f);
  }
  drawParticles(ctx, w.particles);
  drawNumbers(ctx, w.numbers);
  ctx.restore();
  drawFog(ctx, G.fog, t);
  drawEdgeFlash(ctx, G.juice);
}
