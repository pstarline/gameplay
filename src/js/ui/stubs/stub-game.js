// STUB — stands in for src/js/core/game.js (engine team) only when the real module fails to import.
// A tiny arena that honours the Game API from src/js/contract.js so the UI can be built and tested.
// `game.debug` hooks exist only here (e2e tests use them to reach death/reward/boss screens).
import { VIEW_W, VIEW_H, START_SHAPES, SHAPES, ENEMY_IDS, BOSS_IDS } from '../../legacy-contract.js';

const RULE_MAX = { fire: 10, ice: 1, water: 3, wind: 1, earth: 1, lightning: 5, light: 5, shadow: 1, nature: 1, arcane: 3 };

export function createGame({ art, data, element = 'fire', sub = null, checkpoint = null, mode = 'run' } = {}) {
  const ED = data.ELEMENT_DATA;
  const handlers = {};
  const emit = (ev, ...a) => (handlers[ev] || []).slice().forEach((f) => { try { f(...a); } catch (e) { setTimeout(() => { throw e; }); } });
  const cp = checkpoint || {};
  const s = {
    hp: cp.hp ?? 6, maxHp: cp.maxHp ?? 6, ink: 100, maxInk: 100, focus: 3, maxFocus: 3,
    floor: cp.floor ?? 1, room: cp.room ?? 1, roomsPerFloor: 7, element, sub: cp.sub ?? sub,
    shapes: (cp.shapes || START_SHAPES).slice(), rule: { name: ED[element].rule, value: 0, max: RULE_MAX[element], label: '' },
    combo: 0, statuses: [], boss: null, beat: 0, timeScale: 1, dodgeCd: 0, pendingReward: null,
    twist: null, sequence: null, fog: null,
  };
  const stats = { time: 0, casts: 0, perfect: 0, good: 0, faint: 0, fizzles: 0, accuracy: 0, kills: 0, damageTaken: 0, bestCombo: 0, rooms: 0, floor: s.floor };
  const player = { x: VIEW_W / 2, y: VIEW_H / 2 + 20, face: 1, anim: 'idle', hurtT: 0 };
  const world = { player, enemies: [], projectiles: [], fx: [] };
  let paused = false, t = 0, spawnLeft = 0, over = false, comboT = 0, clearT = 0;

  function spawn(id, boss) {
    const def = boss ? data.BOSSES[id] : data.ENEMIES[id];
    const hp = boss ? 300 : 20;
    const e = { id, def, x: 40 + Math.random() * (VIEW_W - 80), y: 40 + Math.random() * 60, hp, maxHp: hp, flash: 0, boss, tell: 0 };
    world.enemies.push(e);
    if (boss) { s.boss = { name: def.name, hp, maxHp: hp, phase: 1 }; emit('bossStart', def); }
  }
  function startRoom() {
    world.enemies.length = 0;
    if (mode === 'practice') { world.enemies.push({ id: 'dummy', def: { name: '허수아비' }, x: VIEW_W * 0.68, y: VIEW_H * 0.5, hp: 1e9, maxHp: 1e9, flash: 0, dummy: true, tell: 0 }); return; }
    emit('roomStart', s.room);
    if (s.room === s.roomsPerFloor) spawn(BOSS_IDS[s.floor - 1], true);
    else { spawnLeft = 2 + s.room; for (let i = 0; i < 2; i++) { spawn(ENEMY_IDS[(s.floor - 1) * 6 + ((s.room + i) % 6)]); spawnLeft--; } }
  }
  function hitEnemy(e, dmg, el) {
    if (e.dummy) { e.flash = 0.15; emit('hit', e, dmg, el, false); return; }
    e.hp -= dmg; e.flash = 0.15; emit('hit', e, dmg, el, false);
    if (e.boss) {
      s.boss.hp = Math.max(0, e.hp);
      if (s.boss.phase === 1 && e.hp < e.maxHp / 2) { s.boss.phase = 2; setTwist(['inkfog', 'mirror', 'sequence'][s.floor - 1]); emit('bossPhase', 2, s.twist); }
    }
    if (e.hp <= 0) {
      world.enemies.splice(world.enemies.indexOf(e), 1); stats.kills++; emit('kill', e);
      if (e.boss) { s.boss = null; setTwist(null); }
    }
  }
  function setTwist(tw) {
    s.twist = tw;
    s.fog = tw === 'inkfog' ? [{ x: 250, y: 30, w: 70, h: 60 }, { x: 300, y: 120, w: 60, h: 70 }] : null;
    s.sequence = tw === 'sequence' ? ['tri', 'circle', 'line'] : null; s.sequenceIndex = 0;
  }
  function cast(g) {
    if (g.quality === 'fail' || !g.shape) { stats.fizzles++; emit('fizzle', g.reason || '모양이 애매해요'); return; }
    if (!s.shapes.includes(g.shape)) { stats.fizzles++; emit('fizzle', '아직 모르는 룬이에요'); return; }
    const spell = data.SPELLS.find((sp) => sp.id === `${element}.${g.shape}`);
    if (s.ink < 10) { stats.fizzles++; emit('fizzle', '잉크가 부족해요'); return; }
    s.ink -= Math.min(s.ink, spell.cost); stats.casts++; stats[g.quality]++;
    s.combo++; comboT = 2.5; stats.bestCombo = Math.max(stats.bestCombo, s.combo);
    s.rule.value = (s.rule.value + 1) % (s.rule.max + 1);
    player.anim = 'cast';
    emit('cast', spell, g);
    let target = null, best = 1e9;
    for (const e of world.enemies) { const d = Math.hypot(e.x - g.center.x, e.y - g.center.y); if (d < best) { best = d; target = e; } }
    if (target) world.projectiles.push({ x: player.x, y: player.y - 10, tx: target, el: element, dmg: 12 * (g.quality === 'perfect' ? 1.3 : 1), life: 2 });
  }

  const game = {
    get state() { return s; }, get stats() { stats.time = t; stats.accuracy = stats.casts / Math.max(1, stats.casts + stats.fizzles); stats.floor = s.floor; return { ...stats }; },
    world,
    on(ev, fn) { (handlers[ev] = handlers[ev] || []).push(fn); },
    off(ev, fn) { handlers[ev] = (handlers[ev] || []).filter((f) => f !== fn); },
    pause(v) { paused = !!v; },
    chooseReward(i) {
      const c = s.pendingReward && s.pendingReward[i]; if (!c) return; s.pendingReward = null;
      if (c.kind === 'shape' && !s.shapes.includes(c.target)) { s.shapes.push(c.target); emit('learn', c.target); }
      if (c.kind === 'maxHp') { s.maxHp += 2; s.hp += 2; }
      if (c.kind === 'heal') s.hp = s.maxHp;
      s.room++; if (s.room > s.roomsPerFloor) { emit('floorClear', s.floor); s.floor++; s.room = 1; }
      if (s.floor > 3) { over = true; emit('victory', game.stats); return; }
      startRoom();
    },
    checkpoint() { return { floor: s.floor, room: s.room, hp: s.hp, maxHp: s.maxHp, shapes: s.shapes.slice(), sub: s.sub }; },
    update(dt, input) {
      const evs = input && input.poll ? input.poll() : [];
      if (paused || over) return;
      s.timeScale = input && input.drawing && s.focus > 0 ? 0.3 : 1;
      s.focus = input && input.drawing ? Math.max(0, s.focus - dt) : Math.min(s.maxFocus, s.focus + 0.6 * dt);
      const gdt = dt * s.timeScale; t += dt;
      for (const ev of evs) {
        if (ev.type === 'cast') cast(ev.g);
        else if (ev.type === 'dodge' && s.dodgeCd <= 0) { s.dodgeCd = 1.2; emit('dodge'); }
      }
      s.dodgeCd = Math.max(0, s.dodgeCd - dt); s.beat = (t / 0.6) % 1;
      s.ink = Math.min(s.maxInk, s.ink + 14 * gdt);
      if ((comboT -= gdt) <= 0) s.combo = 0;
      const mv = (input && input.move) || { x: 0, y: 0 };
      player.x = Math.max(12, Math.min(VIEW_W - 12, player.x + mv.x * 70 * gdt));
      player.y = Math.max(28, Math.min(VIEW_H - 10, player.y + mv.y * 70 * gdt));
      if (mv.x) player.face = Math.sign(mv.x);
      if (player.anim !== 'cast' || Math.random() < 0.05) player.anim = mv.x || mv.y ? 'walk' : 'idle';
      player.hurtT = Math.max(0, player.hurtT - dt);
      for (const p of world.projectiles.slice()) {
        p.life -= gdt; const dx = p.tx.x - p.x, dy = p.tx.y - 8 - p.y, d = Math.hypot(dx, dy);
        if (d < 6 || !world.enemies.includes(p.tx) || p.life <= 0) { world.projectiles.splice(world.projectiles.indexOf(p), 1); if (d < 6 && world.enemies.includes(p.tx)) hitEnemy(p.tx, p.dmg, p.el); continue; }
        p.x += dx / d * 220 * gdt; p.y += dy / d * 220 * gdt;
      }
      for (const e of world.enemies) {
        e.flash = Math.max(0, e.flash - dt); if (e.dummy) continue;
        const dx = player.x - e.x, dy = player.y - e.y, d = Math.hypot(dx, dy);
        if (d > 14) { e.x += dx / d * 22 * gdt; e.y += dy / d * 22 * gdt; e.tell = 0; }
        else if ((e.tell += gdt) > 0.8) {
          e.tell = 0; if (player.hurtT <= 0) { s.hp -= 1; stats.damageTaken++; player.hurtT = 1; emit('hurt', 1, e); }
        } else if (e.tell > 0 && e.tell - gdt <= 0) emit('telegraph', e, e.def.attacks?.[0]);
      }
      if (s.hp <= 0 && !over) { over = true; s.hp = 0; emit('death', game.stats); return; }
      if (mode === 'run' && !world.enemies.length && !s.pendingReward) {
        if (spawnLeft > 0) { spawn(ENEMY_IDS[(s.floor - 1) * 6 + (spawnLeft % 6)]); spawnLeft--; }
        else if ((clearT += dt) > 0.6) { clearT = 0; stats.rooms++; emit('roomClear'); game.debug.reward(); }
      }
    },
    render(ctx) {
      const theme = mode === 'practice' ? 'practice' : ['crypt', 'library', 'tower'][s.floor - 1] || 'crypt';
      for (let y = 0; y < VIEW_H; y += 16) for (let x = 0; x < VIEW_W; x += 16) art.drawTile(ctx, theme, y < 16 ? 'wall' : 'floor0', x, y);
      for (const e of world.enemies) {
        if (e.tell > 0) { ctx.fillStyle = 'rgba(224,74,74,0.35)'; ctx.fillRect(e.x - 14, e.y - 8, 28, 16); }
        art.drawSprite(ctx, e.dummy ? 'dummy' : e.def.sprite || 'enemy', 'idle', t, e.x, e.y, { flash: e.flash > 0 ? 1 : 0 });
      }
      for (const p of world.projectiles) { ctx.fillStyle = art.palette(p.el).light; ctx.fillRect(Math.round(p.x) - 2, Math.round(p.y) - 2, 4, 4); }
      art.drawSprite(ctx, `wizard.${element}`, player.anim, t, player.x, player.y, { flip: player.face < 0, alpha: player.hurtT > 0 && (t * 20 | 0) % 2 ? 0.4 : 1 });
      if (s.fog) { ctx.fillStyle = 'rgba(14,8,24,0.88)'; for (const r of s.fog) ctx.fillRect(r.x, r.y, r.w, r.h); } // the real engine draws fog too
    },
    debug: {
      die() { s.hp = 0; },
      clearRoom() { world.enemies.length = 0; spawnLeft = 0; },
      reward() {
        const unknown = SHAPES.filter((sh) => !s.shapes.includes(sh) && sh !== 'star');
        const sp = data.SPELLS.find((x) => x.id === `${element}.${s.shapes[0]}`);
        s.pendingReward = [
          unknown[0] ? { id: 'learn', kind: 'shape', target: unknown[0], title: `새 룬: ${data.SPELLS.find((x) => x.id === `${element}.${unknown[0]}`).name}`, desc: data.SPELLS.find((x) => x.id === `${element}.${unknown[0]}`).desc, icon: { kind: 'spell', id: `${element}.${unknown[0]}` } } : null,
          { id: 'up', kind: 'upgrade', target: sp.id, title: `${sp.name} 강화`, desc: `${sp.name}의 피해가 20% 늘어나요. 완벽하게 그렸을 때의 추가 효과도 함께 강해져요.`, icon: { kind: 'spell', id: sp.id } },
          { id: 'hp', kind: 'maxHp', title: '최대 체력 +2', desc: '최대 체력이 2 늘어나고, 늘어난 만큼 바로 회복해요.', icon: { kind: 'reward', id: 'maxHp' } },
        ].filter(Boolean);
        emit('reward', s.pendingReward);
      },
      boss() { world.enemies.length = 0; s.room = s.roomsPerFloor; spawn(BOSS_IDS[s.floor - 1], true); },
      twist(tw) { setTwist(tw); emit('bossPhase', 2, tw); },
      hurt() { s.hp -= 1; emit('hurt', 1, null); },
    },
  };
  startRoom();
  return game;
}
