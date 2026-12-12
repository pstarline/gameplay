# 낚시 게임 플레이어 불만 리서치 → 「심해 낚시꾼」 설계 대응

작성일: 2026-12-12 · 작성: 사용자 리서치 담당 · 대상: 기획/엔진 담당

## 0. 요약

- 가장 많고 강한 불만은 **텐션 미니게임이 초반에 너무 어렵고, 지금 무슨 일이 일어나는지 읽을 수 없다**는 것이다.
  스타듀 밸리 제작자도 이를 인정했고, 미니게임을 아예 건너뛰는 모드가 대량으로 받아졌다.
- 다음은 **실패가 가혹함**(줄 끊김·도망으로 긴 싸움이 날아감), **희귀어 RNG**, **반복/그라인드**,
  **모바일 수익 구조(에너지·페이월)** 순이다. 마지막은 우리 게임(무료·광고/IAP 없음)에선 구조적으로 피할 수 있다.
- 반대로 **너무 단순해서 손맛이 없다**는 불만도 있다. 난이도를 낮추되 "밀고 당기기"는 지켜야 한다.
- 현재 프로토타입(`src/index.html`)은 이미 0.9초 예고(`tell`)와 진동, 앱 전환 시 자동 일시정지,
  실패 사유 문구를 갖고 있다. 이 문서의 제안은 그 위에 **수치·규칙을 확정**하는 것이다.

## 1. 방법과 한계

- 검색: 영문·한국어 웹 검색. 열 수 있는 원문(포럼, Steam 토론, 앱스토어 리뷰, 기사)을 직접 읽고 인용했다.
- 출처 표기 규칙
  - **[원문]** 플레이어가 직접 쓴 글(포럼/Steam/앱스토어 리뷰)을 직접 열어 확인.
  - **[기사]** 기자/리뷰어 글을 직접 열어 확인.
  - **[집계]** justuseapp·vaporlens 같은 리뷰 집계 사이트. 사용자 리뷰 발췌는 실제 문장이지만, 점수·비율은 사이트 자체 분석이라 신뢰도가 낮다.
  - **[검색요약]** 원문이 403/404 등으로 열리지 않아 검색 엔진 요약으로만 확인. 인용이 아니라 요약으로 취급할 것.
- 한계
  - 레딧 스레드는 직접 열지 못했다. 레딧 발언은 기사가 인용한 것만 썼다.
  - 한국어 커뮤니티(루리웹·디시·인벤)의 **낚시 게임 불만 글은 검색으로 거의 잡히지 않았다.** 확인된 한국어 원문은 3건, 기사 2건뿐이다.
    한국 앱스토어/플레이스토어 리뷰 원문은 확인하지 못했다.
  - Fishing Strike, Ace Fishing, Webfishing은 신뢰할 만한 플레이어 불만 원문을 찾지 못했다(아래에서 빈 칸으로 남김).
  - "UI 혼잡/텍스트 과다"는 근거가 약하다(테마 12).
  - "얼마나 널리 퍼졌나/심각한가"는 모두 **내 판단**이다. 표본 조사가 아니다.

## 2. 테마별 불만과 대응

### 테마 1. 텐션 미니게임이 초반에 너무 어렵다 (학습 곡선)

