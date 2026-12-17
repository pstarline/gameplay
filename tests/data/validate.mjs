// 룬 캐스터 — data validation: schema vs contract + analytic balance targets. Design team.
// Run: node tests/data/validate.mjs   (exit 1 on any failure; prints the balance tables)
import {
  ELEMENTS, SHAPES, START_SHAPES, KIND_OF, STATUSES, ENEMY_IDS, BOSS_IDS,
} from '../../src/js/legacy-contract.js';
import { DATA } from '../../src/data/index.js';
import { STRINGS } from '../../src/data/strings.js';
import { balanceTable, boltsToKill, bossTimes, floorDeathTime } from './model.mjs';

let fails = 0; let passes = 0;
function ok(cond, msg) { if (cond) passes++; else { fails++; console.error('FAIL', msg); } }
const isHex = (s) => /^#[0-9a-f]{6}$/i.test(s);
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const hasKo = (s) => typeof s === 'string' && /[가-힣]/.test(s) && !/[{}]/.test(s);

// ── kind param whitelist (contract.js semantics + agreed extras) ──
const COMMON = ['dmg', 'push', 'lifesteal'];
const PARAMS = {
  bolt: ['speed', 'splash', 'homing', 'count'],
  slash: ['width', 'maxLen', 'linger'],
  ward: ['shield', 'barrier', 'dur', 'radius', 'reflect', 'heal', 'thorns', 'summon', 'stopTime'],
  chain: ['jumps', 'range', 'falloff'],
  trap: ['radius', 'arm', 'life', 'triggers', 'summon'],
  pierce: ['speed', 'width', 'range', 'pierce'],
  field: ['dps', 'radius', 'life', 'pull', 'slow', 'hps'],
  ult: ['radius', 'life', 'freeze', 'heal', 'stopTime', 'summon', 'cleanse'],
};
const REQUIRED = {
  bolt: ['dmg', 'speed'], slash: ['dmg', 'width', 'maxLen'], ward: ['dur', 'radius'],
  chain: ['dmg', 'jumps', 'range', 'falloff'], trap: ['dmg', 'radius', 'arm', 'life', 'triggers'],
  pierce: ['dmg', 'speed', 'width', 'range', 'pierce'], field: ['dps', 'radius', 'life'], ult: ['dmg', 'radius', 'life'],
};
const NEEDS_POWER = ['burn', 'chill', 'wet', 'poison', 'blind', 'curse', 'push'];
const SUMMON_IDS = ['golem', 'rock', 'crystal', 'plant', 'decoy'];

function checkParams(where, kind, p) {
  ok(PARAMS[kind], `${where}: kind ${kind} valid`);
  if (!PARAMS[kind]) return;
  for (const k of REQUIRED[kind]) ok(p[k] != null, `${where}: requires p.${k}`);
  for (const [k, v] of Object.entries(p)) {
    ok(COMMON.includes(k) || PARAMS[kind].includes(k), `${where}: p.${k} allowed for ${kind}`);
    if (k === 'summon') {
      ok(SUMMON_IDS.includes(v.id) && num(v.hp) && num(v.dmg) && num(v.rate) && num(v.life), `${where}: summon shape`);
    } else if (k === 'barrier') ok(v === true, `${where}: barrier is true`);
    else ok(num(v) && v >= 0, `${where}: p.${k} is a number ≥ 0`);
  }
  if (kind === 'ward') ok(p.shield != null || p.barrier || p.summon, `${where}: ward has shield/barrier/summon`);
  for (const k of ['homing', 'reflect', 'slow', 'falloff', 'lifesteal']) if (p[k] != null) ok(p[k] <= 1, `${where}: ${k} ≤ 1`);
}
function checkStatus(where, list) {
  for (const s of list || []) {
    ok(STATUSES.includes(s.id), `${where}: status ${s.id} valid`);
    ok(num(s.dur) && s.dur > 0, `${where}: status ${s.id} dur > 0`);
    if (NEEDS_POWER.includes(s.id)) ok(num(s.power), `${where}: status ${s.id} has power`);
    if (s.chance != null) ok(s.chance > 0 && s.chance <= 1, `${where}: chance in (0,1]`);
  }
}

