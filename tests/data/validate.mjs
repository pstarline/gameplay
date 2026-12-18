// 룬 캐스터 — v2 data validation: schema vs contract.js (duel). DUEL team.
// Run: node tests/data/validate.mjs   (exit 1 on any failure). Balance is measured by bots:
// node src/js/duel/balance.mjs (see docs/design/balance-notes.md).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import {
  ELEMENTS, SHAPES, ROLE_OF, STATUSES, FOES, FOE_IDS, BOSS_IDS, MOVE_KINDS, TIMING,
} from '../../src/js/contract.js';
import { DATA } from '../../src/data/index.js';

let fails = 0; let passes = 0;
function ok(cond, msg) { if (cond) passes++; else { fails++; console.error('FAIL', msg); } }
const isHex = (s) => /^#[0-9a-f]{6}$/i.test(s);
const num = (x) => typeof x === 'number' && Number.isFinite(x);
const hasKo = (s) => typeof s === 'string' && /[가-힣]/.test(s) && !/[{}]|undefined|NaN/.test(s);

// ── elements ──
for (const el of ELEMENTS) {
  const d = DATA.elements[el];
  ok(d && d.id === el, `elements.${el} exists`);
  if (!d) continue;
  ok(hasKo(d.name) && isHex(d.color), `elements.${el}: name + colour`);
  ok(d.rule && d.rule.id && hasKo(d.rule.name) && hasKo(d.rule.desc) && d.rule.params, `elements.${el}: rule {id,name,desc,params}`);
  ok(hasKo(d.quizBlurb), `elements.${el}: quizBlurb`);
}
ok(new Set(ELEMENTS.map((e) => DATA.elements[e].rule.id)).size === 10, 'rule ids distinct');

// ── spells: 10 × 8, role semantics ──
const PARAMS = {
  attack: ['travel', 'recover'], ward: ['active', 'parry', 'cut', 'recover'], reflect: ['window', 'perfect', 'recover'],
  interrupt: ['stagger', 'perfectStagger', 'recover'], break: ['stagger', 'vulnerable', 'recover'],
  burst: ['hits', 'offMul', 'recover'], curse: ['dur', 'weak', 'delay', 'recover'], ult: ['recover'],
};
const OPTIONAL = ['heal'];
const names = new Set();
for (const el of ELEMENTS) {
  for (const shape of SHAPES) {
    const s = DATA.spells[el] && DATA.spells[el][shape];
    const w = `spells.${el}.${shape}`;
    ok(s, `${w} exists`);
    if (!s) continue;
    ok(s.id === `${el}.${shape}` && s.el === el && s.shape === shape && s.role === ROLE_OF[shape], `${w}: id/el/shape/role`);
    ok(hasKo(s.name) && s.name.length <= 8, `${w}: Korean name ≤ 8 chars (${s.name})`);
    ok(hasKo(s.desc) && s.desc.length <= 160, `${w}: Korean desc ≤ 160 chars`);
    ok(num(s.ink) && s.ink > 0 && s.ink <= 100, `${w}: ink`);
    ok(num(s.power) && s.power > 0, `${w}: power`);
    names.add(`${el}:${s.name}`);
    for (const k of PARAMS[s.role]) ok(num(s.params[k]) && s.params[k] >= 0, `${w}: params.${k}`);
    for (const k of Object.keys(s.params)) ok(PARAMS[s.role].includes(k) || OPTIONAL.includes(k), `${w}: params.${k} allowed`);
    if (s.status) ok(STATUSES.includes(s.status.id) && num(s.status.power) && s.status.dur > 0, `${w}: status`);
    if (s.role === 'ward') ok(s.params.parry <= s.params.active && s.params.cut > 0 && s.params.cut <= 1, `${w}: ward window`);
    if (s.role === 'reflect') ok(s.params.perfect < s.params.window, `${w}: perfect < window`);
    if (s.role === 'interrupt') ok(s.params.perfectStagger > s.params.stagger, `${w}: perfect interrupt longer`);
    if (s.role === 'ult') ok(s.ink === TIMING.ultInk, `${w}: ult needs ${TIMING.ultInk} ink`);
    // numbers in the description match the data
    if (s.role === 'attack' || s.role === 'break' || s.role === 'interrupt') ok(s.desc.includes(String(s.power)), `${w}: desc shows power`);
  }
  ok(new Set(SHAPES.map((sh) => DATA.spells[el][sh].name)).size === 8, `spells.${el}: 8 distinct names`);
}
ok(Object.keys(DATA.spellById).length === 80, '80 spells by id');
// element = how: each element's attack carries a different status
ok(new Set(ELEMENTS.map((e) => DATA.spells[e].flick.status && DATA.spells[e].flick.status.id)).size === 10, 'distinct element status');

