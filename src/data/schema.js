// Shared contract between the fish data, the buff engine and the renderer.
// Owned by the integration lead. Agents read it; changes go through the lead.

/**
 * @typedef {Object} Fish
 * @property {string} id        unique ascii id, e.g. 'blue-sardine'
 * @property {string} name      Korean display name
 * @property {number} zone      1..10, the sea area where it appears (deeper = higher)
 * @property {'common'|'uncommon'|'rare'|'epic'|'legendary'} rarity
 * @property {boolean} boss     true for zone bosses (one per zone)
 * @property {{str:number,sta:number,dash:number,dist:number}} stats
 *   str  0.5..2.2  pull strength multiplier
 *   sta  20..260   stamina; drains while tension is above the slack band
 *   dash 0..0.85   chance that a pull phase ends in a telegraphed dash
 *   dist 12..110   starting line distance in metres (bosses up to 1.2 × the zone's regular max)
 * @property {Behavior} [behavior]
 * @property {Buff} buff        what the player gets after catching it
 * @property {string} lore      one or two Korean sentences for the fish log
 * @property {Sprite} sprite    parameters for the procedural pixel-art generator
 */

/**
 * @typedef {Object} Behavior  optional per-fish tweaks to the fight state machine
 * @property {number} [tell]     telegraph seconds before a dash (default 0.9)
 * @property {number} [dashPull] pull during a dash (default 2.8)
 * @property {number} [rest]     multiplier on rest length (default 1)
 * @property {'none'|'double'|'feint'|'enrage'|'zigzag'|'dive'|'fakeRest'} [special]
 *   double: bosses only, two dashes with a fresh 0.6 s telegraph between (never 3);
 *   feint: some telegraphs end in a rest; enrage: below 30% stamina, dash chance
 *   +0.25 and str +20%; zigzag: pull phases swing side to side with short tension
 *   spikes; dive: a telegraphed dive that adds distance instead of tension;
 *   fakeRest: some rests end early in a pull (signalled by a twitch)
 * @property {string} [preview] bosses: one-line Korean pattern preview shown before the fight
 *   (the gimmick and its answer, <= 60 chars)
 * @property {Gimmick} [gimmick] bosses only (required for them): the boss's own gimmick,
 *   run by src/js/gimmicks.js on top of the state machine above
 */

/**
 * @typedef {Object} Gimmick  boss gimmick spec (behavior.gimmick)
 * @property {string} id      one of GIMMICK_IDS in src/js/gimmicks.js
 *   (leap, kelp, ram, decoy, ink, freeze, heat, hypno, blackhole) or 'remix'
 *   (zone 10: each phase lists its own ids and one is picked at random per trigger)
 * @property {number} first   seconds into the fight before the first trigger (4..15)
 * @property {[number,number]} [every]  seconds between triggers, random in the range (5..20)
 * @property {{at:number, every:[number,number], ids?:string[]}[]} phases  2–3 stamina phases;
 *   `at` is the stamina fraction where the phase starts (first is 1, then falling); a new
 *   phase shows a "n단계!" banner and usually triggers more often
 * @property {number} [warn]  override of the telegraph seconds (1..2, never below 1)
 * @property {number} [dur]   override of the act seconds (0.8..6)
 * @property {Object} [params] overrides of the gimmick's tuning numbers (see GIMMICKS)
 * @property {[string,string]} [telegraph] override of the Korean banner lines [warn, act]
 * Every trigger runs warn (banner + visual + 'gim-warn' cue, >= 1 s) → act ('gim-act')
 * → end ('gim-end', then a rest of >= 1.2 s). The normal dash timer pauses meanwhile.
 * Each gimmick has one intended answer (hold, release, band, float, invert, gear).
 */

/**
 * @typedef {Object} Zone  (exported as ZONES from src/data/fish.js)
 * @property {number} id          1..10
 * @property {string} name        Korean
 * @property {string} depthLabel  e.g. '수심 0–20m'
 * @property {[number,number]} band  green tension band in %, e.g. [15,80] zone 1 → [30,70] zone 10
 * @property {number} tell        dash telegraph seconds (0.9 zones 1–3, 0.75 zones 4–7, 0.6 zones 8–10)
 * @property {number} snapGrace   seconds tension may sit at >=100 before the line snaps (0.5 zones 1–3, 0.22 → 0.2 after)
 * @property {{spike:number, shock:number}} jolt  reeling when a (non-dive) dash starts adds `spike`
 *   tension at once; if that hits 100 the line has already used `shock` s of the snap grace
 * @property {number} dashRun     line paid out per second during a dash, × the released run speed (2.2..3.5)
 * @property {string} newRule     the one behaviour this zone introduces (Korean, one line)
 * Bosses: band narrowed 2.5 points at each end, tell 1.0 s, dashRun +0.3, line-out at 1.4 × start
 * distance (regular fish 1.5 ×), jolt shock = snapGrace − 0.05.
 */

