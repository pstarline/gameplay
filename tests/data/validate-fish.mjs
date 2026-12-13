// Validates src/data/fish.js against the contract in src/data/schema.js and the
// design rules in docs/design/fish-design.md. Run: node tests/data/validate-fish.mjs
// Exits 1 and lists every problem when anything is off.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EFFECTS, RARITIES } from '../../src/data/schema.js';
import { FISH, ZONES } from '../../src/data/fish.js';
import { GIMMICK_IDS, GIMMICK_SPECS, GIM_MIN_WARN } from '../../src/js/gimmicks.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const errors = [];
const err = (where, msg) => errors.push(`${where}: ${msg}`);
const isNum = v => typeof v === 'number' && Number.isFinite(v);
const inRange = (v, a, b) => isNum(v) && v >= a && v <= b;
const HEX = /^#[0-9a-f]{6}$/i;
const HANGUL = /[가-힣]/;

const ACTIVE_KINDS = ['pullIn', 'tensionDrop', 'reelBoost', 'noSnap', 'freeze', 'cancelDash', 'staminaHit', 'slow'];
const PASSIVE_KINDS = ['slackGrace', 'tensionGain', 'restReel', 'dashWarn', 'staminaDrain', 'lineLength', 'luck'];
const STARTER_IDS = ['yank', 'wiggle', 'drag'];
const SPECIALS = ['none', 'double', 'feint', 'enrage', 'zigzag', 'dive', 'fakeRest'];
const SPRITE = {
  body: ['fusiform', 'slim', 'round', 'flat', 'tall', 'eel', 'long', 'ray', 'puffer', 'octopus', 'squid', 'jelly', 'crab', 'shark', 'angler', 'turtle', 'seahorse'],
  size: ['s', 'm', 'l', 'xl'],
  pattern: ['none', 'stripes', 'bands', 'spots', 'dots', 'scales', 'gradient', 'tiger', 'marble'],
  dorsal: ['none', 'low', 'tall', 'spiky', 'sail'],
  tail: ['fork', 'round', 'lunate', 'pointed', 'fan'],
  eye: ['small', 'big', 'glow'],
  extras: ['barbels', 'lure', 'glow', 'teeth', 'whiskers', 'horn', 'crest', 'bill', 'armor', 'crown', 'scar'],
};

// ---- buff value budget (see docs/design/fish-design.md §4) ----
const ACTIVE_PTS = {
  pullIn: e => e.m * 1.0 - e.tension * 0.1,
  tensionDrop: e => e.amount * 0.1,
  reelBoost: e => (e.mul - 1) * e.dur,
  noSnap: e => e.dur * 0.8,
  freeze: e => e.dur * 1.4,
  cancelDash: e => 2 + e.rest * 0.5,
  staminaHit: e => e.pct * 12,
  slow: e => (1 - e.mul) * e.dur * 1.2,
};
const PASSIVE_PTS = {
  slackGrace: e => e.sec,
  tensionGain: e => (1 - e.mul) * 10,
  restReel: e => (e.mul - 1) * 4,
  dashWarn: e => e.sec * 6,
  staminaDrain: e => (e.mul - 1) * 5,
  lineLength: e => (e.mul - 1) * 6,
  luck: e => e.pct * 15,
};
const ACTIVE_BUDGET = { common: 0.26, uncommon: 0.30, rare: 0.35, epic: 0.41, legendary: 0.47, boss: 0.55 }; // points per second
const PASSIVE_BUDGET = { common: 1.2, uncommon: 1.45, rare: 1.7, epic: 2.0, legendary: 2.35, boss: 2.8 };    // points
const zoneMul = z => 1 + 0.03 * (z - 1);
export function buffValue(f) {
  const b = f.buff, tier = f.boss ? 'boss' : f.rarity;
  if (b.type === 'active') {
    const pts = b.effects.reduce((s, e) => s + (ACTIVE_PTS[e.kind] ? ACTIVE_PTS[e.kind](e) : 0), 0);
    return { value: pts / b.cd, budget: ACTIVE_BUDGET[tier] * zoneMul(f.zone) };
  }
  const pts = b.effects.reduce((s, e) => s + (PASSIVE_PTS[e.kind] ? PASSIVE_PTS[e.kind](e) : 0), 0);
  return { value: pts, budget: PASSIVE_BUDGET[tier] * zoneMul(f.zone) };
}

