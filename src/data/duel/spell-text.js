// 룬 캐스터 v2 — spell names and element status text (DUEL team). v1 names reused where the role fits.

export const NAMES = {
  fire: { tri: '화염구', circle: '화염 장막', vee: '불꽃 거울', line: '불길 가르기', arrow: '화염창', zig: '연쇄 폭발', spiral: '불씨 낙인', star: '태양 낙하' },
  ice: { tri: '얼음 가시', circle: '빙벽', vee: '서리 거울', line: '서리 끊기', arrow: '고드름 창', zig: '빙결 연타', spiral: '동상 저주', star: '절대영도' },
  water: { tri: '물방울 탄', circle: '물의 막', vee: '물거울', line: '해일 베기', arrow: '수압 광선', zig: '튀는 물줄기', spiral: '눅눅한 저주', star: '대홍수' },
  wind: { tri: '바람 칼날', circle: '회오리 방벽', vee: '되받는 바람', line: '돌풍 베기', arrow: '진공 화살', zig: '칼바람 난무', spiral: '숨막힘 저주', star: '대폭풍' },
  earth: { tri: '바위 투척', circle: '돌벽', vee: '반석 튕기기', line: '지진 끊기', arrow: '지맥 관통', zig: '연쇄 낙석', spiral: '가라앉는 늪', star: '거신의 주먹' },
  lightning: { tri: '벼락', circle: '전기 결계', vee: '피뢰 거울', line: '전류 채찍', arrow: '레일건', zig: '연쇄 번개', spiral: '뇌운', star: '천둥 심판' },
  light: { tri: '빛의 창', circle: '성역', vee: '굴절 거울', line: '섬광 베기', arrow: '레이저', zig: '빛살 난무', spiral: '눈부신 낙인', star: '새벽' },
  shadow: { tri: '그림자 송곳', circle: '그림자 장막', vee: '어둠 거울', line: '어둠 낫', arrow: '공허 화살', zig: '그림자 난도질', spiral: '어둠 안개', star: '일식' },
  nature: { tri: '가시 씨앗', circle: '나무 방패', vee: '꽃잎 거울', line: '덩굴 채찍', arrow: '가시덩굴 창', zig: '포자 난사', spiral: '독 늪', star: '세계수' },
  arcane: { tri: '마력탄', circle: '시간 정지 결계', vee: '차원 거울', line: '공간 베기', arrow: '마력포', zig: '메아리 탄', spiral: '중력장', star: '시간 역행' },
};

/** When the status lands, by role: ward → on parry, reflect → on the returned missile, else on hit. */
const when = (role) => (role === 'ward' ? '패링하면 ' : role === 'reflect' ? '되돌린 탄에 맞은 적은 ' : '맞은 적은 ');
const pct = (v) => Math.round(v * 100);

/** Korean text per status id: (status, role) → sentence. */
export const STATUS_TEXT = {
  burn: (s, r) => `${when(r)}${s.dur}초간 초당 ${s.power} 화상.`,
  chill: (s, r) => `${when(r)}${s.dur}초간 ${pct(s.power)}% 느려져 예고가 길어져요.`,
  freeze: (s, r) => `${when(r)}${s.dur}초간 얼어붙어요.`,
  wet: (s, r) => `${when(r)}${s.dur}초간 젖어 다음 피해를 ${s.power}배로 받아요.`,
  stun: (s, r) => `${when(r)}바람에 밀려 ${s.dur}초 멈칫해요.`,
  root: (s, r) => `${when(r)}${s.dur}초간 뿌리에 묶여 ${pct(s.power)}% 느려져요.`,
  shock: (s, r) => `${when(r)}${s.dur}초간 감전돼 다음 피해에 ${pct(s.power)}% 연쇄 번개가 더해져요.`,
  blind: (s, r) => `${when(r)}${s.dur}초간 눈이 부셔 공격이 ${pct(s.power)}% 확률로 빗나가요.`,
  weak: (s, r) => `${when(r)}${s.dur}초간 공격이 ${pct(s.power)}% 약해져요.`,
  poison: (s, r) => `${when(r)}독이 1중첩 쌓여요(중첩당 초당 ${s.power}, ${s.dur}초).`,
  curse: (s, r) => `${when(r)}${s.dur}초간 마력이 남아 초당 ${s.power} 피해.`,
  vulnerable: (s, r) => `${when(r)}${s.dur}초간 받는 피해가 늘어나요.`,
};
