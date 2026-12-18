// STUB — M2 data the UI needs until the DUEL team ships it (contract "M2 additions"): relics, achievements,
// ascension, tutorial steps, foe titles / intro lines, the training golem. Used by stub-data.js, and by the UI
// as a fallback when the real DATA lacks a key (ui/data.js). Copy is placeholder but player-facing Korean.
import { ELEMENTS, FOES } from '../../contract.js';

const R = (id, name, desc, rarity, el = null) => ({ id, name, desc, rarity, el, icon: id });
const EL_RELIC = {
  fire: ['잉걸불 심장', '열기가 1칸 더 빨리 차요.'], ice: ['서리 결정', '얼린 적이 0.5초 더 얼어 있어요.'],
  water: ['조개 성배', '젖은 적에게 주는 피해 +10%.'], wind: ['깃털 부적', '방패와 반사의 회복이 20% 빨라요.'],
  earth: ['화강암 인장', '방패가 막는 피해 +15%.'], lightning: ['천둥 북', '박자 판정이 넉넉해져요.'],
  light: ['성자의 등불', '광휘로 회복하는 양 +30%.'], shadow: ['피의 계약서', '흡혈량 +20%.'],
  nature: ['세계수 씨앗', '저주 피해가 더 빨리 자라요.'], arcane: ['메아리 수정', '메아리 재시전 잉크 -25%.'],
};
export const relics = Object.fromEntries([
  ...ELEMENTS.map((el) => R(`relic_${el}`, EL_RELIC[el][0], EL_RELIC[el][1], 'rare', el)),
  R('ink_well', '마르지 않는 잉크병', '잉크가 10% 빨리 차요.', 'common'),
  R('old_quill', '낡은 깃펜', '좋음 이상으로 그린 룬의 피해 +5%.', 'common'),
  R('lucky_coin', '행운의 동전', '치명타 확률 +5%.', 'common'),
  R('thick_cloak', '두꺼운 망토', '받는 피해 -5%.', 'common'),
  R('hourglass', '모래시계 조각', '집중 게이지 +0.5초.', 'common'),
  R('bandage', '마법 붕대', '결투가 끝날 때마다 체력 5 회복.', 'common'),
  R('whetstone', '룬 숫돌', '공격 룬의 피해 +8%.', 'common'),
  R('bell', '경고의 종', '강공격의 예고가 0.1초 길어요.', 'common'),
  R('mirror_shard', '거울 조각', '완벽 반사의 피해 +25%.', 'rare'),
  R('parry_gauntlet', '패링 건틀릿', '패링하면 잉크 10을 돌려받아요.', 'rare'),
  R('scissors', '은 가위', '끊기에 성공하면 적이 0.3초 더 경직돼요.', 'rare'),
  R('spear_tip', '창끝 조각', '관통 후 취약 시간이 1초 늘어나요.', 'rare'),
  R('combo_ring', '연속의 반지', '콤보 5 이상일 때 피해 +10%.', 'rare'),
  R('star_map', '별자리 지도', '궁극기에 필요한 잉크가 70으로 줄어요.', 'epic'),
  R('phoenix', '불사조 깃털', '한 번 쓰러져도 체력 30으로 일어나요.', 'epic'),
  R('crown', '룬 왕관', '모든 룬의 피해 +12%.', 'epic'),
  R('time_gear', '시간의 톱니', '그리는 동안 시간이 더 느려져요.', 'epic'),
  R('twin_seal', '쌍둥이 인장', '인장 룬의 잉크 -20%.', 'rare'),
  R('ward_charm', '수호 부적', '패링 판정이 0.05초 넉넉해요.', 'rare'),
  R('ink_heart', '잉크 심장', '최대 잉크 +20.', 'common'),
].map((r) => [r.id, r]));

const A = (id, name, desc, test) => ({ id, name, desc, icon: id, test });
const perEl = (r) => Object.values(r.perElement || {});
export const achievements = [
  A('first_run', '첫 발걸음', '모험을 처음 시작해요.', (r) => r.runs >= 1),
  A('floor2', '서고에 들어서다', '2층에 도달해요.', (r) => r.bestFloor >= 2),
  A('floor3', '탑에 오르다', '3층에 도달해요.', (r) => r.bestFloor >= 3),
  A('first_win', '탑의 정복자', '모험을 처음으로 클리어해요.', (r) => r.runWins >= 1),
  A('wins5', '노련한 결투가', '모험을 5번 클리어해요.', (r) => r.runWins >= 5),
  A('asc1', '더 높은 곳으로', '승천 1단계를 열어요.', (r) => r.ascensionUnlocked >= 1),
  A('asc5', '정점', '승천 5단계를 열어요.', (r) => r.ascensionUnlocked >= 5),
  A('parry10', '칼날 위의 춤', '패링을 모두 10번 해요.', (r) => r.parries >= 10),
  A('parry100', '패링의 달인', '패링을 모두 100번 해요.', (r) => r.parries >= 100),
  A('reflect20', '거울의 주인', '완벽 반사를 모두 20번 해요.', (r) => r.perfectReflects >= 20),
  A('interrupt20', '말 끊기 장인', '완벽 끊기를 모두 20번 해요.', (r) => r.perfectInterrupts >= 20),
  A('combo10', '멈추지 않는 손', '한 번에 콤보 10을 이어요.', (r) => r.bestCombo >= 10),
  A('combo25', '룬의 폭풍', '한 번에 콤보 25를 이어요.', (r) => r.bestCombo >= 25),
  A('relics5', '수집가', '유물을 모두 5개 모아요.', (r) => r.relicsFound >= 5),
  A('relics30', '보물 사냥꾼', '유물을 모두 30개 모아요.', (r) => r.relicsFound >= 30),
  A('daily1', '오늘의 도전자', '오늘의 결투에 도전해요.', (r) => r.dailyPlayed >= 1),
  A('daily_win', '오늘의 승자', '오늘의 결투를 클리어해요.', (r) => r.dailyWins >= 1),
  A('three_el', '다재다능', '3가지 속성으로 모험을 해요.', (r) => perEl(r).filter((p) => p.runs > 0).length >= 3),
  A('all_el', '열 가지 마법', '10가지 속성으로 모두 모험을 해요.', (r) => perEl(r).filter((p) => p.runs > 0).length >= 10),
  A('flawless', '흠 없는 승리', '피해를 30 이하로 받고 모험을 클리어해요.', (r, s) => !!(s && s.won && (s.damageTaken || 0) <= 30)),
  A('sharp', '정확한 손끝', '정확도 90% 이상으로 모험을 클리어해요.', (r, s) => !!(s && s.won && (s.accuracy || 0) >= 0.9)),
  A('speed', '번개 같은 정복', '15분 안에 모험을 클리어해요.', (r, s) => !!(s && s.won && s.time > 0 && s.time <= 900)),
];

