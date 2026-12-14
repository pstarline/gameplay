// 룬 캐스터 — module contract (owned by the lead; change only with the lead's approval).
// Design: docs/design/gdd.md. Every module codes against the shapes and APIs below.
//
// ───────────────────────── Directory ownership ─────────────────────────
//   src/js/core/**     engine team    simulation: world, entities, physics, combat, spells runtime,
//                                     element rules, enemy AI, rooms/waves, juice, world renderer
//                                     (draws using the art API)
//   src/js/input/**    input team     joystick, stroke capture, recogniser, templates
//   src/js/art/**      art team       procedural pixel sprites, tiles, VFX, icons, palettes
//   src/data/**        design team    elements, spells, enemies, bosses, floors, rewards, combos,
//                                     reactions, quiz, strings
//   src/js/ui/**, src/js/main.js, src/index.html, src/css/**, src/sw.js, src/manifest.webmanifest,
//   src/js/audio/**, src/fonts/**     ui team: scenes, menus, quiz, HUD, settings, save, audio, PWA
//   tests/<team>/**    each team's own tests; tests/e2e/** is the ui team's.
//
// Plain ES modules, no build step, no external network at runtime (fonts self-hosted).
// Files < 500 lines. All user-facing text is Korean.

/** Logical render size (integer-scaled to the screen, letterboxed). */
export const VIEW_W = 384;
export const VIEW_H = 216;
export const TILE = 16;

export const ELEMENTS = Object.freeze(['fire', 'ice', 'water', 'wind', 'earth', 'lightning', 'light', 'shadow', 'nature', 'arcane']);
export const SHAPES = Object.freeze(['tri', 'line', 'circle', 'zig', 'vee', 'arrow', 'spiral', 'star']);
export const START_SHAPES = Object.freeze(['tri', 'line', 'circle']);
/** Spell kind by shape (targeting/behaviour family). */
export const KIND_OF = Object.freeze({ tri: 'bolt', line: 'slash', circle: 'ward', zig: 'chain', vee: 'trap', arrow: 'pierce', spiral: 'field', star: 'ult' });
export const QUALITY_MUL = Object.freeze({ perfect: 1.3, good: 1.0, faint: 0.7 });
export const STATUSES = Object.freeze(['burn', 'chill', 'freeze', 'wet', 'shock', 'stun', 'poison', 'root', 'blind', 'curse', 'oil', 'push']);

// ───────────────────────── input → game ─────────────────────────
/**
 * Produced by input/gesture.js. Coordinates are LOGICAL screen pixels (0..VIEW_W, 0..VIEW_H);
 * the engine converts to world coordinates with its camera.
 * @typedef {{x:number,y:number,t:number}} Pt
 * @typedef {Object} CastGesture
 * @property {'tri'|'line'|'circle'|'zig'|'vee'|'arrow'|'spiral'|'star'|null} shape  null = unrecognised
 * @property {'perfect'|'good'|'faint'|'fail'} quality
 * @property {number} score        0..1 recogniser confidence
 * @property {string} [reason]     Korean fizzle reason when quality==='fail' (e.g. '모양이 애매해요')
 * @property {Pt[]} points         raw stroke
 * @property {{x:number,y:number}} center   bbox centre
 * @property {{x:number,y:number}} start
 * @property {{x:number,y:number}} end
 * @property {{x:number,y:number}} dir      unit vector: arrow = where it points; otherwise start→end
 * @property {number} size         bbox diagonal (logical px)
 * @property {number} length       path length (logical px)
 * @property {number} duration     seconds (real time)
 * @property {boolean} mirrored    true if the boss mirror twist flipped it before recognition
 */
