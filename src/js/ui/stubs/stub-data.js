// STUB — stands in for src/data (design team) only when the real module fails to import.
// Shapes follow src/js/contract.js. Numbers and copy are placeholders.
import { ELEMENTS, SHAPES, KIND_OF, ENEMY_IDS, BOSS_IDS } from '../../legacy-contract.js';

const EL = {
  fire: ['불', '열기', '시전할 때마다 열기가 쌓여 피해가 늘어나요. 10칸이 차면 과열돼 체력을 잃어요.', '몰아붙이기', ['nature', 'ice'], '물과 바위 앞에서는 힘이 빠져요.', ['#e8562a', '#ffb066', '#7a1f14', '#ffe08a']],
  ice: ['얼음', '결정', '완벽하게 그린 룬은 적을 1.2초 얼리고, 보통 룬은 느리게 만들어요.', '정밀 제어', ['water', 'wind'], '불 속성 적에게 약해요.', ['#5cc8f0', '#c8f4ff', '#1f4f8a', '#e8fcff']],
  water: ['물', '젖음', '맞은 적이 젖어서 다음 주문에 1.5배 피해를 받아요. 3연속 명중 시 잉크를 15 돌려받아요.', '유연한 지원', ['fire', 'earth'], '번개와 자연 속성 적에게 약해요.', ['#3a7ee8', '#8cc4ff', '#183a7a', '#c8e8ff']],
  wind: ['바람', '순풍', '짧은 획(120px 미만)은 잉크가 40% 덜 들고, 맞은 적을 획 방향으로 밀어내요.', '속도와 연사', ['nature', 'lightning'], '무거운 대지 속성 적을 잘 못 밀어요.', ['#7ee0b0', '#d0ffe8', '#2a7a5a', '#f0fff8']],
  earth: ['대지', '지형', '주문이 바위벽과 가시를 남겨 적과 탄환을 막아요. 룬이 클수록 오래 남아요.', '수비와 설치', ['lightning', 'fire'], '바람과 자연 속성 적에게 약해요.', ['#b08850', '#e8c890', '#5a3a1a', '#f8e0b0']],
  lightning: ['번개', '박자', '0.6초마다 박자가 울려요. 박자에 맞춰 시전하면 연쇄와 피해가 늘어나고(최대 5중첩), 엇박이면 초기화돼요.', '리듬과 연계', ['water', 'wind'], '대지 속성 적에게는 전기가 흘러가 버려요.', ['#f0d830', '#fff8a0', '#8a6a10', '#ffffe0']],
  light: ['빛', '광휘', '맞지 않고 5번 시전하면 광휘가 가득 차요. 그다음 결계가 체력 20%를 회복하고 상태 이상을 없애요.', '생존', ['shadow', 'arcane'], '빛 속성끼리는 서로 잘 통하지 않아요.', ['#fff0a0', '#ffffff', '#c0a040', '#fffff0']],
  shadow: ['그림자', '대가', '잉크가 모자라면 체력으로 대신 내요(잉크 4당 체력 1). 적을 처치하면 최대 체력의 3%를 회복해요.', '고위험 고보상', ['light', 'arcane'], '빛 속성 적에게 약해요.', ['#7a4ab0', '#b890e8', '#2a1440', '#d8c0ff']],
  nature: ['자연', '성장', '덫과 장판이 시간이 지날수록 자라서 4초 뒤 힘이 50% 늘어나요. 명중하면 독이 쌓여요.', '느긋한 성장', ['water', 'earth'], '불 속성 적에게 약해요.', ['#5ab040', '#a8e870', '#24501a', '#e0ffc0']],
  arcane: ['비전', '메아리', '시전 후 3초 안에 화면을 톡 치면 마지막 룬을 같은 자리에 다시 시전해요(잉크 2배).', '변칙과 기교', ['shadow', 'light'], '그림자 속성 적에게 약해요.', ['#e060d0', '#ffa8f0', '#6a1a70', '#ffd8fa']],
};

