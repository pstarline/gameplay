// 룬 캐스터 v3 P0 — tactics rules (pure, deterministic, JSON state). See docs/design/gdd-v3.md.
// The state is plain data so the UI can clone it for live previews (structuredClone) and for undo.
// Every rule pushes render events into s.ev: {t:'dmg'|'die'|'move'|'react'|'shot'|'boom'|'tile'|'spawn', ...}.

export const W = 6, H = 8;
export const INK_PER_TURN = 6;
export const INKS = {
  fire: { name: '불', color: '#ff7a3d' },
  water: { name: '물', color: '#3fa7ff' },
  zap: { name: '번개', color: '#ffe14d' },
};
export const KINDS = {
  mage: { name: '마법사', hp: 5, info: '내 마법사. 체력이 0이 되면 져요.' },
  charger: { name: '돌격병', hp: 3, info: '화살표 방향으로 막힐 때까지 돌진해, 부딪힌 대상에게 2 피해.' },
  archer: { name: '궁수', hp: 2, info: '화살표 방향으로 쏴서 처음 맞는 대상에게 2 피해.' },
  bomber: { name: '폭탄 도깨비', hp: 2, info: '마법사 옆에 오면 다음 턴 주변 8칸에 3 피해. 불에 맞으면 그 자리에서 터지고, 물에 맞으면 심지가 꺼져요.' },
};
const DIR4 = [[0, 1], [1, 0], [-1, 0], [0, -1]];
const DIR8 = [...DIR4, [1, 1], [1, -1], [-1, 1], [-1, -1]];

export const inB = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
export const tileAt = (s, x, y) => s.tiles[y * W + x];
export const unitAt = (s, x, y) => s.units.find((u) => u.x === x && u.y === y && u.hp > 0);
export const mageOf = (s) => s.units.find((u) => u.kind === 'mage');
export const enemies = (s) => s.units.filter((u) => u.kind !== 'mage' && u.hp > 0);
const ev = (s, e) => s.ev.push(e);
const sign = (v) => (v > 0 ? 1 : v < 0 ? -1 : 0);
const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));

/** Build a level state from its map rows ('.' floor, g grass, w water, # rock, M mage, C/A/B enemies). */
export function loadLevel(L) {
  const s = { level: L.id, tiles: [], units: [], inks: L.inks.slice(), ink: INK_PER_TURN, turn: 1, limit: L.limit || 0,
    goal: L.goal || 'kill', spawns: (L.spawns || []).map((p) => ({ ...p })), nextId: 1, undo: 1, over: null, ev: [],
    shocked: [], stats: { inkUsed: 0, strokes: 0, reacts: {} } };
  const ch = { C: 'charger', A: 'archer', B: 'bomber', M: 'mage' };
  L.map.forEach((row, y) => [...row.replace(/\s/g, '')].forEach((c, x) => {
    s.tiles.push({ k: c === 'g' ? 'grass' : c === 'w' ? 'water' : c === '#' ? 'rock' : 'floor', fire: 0, zap: 0 });
    if (ch[c]) addUnit(s, ch[c], x, y);
  }));
  for (const [x, y] of L.water || []) s.tiles[y * W + x].k = 'water';
  for (const u of enemies(s)) { planIntent(s, u); if (tileAt(s, u.x, u.y).k === 'water') u.wet = 2; }
  s.ev = [];
  return s;
}

function addUnit(s, kind, x, y) {
  const u = { id: s.nextId++, kind, x, y, hp: KINDS[kind].hp, max: KINDS[kind].hp, wet: 0, burn: 0, armed: false, dir: null };
  s.units.push(u);
  return u;
}

// ───────────────────────── damage & reactions ─────────────────────────
function react(s, name, x, y) {
  ev(s, { t: 'react', name, x, y });
  const key = name.replace(/ ×\d+$/, '');
  s.stats.reacts[key] = (s.stats.reacts[key] || 0) + 1;
}

export function damage(s, u, n, why) {
  if (!u || u.hp <= 0 || n <= 0) return;
  u.hp = Math.max(0, u.hp - n);
  ev(s, { t: 'dmg', id: u.id, x: u.x, y: u.y, n, why });
  if (u.hp <= 0) {
    ev(s, { t: 'die', id: u.id, x: u.x, y: u.y, kind: u.kind });
    if (u.kind === 'mage') s.over = 'lose';
  }
}

