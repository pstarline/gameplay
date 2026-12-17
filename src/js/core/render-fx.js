// Primitive-drawn layers: telegraph zones, spawn portals, ground rune glows, particles, pixel damage
// numbers, ink fog and the hurt edge flash. Coordinates: world layers assume ctx is translated to world.
import { VIEW_W, VIEW_H } from '../legacy-contract.js';

// 3×5 pixel digits, row-major bits (MSB = top-left)
const DIGITS = [0x7b6f, 0x2c97, 0x73e7, 0x73cf, 0x5bc9, 0x79cf, 0x79ef, 0x7249, 0x7bef, 0x7bcf];

function drawDigits(ctx, str, x, y, s) {
  const w = str.length * 4 * s - s;
  let cx = Math.round(x - w / 2);
  for (let i = 0; i < str.length; i++) {
    const bits = DIGITS[str.charCodeAt(i) - 48];
    if (bits === undefined) { cx += 4 * s; continue; }
    for (let b = 0; b < 15; b++) {
      if (bits & (1 << (14 - b))) ctx.fillRect(cx + (b % 3) * s, Math.round(y) + ((b / 3) | 0) * s, s, s);
    }
    cx += 4 * s;
  }
}

const numStr = [];
for (let i = 0; i < 1000; i++) numStr.push(String(i));
function toStr(v) { v = Math.round(v); return v >= 0 && v < 1000 ? numStr[v] : String(v); }

export function drawNumbers(ctx, N) {
  for (let i = 0; i < N.list.length; i++) {
    const n = N.list[i]; if (!n.active) continue;
    const a = n.t > n.life * 0.6 ? 1 - (n.t - n.life * 0.6) / (n.life * 0.4) : 1;
    ctx.globalAlpha = Math.max(0, a);
    if (n.text) {
      ctx.font = n.crit ? 'bold 9px sans-serif' : '8px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#000'; ctx.fillText(n.text, Math.round(n.x) + 1, Math.round(n.y) + 1);
      ctx.fillStyle = n.color; ctx.fillText(n.text, Math.round(n.x), Math.round(n.y));
    } else {
      const s = n.crit ? 2 : 1, pop = n.t < 0.08 ? 1 : 0;
      const str = toStr(n.val);
      ctx.fillStyle = '#000'; drawDigits(ctx, str, n.x + 1, n.y + 1 - pop, s + 0);
      ctx.fillStyle = n.color; drawDigits(ctx, str, n.x, n.y - pop, s);
    }
  }
  ctx.globalAlpha = 1;
}

export function drawParticles(ctx, P) {
  let last = null;
  for (let i = 0; i < P.cap; i++) {
    if (P.age[i] >= P.life[i]) continue;
    const c = P.color[i];
    if (c !== last) { ctx.fillStyle = c; last = c; }
    const s = P.size[i];
    ctx.fillRect(Math.round(P.x[i] - s / 2), Math.round(P.y[i] - s / 2), s, s);
  }
}

export function drawGlows(ctx, Gl) {
  ctx.lineWidth = 2;
  for (let i = 0; i < Gl.list.length; i++) {
    const g = Gl.list[i]; if (!g.active) continue;
    ctx.globalAlpha = 0.55 * (1 - g.t / g.life);
    ctx.strokeStyle = g.color;
    ctx.beginPath();
    ctx.moveTo(g.pts[0], g.pts[1]);
    for (let k = 1; k < g.n; k++) ctx.lineTo(g.pts[k * 2], g.pts[k * 2 + 1]);
    ctx.stroke();
  }
  ctx.globalAlpha = 1; ctx.lineWidth = 1;
}

function zonePath(ctx, z, frac) {
  ctx.beginPath();
  if (z.type === 'circle') { ctx.arc(z.x, z.y, Math.max(0.5, z.r * frac), 0, Math.PI * 2); return; }
  const dx = z.x2 - z.x, dy = z.y2 - z.y, l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l * z.w / 2, ny = dx / l * z.w / 2;
  const ex = z.x + dx * frac, ey = z.y + dy * frac;
  ctx.moveTo(z.x + nx, z.y + ny); ctx.lineTo(ex + nx, ey + ny); ctx.lineTo(ex - nx, ey - ny); ctx.lineTo(z.x - nx, z.y - ny);
  ctx.closePath();
}

