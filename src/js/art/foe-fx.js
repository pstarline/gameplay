// Runtime overlays for foes: every tell kind gets its own colour cue on top of the pose.
//   strike = white glint on a side-raised blade      heavy = red-hot blade, red eyes, embers
//   missile = magic orb charging in the hand         volley = three orbs over the head
//   channel = rune circle on the floor + rising light curse = ink dripping from the fingers
//   guard = metallic sheen sweeping the shield
import { disc, ring, line, px, glow, star, arc, rnd, TAU, alpha, additive } from './vfx-kit.js';

/** Magic colour per foe school: [dark, mid, bright, core]. */
export const MAGIC = {
  soul: ['#0e5a5a', '#20b8a0', '#6affd0', '#eafff8'],
  hex: ['#3a0a5a', '#8a2ac0', '#d070ff', '#ffe8ff'],
  moss: ['#1a4a10', '#4a9a20', '#a8f050', '#f4ffd8'],
  frost: ['#1a3a7a', '#4a8ad0', '#a8e4ff', '#ffffff'],
  ink: ['#0a0a1a', '#2a2a5a', '#5a6ad0', '#d0e0ff'],
  mirror: ['#2a3a6a', '#6a8ac8', '#c8e4ff', '#ffffff'],
  storm: ['#5a4a0a', '#c09a10', '#fff36a', '#ffffff'],
  void: ['#1a0430', '#5a10a0', '#c040ff', '#ffd8ff'],
  holy: ['#7a5a10', '#d0a030', '#fff090', '#ffffff'],
  star: ['#1a1450', '#5050c0', '#a0a0ff', '#ffffff'],
  venom: ['#1a3a0a', '#5a9a10', '#c0f040', '#f8ffd0'],
  shatter: ['#3a0a4a', '#a02ac0', '#ff80ff', '#ffffff'],
  blood: ['#4a0a10', '#b01a2a', '#ff5a3a', '#ffe0b0'],
  cosmos: ['#2a0a3a', '#8a1a8a', '#ff6ad0', '#ffffff'],
  rune: ['#0a3a4a', '#1a8aa0', '#6af0ff', '#eaffff'],
};
const RED = ['#5a0a10', '#c01a20', '#ff4a3a', '#ffd0a0'];
const INK = ['#05030a', '#140a22', '#2c1640', '#7a4aa8'];

const pt = (S, a) => [S.X + (a[0] - S.gx) * S.sc, S.Y + (a[1] - S.gy) * S.sc];
const prog = (t, o, dur = 0.9) => (o.p !== undefined ? Math.max(0, Math.min(1, o.p)) : Math.min(1, t / dur));

