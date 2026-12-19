// 룬 캐스터 — module contract v2 (1인칭 1:1 결투). Owned by the lead; change only with the lead's approval.
// Design: docs/design/gdd.md (v2). Every module codes against the shapes and APIs below.
// v1 (top-down) contract lives in legacy-contract.js only until each team has moved off it; new code imports THIS file.
//
// ───────────────────────── Directory ownership ─────────────────────────
//   DUEL team: src/js/duel/**, src/data/**, tests/duel/**, tests/data/**, docs/design/{content,balance-notes}.md
//              duel engine, enemy AI, spells per role×element, element rules, run/rewards, data, bots, balance tool.
//              Deletes src/js/core/** once the duel engine runs.
//   ART team:  src/js/art/**, tests/art/**, src/tools/art-preview.html
//              first-person foes, arenas, hands+staff, 주문서 parchment, duel VFX, icons.
//   UI team:   src/index.html, src/css/**, src/js/main.js, src/js/ui/**, src/js/audio/**, src/js/input/**,
//              src/fonts/**, src/sw.js, src/manifest.webmanifest, src/icons/**, tests/e2e/**, tests/input/**
//              portrait screens, 주문서 pad + live recognition feedback, HUD, input, audio, PWA.
//   Lead:      src/js/contract.js, src/js/legacy-contract.js, docs/design/gdd.md.
// Plain ES modules, no build step, no network at runtime. Files < 500 lines. All player-facing text Korean.

/** Logical render size: portrait 9:16, integer-scaled and letterboxed (CSS pixelated). */
export const VIEW_W = 216;
export const VIEW_H = 384;
/** Screen regions in logical px. */
export const TOP_HUD = Object.freeze({ x: 0, y: 0, w: 216, h: 20 });
export const ARENA = Object.freeze({ x: 0, y: 20, w: 216, h: 212 });
export const PLAYER_BAR = Object.freeze({ x: 0, y: 232, w: 216, h: 16 });
/** 주문서 (spell pad). Strokes count only when they START inside this rect. */
export const PAD = Object.freeze({ x: 8, y: 250, w: 200, h: 128 });

export const ELEMENTS = Object.freeze(['fire', 'ice', 'water', 'wind', 'earth', 'lightning', 'light', 'shadow', 'nature', 'arcane']);
// v2.1 (playtest): △ attack → upward flick; ↑ arrow guard break → 창 인장 (stem up + loop at the top); Z → 번개 인장 ϟ.
export const SHAPES = Object.freeze(['flick', 'line', 'circle', 'zig', 'vee', 'spear', 'spiral', 'star']);
export const START_SHAPES = Object.freeze(['flick', 'circle', 'vee', 'line']);
/** Player-facing rune names (Korean). Core four are one quick stroke; the other four are sigils. */
export const RUNE_NAME = Object.freeze({ flick: '불씨 튕기기', circle: '수호 고리', vee: '거울 매듭', line: '가르기',
  spear: '창 인장', zig: '번개 인장', spiral: '소용돌이 인장', star: '별의 인장' });
/** How to draw each rune, one line, Korean. */
export const RUNE_HOW = Object.freeze({ flick: '위로 짧게 휙 튕기기', circle: '원 한 바퀴', vee: 'V 한 획', line: '가로로 긋기',
  spear: '위로 그은 뒤 꼭대기에서 작은 고리', zig: '위에서 아래로 번개 모양 지그재그', spiral: '안에서 밖으로 소용돌이', star: '한 획 오망성' });
/** Duel role by shape (shape = what, element = how). */
export const ROLE_OF = Object.freeze({ flick: 'attack', circle: 'ward', vee: 'reflect', line: 'interrupt', spear: 'break', zig: 'burst', spiral: 'curse', star: 'ult' });
export const ROLE_NAME = Object.freeze({ attack: '공격', ward: '방패', reflect: '반사', interrupt: '끊기', break: '관통', burst: '연타', curse: '저주', ult: '궁극기' });
export const QUALITY_MUL = Object.freeze({ perfect: 1.3, good: 1.0, faint: 0.7 });

/** Core duel timings (seconds) — engine defaults; data may override per spell/element. */
export const TIMING = Object.freeze({
  wardActive: 1.6, parryWindow: 0.4, parryStagger: 1.2,   // ward/reflect hold until the next hit (max *Active/*Window)
  reflectWindow: 1.6, perfectReflect: 0.35, wardMissileCut: 0.6, holdAfterHit: 0.45,
  lateInterrupt: 0.3, vulnerable: 2.5, vulnerableMul: 1.5,
  focusScale: 0.5, focusMax: 2.5, inkMax: 100, inkRegen: 12, ultInk: 80,
  telegraphMin: Object.freeze({ 1: 1.1, 2: 0.85, 3: 0.7 }),
});

