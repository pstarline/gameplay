// Fish and zone data in the schema.js format: 100 fish = 10 zones x (9 regular + 1 boss).
// Each zone's fish live in ./fish/zoneNN.js; code reads only FISH and ZONES from here.
// Design notes: docs/design/fish-design.md · validator: node tests/data/validate-fish.mjs

import { RARITIES } from './schema.js';
import { ZONE01 } from './fish/zone01.js';
import { ZONE02 } from './fish/zone02.js';
import { ZONE03 } from './fish/zone03.js';
import { ZONE04 } from './fish/zone04.js';
import { ZONE05 } from './fish/zone05.js';
import { ZONE06 } from './fish/zone06.js';
import { ZONE07 } from './fish/zone07.js';
import { ZONE08 } from './fish/zone08.js';
import { ZONE09 } from './fish/zone09.js';
import { ZONE10 } from './fish/zone10.js';

/**
 * 10 sea areas, shallow to deep (Zone typedef in schema.js).
 * band: zone 1 keeps the research's forgiving [15,80]; deeper zones narrow a little
 * faster than the research floor, to [32,68] in zone 10 (difficulty pass, docs/design §2).
 * tell follows the research steps (0.9/0.75/0.6 s). snapGrace: 0.5 s in zones 1-3,
 * 0.22 s in 4-7, 0.2 s in 8-10. jolt: holding when a dash starts adds `spike` tension
 * and uses up `shock` s of the grace (a needle-only reaction is then too late).
 * dashRun: how much faster a released line runs out during a dash (prototype 2.2).
 */
export const ZONES = [
  { id: 1, name: '햇살 만', depthLabel: '수심 0–20m', band: [15, 80], tell: 0.9, snapGrace: 0.5,
    jolt: { spike: 45, shock: 0.4 }, dashRun: 2.6,
    newRule: '기본 돌진: 꼬리를 틀면 손을 떼요' },
  { id: 2, name: '해초 숲', depthLabel: '수심 20–60m', band: [16, 79], tell: 0.9, snapGrace: 0.5,
    jolt: { spike: 45, shock: 0.4 }, dashRun: 2.6,
    newRule: '지그재그: 좌우로 흔들며 텐션이 툭툭 튄다' },
  { id: 3, name: '산호 절벽', depthLabel: '수심 60–150m', band: [18, 77], tell: 0.9, snapGrace: 0.5,
    jolt: { spike: 45, shock: 0.4 }, dashRun: 2.7,
    newRule: '잠수: 깊이 파고들면 오히려 감아요' },
  { id: 4, name: '난파선 해역', depthLabel: '수심 150–300m', band: [20, 76], tell: 0.75, snapGrace: 0.22,
    jolt: { spike: 45, shock: 0.14 }, dashRun: 2.8,
    newRule: '가짜 휴식: 쉬다가 움찔하면 곧 당긴다' },
  { id: 5, name: '어두운 협곡', depthLabel: '수심 300–600m', band: [22, 74], tell: 0.75, snapGrace: 0.22,
    jolt: { spike: 45, shock: 0.14 }, dashRun: 2.8,
    newRule: '가짜 예고: 꼬리를 틀다가 그냥 쉬기도 한다' },
  { id: 6, name: '빙하 해류', depthLabel: '수심 600–1000m', band: [24, 73], tell: 0.75, snapGrace: 0.22,
    jolt: { spike: 45, shock: 0.14 }, dashRun: 2.9,
    newRule: '무거운 돌진: 돌진이 더 세고 멀리 간다' },
  { id: 7, name: '화산 열수구', depthLabel: '수심 1000–2000m', band: [26, 72], tell: 0.75, snapGrace: 0.22,
    jolt: { spike: 45, shock: 0.14 }, dashRun: 2.9,
    newRule: '분노: 체력 30% 아래에서 더 자주, 세게 돈다' },
  { id: 8, name: '심해 평원', depthLabel: '수심 2000–4000m', band: [28, 71], tell: 0.6, snapGrace: 0.2,
    jolt: { spike: 45, shock: 0.12 }, dashRun: 3,
    newRule: '짧은 예고: 꼬리 신호가 0.6초로 줄어든다' },
  { id: 9, name: '발광 해구', depthLabel: '수심 4000–6000m', band: [30, 70], tell: 0.6, snapGrace: 0.2,
    jolt: { spike: 45, shock: 0.12 }, dashRun: 3,
    newRule: '짧은 휴식: 쉬는 시간이 눈 깜짝할 새다' },
  { id: 10, name: '심연의 왕좌', depthLabel: '수심 6000m 이하', band: [32, 68], tell: 0.6, snapGrace: 0.2,
    jolt: { spike: 45, shock: 0.12 }, dashRun: 3,
    newRule: '겹친 행동: 행동에 무거운 돌진이 겹친다' },
];

const rank = f => RARITIES.indexOf(f.rarity) * 2 + (f.boss ? 1 : 0);

/** All 100 fish, ordered by zone, then rarity (a zone's boss last). */
export const FISH = [ZONE01, ZONE02, ZONE03, ZONE04, ZONE05, ZONE06, ZONE07, ZONE08, ZONE09, ZONE10]
  .flatMap(zone => zone.map((f, i) => ({ f, i })).sort((a, b) => rank(a.f) - rank(b.f) || a.i - b.i).map(x => x.f));