// Every number written in a desc must come from the buff's numbers.
function descMatches(b) {
  const tokens = (b.desc.match(/\d+(?:\.\d+)?|\.\d+/g) || []).map(Number);
  const cands = [];
  for (const e of b.effects) for (const [k, v] of Object.entries(e)) {
    if (k === 'kind' || !isNum(v)) continue;
    cands.push(v, v * 100, Math.abs(1 - v) * 100, Math.abs(v - 1) * 100);
  }
  const bad = tokens.filter(t => !cands.some(c => Math.abs(c - t) < 0.01));
  return bad;
}

// ---------------- boss gimmicks (Gimmick typedef in schema.js) ----------------
const gimIds = [];
function checkGimmick(w, g) {
  if (!g || typeof g !== 'object') return err(w, 'boss needs behavior.gimmick');
  if (!GIMMICK_SPECS.includes(g.id)) return err(w, `gimmick id ${g.id} not in ${GIMMICK_SPECS.join('/')}`);
  gimIds.push(g.id);
  for (const k of Object.keys(g)) if (!['id', 'first', 'every', 'phases', 'warn', 'dur', 'params', 'telegraph'].includes(k)) err(w, `unknown gimmick key ${k}`);
  if (g.first !== undefined && !inRange(g.first, 4, 15)) err(w, `gimmick.first ${g.first} outside 4..15 s`);
  if (g.warn !== undefined && !inRange(g.warn, GIM_MIN_WARN, 2)) err(w, `gimmick.warn ${g.warn}: telegraph must be ${GIM_MIN_WARN}..2 s`);
  if (g.dur !== undefined && !inRange(g.dur, 0.8, 6)) err(w, `gimmick.dur ${g.dur} outside 0.8..6 s`);
  if (g.telegraph !== undefined && !(Array.isArray(g.telegraph) && g.telegraph.length === 2 && g.telegraph.every(t => typeof t === 'string' && HANGUL.test(t) && t.length <= 24)))
    err(w, 'gimmick.telegraph must be [warn text, act text], Korean, <= 24 chars each');
  const ph = Array.isArray(g.phases) ? g.phases : [];
  if (ph.length < 2 || ph.length > 3) err(w, `boss gimmick needs 2-3 phases (got ${ph.length})`);
  let prev = 2;
  for (const p of ph) {
    if (!inRange(p.at, 0.2, 1) || p.at >= prev) err(w, `phase at ${p.at}: stamina thresholds must fall from 1 within 0.2..1`);
    prev = p.at;
    if (!Array.isArray(p.every) || p.every.length !== 2 || !inRange(p.every[0], 5, 20) || !inRange(p.every[1], p.every[0], 20)) err(w, `phase every ${p.every}: [a,b] with 5 <= a <= b <= 20`);
    if (p.ids !== undefined && !(Array.isArray(p.ids) && p.ids.length && p.ids.every(id => GIMMICK_IDS.includes(id)))) err(w, `phase ids ${p.ids} invalid`);
    if (g.id === 'remix' && !Array.isArray(p.ids)) err(w, 'remix phases must list their gimmick ids');
  }
  if (ph[0] && ph[0].at !== 1) err(w, 'the first phase starts at at: 1');
}

