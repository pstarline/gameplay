// Silhouette builders for fish-shaped bodies (side view, facing left).
// Each body is a profile f(u) (u = 0 at the mouth, 1 at the tail root)
// filled column by column, then dorsal, anal, pectoral and tail fins.
import { M, F, smooth, clamp } from './sprite-util.js';

// asp: body height / body length, p,q: profile shape, mn: tail-root height,
// kt/kb: upper/lower profile scale, tail: tail length share, eu/ev: eye spot
const PROF = {
  fusiform: { asp: .40, p: .66, q: .85, mn: .18, kt: 1, kb: .9, tail: .2, eu: .13, ev: -.28 },
  slim:     { asp: .27, p: .7, q: .75, mn: .22, kt: 1, kb: .9, tail: .2, eu: .12, ev: -.25 },
  round:    { asp: .74, p: .9, q: .55, mn: .2, kt: 1, kb: 1, tail: .17, eu: .17, ev: -.3 },
  flat:     { asp: .56, p: 1, q: .5, mn: .18, kt: 1, kb: 1, tail: .14, eu: .15, ev: -.35 },
  tall:     { asp: .92, p: .85, q: .7, mn: .14, kt: 1, kb: 1, tail: .17, eu: .17, ev: -.25 },
  eel:      { asp: .13, p: .35, q: .5, mn: .02, kt: 1, kb: 1, tail: .04, eu: .045, ev: -.3, wave: 1 },
  long:     { asp: .18, p: .9, q: 1, mn: .26, kt: 1, kb: .95, tail: .15, eu: .14, ev: -.3 },
  shark:    { asp: .30, p: .78, q: 1.05, mn: .14, kt: 1, kb: .72, tail: .24, eu: .11, ev: -.2 },
  angler:   { asp: .74, p: .42, q: .6, mn: .18, kt: 1, kb: 1.05, tail: .16, eu: .21, ev: -.48 },
  puffer:   { asp: .78, p: .95, q: .45, mn: .25, kt: 1, kb: 1.05, tail: .13, eu: .2, ev: -.25 },
};
export const FISH_BODIES = Object.keys(PROF);

