// 룬 캐스터 — shared Korean strings (design team). UI/engine/input import from here.
// Placeholders in {braces} are filled by the caller.

export const FIZZLE = {
  ambiguous: '모양이 애매해요',
  tooSmall: '룬이 너무 작아요',
  tooShort: '선이 너무 짧아요',
  tooSlow: '너무 천천히 그렸어요',
  unknown: '알 수 없는 룬이에요',
  notLearned: '아직 배우지 않은 룬이에요',
  noInk: '잉크가 부족해요',
  starInk: '별 룬은 잉크 80% 이상 필요해요',
  blocked: '먹물 안개 위에서는 그릴 수 없어요',
  noTarget: '노릴 적이 없어요',
  wrongOrder: '순서가 틀렸어요',
  generic: '불발',
};

export const BANNERS = {
  bossAppear: '보스 등장',
  bossName: '{name}',
  bossPhase: '{name}의 분노! ({n}단계)',
  roomClear: '방 클리어!',
  waveIncoming: '적이 몰려와요',
  floorMove: '{n}층으로 이동',
  floorClear: '{name} 정복!',
  restRoom: '휴식처',
  chest: '보물상자',
  learnShape: '새 룬을 배웠어요: {shape}',
  upgrade: '{spell} 강화 {lv}단계',
  subGained: '보조 속성: {element}',
  combo: '합체 주문! {name}',
  reaction: '{name}!',
  overheat: '과열!',
  radiance: '광휘 충전 완료',
  beatMax: '박자 최고조!',
  echoReady: '톡 쳐서 메아리',
  lowHp: '체력이 위험해요',
  victory: '승리!',
  death: '쓰러졌어요…',
  twist: {
    inkfog: '먹물 안개! 가려진 곳에서는 그릴 수 없어요',
    mirror: '거울 세계! 룬이 좌우로 뒤집혀요',
    sequence: '봉인의 순서! 보이는 순서대로 룬을 그리세요',
  },
  perfect: '완벽!',
  good: '좋아요',
  faint: '흐릿해요',
  dodge: '회피!',
};

export const TUTORIAL = {
  move: '왼쪽 화면을 누른 채 움직이면 이동해요.',
  draw: '오른쪽 화면에 룬을 그리면 주문이 나가요. 그리는 동안 시간이 느려져요(집중).',
  focus: '집중 게이지가 다 떨어지면 시간이 원래 속도로 흘러요. 짧고 빠르게 그리세요.',
  aim: '룬을 그린 자리가 곧 조준이에요. 적 가까이에 그리세요.',
  quality: '정확하게 그릴수록 강해요. 완벽 ×1.3, 좋음 ×1.0, 흐릿함 ×0.7.',
  size: '크게 그리면 잉크가 더 들지만 더 세고 넓어요.',
  ink: '잉크는 초당 14씩 차올라요. 잉크가 모자라면 불발돼요.',
  dodge: '왼쪽 화면을 두 번 톡톡 치면 구르기! 잠깐 무적이에요. (PC: 스페이스)',
  telegraph: '적이 번쩍이거나 바닥이 붉어지면 공격이 와요. 그때 구르세요.',
  rule: '속성마다 고유한 규칙이 있어요. 왼쪽 위 게이지를 확인하세요.',
  practice: '허수아비에게 연습해 보세요. 준비되면 시작을 누르세요.',
  shapes: {
    tri: '삼각형 △: 꼭짓점 세 개를 한 붓에 이어 닫아요. 적 근처에 그리면 그 적을 노려요.',
    line: '직선 —: 쭉 그어요. 그은 자리를 그대로 베요.',
    circle: '원 ○: 한 바퀴 둥글게. 나를 감싸면 보호막, 다른 곳이면 방벽이에요.',
    zig: 'TODO(input): 지그재그 Z 그리는 법',
    vee: 'TODO(input): V자 그리는 법',
    arrow: 'TODO(input): 화살표 ↑ 그리는 법',
    spiral: 'TODO(input): 나선 S/@ 그리는 법',
    star: 'TODO(input): 별 ☆ 그리는 법',
  },
};

export const RESULT = {
  title: { death: '모험 종료', victory: '탑 정복' },
  time: '플레이 시간',
  accuracy: '정확도',
  perfect: '완벽 룬',
  casts: '시전 횟수',
  fizzles: '불발',
  rooms: '클리어한 방',
  floor: '도달한 층',
  kills: '처치',
  damageTaken: '받은 피해',
  bestCombo: '최고 연계',
  newRecord: '신기록!',
  unlocked: '도감에 새로 등록됨',
  retry: '다시 도전',
  menu: '처음으로',
};

export const QUIZ_UI = {
  title: '나에게 맞는 마법은?',
  intro: '8가지 상황에서 마음이 가는 답을 골라 주세요. 당신에게 맞는 속성을 추천해 드려요.',
  progress: '{n} / {total}',
  resultHead: '당신의 마법은',
  runnerUp: '이것도 잘 맞아요',
  because: '이런 당신이라서',
  signature: '대표 주문',
  start: '이 속성으로 시작',
  browse: '다른 속성 둘러보기',
  retake: '다시 테스트',
  practice: '연습하기',
};

/** One flavour line per element (quiz result card, element select). */
export const FLAVOR = {
  fire: '멈추지 않는 불꽃. 몰아붙일수록 뜨거워지지만, 과열은 조심하세요.',
  ice: '차갑고 정확하게. 완벽한 한 획이 적을 얼려요.',
  water: '어디로든 흐르는 물. 적시고, 밀어내고, 치유해요.',
  wind: '가장 빠른 손. 짧고 가볍게, 쉬지 않고 몰아쳐요.',
  earth: '흔들리지 않는 대지. 벽을 세우고 기다렸다가 부숴요.',
  lightning: '박자를 타는 번개. 리듬에 맞출수록 멀리 튀어요.',
  light: '꺼지지 않는 빛. 맞지 않고 버틸수록 강해져요.',
  shadow: '대가를 치르는 그림자. 피를 잉크 삼아 더 크게 걸어요.',
  nature: '천천히 자라는 숲. 독과 덩굴이 시간을 편으로 만들어요.',
  arcane: '규칙을 비트는 비전. 한 번 더, 같은 자리에 메아리쳐요.',
};

/** Signature spells shown on the quiz result card (3 per element). */
export const SIGNATURE = {
  fire: ['fire.tri', 'fire.vee', 'fire.spiral'],
  ice: ['ice.tri', 'ice.vee', 'ice.circle'],
  water: ['water.line', 'water.spiral', 'water.zig'],
  wind: ['wind.tri', 'wind.line', 'wind.spiral'],
  earth: ['earth.circle', 'earth.line', 'earth.star'],
  lightning: ['lightning.zig', 'lightning.arrow', 'lightning.tri'],
  light: ['light.circle', 'light.arrow', 'light.spiral'],
  shadow: ['shadow.tri', 'shadow.circle', 'shadow.zig'],
  nature: ['nature.vee', 'nature.spiral', 'nature.line'],
  arcane: ['arcane.circle', 'arcane.spiral', 'arcane.vee'],
};

export const STRINGS = { FIZZLE, BANNERS, TUTORIAL, RESULT, QUIZ_UI, FLAVOR, SIGNATURE };