/**
 * input/index.js exports createInput(canvas, opts) → Input:
 *   Input.move        {x,y} joystick vector, length ≤ 1 (keyboard included)
 *   Input.drawing     boolean, a stroke is in progress
 *   Input.stroke      current stroke points (logical px) while drawing, else null (for the trail)
 *   Input.preview     {shape, score} live best guess while drawing (or null)
 *   Input.stick       {active, ox, oy, x, y} joystick base/knob in logical px for drawing
 *   Input.poll()      → events since last poll:
 *        {type:'cast', g:CastGesture} | {type:'tap', x, y} | {type:'dodge'} | {type:'pause'}
 *   Input.setLefty(bool), Input.setMirror(bool) (boss twist), Input.setBlocked(rects) (ink fog:
 *   logical rects where strokes cannot start), Input.setAllowed(shapes[]), Input.setEnabled(bool),
 *   Input.destroy(), Input.screenToLogical(clientX, clientY) → {x,y}
 * Recogniser (input/recognizer.js): recognize(points, allowedShapes) → {shape, score, quality, reason}
 */

// ───────────────────────── data (src/data) ─────────────────────────
/**
 * @typedef {Object} Element   (data/elements.js: export const ELEMENT_DATA = {fire:{...},...})
 * @property {string} id
 * @property {string} name          '불'
 * @property {string} rule          rule name '열기'
 * @property {string} ruleDesc      one-line Korean description
 * @property {string} style         playstyle '몰아붙이기'
 * @property {string[]} strong      element ids it is strong against
 * @property {string} weakness      Korean: what it struggles with
 * @property {Object} params        rule tuning numbers consumed by core/rules/<id>.js
 * @property {{main:string,light:string,dark:string,glow:string}} colors  hex palette (art & UI)
 */
/**
 * @typedef {Object} Spell     (data/spells.js: export const SPELLS = [...80])
 * @property {string} id            `${element}.${shape}` e.g. 'fire.tri'
 * @property {string} element
 * @property {string} shape
 * @property {string} name          Korean
 * @property {string} desc          Korean, full sentence(s), with the numbers
 * @property {'bolt'|'slash'|'ward'|'chain'|'trap'|'pierce'|'field'|'ult'} kind   = KIND_OF[shape]
 * @property {number} cost          base ink
 * @property {Object} p             kind params: dmg, speed, radius, width, range, dur, count, jumps,
 *                                  tick, pull, push, heal, shield, reflect, block, summon, pierce...
 * @property {{id:string, power?:number, dur:number, chance?:number}[]} [status]   applied on hit
 * @property {Object} [perfect]     extra/override params when quality==='perfect'
 * @property {string} vfx           art VFX key (art supplies every key; default `${element}.${kind}`)
 * @property {string} sfx           audio key (default `cast.${element}`)
 * @property {number[]} [up]        damage multiplier per upgrade level (max 3 levels)
 */
/**
 * @typedef {Object} EnemyDef  (data/enemies.js: ENEMIES = {id:{...}}, data/bosses.js: BOSSES)
 * @property {string} id
 * @property {string} name
 * @property {string} element
 * @property {number} hp
 * @property {number} speed         px/s
 * @property {number} r             collision radius px
 * @property {string} ai            'chaser'|'shooter'|'charger'|'bomber'|'summoner'|'tank'|'dasher'|'sniper'|'healer'|'splitter'|'turret'|'boss'
 * @property {{kind:'melee'|'shot'|'spread'|'charge'|'slam'|'beam'|'summon'|'nova', telegraph:number, dmg:number, cd:number, range?:number, count?:number, speed?:number, radius?:number, width?:number, summon?:string}[]} attacks
 * @property {Object<string,number>} [resist]   element → multiplier
 * @property {string} sprite        art sprite id
 * @property {number} floor         first floor it appears on
 * @property {number} cost          wave budget cost
 * Bosses add: phases:[{hpBelow:number, attacks:[...], twist?:'inkfog'|'mirror'|'sequence', params?}]
 */