/** Red floor telegraphs: pulsing outline + fill growing toward the strike. */
export function drawTelegraphs(ctx, enemies, t) {
  for (let i = 0; i < enemies.length; i++) {
    const T = enemies[i].tele; if (!T) continue;
    const p = Math.min(1, T.t / T.dur);
    const pulse = 0.5 + 0.5 * Math.sin(t * 18);
    for (let k = 0; k < T.zones.length; k++) {
      const z = T.zones[k];
      ctx.globalAlpha = 0.16 + 0.1 * pulse;
      ctx.fillStyle = '#ff2a2a'; zonePath(ctx, z, 1); ctx.fill();
      ctx.globalAlpha = 0.25 + 0.3 * p;
      ctx.fillStyle = p > 0.8 ? '#ffd0d0' : '#ff4a3a'; zonePath(ctx, z, p); ctx.fill();
      ctx.globalAlpha = 0.6 + 0.4 * pulse;
      ctx.strokeStyle = '#ff3030'; zonePath(ctx, z, 1); ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

/** Spawn portals (0.8 s): swirling purple ring that closes in. */
export function drawPortals(ctx, spawns, t) {
  for (let i = 0; i < spawns.length; i++) {
    const s = spawns[i], p = Math.min(1, s.t / s.dur);
    ctx.globalAlpha = 0.35 + 0.4 * p;
    ctx.strokeStyle = s.boss ? '#ff60ff' : '#b070ff';
    ctx.beginPath(); ctx.arc(s.x, s.y - 2, (s.boss ? 22 : 9) * (1.4 - p * 0.6), 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#5a2a90';
    ctx.globalAlpha = 0.3 * p;
    ctx.beginPath(); ctx.arc(s.x, s.y - 2, (s.boss ? 18 : 7) * p, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#e0c0ff'; ctx.globalAlpha = 0.8;
    const a = t * 8 + i;
    ctx.fillRect(Math.round(s.x + Math.cos(a) * 8) - 1, Math.round(s.y - 2 + Math.sin(a) * 4) - 1, 2, 2);
  }
  ctx.globalAlpha = 1;
}

/** Ink fog over the draw area (screen space). */
export function drawFog(ctx, fog, t) {
  if (!fog) return;
  for (let i = 0; i < fog.length; i++) {
    const r = fog[i];
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = '#140a22';
    ctx.fillRect(Math.round(r.x), Math.round(r.y), Math.round(r.w), Math.round(r.h));
    ctx.fillStyle = '#2a1640';
    for (let k = 0; k < 6; k++) {
      const bx = r.x + ((k * 37 + Math.floor(t * 3)) % Math.max(1, r.w - 6)), by = r.y + ((k * 23) % Math.max(1, r.h - 6));
      ctx.fillRect(Math.round(bx), Math.round(by), 6, 4);
    }
  }
  ctx.globalAlpha = 1;
}

export function drawEdgeFlash(ctx, j) {
  if (j.edge <= 0) return;
  ctx.globalAlpha = Math.min(1, j.edge / 0.35) * 0.6;
  ctx.fillStyle = j.edgeColor;
  ctx.fillRect(0, 0, VIEW_W, 5); ctx.fillRect(0, VIEW_H - 5, VIEW_W, 5);
  ctx.fillRect(0, 0, 5, VIEW_H); ctx.fillRect(VIEW_W - 5, 0, 5, VIEW_H);
  ctx.globalAlpha = 1;
}

/** HP pip bar above a damaged enemy. */
export function drawHpBar(ctx, x, y, w, frac, boss) {
  ctx.fillStyle = '#200';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y), w, 2);
  ctx.fillStyle = boss ? '#ff60ff' : '#ff4040';
  ctx.fillRect(Math.round(x - w / 2), Math.round(y), Math.max(1, Math.round(w * frac)), 2);
}