export function backFx(g, a, t, S, o) {
  const m = S.mag, w = S.size.w;
  if (a === 'tell.channel') {
    const p = prog(t, o, 1.6), rx = Math.round(w * 0.7 + 6), ry = Math.round(rx * 0.26), cx = S.X, cy = S.Y - 1;
    additive(g, () => {
      alpha(g, 0.25 + 0.35 * p, () => ellipse(g, cx, cy, rx + 3, ry + 1, m[1], 2));
      alpha(g, 0.6 + 0.4 * p, () => ellipse(g, cx, cy, rx, ry, m[2], 1));
      alpha(g, 0.5, () => ellipse(g, cx, cy, Math.round(rx * 0.62), Math.round(ry * 0.62), m[2], 1));
      const n = 8;
      for (let i = 0; i < n; i++) { // rotating rune glyphs on the ring
        const ang = t * 0.9 + (i / n) * TAU, x = cx + Math.cos(ang) * rx * 0.81, y = cy + Math.sin(ang) * ry * 0.81;
        glyph(g, x, y, i, i / n < p + 0.15 ? m[3] : m[1]);
      }
      for (let i = 0; i < 6; i++) { // rising light columns
        const ang = (i / 6) * TAU + 0.4, x = cx + Math.cos(ang) * rx * 0.9, y = cy + Math.sin(ang) * ry * 0.9;
        const hgt = (18 + 40 * p) * (0.7 + 0.3 * Math.sin(t * 6 + i));
        for (let k = 0; k < hgt; k += 2) alpha(g, (1 - k / hgt) * 0.55 * (0.4 + p), () => px(g, x, y - k, k < 6 ? m[3] : m[2], 1));
      }
      glow(g, cx, cy - S.size.h * 0.4, S.size.h * 0.35, m[1], 0.12 + 0.2 * p);
    });
    for (let i = 0; i < 14; i++) { const ph = (t * 0.7 + rnd(3, i)) % 1, x = cx + (rnd(5, i) - 0.5) * rx * 1.7; alpha(g, (1 - ph) * (0.4 + 0.6 * p), () => px(g, x, cy - ph * (40 + 50 * p), m[ph < 0.5 ? 3 : 2], 1)); }
  } else if (a === 'phase') {
    const e = Math.min(1, t / 0.3);
    additive(g, () => {
      glow(g, S.X, S.Y - S.size.h * 0.5, S.size.h * 0.55, m[1], 0.3 * e);
      for (let i = 0; i < 18; i++) {
        const x = S.X + (i / 17 - 0.5) * w * 1.3, ph = (t * 1.6 + rnd(9, i)) % 1, hgt = S.size.h * (0.45 + 0.45 * rnd(2, i));
        const y0 = S.Y - 6 - (1 - Math.abs(i / 17 - 0.5) * 2) * 20;
        alpha(g, e * (1 - ph) * 0.8, () => line(g, x, y0 - ph * hgt, x + Math.sin(t * 8 + i) * 2, y0 - ph * hgt - 6, i % 3 ? m[2] : m[3], 2));
      }
    });
  } else if (a === 'tell.heavy') {
    const p = prog(t, o);
    additive(g, () => glow(g, S.X, S.Y - S.size.h * 0.7, S.size.h * 0.5, RED[1], 0.12 + 0.18 * p));
  } else if (a === 'tell.curse') {
    const h = S.anchors.handL; if (!h) return;
    const [x] = pt(S, h), p = prog(t, o);
    g.fillStyle = INK[1];
    const r = Math.round(4 + 10 * p);
    for (let i = -2; i <= 1; i++) { const ww = Math.round(r * Math.sqrt(1 - ((i + 0.5) / 2.5) ** 2)); g.fillRect(Math.round(x) - ww, S.Y + i, ww * 2, 1); }
    px(g, x - r + 3, S.Y - 1, INK[3], 1);
  }
}