export const ELEMENT_DATA = Object.fromEntries(ELEMENTS.map((id) => {
  const [name, rule, ruleDesc, style, strong, weakness, c] = EL[id];
  return [id, { id, name, rule, ruleDesc, style, strong, weakness, params: {},
    colors: { main: c[0], light: c[1], dark: c[2], glow: c[3] } }];
}));

const NAMES = {
  fire: '화염구,불꽃 파도,화염 장막,연쇄 폭발,불씨 지뢰,화염창,불바다,태양 낙하',
  ice: '얼음 가시,서리 바람,빙벽,빙결 연쇄,얼음 덫,고드름 창,눈보라,절대영도',
  water: '물방울 탄,해일,물의 막,튀는 물줄기,소용돌이 웅덩이,수압 광선,회복의 안개비,대홍수',
  wind: '바람 칼날,돌풍,회오리 방벽,칼바람 난무,소용돌이 함정,진공 화살,폭풍의 눈,대폭풍',
  earth: '바위 투척,지진,돌벽,연쇄 낙석,가시 돌기,지맥 관통,늪,거신 소환',
  lightning: '벼락,전류 채찍,전기 결계,연쇄 번개,피뢰침,레일건,뇌운,천둥 심판',
  light: '빛의 창,섬광 베기,성역,굴절 광선,빛의 수정,레이저,축복의 빛기둥,새벽',
  shadow: '그림자 송곳,어둠 낫,그림자 분신,저주 전염,그림자 손,공허 화살,어둠 안개,일식',
  nature: '가시 씨앗,덩굴 채찍,나무 방패,포자 전염,식인꽃,가시덩굴 창,독 늪,세계수',
  arcane: '마력탄,공간 베기,시간 정지 결계,메아리 탄,차원 지뢰,마력포,중력장,시간 역행',
};
const DESC = {
  tri: (n) => `가장 가까운 적에게 ${n}을(를) 날려 12의 피해를 줘요. 완벽하게 그리면 작은 폭발이 더해져요.`,
  line: (n) => `그은 선을 따라 ${n}이(가) 지나가며 닿은 모든 적에게 10의 피해를 줘요.`,
  circle: (n) => `플레이어를 감싸 그리면 4초 동안 피해 20을 막는 보호막이 되고, 다른 곳에 그리면 적과 탄환을 막는 벽이 생겨요.`,
  zig: (n) => `첫 적에게 9의 피해를 주고 가까운 적에게 최대 3번 튀어요. 튈 때마다 피해가 15% 줄어요.`,
  vee: (n) => `그린 자리에 0.5초 뒤 작동하는 덫을 깔아요. 밟은 적에게 18의 피해를 줘요. 8초 동안 남아요.`,
  arrow: (n) => `화살표 방향으로 관통하는 ${n}을(를) 쏴서 지나간 모든 적에게 14의 피해를 줘요.`,
  spiral: (n) => `그린 크기만큼 장판을 5초 동안 펼쳐 안의 적에게 초당 6의 피해를 줘요.`,
  star: (n) => `잉크를 모두 써서 방 전체에 60의 피해를 줘요. 잉크가 80% 이상일 때만 쓸 수 있어요.`,
};

export const SPELLS = [];
for (const el of ELEMENTS) {
  const names = NAMES[el].split(',');
  SHAPES.forEach((shape, i) => {
    const kind = KIND_OF[shape];
    SPELLS.push({ id: `${el}.${shape}`, element: el, shape, name: names[i], desc: DESC[shape](names[i]),
      kind, cost: [12, 14, 20, 18, 16, 20, 26, 80][i], p: { dmg: 12 }, vfx: `${el}.${kind}`, sfx: `cast.${el}`, up: [1.2, 1.4, 1.6] });
  });
}

