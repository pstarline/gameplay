// STUB — stands in for src/js/duel/index.js (duel team) when it is missing or ?stub=game.
// A tiny duel that honours the v2 Game API: one foe cycles telegraphed strike / missile / channel /
// guard intents and reacts to casts (parry, block, reflect, interrupt, guard break, wrong answers).
// `game.debug` exists only here (e2e uses it to reach the result screens quickly).
import { ARENA, ROLE_OF, MOVE_ANSWER, TIMING, QUALITY_MUL, THEMES } from '../../contract.js';
import { makeRng, foeIdFor, introOf, buildChoices, applyChoice, advanceRun, tutorialSteps, startShapes } from './stub-run.js';

const MOVES = {
  strike: { tell: 1.1, dmg: 12, name: '내려베기' },
  missile: { tell: 1.0, dmg: 10, name: '영혼탄', flight: 0.6 },
  channel: { tell: 2.6, dmg: 24, name: '어둠의 의식' },
  guard: { tell: 3.0, dmg: 0, name: '방패 세우기' },
};
const CYCLE = ['strike', 'missile', 'strike', 'channel', 'guard', 'missile'];
const INK = { attack: 12, ward: 14, reflect: 14, interrupt: 10, break: 16, burst: 18, curse: 20, ult: 80 };
const POWER = { attack: 10, burst: 16, curse: 8, ult: 40, break: 4, interrupt: 4 };

const MODES = ['run', 'daily', 'practice', 'tutorial', 'm1', 'sim'];