export function frontFx(g, a, t, S, o) {
  const m = S.mag, A = S.anchors;
  // eyes
  const eyeCol = a === 'tell.heavy' ? RED : a === 'tell.curse' ? ['#2a0a3a', '#8a3ad0', '#d890ff', '#ffffff'] : m;
  if (a !== 'die' || t < 0.6) for (const e of A.eyes || []) {
    const [x, y] = pt(S, e), big = a === 'tell.heavy' || a === 'phase' ? 1.6 : 1;
    additive(g, () => { glow(g, x, y, 3 * big + Math.sin(t * 7) * 0.6, eyeCol[1], 0.55); px(g, x, y, eyeCol[3], 1); });
    if (a === 'phase' || a === 'tell.heavy') additive(g, () => alpha(g, 0.6, () => line(g, x - 4 * big, y, x + 5 * big, y, eyeCol[2], 1)));
  }
  if (a === 'tell.strike') {
    const tip = A.tip && pt(S, A.tip), gd = A.guard && pt(S, A.guard);
    if (tip && gd) {
      const ph = (t * 2.2) % 1, x = gd[0] + (tip[0] - gd[0]) * ph, y = gd[1] + (tip[1] - gd[1]) * ph;
      additive(g, () => { glow(g, x, y, 4, '#fff0c0', 0.7); star(g, x, y, 2, '#fff8e0'); glow(g, tip[0], tip[1], 5, '#ffe080', 0.5); });
      star(g, tip[0], tip[1], 3 + (Math.floor(t * 10) % 2), '#ffffff');
      for (let i = 0; i < 3; i++) alpha(g, 0.7, () => arc(g, tip[0] + 8, tip[1] + 14, 16 + i * 5, -2.4, -1.6, '#ffffff', 1));
    }
  } else if (a === 'tell.heavy') {
    const tip = A.tip && pt(S, A.tip), gd = A.guard && pt(S, A.guard), p = prog(t, o), pul = 0.6 + 0.4 * Math.sin(t * 16);
    if (tip && gd) additive(g, () => {
      for (let k = 0; k <= 5; k++) { const x = gd[0] + (tip[0] - gd[0]) * k / 5, y = gd[1] + (tip[1] - gd[1]) * k / 5; glow(g, x, y, 5 + 3 * p, RED[2], (0.25 + 0.35 * p) * pul); }
      star(g, tip[0], tip[1], 3, RED[3]);
    });
    for (let i = 0; i < 10; i++) { const ph = (t * 1.3 + rnd(4, i)) % 1, x = S.X + (rnd(6, i) - 0.5) * S.size.w * 1.1; alpha(g, 1 - ph, () => px(g, x + Math.sin(ph * 9 + i) * 3, S.Y - 10 - ph * S.size.h * 1.1, i % 2 ? RED[2] : RED[3], 1)); }
  } else if (a === 'tell.missile' || a === 'cast') {
    const h = A.handL; if (!h) return;
    const [x, y0] = pt(S, h), y = y0 - 10, p = a === 'cast' ? 1 : prog(t, o);
    if (a === 'cast') { castFlash(g, x, y0 - 2, t, m); return; }
    orbAt(g, x, y, 3 + 5 * p, m, t, 1);
    for (let i = 0; i < 8; i++) { const ph = (t * 1.8 + i / 8) % 1, ang = i * 0.8 + t * 3, d = (1 - ph) * 22; alpha(g, ph, () => px(g, x + Math.cos(ang) * d, y + Math.sin(ang) * d, m[2], ph > 0.7 ? 2 : 1)); }
  } else if (a === 'tell.volley') {
    const hd = A.head && pt(S, A.head); if (!hd) return;
    const p = prog(t, o), n = 3;
    for (let i = 0; i < n; i++) {
      const k = Math.max(0, Math.min(1, (p - i * 0.22) / 0.35)); if (k <= 0) continue;
      const ang = -Math.PI / 2 + (i - 1) * 0.95 + Math.sin(t * 2) * 0.08, R = 30;
      const x = hd[0] + Math.cos(ang) * R * 1.2, y = hd[1] - 12 + Math.sin(ang) * R * 0.75 + Math.sin(t * 5 + i) * 1.5;
      orbAt(g, x, y, 2 + 3.5 * k, m, t + i, k);
    }
    const hl = A.handL && pt(S, A.handL); if (hl) additive(g, () => glow(g, hl[0], hl[1] - 3, 6, m[2], 0.5));
  } else if (a === 'tell.channel') {
    const hl = A.handL && pt(S, A.handL), p = prog(t, o, 1.6);
    if (hl) additive(g, () => { glow(g, hl[0] - 3, hl[1] - 4, 6 + 5 * p, m[2], 0.6); star(g, hl[0] - 3, hl[1] - 6, 2 + Math.round(2 * p), m[3]); });
  } else if (a === 'tell.curse') {
    const h = A.handL; if (!h) return;
    const [x, y] = pt(S, h), p = prog(t, o);
    additive(g, () => glow(g, x, y, 12, '#8a3ad0', 0.45 + 0.2 * Math.sin(t * 6)));
    disc(g, x, y + 3, 7, INK[3]); disc(g, x, y + 3, 6, INK[1]); disc(g, x - 1, y + 2, 3, INK[2]);
    for (let i = 0; i < 5; i++) { // drips: stretch from the fingers, fall, splash
      const ph = (t * (0.9 + rnd(1, i) * 0.6) + rnd(2, i)) % 1, dx = (i - 2) * 3, fx = x + dx, top = y + 6;
      if (ph < 0.4) { const len = 2 + ph * 16; line(g, fx, top, fx, top + len, INK[3], 4); line(g, fx, top, fx, top + len, INK[1], 2); disc(g, fx, top + len, 2, INK[1]); px(g, fx - 1, top + len - 1, INK[3], 1); }
      else { const yy = top + 8 + (ph - 0.4) ** 2 * (S.Y - top) * 2.6; if (yy < S.Y - 1) { disc(g, fx, yy, 2, INK[3]); disc(g, fx, yy, 1, INK[1]); px(g, fx - 1, yy - 1, '#c8a0ff', 1); } }
    }
    for (let i = 0; i < 7; i++) { const ph = (t * 0.8 + rnd(8, i)) % 1; alpha(g, (1 - ph) * 0.85 * (0.5 + p), () => { const xx = x + (rnd(7, i) - 0.5) * 18 + Math.sin(ph * 6) * 3, yy = y - 4 - ph * 22; disc(g, xx, yy, 3 - ph * 2, INK[3]); disc(g, xx, yy, 2 - ph * 1.5, INK[1]); }); }
  } else if (a === 'guard') {
    const hd = A.head && pt(S, A.head);
    if (hd && Math.floor(t * 1.25) % 2 === 0) { const k = (t * 1.25) % 1; if (k > 0.55 && k < 0.8) star(g, hd[0] + 16, hd[1] + 16, 3, '#ffffff'); }
  } else if (a === 'attack') {
    if (t > 0.03 && t < 0.32) slash(g, S, (t - 0.03) / 0.29);
  } else if (a === 'stagger') {
    const hd = A.head && pt(S, A.head); if (!hd) return;
    for (let i = 0; i < 3; i++) { const ang = t * 4 + (i / 3) * TAU; star(g, hd[0] + Math.cos(ang) * 12, hd[1] - 16 + Math.sin(ang) * 3, 1 + (i === 0 ? 1 : 0), i % 2 ? '#ffe060' : '#ffffff'); }
    alpha(g, 0.5, () => ellipse(g, hd[0], hd[1] - 16, 12, 3, '#ffe060', 1));
  } else if (a === 'die') dieFx(g, t, S); else if (a === 'phase') {
    const hd = A.head && pt(S, A.head); if (hd && t < 0.5) additive(g, () => alpha(g, 1 - t * 2, () => ring(g, hd[0], hd[1], 10 + t * 80, m[2], 2)));
  }
}