// ---------------- zones ----------------
if (!Array.isArray(ZONES) || ZONES.length !== 10) err('ZONES', `expected 10 zones, got ${ZONES && ZONES.length}`);
ZONES.forEach((z, i) => {
  const w = `zone ${z.id}`;
  if (z.id !== i + 1) err(w, `ids must run 1..10 in order (index ${i})`);
  for (const k of ['name', 'depthLabel', 'newRule']) if (typeof z[k] !== 'string' || !HANGUL.test(z[k])) err(w, `${k} missing or not Korean`);
  if (!Array.isArray(z.band) || z.band.length !== 2 || !(z.band[0] < z.band[1])) err(w, 'band must be [lo, hi] with lo < hi');
  else if (!inRange(z.band[0], 15, 34) || !inRange(z.band[1], 66, 80) || z.band[1] - z.band[0] < 34) err(w, `band ${z.band} outside [15..34, 66..80] or narrower than 34`);
  // tell: research steps. snapGrace: research 0.5 s in zones 1-3; from zone 4 the difficulty
  // pass may shorten the research's 0.25 s down to 0.18 s (docs/design/fish-design.md §2).
  const tell = z.id <= 3 ? 0.9 : z.id <= 7 ? 0.75 : 0.6;
  if (z.tell !== tell) err(w, `tell ${z.tell}, research says ${tell}`);
  if (z.id <= 3 ? z.snapGrace !== 0.5 : !inRange(z.snapGrace, 0.18, 0.25)) err(w, `snapGrace ${z.snapGrace} (zones 1-3: 0.5, then 0.18..0.25)`);
  if (i > 0 && z.snapGrace > ZONES[i - 1].snapGrace) err(w, 'snapGrace must never grow with depth');
  // dash jolt: must leave at least 0.05 s of grace so an instant let-go still saves the line
  const j = z.jolt;
  if (!j || !inRange(j.spike, 0, 60) || !inRange(j.shock, 0, z.snapGrace - 0.05)) err(w, `jolt ${JSON.stringify(j)}: spike 0..60, shock 0..snapGrace-0.05`);
  if (!inRange(z.dashRun, 2.2, 3.5)) err(w, `dashRun ${z.dashRun} outside 2.2..3.5`);
  if (i > 0) {
    const p = ZONES[i - 1];
    if (z.band[0] < p.band[0] || z.band[1] > p.band[1]) err(w, 'band must never widen with depth');
  }
});
if (ZONES[0] && (ZONES[0].band[0] !== 15 || ZONES[0].band[1] !== 80)) err('zone 1', 'band must be [15,80]');
if (ZONES[9] && (ZONES[9].band[1] - ZONES[9].band[0] < 34)) err('zone 10', 'band must stay at least 34 wide');

