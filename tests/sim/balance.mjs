// Balance simulation on the real fight + buff engine (no DOM needed).
// Plays every fish N times per bot skill with starter gear, prints markdown
// tables (per zone, per boss, outliers) and checks the research acceptance
// rules that can be simulated (docs/research/fishing-game-complaints.md §3).
//
// Also reports the difficulty targets: loss per bot (decent / novice / blind,
// which ignores telegraphs and gear / decentNoGear, which never uses gear),
// boss fight length, and how much gear and reading telegraphs are worth.
//
//   node tests/sim/balance.mjs [--n 40] [--seed 1] [--json out.json]
//
// Exit code 1 only when an acceptance rule is broken (not for balance outliers).

import fs from 'node:fs';
import { FISH, ZONES } from '../../src/data/fish.js';
import { createFight, update, tolerance, slackLimit, SNAP_AT } from '../../src/js/fight.js';
import { createRun, rollSpots, zonePool, isRarePlus } from '../../src/js/run.js';
import { playFight, checkLog, SKILLS, DT } from './bot.mjs';

const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const N = Math.max(1, Number(arg('n', 40)) | 0);
const SEED = Number(arg('seed', 1)) | 0;
const JSON_OUT = arg('json', null);

// deterministic Math.random (fight.js and the bot both use it)
let seed = (SEED * 2654435761) >>> 0 || 1;
Math.random = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const zoneOf = id => ZONES.find(z => z.id === id);
const PLAY = ['novice', 'decent', 'expert'];
const pct = (a, n) => (n ? Math.round((a / n) * 100) : 0);
const quant = (xs, q) => { if (!xs.length) return NaN; const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(q * s.length))]; };
const f1 = x => (Number.isFinite(x) ? x.toFixed(1) : '–');

const violations = [];
const bad = (rule, msg) => violations.push(`[${rule}] ${msg}`);

// ---------------- 1. play every fish ----------------
const stats = new Map(); // `${fish.id}|${skill}` -> {n, win, snap, slack, line, timeout, times[], all[]}
let maxFight = { t: 0 };
const t0 = Date.now();
for (const fish of FISH) {
  const zone = zoneOf(fish.zone);
  for (const skill of [...PLAY, 'decentNoGear', 'blind', 'idle']) {
    const s = { n: 0, caught: 0, snap: 0, slack: 0, line: 0, timeout: 0, times: [], all: [] };
    const runs = skill === 'idle' ? 5 : skill === 'blind' ? Math.ceil(N / 2) : N;
    for (let i = 0; i < runs; i++) {
      const r = playFight(fish, zone, skill);
      s.n++; s[r.result]++; s.all.push(r.t);
      if (r.result === 'snap' && r.end && r.end.gimmick === 'hypno') s.hypno = (s.hypno || 0) + 1;
      if (r.result === 'caught') s.times.push(r.t);
      if (PLAY.includes(skill) && r.t > maxFight.t) maxFight = { t: r.t, fish: fish.id, skill, result: r.result };
      for (const m of checkLog(fish, fish.zone, r)) bad('rhythm', `${fish.id} (${skill}): ${m}`);
    }
    // the hand off the reel never snaps, except under the telegraphed hypnosis, which turns letting go into reeling
    if (skill === 'idle') s.snap -= s.hypno || 0;
    if (skill === 'idle' && s.snap) bad('let-go', `${fish.id}: ${s.snap}/${s.n} snaps with the hand off the reel`);
    stats.set(`${fish.id}|${skill}`, s);
  }
}
const simSec = (Date.now() - t0) / 1000;

