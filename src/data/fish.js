// Fish and zone data in the schema.js format. Sample set (12 fish, zones 1-3);
// the designer replaces this file with the full ~100 fish. Code reads only
// FISH and ZONES from here, so nothing else needs to change when it does.

/** 10 sea areas, shallow to deep. */
export const ZONES = [
  { id: 1, name: '얕은 바다', depthLabel: '수심 10m' },
  { id: 2, name: '산호 절벽', depthLabel: '수심 40m' },
  { id: 3, name: '어두운 협곡', depthLabel: '수심 120m' },
  { id: 4, name: '난파선 무덤', depthLabel: '수심 250m' },
  { id: 5, name: '빙하 해구', depthLabel: '수심 500m' },
  { id: 6, name: '열수 분출구', depthLabel: '수심 900m' },
  { id: 7, name: '심해 평원', depthLabel: '수심 1500m' },
  { id: 8, name: '발광 숲', depthLabel: '수심 2500m' },
  { id: 9, name: '해연', depthLabel: '수심 4000m' },
  { id: 10, name: '심연의 바닥', depthLabel: '수심 6000m' },
];

const pal = (base, belly, fin, accent) => ({ base, belly, fin, accent });

/** @type {import('./schema.js').Fish[]} */
export const FISH = [
  // ---------- zone 1: 얕은 바다 ----------
  {
    id: 'sardine', name: '정어리', zone: 1, rarity: 'common', boss: false,
    stats: { str: 0.7, sta: 30, dash: 0.25, dist: 18 },
    buff: { id: 'school', name: '떼 몰이', desc: '5초간 감기 2배', type: 'active', cd: 15,
      effects: [{ kind: 'reelBoost', mul: 2, dur: 5 }] },
    lore: '수천 마리가 한 몸처럼 움직인다. 한 마리를 낚으면 떼가 따라온다.',
    sprite: { body: 'slim', size: 's', palette: pal('#a9cfe0', '#eef6fa', '#7fa9bf', '#3d6b85'),
      pattern: 'dots', dorsal: 'low', tail: 'fork', extras: [], eye: 'small' },
  },
  {
    id: 'mackerel', name: '고등어', zone: 1, rarity: 'common', boss: false,
    stats: { str: 0.8, sta: 36, dash: 0.3, dist: 20 },
    behavior: { rest: 0.9 },
    buff: { id: 'blueback', name: '등푸른 힘', desc: '감을 때 텐션 −15%', type: 'passive',
      effects: [{ kind: 'tensionGain', mul: 0.85 }] },
    lore: '등의 물결무늬는 파도를 닮았다. 쉬지 않고 헤엄친다.',
    sprite: { body: 'fusiform', size: 'm', palette: pal('#3f7f8f', '#e3eef0', '#2f5f6b', '#1d3c45'),
      pattern: 'tiger', dorsal: 'low', tail: 'fork', extras: [], eye: 'small' },
  },
  {
    id: 'puffer', name: '복어', zone: 1, rarity: 'uncommon', boss: false,
    stats: { str: 0.9, sta: 45, dash: 0.35, dist: 24 },
    buff: { id: 'puff', name: '부풀기', desc: '6초간 안 끊김', type: 'active', cd: 20,
      effects: [{ kind: 'noSnap', dur: 6 }] },
    lore: '겁을 먹으면 공처럼 부푼다. 가시에는 손대지 말 것.',
    sprite: { body: 'puffer', size: 's', palette: pal('#f0c75e', '#fff3c9', '#d9a63c', '#6b4a12'),
      pattern: 'spots', dorsal: 'spiky', tail: 'round', extras: [], eye: 'big' },
  },
  {
    id: 'flounder', name: '넙치', zone: 1, rarity: 'rare', boss: false,
    stats: { str: 0.95, sta: 50, dash: 0.3, dist: 22 },
    behavior: { rest: 1.2 },
    buff: { id: 'sandhide', name: '모래 숨기', desc: '느슨해도 +1.5초', type: 'passive',
      effects: [{ kind: 'slackGrace', sec: 1.5 }] },
    lore: '모래 바닥과 똑같은 색으로 숨는다. 두 눈이 한쪽에 몰려 있다.',
    sprite: { body: 'flat', size: 'm', palette: pal('#8f7a5c', '#f2e9d8', '#6f5d44', '#3b2f20'),
      pattern: 'marble', dorsal: 'low', tail: 'round', extras: [], eye: 'small' },
  },
  {
    id: 'king-seabream', name: '왕참돔', zone: 1, rarity: 'epic', boss: true,
    stats: { str: 1.05, sta: 70, dash: 0.45, dist: 30 },
    behavior: { tell: 0.9, rest: 1 },
    buff: { id: 'kingline', name: '왕의 낚싯줄', desc: '줄 길이 +30%', type: 'passive',
      effects: [{ kind: 'lineLength', mul: 1.3 }] },
    lore: '얕은 바다의 주인. 붉은 비늘이 노을빛에 불타듯 빛난다.',
    sprite: { body: 'tall', size: 'xl', palette: pal('#d9604f', '#ffd9c9', '#b8433a', '#ffe08a'),
      pattern: 'scales', dorsal: 'spiky', tail: 'fork', extras: ['crown'], eye: 'big' },
  },

  // ---------- zone 2: 산호 절벽 ----------
  {
    id: 'scorpionfish', name: '쏨뱅이', zone: 2, rarity: 'common', boss: false,
    stats: { str: 0.95, sta: 48, dash: 0.35, dist: 24 },
    buff: { id: 'spinesense', name: '가시 감각', desc: '돌진 예고 +0.4초', type: 'passive',
      effects: [{ kind: 'dashWarn', sec: 0.4 }] },
    lore: '바위 틈에서 꼼짝 않고 먹이를 기다린다. 등가시가 날카롭다.',
    sprite: { body: 'fusiform', size: 'm', palette: pal('#b5523b', '#f0c2a8', '#8a3a28', '#3d1a10'),
      pattern: 'marble', dorsal: 'spiky', tail: 'round', extras: ['whiskers'], eye: 'big' },
  },
  {
    id: 'octopus', name: '문어', zone: 2, rarity: 'uncommon', boss: false,
    stats: { str: 1.0, sta: 55, dash: 0.4, dist: 30 },
    behavior: { rest: 1.2 },
    buff: { id: 'ink', name: '먹물', desc: '3초간 멈춤', type: 'active', cd: 14,
      effects: [{ kind: 'freeze', dur: 3 }] },
    lore: '여덟 개의 다리로 바위에 매달린다. 위험하면 먹물을 뿜는다.',
    sprite: { body: 'octopus', size: 'm', palette: pal('#d0607f', '#f3b6c6', '#a8455f', '#5a1a2c'),
      pattern: 'dots', dorsal: 'none', tail: 'round', extras: [], eye: 'big' },
  },
  {
    id: 'lionfish', name: '쏠배감펭', zone: 2, rarity: 'rare', boss: false,
    stats: { str: 1.05, sta: 58, dash: 0.45, dist: 28 },
    behavior: { tell: 0.75 },
    buff: { id: 'venom', name: '독가시', desc: '5초간 힘 −40%', type: 'active', cd: 18,
      effects: [{ kind: 'slow', mul: 0.6, dur: 5 }] },
    lore: '화려한 지느러미는 경고다. 산호 사이를 천천히 떠다닌다.',
    sprite: { body: 'tall', size: 'm', palette: pal('#e8e0d2', '#fff8ee', '#c2462f', '#7a1f12'),
      pattern: 'bands', dorsal: 'sail', tail: 'fan', extras: ['crest'], eye: 'small' },
  },
  {
    id: 'giant-moray', name: '대왕곰치', zone: 2, rarity: 'epic', boss: true,
    stats: { str: 1.15, sta: 80, dash: 0.5, dist: 34 },
    behavior: { special: 'double', dashPull: 2.8 },
    buff: { id: 'jaw', name: '끈질긴 턱', desc: '체력 소모 +25%', type: 'passive',
      effects: [{ kind: 'staminaDrain', mul: 1.25 }] },
    lore: '절벽 동굴의 주인. 한 번 물면 두 번 몸부림친다.',
    sprite: { body: 'eel', size: 'xl', palette: pal('#5f7a3a', '#c9d49a', '#46592a', '#e0d040'),
      pattern: 'spots', dorsal: 'low', tail: 'pointed', extras: ['teeth'], eye: 'small' },
  },

  // ---------- zone 3: 어두운 협곡 ----------
  {
    id: 'firefly-squid', name: '반딧불오징어', zone: 3, rarity: 'common', boss: false,
    stats: { str: 1.0, sta: 55, dash: 0.4, dist: 30 },
    behavior: { rest: 0.9 },
    buff: { id: 'glowrest', name: '푸른 섬광', desc: '쉴 때 감기 +30%', type: 'passive',
      effects: [{ kind: 'restReel', mul: 1.3 }] },
    lore: '어둠 속에서 푸르게 깜빡인다. 빛으로 서로를 부른다.',
    sprite: { body: 'squid', size: 's', palette: pal('#4a5fa8', '#9fb4ff', '#33447a', '#7ff0ff'),
      pattern: 'dots', dorsal: 'none', tail: 'pointed', extras: ['glow'], eye: 'glow' },
  },
  {
    id: 'lantern-angler', name: '초롱아귀', zone: 3, rarity: 'legendary', boss: false,
    stats: { str: 1.1, sta: 65, dash: 0.45, dist: 32 },
    behavior: { special: 'feint' },
    buff: { id: 'lantern', name: '초롱불', desc: '희귀 물고기 +10%', type: 'passive',
      effects: [{ kind: 'luck', pct: 0.1 }] },
    lore: '머리의 초롱으로 먹이를 꾀어낸다. 그 빛을 본 물고기는 돌아오지 못한다.',
    sprite: { body: 'angler', size: 'l', palette: pal('#2d2a3a', '#4a4560', '#1c1a26', '#ffe27a'),
      pattern: 'none', dorsal: 'none', tail: 'round', extras: ['lure', 'teeth'], eye: 'glow' },
  },
  {
    id: 'marlin', name: '청새치', zone: 3, rarity: 'legendary', boss: true,
    stats: { str: 1.3, sta: 90, dash: 0.6, dist: 42 },
    behavior: { special: 'enrage', tell: 0.9 },
    buff: { id: 'spear', name: '창 찌르기', desc: '체력 40% 감소', type: 'active', cd: 18,
      effects: [{ kind: 'staminaHit', pct: 0.4 }] },
    lore: '협곡을 가르는 푸른 창. 지칠수록 더 사납게 날뛴다.',
    sprite: { body: 'long', size: 'xl', palette: pal('#4f8fd0', '#dbe9f7', '#2f5f99', '#1a2f4f'),
      pattern: 'stripes', dorsal: 'sail', tail: 'lunate', extras: ['bill'], eye: 'big' },
  },
];