function explode(s, u) {
  if (u.hp <= 0) return;
  react(s, '폭발!', u.x, u.y);
  ev(s, { t: 'boom', x: u.x, y: u.y });
  const { x, y } = u;
  u.armed = false;
  damage(s, u, u.hp, 'boom');
  for (const [dx, dy] of DIR8) {
    if (!inB(x + dx, y + dy)) continue;
    const t = tileAt(s, x + dx, y + dy);
    if (t.k === 'grass' && !t.fire) { t.fire = 3; ev(s, { t: 'tile', x: x + dx, y: y + dy }); }
    const v = unitAt(s, x + dx, y + dy);
    if (v && v.kind === 'bomber') explode(s, v); else damage(s, v, 3, 'boom');
  }
}

/** Electric current through water tiles and wet units connected to (x, y). Each unit is shocked once per spell. */
function conduct(s, x, y, dmg) {
  const seen = new Set([`${x},${y}`]), q = [[x, y]], hit = [];
  while (q.length) {
    const [cx, cy] = q.shift();
    const u = unitAt(s, cx, cy);
    if (u && (u.wet || tileAt(s, cx, cy).k === 'water')) hit.push(u);
    for (const [dx, dy] of DIR4) {
      const nx = cx + dx, ny = cy + dy, k = `${nx},${ny}`;
      if (!inB(nx, ny) || seen.has(k)) continue;
      const nu = unitAt(s, nx, ny);
      if (tileAt(s, nx, ny).k === 'water' || (nu && nu.wet)) { seen.add(k); q.push([nx, ny]); }
    }
  }
  const fresh = hit.filter((u) => !s.shocked.includes(u.id));
  if (fresh.length) react(s, fresh.length > 1 ? `감전! ×${fresh.length}` : '감전!', x, y);
  for (const u of fresh) {
    s.shocked.push(u.id);
    ev(s, { t: 'shot', fx: x, fy: y, tx: u.x, ty: u.y, ink: 'zap' });
    damage(s, u, dmg, 'zap');
  }
  return fresh.length;
}

/** A spell of `ink` hits a unit with `base` damage. */
function hitUnit(s, u, ink, base) {
  if (!u || u.hp <= 0) return;
  if (ink === 'fire') {
    if (u.kind === 'bomber') { react(s, '유폭!', u.x, u.y); explode(s, u); return; }
    if (u.wet) {
      u.wet = 0;
      react(s, '증기 폭발!', u.x, u.y);
      damage(s, u, base + 1, 'fire');
      for (const [dx, dy] of DIR8) {
        const n = unitAt(s, u.x + dx, u.y + dy);
        if (n && n.kind !== 'mage') damage(s, n, 1, 'steam');
      }
      return;
    }
    damage(s, u, base, 'fire');
    if (u.hp > 0) u.burn = 1;
  } else if (ink === 'water') {
    u.wet = 2;
    if (u.burn) { u.burn = 0; react(s, '불 꺼짐', u.x, u.y); }
    if (u.armed) { u.armed = false; react(s, '심지 꺼짐', u.x, u.y); }
    damage(s, u, base, 'water');
  } else if (ink === 'zap') {
    if (u.wet || tileAt(s, u.x, u.y).k === 'water') { if (!s.shocked.includes(u.id)) conduct(s, u.x, u.y, base * 2); }
    else damage(s, u, base, 'zap');
  }
}

/** A spell of `ink` lands on a cell (terrain change). */
function hitCell(s, x, y, ink) {
  if (!inB(x, y) || !ink) return;
  const t = tileAt(s, x, y);
  if (t.k === 'rock') return;
  if (ink === 'fire') {
    if (t.k === 'water') { react(s, '치익', x, y); return; }
    if (t.k === 'grass' && !t.fire) react(s, '들불!', x, y);
    t.fire = t.k === 'grass' ? 3 : 2;
  } else if (ink === 'water') {
    if (t.fire) { t.fire = 0; react(s, '진화', x, y); }
    t.k = 'water';
  } else if (ink === 'zap') {
    if (t.k === 'water') conduct(s, x, y, 2);
    else t.zap = 1;
  }
  ev(s, { t: 'tile', x, y });
}