// ---------------- 2. deterministic rule checks ----------------
function forced(fish, zone, fs = 'dash') {
  const F = createFight(fish, null, { zone });
  F.fs = fs; F.ft = 1e9; F.move = 'dash';
  return F;
}
for (const z of ZONES) {
  const regular = FISH.find(f => f.zone === z.id && !f.boss), boss = FISH.find(f => f.zone === z.id && f.boss);
  for (const fish of [regular, boss].filter(Boolean)) {
    const tol = tolerance(fish, z);
    // snap grace: hold through a dash; time from first T>=100 to the snap
    let F = forced(fish, z); F.hold = true; F.T = 99.5;
    let hit = null;
    while (!F.result && F.t < 10) { update(F, DT); if (hit === null && F.T >= SNAP_AT) hit = F.t - DT; }
    const graceSeen = F.t - hit;
    if (F.result !== 'snap' || Math.abs(graceSeen - tol.snapGrace) > DT * 1.5)
      bad('snap-grace', `${fish.id}: snapped after ${f1(graceSeen * 1000)}ms at 100 (want ${tol.snapGrace * 1000}ms), result ${F.result}`);
    // releasing just inside the grace saves the line
    F = forced(fish, z); F.hold = true; F.T = 99.5; hit = null;
    while (!F.result && F.t < 10) {
      update(F, DT);
      if (hit === null && F.T >= SNAP_AT) hit = F.t;
      if (hit !== null && F.t - hit >= tol.snapGrace - 2 * DT) F.hold = false;
      if (hit !== null && F.t - hit > 3) break;
    }
    if (F.result === 'snap') bad('snap-grace', `${fish.id}: released ${f1((tol.snapGrace - 2 * DT) * 1000)}ms after 100 and still snapped`);
    // slack: hand off during a rest -> fails after slackLimit seconds of slack
    F = forced(fish, z, 'rest'); F.T = 0;
    while (!F.result && F.t < 10) update(F, DT);
    const lim = slackLimit(F);
    if (F.result !== 'slack' || Math.abs(F.end.slack - lim) > DT * 1.5)
      bad('slack', `${fish.id}: slack result ${F.result} after ${f1(F.end && F.end.slack)}s (want ${lim}s)`);
    // F.end carries the numbers the fail screen needs
    if (!(typeof F.end.slack === 'number' && typeof F.end.D === 'number' && typeof F.end.dashHold === 'number'))
      bad('fail-reason', `${fish.id}: F.end lacks slack/D/dashHold numbers`);
  }
}
// zone tolerances from the research (#1, #2)
// (difficulty pass: bands narrow a little faster and the deep grace is shorter; zones 1-3 keep 0.5 s)
const WANT = { 1: [15, 80, 0.9, 0.5], 2: [16, 79, 0.9, 0.5], 3: [18, 77, 0.9, 0.5], 4: [20, 76, 0.75, 0.22], 5: [22, 74, 0.75, 0.22],
  6: [24, 73, 0.75, 0.22], 7: [26, 72, 0.75, 0.22], 8: [28, 71, 0.6, 0.2], 9: [30, 70, 0.6, 0.2], 10: [32, 68, 0.6, 0.2] };
for (const z of ZONES) {
  const [lo, hi, tell, grace] = WANT[z.id];
  for (const fish of FISH.filter(f => f.zone === z.id)) {
    const t = tolerance(fish, z), d = fish.boss ? 2.5 : 0;
    if (lo != null && (t.lo !== lo + d || t.hi !== hi - d)) bad('band', `${fish.id}: band ${t.lo}-${t.hi}, want ${lo + d}-${hi - d}`);
    const wantTell = fish.boss ? 1.0 : tell;
    if (t.tell < wantTell) bad('tell', `${fish.id}: telegraph ${t.tell}s < ${wantTell}s`);
    if (t.snapGrace !== grace) bad('grace', `${fish.id}: snap grace ${t.snapGrace}s, want ${grace}s`);
  }
}
// repeat catches: start distance halves (main.js passes distMul 0.5)
{ const f = FISH[0]; const F = createFight(f, null, { zone: zoneOf(f.zone), distMul: 0.5 });
  if (Math.abs(F.D - f.stats.dist / 2) > 1e-9) bad('repeat', `distMul 0.5 gives D=${F.D}, want ${f.stats.dist / 2}`); }

// rare pity (#7): after 6 casts without rare+, the 7th offer must hold an UNCAUGHT rare+
for (const z of ZONES) {
  const rares = zonePool(z.id).filter(isRarePlus);
  if (rares.length < 2) continue;
  const caught = rares[0].id, isCaught = id => id === caught;
  let missing = 0, tries = 400;
  for (let i = 0; i < tries; i++) {
    const spots = rollSpots(createRun(z.id, { active: [], passive: [] }), Math.random, { pity: 6, isCaught });
    if (!spots.some(s => isRarePlus(s.fish) && !isCaught(s.fish.id))) missing++;
  }
  if (missing) bad('pity', `zone ${z.id}: with ${caught} already caught, ${missing}/${tries} pity offers had no uncaught rare+ (a caught rare spot blocks the pity spot)`);
}

// ---------------- 3. report ----------------
const out = [];
const row = cells => out.push('| ' + cells.join(' | ') + ' |');
const agg = (fishes, skill) => {
  const a = { n: 0, caught: 0, snap: 0, slack: 0, line: 0, timeout: 0, times: [] };
  for (const f of fishes) { const s = stats.get(`${f.id}|${skill}`); for (const k of ['n', 'caught', 'snap', 'slack', 'line', 'timeout']) a[k] += s[k]; a.times.push(...s.times); }
  return a;
};
const cause = a => `${a.snap}/${a.slack}/${a.line}${a.timeout ? '/' + a.timeout + 't' : ''}`;