/** Enemy move kinds and the role that answers each (null = no answer; read it and don't panic). */
export const MOVE_ANSWER = Object.freeze({ strike: 'ward', heavy: 'ward', missile: 'reflect', volley: 'reflect', channel: 'interrupt', guard: 'break', feint: null, curse: null });
export const MOVE_KINDS = Object.freeze(Object.keys(MOVE_ANSWER));

/** Opponents per floor (last = boss). Ids are shared by data, art and engine. */
export const FOES = Object.freeze({
  1: Object.freeze(['grave_knight', 'hex_skeleton', 'moss_witch', 'crypt_spider']),
  2: Object.freeze(['frost_duelist', 'book_mimic', 'ink_sorcerer', 'mirror_librarian']),
  3: Object.freeze(['storm_knight', 'void_walker', 'seraph_lantern', 'star_eater']),
});
export const FOE_IDS = Object.freeze([...FOES[1], ...FOES[2], ...FOES[3]]);
export const BOSS_IDS = Object.freeze([FOES[1][3], FOES[2][3], FOES[3][3]]);
export const THEMES = Object.freeze({ 1: 'crypt', 2: 'library', 3: 'tower' });
/** M1 slice: this foe only, floor-1 rules. */
export const M1_FOE = 'grave_knight';

export const STATUSES = Object.freeze(['burn', 'chill', 'freeze', 'wet', 'shock', 'stun', 'poison', 'root', 'blind', 'curse', 'weak', 'vulnerable']);

export const EVENTS = Object.freeze(['cast', 'fizzle', 'hit', 'hurt', 'parry', 'block', 'reflect', 'interrupt', 'guardBreak',
  'feint', 'telegraph', 'stagger', 'status', 'rule', 'combo', 'duelStart', 'duelWin', 'reward', 'learn', 'bossPhase',
  'floorClear', 'death', 'victory',
  // v2.2.2: 'noInk' (need, have, shape) after an ink fizzle; 'dot' (damage, statusIds) once a second while a DoT ticks
  'noInk', 'dot']);
/** `cast` outcomes. */
export const OUTCOMES = Object.freeze(['hit', 'parry', 'block', 'reflect', 'perfectReflect', 'interrupt', 'perfectInterrupt',
  'break', 'burst', 'curse', 'ult', 'wasted', 'wrong']);

// ───────────────────────── input (src/js/input/index.js) ─────────────────────────
/**
 * @typedef {Object} CastGesture
 * @property {string} shape  one of SHAPES, or null on fizzle
 * @property {'perfect'|'good'|'faint'|null} quality
 * @property {number} score   0..1
 * @property {string|null} reason   fizzle reason (Korean, short) e.g. '너무 짧음', '모르는 룬'
 * @property {{x:number,y:number}[]} points  logical px
 * @property {{x:number,y:number}} center
 * @property {number} size  bbox diagonal, logical px
 * @property {number} duration  seconds
 * @property {boolean} mirrored
 *
 * createInput(canvas, { view, pad = PAD }) → Input
 *   Input.drawing: boolean           a stroke that began in PAD is in progress
 *   Input.stroke: points|null        current stroke (logical px) for the pad to render
 *   Input.preview: {shape, score, ok}|null   live best guess while drawing (≤ every 50 ms), for the 주문서 chip
 *   Input.last: {g: CastGesture, t}|null      last released gesture, for the stamp + template ghost
 *   Input.poll() → [{type:'cast', g} | {type:'tap', x, y} | {type:'pause'}]  (drains the queue)
 *   Input.setAllowed(shapes) setMirror(bool) setBlocked(rects inside PAD) setEnabled(bool) destroy()
 * A stroke that starts outside PAD is a 'tap' (UI buttons), never a cast. A very short stroke inside PAD
 * (< 6 px path, < 0.25 s) is also emitted as {type:'tap'} (arcane echo uses taps in ARENA or PAD). Recogniser API stays as in v1
 * (recognize(points, {allowed, mirror}) and RUNE_GUIDE from templates.js).
 */

