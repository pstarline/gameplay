// Silhouette builders for the non-fish bodies: ray, octopus, squid, jelly,
// crab, turtle and seahorse. Same output contract as buildFish().
import { M, F } from './sprite-util.js';

/** Catmull-Rom through [x,y,r] control points -> dense [{x,y,r}] samples */
export function spline(P, per = 6) {
  const out = [];
  for (let i = 0; i + 1 < P.length; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    const pn = Math.max(per, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) * 1.5));
    for (let k = 0; k < pn; k++) {
      const t = k / pn, t2 = t * t, t3 = t2 * t;
      const c = j => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3);
      out.push({ x: c(0), y: c(1), r: Math.max(.3, c(2)) });
    }
  }
  const l = P[P.length - 1];
  out.push({ x: l[0], y: l[1], r: l[2] });
  return out;
}

const base = (g, W, pad, extra) => ({ kind: 'critter', x0: pad, x1: pad + W, L: W, Hh: W * .2, cy: Math.floor(g.h / 2) + .5, eyes: [], noBelly: true, ...extra });

export const CRITTERS = {
  ray(g, S, rng, W, pad) {
    const Lb = Math.round(W * .56), Sh = Lb * rng.range(.78, .9), x0 = pad, cy = Math.floor(g.h / 2) + .5;
    const sh = u => u < .46 ? .1 + .9 * Math.pow(u / .46, .8) : .1 + .9 * Math.pow(1 - (u - .46) / .54, 1.5);
    for (let x = x0; x < x0 + Lb; x++) {
      const u = (x + .5 - x0) / Lb, s = Sh * sh(u);
      for (let y = Math.floor(cy - s); y <= Math.ceil(cy + s); y++) if (Math.abs(y + .5 - cy) <= s) g.set(x, y, M.BODY, { u, v: (y + .5 - cy) / s });
    }
    for (let x = x0 + 1; x < x0 + Lb * .9; x++) g.mark(x, cy - .5, 1, [M.BODY]);
    const tx = x0 + Lb - 2, tl = W - Lb + 1, pts = [], ph = rng() * 3;
    for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push([tx + t * tl, cy - .5 + Math.sin(t * 3.2 + ph) * t * W * .035]); }
    g.tube(spline(pts.slice(0, 6).map(([x, y], k) => [x, y, Math.max(.5, (W > 80 ? 2.2 : 1.4) * (1 - k / 6))]), 3), M.FIN, { ramp: 2 });
    g.curve(pts.slice(4), M.FIN, { ramp: 2, flag: F.NOLINE, tone: -1 });
    for (const sgn of [-1, 1]) g.ellipse(x0 + Lb * .95, cy + sgn * Sh * .12, Lb * .06, Sh * .07, M.FIN, { fin: g.addFin({}) });
    if (S.dorsal !== 'none') g.finPoly([[tx + tl * .08, cy - 1], [tx + tl * .16, cy - Math.max(2.5, W * .035)], [tx + tl * .2, cy - .5]], tx, cy + 2, {}, 2);
    const ex = Math.round(x0 + Lb * .2), es = Math.round(Sh * sh(.2) * .32);
    return base(g, W, pad, { L: Lb, Hh: Sh, cy, ray: true, mouth: [x0, Math.floor(cy)], eyes: [[ex, Math.floor(cy) - es], [ex, Math.floor(cy) + es - 1]],
      head: [x0 + 3, Math.floor(cy) - 2], chin: [x0 + 3, Math.floor(cy) + 2] });
  },

  octopus(g, S, rng, W, pad) {
    const cy = Math.floor(g.h / 2) + .5, x0 = pad, mx = x0 + W * .36, my = cy - W * .2;
    g.ellipse(mx + W * .04, my - W * .02, W * .2, W * .23, M.BODY, { uv: true });
    g.ellipse(mx - W * .03, cy - W * .02, W * .19, W * .13, M.BODY, { uv: true });
    const arm = (sx, sy, ang, len, curl, back) => {
      const P = [];
      let x = sx, y = sy, a = ang;
      for (let k = 0; k <= 7; k++) {
        const t = k / 7;
        P.push([x, y, W * .065 * (1 - t * .85) + .5]);
        a += curl * (.15 + t * .5);
        x += Math.cos(a) * len / 7; y += Math.sin(a) * len / 7;
      }
      const s = spline(P, 5);
      g.tube(s, M.BODY, { flag: back ? F.BACK : 0 });
      if (!back) for (let i = 2; i < s.length - 3; i += 3) {
        const p = s[i], q = s[i + 1], nx = -(q.y - p.y), ny = q.x - p.x, nl = Math.hypot(nx, ny) || 1;
        g.set(Math.round(p.x + nx / nl * p.r * .55 * Math.sign(curl)), Math.round(p.y + ny / nl * p.r * .55 * Math.sign(curl)), M.BODY, { over: true, only: [M.BODY], ramp: 1, tone: 1, u: .5, v: 0 });
      }
    };
    const ay = cy + W * .06;
    arm(mx - W * .1, ay, 2.0, W * .5, .35, false);
    arm(mx - W * .02, ay, 1.6, W * .55, -.3, false);
    arm(mx + W * .06, ay, 1.2, W * .55, .4, false);
    arm(mx + W * .1, ay - W * .03, .6, W * .55, .35, false);
    arm(mx - W * .06, ay, 1.85, W * .55, -.45, true);
    arm(mx + W * .02, ay, 1.4, W * .5, .5, true);
    arm(mx + W * .12, ay - W * .05, .25, W * .5, -.3, true);
    const ex = Math.round(mx - W * .1), ey = Math.round(cy - W * .06);
    return base(g, W, pad, { mouth: [x0, Math.floor(cy)], eyes: [[ex, ey]], head: [Math.round(mx), Math.round(my - W * .24)], chin: [ex, Math.round(cy + W * .08)] });
  },

  squid(g, S, rng, W, pad) {
    const cy = Math.floor(g.h / 2) + .5, x0 = pad, Hh = W * .12, hx = x0 + W * .4;
    const mant = [];
    for (let k = 0; k <= 8; k++) { const t = k / 8; mant.push([hx + W * .1 + t * W * .5, cy - t * Hh * .1, Hh * (1.05 - .9 * Math.pow(t, 1.15)) + .4]); }
    g.tube(spline(mant, 4), M.BODY);
    const fx = x0 + W * .74, tip = x0 + W * .99, gap = W > 80 ? 3 : 2;
    g.finPoly([[fx - W * .06, cy - Hh * .3], [x0 + W * .88, cy - Hh * 1.45], [tip, cy - Hh * .1]], fx + W * .1, cy, {}, gap);
    g.finPoly([[fx - W * .06, cy + Hh * .3], [x0 + W * .88, cy + Hh * 1.3], [tip, cy]], fx + W * .1, cy - 1, {}, gap);
    g.ellipse(hx, cy + .3, Hh * .8, Hh * .72, M.BODY, { uv: true });
    for (let k = 0; k < 8; k++) {
      const s0 = (k - 3.5) / 3.5, P = [];
      for (let j = 0; j <= 4; j++) { const t = j / 4; P.push([hx - Hh * .5 - t * W * .2, cy + s0 * Hh * (.4 + t * 1.1) + Math.sin(t * 3 + k) * .6, Hh * .2 * (1 - t * .7) + .4]); }
      g.tube(spline(P, 4), M.BODY, { flag: k % 2 ? F.BACK : 0 });
    }
    for (const s1 of [-1, 1]) {
      const P = [];
      for (let j = 0; j <= 5; j++) { const t = j / 5; P.push([hx - Hh * .4 - t * (hx - Hh * .4 - x0 - 1), cy + s1 * Hh * (.25 + t * .9 - (j === 5 ? .2 : 0)), j >= 4 ? Hh * .3 + .3 : Hh * .1 + .4]); }
      g.tube(spline(P, 4), M.BODY, { flag: F.BACK });
    }
    return base(g, W, pad, { Hh, mouth: [x0, Math.floor(cy)], eyes: [[Math.round(hx + Hh * .05), Math.round(cy - Hh * .15)]], head: [Math.round(hx + W * .2), Math.round(cy - Hh)], chin: [Math.round(hx), Math.round(cy + Hh * .7)] });
  },

  jelly(g, S, rng, W, pad) {
    const cy = Math.floor(g.h / 2) + .5, x0 = pad, rx = W * .4, ry = W * .3, cx = x0 + rx, by = cy - W * .12;
    for (let y = Math.floor(by - ry); y <= Math.ceil(by + 3); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + .5 - cx) / rx, dy = (y + .5 - by) / ry, sc = 1 + Math.abs(Math.sin((x - cx) / rx * Math.PI * 3.5)) * 1.6;
      if (dx * dx + (dy < 0 ? dy * dy : 0) <= 1 && y + .5 <= by + sc * (1 - dx * dx * .4)) g.set(x, y, M.BODY, { u: (dx + 1) / 2, v: dy });
    }
    // inner organs: four loops in the accent colour
    for (let k = 0; k < 4; k++) {
      const ox = cx + (k - 1.5) * rx * .34, oy = by - ry * .3, r = Math.max(1.2, rx * .12);
      for (let a = 0; a < 6.28; a += .2) g.set(Math.round(ox + Math.cos(a) * r), Math.round(oy + Math.sin(a) * r * .8), M.ACC, { over: true, only: [M.BODY], tone: -1 });
    }
    const arms = W > 80 ? 4 : 3;
    for (let k = 0; k < arms; k++) {
      const ax = cx + (k - (arms - 1) / 2) * rx * .3, P = [];
      for (let j = 0; j <= 6; j++) { const t = j / 6; P.push([ax + Math.sin(t * 5 + k * 2) * W * .04, by + 2 + t * W * .55, W * .045 * (1 - t * .6) + .5]); }
      g.tube(spline(P, 4), M.ACC, { flag: k % 2 ? F.BACK : 0 });
    }
    const nt = W > 80 ? 9 : 6;
    for (let k = 0; k < nt; k++) {
      const tx = cx - rx * .85 + k * rx * 1.7 / (nt - 1), P = [];
      for (let j = 0; j <= 10; j++) { const t = j / 10; P.push([tx + Math.sin(t * 7 + k * 1.3) * W * .03, by + 2 + t * W * (.62 + .2 * Math.sin(k * 2.1))]); }
      g.curve(P, M.FIN, { ramp: 2, flag: F.NOLINE, tone: 1 });
    }
    return base(g, W, pad, { Hh: ry, mouth: [x0, Math.floor(by)], eyes: [], head: [Math.round(cx), Math.round(by - ry)], chin: [Math.round(cx - rx * .6), Math.round(by)], jelly: true });
  },

  crab(g, S, rng, W, pad) {
    const cy = Math.floor(g.h / 2) + .5, x0 = pad, cx = x0 + W / 2, rx = W * .3, ry = W * .18;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry;
      if (dx * dx + dy * dy <= 1 && dy < .55 - dx * dx * .2) g.set(x, y, M.BODY, { u: (dx + 1) / 2, v: dy });
    }
    for (const s of [-1, 1]) {
      g.tube(spline([[cx + s * rx * .85, cy, W * .04 + .5], [cx + s * rx * 1.15, cy - ry * .4, W * .035 + .5], [cx + s * W * .4, cy - ry * .85, W * .04 + .5]], 4), M.BODY);
      const kx = cx + s * W * .41, ky = cy - ry * 1.15;
      g.ellipse(kx, ky, W * .085, W * .07, M.BODY, { over: true, only: [M.BODY] });
      g.poly([[kx - s * W * .02, ky - W * .03], [kx - s * W * .05, ky - W * .15], [kx - s * W * .1, ky - W * .1]], M.BODY);
      g.poly([[kx - s * W * .02, ky - W * .01], [kx - s * W * .1, ky - W * .06], [kx - s * W * .03, ky - W * .065]], M.BODY);
      for (let k = 0; k < 3; k++) {
        const sx = cx + s * rx * (.45 + k * .18), sy = cy + ry * .3;
        g.tube(spline([[sx, sy, W * .028 + .4], [sx + s * W * (.1 + k * .03), sy - ry * .25, W * .025 + .4], [sx + s * W * (.15 + k * .04), sy + ry * 1.1, .5]], 4), M.BODY, { flag: F.BACK });
      }
      g.curve([[cx + s * W * .06, cy - ry * .8], [cx + s * W * .07, cy - ry * 1.25]], M.BODY, { tone: -1, flag: F.NOLINE });
    }
    const eY = Math.round(cy - ry * 1.3);
    return base(g, W, pad, { Hh: ry, mouth: [x0, Math.floor(cy)], eyes: [[Math.round(cx - W * .07), eY], [Math.round(cx + W * .07), eY]], head: [Math.round(cx), Math.round(cy - ry)], chin: [Math.round(cx - W * .08), Math.round(cy + ry * .45)], crab: true });
  },

  turtle(g, S, rng, W, pad) {
    const cy = Math.floor(g.h / 2) + .5, x0 = pad, cx = x0 + W * .55, rx = W * .33, ry = W * .25;
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry * .3); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
      const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry;
      if (dy < 0 ? dx * dx + dy * dy <= 1 : Math.abs(dx) <= 1 - dy * dy * 2) g.set(x, y, M.BODY, { u: (dx + 1) / 2, v: dy < .05 ? -1 + (dy + 1) * .5 : .8 });
    }
    // scutes: concentric arc + radial seams
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      if (g.get(x, y) !== M.BODY) continue;
      const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy - ry * .25) / ry, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      const seam = Math.abs(r - .72) < .055 || (r > .72 && Math.abs(Math.sin(a * 5.5)) < .09) || (r < .72 && r > .2 && Math.abs(Math.sin(a * 3)) < .07);
      if (seam && dy < .2) g.mark(x, y, -2);
    }
    for (let x = Math.floor(cx - rx + 1); x < cx + rx - 1; x++) g.mark(x, Math.floor(cy + ry * .05), -1);
    const hx = x0 + W * .1, hy = cy - ry * .1;
    g.tube(spline([[hx + W * .05, hy + 1, W * .06], [cx - rx * .8, cy - ry * .02, W * .07]], 4), M.SKIN);
    g.ellipse(hx + W * .02, hy, W * .085, W * .068, M.SKIN, { over: true, only: [M.SKIN] });
    g.poly([[x0, hy + .5], [x0 + W * .04, hy - W * .03], [x0 + W * .05, hy + W * .035]], M.BONE);
    g.tube(spline([[cx - rx * .5, cy + 1, W * .07], [cx - rx * .2, cy + ry * .55, W * .06], [cx + rx * .15, cy + ry * 1.05, W * .02 + .5]], 5), M.SKIN);
    g.tube(spline([[cx + rx * .7, cy + 1, W * .045], [cx + rx * .95, cy + ry * .45, W * .025 + .5]], 4), M.SKIN, { flag: F.BACK });
    g.poly([[cx + rx - 1, cy], [cx + rx + W * .07, cy + ry * .15], [cx + rx - 1, cy + ry * .25]], M.SKIN, { flag: F.BACK });
    return base(g, W, pad, { Hh: ry, mouth: [x0, Math.floor(hy)], eyes: [[Math.round(hx + W * .01), Math.round(hy - W * .02)]], head: [Math.round(cx - rx * .3), Math.round(cy - ry * .95)], chin: [Math.round(hx), Math.round(hy + W * .05)], turtle: true });
  },

  seahorse(g, S, rng, W, pad) {
    const H = W * 1.15, x0 = pad, top = Math.floor(g.h / 2) - H * .5, s = W * .62;
    const p = (x, y, r) => [x0 + x * s, top + y * H, r * H];
    const body = spline([p(.5, .2, .085), p(.62, .3, .085), p(.5, .42, .12), p(.48, .56, .14), p(.58, .68, .11), p(.72, .78, .07),
      p(.7, .88, .05), p(.56, .94, .04), p(.46, .88, .033), p(.53, .82, .026), p(.6, .86, .02)], 6);
    g.tube(body, M.BODY);
    g.ellipse(x0 + .5 * s, top + .14 * H, .2 * s, .085 * H, M.BODY, { uv: true });
    g.tube(spline([p(.02, .17, .028), p(.2, .16, .034), p(.38, .15, .05)], 4), M.BODY);
    for (const q of body) if (Math.round(q.y) % 3 === 0 && q.y > top + .26 * H) for (let dx = -q.r; dx <= q.r; dx++) g.mark(q.x + dx, q.y, -1, [M.BODY]);
    g.finPoly([[x0 + .64 * s, top + .44 * H], [x0 + .86 * s, top + .43 * H], [x0 + .9 * s, top + .55 * H], [x0 + .66 * s, top + .58 * H]], x0 + .62 * s, top + .52 * H, {}, 2);
    for (let k = 0; k < 3; k++) g.curve([[x0 + (.5 + k * .08) * s, top + .07 * H], [x0 + (.52 + k * .1) * s, top + (.0 + k * .015) * H]], M.BONE, { flag: F.NOLINE });
    // belly front gets the belly colour
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const i = g.idx(x, y);
      if (g.m[i] === M.BODY && y > top + .38 * H && y < top + .72 * H && g.get(x - 2, y) !== M.BODY) g.r[i] = 1;
    }
    return base(g, W, pad, { L: s, Hh: s * .3, mouth: [x0, Math.floor(top + .17 * H)], eyes: [[Math.round(x0 + .44 * s), Math.round(top + .13 * H)]],
      head: [Math.round(x0 + .5 * s), Math.round(top + .06 * H)], chin: [Math.round(x0 + .3 * s), Math.round(top + .2 * H)], seahorse: true });
  },
};
export const CRITTER_BODIES = Object.keys(CRITTERS);