/**
 * @typedef {Object} Buff
 * @property {string} id
 * @property {string} name   Korean, short (<= 6 chars fits the button)
 * @property {string} desc   Korean, <= 14 chars, e.g. '5초간 감기 2배'
 * @property {'active'|'passive'} type  active = tapped gear slot with cooldown
 * @property {number} [cd]   cooldown seconds, actives only (6..30)
 * @property {Effect[]} effects  each {kind, ...values}; kinds and keys from EFFECTS
 */

/** Effect kinds the engine implements. Values are the only allowed keys. */
export const EFFECTS = {
  // actives
  pullIn:      { m: 'metres removed from distance', tension: 'tension added' },
  tensionDrop: { amount: 'tension removed' },
  reelBoost:   { mul: 'reel speed multiplier', dur: 'seconds' },
  noSnap:      { dur: 'seconds; tension capped at 95' },
  freeze:      { dur: 'seconds; fish pull 0 and it rests' },
  cancelDash:  { rest: 'seconds of rest forced if telegraphing or dashing' },
  staminaHit:  { pct: '0..1 of max stamina removed' },
  slow:        { mul: 'fish pull multiplier (<1)', dur: 'seconds' },
  // passives (always on while equipped)
  slackGrace:  { sec: 'extra seconds before a slack line loses the fish' },
  tensionGain: { mul: 'multiplier on tension gained while reeling (<1 is easier)' },
  restReel:    { mul: 'extra reel multiplier while the fish rests' },
  dashWarn:    { sec: 'extra telegraph seconds' },
  staminaDrain:{ mul: 'multiplier on fish stamina drain' },
  lineLength:  { mul: 'multiplier on how far the fish may run before the line runs out' },
  luck:        { pct: 'added chance of meeting a rare-or-better fish' },
};

/**
 * @typedef {Object} Sprite  procedural pixel-art parameters
 * @property {'fusiform'|'slim'|'round'|'flat'|'tall'|'eel'|'long'|'ray'|'puffer'|'octopus'|'squid'|'jelly'|'crab'|'shark'|'angler'|'turtle'|'seahorse'} body
 * @property {'s'|'m'|'l'|'xl'} size   bosses use 'xl'
 * @property {{base:string,belly:string,fin:string,accent:string}} palette  '#rrggbb'
 * @property {'none'|'stripes'|'bands'|'spots'|'dots'|'scales'|'gradient'|'tiger'|'marble'} pattern
 * @property {'none'|'low'|'tall'|'spiky'|'sail'} dorsal
 * @property {'fork'|'round'|'lunate'|'pointed'|'fan'} tail
 * @property {('barbels'|'lure'|'glow'|'teeth'|'whiskers'|'horn'|'crest'|'bill'|'armor'|'crown'|'scar')[]} extras
 * @property {'small'|'big'|'glow'} eye
 */

/**
 * Renderer contract (src/js/render/*.js):
 *   export function createRenderer(canvas) -> { resize(w,h,dpr), draw(view) }
 * view = { t, dt, mode:'title'|'fight'|'catch'|'fail'|'paused',
 *          fish:Fish, zone:number, D, Dmax, T, fs:'pull'|'tell'|'dash'|'rest',
 *          hold:boolean, tired:boolean, inked:boolean }
 * optional extras (renderers may ignore them): band:[lo,hi] (moves with kelp/heat),
 *   gimmick: gimView(F) = {id, st:'idle'|'warn'|'act', t, k:0..1, phase, phases, phaseNew,
 *            name, answer, hideGauge, invert, frozen, hits} or null,
 *   banner: [text, cls] | null, jolt: seconds since the last jolt, joltN: jolt count
 * Sprite contract (src/js/render/sprites.js):
 *   export function fishSprite(fish) -> HTMLCanvasElement (cached, transparent,
 *   facing left, mouth at the left edge middle; size in art pixels)
 *   export function fishIcon(fish, px) -> HTMLCanvasElement scaled for the log
 */
export const RARITIES = ['common', 'uncommon', 'rare', 'epic', 'legendary'];