**플레이어 목소리**
- "the fishing minigame is just impossible… There is not enough control in mouseclicks to keep the bar where it needs to be." — Sam Alchemist, [원문: 스타듀 공식 포럼 "Fishing is impossible"](https://forums.stardewvalley.net/threads/fishing-is-impossible.2906/)
- "I haven't caught a single fish in about a hundred tries." — CaptMurphy, 같은 스레드
- "One problem is that it is extra hard in the beginning." / "Many people who play SDV are people that do not generally like games depending on fast coordination." — Quirinea, [원문: "Why do so many people hate fishing?"](https://forums.stardewvalley.net/threads/why-do-so-many-people-hate-fishing.55483/)
- 제작자 Eric Barone: "I think it starts out too hard", "you start out with this tiny little bar", "I should have started with the bar a little bit bigger." 또 미니게임을 건너뛰는 모드가 "almost 2.5 million downloads on Nexus Mods alone"이라고 언급. — [기사: VideoGamer](https://www.videogamer.com/news/stardew-valley-creator-admits-the-games-minigame-is-too-hard), 모드 페이지: [Nexus "Skip Fishing Minigame"](https://www.nexusmods.com/stardewvalley/mods/2697)
- 한국어: "낚시 ㅈ같다는 글을 자주 봐서 공략써봄", "나처럼 2시간씩 시간날리지마라" — [원문: 디시 몬스터헌터 갤러리 낚시 공략](https://gall.dcinside.com/m/capcommh/629593) (2025-03-02)

**범위/심각도(판단):** 매우 넓고 심각. 최다 빈도. 장르 대표작의 제작자가 직접 인정한 유일한 항목이다.
**해당 게임:** Stardew Valley, Monster Hunter Wilds, Cozy Grove.

**우리 게임 대응**
- 존별 초록 구간 폭을 고정한다. 존 1–2는 현재 프로토타입과 같은 **65%(15–80)**, 존 5는 55%, 존 10은 40%. 보스는 해당 존 값에서 −5%p.
- 첫 런의 첫 3마리는 **"연습 줄"**: 텐션 100에 닿아도 끊기지 않고 95에서 멈추며, 진동과 "너무 세요! 손을 떼세요" 문구만 띄운다.
- 끊김 판정에 유예를 둔다. 텐션 ≥100이 **존 1–3은 0.5초, 존 4 이상은 0.25초 연속**이어야 끊긴다(지금은 즉시 끊김).
- 존 1의 물고기는 돌진 확률 ≤25%(정어리 수준)로 제한한다.

### 테마 2. 텐션/상태를 읽을 수 없다 (피드백 부족)

**플레이어 목소리**
- "didn't even give us a UI to monitor tension or get any feedback at all." / "The controls tutorial appears to lie to you." — Fyonn, [원문: Steam MH Wilds "Fishing is so bad"](https://steamcommunity.com/app/2246340/discussions/0/596270305199033253)
- "there is literally no feedback to inform you of the tension level." — Chaos, 같은 스레드
- "it is either at the bottom or the top, no in between." — chensley, [원문: 스타듀 포럼 "FIX FISHING ITS TERRIBLE"](https://forums.stardewvalley.net/threads/fix-fishing-its-terrible.6850/page-2)
- 반례(좋은 사례): Sea of Thieves는 줄이 끊어지기 직전 낚싯대가 삐걱거리는 소리로 경고한다 — [검색요약: 공략 기사 요약, 원문 미확인](https://www.sportskeeda.com/mmo/how-fishing-sea-thieves)

**범위/심각도(판단):** 넓음·심각. 난이도 불만(테마 1)의 상당수는 실은 "왜 실패했는지 모르겠다"는 피드백 문제다.
**해당 게임:** Monster Hunter Wilds, Stardew Valley.

**우리 게임 대응**
- 텐션 바늘 외에 **세 가지 채널을 동시에** 쓴다: 색(초록/노랑/빨강), 소리(텐션 ≥85에서 줄 삐걱임, 높을수록 빨라짐), 진동(≥90에서 20ms 펄스를 0.25초마다).
- 느슨함 타이머(현재 2.5초)를 **바늘 왼쪽의 원형 게이지**로 보이게 한다. 0.8초부터 채워지기 시작.
- 실패 화면 첫 줄에 **원인과 수치**를 쓴다. 예: "줄이 끊어졌다 — 돌진 중에 0.6초 동안 감았어요". 지금의 일반 팁 대신 그 판의 실제 원인.
- 화면 문구는 상태마다 1개만(지금 구조 유지): "꼬리를 튼다!", "돌진 중!", "쉬는 중, 감을 기회".

### 테마 3. 터치 입력이 부정확하고, 손이 아프다

**플레이어 목소리**
- iPad에서는 "imprecise tapping"으로 낚시가 "notably less precise"하다 — Lew Zealand, [원문: 스타듀 포럼](https://forums.stardewvalley.net/threads/fishing-is-impossible.2906/)
- "mobile fishing is basically broken", "Farmer runs away some of the time instead of casting." — Tom(모바일), [원문: 스타듀 포럼](https://forums.stardewvalley.net/threads/fix-fishing-its-terrible.6850/page-2)
- 스타듀 모바일판 리뷰: "터치로 모든 것들을 해야 하는 조작법도 꽤 답답하다", "클릭해야 할 것들이 매우 작기 때문에" — [기사: 게임메카](https://www.gamemeca.com/view.php?gid=1502896)
- 버튼 연타·스틱 당기기가 "almost demand pain", 스타듀 낚시로 수 주간 반복성 긴장 손상을 겪었다 — [기사: AV Club, Holly Green](https://www.avclub.com/why-are-all-the-fishing-mini-games-trying-to-kill)

**범위/심각도(판단):** 중간 빈도·높은 심각도. 모바일 원터치 게임인 우리에게는 직결된다.
**해당 게임:** Stardew Valley(모바일), Red Dead Redemption 2.

**우리 게임 대응**
- 입력은 **누르기/떼기 두 가지뿐**. 연타를 요구하는 규칙을 만들지 않는다(초당 3회 이상 탭이 필요한 상황 금지).
- 감기 영역은 화면 전체(장비 슬롯·일시정지 버튼 제외). 장비 버튼은 최소 **56×56 CSS px**, 서로 8px 이상 간격.
- 장비 버튼을 누를 때 감기가 끊기지 않게 한다(멀티터치: 한 손가락은 감기 유지, 다른 터치로 장비).
- 한 판에 20초 이상 계속 누르고 있어야만 이기는 물고기를 만들지 않는다(쉼 단계가 최소 10초마다 1회).

### 테마 4. 실패가 너무 가혹하다 (줄 끊김·도망으로 다 날아감)

**플레이어 목소리**
- "almost guaranteed to snap your line every single time" (Angelthaman), "everytime I hook one it just snaps the rod" (K1ng_Caid3n) — [집계: justuseapp Fishing Master 리뷰 발췌](https://justuseapp.com/en/app/6471659176/fishing-master/reviews)
- "he immediately got away before I could even really attempt to reel him in." (Emilyb1222229), "the fishing poles take no time to break which is very sad considering how much they cost." (Kaididdlehopper) — [집계: justuseapp Creatures of the Deep](https://justuseapp.com/en/app/1556204048/creatures-of-the-deep/reviews)
- "Scaring fish by landing the bobber close to them is unfairly punishing", "The very thin ones are horrible, I spend 5 minutes on them each time" — [원문: Steam Cozy Grove "Fishing is always a frustrating experience"](https://steamcommunity.com/app/1458100/discussions/0/5624408883132712586/)
- Sea of Thieves: 작은 물고기도 2분 넘게 걸리고, 바위·부두 기둥에 부딪혀 줄이 끊긴다는 포럼 의견 — [검색요약: SoT 공식 포럼, 원문 403](https://seaofthieves.com/forum/post/1978504)

**범위/심각도(판단):** 넓음·높음. 특히 "긴 싸움 끝의 실패"가 분노를 만든다.
**해당 게임:** Fishing Master, Creatures of the Deep, Cozy Grove, Sea of Thieves.

**우리 게임 대응**
- **놓친 물고기도 남는 게 있다**: 처음 놓친 종은 도감에 "목격"(실루엣+서식 존+행동 힌트 1줄)으로 등록.
- **"거의 잡았다" 구제**: 남은 거리가 시작 거리의 20% 이하에서 실패하면, 그 물고기에 한해 1회 **즉시 재도전**(같은 물고기, 체력 −30%로 시작). 판마다 1번.
- 일반 물고기 한 판 목표 시간 **25–45초**, 보스 **60–90초**. 이보다 길어지면 수치 조정 대상.
- 장비는 내구도 없음. 쿨다운만.

### 테마 5. 보스·전설어 난이도 급상승

**플레이어 목소리**
- "Honestly, this is simply too hard..." / "it's the hardest fish in the game" — [원문: Steam Stardew "Legendary fish"](https://steamcommunity.com/app/413150/discussions/0/405694115207319008)
- "It doesn't matter how fast I click the mouse, it always escapes, it moves ridiculously fast!" / "The faster fish will punish you for simply trying to react." — [원문: GOG 포럼](https://www.gog.com/forum/stardew_valley/how_to_catch_the_rare_fishes_they_move_too_fast_im_using_the_best_rod)
- "I caught 4 different bosses that the game didn't give me because it crashed every time I caught a boss." — jamuu, [원문: Fishing Clash 앱스토어 리뷰](https://apps.apple.com/us/app/fishing-clash/id1151811380?see-all=reviews)

**범위/심각도(판단):** 중간 빈도·높음. "반응으로는 못 이긴다"는 느낌이 핵심. 로그라이트인 우리는 보스 실패=런 종료가 겹쳐 더 아프다.
**해당 게임:** Stardew Valley, Fishing Clash.

**우리 게임 대응**
- 보스는 **새 규칙을 1개만** 추가한다(예: 청새치 = 돌진 2연속). 나머지 수치는 그 존 일반 물고기의 최대치 ×1.2 이내.
- 보스 돌진 예고는 일반보다 **길게(1.0초)**. 2연속 돌진 사이에도 0.6초 예고를 다시 띄운다.
- 보스 전 화면에 행동 패턴 1줄 예고("청새치는 두 번 연달아 돌진한다").
- 보스에 지면 **런 종료 대신 1회 재도전**(그 런의 장비 유지). 두 번째 실패에 런 종료.
- 보스 포획은 결과창 표시 **전에** 도감/저장에 먼저 기록한다(크래시로 잃지 않게).

### 테마 6. 희귀어가 순수 RNG에 묶여 있다

**플레이어 목소리**
- "that one was painful. 30+ usual ones until abberation showed up." (kpr), "especially painful because they're trawling only and thus pure RNG" (Sid Icarus) — [원문: Steam Dredge 변이종 토론](https://steamcommunity.com/app/1562430/discussions/0/6620895347251104196)
- 한국어: "유목메기가 안 낚여요", "이것을 낚아올릴 확률이 높은 편은 아닙니다", "따로 방법이 없어서 물 떠놓고 빌어야 합니다." — [원문: 인벤 FF14 황금 터주왕 공략](https://www.inven.co.kr/board/ff14/4467/13958) (2026-08-21)
- 희귀/몬스터 물고기를 부르는 먹이에 대해 "Which rarely if ever work." — Cotner, [집계: justuseapp Creatures of the Deep](https://justuseapp.com/en/app/1556204048/creatures-of-the-deep/reviews)
- FFXV: 물고기가 미끼 하나에만 반응하고 그것도 몇 번 시도해야 한다는 의견 — [검색요약: Steam FFXV 토론](https://steamcommunity.com/app/637650/discussions/0/2650805212058488586)

**범위/심각도(판단):** 중간 빈도·중간. 도감 완성을 노리는 층에 집중.
**해당 게임:** Dredge, Final Fantasy XIV, Final Fantasy XV, Creatures of the Deep, Animal Crossing(실러캔스는 비 오는 날만 — [Nookipedia](https://www.nookipedia.com/wiki/Coelacanth)).

**우리 게임 대응**
- **천장(pity)**: 한 존에서 희귀어 없이 6번 던지면 7번째는 그 존의 미포획 희귀어 확정. 카운터는 런이 끝나도 유지.
- 희귀어 출현 조건은 **게임 안 조건만**(존, 장착 장비, 런 내 진행). 현실 시간·날씨 조건 금지.
- 처음 목격하면 도감에 출현 조건을 공개한다.

### 테마 7. 반복·단조로움·시간 낭비

**플레이어 목소리**
- "getting a little tired of fishing systems that are just trying to keep a bobber inside of a bar" — Fruity Snacks, [기사: Kotaku](https://kotaku.com/stardew-valley-destiny-2-fishing-minigames-2000723185)
- "It's a boring waste of time…", "catching things I don't even want", "the pool of fishing minigames itself has stagnated" — [기사: PC Gamer, Lauren Morton](https://pcgamer.com/games/life-sim/fishing-minigames-are-the-worst-and-im-not-afraid-to-say-it)
- Dredge: "the gameplay can become repetitive when you need to grind for cash or certain items" — [기사: Push Square](https://pushsquare.com/reviews/ps5/dredge). 낚시가 10분째나 10시간째나 같다는 평 — [검색요약: NME, 원문 403](https://www.nme.com/reviews/dredge-review-3418763)
- "Progression in this game is like watching grass grow." — [집계: justuseapp Creatures of the Deep](https://justuseapp.com/en/app/1556204048/creatures-of-the-deep/reviews); "it gets kinda boring after a while" — [집계: Let's Fish](https://justuseapp.com/en/app/768152194/let-s-fish-sport-fishing-games/reviews)
- Webfishing: 시간이 지나면 반복적이라는 요약 — [집계: vaporlens](https://vaporlens.app/app/3146520/webfishing)

**범위/심각도(판단):** 넓음·중간. 당장 이탈보다는 "몇 시간 뒤 접는" 원인.
**해당 게임:** Dredge, Stardew Valley, Creatures of the Deep, Let's Fish, Webfishing, Cast n Chill(콘텐츠가 얇다는 리뷰 요약 — [검색요약: OpenCritic 목록](https://opencritic.com/game/18729/cast-n-chill/reviews)).

**우리 게임 대응**
- **존마다 새 행동 1개**: 존 1 기본 돌진, 2 지그재그(바늘이 좌우로 흔들림), 3 잠수(거리 급증, 텐션 낮음 → 감아야 함), 4 가짜 휴식(쉬다가 0.4초 예고 후 돌진), 5 이후 조합. 같은 존 안 10종은 수치+행동 1개 조합으로 차이를 둔다.
- **빠른 포획**: 같은 종을 3번 잡으면 그 종은 시작 거리 −50%. 스킵 모드 수요(테마 1)에 대한 우리식 답.
- 잡은 물고기는 **항상 쓸모가 있다**(버프/장비). 잡동사니·쓰레기 결과 없음.
- 한 런 목표 길이 **8–12분**(존 1개 ≈ 1분 내외).

### 테마 8. 에너지·페이월·P2W (우리에겐 "하지 말 것" 목록)

**플레이어 목소리**
- "it can cost up to 100 energy to catch one fish at times", "it takes 3 minutes to naturally generate 1 energy" (Justink92), "Want to play more? Spend money." (MegaStuffedOreo) — [집계: justuseapp Fishing Master](https://justuseapp.com/en/app/6471659176/fishing-master/reviews)
- "What I can't respect is the insane amount they charge for the ability to compete in any weekly challenge." (Jay Bash 22), "The game will continue to match you up with players that have god rods" (LordCrazyes) — [원문: Fishing Clash 앱스토어](https://apps.apple.com/us/app/fishing-clash/id1151811380?see-all=reviews)
- "the pay to win is just ridiculous" — Mcrory, [집계: Let's Fish](https://justuseapp.com/en/app/768152194/let-s-fish-sport-fishing-games/reviews)
- "extremely extremely hard to play without either spending TONS of money or absolutely grinding the game." — thepikefisherman, [원문: Fishing Planet 앱스토어](https://apps.apple.com/us/app/id1542220472?see-all=reviews)

**범위/심각도(판단):** 모바일 F2P 낚시 게임에서 가장 넓은 불만. 우리는 IAP가 없어 원인 자체는 없지만,
"기다리게 하기", "장비 격차로 실력이 무의미해지기"는 무료 게임에서도 설계로 생길 수 있다.
**해당 게임:** Fishing Master, Fishing Clash, Let's Fish, Fishing Planet, Creatures of the Deep.

**우리 게임 대응**
- 에너지/스태미나/던지기 비용 **없음**. 대기 타이머 없음.
- 장비가 실력을 대체하지 않게: 어떤 장비 조합도 **끊김을 6초 넘게 막지 못한다**(부풀기 6초가 상한).
- 일일 보상·로그인 보상·FOMO 이벤트 없음(개인 취미 게임 원칙).

### 테마 9. 중단하면 진행이 사라진다

**플레이어 목소리**
- "At any point in gameplay that I have to leave the app, even for just a second" … "the game resets and renters the app, losing any fish that may have been on the line" — JoshyA229, [원문: Fishing Planet 앱스토어](https://apps.apple.com/us/app/id1542220472?see-all=reviews)
- "when you re-enter the app your back where you were only you have lost the fish." — MetalFire, 같은 페이지
- Fishing Clash: 보스를 잡을 때마다 크래시로 보스를 받지 못했다는 리뷰(테마 5 인용)

**범위/심각도(판단):** 빈도는 중간, 모바일에서는 심각. 웹 게임은 탭 전환·화면 꺼짐·새로고침이 잦다.
**해당 게임:** Fishing Planet(모바일), Fishing Clash.

**우리 게임 대응**
- 현재 `visibilitychange` 자동 일시정지는 유지. **`pagehide`/`blur`에도** 일시정지.
- 복귀 시 바로 재개하지 않고 **3초 카운트다운**, 그동안 텐션·거리 고정.
- 매 포획 후, 장비 장착 후, 일시정지 시 런 상태를 `localStorage`에 저장. 새로고침하면 "이어하기" 버튼으로 마지막 포획 직후부터 재개(싸움 도중 상태는 저장하지 않아도 됨).

### 테마 10. 반대 방향의 불만: 너무 단순해서 손맛이 없다

**플레이어 목소리**
- "낚시 게임의 재미요소라고 하면 무엇보다도 손맛일 것이다." … "물고기를 낚는 과정을 너무 단순해 잡는 과정에 있어 긴장감을 느끼기 힘들었다." — [기사: 게임메카, 와일드캐치 지스타 2012 체험기](https://www.gamemeca.com/view.php?gid=214807)
- "Gameplay is just a matter of keeping the tension bar from hitting either extreme" — Nota Fan46477, [집계: Let's Fish](https://justuseapp.com/en/app/768152194/let-s-fish-sport-fishing-games/reviews)
- Dredge의 낚시를 "no more than a simple minigame"이라 평함 — [기사: Push Square](https://pushsquare.com/reviews/ps5/dredge)

**범위/심각도(판단):** 중간. 쉽게 만들수록 커지는 위험. 테마 1과 균형을 맞춰야 한다.
**해당 게임:** Com2uS 와일드캐치(Ace Fishing 계열), Let's Fish, Dredge.

**우리 게임 대응**
- 쉬움은 **입력 허용폭**(구간 폭·유예 시간)으로만 조절하고, **밀고 당기기 구조**(쉼=감기, 돌진=풀기)는 모든 존에서 유지.
- 포획 직전 2m에서 줄 진동·물보라·카메라 흔들림을 키워 "끌어올리는 순간"을 연출한다.

### 테마 11. 도감·수집이 의미가 없다 (근거 약함)

**플레이어 목소리**
- 긍정 사례: "The museum makes my compulsive collecting feel like I'm helping create something bigger than myself." — [기사: Kotaku, ACNH 박물관](https://kotaku.com/i-love-animal-crossing-new-horizons-museum-1842798339)
- "Especially when I catch a rare fish, it feels extra rewarding." — mare, [원문: 스타듀 포럼](https://forums.stardewvalley.net/threads/why-do-so-many-people-hate-fishing.55483/)
- Cast n Chill: 기록장(logbook)을 다 채우면 할 게 적다는 리뷰 요약 — [검색요약: OpenCritic 목록](https://opencritic.com/game/18729/cast-n-chill/reviews)

**범위/심각도(판단):** 낮음~중간. 직접 불만은 적게 확인됐다. 대신 "도감이 잘 되면 강한 동기"라는 근거가 있다.

**우리 게임 대응**
- 도감 항목마다 **잡은 날짜, 최대 크기, 몇 번째 시도에 잡았나, 한 줄 설명(유머 허용)**.
- **존별 마일스톤**: 존의 10종 중 5종 → 그 존 시작 시 장비 쿨다운 −10%, 10종 → 그 존 보스 예고 +0.2초. 작고 영구적인 보상.
- 도감에서 미포획 칸은 실루엣과 존 이름을 보여 줘 "다음 목표"가 보이게 한다.

### 테마 12. UI 혼잡·텍스트 과다 (근거 부족)

- 직접적인 플레이어 불만은 찾지 못했다. 관련 근거는 Dredge의 격자 메뉴가 번거롭다는 리뷰([기사: Push Square](https://pushsquare.com/reviews/ps5/dredge))와
  스타듀 모바일의 작은 터치 대상([게임메카](https://www.gamemeca.com/view.php?gid=1502896)) 정도.
- 대응(예방 차원): 싸움 중 화면 텍스트는 **상태 문구 1개 + 거리 숫자 1개**까지. 튜토리얼은 시작 화면 4줄(현재) 대신
  첫 판에서 상황이 생길 때 1줄씩 띄운다(돌진 첫 등장 시 "손을 떼세요!").

### 참고: 확인하지 못한 게임
- Fishing Strike, Ace Fishing(Wild Catch 이후 작품), Webfishing(집계 요약만), Zelda 시리즈:
  검색으로 플레이어 불만 원문을 확보하지 못했다. 근거 없는 내용은 쓰지 않았다.

## 3. 다음 12시간에 만들 변경 Top 8 (우선순위 순)

각 항목의 수용 기준은 테스터가 휴대폰(세로) 또는 데스크톱 모바일 에뮬레이션에서 확인할 수 있게 썼다.

### 1. 초반 관대한 텐션 규칙 (테마 1, 10)
- 존별 초록 구간: 존 1–2 = 15–80, 존 5 = 20–75, 존 10 = 30–70. 보스는 해당 존 값에서 위아래 2.5%p 축소.
- 끊김 유예: 텐션 ≥100 연속 0.5초(존 1–3) / 0.25초(존 4+).
- 첫 런 첫 3마리 연습 줄(95에서 멈춤, 끊김 없음).
- **수용 기준**
  - [ ] 존 1에서 게이지의 초록 구간이 15–80%로 그려진다.
  - [ ] 존 1에서 돌진 중 계속 누르고 있어도 텐션이 100에 닿은 뒤 0.5초 안에 손을 떼면 줄이 끊기지 않는다.
  - [ ] `localStorage`를 지우고 시작하면 첫 3마리는 아무리 눌러도 끊기지 않고, 4번째부터 끊긴다.
  - [ ] 처음 해 보는 사람 3명 중 2명 이상이 첫 5번 던지기 안에 첫 물고기를 잡는다.

### 2. 돌진 예고와 리듬 보장 (테마 1, 2, 5)
- 예고: 존 1–3 0.9초(현재 값 유지), 존 4–7 0.75초, 존 8–10 0.6초, 보스 1.0초. 예고 시 "꼬리를 튼다!" + 60ms 진동 + 게이지 테두리 깜빡임.
- 존 1–3에서는 **돌진 뒤 반드시 쉼(rest) 1.2초 이상**. 연속 돌진은 보스만, 최대 2연속, 사이마다 0.6초 재예고.
- **수용 기준**
  - [ ] 모든 돌진 직전에 예고 문구와 진동이 나온다(예고 없는 돌진 0회, 20번 싸움 관찰).
  - [ ] 존 1–3에서 돌진 → 돌진이 쉼 없이 이어지는 경우가 없다(디버그 로그의 상태 순서로 확인).
  - [ ] 보스에서 3연속 돌진이 나오지 않는다.

### 3. 읽을 수 있는 실패 (테마 2)
- 텐션 ≥85 삐걱 소리, ≥90 진동 펄스, 느슨함 원형 게이지.
- 실패 화면 첫 줄에 **실제 원인 + 수치** (끊김: 돌진 중 감은 시간 / 느슨함: 느슨했던 시간 / 도주: 남은 거리).
- **수용 기준**
  - [ ] 텐션이 85를 넘으면 소리가, 90을 넘으면 진동이 시작되고, 내려가면 멈춘다.
  - [ ] 느슨한 상태 0.8초부터 원형 게이지가 차고, 2.5초에 가득 차며 실패한다.
  - [ ] 세 가지 실패 유형마다 서로 다른 원인 문구가 나오고, 문구 안에 그 판의 숫자(초 또는 m)가 들어 있다.

### 4. 놓쳐도 남는 것 (테마 4, 11)
- 처음 놓친 종은 도감에 "목격"(실루엣·존·힌트 1줄).
- 남은 거리 ≤20%에서 실패하면 1회 즉시 재도전(체력 −30%로 시작), 판당 1번.
- **수용 기준**
  - [ ] 새 종을 놓치면 도감에 실루엣과 힌트가 생기고, 잡으면 정식 항목으로 바뀐다.
  - [ ] 거리 20% 이하에서 실패하면 "한 번 더!" 버튼이 나오고, 누르면 같은 물고기와 체력 70%로 시작한다.
  - [ ] 같은 물고기에서 두 번째 실패에는 그 버튼이 나오지 않는다.

### 5. 끊기지 않는 세션 (테마 9)
- `visibilitychange`·`pagehide`·`blur` 모두 일시정지. 복귀 시 3초 카운트다운.
- 포획·장착·일시정지 때 런 저장, 새로고침 시 "이어하기".
- **수용 기준**
  - [ ] 싸움 중 다른 앱/탭으로 갔다가 30초 뒤 돌아오면 일시정지 화면이고, 물고기가 여전히 걸려 있으며 거리·텐션이 그대로다.
  - [ ] "계속하기"를 누르면 3, 2, 1 표시 후 재개되고, 카운트다운 중 텐션이 변하지 않는다.
  - [ ] 두 번째 물고기를 잡은 뒤 새로고침하면 "이어하기"로 세 번째 물고기부터 같은 장비로 시작한다.

### 6. 보스 공정성 (테마 5)
- 보스는 새 규칙 1개, 보스 전 패턴 예고 1줄, 1회 재도전(장비 유지), 포획 즉시 저장.
- **수용 기준**
  - [ ] 보스 싸움 시작 전에 패턴 설명 1줄이 표시된다.
  - [ ] 보스에게 처음 지면 런이 끝나지 않고 "재도전" 버튼이 나오며, 장착 장비가 그대로다. 두 번째 패배에 런이 끝난다.
  - [ ] 보스를 잡는 순간(결과창 전) 도감이 저장된다: 결과창에서 바로 새로고침해도 도감에 보스가 있다.

### 7. 희귀어 천장과 도감 보상 (테마 6, 11)
- 존별 희귀어 천장 7번째 던지기, 카운터 영구 저장. 출현 조건은 게임 내 조건만.
- 존별 마일스톤 5종(쿨다운 −10%), 10종(보스 예고 +0.2초). 도감 항목에 날짜·최대 크기·시도 횟수.
- **수용 기준**
  - [ ] 한 존에서 희귀어 없이 6번 던지면 7번째에 반드시 미포획 희귀어가 나온다(디버그 카운터 표시로 확인).
  - [ ] 새로고침해도 천장 카운터가 유지된다.
  - [ ] 존의 5종을 모으면 그 존에서 장비 쿨다운 표시가 10% 짧아진다.
  - [ ] 도감 항목에 날짜, 최대 크기, 시도 횟수가 보인다.

### 8. 반복 줄이기: 존별 새 행동 + 빠른 포획 (테마 7)
- 존 1–4에 행동 4종(기본 돌진, 지그재그, 잠수, 가짜 휴식) 구현. 같은 종 3회 포획 후 시작 거리 −50%.
- 일반 물고기 한 판 25–45초 목표.
- **수용 기준**
  - [ ] 존 1–4의 첫 물고기가 각각 다른 행동을 보인다(지그재그는 바늘 흔들림, 잠수는 거리 급증, 가짜 휴식은 쉼 중 0.4초 예고 후 돌진).
  - [ ] 같은 종을 3번 잡은 뒤 4번째에는 시작 거리가 절반으로 표시된다.
  - [ ] 존 1–3 일반 물고기를 테스터가 평균 45초 이내에 잡는다(10판 측정).

### 범위 밖(이번 12시간에 하지 않음)
- 접근성 옵션 메뉴("편한 손맛": 구간 +10%p, 예고 +0.3초), 존 5–10 행동 조합, 포획 직전 연출 강화.
  Top 8 이후 첫 번째 후보.

## 4. 반드시 지켜야 할 것 3가지

1. **손맛: 밀고 당기기의 긴장** — 낚시 게임의 핵심 재미를 손맛이라 부른다([게임메카](https://www.gamemeca.com/view.php?gid=214807)).
   스타듀 낚시를 좋아하는 쪽은 "a feeling for the give and take, the franticness"를 꼽는다([Kotaku](https://kotaku.com/stardew-valley-destiny-2-fishing-minigames-2000723185)).
   → 난이도는 허용폭으로만 낮추고, 쉼=감기/돌진=풀기 구조와 끊김 위험 자체는 없애지 않는다. "자동 낚시"는 넣지 않는다(빠른 포획은 거리만 줄인다).
2. **희귀어와 수집의 보상감** — "when I catch a rare fish, it feels extra rewarding"([스타듀 포럼](https://forums.stardewvalley.net/threads/why-do-so-many-people-hate-fishing.55483/)),
   박물관이 수집을 "something bigger than myself"로 만든다([Kotaku](https://kotaku.com/i-love-animal-crossing-new-horizons-museum-1842798339)).
   → 천장은 "언젠가 반드시"를 보장할 뿐 희귀어를 흔하게 만들지 않는다. 포획 순간과 도감 등록에 연출을 아끼지 않는다.
3. **가볍고 편안한 분위기와 유머** — 동물의 숲 낚시의 매력으로 매 포획 때의 말장난을 꼽는 의견("A really underlooked part of what makes a fishing minigame great is comedy" — [Kotaku](https://kotaku.com/stardew-valley-destiny-2-fishing-minigames-2000723185)),
   Ridiculous Fishing의 조작이 반응이 빠르고 자연스럽다는 평([검색요약: Engadget 리뷰](https://www.engadget.com/2013/03/14/ridiculous-fishing-review/)),
   Dredge의 불안한 분위기가 핵심 루프를 끌고 간다는 평([Push Square](https://pushsquare.com/reviews/ps5/dredge)).
   → 심해의 분위기와 물고기 한 줄 설명의 유머를 유지하고, 짧은 판(25–45초)·짧은 런(8–12분)으로 한 손 출퇴근 플레이에 맞춘다.

## 5. 출처 목록

- 스타듀 포럼 "Fishing is impossible": https://forums.stardewvalley.net/threads/fishing-is-impossible.2906/
- 스타듀 포럼 "FIX FISHING ITS TERRIBLE" 2쪽: https://forums.stardewvalley.net/threads/fix-fishing-its-terrible.6850/page-2
- 스타듀 포럼 "Why do so many people hate fishing?": https://forums.stardewvalley.net/threads/why-do-so-many-people-hate-fishing.55483/
- VideoGamer, Barone 인터뷰 보도: https://www.videogamer.com/news/stardew-valley-creator-admits-the-games-minigame-is-too-hard
- Nexus Mods "Skip Fishing Minigame": https://www.nexusmods.com/stardewvalley/mods/2697
- Steam Stardew "Legendary fish": https://steamcommunity.com/app/413150/discussions/0/405694115207319008
- GOG 포럼 Stardew 빠른 물고기: https://www.gog.com/forum/stardew_valley/how_to_catch_the_rare_fishes_they_move_too_fast_im_using_the_best_rod
- Steam MH Wilds "Fishing is so bad": https://steamcommunity.com/app/2246340/discussions/0/596270305199033253
- 디시 몬스터헌터 갤러리 낚시 공략: https://gall.dcinside.com/m/capcommh/629593
- Steam Cozy Grove "Fishing is always a frustrating experience": https://steamcommunity.com/app/1458100/discussions/0/5624408883132712586/
- AV Club "Why Are All the Fishing Mini-Games Trying to Kill Me?": https://www.avclub.com/why-are-all-the-fishing-mini-games-trying-to-kill
- PC Gamer "Fishing minigames are the worst": https://pcgamer.com/games/life-sim/fishing-minigames-are-the-worst-and-im-not-afraid-to-say-it
- Kotaku 낚시 미니게임 기사: https://kotaku.com/stardew-valley-destiny-2-fishing-minigames-2000723185
- Kotaku ACNH 박물관: https://kotaku.com/i-love-animal-crossing-new-horizons-museum-1842798339
- 게임메카 와일드캐치 체험기(2012): https://www.gamemeca.com/view.php?gid=214807
- 게임메카 스타듀 밸리 모바일 리뷰: https://www.gamemeca.com/view.php?gid=1502896
- 인벤 FF14 황금 터주왕 공략: https://www.inven.co.kr/board/ff14/4467/13958
- Fishing Clash 앱스토어 리뷰: https://apps.apple.com/us/app/fishing-clash/id1151811380?see-all=reviews
- Fishing Planet 앱스토어 리뷰: https://apps.apple.com/us/app/id1542220472?see-all=reviews
- [집계] Fishing Master: https://justuseapp.com/en/app/6471659176/fishing-master/reviews
- [집계] Creatures of the Deep: https://justuseapp.com/en/app/1556204048/creatures-of-the-deep/reviews
- [집계] Let's Fish: https://justuseapp.com/en/app/768152194/let-s-fish-sport-fishing-games/reviews
- [집계] Webfishing (vaporlens): https://vaporlens.app/app/3146520/webfishing
- Steam Dredge 변이종 토론: https://steamcommunity.com/app/1562430/discussions/0/6620895347251104196
- Push Square Dredge 리뷰: https://pushsquare.com/reviews/ps5/dredge
- [검색요약] NME Dredge 리뷰: https://www.nme.com/reviews/dredge-review-3418763
- [검색요약] Steam FFXV 토론: https://steamcommunity.com/app/637650/discussions/0/2650805212058488586
- [검색요약] Sea of Thieves 포럼: https://seaofthieves.com/forum/post/1978504
- [검색요약] Sea of Thieves 낚시 공략(삐걱 소리 경고): https://www.sportskeeda.com/mmo/how-fishing-sea-thieves
- [검색요약] Cast n Chill 리뷰 목록: https://opencritic.com/game/18729/cast-n-chill/reviews
- [검색요약] Engadget Ridiculous Fishing 리뷰: https://www.engadget.com/2013/03/14/ridiculous-fishing-review/
- Nookipedia Coelacanth: https://www.nookipedia.com/wiki/Coelacanth