out.push(`## 일반 물고기 (존별, 봇당 물고기마다 ${N}판, 시작 장비)`, '');
row(['존', ...PLAY.flatMap(s => [`${s} 승률`, `${s} 중앙/p90 초`]), 'decent 실패(끊김/느슨/도주)', 'novice 실패']);
row(Array(9).fill('---'));
for (const z of ZONES) {
  const fishes = FISH.filter(f => f.zone === z.id && !f.boss), A = PLAY.map(s => agg(fishes, s));
  row([z.id, ...A.flatMap(a => [`${pct(a.caught, a.n)}%`, `${f1(quant(a.times, 0.5))} / ${f1(quant(a.times, 0.9))}`]), cause(A[1]), cause(A[0])]);
}
out.push('', '## 보스', '');
row(['존', '보스', ...PLAY.flatMap(s => [`${s} 승률`, `${s} 중앙/p90 초`]), 'novice 실패(끊김/느슨/도주)', 'decent 실패']);
row(Array(10).fill('---'));
for (const f of FISH.filter(x => x.boss)) {
  const A = PLAY.map(s => agg([f], s));
  row([f.zone, `${f.name} (${f.id})`, ...A.flatMap(a => [`${pct(a.caught, a.n)}%`, `${f1(quant(a.times, 0.5))} / ${f1(quant(a.times, 0.9))}`]), cause(A[0]), cause(A[1])]);
}

// outliers
const outl = [];
for (const f of FISH) {
  const nov = stats.get(`${f.id}|novice`), dec = stats.get(`${f.id}|decent`), exp = stats.get(`${f.id}|expert`);
  const loss = s => 1 - s.caught / s.n;
  if (loss(dec) > 0.25) outl.push(`decent 패배 ${pct(dec.n - dec.caught, dec.n)}% — ${f.zone}존 ${f.name} (${f.id})${f.boss ? ' [보스]' : ''}, 실패 ${cause(dec)}`);
  if (f.boss && loss(nov) > 0.4) outl.push(`보스 novice 패배 ${pct(nov.n - nov.caught, nov.n)}% — ${f.zone}존 ${f.name} (${f.id}), 실패 ${cause(nov)}`);
  const long = [nov, dec, exp].map((s, i) => [PLAY[i], s.all.filter(t => t > 120).length]).filter(x => x[1]);
  if (long.length) outl.push(`120초 초과 판 — ${f.zone}존 ${f.name} (${f.id}): ${long.map(([k, c]) => `${k} ${c}/${N}`).join(', ')}`);
}
// pacing targets: regular fish 25-45 s, zones 1-3 decent mean <= 45 s
const reg13 = agg(FISH.filter(f => f.zone <= 3 && !f.boss), 'decent');
const mean13 = reg13.times.reduce((a, b) => a + b, 0) / Math.max(1, reg13.times.length);
out.push('', '## 진단: 예고·장비 무시 봇(blind, novice 반응) 승률', '');
row(['존', ...ZONES.map(z => z.id)]); row(Array(11).fill('---'));
row(['일반', ...ZONES.map(z => { const a = agg(FISH.filter(f => f.zone === z.id && !f.boss), 'blind'); return `${pct(a.caught, a.n)}%`; })]);
row(['보스', ...ZONES.map(z => { const a = agg(FISH.filter(f => f.zone === z.id && f.boss), 'blind'); return `${pct(a.caught, a.n)}%`; })]);
row(['끊김', ...ZONES.map(z => agg(FISH.filter(f => f.zone === z.id), 'blind').snap)]);
// difficulty targets (combat pass): loss %, by bot
const loss = (fishes, skill) => { const a = agg(fishes, skill); return a.n ? 100 * (1 - a.caught / a.n) : NaN; };
const REG_T = { 1: [5, 10], 5: [15, 20], 10: [25, 30] };
out.push('', '## 난이도 지표 (패배율 %, 목표: decent 1존 5–10 · 5존 15–20 · 10존 25–30, 보스 decent 25–40 · novice ≤65)', '');
row(['존', '일반 decent', '일반 novice', '일반 blind', 'blind−decent', '일반 무장비', '보스 decent', '보스 novice', '보스 무장비', '장비 이득', '보스 decent 중앙 초']);
row(Array(11).fill('---'));
const diff = [];
for (const z of ZONES) {
  const reg = FISH.filter(f => f.zone === z.id && !f.boss), boss = FISH.filter(f => f.zone === z.id && f.boss);
  const d = { zone: z.id, dec: loss(reg, 'decent'), nov: loss(reg, 'novice'), blind: loss(reg, 'blind'), ng: loss(reg, 'decentNoGear'),
    bDec: loss(boss, 'decent'), bNov: loss(boss, 'novice'), bNg: loss(boss, 'decentNoGear'), bT: quant(agg(boss, 'decent').times, 0.5) };
  diff.push(d);
  const r0 = n => (Number.isFinite(n) ? Math.round(n) : '–');
  row([z.id, r0(d.dec), r0(d.nov), r0(d.blind), r0(d.blind - d.dec), r0(d.ng), r0(d.bDec), r0(d.bNov), r0(d.bNg), r0(d.bNg - d.bDec), f1(d.bT)]);
}
const mean = xs => xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length);
const tgt = [];
for (const [z, [lo, hi]] of Object.entries(REG_T)) { const d = diff[z - 1]; tgt.push(`- ${z}존 일반 decent 패배 ${Math.round(d.dec)}% (목표 ${lo}–${hi}%)`); }
const gap = diff.filter(d => d.zone >= 3).map(d => d.blind - d.dec);
tgt.push(`- 3존부터 blind − decent: 최소 ${Math.round(Math.min(...gap))}점 (목표 ≥ 20점)`);
tgt.push(`- 보스 decent 패배 평균 ${Math.round(mean(diff.map(d => d.bDec)))}% (목표 25–40%), novice 최대 ${Math.round(Math.max(...diff.map(d => d.bNov)))}% (목표 ≤ 65%)`);
tgt.push(`- 보스에서 장비가 주는 승률 이득 평균 ${Math.round(mean(diff.map(d => d.bNg - d.bDec)))}점 (목표 ≥ 10점)`);
tgt.push(`- 보스 decent 중앙 포획 시간 ${f1(Math.min(...diff.map(d => d.bT)))}–${f1(Math.max(...diff.map(d => d.bT)))}초 (목표 50–90초)`);
out.push('', ...tgt);
out.push('', '## 이상치', '', ...(outl.length ? outl.map(s => '- ' + s) : ['- 없음']));
out.push('', '## 판 길이', '',
  `- 존 1–3 일반 물고기 decent 평균 포획 시간 ${f1(mean13)}초 (기준 ≤ 45초: ${mean13 <= 45 ? '통과' : '실패'})`,
  `- 일반 물고기 decent 중앙값 범위: ${ZONES.map(z => f1(quant(agg(FISH.filter(f => f.zone === z.id && !f.boss), 'decent').times, 0.5))).join(' · ')}초 (목표 25–45초)`,
  `- 가장 긴 판: ${f1(maxFight.t)}초 (${maxFight.fish}, ${maxFight.skill}, ${maxFight.result})`);