export function buildFish(g, S, rng, W, pad) {
  const P = PROF[S.body], big = S.size === 'l' || S.size === 'xl', gap = { s: 2, m: 2.5, l: 3, xl: 3.5 }[S.size];
  const bill = S.extras.includes('bill') ? Math.round(W * .26) : 0;
  const tailMul = { fan: 1.35, pointed: .85, lunate: 1.05 }[S.tail] || 1;
  const TL = Math.max(3, Math.round(W * P.tail * tailMul));
  const L = W - bill - TL;
  // readable floor: thin bodies (long/slim/billed) keep ~11-12 px of height at s/m, more for l/xl
  const minH = { s: 4.6, m: 5.2, l: 6.6, xl: 9 }[S.size] * (S.body === 'eel' ? .62 : 1);
  const Hh = Math.max(minH, L * P.asp / 2 * rng.range(.94, 1.06));
  const x0 = pad + bill, cy0 = Math.floor(g.h / 2) + .5, ph = rng() * 6.28;
  const f = u => P.mn * u + (1 - P.mn * u) * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u, 0, 1), P.p)), P.q);
  const fb = S.body === 'shark' ? (u => f(u) * Math.sqrt(smooth(0, .25, u))) : f;
  const off = u => P.wave ? Hh * 1.5 * Math.sin(u * 7.2 + ph) * smooth(0, .3, u) : 0;
  const col = u => { const c = cy0 + off(u); return { c, yt: c - Hh * P.kt * f(u), yb: c + Hh * P.kb * fb(u) }; };
  const xAt = u => x0 + u * L;

  // body
  for (let x = x0; x < x0 + L; x++) {
    const u = (x + .5 - x0) / L, { c, yt, yb } = col(u), mid = (yt + yb) / 2, half = Math.max(.5, (yb - yt) / 2);
    let any = false;
    for (let y = Math.floor(yt); y <= Math.ceil(yb); y++) {
      const yc = y + .5;
      if (yc >= yt && yc <= yb) { g.set(x, y, M.BODY, { u, v: (yc - mid) / half }); any = true; }
    }
    if (!any) g.set(x, Math.floor(c), M.BODY, { u, v: 0 });
  }
  if (bill) {
    const c0 = col(.02), S2 = [];
    const nb = Math.ceil(bill + 3) * 2;
    for (let k = 0; k <= nb; k++) { const t = k / nb; S2.push({ x: x0 + 3 - t * (bill + 3), y: c0.c - (1 - t) * Hh * .12, r: Math.max(.55, (1 - t) * Math.max(1.1, Hh * .2)) }); }
    g.tube(S2, M.BODY, { ramp: 0 });
  }
  const A = { kind: 'fish', x0, x1: x0 + L, L, Hh, cy: cy0, col, xAt, mouth: [pad, Math.floor(cy0)], eyes: [] };

  // tail
  const P1 = col(1), px = x0 + L - 1, py = P1.c, pw = Math.max(1, (P1.yb - P1.yt) / 2 + .3);
  const span = Hh * ({ fork: 1.05, round: .85, lunate: 1.35, pointed: .55, fan: 1.45 }[S.tail] || 1);
  const TS = Math.max(2.5, Math.min(span, W * .42)), up = S.body === 'shark' ? 1.3 : 1, dn = S.body === 'shark' ? .65 : 1;
  const T = (dx, dy) => [px + dx * TL, py + dy * TS];
  let tp;
  if (S.body === 'eel') tp = [[px - 3, py - pw], T(1, 0), [px - 3, py + pw]];
  else if (S.tail === 'fork') tp = [[px, py - pw], T(.45, -.75 * up), T(1, -1 * up), T(.72, -.42 * up), T(.42, 0), T(.72, .42 * dn), T(1, 1 * dn), T(.45, .75 * dn), [px, py + pw]];
  else if (S.tail === 'lunate') tp = [[px, py - pw], T(.38, -.5 * up), T(.8, -.92 * up), T(1, -1.02 * up), T(.62, -.42 * up), T(.48, 0), T(.62, .42 * dn), T(1, 1.02 * dn), T(.8, .92 * dn), T(.38, .5 * dn), [px, py + pw]];
  else if (S.tail === 'pointed') tp = [[px, py - pw], T(.35, -1), T(1, 0), T(.35, 1), [px, py + pw]];
  else {
    const fan = S.tail === 'fan';
    tp = [[px, py - pw]];
    for (let k = 0; k <= 16; k++) {
      const a = -Math.PI / 2 + Math.PI * k / 16, wob = fan ? 1 - .1 * Math.abs(Math.sin(k * Math.PI / 4)) : 1;
      tp.push(T(.25 + .75 * Math.cos(a) * wob, Math.sin(a) * (fan ? 1 : .9) * wob));
    }
    if (fan) tp.splice(9, 0, T(.78, 0));
    tp.push([px, py + pw]);
  }
  g.finPoly(tp, px - 2, py, {}, gap);

  // dorsal + anal
  const D = S.dorsal, fringe = S.body === 'eel' || S.body === 'flat';
  if (D !== 'none') dorsal(g, A, D, fringe, big, rng, -1);
  if (S.body === 'tall' && D !== 'none') dorsal(g, A, D, false, big, rng, 1);
  else if (fringe && D !== 'none') dorsal(g, A, D === 'sail' ? 'tall' : D, true, big, rng, 1);
  else if (S.body !== 'puffer') {
    const a = col(.64), b = col(.8), h = Math.max(1.6, Hh * (S.body === 'shark' ? .35 : .45));
    g.finPoly([[xAt(.62), a.yb - 1], [xAt(.72), a.yb + h], [xAt(.8), b.yb + h * .5], [xAt(.82), b.yb - 1]], xAt(.56), a.yb - h * 2, {}, gap);
  }
  if (S.body === 'shark') {
    const h = Hh * .6, a = col(.24);
    g.finPoly([[xAt(.2), a.yb - 1], [xAt(.4), a.yb + h * 1.5], [xAt(.34), a.yb + h * .4], [xAt(.32), a.yb - 1]], xAt(.22), a.yb - 2, {}, gap);
    const b = col(.74);
    g.finPoly([[xAt(.72), b.yt + 1], [xAt(.8), b.yt - Hh * .4], [xAt(.82), b.yt + 1]], xAt(.7), b.yt + 3, {}, gap);
  }

  // pectoral fin laid over the flank
  if (!['eel', 'shark', 'flat'].includes(S.body)) {
    const u = S.body === 'angler' ? .38 : .26, c = col(u), ax = xAt(u), ay = c.c + (c.yb - c.c) * .15;
    const fl = Math.max(3, L * (S.body === 'puffer' ? .12 : .15)), fh = Math.max(2, Hh * .4);
    g.finPoly([[ax - 1, ay - 1], [ax + fl * .7, ay - fh * .35], [ax + fl, ay + fh * .2], [ax + fl * .45, ay + fh * .75], [ax - 1, ay + 1.5]],
      ax - 1, ay, { over: true, only: [M.BODY] }, 2);
  }
  if (big && ['fusiform', 'slim', 'round', 'long'].includes(S.body)) {
    const c = col(.42);
    g.finPoly([[xAt(.38), c.yb - 1], [xAt(.47), c.yb + Hh * .35], [xAt(.48), c.yb - 1]], xAt(.36), c.yb - 2, {}, gap);
  }

  // puffer spines
  if (S.body === 'puffer') {
    const cx = xAt(.48), n = big ? 26 : 16;
    for (let k = 0; k < n; k++) {
      const a = Math.PI * 2 * (k + .5) / n, dx = Math.cos(a), dy = Math.sin(a);
      if (dx < -.7 || dx > .75) continue;
      let r = 0;
      while (r < W && g.get(Math.round(cx + dx * r), Math.round(cy0 + dy * r)) === M.BODY) r += .5;
      const len = big ? 2.6 : 1.6;
      g.curve([[cx + dx * (r - .5), cy0 + dy * (r - .5)], [cx + dx * (r + len), cy0 + dy * (r + len)]], M.FIN, { ramp: 2, tone: 1, flag: F.NOLINE });
    }
  }

  // head details: mouth, gill cover, lateral line
  const c0 = col(0);
  const gape = S.body === 'angler' ? 1 : S.extras.includes('teeth') ? .5 : 0;
  if (gape) mouthGape(g, A, gape, big);
  else {
    const ml = Math.max(2, Math.round(L * (S.body === 'long' ? .14 : .07)));
    for (let i = 0; i < ml; i++) g.mark(x0 + i, c0.c + (S.body === 'shark' ? Hh * .45 : 0) + i * .12, -3, [M.BODY]);
  }
  if (S.body === 'shark') {
    for (let k = 0; k < (big ? 5 : 3); k++) {
      const x = xAt(.2 + k * .025), c = col(.2 + k * .025);
      for (let y = c.c - Hh * .3; y < c.c + Hh * .25; y++) g.mark(x, y, -2, [M.BODY]);
    }
  } else if (!['eel', 'flat'].includes(S.body)) {
    const gu = S.body === 'angler' ? .33 : .21, c = col(gu), gx = xAt(gu), r = (c.yb - c.yt) * .42, pts = [];
    for (let k = 0; k <= 10; k++) { const a = -1.15 + 2.3 * k / 10; pts.push([gx + Math.cos(a) * r * .35, c.c + Math.sin(a) * r]); }
    const px2 = trace(pts);
    for (const [x, y] of px2) { g.mark(x, y, -2, [M.BODY]); if (big) g.mark(x - 1, y, 1, [M.BODY]); }
  }
  if (big && !['puffer', 'flat'].includes(S.body)) {
    for (let x = xAt(.3); x < xAt(.92); x += 2) { const c = col((x - x0) / L); g.mark(x, c.c - (c.yb - c.yt) * .08, 1, [M.BODY]); }
  }

  // eyes
  const ec = col(P.eu), ex = Math.round(xAt(P.eu)), ey = Math.round(ec.c + (ec.yb - ec.yt) / 2 * P.ev);
  A.eyes.push([ex, ey]);
  if (S.body === 'flat') A.eyes.push([ex + Math.max(3, Math.round(L * .08)), ey - Math.max(2, Math.round(Hh * .25))]);
  A.head = [Math.round(xAt(.12)), Math.round(col(.12).yt)];
  A.chin = [Math.round(xAt(.05)), Math.round(col(.05).yb)];
  A.tailX = px;
  return A;
}