/**
 * data/floors.js: FLOORS = [{id, name, theme:'crypt'|'library'|'tower', rooms:5, budget:[per room],
 *   enemies:[ids], boss:id, music:key}]
 * data/rewards.js: REWARDS (pool + weights); data/combos.js: COMBOS [{a, b, id, name, desc, kind, p,
 * status, vfx}]; data/reactions.js: REACTIONS [{status, element, id, name, mul, effect:{...}}];
 * data/quiz.js: QUESTIONS [{q, answers:[{text, el:[e1,e2], reason}]×5}×8], tieBreak(e1,e2) → question;
 * data/strings.js: shared strings (fizzle reasons, banners).
 * data/index.js: export const DATA = {ELEMENT_DATA, SPELLS, ENEMIES, BOSSES, FLOORS, REWARDS, COMBOS, REACTIONS, QUESTIONS}
 */

/** Spell param semantics per kind (engine implements exactly these; design fills numbers).
 *  Common: dmg (per hit), push (px knockback), all distances in logical px, times in seconds.
 *  bolt   {dmg, speed, splash (radius, 0=single), homing 0..1, count (projectiles, default 1)}
 *  slash  {dmg, width, maxLen, linger (s the line stays and re-hits every 0.5 s, 0 = once)}
 *  ward   {shield (HP absorbed) | barrier:true (blocks enemies+shots), dur, radius, reflect 0..1, heal (fraction of maxHp), thorns (dmg to attackers)}
 *  chain  {dmg, jumps, range (jump distance), falloff (dmg mult per jump)}
 *  trap   {dmg, radius, arm (s before active), life (s), triggers (count), summon?:{id, hp, dmg, rate, life}}
 *  pierce {dmg, speed, width, range, pierce (enemies passed through, 99 = all)}
 *  field  {dps, radius (base; ×0.6–1.4 by drawn size), life, pull (px/s toward centre), slow 0..1, hps (heal fraction/s if player inside)}
 *  ult    {dmg, radius (0 = whole room), life (s of effect), plus element extras e.g. freeze, heal, stopTime}
 *  Status semantics: burn {dps,dur} chill {slow,dur} freeze {dur} wet {dur, amp (dmg mult next hit)}
 *  shock {stun} stun {dur} poison {dps per stack, dur, max stacks} root {dur} blind {miss chance, dur}
 *  curse {amp (dmg taken mult), dur} oil {dur} push {px}. */

/** Enemy roster (ids shared by data, art and engine). Sprite id = 'enemy.<id>' / 'boss.<id>'. */
export const ENEMY_IDS = Object.freeze([
  // floor 1 · crypt
  'slime', 'skel_archer', 'bat', 'shroom_shaman', 'bone_knight', 'wisp',
  // floor 2 · library
  'ice_imp', 'book_mimic', 'ink_blob', 'frost_mage', 'candle_golem', 'paper_swarm',
  // floor 3 · tower
  'star_eye', 'storm_knight', 'void_walker', 'crystal_sentinel', 'comet_bomber', 'seraph_lantern',
  // summons / splits
  'spiderling', 'ink_droplet', 'star_shard',
]);
export const BOSS_IDS = Object.freeze(['crypt_spider', 'mirror_librarian', 'star_eater']);

// ───────────────────────── art API (src/js/art/index.js) ─────────────────────────
/**
 * export async function loadArt() → Art   (builds all sprite sheets procedurally; < 400 ms)
 * Art.drawSprite(ctx, id, anim, t, x, y, opts?)   x,y = feet (bottom-centre) in logical px;
 *      anim: 'idle'|'walk'|'cast'|'hurt'|'dodge'|'attack'|'tell'|'die' (unknown → idle);
 *      opts: {flip, flash:0..1 (white), tint:'#hex', alpha, scale}
 * Art.spriteSize(id) → {w,h};  Art.has(id) → boolean
 * Art.drawTile(ctx, theme, tileId, x, y)   tileIds: 'floor0'..'floor3','wall','wallTop','door',
 *      'doorOpen','pillar','deco0'..'deco5'; themes: 'crypt'|'library'|'tower'|'practice'
 * Art.vfx(key) → {draw(ctx, fx, t)}   fx: {x,y,angle,len,radius,life,age,seed,x2,y2}; unknown keys
 *      fall back to a generic effect in the element palette (never throw)
 * Art.drawStatus(ctx, statusId, x, y, t)
 * Art.icon(kind, id, size) → HTMLCanvasElement   kind: 'element'|'spell'|'shape'|'enemy'|'reward'
 * Art.portrait(elementId, size) → canvas          wizard portrait (quiz result / menus)
 * Art.palette(elementId) → {main, light, dark, glow}
 * Art.logo(scale) → canvas   title logo "룬 캐스터"-free pixel emblem (text is rendered by UI fonts)
 * VFX keys art must cover: `${element}.${kind}` (80), 'combo.<id>', 'reaction.<id>', 'eproj.<element>'
 *      (enemy shots), 'hit.<element>', 'death', 'dodge', 'heal', 'shield', 'fizzle', 'telegraph'
 * Sprite ids: 'wizard.<element>', EnemyDef.sprite ids, boss sprites, 'chest', 'chest.open',
 *      'dummy', 'rock', 'wall.earth', 'crystal', 'plant', 'decoy'
 */