/** A unit enters or stands on a cell: water wets, fire burns, sparks shock. */
function cellEffect(s, u) {
  if (u.hp <= 0) return;
  const t = tileAt(s, u.x, u.y);
  if (t.k === 'water') { u.wet = 2; u.burn = 0; if (u.armed) u.armed = false; }
  if (t.fire) {
    if (u.kind === 'bomber') { react(s, '유폭!', u.x, u.y); explode(s, u); return; }
    damage(s, u, 1, 'fire');
    if (u.hp > 0) u.burn = 1;
  }
  if (t.zap && u.hp > 0) damage(s, u, 2, 'zap');
}

// ───────────────────────── player spells ─────────────────────────
/** Ink cost of a spell (see actionOf in shapes.js). */
export function costOf(a) {
  switch (a && a.type) {
    case 'bolt': return a.ink === 'zap' ? 3 : 2;
    case 'shove': return 1 + a.dist;
    case 'wall': return a.cells.length;
    case 'area': return 1 + a.cells.length;
    case 'chain': return 1 + a.ids.length;
    default: return 0;
  }
}

/** Apply a player spell. Returns false (state unchanged) if it is invalid or unaffordable. */
export function cast(s, a) {
  if (s.over || !a || !a.type) return false;
  const cost = costOf(a);
  if (cost > s.ink) return false;
  s.ink -= cost;
  s.stats.inkUsed += cost; s.stats.strokes++;
  s.shocked = [];
  const m = mageOf(s);
  if (a.type === 'bolt') {
    let x = m.x, y = m.y, hit = null;
    for (;;) {
      const nx = x + a.dir[0], ny = y + a.dir[1];
      if (!inB(nx, ny) || tileAt(s, nx, ny).k === 'rock') break;
      x = nx; y = ny;
      const u = unitAt(s, x, y);
      if (u) { hit = u; break; }
    }
    ev(s, { t: 'shot', fx: m.x, fy: m.y, tx: x, ty: y, ink: a.ink });
    if (hit) {
      if (a.ink === 'fire') hitCell(s, x, y, 'fire');
      hitUnit(s, hit, a.ink, a.ink === 'zap' ? 2 : 1);
      if (hit.hp > 0) push(s, hit, a.dir, a.ink === 'water' ? 2 : 1);
    } else if (x !== m.x || y !== m.y) hitCell(s, x, y, a.ink);
  } else if (a.type === 'shove') {
    const u = s.units.find((v) => v.id === a.id && v.hp > 0);
    if (u) push(s, u, a.dir, a.dist);
  } else if (a.type === 'wall') {
    for (const [x, y] of a.cells) if (!unitAt(s, x, y)) hitCell(s, x, y, a.ink); // 줄기 grows on empty cells only
  } else if (a.type === 'area') {
    for (const [x, y] of a.cells) hitCell(s, x, y, a.ink);
    for (const [x, y] of a.cells) { const u = unitAt(s, x, y); if (u) hitUnit(s, u, a.ink, a.ink === 'water' ? 0 : 1); }
  } else if (a.type === 'chain') { // 번개 연쇄: 1 each (젖은 적 2배 + 감전)
    let prev = m;
    for (const id of a.ids) {
      const u = s.units.find((v) => v.id === id && v.hp > 0);
      if (!u) continue;
      ev(s, { t: 'shot', fx: prev.x, fy: prev.y, tx: u.x, ty: u.y, ink: a.ink });
      hitUnit(s, u, 'zap', 1);
      prev = u;
    }
  }
  checkWin(s);
  return true;
}

/** Push a unit `dist` cells; blocked by edge / rock / unit → 충돌 (1 to it, 1 to the unit it hits). */
function push(s, u, dir, dist) {
  for (let i = 0; i < dist && u.hp > 0; i++) {
    const nx = u.x + dir[0], ny = u.y + dir[1];
    const blocker = inB(nx, ny) ? unitAt(s, nx, ny) : null;
    if (!inB(nx, ny) || tileAt(s, nx, ny).k === 'rock' || blocker) {
      react(s, '충돌!', u.x, u.y);
      damage(s, u, 1, 'bump');
      if (blocker) damage(s, blocker, 1, 'bump');
      return;
    }
    ev(s, { t: 'move', id: u.id, fx: u.x, fy: u.y, tx: nx, ty: ny });
    u.x = nx; u.y = ny;
    cellEffect(s, u);
  }
}