export function maskFx(g, g2, c2, masks, a, t, S, o) {
  if (!masks) return;
  if (a === 'guard' && masks.shield) {
    const m = masks.shield, W = m.width, H = m.height;
    g2.clearRect(0, 0, W, H); g2.globalCompositeOperation = 'source-over';
    g2.globalAlpha = 0.22; g2.fillStyle = '#c8dcff'; g2.fillRect(0, 0, W, H); g2.globalAlpha = 1;
    const k = (t * 1.25) % 1, x0 = -30 + k * (W + 60);
    g2.fillStyle = '#ffffff';
    for (let y = 0; y < H; y++) { const xx = Math.round(x0 + (H - y) * 0.6); g2.fillRect(xx, y, 5, 1); g2.fillRect(xx + 8, y, 2, 1); }
    g2.globalCompositeOperation = 'destination-in'; g2.drawImage(m, 0, 0);
    g2.globalCompositeOperation = 'source-over';
    g.globalCompositeOperation = 'lighter'; g.drawImage(c2, 0, 0); g.globalCompositeOperation = 'source-over';
  } else if (a === 'tell.heavy' && masks.blade) {
    const m = masks.blade, p = prog(t, o), W = m.width, H = m.height;
    g2.clearRect(0, 0, W, H); g2.globalCompositeOperation = 'source-over';
    g2.fillStyle = RED[2]; g2.fillRect(0, 0, W, H);
    g2.globalCompositeOperation = 'destination-in'; g2.drawImage(m, 0, 0); g2.globalCompositeOperation = 'source-over';
    g.globalAlpha = 0.35 + 0.45 * p * (0.7 + 0.3 * Math.sin(t * 16)); g.drawImage(c2, 0, 0); g.globalAlpha = 1;
  }
}