export function createGame({ art, data, element = 'fire', mode = 'm1', settings = {}, seed = 1, foe: foeOpt = null, ascension = 0, checkpoint = null } = {}) {
  if (!MODES.includes(mode)) throw new TypeError(`createGame: unknown mode ${mode}`);
  const handlers = {};
  const emit = (ev, ...a) => (handlers[ev] || []).slice().forEach((f) => { try { f(...a); } catch (e) { setTimeout(() => { throw e; }); } });
  const runMode = mode === 'run' || mode === 'daily';
  const rng = makeRng(seed);
  const foeDefOf = (id) => (data && data.foes && data.foes[id]) || { name: '묘지 기사', hp: 160 };
  const spellOf = (shape) => {
    const s = (data && data.spells && data.spells[element] && data.spells[element][shape])
      || (data && Array.isArray(data.SPELLS) && data.SPELLS.find((x) => x.id === `${element}.${shape}`));
    return { id: `${element}.${shape}`, el: element, element, shape, role: ROLE_OF[shape], name: (s && s.name) || shape, ink: (s && s.ink) || INK[ROLE_OF[shape]] };
  };
  const elDef = (data && ((data.elements && data.elements[element]) || (data.ELEMENT_DATA && data.ELEMENT_DATA[element]))) || {};
  const ruleName = (elDef.rule && (elDef.rule.name || elDef.rule)) || '규칙';
  const s = {
    player: { hp: 100, maxHp: 100, ink: 100, maxInk: 100, focus: TIMING.focusMax, maxFocus: TIMING.focusMax, shield: null, reflect: null,
      combo: 0, statuses: [], rule: { name: ruleName, value: 0, max: 5, label: '' } },
    enemy: null,
    floor: 1, duel: 1, duelsPerFloor: runMode ? 4 : 1, element, shapes: startShapes(mode), timeScale: 1, paused: false, over: null,
    twist: null, smears: [], sequence: null, sequenceIndex: 0, pendingReward: null,
    showIntent: settings.showIntent !== false, lastCast: null, ascension,
    run: { floor: 1, duel: 1, duelsPerFloor: runMode ? 4 : 1, hp: 100, relics: [], history: [] },
    tutorial: null, intro: null, fx: { shake: 0, hitstop: 0, flash: 0 },
  };
  if (mode === 'tutorial') {
    const steps = tutorialSteps(data);
    s.tutorial = { step: 0, steps: steps.length, text: steps[0].text, expect: steps[0].expect, done: false, advice: null, list: steps };
  }
  const stats = { duelsWon: 0, time: 0, casts: 0, accuracy: 0, parries: 0, perfectReflects: 0, perfectInterrupts: 0, bestCombo: 0, damageTaken: 0, fizzles: 0, wrong: 0, good: 0 };
  let t = 0, gap = 1.6, step = 0, hurtT = 0, attackT = 0, missile = null, smearT = 0, handAnim = 'idle', handT = 0, started = false;
  const fx = [];
  const P = s.player;
  const cp = checkpoint && checkpoint.v === 'stub' ? checkpoint : null;
  if (cp) { // resume at the start of the saved duel
    Object.assign(s.run, { floor: cp.floor || 1, duel: cp.duel || 1, relics: (cp.relics || []).slice() });
    s.floor = s.run.floor; s.duel = s.run.duel; P.hp = cp.hp || P.hp; if (Array.isArray(cp.shapes)) s.shapes = cp.shapes.slice();
  }
  let E = null;
  function newFoe() {
    const id = foeIdFor(mode, s.run, { foe: foeOpt });
    const d = foeDefOf(id);
    const hp = mode === 'tutorial' ? 999 : Math.min(d.hp || 160, 160 + (s.run.floor - 1) * 20);
    E = s.enemy = { id, name: d.name || id, hp, maxHp: hp, phase: 1, phases: d.boss ? 2 : 1, anim: 'idle', statuses: [], intent: null,
      guard: false, staggered: 0, vulnerable: 0, channel: null };
    s.intro = introOf(data, id); s.twist = null; s.smears = [];
    P.shield = null; P.reflect = null; P.combo = 0; P.ink = P.maxInk;
    step = 0; gap = 1.6; missile = null; started = false;
  }
  newFoe();

  function nextIntent() {
    const tu = s.tutorial;
    if (tu && !tu.done) { const mv = tu.list[tu.step].move; if (!mv) { E.vulnerable = 2; gap = 2; return; } step = CYCLE.indexOf(mv); }
    const kind = CYCLE[step++ % CYCLE.length];
    const m = MOVES[kind];
    E.intent = { kind, t: 0, dur: m.tell, icon: kind, answer: MOVE_ANSWER[kind], feint: false, name: m.name };
    E.anim = kind === 'guard' ? 'guard' : `tell.${kind}`;
    if (kind === 'guard') E.guard = true;
    if (kind === 'channel') E.channel = 0;
    emit('telegraph', { kind, name: m.name, dur: m.tell });
  }
  function hurtPlayer(dmg, kind) {
    if (mode === 'tutorial' || mode === 'practice') dmg = Math.min(dmg, Math.max(0, P.hp - 1));
    s.fx.shake = Math.min(1, s.fx.shake + 0.5); s.fx.flash = 0.6; s.fx.flashColor = '#d0202a';
    P.hp = Math.max(0, P.hp - dmg); stats.damageTaken += dmg; hurtT = 0.3; handAnim = 'hurt'; handT = 0.3;
    P.combo = 0;
    emit('hurt', dmg, kind);
    if (P.hp <= 0) end('death');
  }
  function hitEnemy(dmg, crit = false) {
    if (E.vulnerable > 0) dmg *= TIMING.vulnerableMul;
    dmg = Math.max(1, Math.round(dmg));
    E.hp = Math.max(0, E.hp - dmg); attackT = 0.2;
    emit('hit', dmg, crit);
    if (crit) s.fx.hitstop = 0.06;
    if (E.hp <= 0) {
      if (mode === 'practice' || mode === 'tutorial') { E.hp = E.maxHp; return; }
      E.anim = 'die'; foeDown();
    }
  }
  function stagger(sec) {
    E.staggered = sec; E.intent = null; E.channel = null; E.guard = false; E.anim = 'stagger'; gap = sec + 0.4;
    emit('stagger', sec);
  }
  function combo() { P.combo++; stats.bestCombo = Math.max(stats.bestCombo, P.combo); if (P.combo >= 2) emit('combo', P.combo); P.rule.value = Math.min(P.rule.max, P.rule.value + 1); }
  function finalStats(won) {
    stats.accuracy = stats.casts ? stats.good / stats.casts : 0;
    return { ...stats, mode, element, ascension, win: won, floor: s.run.floor, duel: s.run.duel, relics: s.run.relics.length };
  }
  function end(kind) {
    if (s.over) return;
    s.over = kind; E.intent = null; E.channel = null;
    if (kind === 'victory') emit('victory', finalStats(true)); else emit('death', finalStats(false));
  }
  function foeDown() {
    if (s.over || s.pendingReward) return;
    E.intent = null; E.channel = null; missile = null;
    stats.duelsWon++; s.run.history.push(E.id);
    emit('duelWin', { id: E.id, name: E.name });
    if (!runMode || (s.run.floor >= 3 && s.run.duel >= s.run.duelsPerFloor)) { if (runMode) emit('floorClear', s.run.floor); end('victory'); return; }
    s.pendingReward = buildChoices(rng, s, data);
    emit('reward', s.pendingReward);
  }

  function resolveIntent() {
    const it = E.intent; const m = MOVES[it.kind];
    E.intent = null; E.anim = 'idle'; gap = 1.0 + Math.random() * 0.6;
    if (it.kind === 'strike') {
      E.anim = 'attack'; attackT = 0.3;
      if (P.shield) {
        if (P.shield.age <= TIMING.parryWindow) { stats.parries++; emit('parry'); combo(); hitEnemy(8); stagger(TIMING.parryStagger); } else { emit('block', 0); combo(); }
        P.shield = null;
      } else hurtPlayer(m.dmg, 'strike');
    } else if (it.kind === 'missile') {
      E.anim = 'cast'; attackT = 0.3;
      missile = { t: 0, dur: m.flight, dmg: m.dmg };
    } else if (it.kind === 'channel') {
      E.channel = null; hurtPlayer(m.dmg, 'channel');
    } else if (it.kind === 'guard') {
      E.guard = false;
    }
  }
  function landMissile() {
    const mm = missile; missile = null;
    if (P.reflect) {
      const perfect = P.reflect.age <= TIMING.perfectReflect;
      if (perfect) stats.perfectReflects++;
      emit('reflect', perfect); combo(); hitEnemy(mm.dmg * (perfect ? 2 : 1)); P.reflect = null;
    } else if (P.shield) {
      const leak = Math.round(mm.dmg * (1 - TIMING.wardMissileCut));
      emit('block', leak); hurtPlayer(leak, 'missile'); P.shield = null;
    } else hurtPlayer(mm.dmg, 'missile');
  }

  function cast(g) {
    if (!g || g.quality === 'fail' || !g.shape) { stats.fizzles++; emit('fizzle', (g && g.reason) || '불발'); return; }
    if (!s.shapes.includes(g.shape)) { stats.fizzles++; emit('fizzle', '모르는 룬'); return; }
    const sp = spellOf(g.shape), role = sp.role, cost = sp.ink;
    if (role === 'ult' && P.ink < TIMING.ultInk) { stats.fizzles++; emit('fizzle', '잉크 80 필요'); return; }
    if (P.ink < cost) { stats.fizzles++; emit('fizzle', '잉크 부족'); return; }
    P.ink -= role === 'ult' ? P.ink : cost;
    stats.casts++; if (g.quality !== 'faint') stats.good++;
    handAnim = role === 'ward' ? 'ward' : role === 'reflect' ? 'reflect' : 'cast'; handT = 0.35;
    const q = QUALITY_MUL[g.quality] || 1;
    const it = E.intent, k = it && it.kind;
    let outcome = 'hit';
    if (role === 'ward') { P.shield = { t: TIMING.wardActive, age: 0, parry: true }; outcome = k === 'strike' || k === 'missile' || missile ? 'block' : 'wasted'; }
    else if (role === 'reflect') { P.reflect = { t: TIMING.reflectWindow, age: 0 }; outcome = k === 'missile' || missile ? 'reflect' : 'wasted'; }
    else if (role === 'interrupt') {
      if (k === 'channel') {
        const perfect = E.channel >= 1 - TIMING.lateInterrupt;
        if (perfect) stats.perfectInterrupts++;
        outcome = perfect ? 'perfectInterrupt' : 'interrupt';
        emit('interrupt', perfect); combo(); hitEnemy(POWER.interrupt * q); stagger(perfect ? 2.0 : 1.2);
      } else { outcome = 'wrong'; }
    } else if (role === 'break') {
      if (E.guard) { outcome = 'break'; E.guard = false; E.intent = null; E.anim = 'hurt'; E.vulnerable = TIMING.vulnerable; gap = 0.8; emit('guardBreak'); combo(); hitEnemy(POWER.break * q); } else outcome = 'wrong';
    } else {
      outcome = role === 'attack' ? 'hit' : role;
      let dmg = (POWER[role] || 10) * q;
      if (E.guard) dmg *= 0.2;
      if (role === 'burst' && E.staggered <= 0) dmg *= 0.5;
      hitEnemy(dmg, g.quality === 'perfect');
      if (!E.guard) combo();
      fx.push({ key: `${element}.${role}`, t: 0, life: 0.35 });
    }
    if (outcome === 'wrong') { stats.wrong++; P.combo = 0; }
    const tu = s.tutorial;
    if (tu && !tu.done) {
      if (g.shape === tu.expect) {
        tu.step++; tu.advice = null;
        if (tu.step >= tu.steps) { tu.done = true; tu.text = '훌륭해요! 이제 진짜 결투를 할 준비가 됐어요.'; tu.expect = null; E.intent = null; }
        else { const st = tu.list[tu.step]; tu.text = st.text; tu.expect = st.expect; E.intent = null; E.guard = false; E.channel = null; gap = 0.8; }
        emit('tutorial', tu.step);
      } else tu.advice = '그 룬이 아니에요. 아래 안내를 보고 다시 그려 보세요.';
    }
    s.lastCast = { shape: g.shape, role, quality: g.quality, outcome, t };
    emit('cast', sp, g, outcome);
  }

  const game = {
    state: s, stats,
    on(ev, f) { (handlers[ev] ||= []).push(f); },
    off(ev, f) { handlers[ev] = (handlers[ev] || []).filter((x) => x !== f); },
    pause(v) { s.paused = !!v; },
    chooseReward(i) {
      const list = s.pendingReward;
      if (!list) return;
      applyChoice(s, list[i], emit);
      s.pendingReward = null;
      if (advanceRun(s, emit)) { end('victory'); return; }
      newFoe();
      s.run.hp = P.hp;
    },
    checkpoint() { return { v: 'stub', element, mode, hp: P.hp, floor: s.run.floor, duel: s.run.duel, shapes: s.shapes.slice(), relics: s.run.relics.slice() }; },
    update(dt, input) {
      if (!started) { started = true; emit('duelStart', { id: E.id, name: E.name }); if (runMode && s.intro.boss) emit('bossIntro', { id: E.id, name: E.name }); }
      const evs = input && input.poll ? input.poll() : [];
      for (const k of ['shake', 'flash']) s.fx[k] = Math.max(0, s.fx[k] - dt * 2.5);
      if (s.fx.hitstop > 0) { s.fx.hitstop = Math.max(0, s.fx.hitstop - dt); return; }
      if (s.paused || s.over || s.pendingReward) return;
      // focus: world time slows while a stroke is in progress
      const drawing = !!(input && input.drawing);
      if (drawing && P.focus > 0) { P.focus = Math.max(0, P.focus - dt); s.timeScale = TIMING.focusScale; } else { s.timeScale = 1; if (!drawing) P.focus = Math.min(P.maxFocus, P.focus + dt * 0.5); }
      if (drawing && handAnim === 'idle') handAnim = 'draw';
      if (!drawing && handAnim === 'draw') handAnim = 'idle';
      const w = dt * s.timeScale;
      t += w; stats.time += dt;
      for (const e of evs) if (e.type === 'cast') cast(e.g);
      if (s.over) return;
      P.ink = Math.min(P.maxInk, P.ink + TIMING.inkRegen * w);
      for (const k of ['shield', 'reflect']) if (P[k]) { P[k].age += w; P[k].t -= w; if (P[k].t <= 0) P[k] = null; }
      if (E.staggered > 0) { E.staggered = Math.max(0, E.staggered - w); if (!E.staggered) E.anim = 'idle'; }
      if (E.vulnerable > 0) E.vulnerable = Math.max(0, E.vulnerable - w);
      if (smearT > 0) { smearT -= w; if (smearT <= 0) s.smears = []; }
      hurtT = Math.max(0, hurtT - dt); attackT = Math.max(0, attackT - w); handT = Math.max(0, handT - dt);
      if (!handT && handAnim !== 'draw') handAnim = 'idle';
      if (missile) { missile.t += w; if (missile.t >= missile.dur) landMissile(); }
      if (E.intent) {
        E.intent.t += w;
        if (E.channel != null) E.channel = Math.min(1, E.intent.t / E.intent.dur);
        if (E.intent.t >= E.intent.dur) resolveIntent();
      } else if (E.staggered <= 0 && !missile) {
        gap -= w;
        if (gap <= 0) nextIntent();
      }
      if (!E.intent && E.staggered <= 0 && !attackT && E.anim !== 'die') E.anim = 'idle';
      for (let i = fx.length - 1; i >= 0; i--) { fx[i].t += w; if (fx[i].t >= fx[i].life) fx.splice(i, 1); }
    },
    render(ctx) {
      const at = t;
      try { art.drawArena(ctx, THEMES[s.run.floor] || 'crypt', at, ARENA); } catch { ctx.fillStyle = '#1d1530'; ctx.fillRect(ARENA.x, ARENA.y, ARENA.w, ARENA.h); }
      const cx = ARENA.x + ARENA.w / 2, footY = ARENA.y + 166;
      const lunge = E.anim === 'attack' ? 1.12 : 1;
      try { art.drawFoe(ctx, E.id, E.anim, at, cx, footY + (lunge > 1 ? 10 : 0), { flash: attackT > 0.1 && E.anim !== 'attack', scale: lunge, alpha: s.over === 'victory' ? 0.5 : 1 }); } catch { /* art fallback missing */ }
      if (missile) {
        const z = missile.t / missile.dur, r = 3 + z * 18;
        const mx = cx + (z * 10), my = ARENA.y + 70 + z * 90;
        ctx.fillStyle = '#1a4a7a'; ctx.fillRect(Math.round(mx - r), Math.round(my - r), Math.round(r * 2), Math.round(r * 2));
        ctx.fillStyle = '#6ac8ff'; ctx.fillRect(Math.round(mx - r + 2), Math.round(my - r + 2), Math.round(r * 2 - 4), Math.round(r * 2 - 4));
        ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(mx - 1), Math.round(my - 1), 3, 3);
      }
      for (const f of fx) {
        const z = f.t / f.life;
        const v = art.vfx && art.vfx(f.key);
        if (v && v.draw) { try { v.draw(ctx, { x: cx + 40 - z * 40, y: ARENA.y + 190 - z * 110, tx: cx, ty: ARENA.y + 90, z: 1 - z, scale: 2, life: 1 - z, radius: 6 }, at); } catch { /* ignore */ } }
      }
      const pal = (art.palette && art.palette(element)) || { main: '#c46cf0', light: '#ffa8f0' };
      if (P.shield) {
        ctx.save(); ctx.globalAlpha = 0.35 + 0.3 * (P.shield.t / TIMING.wardActive); ctx.strokeStyle = pal.light; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, ARENA.y + 160, 52, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); ctx.restore();
      }
      if (P.reflect) {
        ctx.save(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#e8fcff';
        for (let i = 0; i < 9; i++) ctx.fillRect(Math.round(cx - 40 + i * 10), Math.round(ARENA.y + 150 - Math.abs(4 - i) * 3), 6, 2);
        ctx.restore();
      }
      try { art.drawHands(ctx, element, handAnim, at, ARENA); } catch { /* optional */ }
    },
    debug: {
      win() { E.hp = 1; hitEnemy(99); },
      winRun() { for (let k = 0; k < 40 && !s.over; k++) { if (s.pendingReward) game.chooseReward(0); else { E.hp = 1; hitEnemy(99); } } },
      phase() { if (E.phases > 1) { E.phase = 2; s.twist = 'mirror'; emit('bossPhase', 2, 'mirror'); } },
      tutorialStep() { const tu = s.tutorial; if (tu && !tu.done) cast({ shape: tu.expect, quality: 'good' }); },
      lose() { hurtPlayer(999, 'strike'); },
      intent(kind) { E.intent = null; E.guard = false; E.channel = null; step = CYCLE.indexOf(kind); nextIntent(); },
      smear() { s.smears = [{ x: 60, y: 290, w: 40, h: 30 }, { x: 140, y: 330, w: 36, h: 28 }]; smearT = 3; },
      learn(shape) { if (!s.shapes.includes(shape)) { s.shapes.push(shape); emit('learn', shape); } },
    },
  };
  return game;
}
