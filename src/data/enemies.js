// 룬 캐스터 — regular enemies and summons (design team). Shape: contract.js @typedef EnemyDef.
// Extra fields (engine reads if present): role 'basic'|'elite'|'summon', weak [element ids ×1.5],
// desc (codex line). resist is derived: own element ×0.5, every element whose `strong` list
// contains this enemy's element ×1.5 (so the matchup chart in ELEMENT_DATA is the single source).
// Telegraph minimums: floor 1 ≥ 0.7 s, otherwise ≥ 0.5 s (tests/data/validate.mjs).
import { ELEMENT_DATA } from './elements.js';

const A = {
  melee: (dmg, cd, telegraph, range = 16) => ({ kind: 'melee', telegraph, dmg, cd, range }),
  shot: (dmg, cd, telegraph, speed, range) => ({ kind: 'shot', telegraph, dmg, cd, speed, range }),
  spread: (dmg, cd, telegraph, count, speed, range) => ({ kind: 'spread', telegraph, dmg, cd, count, speed, range }),
  charge: (dmg, cd, telegraph, speed, range) => ({ kind: 'charge', telegraph, dmg, cd, speed, range }),
  slam: (dmg, cd, telegraph, radius, range) => ({ kind: 'slam', telegraph, dmg, cd, radius, range }),
  beam: (dmg, cd, telegraph, width, range) => ({ kind: 'beam', telegraph, dmg, cd, width, range }),
  nova: (dmg, cd, telegraph, radius, count) => ({ kind: 'nova', telegraph, dmg, cd, radius, count }),
  summon: (id, count, cd, telegraph) => ({ kind: 'summon', telegraph, dmg: 0, cd, count, summon: id }),
};

/** Resist map from the element matchup chart. */
export function resistFor(el) {
  const r = { [el]: 0.5 };
  for (const [id, e] of Object.entries(ELEMENT_DATA)) if (e.strong.includes(el)) r[id] = 1.5;
  return r;
}

function E(id, name, floor, element, role, cost, hp, speed, r, ai, attacks, desc) {
  const resist = resistFor(element);
  const weak = Object.keys(resist).filter((k) => resist[k] > 1);
  return { id, name, floor, element, role, cost, hp, speed, r, ai, attacks, resist, weak, sprite: `enemy.${id}`, desc };
}