out.push('', '## 수용 기준 검사', '',
  `- 예고 없는 돌진 / 짧은 예고: ${violations.filter(v => /untelegraphed|telegraph /.test(v)).length}건`,
  `- 존 1–3 돌진 뒤 쉼(≥1.2초) 위반: ${violations.filter(v => /without rest|rest after dash/.test(v)).length}건`,
  `- 3연속 돌진(일반 2연속): ${violations.filter(v => /in a row/.test(v)).length}건`,
  `- 끊김 유예 / 유예 안에 놓으면 안 끊김: ${violations.filter(v => v.startsWith('[snap-grace]')).length}건`,
  `- 손을 놓기만 하면 안 끊김(idle 봇 5판씩, 최면 중 제외): ${violations.filter(v => v.startsWith('[let-go]')).length}건`,
  `- 느슨 2.5초(+유예) 실패: ${violations.filter(v => v.startsWith('[slack]')).length}건`,
  `- 존 구간/예고/유예 값: ${violations.filter(v => /^\[(band|tell|grace)\]/.test(v)).length}건`,
  `- 반복 포획 거리 절반: ${violations.filter(v => v.startsWith('[repeat]')).length}건`,
  `- 희귀어 천장(7번째에 미포획 희귀어): ${violations.filter(v => v.startsWith('[pity]')).length}건`);
if (violations.length) out.push('', '### 위반 목록 (최대 40개)', '', ...violations.slice(0, 40).map(v => '- ' + v));
out.push('', `_${FISH.length}마리 × ${PLAY.length}봇 × ${N}판, seed ${SEED}, dt ${DT.toFixed(4)}s, ${simSec.toFixed(1)}초 소요_`);
console.log(out.join('\n'));
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify({ N, SEED, violations, stats: Object.fromEntries([...stats].map(([k, s]) => [k, { ...s, all: undefined }])) }, null, 1));
process.exit(violations.length ? 1 : 0);