// ───────────────────────── duel engine (src/js/duel/index.js) ─────────────────────────
/**
 * createGame({ art, data, element, seed?, checkpoint?, mode?: 'run'|'m1'|'practice'|'sim', settings? }) → Game
 *   Game.update(dt, input)  dt real seconds (clamped ≤ 0.05); consumes input.poll(); `input` may be a bot.
 *                           While input.drawing, sim time runs at TIMING.focusScale until focus runs out.
 *   Game.render(ctx)        draws ARENA only: backdrop, foe, enemy projectiles toward camera, player VFX, hands.
 *                           UI draws TOP_HUD, PLAYER_BAR and the 주문서 around it.
 *   Game.state = {
 *     player: { hp, maxHp, ink, maxInk, focus, maxFocus, shield:{t,parry}|null, reflect:{t}|null, combo,
 *               statuses:[{id,t,stacks}], rule:{name, value, max, label} },
 *     enemy:  { id, name, hp, maxHp, phase, phases, anim, statuses,
 *               intent: { kind (MOVE_KINDS), t, dur, impact (s from start to the hit; missiles: dur + flight), icon, answer (role|null), feint:boolean (hidden from UI) } | null,
 *               guard: boolean, staggered: number (s left), vulnerable: number (s left), channel: 0..1 | null },
 *     floor, duel, duelsPerFloor, element, shapes (known), timeScale, paused, over: null|'death'|'victory',
 *     twist: null|'smear'|'mirror'|'sequence', smears: [rects inside PAD], sequence: [shapes]|null, sequenceIndex,
 *     pendingReward: [{id, kind:'rune'|'relic'|'heal'|'upgrade', name, desc, icon}] | null,
 *     showIntent: boolean, lastCast: {shape, role, quality, outcome, t} | null }
 *   Game.on(event, fn) / off;  Game.chooseReward(i);  Game.pause(bool);  Game.checkpoint() → JSON-safe;  Game.stats;  Game._G (tests)
 * Event payloads: cast(spell, g, outcome)  fizzle(reason)  hit(dmg, crit)  hurt(dmg, moveKind)  parry()  block(leak)
 *   reflect(perfect)  interrupt(perfect)  guardBreak()  feint()  telegraph(move)  stagger(sec)  status(id, target)
 *   rule(element, what)  combo(n)  duelStart(foe)  duelWin(foe)  reward(choices)  learn(shape)  bossPhase(n, twist)
 *   floorClear(floor)  death(stats)  victory(stats)
 * Ward/reflect: 'cast' fires on release with outcome 'block'/'reflect' meaning "raised"; the real result follows via
 * parry/block/reflect/feint/hurt and state.lastCast.outcome is updated then.
 * Extensions: createGame opts.foe (single-duel modes); state.missiles, state.time, player.recover, player.rule.beat.
 * Wrong answers are punished: an answerable move that lands unanswered deals full damage; a cast whose role does not
 * fit the current intent is outcome 'wrong' (ink spent, short recovery 0.3 s). Fizzles cost no ink.
 *
 * Bots (src/js/duel/bot.js): createBot(profile) → an `input`-compatible object for mode 'sim'.
 *   profiles: 'novice' | 'decent' | 'expert' with draw time, perception miss, timing error, wrong-rune rate, feint bite.
 * Balance tool: node src/js/duel/balance.mjs [--runs N] → per-element / per-profile win rates (GDD §난이도 목표).
 */

// ───────────────────────── data (src/data/index.js → DATA) ─────────────────────────
/**
 * DATA.elements[el]  { id, name, color, rule:{id,name,desc}, quizBlurb }        (v1 fields kept where still valid)
 * DATA.spells[el][shape] = SpellDef { id:`${el}.${shape}`, el, shape, role, name, desc, ink, power, status?, params }
 * DATA.foes[id] = FoeDef { id, name, floor, boss, hp, moves:[MoveDef], pattern, phases?:[{hpBelow, twist, moves}] }
 * MoveDef { id, kind (MOVE_KINDS), name, tell (s), dmg, chain?:[moveId], feintOf?:moveId, channel?:s, hits?:n,
 *           hold?:s (guard/curse), flight?:s, gap?:s (missiles) }     FoeDef also carries el (element of its missiles).
 * DATA.rewards, DATA.quiz (scoreQuiz/tieBreak kept), DATA.strings (Korean UI strings).
 */

