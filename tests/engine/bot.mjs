// Reusable bot input for headless sims and balance runs. Shape = Input (move, drawing, stroke, poll()).
// Reads Game.world / Game.state and emits synthetic CastGestures in LOGICAL screen coordinates.
//   skill 'novice' | 'decent' | 'expert' → reaction time, aim error, quality distribution, dodge use.
// Usage: const bot = createBot(game, {skill:'decent', seed:1}); each frame: game.update(dt, bot).
import { createGame } from '../../src/js/core/game.js';
import { bfsField, descend } from '../../src/js/core/physics.js';
import { inZone } from '../../src/js/core/ai/common.js';
import { makeRng } from '../../src/js/core/util.js';

export const SKILLS = {
  novice: { react: 0.45, aim: 14, castGap: [1.0, 1.6], draw: [0.5, 0.8], q: [0.1, 0.55, 0.25, 0.1], dodge: 0.35, ward: 0.3, beat: 0 },
  decent: { react: 0.28, aim: 7, castGap: [0.6, 1.1], draw: [0.35, 0.6], q: [0.25, 0.57, 0.13, 0.05], dodge: 0.75, ward: 0.6, beat: 0.3 },
  expert: { react: 0.16, aim: 3, castGap: [0.35, 0.7], draw: [0.25, 0.4], q: [0.5, 0.42, 0.07, 0.01], dodge: 0.95, ward: 0.85, beat: 0.8 },
};
const QUALS = ['perfect', 'good', 'faint', 'fail'];
const REWARD_PREF = { shape: 6, upgrade: 5, sub: 4, heal: 3, maxHp: 2, maxInk: 1 };