function trace(pts) {
  const out = [];
  for (let i = 0; i + 1 < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1], n = Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2) || 1;
    for (let k = 0; k <= n; k++) {
      const x = Math.floor(ax + (bx - ax) * k / n), y = Math.floor(ay + (by - ay) * k / n), l = out[out.length - 1];
      if (!l || l[0] !== x || l[1] !== y) out.push([x, y]);
    }
  }
  return out;
}

function dorsal(g, A, type, fringe, big, rng, side) {
  const { col, xAt, Hh, L } = A, edge = u => side < 0 ? col(u).yt + 1 : col(u).yb - 1;
  const hy = (u, h) => edge(u) + side * h, gap = A.L > 80 ? 3.5 : big ? 3 : A.L > 30 ? 2.5 : 2;
  let ua = .32, ub = .74, h = Math.max(2, Hh * .45);
  if (fringe) { ua = side < 0 ? .22 : .38; ub = .99; h = Math.max(1.6, Hh * ({ low: .35, tall: .6, spiky: .55 }[type] || .45)); }
  else if (type === 'tall') { ua = .3; ub = .62; h = Hh * 1.15; }
  else if (type === 'sail') { ua = .12; ub = .8; h = Hh * 1.6; }
  else if (type === 'spiky') { ua = .24; ub = .7; h = Hh * .8; }
  if (side > 0 && !fringe) { ua = Math.max(ua, .5); ub = Math.min(.86, ub + .12); }
  const pts = [[xAt(ua), edge(ua)]];
  const n = Math.max(4, Math.round((ub - ua) * L / 1.5));
  for (let k = 0; k <= n; k++) {
    const t = k / n, u = ua + (ub - ua) * t;
    let e;
    if (fringe) e = Math.min(1, t * 6) * (1 - Math.pow(t, 8) * .3);
    else if (type === 'tall') e = t < .45 ? Math.pow(t / .45, .7) : 1 - Math.pow((t - .45) / .55, 1.6);
    else if (type === 'sail') e = Math.pow(Math.sin(Math.PI * Math.pow(t, .7)), .6);
    else if (type === 'spiky') { const sp = Math.max(3, Math.round(L * .045)); e = (Math.round(u * L) % sp === 0 ? 1 : .55) * (1 - t * .45); }
    else e = Math.pow(Math.sin(Math.PI * Math.pow(t, .8)), .5) * (1 - t * .3);
    pts.push([xAt(u), hy(u, h * e)]);
  }
  pts.push([xAt(ub), edge(ub)]);
  if (type === 'spiky' && !fringe) {
    const sp = Math.max(3, Math.round(L * .045));
    for (let x = Math.ceil(xAt(ua + .02)); x < xAt(ub - .04); x += sp) {
      const u = (x - A.x0) / L, t = (u - ua) / (ub - ua), top = hy(u, h * (1.05 - t * .45) + 1);
      g.curve([[x + 1, edge(u)], [x + 1 + h * .25, top]], M.FIN, { ramp: 2, tone: -1, flag: F.NOLINE });
    }
  }
  g.finPoly(pts, xAt(ua) - h * .6, edge(ua) - side * h * 2.5, {}, gap);
}