// ───────────────────────── art (src/js/art/index.js) — v1 API kept + duel additions ─────────────────────────
/**
 * loadArt() → Art. Kept: palette(el), icon(kind, id, size), portrait(el, size), logo(scale), vfx(key), has(id).
 * Added for the duel:
 *   drawArena(ctx, theme, t, rect = ARENA)                 first-person backdrop, subtle animation (torches, dust)
 *   drawFoe(ctx, id, anim, t, cx, footY, opts?)            96–128 px tall, front-facing. anim ∈
 *        idle | tell.strike | tell.heavy | tell.missile | tell.volley | tell.channel | tell.curse | guard |
 *        attack | cast | hurt | stagger | die | phase      opts { flash, tint, alpha, scale, shake }
 *        Each tell.* must be readable at a glance and distinct per kind (pose + colour cue).
 *   foeSize(id) → { w, h }
 *   drawHands(ctx, element, anim, t, rect = ARENA)         player's hands + staff at the bottom of the arena;
 *        anim ∈ idle | draw | cast | ward | reflect | hurt | ult
 *   padArt(w, h) → canvas                                   parchment 주문서 (9-slice-friendly edges, rolled ends)
 *   vfx keys: `${el}.${role}` for the 8 roles, `foe.missile.${el}`, 'clash', 'parry', 'reflect', 'interrupt',
 *        'guardBreak', `hit.${el}`, 'hurt', 'channel', 'smear', 'fizzle', 'stamp'
 *   vfx(key).draw(ctx, fx, t)  fx = { x, y, tx?, ty?, z? (0 far → 1 at camera), scale?, life }
 */

// ───────────────────────── M2 additions (full game; lead-owned) ─────────────────────────
/**
 * Ownership M2: DUEL as above (+ deletes v1: src/js/core/**, tests/engine/**, v1 data files and legacy keys once
 *   nothing imports them; src/js/legacy-contract.js is deleted by the lead last). ART as above + src/icons/** generator
 *   inputs via src/tools/. UI as above. AUDIO team: src/js/audio/**, docs/design/audio.md.
 *
 * Modes: createGame({ mode: 'run' | 'tutorial' | 'practice' | 'daily' | 'm1' | 'sim', ascension = 0 (0..5), seed, foe? })
 *   'tutorial': scripted first duel vs a training dummy foe ('training_golem', floor 1 rules, cannot kill the player).
 *       state.tutorial = { step, steps, text (Korean, ≤ 40 chars), expect: shape|null, done: boolean } ; event 'tutorial'(step)
 *       The foe repeats the step's move until the player answers with `expect`; wrong answers just show advice.
 *   'daily': mode 'run' with seed = YYYYMMDD (local date) and a fixed element from the seed; same for everyone.
 *   ascension n: each level adds a modifier (data: DATA.ascension[n] = {name, desc, mods}); 0 = base game.
 * Run flow events (state.floor/duel already exist): 'duelStart'(foe) 'duelWin'(foe) 'reward'(choices) 'floorClear'(floor)
 *   'bossIntro'(foe) 'victory'(stats) 'death'(stats). state.run = { floor, duel, duelsPerFloor, hp, relics:[id], history:[foeId] }
 * Rewards: { id, kind: 'rune'|'relic'|'heal'|'upgrade', target?, name, desc, icon, rarity: 'common'|'rare'|'epic' }
 *   (kind 'relic' carries target: relicId). duel/index.js also exports dailyElement(seed) → element (home preview).
 * UI save may hold a resume point: save.run = { mode, element, ascension, seed, cp: Game.checkpoint() }.
 * Data (DUEL): DATA.relics[id] = { id, name, desc, rarity, el?: element|null, icon }  (≥ 30, ≥ 1 per element)
 *   DATA.achievements = [{ id, name, desc, icon, test: (records, lastStats) => boolean }]  (≥ 20)
 *   DATA.ascension = [{ name, desc, mods }] (index 1..5)
 *   DATA.tutorial = [{ move, expect, text }]
 *   DATA.foes[id].intro = Korean one-liner shown on the boss/duel intro card; .title (e.g. '1층 보스')
 * Art (ART): drawFoe for 'training_golem' too; icon('relic', id, size); icon('achv', id, size); icon('el', element, size);
 *   foe 'phase' anim per boss and a phase-2 look (opts.phase = 2); keyArt(ctx, w, h, t) title illustration.
 * Save (UI): records { runs, runWins, bestFloor, ascensionUnlocked, daily:{date,result}, perElement:{el:{runs,wins}} },
 *   achievements:{id:true}, tutorialDone.
 */