function checkWin(s) {
  if (s.over) return;
  if (mageOf(s).hp <= 0) s.over = 'lose';
  else if (s.goal === 'kill' && !enemies(s).length && !s.spawns.length) s.over = 'win';
}

// ───────────────────────── enemy intents ─────────────────────────
/** What an enemy's telegraphed attack covers right now: { path:[[x,y]], hit:[[x,y]], dmg }. */
export function intentOf(s, u) {
  if (u.hp <= 0) return null;
  if (u.kind === 'bomber') {
    if (!u.armed) return null;
    const hit = DIR8.map(([dx, dy]) => [u.x + dx, u.y + dy]).filter(([x, y]) => inB(x, y));
    return { path: [], hit, dmg: 3 };
  }
  if (!u.dir) return null;
  const path = [];
  let x = u.x, y = u.y;
  for (;;) {
    const nx = x + u.dir[0], ny = y + u.dir[1];
    if (!inB(nx, ny) || tileAt(s, nx, ny).k === 'rock') return { path, hit: [], dmg: 2 };
    if (unitAt(s, nx, ny)) return { path: u.kind === 'archer' ? [...path, [nx, ny]] : path, hit: [[nx, ny]], dmg: 2 };
    x = nx; y = ny;
    path.push([x, y]);
  }
}

function attack(s, u) {
  if (u.hp <= 0) return;
  if (u.kind === 'bomber') { if (u.armed) explode(s, u); return; }
  const it = intentOf(s, u);
  if (!it) return;
  if (u.kind === 'charger') {
    for (const [x, y] of it.path) {
      ev(s, { t: 'move', id: u.id, fx: u.x, fy: u.y, tx: x, ty: y });
      u.x = x; u.y = y;
      cellEffect(s, u);
      if (u.hp <= 0) return;
    }
    const v = it.hit.length && unitAt(s, ...it.hit[0]);
    if (v) { react(s, '쾅!', v.x, v.y); damage(s, v, 2, 'charge'); }
  } else if (u.kind === 'archer') {
    const last = it.hit[0] || it.path[it.path.length - 1] || [u.x, u.y];
    ev(s, { t: 'shot', fx: u.x, fy: u.y, tx: last[0], ty: last[1], ink: 'arrow' });
    if (it.hit.length) damage(s, unitAt(s, ...it.hit[0]), 2, 'arrow');
  }
}

/** Free cells reachable in ≤ n steps (BFS). */
function reach(s, u, n) {
  const out = [{ x: u.x, y: u.y, d: 0 }], seen = new Set([`${u.x},${u.y}`]);
  for (let i = 0; i < out.length; i++) {
    const c = out[i];
    if (c.d >= n) continue;
    for (const [dx, dy] of DIR4) {
      const x = c.x + dx, y = c.y + dy, k = `${x},${y}`;
      if (!inB(x, y) || seen.has(k) || tileAt(s, x, y).k === 'rock' || unitAt(s, x, y)) continue;
      seen.add(k);
      out.push({ x, y, d: c.d + 1 });
    }
  }
  return out;
}

const hazard = (s, x, y) => { const t = tileAt(s, x, y); return t.fire > 0 || t.zap > 0; };

/** Direction of a rock-free straight line from (x, y) to the mage, or null. */
function lineTo(s, x, y, m) {
  if ((x !== m.x && y !== m.y) || (x === m.x && y === m.y)) return null;
  const dir = [sign(m.x - x), sign(m.y - y)];
  for (let cx = x + dir[0], cy = y + dir[1]; cx !== m.x || cy !== m.y; cx += dir[0], cy += dir[1]) if (tileAt(s, cx, cy).k === 'rock') return null;
  return dir;
}

function planIntent(s, u) {
  const m = mageOf(s);
  if (u.kind === 'bomber') { u.armed = cheb(u, m) <= 1 && tileAt(s, u.x, u.y).k !== 'water'; return; }
  u.dir = lineTo(s, u.x, u.y, m) || [0, 1];
}