// ───────────────────────── engine API (src/js/core/game.js) ─────────────────────────
/**
 * export function createGame({ art, data, element, sub?, seed?, checkpoint?, mode? }) → Game
 *   mode: 'run' (default) | 'practice' (dummy room, endless) | 'sim' (headless, art may be null)
 *   Game.update(dt, input)   dt real seconds (clamped ≤ 0.05); consumes input.poll() itself.
 *                            input may be a bot object with the same shape (move, drawing, poll()).
 *   Game.render(ctx)         draws the world in logical pixels (ctx already scaled)
 *   Game.state               read-only view for the HUD:
 *        {hp, maxHp, ink, maxInk, focus, maxFocus, floor, room, roomsPerFloor, element, sub,
 *         shapes, rule:{name, value, max, label}, combo, statuses, boss:{name,hp,maxHp,phase}|null,
 *         beat:0..1, timeScale, dodgeCd, pendingReward:choices|null, twist:null|'inkfog'|'mirror'|'sequence',
 *         sequence:[shapes]|null, fog:[rects]|null}
 *   Game.on(event, fn) / Game.off(event, fn)
 *   Game.chooseReward(index)    resolves a pending 'reward'
 *   Game.pause(bool)
 *   Game.checkpoint() → JSON-safe object (taken at room start)
 *   Game.stats → {time, casts, perfect, good, faint, fizzles, accuracy, kills, damageTaken, bestCombo, rooms, floor}
 *   Game.world → for tests/bots: {player, enemies, projectiles, ...} (read-only use)
 */
export const EVENTS = Object.freeze(['cast', 'fizzle', 'hit', 'kill', 'hurt', 'dodge', 'telegraph', 'status', 'reaction', 'combo', 'rule', 'roomStart', 'roomClear', 'reward', 'bossStart', 'bossPhase', 'floorClear', 'death', 'victory', 'learn']);
/*  Event payloads: 'cast'(spell, gesture) 'fizzle'(reason) 'hit'(target, dmg, element, crit)
 *  'kill'(enemy) 'hurt'(dmg, source) 'dodge'() 'telegraph'(enemy, attack) 'status'(target, id)
 *  'reaction'(id, x, y) 'combo'(comboId) 'rule'(elementId, what) 'roomStart'(room) 'roomClear'()
 *  'reward'(choices[]) 'bossStart'(boss) 'bossPhase'(n, twist) 'floorClear'(floor)
 *  'death'(stats) 'victory'(stats) 'learn'(shape)
 *  Reward choice: {id, kind:'shape'|'upgrade'|'sub'|'maxHp'|'maxInk'|'heal', target?, title, desc, icon:{kind,id}} */

// ───────────────────────── ui / save ─────────────────────────
/**
 * localStorage keys: 'rune-caster.save.v1' (settings, quiz result, codex, records),
 *                    'rune-caster.run.v1'  (checkpoint).
 * Settings: {sfx:0..1, music:0..1, haptics:bool, lefty:bool, reduceMotion:bool, showPreview:bool}
 */