// ── elements ──
const ED = DATA.ELEMENT_DATA;
ok(JSON.stringify(Object.keys(ED).sort()) === JSON.stringify([...ELEMENTS].sort()), 'ELEMENT_DATA has exactly the 10 elements');
for (const el of ELEMENTS) {
  const e = ED[el];
  ok(e.id === el && hasKo(e.name) && hasKo(e.rule) && hasKo(e.ruleDesc) && hasKo(e.style) && hasKo(e.weakness), `${el}: text fields`);
  ok(Array.isArray(e.strong) && e.strong.length >= 1 && e.strong.every((s) => ELEMENTS.includes(s) && s !== el), `${el}: strong list`);
  ok(Object.values(e.params).every(num), `${el}: params numeric`);
  ok(['main', 'light', 'dark', 'glow'].every((k) => isHex(e.colors[k])), `${el}: colors hex`);
}
ok(new Set(ELEMENTS.map((e) => ED[e].colors.main.toLowerCase())).size === 10, 'main colours distinct');
ok(ELEMENTS.every((el) => ELEMENTS.some((o) => ED[o].strong.includes(el))), 'every element is countered by some element');

// ── spells ──
const S = DATA.SPELLS;
ok(S.length === 80, `80 spells (got ${S.length})`);
ok(new Set(S.map((s) => s.id)).size === S.length, 'spell ids unique');
for (const el of ELEMENTS) for (const sh of SHAPES) ok(DATA.SPELL_BY_ID[`${el}.${sh}`], `spell ${el}.${sh} exists`);
for (const s of S) {
  const w = `spell ${s.id}`;
  ok(s.id === `${s.element}.${s.shape}` && ELEMENTS.includes(s.element) && SHAPES.includes(s.shape), `${w}: id/element/shape`);
  ok(s.kind === KIND_OF[s.shape], `${w}: kind = KIND_OF`);
  ok(hasKo(s.name) && hasKo(s.desc) && /\d/.test(s.desc), `${w}: Korean name/desc with numbers`);
  ok(num(s.cost) && s.cost > 0 && s.cost <= 100, `${w}: cost`);
  if (s.shape === 'star') ok(s.cost >= 80, `${w}: star cost ≥ 80`);
  checkParams(w, s.kind, s.p);
  checkStatus(w, s.status);
  if (s.perfect) for (const k of Object.keys(s.perfect)) ok(COMMON.includes(k) || PARAMS[s.kind].includes(k), `${w}: perfect.${k} allowed`);
  ok(s.vfx === `${s.element}.${s.kind}`, `${w}: vfx key`);
  ok(s.sfx === `cast.${s.element}`, `${w}: sfx key`);
  ok(Array.isArray(s.up) && s.up.length === 3 && s.up.every((x, i) => x > (i ? s.up[i - 1] : 1)), `${w}: up ascending ×3`);
}
for (const s of S) {
  if (!s.status) continue;
  ok(s.status.every((x, i) => s.status.findIndex((y) => y.id === x.id) === i), `spell ${s.id}: no duplicate statuses`);
}

