// Beam solver for the v3 prototype battles: proves each battle is winnable and counts distinct winning first turns.
// node tests/proto/solve.mjs [levelId]
import { loadLevel, cast, endTurn, costOf, enemies, mageOf, intentOf, unitAt, tileAt, W, H } from '../../src/proto/sim.js';
import { LEVELS } from '../../src/proto/levels.js';

const D8 = [[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const D4 = D8.slice(0, 4);
const clone = (s) => structuredClone({ ...s, ev: [] });
const key = (s) => JSON.stringify([s.units.filter((u) => u.hp > 0).map((u) => [u.id, u.x, u.y, u.hp, u.wet, u.burn, u.armed, u.dir]), s.tiles.map((t) => t.k[0] + t.fire + t.zap).join(''), s.ink]);

export function actions(s) {
  const out = [], es = enemies(s), m = mageOf(s);
  const near = new Set();
  for (const u of es) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.add(`${u.x + dx},${u.y + dy}`);
  for (const ink of s.inks) {
    for (const dir of D8) out.push({ type: 'bolt', ink, dir });
    for (const k of near) {
      const [x, y] = k.split(',').map(Number);
      if (x < 0 || y < 0 || x >= W || y >= H || tileAt(s, x, y).k === 'rock' || (x === m.x && y === m.y)) continue;
      for (const [dx, dy] of D4) for (let n = 1; n <= 3; n++) {
        const cells = [];
        for (let i = 0; i < n; i++) { const cx = x + dx * i, cy = y + dy * i; if (cx < 0 || cy < 0 || cx >= W || cy >= H || tileAt(s, cx, cy).k === 'rock') break; cells.push([cx, cy]); }
        if (cells.length === n && (n === 1 ? dx === 0 && dy === 1 : true) && cells.every(([cx, cy]) => !unitAt(s, cx, cy))) out.push({ type: 'wall', ink, cells });
      }
      for (const sz of [2, 3]) {
        const cells = [];
        for (let yy = y; yy < y + sz; yy++) for (let xx = x; xx < x + sz; xx++) if (xx < W && yy < H) cells.push([xx, yy]);
        out.push({ type: 'area', ink, cells });
      }
    }
    const near2 = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)) <= 2;
    if (ink === 'zap') for (const a of es) for (const b of es) if (a !== b && near2(a, b)) {
      out.push({ type: 'chain', ink, ids: [a.id, b.id] });
      for (const c of es) if (c !== a && c !== b && near2(b, c)) out.push({ type: 'chain', ink, ids: [a.id, b.id, c.id] });
    }
  }
  for (const u of es) for (const dir of D4) for (let n = 1; n <= 3; n++) out.push({ type: 'shove', id: u.id, dir, dist: n });
  return out.filter((a) => costOf(a) <= s.ink);
}

function score(s) {
  if (s.over === 'win') return 1e6 + mageOf(s).hp * 1000;
  if (s.over === 'lose') return -1e6;
  const m = mageOf(s);
  let sc = m.hp * 100;
  for (const u of enemies(s)) {
    sc -= u.hp * 12 + 8;
    const it = intentOf(s, u);
    if (it && it.hit.some(([x, y]) => x === m.x && y === m.y)) sc -= it.dmg * 40;
  }
  return sc;
}

/** All end states of one player turn (≤ 3 spells), deduped. */
function turnPlans(s0) {
  let layer = [{ s: s0, plan: [] }];
  const all = [{ s: s0, plan: [] }], seen = new Set([key(s0)]);
  for (let depth = 0; depth < 3; depth++) {
    const next = [];
    for (const { s, plan } of layer) {
      if (s.over) continue;
      for (const a of actions(s)) {
        const t = clone(s);
        if (!cast(t, a)) continue;
        const k = key(t);
        if (seen.has(k)) continue;
        seen.add(k);
        next.push({ s: t, plan: [...plan, a] });
      }
    }
    next.sort((a, b) => score(b.s) - score(a.s));
    layer = next.slice(0, depth === 0 ? 400 : 120);
    all.push(...layer);
  }
  return all;
}

export function solve(L, { beam = 6, maxTurns = 8 } = {}) {
  let states = [{ s: loadLevel(L), plans: [] }];
  let firstTurnWins = 0, firstTurnClean = 0;
  for (let turn = 1; turn <= maxTurns; turn++) {
    const results = [];
    for (const { s, plans } of states) {
      for (const p of turnPlans(s)) {
        const t = clone(p.s);
        if (!t.over) endTurn(t);
        results.push({ s: t, plans: [...plans, p.plan] });
      }
    }
    if (turn === 1) {
      const m0 = mageOf(states[0].s).hp;
      firstTurnClean = new Set(results.filter((r) => r.s.over !== 'lose' && mageOf(r.s).hp === m0).map((r) => JSON.stringify(r.plans[0].map((a) => a.type)))).size;
    }
    results.sort((a, b) => score(b.s) - score(a.s));
    const win = results.find((r) => r.s.over === 'win');
    if (win) {
      firstTurnWins = results.filter((r) => r.s.over === 'win').length;
      return { win: true, turns: turn, hp: mageOf(win.s).hp, plans: win.plans, wins: firstTurnWins, cleanFirst: firstTurnClean };
    }
    const seen = new Set();
    states = results.filter((r) => r.s.over !== 'lose' && !seen.has(key(r.s)) && seen.add(key(r.s))).slice(0, beam);
    if (!states.length) return { win: false, turns: turn };
  }
  return { win: false, turns: maxTurns };
}

const fmt = (a) => a.type === 'bolt' ? `${a.ink}탄${a.dir}` : a.type === 'shove' ? `밀기#${a.id}${a.dir}x${a.dist}` : a.type === 'chain' ? `${a.ink}연쇄${a.ids}` : `${a.ink}${a.type}${JSON.stringify(a.cells)}`;
if (process.argv[1] && process.argv[1].endsWith('solve.mjs')) {
  const only = Number(process.argv[2]) || 0;
  for (const L of LEVELS.filter((l) => !only || l.id === only)) {
    const t0 = Date.now();
    const r = solve(L);
    console.log(`L${L.id} ${L.name}: ${r.win ? `WIN in ${r.turns} turns, hp ${r.hp}, ${r.wins} winning lines, ${r.cleanFirst} distinct no-damage first-turn plan shapes` : 'NOT SOLVED'} (${Date.now() - t0} ms)`);
    if (r.plans) r.plans.forEach((p, i) => console.log(`   t${i + 1}: ${p.map(fmt).join(' → ') || '(pass)'}`));
  }
}