/** Move (≤ 2 steps) and choose the next telegraphed attack. */
function moveAndPlan(s, u) {
  if (u.hp <= 0) return;
  const m = mageOf(s);
  let best = null, bestScore = -Infinity;
  for (const c of reach(s, u, 2)) {
    let sc = -c.d * 0.1 - (hazard(s, c.x, c.y) ? 50 : 0);
    const d = Math.abs(c.x - m.x) + Math.abs(c.y - m.y);
    if (u.kind === 'bomber') sc += -cheb(c, m) * 10 - d;
    else {
      const dir = lineTo(s, c.x, c.y, m);
      if (dir) sc += 100 + (u.kind === 'archer' ? Math.min(d, 4) : -d);
      else sc += -Math.min(Math.abs(c.x - m.x), Math.abs(c.y - m.y)) * 5 - d;
      if (u.kind === 'archer' && cheb(c, m) <= 1) sc -= 30;
    }
    if (sc > bestScore) { bestScore = sc; best = c; }
  }
  if (best && (best.x !== u.x || best.y !== u.y)) {
    ev(s, { t: 'move', id: u.id, fx: u.x, fy: u.y, tx: best.x, ty: best.y });
    u.x = best.x; u.y = best.y;
    cellEffect(s, u);
  }
  if (u.hp > 0) planIntent(s, u);
}

/** Spawns that appear at the end of this turn (telegraphed on the board). */
export const dueSpawns = (s) => s.spawns.filter((p) => p.turn === s.turn + 1);

/** The enemy turn as separate steps, so the UI can play them one by one. Each step mutates s. */
export function enemySteps(s) {
  const steps = [() => {
    for (const u of s.units) {
      if (u.hp <= 0) continue;
      if (u.burn > 0) { u.burn--; damage(s, u, 1, 'burn'); }
      if (u.wet > 0 && tileAt(s, u.x, u.y).k !== 'water') u.wet--;
    }
  }];
  for (const u of enemies(s)) steps.push(() => attack(s, u));
  steps.push(() => {
    for (const u of s.units) if (u.hp > 0 && u.kind !== 'mage' && hazard(s, u.x, u.y)) cellEffect(s, u);
    for (const t of s.tiles) t.zap = 0;
  });
  steps.push(() => {
    for (const p of dueSpawns(s)) {
      if (unitAt(s, p.x, p.y)) { p.turn++; continue; }
      const u = addUnit(s, p.kind, p.x, p.y);
      ev(s, { t: 'spawn', id: u.id, x: u.x, y: u.y });
      p.done = true;
    }
    s.spawns = s.spawns.filter((p) => !p.done);
  });
  steps.push(() => { for (const u of enemies(s)) moveAndPlan(s, u); });
  steps.push(() => endRound(s));
  return steps;
}

function endRound(s) {
  const lit = [];
  s.tiles.forEach((t, i) => { if (t.fire && t.k === 'grass') lit.push(i); });
  for (const i of lit) {
    const x = i % W, y = (i / W) | 0;
    for (const [dx, dy] of DIR4) {
      if (!inB(x + dx, y + dy)) continue;
      const n = tileAt(s, x + dx, y + dy);
      if (n.k === 'grass' && !n.fire) { n.fire = 3; ev(s, { t: 'tile', x: x + dx, y: y + dy }); }
    }
  }
  s.tiles.forEach((t, i) => {
    if (!t.fire || (t.k === 'grass' && !lit.includes(i))) return; // freshly lit grass keeps its full timer
    t.fire--;
    if (!t.fire && t.k === 'grass') t.k = 'floor';
  });
  if (mageOf(s).hp <= 0) s.over = 'lose';
  else if (s.goal === 'survive' && s.turn >= s.limit) s.over = 'win';
  else if (s.goal === 'kill' && !enemies(s).length && !s.spawns.length) s.over = 'win';
  else if (s.goal === 'kill' && s.limit && s.turn >= s.limit) s.over = 'lose';
  if (!s.over) { s.turn++; s.ink = INK_PER_TURN; }
}

/** Run the whole enemy turn at once (tests, solver). */
export function endTurn(s) { for (const f of enemySteps(s)) { if (s.over === 'lose') break; f(); } }