// ── enemies / bosses ──
const AIS = ['chaser', 'shooter', 'charger', 'bomber', 'summoner', 'tank', 'dasher', 'sniper', 'healer', 'splitter', 'turret', 'boss'];
const ATK = ['melee', 'shot', 'spread', 'charge', 'slam', 'beam', 'summon', 'nova'];
function checkAttacks(w, attacks, floor) {
  ok(Array.isArray(attacks) && attacks.length > 0, `${w}: has attacks`);
  for (const a of attacks || []) {
    ok(ATK.includes(a.kind), `${w}: attack kind ${a.kind}`);
    ok(num(a.telegraph) && a.telegraph >= (floor === 1 ? 0.7 : 0.5), `${w}: ${a.kind} telegraph ${a.telegraph} ≥ ${floor === 1 ? 0.7 : 0.5}`);
    ok(num(a.dmg) && a.dmg >= 0 && num(a.cd) && a.cd > 0, `${w}: ${a.kind} dmg/cd`);
    if (a.kind === 'summon') ok(ENEMY_IDS.includes(a.summon) && a.count >= 1, `${w}: summon ${a.summon} valid`);
    if (['shot', 'spread', 'charge'].includes(a.kind)) ok(num(a.speed) && num(a.range), `${w}: ${a.kind} speed/range`);
    if (a.kind === 'slam' || a.kind === 'nova') ok(num(a.radius), `${w}: ${a.kind} radius`);
    if (a.kind === 'beam') ok(num(a.width) && num(a.range), `${w}: beam width/range`);
  }
}
function checkFoe(w, d, id) {
  ok(d.id === id && hasKo(d.name) && ELEMENTS.includes(d.element), `${w}: id/name/element`);
  ok(num(d.hp) && d.hp > 0 && num(d.speed) && d.speed >= 0 && num(d.r) && d.r > 0, `${w}: hp/speed/r`);
  ok(AIS.includes(d.ai), `${w}: ai ${d.ai}`);
  ok([1, 2, 3].includes(d.floor) && num(d.cost), `${w}: floor/cost`);
  ok(d.resist && Object.entries(d.resist).every(([k, v]) => ELEMENTS.includes(k) && num(v)) && d.resist[d.element] === 0.5, `${w}: resist`);
}
ok(JSON.stringify(Object.keys(DATA.ENEMIES).sort()) === JSON.stringify([...ENEMY_IDS].sort()), 'ENEMIES = ENEMY_IDS');
for (const id of ENEMY_IDS) {
  const d = DATA.ENEMIES[id]; if (!d) continue;
  const w = `enemy ${id}`;
  checkFoe(w, d, id);
  ok(d.sprite === `enemy.${id}`, `${w}: sprite`);
  ok(['basic', 'elite', 'summon'].includes(d.role), `${w}: role`);
  checkAttacks(w, d.attacks, d.floor);
}
ok(JSON.stringify(Object.keys(DATA.BOSSES).sort()) === JSON.stringify([...BOSS_IDS].sort()), 'BOSSES = BOSS_IDS');
const TWIST = { crypt_spider: 'inkfog', mirror_librarian: 'mirror', star_eater: 'sequence' };
for (const id of BOSS_IDS) {
  const b = DATA.BOSSES[id]; if (!b) continue;
  const w = `boss ${id}`;
  checkFoe(w, b, id);
  ok(b.sprite === `boss.${id}` && b.ai === 'boss', `${w}: sprite/ai`);
  ok(b.phases.length >= 2 && b.phases.length <= 3, `${w}: 2–3 phases`);
  ok(b.phases[0].hpBelow === 1 && b.phases.every((p, i) => !i || p.hpBelow < b.phases[i - 1].hpBelow), `${w}: hpBelow descending from 1`);
  b.phases.forEach((p, i) => checkAttacks(`${w} phase ${i + 1}`, p.attacks, b.floor));
  ok(b.phases.some((p) => p.twist === TWIST[id]) && b.phases.every((p) => !p.twist || p.twist === TWIST[id]), `${w}: twist ${TWIST[id]}`);
  ok(b.phases.some((p) => p.attacks.some((a) => a.kind === 'summon')), `${w}: has summons`);
}
const seq = DATA.BOSSES.star_eater.phases.filter((p) => p.twist === 'sequence').map((p) => p.params.length);
ok(JSON.stringify(seq) === '[3,4]', `star_eater sequence length 3→4 (got ${seq})`);

// ── floors ──
ok(DATA.FLOORS.length === 3, '3 floors');
DATA.FLOORS.forEach((f, i) => {
  const w = `floor ${f.id}`;
  ok(f.id === i + 1 && hasKo(f.name) && f.theme === ['crypt', 'library', 'tower'][i] && f.rooms === 5, `${w}: id/name/theme/rooms`);
  ok(f.budget.length === 5 && f.budget.every((b, j) => !j || b > f.budget[j - 1]), `${w}: 5 rising budgets`);
  ok(f.waves.length === 5 && f.waves.every((x) => x >= 2 && x <= 3), `${w}: 2–3 waves per room`);
  ok(f.enemies.every((e) => DATA.ENEMIES[e] && DATA.ENEMIES[e].role !== 'summon' && DATA.ENEMIES[e].floor <= f.id), `${w}: enemy ids valid`);
  ok(f.enemies.filter((e) => DATA.ENEMIES[e].cost <= f.budget[0] / f.waves[0]).length >= 2, `${w}: first wave affordable`);
  ok(DATA.BOSSES[f.boss] && DATA.BOSSES[f.boss].floor === f.id && f.music === `floor${f.id}`, `${w}: boss/music`);
});
for (const id of ENEMY_IDS) {
  if (DATA.ENEMIES[id].role === 'summon') continue;
  ok(DATA.FLOORS.some((f) => f.enemies.includes(id)), `enemy ${id} appears on some floor`);
}

// ── rewards ──
const RK = ['shape', 'upgrade', 'sub', 'maxHp', 'maxInk', 'heal'];
for (const r of DATA.REWARDS.pool) {
  ok(RK.includes(r.kind) && num(r.weight) && r.weight > 0 && hasKo(r.title.replace(/\{\w+%?\}/g, '')), `reward ${r.id}: kind/weight/title`);
  if (r.kind === 'shape') ok(r.targets.every((t) => SHAPES.includes(t) && !START_SHAPES.includes(t) && t !== 'star'), `reward ${r.id}: targets`);
}
ok(RK.every((k) => DATA.REWARDS.pool.some((r) => r.kind === k)), 'every reward kind in pool');
ok(DATA.REWARDS.boss.some((r) => r.floor === 1 && r.target === 'star'), 'star learned from floor-1 boss');
ok(DATA.REWARDS.rest.every((r) => RK.includes(r.kind)), 'rest rewards valid');