// ---------------- fish ----------------
if (!Array.isArray(FISH) || FISH.length !== 100) err('FISH', `expected 100 fish, got ${FISH && FISH.length}`);
const ids = new Set(), buffIds = new Set(STARTER_IDS), names = new Set();
let actives = 0, passives = 0, regLegend = 0;
const bodies = {};
FISH.forEach((f, idx) => {
  const w = `fish ${f && f.id}`;
  if (!f || typeof f !== 'object') return err(`FISH[${idx}]`, 'not an object');
  for (const k of ['id', 'name', 'zone', 'rarity', 'boss', 'stats', 'buff', 'lore', 'sprite']) if (!(k in f)) err(w, `missing ${k}`);
  if (typeof f.id !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(f.id)) err(w, 'id must be lowercase ascii kebab-case');
  if (ids.has(f.id)) err(w, 'duplicate id'); ids.add(f.id);
  if (typeof f.name !== 'string' || !HANGUL.test(f.name) || f.name.length > 8) err(w, 'name must be Korean, <= 8 chars');
  if (names.has(f.name)) err(w, `duplicate name ${f.name}`); names.add(f.name);
  if (!Number.isInteger(f.zone) || f.zone < 1 || f.zone > 10) err(w, `zone ${f.zone} not 1..10`);
  if (!RARITIES.includes(f.rarity)) err(w, `rarity ${f.rarity}`);
  if (typeof f.boss !== 'boolean') err(w, 'boss must be boolean');
  if (f.boss && f.rarity !== 'legendary') err(w, 'bosses are legendary');
  if (!f.boss && f.rarity === 'legendary') { regLegend++; if (f.zone < 4) err(w, 'regular legendaries only from zone 4'); }

  // stats
  const s = f.stats || {};
  if (!inRange(s.str, 0.5, 2.2)) err(w, `str ${s.str} outside 0.5..2.2`);
  if (!inRange(s.sta, 20, 260)) err(w, `sta ${s.sta} outside 20..260`);
  if (!inRange(s.dash, 0, 0.85)) err(w, `dash ${s.dash} outside 0..0.85`);
  if (!inRange(s.dist, 12, 110)) err(w, `dist ${s.dist} outside 12..110`);
  if (f.zone === 1 && !f.boss && s.dash > 0.25) err(w, 'zone 1 fish dash at most 25% (research)');
  for (const k of Object.keys(s)) if (!['str', 'sta', 'dash', 'dist'].includes(k)) err(w, `unknown stat ${k}`);

  // behaviour
  const b = f.behavior;
  if (b !== undefined) {
    if (typeof b !== 'object' || b === null) err(w, 'behavior must be an object');
    else {
      for (const k of Object.keys(b)) if (!['tell', 'dashPull', 'rest', 'special', 'preview', 'gimmick'].includes(k)) err(w, `unknown behavior key ${k}`);
      if (b.gimmick !== undefined && !f.boss) err(w, 'gimmick is for bosses only');
      if (b.special !== undefined && !SPECIALS.includes(b.special)) err(w, `special ${b.special}`);
      if (b.special === 'double' && !f.boss) err(w, "only bosses may use 'double'");
      if (b.tell !== undefined && !inRange(b.tell, 0.6, 1.6)) err(w, `tell ${b.tell} outside 0.6..1.6`);
      if (b.dashPull !== undefined && !inRange(b.dashPull, 2, 4.5)) err(w, `dashPull ${b.dashPull} outside 2..4.5`);
      if (b.rest !== undefined && !inRange(b.rest, 0.5, 1.6)) err(w, `rest ${b.rest} outside 0.5..1.6`);
      if (b.preview !== undefined && !f.boss) err(w, 'preview is for bosses only');
    }
  }
  // a released line must never snap by itself during a dash: 22*pull < 100
  const enr = b && b.special === 'enrage' ? 1.2 : 1;
  const selfSnap = 22 * s.str * ((b && b.dashPull) || 2.8) * enr;
  if (selfSnap > 100) err(w, `released tension during a dash reaches ${selfSnap.toFixed(0)} (> 100)`);
  if (f.boss) {
    if (!b || typeof b.preview !== 'string' || !HANGUL.test(b.preview) || b.preview.length > 60) err(w, 'boss needs a Korean preview (<= 60 chars)');
    checkGimmick(w, b && b.gimmick);
  }

  // buff
  const u = f.buff || {};
  const bw = `${w} buff ${u.id}`;
  if (typeof u.id !== 'string' || !u.id) err(bw, 'missing id');
  if (buffIds.has(u.id)) err(bw, 'duplicate buff id (or a starter id)'); buffIds.add(u.id);
  if (typeof u.name !== 'string' || !HANGUL.test(u.name) || u.name.length > 6) err(bw, `name "${u.name}" must be Korean, <= 6 chars`);
  if (typeof u.desc !== 'string' || !u.desc || u.desc.length > 14) err(bw, `desc "${u.desc}" must be <= 14 chars`);
  if (!['active', 'passive'].includes(u.type)) err(bw, `type ${u.type}`);
  if (u.type === 'active') { actives++; if (!inRange(u.cd, 6, 30)) err(bw, `active needs cd 6..30 (got ${u.cd})`); }
  if (u.type === 'passive') { passives++; if (u.cd !== undefined) err(bw, 'passive must not have cd'); }
  if (!Array.isArray(u.effects) || !u.effects.length) err(bw, 'effects must be a non-empty array');
  else for (const e of u.effects) {
    if (!e || !Object.hasOwn(EFFECTS, e.kind)) { err(bw, `unknown effect kind ${e && e.kind}`); continue; }
    const allowed = u.type === 'passive' ? PASSIVE_KINDS : ACTIVE_KINDS;
    if (!allowed.includes(e.kind)) err(bw, `${e.kind} is not a ${u.type} effect (the engine would skip it)`);
    const keys = Object.keys(EFFECTS[e.kind]);
    for (const k of Object.keys(e)) if (k !== 'kind' && !keys.includes(k)) err(bw, `${e.kind} has no key ${k}`);
    for (const k of keys) if (!isNum(e[k])) err(bw, `${e.kind}.${k} must be a number`);
    if (e.kind === 'noSnap' && e.dur > 6) err(bw, 'noSnap may not exceed 6 s (research)');
    if (e.kind === 'slow' && !inRange(e.mul, 0, 0.95)) err(bw, 'slow mul must be 0..0.95');
    if (e.kind === 'staminaHit' && !inRange(e.pct, 0.05, 1)) err(bw, 'staminaHit pct must be 0.05..1');
    if (e.kind === 'reelBoost' && !(e.mul > 1)) err(bw, 'reelBoost mul must be > 1');
  }
  if (typeof u.desc === 'string' && Array.isArray(u.effects)) {
    const bad = descMatches(u); if (bad.length) err(bw, `desc "${u.desc}" has numbers not in the effects: ${bad.join(', ')}`);
  }
  if (Array.isArray(u.effects) && u.effects.every(e => Object.hasOwn(EFFECTS, e.kind)) && (u.type !== 'active' || isNum(u.cd))) {
    const { value, budget } = buffValue(f);
    const r = value / budget;
    if (r < 0.7 || r > 1.35) err(bw, `value ${value.toFixed(2)} is ${r.toFixed(2)}x its budget ${budget.toFixed(2)} (allowed 0.70..1.35)`);
  }

  // lore
  if (typeof f.lore !== 'string' || !HANGUL.test(f.lore) || f.lore.length > 130) err(w, 'lore must be Korean, <= 130 chars');
  else { const n = (f.lore.match(/[.!?]/g) || []).length; if (n < 1 || n > 2) err(w, `lore should be 1-2 sentences (found ${n})`); }

  // sprite
  const sp = f.sprite || {};
  for (const k of ['body', 'size', 'pattern', 'dorsal', 'tail', 'eye']) if (!SPRITE[k].includes(sp[k])) err(w, `sprite.${k} "${sp[k]}" invalid`);
  if (!Array.isArray(sp.extras)) err(w, 'sprite.extras must be an array');
  else {
    for (const x of sp.extras) if (!SPRITE.extras.includes(x)) err(w, `sprite extra "${x}" invalid`);
    if (new Set(sp.extras).size !== sp.extras.length) err(w, 'duplicate sprite extras');
  }
  const p = sp.palette || {};
  for (const k of ['base', 'belly', 'fin', 'accent']) if (!HEX.test(p[k] || '')) err(w, `palette.${k} "${p[k]}" is not #rrggbb`);
  if (f.boss && sp.size !== 'xl') err(w, "bosses use size 'xl'");
  if (!f.boss && sp.size === 'xl') err(w, "only bosses use size 'xl'");
  bodies[sp.body] = (bodies[sp.body] || 0) + 1;
});