// ── foes ──
ok(FOE_IDS.every((id) => DATA.foes[id]), 'a FoeDef for every FOE_ID');
ok(Object.keys(DATA.foes).every((id) => FOE_IDS.includes(id)), 'no stray foes');
for (const id of FOE_IDS) {
  const f = DATA.foes[id];
  if (!f) continue;
  const floor = Number(Object.keys(FOES).find((k) => FOES[k].includes(id)));
  ok(f.id === id && f.floor === floor && hasKo(f.name), `foes.${id}: id/floor/name`);
  ok(f.boss === BOSS_IDS.includes(id), `foes.${id}: boss flag`);
  ok(num(f.hp) && f.hp > 0 && ELEMENTS.includes(f.el), `foes.${id}: hp + el`);
  const ids = new Set(f.moves.map((m) => m.id));
  ok(ids.size === f.moves.length, `foes.${id}: unique move ids`);
  for (const m of f.moves) {
    const w = `foes.${id}.${m.id}`;
    ok(MOVE_KINDS.includes(m.kind) && hasKo(m.name) && num(m.dmg) && m.dmg >= 0, `${w}: kind/name/dmg`);
    ok(num(m.tell) && m.tell >= TIMING.telegraphMin[floor] - 1e-9, `${w}: tell ${m.tell} ≥ floor ${floor} minimum`);
    if (m.kind === 'channel') ok(num(m.channel) && m.channel > 0, `${w}: channel time`);
    if (m.kind === 'volley') ok(m.hits >= 2 && m.hits <= 3, `${w}: volley of 2–3`);
    if (m.kind === 'feint') ok(ids.has(m.feintOf) && ['strike', 'heavy'].includes(f.moves.find((x) => x.id === m.feintOf).kind), `${w}: feintOf a strike`);
    for (const c of m.chain || []) ok(ids.has(c), `${w}: chain → ${c}`);
    if (floor === 1) ok(!m.chain, `${w}: floor 1 has single moves only`);
  }
  const p = f.pattern;
  ok(p && p.gap[0] > 0 && p.gap[1] >= p.gap[0] && num(p.recover), `foes.${id}: pattern gap/recover`);
  for (const k of Object.keys(p.weights)) ok(ids.has(k) && p.weights[k] >= 0, `foes.${id}: weight ${k}`);
  for (const ph of f.phases || []) {
    ok(ph.hpBelow > 0 && ph.hpBelow < 1 && ['smear', 'mirror', 'sequence'].includes(ph.twist), `foes.${id}: phase`);
    for (const k of Object.keys(ph.weights)) ok(ids.has(k), `foes.${id}: phase weight ${k}`);
  }
}
ok(DATA.foes.crypt_spider.phases[0].twist === 'smear' && DATA.foes.mirror_librarian.phases[0].twist === 'mirror'
  && DATA.foes.star_eater.phases[0].twist === 'sequence', 'boss twists per GDD');
ok(DATA.foes.grave_knight.pattern.weights.fake === 0, 'grave_knight: no feints on floor 1');

// ── rewards ──
const R = DATA.rewards;
ok(R.choices === 3 && R.pool.length >= 5, 'rewards: 3 choices from a pool');
for (const e of R.pool) ok(['rune', 'relic', 'heal', 'upgrade'].includes(e.kind) && /[가-힣]/.test(e.name) && /[가-힣]/.test(e.desc), `rewards.${e.id}`);
ok(R.guarantee.target === 'spear' && R.boss[1].target === 'star', 'spear guaranteed on floor 1, star from the floor-1 boss');

// ── strings ──
const D = DATA.strings.DUEL;
for (const group of ['FIZZLE', 'OUTCOME', 'INTENT', 'STATUS']) {
  for (const [k, v] of Object.entries(D[group])) ok(hasKo(v) && v.length <= 16, `strings.DUEL.${group}.${k} short Korean`);
}
ok(STATUSES.every((s) => D.STATUS[s]), 'every status has a Korean name');
ok(MOVE_KINDS.every((k) => D.INTENT[k]), 'every move kind has an intent label');

// ── quiz (kept from v1) ──
const Q = DATA.quiz.questions;
ok(Q.length === 8 && Q.every((q) => hasKo(q.q) && q.answers.length === 5), '8 questions × 5 answers');
const count = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
for (const q of Q) {
  const seen = new Set();
  for (const a of q.answers) {
    ok(hasKo(a.text) && hasKo(a.reason) && a.reason.endsWith('당신'), `quiz "${a.text}": text/reason`);
    for (const e of a.el) { count[e] += 1; seen.add(e); }
  }
  ok(seen.size === 10, `quiz ${q.id}: covers all 10 elements once`);
}
for (const e of ELEMENTS) ok(count[e] === 8, `quiz: ${e} appears 8 times (got ${count[e]})`);
const pickFor = (el) => Q.map((q) => q.answers.findIndex((a) => a.el.includes(el)));
for (const el of ELEMENTS) ok(DATA.quiz.scoreQuiz(pickFor(el)).top === el, `scoreQuiz: all-${el} picks → ${el}`);
const tb = DATA.quiz.tieBreak('fire', 'ice');
ok(tb.answers.length === 2 && tb.answers[0].el[0] === 'fire' && hasKo(tb.q), 'tieBreak shape');

// ── v1 keys kept for the UI until it migrates ──
ok(DATA.ELEMENT_DATA && DATA.SPELLS && DATA.scoreQuiz && DATA.tieBreak, 'legacy keys still exported');

// ── file size rule ──
function walk(dir) {
  const base = new URL(`../../${dir}/`, import.meta.url);
  for (const f of readdirSync(base)) {
    const u = new URL(f, base);
    if (statSync(u).isDirectory()) walk(`${dir}/${f}`);
    else ok(readFileSync(u, 'utf8').split('\n').length < 500, `${dir}/${f} < 500 lines`);
  }
}
for (const dir of ['src/data', 'tests/data', 'src/js/duel', 'tests/duel']) walk(dir);

console.log(`${passes} checks passed, ${fails} failed`);
process.exit(fails ? 1 : 0);