export const ENEMIES = {
  // ── floor 1 · 이끼 낀 지하 묘지 (crypt) ── basic HP 15–30 → 2–3 good bolts
  slime: E('slime', '이끼 슬라임', 1, 'nature', 'basic', 1, 28, 34, 6, 'chaser',
    [A.melee(6, 1.8, 0.7)], '느릿느릿 다가와 몸통 박치기를 해요.'),
  bat: E('bat', '묘지 박쥐', 1, 'shadow', 'basic', 1, 16, 72, 5, 'dasher',
    [A.charge(5, 2.4, 0.7, 200, 90)], '잠깐 멈칫한 뒤 직선으로 돌진해요.'),
  skel_archer: E('skel_archer', '해골 궁수', 1, 'earth', 'basic', 2, 26, 30, 6, 'shooter',
    [A.shot(7, 2.6, 0.8, 120, 170)], '거리를 두고 활을 당겨요. 시위를 당기는 동작을 보면 피하세요.'),
  wisp: E('wisp', '도깨비불', 1, 'fire', 'basic', 2, 20, 46, 5, 'bomber',
    [A.nova(14, 99, 0.9, 30)], '붙으면 부풀어 오르다가 터져요. 부푸는 동안 떨어지세요.'),
  shroom_shaman: E('shroom_shaman', '버섯 주술사', 1, 'nature', 'elite', 3, 44, 22, 7, 'summoner',
    [A.spread(5, 3.6, 0.9, 3, 90, 150), A.summon('slime', 1, 7, 1.0)], '포자를 흩뿌리고 슬라임을 불러내요. 먼저 잡으세요.'),
  bone_knight: E('bone_knight', '해골 기사', 1, 'ice', 'elite', 4, 72, 26, 8, 'tank',
    [A.slam(12, 3.0, 1.0, 26, 24)], '튼튼하고 느려요. 검을 치켜들면 내려찍기가 와요.'),

  // ── floor 2 · 얼어붙은 도서관 (library) ── basic HP 30–45
  ice_imp: E('ice_imp', '서리 임프', 2, 'ice', 'basic', 2, 34, 52, 6, 'shooter',
    [A.shot(6, 2.2, 0.6, 140, 170)], '얼음 조각을 던지고 재빨리 자리를 옮겨요.'),
  book_mimic: E('book_mimic', '책 미믹', 2, 'arcane', 'basic', 2, 40, 40, 7, 'charger',
    [A.charge(11, 3.0, 0.7, 230, 130)], '책장을 펄럭이다가 이빨을 드러내며 덮쳐요.'),
  ink_blob: E('ink_blob', '잉크 덩어리', 2, 'water', 'basic', 2, 42, 32, 7, 'splitter',
    [A.melee(7, 1.8, 0.6), A.summon('ink_droplet', 2, 99, 0.5)], '쓰러지면 잉크 방울 2개로 갈라져요.'),
  frost_mage: E('frost_mage', '서리 마법사', 2, 'ice', 'elite', 4, 56, 28, 7, 'sniper',
    [A.beam(13, 4.2, 1.1, 8, 280)], '바닥에 조준선을 그은 뒤 얼음 광선을 쏴요.'),
  candle_golem: E('candle_golem', '촛농 골렘', 2, 'fire', 'elite', 5, 120, 24, 10, 'tank',
    [A.slam(12, 3.2, 1.0, 30, 26), A.nova(6, 6, 0.9, 60, 8)], '촛농을 흘리며 걷다가 불꽃 고리를 퍼뜨려요.'),
  paper_swarm: E('paper_swarm', '종이 떼', 2, 'wind', 'basic', 1, 30, 80, 7, 'chaser',
    [A.melee(3, 1.1, 0.5, 18)], '빠르지만 약해요. 몰려오기 전에 휩쓸어 버리세요.'),

  // ── floor 3 · 별의 탑 (tower) ── basic HP 43–60 → 3–4 upgraded bolts
  star_eye: E('star_eye', '별의 눈', 3, 'arcane', 'basic', 2, 50, 0, 8, 'turret',
    [A.spread(6, 3.0, 0.8, 5, 110, 200)], '움직이지 않고 부채꼴로 별빛을 쏴요.'),
  storm_knight: E('storm_knight', '폭풍 기사', 3, 'lightning', 'elite', 5, 130, 40, 9, 'charger',
    [A.charge(13, 3.4, 0.8, 260, 160), A.slam(10, 3.0, 0.8, 28, 24)], '창을 겨누고 번개처럼 돌진해요.'),
  void_walker: E('void_walker', '공허 보행자', 3, 'shadow', 'basic', 2, 52, 50, 7, 'dasher',
    [A.charge(9, 2.8, 0.6, 260, 110)], '어둠 속으로 사라졌다가 옆에서 튀어나와요.'),
  crystal_sentinel: E('crystal_sentinel', '수정 파수꾼', 3, 'earth', 'elite', 5, 150, 20, 10, 'tank',
    [A.beam(12, 4.0, 1.0, 10, 240), A.nova(7, 5, 0.9, 50, 6)], '수정 몸에서 광선을 뿜어요. 느리지만 단단해요.'),
  comet_bomber: E('comet_bomber', '혜성 폭격수', 3, 'fire', 'basic', 3, 46, 34, 7, 'bomber',
    [A.slam(12, 3.4, 1.0, 34, 180)], '멀리서 혜성을 떨어뜨려요. 바닥의 붉은 원을 피하세요.'),
  seraph_lantern: E('seraph_lantern', '세라프 등불', 3, 'light', 'basic', 3, 48, 36, 7, 'healer',
    [A.shot(7, 2.6, 0.6, 150, 180)], '동료를 치유해요. 가장 먼저 꺼뜨려야 할 적.'),

  // ── summons / splits ──
  spiderling: E('spiderling', '새끼 거미', 1, 'nature', 'summon', 0, 10, 64, 4, 'chaser',
    [A.melee(4, 1.5, 0.7, 14)], '묘지기 거미가 낳은 새끼.'),
  ink_droplet: E('ink_droplet', '잉크 방울', 2, 'water', 'summon', 0, 14, 56, 4, 'chaser',
    [A.melee(5, 1.5, 0.5, 14)], '잉크 덩어리에서 떨어져 나온 방울.'),
  star_shard: E('star_shard', '별 조각', 3, 'arcane', 'summon', 0, 18, 60, 5, 'bomber',
    [A.nova(12, 99, 0.7, 26)], '별을 삼킨 자가 흩뿌린 조각. 다가와 터져요.'),
};

/** Enemy-side healer tuning (ai 'healer'): heals allies in radius. */
export const HEALER = { radius: 80, heal: 12, cd: 4, telegraph: 0.8 };