// per-zone composition and ordering
for (let z = 1; z <= 10; z++) {
  const all = FISH.filter(f => f.zone === z), reg = all.filter(f => !f.boss), boss = all.filter(f => f.boss);
  const w = `zone ${z}`;
  if (all.length !== 10) err(w, `has ${all.length} fish, expected 10`);
  if (boss.length !== 1) err(w, `has ${boss.length} bosses, expected 1`);
  const c = r => reg.filter(f => f.rarity === r).length;
  if (c('common') !== 4 || c('uncommon') !== 2 || c('rare') !== 2 || c('epic') + c('legendary') !== 1)
    err(w, `regular rarities ${['common', 'uncommon', 'rare', 'epic', 'legendary'].map(c).join('/')} (want 4/2/2/1 epic-or-legendary)`);
  if (boss[0] && reg.length) for (const k of ['str', 'sta', 'dist']) {
    const max = Math.max(...reg.map(f => f.stats[k]));
    if (boss[0].stats[k] > 1.2 * max + 1e-9) err(w, `boss ${k} ${boss[0].stats[k]} > 1.2 x regular max ${max}`);
  }
  if (new Set(all.map(f => f.sprite && f.sprite.body + f.sprite.palette?.base)).size !== all.length) err(w, 'two fish share body and base colour');
}
if (new Set(gimIds).size !== gimIds.length) err('bosses', `every boss needs its own gimmick (${gimIds.join(', ')})`);
const order = FISH.map(f => f.zone * 100 + RARITIES.indexOf(f.rarity) * 2 + (f.boss ? 1 : 0));
if (order.some((v, i) => i && v < order[i - 1])) err('FISH', 'must be ordered by zone, then rarity (boss last)');
if (regLegend < 4 || regLegend > 6) err('FISH', `${regLegend} regular legendaries, want about 5`);
const missingBodies = SPRITE.body.filter(b => !bodies[b]);
if (missingBodies.length) err('sprites', `unused body types: ${missingBodies.join(', ')}`);
const activeShare = actives / (actives + passives);
if (activeShare < 0.5 || activeShare > 0.7) err('buffs', `active share ${(activeShare * 100).toFixed(0)}% (want ~60%)`);

// file sizes
const files = ['src/data/fish.js', ...Array.from({ length: 10 }, (_, i) => `src/data/fish/zone${String(i + 1).padStart(2, '0')}.js`)];
for (const f of files) {
  const n = fs.readFileSync(path.join(ROOT, f), 'utf8').split('\n').length;
  if (n >= 500) err(f, `${n} lines (keep under 500)`);
}

if (errors.length) {
  console.error(`validate-fish: ${errors.length} problem(s)`);
  for (const e of errors) console.error('  - ' + e);
  process.exit(1);
}
console.log(`validate-fish: OK — ${FISH.length} fish, ${ZONES.length} zones, ${actives} active / ${passives} passive buffs, ${regLegend} regular legendaries`);
console.log('  bodies: ' + SPRITE.body.map(b => `${b} ${bodies[b] || 0}`).join(', '));