function orbAt(g, x, y, r, m, t, k) {
  additive(g, () => glow(g, x, y, r * 2.2, m[1], 0.5 * k));
  disc(g, x, y, r + 1, m[0]); disc(g, x, y, r, m[1]); disc(g, x - 0.5, y - 0.5, Math.max(1, r - 1.5), m[2]);
  disc(g, x - r * 0.3, y - r * 0.3, Math.max(0, r * 0.35), m[3]);
  const s = Math.floor(t * 12) % 4; if (r > 3) px(g, x + Math.cos(s * 1.6) * (r + 2), y + Math.sin(s * 1.6) * (r + 2), m[3], 1);
}
function castFlash(g, x, y, t, m) {
  const e = Math.max(0, 1 - t / 0.35);
  if (e <= 0) return;
  additive(g, () => { glow(g, x, y, 14 * e + 4, m[2], 0.7 * e); for (let i = 0; i < 8; i++) { const ang = (i / 8) * TAU; line(g, x + Math.cos(ang) * 4, y + Math.sin(ang) * 4, x + Math.cos(ang) * (6 + 14 * (1 - e)), y + Math.sin(ang) * (6 + 14 * (1 - e)), m[3], 1); } });
  disc(g, x, y, 3 * e + 1, m[3]);
}
function slash(g, S, k) {
  const cx = S.X, cy = S.Y - S.size.h * 0.55, R = S.size.h * 0.55 * S.sc;
  const a0 = -2.4, a1 = a0 + 2.6 * Math.min(1, k * 1.6), fade = 1 - Math.max(0, k - 0.5) * 2;
  additive(g, () => alpha(g, fade, () => {
    for (let w = 0; w < 5; w++) arc(g, cx, cy, R - w * 2, Math.max(a0, a1 - 1.6 + w * 0.15), a1, w < 2 ? '#ffffff' : '#a8c8ff', w < 2 ? 2 : 1);
  }));
}
function ellipse(g, cx, cy, rx, ry, c, w = 1) {
  g.fillStyle = c;
  const n = Math.max(24, Math.round((rx + ry) * 2.4));
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.fillRect(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), w, 1); }
}
function glyph(g, x, y, i, c) {
  x = Math.round(x); y = Math.round(y); g.fillStyle = c;
  const k = i % 4;
  if (k === 0) { g.fillRect(x - 1, y - 2, 3, 1); g.fillRect(x, y - 2, 1, 4); }
  else if (k === 1) { g.fillRect(x - 1, y - 1, 1, 3); g.fillRect(x + 1, y - 1, 1, 3); g.fillRect(x, y, 1, 1); }
  else if (k === 2) { g.fillRect(x - 1, y - 2, 3, 1); g.fillRect(x - 1, y + 1, 3, 1); g.fillRect(x, y - 1, 1, 2); }
  else { g.fillRect(x, y - 2, 1, 1); g.fillRect(x - 1, y - 1, 3, 1); g.fillRect(x, y, 1, 2); }
}

/** Death: landing dust when the body hits the floor, then the dissolve lifts off as rising motes + a soul wisp. */
function dieFx(g, t, S) {
  const m = S.mag, w = S.size.w * S.sc, h = S.size.h * S.sc;
  if (t > 0.6 && t < 1.5) { // dust puffs rolling out from the heap
    const k = (t - 0.6) / 0.9;
    for (let i = 0; i < 10; i++) {
      const s = i % 2 ? 1 : -1, d = (0.3 + rnd(21, i) * 0.7) * w * 0.6 * (1 - (1 - k) ** 2);
      alpha(g, (1 - k) * 0.7, () => { disc(g, S.X + s * d, S.Y - 2 - k * 6 * rnd(22, i), 3 + 3 * k * rnd(23, i), '#4a4058'); disc(g, S.X + s * d - 1, S.Y - 3 - k * 6 * rnd(22, i), 2 + 2 * k, '#6a6078'); });
    }
  }
  if (t < 0.95) return;
  additive(g, () => {
    for (let i = 0; i < 40; i++) {
      const tb = 1.0 + rnd(31, i) * 1.0, age = t - tb; if (age < 0 || age > 1.1) continue;
      const k = age / 1.1, x0 = S.X + (rnd(32, i) - 0.5) * w * 0.85, y0 = S.Y - h * Math.max(0.05, 1 - (tb - 1.0) * 0.95) * (0.6 + 0.4 * rnd(33, i));
      const x = x0 + Math.sin(age * 6 + i) * 3, y = y0 - age * (22 + 20 * rnd(34, i));
      alpha(g, 1 - k, () => { px(g, x, y, i % 4 === 0 ? m[3] : m[2], k < 0.4 && i % 3 === 0 ? 2 : 1); if (i % 5 === 0) glow(g, x, y, 3, m[1], 0.4); });
    }
    if (t > 1.5 && t < 2.6) { // the soul wisp leaves
      const k = (t - 1.5) / 1.1, x = S.X + Math.sin(k * 7) * 4, y = S.Y - h * 0.55 - k * 70;
      alpha(g, Math.min(1, (1 - k) * 2), () => { glow(g, x, y, 8, m[1], 0.6); disc(g, x, y, 2, m[2]); px(g, x, y, m[3], 1); for (let j = 1; j < 6; j++) px(g, x + Math.sin(k * 7 - j * 0.5) * 4 - Math.sin(k * 7) * 4, y + j * 3, m[2], 1); });
    }
  });
}