// ── combos / reactions ──
const C = DATA.COMBOS;
ok(C.length >= 20, `≥ 20 combos (got ${C.length})`);
ok(new Set(C.map((c) => c.id)).size === C.length && new Set(C.map((c) => `${c.a}>${c.b}`)).size === C.length, 'combo ids and pairs unique');
for (const c of C) {
  const w = `combo ${c.id}`;
  ok(ELEMENTS.includes(c.a) && ELEMENTS.includes(c.b) && c.a !== c.b, `${w}: a/b`);
  ok(hasKo(c.name) && hasKo(c.desc) && c.vfx === `combo.${c.id}`, `${w}: name/desc/vfx`);
  checkParams(w, c.kind, c.p); checkStatus(w, c.status);
}
for (const el of ELEMENTS) {
  ok(C.filter((c) => c.a === el).length >= 2, `${el}: ≥ 2 combos as main`);
  ok(C.filter((c) => c.b === el).length >= 2, `${el}: ≥ 2 combos as sub`);
}
const RX = DATA.REACTIONS;
ok(RX.length >= 10, `≥ 10 reactions (got ${RX.length})`);
ok(new Set(RX.map((r) => r.id)).size === RX.length && new Set(RX.map((r) => `${r.status}+${r.element}`)).size === RX.length, 'reaction ids/pairs unique');
const EFFECT_KEYS = ['consume', 'stun', 'freeze', 'status', 'radius', 'dmg', 'spread', 'ink'];
const applied = new Set(['wet', 'poison', 'freeze', 'chill', 'push']); // rules: water/nature/ice, wind/earth push
for (const s of [...S, ...C]) for (const x of s.status || []) applied.add(x.id);
for (const r of RX) {
  const w = `reaction ${r.id}`;
  ok(STATUSES.includes(r.status) && ELEMENTS.includes(r.element) && num(r.mul) && r.mul >= 1, `${w}: status/element/mul`);
  ok(hasKo(r.name) && Object.keys(r.effect).every((k) => EFFECT_KEYS.includes(k)), `${w}: name/effect keys`);
  if (r.effect.radius != null || r.effect.dmg != null) ok(num(r.effect.radius) && (r.effect.spread || num(r.effect.dmg)), `${w}: radius+dmg`);
  checkStatus(w, r.effect.status);
  ok(applied.has(r.status), `${w}: status ${r.status} is applied by something`);
}
for (const pair of ['wet+lightning', 'oil+fire', 'freeze+earth', 'burn+wind', 'poison+fire', 'wet+ice', 'curse+light', 'chill+lightning', 'root+fire', 'wet+earth']) {
  ok(RX.some((r) => `${r.status}+${r.element}` === pair), `reaction ${pair} present`);
}

// ── quiz ──
const Q = DATA.QUESTIONS;
ok(Q.length === 8 && Q.every((q) => hasKo(q.q) && q.answers.length === 5), '8 questions × 5 answers');
const count = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
for (const q of Q) {
  const seen = new Set();
  for (const a of q.answers) {
    ok(hasKo(a.text) && hasKo(a.reason) && a.reason.endsWith('당신'), `quiz "${a.text}": text/reason`);
    ok(a.el.length === 2 && a.el[0] !== a.el[1] && a.el.every((e) => ELEMENTS.includes(e)), `quiz "${a.text}": 2 elements`);
    for (const e of a.el) { count[e] += 1; seen.add(e); }
  }
  ok(seen.size === 10, `quiz ${q.id}: covers all 10 elements once`);
}
for (const e of ELEMENTS) ok(count[e] === 8, `quiz: ${e} appears 8 times (got ${count[e]})`);
const tb = DATA.tieBreak('fire', 'ice');
ok(tb.answers.length === 2 && tb.answers[0].el[0] === 'fire' && tb.answers[1].el[0] === 'ice' && hasKo(tb.q), 'tieBreak shape');
const pickFor = (el) => Q.map((q) => q.answers.findIndex((a) => a.el.includes(el)));
for (const el of ELEMENTS) {
  const r = DATA.scoreQuiz(pickFor(el));
  ok(r.top === el && r.ranking[0].score === 8 && r.reasons.length === 8 && !r.tie, `scoreQuiz: all-${el} picks → ${el}`);
  ok(r.ranking.length === 10 && r.ranked.length === 10 && r.scores[el] === 8, `scoreQuiz: shape for ${el}`);
}
{ // tie: alternate picks favouring two elements equally
  const picks = Q.map((q, i) => q.answers.findIndex((a) => a.el.includes(i % 2 ? 'fire' : 'ice')));
  const r = DATA.scoreQuiz(picks);
  if (r.tie) {
    ok(r.tied.length === 2, 'scoreQuiz: tied pair');
    const r2 = DATA.scoreQuiz(picks, r.tied[1]);
    ok(!r2.tie && r2.top === r.tied[1] && r2.runnerUp === r.tied[0], 'scoreQuiz: tie-break resolves');
  } else ok(r.ranking[0].score > r.ranking[1].score, 'scoreQuiz: no tie means strict top');
}