export const ascension = [
  null,
  { name: '승천 1', desc: '적의 체력이 10% 늘어나요.', mods: { foeHp: 1.1 } },
  { name: '승천 2', desc: '층 사이 회복이 절반으로 줄어요.', mods: { floorHeal: 0.5 } },
  { name: '승천 3', desc: '적의 예고가 10% 짧아져요.', mods: { tell: 0.9 } },
  { name: '승천 4', desc: '보상 선택지가 2개로 줄어요.', mods: { choices: 2 } },
  { name: '승천 5', desc: '모든 적이 더 아프게 때려요 (+20%).', mods: { foeDmg: 1.2 } },
];

export const tutorial = [
  { move: 'strike', expect: 'circle', text: '칼을 치켜들면 원을 그려 방패!' },
  { move: 'missile', expect: 'vee', text: '구슬이 빛나면 V를 그려 반사!' },
  { move: 'channel', expect: 'line', text: '마법진을 펼치면 가로로 그어 끊기!' },
  { move: null, expect: 'flick', text: '빈틈이에요! 위로 휙 튕겨 공격!' },
];

const INTRO = {
  grave_knight: ['1층 · 지하 묘지', '무덤을 지키는 기사. 칼을 들면 방패를 준비해요.'],
  hex_skeleton: ['1층 · 지하 묘지', '저주를 중얼거리는 해골. 주문을 끊어 버리세요.'],
  moss_witch: ['1층 · 지하 묘지', '이끼 낀 마녀가 마법탄을 쏘아 대요.'],
  crypt_spider: ['1층 보스', '묘지기 거미! 먹물로 주문서를 더럽혀요.'],
  frost_duelist: ['2층 · 금서고', '서리 검을 든 결투가. 속임수를 조심하세요.'],
  book_mimic: ['2층 · 금서고', '책인 척하던 괴물. 갑자기 덮쳐 와요.'],
  ink_sorcerer: ['2층 · 금서고', '먹물 술사. 연속 마법탄을 반사하세요.'],
  mirror_librarian: ['2층 보스', '거울 사서! 2단계에서 룬이 좌우로 뒤집혀요.'],
  storm_knight: ['3층 · 별의 탑', '폭풍을 두른 기사. 빠른 연속 공격!'],
  void_walker: ['3층 · 별의 탑', '공허를 걷는 자. 예고가 짧아요.'],
  seraph_lantern: ['3층 · 별의 탑', '빛을 내뿜는 등불 천사.'],
  star_eater: ['최종 보스', '별을 삼킨 자! 보이는 순서대로 룬을 그려 방패를 깨세요.'],
  training_golem: ['훈련장', '말 잘 듣는 훈련용 골렘. 쓰러뜨릴 걱정은 없어요.'],
};
export const foeExtras = Object.fromEntries(Object.entries(INTRO).map(([id, [title, intro]]) => [id, { title, intro }]));

const NAMES = { grave_knight: '묘지 기사', hex_skeleton: '저주 해골', moss_witch: '이끼 마녀', crypt_spider: '묘지기 거미', frost_duelist: '서리 결투가',
  book_mimic: '책 미믹', ink_sorcerer: '먹물 술사', mirror_librarian: '거울 사서', storm_knight: '폭풍 기사',
  void_walker: '공허 보행자', seraph_lantern: '세라프 등불', star_eater: '별을 삼킨 자', training_golem: '훈련용 골렘' };
export const FOE_NAMES = NAMES;

/** Minimal FoeDefs for every contract foe (stub engine reads name/hp/floor/boss). */
export function stubFoes(base) {
  const out = { ...base };
  for (const f of [1, 2, 3]) FOES[f].forEach((id, i) => {
    out[id] = { ...(out[id] || { id, name: NAMES[id], hp: 110 + f * 30 + (i === 3 ? 60 : 0), moves: [], pattern: {} }),
      floor: f, boss: i === 3, ...foeExtras[id] };
  });
  out.training_golem = { id: 'training_golem', name: NAMES.training_golem, floor: 1, boss: false, hp: 999, moves: [], pattern: {}, ...foeExtras.training_golem };
  return out;
}