/** Boss phase change (t 0..0.9): energy is sucked in, bursts white at 0.45, rings + rays + shards fly out. */
export function phaseFx(g, t, S) {
  const m = S.mag, A = S.anchors, c = A.chest ? pt(S, A.chest) : [S.X, S.Y - S.size.h * 0.5], h = S.size.h * S.sc, w = S.size.w * S.sc;
  const cut = 0.45;
  additive(g, () => {
    if (t < cut) {
      const k = t / cut;
      for (let i = 0; i < 16; i++) { // inward streaks
        const ang = rnd(41, i) * TAU, ph = (t * 2.4 + rnd(42, i)) % 1, d = (1 - ph) * (40 + 40 * rnd(43, i));
        alpha(g, ph * k, () => line(g, c[0] + Math.cos(ang) * d, c[1] + Math.sin(ang) * d, c[0] + Math.cos(ang) * (d + 6), c[1] + Math.sin(ang) * (d + 6), i % 2 ? m[2] : m[3], 1));
      }
      for (let i = 0; i < 5; i++) { // crackling arcs over the body
        if (rnd(Math.floor(t * 20), i) > 0.5 + 0.4 * (1 - k)) continue;
        const a0 = rnd(Math.floor(t * 20) + 9, i) * TAU, r0 = 6 + rnd(44, i) * h * 0.35;
        const x0 = c[0] + Math.cos(a0) * r0 * 0.7, y0 = c[1] + Math.sin(a0) * r0;
        line(g, x0, y0, x0 + (rnd(45, i + t * 20) - 0.5) * 16, y0 + (rnd(46, i + t * 20) - 0.5) * 16, m[3], 1);
      }
      glow(g, c[0], c[1], 6 + 16 * k, m[1], 0.3 + 0.4 * k);
    } else {
      const k = Math.min(1, (t - cut) / 0.45), e = 1 - k;
      if (t < cut + 0.12) alpha(g, (1 - (t - cut) / 0.12) * 0.55, () => { g.fillStyle = m[2]; g.fillRect(S.X - 140, S.Y - 240, 280, 260); });
      alpha(g, e, () => {
        ring(g, c[0], c[1], 8 + k * 90, m[3], 2); ring(g, c[0], c[1], 4 + k * 60, m[2], 1);
        for (let i = 0; i < 14; i++) { const ang = (i / 14) * TAU + 0.2, r0 = 10 + k * 30, r1 = r0 + 14 + 30 * k * rnd(47, i); line(g, c[0] + Math.cos(ang) * r0, c[1] + Math.sin(ang) * r0, c[0] + Math.cos(ang) * r1, c[1] + Math.sin(ang) * r1, i % 2 ? m[2] : m[3], 1); }
        for (let i = 0; i < 12; i++) { const ang = rnd(48, i) * TAU, d = k * (50 + 50 * rnd(49, i)); disc(g, c[0] + Math.cos(ang) * d, c[1] + Math.sin(ang) * d + k * k * 30, 1.5 * e + 0.5, m[3]); }
        glow(g, c[0], c[1], h * 0.5, m[1], 0.5);
      });
    }
    // ground shock ellipse
    const gk = Math.max(0, (t - cut) / 0.5);
    if (gk > 0 && gk < 1) alpha(g, 1 - gk, () => ellipse(g, S.X, S.Y - 1, w * 0.4 + gk * w * 0.8, (w * 0.4 + gk * w * 0.8) * 0.22, m[2], 2));
  });
}