export function createBot(game, opts) {
  const o = opts || {};
  const S = SKILLS[o.skill] || SKILLS.decent;
  const rng = makeRng(o.seed || 7);
  const G = game._G;
  const bot = { move: { x: 0, y: 0 }, drawing: false, stroke: null, skill: o.skill || 'decent', casts: 0 };
  let queue = [], nextCast = 0.8, drawEnd = 0, planned = null, field = null, fieldT = 0, fieldTarget = '';
  let pendingChoices = null;
  const seen = new Map(); // telegraph object → time first noticed
  game.on('reward', (choices) => { pendingChoices = choices; });

  const toScreen = (x, y) => ({ x: x - G.world.camera.x, y: y - G.world.camera.y });

  function gesture(shape, wx, wy, extra) {
    const err = S.aim;
    const cx = wx + rng.range(-err, err), cy = wy + rng.range(-err, err);
    const c = toScreen(cx, cy);
    let q = 'good';
    let r = rng.next(), acc = 0;
    for (let i = 0; i < 4; i++) { acc += S.q[i]; if (r <= acc) { q = QUALS[i]; break; } }
    const size = extra && extra.size || rng.range(60, 110);
    const start = extra && extra.start ? toScreen(extra.start.x, extra.start.y) : { x: c.x - size / 2, y: c.y };
    const end = extra && extra.end ? toScreen(extra.end.x, extra.end.y) : { x: c.x + size / 2, y: c.y };
    let dx = end.x - start.x, dy = end.y - start.y;
    if (extra && extra.dir) { dx = extra.dir.x; dy = extra.dir.y; }
    const l = Math.hypot(dx, dy) || 1;
    const pts = [];
    for (let i = 0; i <= 12; i++) { const a = (i / 12) * Math.PI * 2; pts.push({ x: c.x + Math.cos(a) * size / 2, y: c.y + Math.sin(a) * size / 2, t: i * 0.03 }); }
    return {
      shape: q === 'fail' ? null : shape, quality: q, score: q === 'perfect' ? 0.95 : q === 'good' ? 0.8 : q === 'faint' ? 0.6 : 0.3,
      reason: q === 'fail' ? '모양이 애매해요' : undefined, points: pts, center: c, start, end,
      dir: { x: dx / l, y: dy / l }, size, length: extra && extra.length || size * 2.2, duration: 0.4, mirrored: false,
    };
  }

  function threatened(p, now) {
    let worst = null;
    for (const e of G.world.enemies) {
      const T = e.tele; if (!T) continue;
      if (!seen.has(T)) seen.set(T, now);
      if (now - seen.get(T) < S.react) continue;
      for (const z of T.zones) {
        const margin = T.kind === 'shot' || T.kind === 'spread' ? 4 : 6;
        if (inZone(z, p.x, p.y - 4, p.r + margin)) { const left = T.dur - T.t; if (!worst || left < worst.left) worst = { z, left, e, T }; }
      }
    }
    return worst;
  }

  function escapeDir(p, z) {
    if (z.type === 'circle') { const dx = p.x - z.x, dy = p.y - z.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; }
    const dx = z.x2 - z.x, dy = z.y2 - z.y, l = Math.hypot(dx, dy) || 1;
    let nx = -dy / l, ny = dx / l;
    if ((p.x - z.x) * nx + (p.y - z.y) * ny < 0) { nx = -nx; ny = -ny; }
    return { x: nx, y: ny };
  }

  function navTo(p, tx, ty, key) {
    if (!field || fieldTarget !== key || G.rtime > fieldT) { field = bfsField(G.world, tx, ty, field); fieldTarget = key; fieldT = G.rtime + 0.5; }
    const out = { x: 0, y: 0 };
    if (Math.hypot(tx - p.x, ty - p.y) < 14 || !descend(G.world, field, p.x, p.y, out)) { const dx = tx - p.x, dy = ty - p.y, l = Math.hypot(dx, dy) || 1; return { x: dx / l, y: dy / l }; }
    return out;
  }

  function chooseCast(p) {
    const es = G.world.enemies.filter((e) => !e.dead);
    const st = game.state, shapes = st.shapes, has = (s) => shapes.indexOf(s) >= 0;
    if (!es.length) return null;
    if (st.sequence && G.boss && G.boss.shielded) {
      const s = st.sequence[st.sequenceIndex];
      if (has(s)) return castAt(s, G.boss);
    }
    let near = es[0], nd = 1e9;
    for (const e of es) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < nd) { nd = d; near = e; } }
    if (has('star') && st.ink >= st.maxInk * 0.8 && (G.boss || es.length >= 4)) return castAt('star', { x: p.x, y: p.y - 6 }, { size: 120 });
    // cluster
    let best = null, bc = 0;
    for (const e of es) { let c = 0; for (const f of es) if (Math.hypot(f.x - e.x, f.y - e.y) < 45) c++; if (c > bc) { bc = c; best = e; } }
    if (bc >= 3 && has('spiral') && st.ink > 35) return castAt('spiral', best, { size: 110 });
    if (es.length >= 2 && has('zig') && st.ink > 25 && rng.chance(0.5)) return castAt('zig', near);
    if (es.length >= 2 && rng.chance(0.45)) {
      const a = near, b = es.find((e) => e !== a && Math.hypot(e.x - a.x, e.y - a.y) < 110);
      if (b) return castAt('line', { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 - 4 }, { start: { x: a.x - (b.x - a.x) * 0.2, y: a.y - 4 }, end: { x: b.x + (b.x - a.x) * 0.2, y: b.y - 4 } });
    }
    if (has('arrow') && rng.chance(0.25)) { const dx = near.x - p.x, dy = near.y - p.y, l = Math.hypot(dx, dy) || 1; return castAt('arrow', { x: p.x + dx / 2, y: p.y + dy / 2 }, { dir: { x: dx / l, y: dy / l } }); }
    if (has('vee') && rng.chance(0.2) && nd < 90) return castAt('vee', { x: (near.x + p.x) / 2, y: (near.y + p.y) / 2 });
    if (nd < 26 && rng.chance(0.5)) return castAt('line', { x: near.x, y: near.y - 4 }, { start: { x: near.x - 30, y: near.y - 4 }, end: { x: near.x + 30, y: near.y - 4 } });
    return castAt('tri', { x: near.x, y: near.y - near.r * 0.5 });
  }
  const castAt = (shape, pos, extra) => ({ shape, x: pos.x, y: pos.y, extra });

  bot.poll = () => {
    const out = queue; queue = [];
    const now = G.rtime, p = G.world.player, st = game.state;
    if (pendingChoices && game.state.pendingReward) {
      const ch = pendingChoices; pendingChoices = null;
      let bi = 0, bs = -1;
      ch.forEach((c, i) => { let s = REWARD_PREF[c.kind] || 0; if (c.kind === 'heal' && st.hp < st.maxHp * 0.5) s = 10; if (s > bs) { bs = s; bi = i; } });
      game.chooseReward(bi);
    }
    if (!p || p.dead) { bot.move.x = bot.move.y = 0; return out; }
    // finish an in-progress stroke
    if (bot.drawing && now >= drawEnd) {
      bot.drawing = false;
      if (planned) {
        out.push({ type: 'cast', g: gesture(planned.shape, planned.x, planned.y, planned.extra) });
        bot.casts++;
        if (G.rule && G.rule.id === 'arcane' && rng.chance(S.beat)) queue.push({ type: 'tap', x: 200, y: 100 });
        planned = null;
      }
      nextCast = now + rng.range(S.castGap[0], S.castGap[1]);
    }
    // threats
    const th = threatened(p, now);
    let mx = 0, my = 0;
    if (th) {
      const d = escapeDir(p, th.z); mx = d.x; my = d.y;
      if (th.left < 0.3 && st.dodgeCd <= 0 && rng.chance(S.dodge)) out.push({ type: 'dodge' });
      else if (th.left < 0.45 && !bot.drawing && st.shapes.indexOf('circle') >= 0 && st.ink > 25 && st.shield <= 0 && rng.chance(S.ward * 0.2)) {
        out.push({ type: 'cast', g: gesture('circle', p.x, p.y - 6, { size: 50 }) }); bot.casts++;
      }
    } else {
      // dodge incoming bullets
      for (const q of G.world.projectiles) {
        if (q.owner !== 'enemy') continue;
        const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy);
        if (d > 40) continue;
        const sp = Math.hypot(q.vx, q.vy) || 1;
        if ((q.vx * dx + q.vy * dy) / (sp * d) > 0.85) { mx += -q.vy / sp; my += q.vx / sp; }
      }
      const es = G.world.enemies;
      if (es.length) {
        let near = null, nd = 1e9;
        for (const e of es) { const d = Math.hypot(e.x - p.x, e.y - p.y); if (d < nd) { nd = d; near = e; } }
        const want = 75;
        if (nd < want - 15) { mx += (p.x - near.x) / nd; my += (p.y - near.y) / nd; }
        else if (nd > want + 40) { const d = navTo(p, near.x, near.y, 'e'); mx += d.x * 0.7; my += d.y * 0.7; }
        else { mx += -(near.y - p.y) / nd * 0.5; my += (near.x - p.x) / nd * 0.5; }
      } else if (G.world.chest && !G.world.chest.opened) { const d = navTo(p, G.world.chest.x, G.world.chest.y, 'chest'); mx = d.x; my = d.y; }
      else if (!G.world.doorsLocked && G.world.exit) { const ex = (G.world.exit.tx + 0.5) * 16, ey = (G.world.exit.ty + 0.5) * 16; const d = navTo(p, ex, ey, 'exit'); mx = d.x; my = d.y; }
    }
    const l = Math.hypot(mx, my);
    bot.move.x = l > 1 ? mx / l : mx; bot.move.y = l > 1 ? my / l : my;
    // start a new stroke
    if (!bot.drawing && now >= nextCast && !st.pendingReward && st.focus > 0.3) {
      let wantBeat = G.rule && G.rule.id === 'lightning' && rng.chance(S.beat);
      const plan = chooseCast(p);
      // rule awareness: decent/expert players let fire heat cool and avoid paying shadow's price at low HP
      const rid = G.rule && G.rule.id;
      const careful = bot.skill !== 'novice';
      const hold = careful && ((rid === 'fire' && G.rule.heat >= G.rule.k.maxHeat - 1) || (rid === 'shadow' && st.ink < 22 && st.hp < st.maxHp * 0.6));
      if (plan && !hold && (st.ink > 18 || rid === 'shadow')) {
        planned = plan; bot.drawing = true;
        let dur = rng.range(S.draw[0], S.draw[1]);
        if (wantBeat) { const k = G.rule.k.beat; const endT = now + dur; dur += (k - (endT % k)) % k; }
        drawEnd = now + dur;
      } else nextCast = now + 0.3;
    }
    return out;
  };
  return bot;
}

/**
 * Runs a headless game with a bot. Returns {result:'death'|'victory'|'floor'|'timeout', floorsCleared, stats, time}.
 * opts: {data, element, skill, seed, maxTime (s, game time), untilFloor (stop after clearing this floor)}
 */
export function runSim(opts) {
  const game = createGame({ data: opts.data, element: opts.element, sub: opts.sub, seed: opts.seed || 1, mode: 'sim' });
  const bot = createBot(game, { skill: opts.skill, seed: (opts.seed || 1) * 31 + 7 });
  let floorsCleared = 0, result = 'timeout';
  game.on('floorClear', (f) => { floorsCleared = Math.max(floorsCleared, f); });
  game.on('death', () => { result = 'death'; });
  game.on('victory', () => { result = 'victory'; floorsCleared = 3; });
  const dt = 1 / 60, maxT = opts.maxTime || 900;
  let t = 0;
  while (t < maxT) {
    game.update(dt, bot);
    if (opts.onFrame) opts.onFrame(game, t);
    t += dt;
    if (game.state.over) break;
    if (opts.untilFloor && floorsCleared >= opts.untilFloor) { result = 'floor'; break; }
  }
  return { result, floorsCleared, stats: Object.assign({}, game.stats), time: t, game };
}