const ENEMY_NAMES = ['슬라임', '해골 궁수', '박쥐', '버섯 주술사', '뼈 기사', '도깨비불', '얼음 꼬마', '책 미믹', '잉크 덩어리',
  '서리 마법사', '촛불 골렘', '종이 떼', '별의 눈', '폭풍 기사', '공허 보행자', '수정 파수꾼', '혜성 폭격수', '등불 천사',
  '새끼 거미', '잉크 방울', '별 조각'];
export const ENEMIES = Object.fromEntries(ENEMY_IDS.map((id, i) => [id, {
  id, name: ENEMY_NAMES[i], element: ELEMENTS[i % 10], hp: 20 + i * 3, speed: 30, r: 6, ai: 'chaser',
  attacks: [{ kind: 'melee', telegraph: 0.7, dmg: 1, cd: 1.5 }], sprite: `enemy.${id}`, floor: 1 + Math.floor(i / 6) % 3, cost: 1,
}]));
const BOSS_NAMES = ['묘지기 거미', '거울 사서', '별을 삼킨 자'];
const TWISTS = ['inkfog', 'mirror', 'sequence'];
export const BOSSES = Object.fromEntries(BOSS_IDS.map((id, i) => [id, {
  id, name: BOSS_NAMES[i], element: ['nature', 'ice', 'arcane'][i], hp: 400 + i * 200, speed: 20, r: 20, ai: 'boss',
  attacks: [], sprite: `boss.${id}`, floor: i + 1, cost: 0,
  phases: [{ hpBelow: 1, attacks: [] }, { hpBelow: 0.5, attacks: [], twist: TWISTS[i] }],
}]));
export const FLOORS = [
  { id: 1, name: '이끼 낀 지하 묘지', theme: 'crypt', rooms: 5, budget: [4, 5, 6, 7, 8], enemies: ENEMY_IDS.slice(0, 6), boss: 'crypt_spider', music: 'floor1' },
  { id: 2, name: '얼어붙은 도서관', theme: 'library', rooms: 5, budget: [6, 7, 8, 9, 10], enemies: ENEMY_IDS.slice(6, 12), boss: 'mirror_librarian', music: 'floor2' },
  { id: 3, name: '별의 탑', theme: 'tower', rooms: 5, budget: [8, 9, 10, 11, 12], enemies: ENEMY_IDS.slice(12, 18), boss: 'star_eater', music: 'floor3' },
];
export const REWARDS = { pool: [], weights: {} };
export const COMBOS = [{ a: 'fire', b: 'wind', id: 'firestorm', name: '화염 폭풍', desc: '불과 바람이 만나 불길이 휘몰아쳐요.', kind: 'field', p: {}, vfx: 'combo.firestorm' }];
export const REACTIONS = [
  { status: 'wet', element: 'lightning', id: 'electrocute', name: '감전', mul: 2, effect: {} },
  { status: 'oil', element: 'fire', id: 'explode', name: '폭발', mul: 2, effect: {} },
  { status: 'freeze', element: 'earth', id: 'shatter', name: '분쇄', mul: 2.5, effect: {} },
];