// ── strings ──
ok(SHAPES.every((s) => typeof STRINGS.TUTORIAL.shapes[s] === 'string'), 'tutorial hint for every shape');
ok(['zig', 'vee', 'arrow', 'spiral', 'star'].every((s) => STRINGS.TUTORIAL.shapes[s].startsWith('TODO(input)')), 'input-owned hints left as TODO markers');
ok(ELEMENTS.every((e) => hasKo(STRINGS.FLAVOR[e]) && STRINGS.SIGNATURE[e].length === 3 && STRINGS.SIGNATURE[e].every((id) => DATA.SPELL_BY_ID[id])), 'flavour + signature spells');

// ── balance ──
console.log('\nBalance (composite score relative to mean; target 0.85–1.15)');
for (const [label, opts] of [['full kit, up ×1.5', { up: 1.5 }], ['starter kit', { shapes: START_SHAPES.slice() }]]) {
  const { rows } = balanceTable(opts);
  console.log(` ${label}: ` + rows.map((r) => `${r.el} ${r.rel.toFixed(2)}`).join(', '));
  for (const r of rows) ok(r.rel >= 0.85 && r.rel <= 1.15, `balance ${label}: ${r.el} composite ${r.rel.toFixed(2)} within ±15%`);
}
for (const [id, d] of Object.entries(DATA.ENEMIES)) {
  if (d.role !== 'basic') continue;
  for (const el of ELEMENTS) {
    if (d.floor === 1) { const n = boltsToKill(el, d.hp); ok(n >= 2 && n <= 3, `TTK floor-1 ${id} vs ${el}.tri: ${n} good bolts (2–3)`); }
    if (d.floor === 3) { const n = boltsToKill(el, d.hp, DATA.SPELL_BY_ID[`${el}.tri`].up[1]); ok(n >= 3 && n <= 4, `TTK floor-3 ${id} vs ${el}.tri+2: ${n} (3–4)`); }
  }
}
for (const b of bossTimes()) {
  console.log(` boss ${b.boss}: mean ${b.mean.toFixed(0)} s (` + Object.entries(b.per).map(([e, t]) => `${e} ${t.toFixed(0)}`).join(', ') + ')');
  ok(b.mean >= 60 && b.mean <= 120, `boss ${b.boss} mean fight ${b.mean.toFixed(0)} s in 60–120`);
  for (const [e, t] of Object.entries(b.per)) ok(t >= 45 && t <= 150, `boss ${b.boss} with ${e}: ${t.toFixed(0)} s in 45–150`);
}
const death = [1, 2, 3].map(floorDeathTime);
console.log(` never-dodge death time: ${death.map((x) => x.toFixed(1)).join(' / ')} s`);
ok(death[0] >= 25 && death[0] <= 40, `floor 1 never-dodge death ${death[0].toFixed(1)} s in 25–40`);
ok(death[1] >= 18 && death[1] <= 32, `floor 2 never-dodge death ${death[1].toFixed(1)} s in 18–32`);
ok(death[2] >= 14 && death[2] <= 28, `floor 3 never-dodge death ${death[2].toFixed(1)} s in 14–28`);

// ── file size rule ──
import { readdirSync, readFileSync } from 'node:fs';
for (const dir of ['src/data', 'tests/data']) {
  const base = new URL(`../../${dir}/`, import.meta.url);
  for (const f of readdirSync(base)) ok(readFileSync(new URL(f, base), 'utf8').split('\n').length < 500, `${dir}/${f} < 500 lines`);
}

console.log(`\n${passes} checks passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