function mouthGape(g, A, k, big) {
  const { col, x0, L, Hh } = A, c = col(0).c, gl = Math.max(3, L * (k > .8 ? .3 : .12)), gh = Math.max(1.5, Hh * (k > .8 ? .55 : .25));
  // carve a wedge, fill with dark mouth, edge with teeth
  g.poly([[x0 - 1, c - gh], [x0 + gl, c + .5], [x0 - 1, c + gh]], M.MOUTH, { over: true, only: [M.BODY] });
  for (let x = x0; x < x0 + gl - 1; x++) {
    const t = (x - x0) / gl, yt = Math.round(c - gh * (1 - t)), yb = Math.round(c + gh * (1 - t));
    if ((x - x0) % 2 === 0) { g.set(x, yt, M.TEETH, { over: true, only: [M.MOUTH] }); g.set(x, yb - 1, M.TEETH, { over: true, only: [M.MOUTH] }); }
    if (k > .8 && (x - x0) % 2 === 0 && x - x0 < gl * .5) g.set(x, yt + 1, M.TEETH, { over: true, only: [M.MOUTH] });
  }
  for (let y = Math.floor(c - gh); y <= c + gh; y++) for (let x = x0; x < x0 + gl; x++)
    if (g.get(x, y) === M.MOUTH && x - x0 > gl * .45) g.t[g.idx(x, y)] = -1;
  // the wedge's front column is open water so the jaw reads as a gape
  for (let y = Math.ceil(c - gh * .55); y <= Math.floor(c + gh * .55) - 1; y++) if (g.get(x0, y) === M.MOUTH) g.m[g.idx(x0, y)] = 0;
}