// Personality test: 8 questions × 5 answers. Each question's answers cover all 10 elements once,
// built from a round-robin pairing so no pair repeats (every element reachable as the top result).
const QTEXT = [
  ['던전 입구에서 낯선 문을 발견했어요. 당신은?', ['일단 힘껏 걷어차 본다', '문틈으로 조용히 살펴본다', '동료들이 올 때까지 기다린다', '문에 새겨진 무늬를 해독한다', '돌아서 다른 길을 찾는다']],
  ['친구가 내 계획에 반대할 때 나는?', ['내 생각을 열정적으로 설득한다', '근거를 차근차근 정리해 보여준다', '친구 의견도 섞어 새 계획을 만든다', '일단 믿고 따라가 본다', '각자 해 보고 결과로 말하자고 한다']],
  ['갑자기 하루가 통째로 비었다면?', ['미뤄 둔 일을 한 번에 몰아서 끝낸다', '즉흥적으로 멀리 떠난다', '좋아하는 사람들과 시간을 보낸다', '집을 정리하고 화분을 돌본다', '새로운 취미를 시험해 본다']],
  ['게임에서 가장 좋아하는 순간은?', ['적을 한 번에 쓸어버릴 때', '완벽한 타이밍을 맞췄을 때', '동료를 살려냈을 때', '숨겨진 비밀을 찾았을 때', '아슬아슬하게 살아남았을 때']],
  ['어려운 문제 앞에서 나는?', ['정면으로 부딪힌다', '조각조각 나눠서 푼다', '도움을 청하고 같이 푼다', '잠시 쉬고 나중에 떠올린다', '아무도 안 쓴 방법을 찾는다']],
  ['모험 동료에게 듣고 싶은 말은?', ['너 덕분에 이겼어', '너는 늘 침착하구나', '너랑 있으면 편해', '네 선택은 언제나 놀라워', '너는 끝까지 버티는구나']],
  ['마법 학교에서 고른 수업은?', ['전투 마법 실습', '정밀 마법진 제도', '치유와 보호 마법', '고대 주문 연구', '금지된 마법의 역사']],
  ['여행 가방에 꼭 챙기는 것은?', ['간식 잔뜩', '꼼꼼한 일정표', '구급상자', '씨앗이나 기념품을 담을 주머니', '정체 모를 낡은 지도']],
];
function roundRobin(round) {
  // circle method on 10 players: element 0 fixed, others rotate
  const ids = ELEMENTS.slice(1);
  const rot = ids.slice(round).concat(ids.slice(0, round));
  const arr = [ELEMENTS[0], ...rot];
  const pairs = [];
  for (let i = 0; i < 5; i++) pairs.push([arr[i], arr[9 - i]]);
  return pairs;
}
export const QUESTIONS = QTEXT.map(([q, texts], qi) => {
  const pairs = roundRobin(qi);
  return { id: `q${qi + 1}`, q, answers: texts.map((text, ai) => ({ text, el: pairs[ai], reason: text })) };
});

export function scoreQuiz(picks, tbEl) {
  const scores = Object.fromEntries(ELEMENTS.map((e) => [e, 0]));
  const byEl = Object.fromEntries(ELEMENTS.map((e) => [e, []]));
  picks.forEach((p, qi) => {
    if (p && typeof p === 'object' && p.tb) { tbEl = p.tb; return; }
    const a = QUESTIONS[qi] && QUESTIONS[qi].answers[p];
    if (!a) return;
    for (const e of a.el) { scores[e] += 1; byEl[e].push(a.reason); }
  });
  const ranking = ELEMENTS.map((el) => ({ el, score: scores[el] + (el === tbEl ? 0.5 : 0) }))
    .sort((a, b) => b.score - a.score || ELEMENTS.indexOf(a.el) - ELEMENTS.indexOf(b.el));
  const tie = ranking[0].score === ranking[1].score;
  const top = ranking[0].el;
  return { scores, ranking, ranked: ranking.map((r) => r.el), top, runnerUp: ranking[1].el, tie,
    tied: tie ? [ranking[0].el, ranking[1].el] : null, reasons: byEl[top] };
}

export function tieBreak(e1, e2) {
  return { q: '마지막 질문! 둘 중 더 끌리는 쪽은?', answers: [
    { text: `${ELEMENT_DATA[e1].style}: ${ELEMENT_DATA[e1].ruleDesc.split('.')[0]}`, el: [e1], reason: ELEMENT_DATA[e1].style },
    { text: `${ELEMENT_DATA[e2].style}: ${ELEMENT_DATA[e2].ruleDesc.split('.')[0]}`, el: [e2], reason: ELEMENT_DATA[e2].style },
  ] };
}

export const DATA = { ELEMENT_DATA, SPELLS, ENEMIES, BOSSES, FLOORS, REWARDS, COMBOS, REACTIONS, QUESTIONS, scoreQuiz, tieBreak };
