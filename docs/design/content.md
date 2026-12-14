# 룬 캐스터 — Content guide (design team)

Data lives in `src/data/*`. This page explains intent: when each spell is the right call, how enemies
force those choices, and what the bosses, combos and reactions ask of the player. Numbers are in the data
files and in `docs/design/balance-notes.md`.

## 1. The situational spell grammar (shared by all elements)
| Situation | Right answer | Why |
|---|---|---|
| One tough target, safe distance | △ bolt / ↑ pierce | best single-target dmg per ink |
| Enemies lined up (charger lanes, corridor) | ↑ pierce / — slash | hits everything on the line |
| Pack closing in | — slash, Z chain, S field | multi-hit; slash also blocks the approach (earth walls, water/wind push) |
| Shots incoming | ○ ward (barrier/reflect) or dodge | ward costs ink, dodge costs the 1.2 s cooldown |
| Fast dashers/bats | Z chain (auto-targets), V trap on their path | bolts miss moving targets |
| Healer or summoner in the back | ↑ pierce through the front line, or △ with homing | kill priority |
| Elite with a long wind-up | V trap under it + reaction setup | traps hit during the telegraph |
| Ink full, room crowded | ☆ ultimate | spends all ink; ≥ 80 % needed |

## 2. Element kits — signature plays
- **불 (fire)**: chain bolts to stack heat (+3 %/heat). Burn refreshes, so keep hitting the same target.
  불씨 지뢰 32 dmg on a path, 불바다 for packs. Pause 2 s before 10 heat to avoid overheat.
- **얼음 (ice)**: perfect runes freeze for 1.2 s, so precision beats speed. 얼음 덫 freezes for 2 s; follow up with
  earth/fire sub for 분쇄/열충격. 빙벽 reflects 50 % of shots and is the answer to archers and turrets.
- **물 (water)**: every hit wets (next spell ×1.5), so alternate cheap and big spells. 해일 pushes packs
  36 px; 회복의 안개비 heals 3 %/s if you stand in it; 3 hits in a row refund 15 ink.
- **바람 (wind)**: short strokes cost 40 % less, so draw small and often. 바람 칼날 fires 2 blades; 돌풍 pushes 48 px.
  폭풍의 눈 pulls packs together for chain/fields. It struggles with tanky elites.
- **대지 (earth)**: every spell leaves rock walls, so build cover between you and shooters. 지진 stuns lines;
  돌벽 holds 28 dmg for 6 s; ☆ 거신 소환 drops a 150 HP golem.
- **번개 (lightning)**: cast on the 0.6 s beat for +1 chain/+10 % (×5). 연쇄 번개 jumps 4 (+beat). 레일건 28
  pierce. 피뢰침 places a turret. Wet targets take ×2 (감전).
- **빛 (light)**: five hitless casts charge radiance, and the next ward heals 20 % and cleanses. Blind (30–40 % miss)
  is everywhere. 레이저 crosses the screen, and 성역 shields, reflects and heals.
- **그림자 (shadow)**: when ink is short you pay HP, and kills heal 3 %. Lifesteal is on bolt/slash/pierce. 저주 전염
  spreads ×1.3 damage taken; 그림자 분신 leaves a decoy.
- **자연 (nature)**: every hit adds a poison stack. Traps and fields grow +50 % after 4 s, so place them early.
  식인꽃 summons a biting plant; 덩굴 채찍/가시덩굴 창 root.
- **비전 (arcane)**: tap within 3 s to echo the last rune for 2× ink, the best burst in the game. 시간 정지 결계
  stops enemies and shots for 1.5 s; 중력장 pulls 70 px/s; 차원 지뢰 34 dmg.

## 3. Enemy roster
Each enemy is weak (×1.5) to every element whose `strong` list contains its element and resists its own (×0.5).
Floor 1 telegraphs are ≥ 0.7 s; later floors ≥ 0.5 s.

| id | name | F | el | role | ai | hp | spd | cost | attacks (dmg/cd/telegraph) | weak to |
|---|---|---|---|---|---|---|---|---|---|---|
| slime | 이끼 슬라임 | 1 | 자연 | basic | chaser | 28 | 34 | 1 | melee 6/1.8/0.7 | 불 얼음 바람 |
| bat | 묘지 박쥐 | 1 | 그림자 | basic | dasher | 16 | 72 | 1 | charge 5/2.4/0.7 | 바람 빛 비전 |
| skel_archer | 해골 궁수 | 1 | 대지 | basic | shooter | 26 | 30 | 2 | shot 7/2.6/0.8 | 물 자연 비전 |
| wisp | 도깨비불 | 1 | 불 | basic | bomber | 20 | 46 | 2 | nova 14/99/0.9 | 물 대지 |
| shroom_shaman | 버섯 주술사 | 1 | 자연 | elite | summoner | 44 | 22 | 3 | spread 5/3.6/0.9, summon slime×1/7/1 | 불 얼음 바람 |
| bone_knight | 해골 기사 | 1 | 얼음 | elite | tank | 72 | 26 | 4 | slam 12/3/1 | 불 |
| ice_imp | 서리 임프 | 2 | 얼음 | basic | shooter | 34 | 52 | 2 | shot 6/2.2/0.6 | 불 |
| book_mimic | 책 미믹 | 2 | 비전 | basic | charger | 40 | 40 | 2 | charge 11/3/0.7 | 빛 그림자 |
| ink_blob | 잉크 덩어리 | 2 | 물 | basic | splitter | 42 | 32 | 2 | melee 7/1.8/0.6, summon ink_droplet×2/99/0.5 | 번개 자연 |
| frost_mage | 서리 마법사 | 2 | 얼음 | elite | sniper | 56 | 28 | 4 | beam 13/4.2/1.1 | 불 |
| candle_golem | 촛농 골렘 | 2 | 불 | elite | tank | 120 | 24 | 5 | slam 12/3.2/1, nova 6/6/0.9 | 물 대지 |
| paper_swarm | 종이 떼 | 2 | 바람 | basic | chaser | 30 | 80 | 1 | melee 3/1.1/0.5 | 얼음 번개 |
| star_eye | 별의 눈 | 3 | 비전 | basic | turret | 50 | 0 | 2 | spread 6/3/0.8 | 빛 그림자 |
| storm_knight | 폭풍 기사 | 3 | 번개 | elite | charger | 130 | 40 | 5 | charge 13/3.4/0.8, slam 10/3/0.8 | 대지 |
| void_walker | 공허 보행자 | 3 | 그림자 | basic | dasher | 52 | 50 | 2 | charge 9/2.8/0.6 | 바람 빛 비전 |
| crystal_sentinel | 수정 파수꾼 | 3 | 대지 | elite | tank | 150 | 20 | 5 | beam 12/4/1, nova 7/5/0.9 | 물 자연 비전 |
| comet_bomber | 혜성 폭격수 | 3 | 불 | basic | bomber | 46 | 34 | 3 | slam 12/3.4/1 | 물 대지 |
| seraph_lantern | 세라프 등불 | 3 | 빛 | basic | healer | 48 | 36 | 3 | shot 7/2.6/0.6 | 그림자 |
| spiderling | 새끼 거미 | 1 | 자연 | summon | chaser | 10 | 64 | 0 | melee 4/1.5/0.7 | 불 얼음 바람 |
| ink_droplet | 잉크 방울 | 2 | 물 | summon | chaser | 14 | 56 | 0 | melee 5/1.5/0.5 | 번개 자연 |
| star_shard | 별 조각 | 3 | 비전 | summon | bomber | 18 | 60 | 0 | nova 12/99/0.7 | 빛 그림자 |

Roster intent: every floor mixes a melee rusher, a ranged unit, a fast dasher, a bomber with a big
readable telegraph, and an elite (tank, summoner or sniper), so no single spell solves a room.
Healers (seraph lantern: heals 12 HP to allies within 80 px every 4 s, `HEALER`) and summoners create
kill-priority decisions.

## 4. Bosses
| Boss | HP | Phase 1 | Phase 2 | Phase 3 |
|---|---|---|---|---|
| 묘지기 거미 (floor 1, 자연) | 360 | spit + charge | ≤ 65 %: **ink fog** (1 patch 110×80, moves every 7 s), spread, 3 spiderlings | ≤ 30 %: 2 fog patches (every 5 s), slam, 4 spiderlings |
| 거울 사서 (floor 2, 비전) | 660 | 5-way spread + beam | ≤ 60 %: **mirror** (runes flipped on x), summons 2 book mimics | ≤ 25 %: mirror + nova ring, paper swarms |
| 별을 삼킨 자 (floor 3, 그림자) | 900 | 7-way spread + slam | ≤ 70 %: **sequence** of 3 shapes breaks the shield for 6 s; star shards | ≤ 35 %: sequence of 4, nova, beam, charge, more shards |

Twist params are documented at the top of `src/data/bosses.js`.

## 5. Combos (main → sub, within 1 s and 80 px)
| Pair | Name | Kind | Effect |
|---|---|---|---|
| 불 → 바람 | 화염 폭풍 | field | 불길이 바람을 타고 회오리쳐요. 4초간 반경 50px에 초당 12 피해와 화상. |
| 불 → 대지 | 운석 낙하 | bolt | 불타는 운석이 떨어져 반경 40px에 45 피해, 화상과 0.8초 기절. |
| 물 → 번개 | 뇌우 연쇄 | chain | 젖은 길을 따라 번개가 6번 튀어요. 16 피해와 감전. |
| 물 → 불 | 증기 폭발 | bolt | 뜨거운 증기가 터져 반경 40px에 28 피해와 눈부심. |
| 얼음 → 대지 | 빙하 붕괴 | slash | 빙하가 무너져 내려 선을 따라 26 피해와 1초 기절. |
| 얼음 → 물 | 빙하 해일 | slash | 얼음 해일이 덮쳐 18 피해, 50px 밀치고 1초 빙결. |
| 얼음 → 빛 | 다이아몬드 더스트 | bolt | 빛나는 얼음 결정 5개가 적을 쫓아가 각각 9 피해와 둔화. |
| 대지 → 불 | 용암 분출 | field | 땅이 갈라져 용암이 솟아요. 5초간 초당 12 피해와 화상. |
| 대지 → 자연 | 고목 요새 | ward | 고목이 요새처럼 둘러싸 피해를 50까지 막고 체력 8% 회복. 닿은 적은 가시 8 피해. |
| 대지 → 물 | 타르 늪 | field | 끈적한 타르 늪. 60% 둔화, 기름 범벅이 된 적은 불에 닿으면 폭발해요. |
| 대지 → 바람 | 모래 폭풍 | field | 모래 폭풍이 4초간 초당 8 피해, 적의 공격이 40% 빗나가요. |
| 바람 → 얼음 | 서리 폭풍 | field | 얼어붙은 바람이 휘몰아쳐 5초간 초당 7 피해, 60% 둔화. |
| 바람 → 번개 | 번개 회오리 | field | 번개를 머금은 회오리가 적을 끌어당기며 초당 12 피해. |
| 바람 → 자연 | 꽃가루 폭풍 | chain | 독 꽃가루가 바람을 타고 6번 퍼져요. 10 피해와 독. |
| 번개 → 물 | 폭풍우 | field | 먹구름이 비와 번개를 뿌려요. 5초간 초당 8 피해, 젖음과 감전. |
| 번개 → 빛 | 심판의 빛 | pierce | 번개와 빛이 하나 되어 일직선을 꿰뚫어요. 36 피해와 0.6초 기절. |
| 번개 → 대지 | 지전류 | slash | 땅을 타고 흐르는 전류. 선을 따라 24 피해와 0.8초 기절. |
| 빛 → 불 | 태양 광선 | pierce | 태양처럼 뜨거운 광선이 모든 적을 꿰뚫어 40 피해와 화상. |
| 빛 → 자연 | 생명의 빛 | ward | 생명의 빛이 감싸 피해를 30까지 막고 체력 20% 회복. |
| 빛 → 비전 | 프리즘 | chain | 프리즘이 빛을 5번 굴절시켜 매번 16 피해와 눈부심. |
| 그림자 → 비전 | 공허 균열 | field | 공허의 틈이 열려 적을 강하게 끌어당기며 초당 10 피해와 저주. |
| 그림자 → 불 | 지옥불 | field | 검은 불꽃이 4초간 초당 14 피해. 준 피해의 20%를 흡수해요. |
| 그림자 → 물 | 검은 조류 | slash | 검은 물결이 휩쓸어 22 피해, 40px 밀치고 저주. 15% 흡수. |
| 자연 → 물 | 생명의 비 | field | 6초간 생명의 비. 나는 초당 5% 회복, 적은 독에 젖어요. |
| 자연 → 그림자 | 저주받은 가시 | trap | 저주받은 가시밭. 3번까지 솟아 30 피해, 독과 저주. |
| 자연 → 대지 | 뿌리 감옥 | trap | 거대한 뿌리가 반경 40px의 적을 3초간 가둬요. 20 피해. |
| 비전 → 번개 | 마력 폭주 | chain | 폭주한 마력이 6번 튀며 18 피해. |
| 비전 → 얼음 | 시간 결빙 | ward | 시간째 얼려 결계 안의 적과 탄환을 3초간 멈추고, 적은 2초 빙결. |
| 비전 → 그림자 | 환영 메아리 | bolt | 그림자 환영 3개가 적을 쫓아가 각각 14 피해와 저주. |

## 6. Reactions (status on target × incoming element)
17 reactions in `src/data/reactions.js`. Core ones: 젖음+번개 감전 (×2, 1 s stun, 8 AoE), 기름+불 폭발
(×1.5, 30 AoE), 빙결+대지 분쇄 (×2.5), 화상+바람 화염 확산 (spreads burn), 독+불 독기 폭발 (16 AoE),
젖음+얼음 즉시 빙결 (1.5 s), 저주+빛 정화 폭발 (×1.8, 20 AoE), 둔화+번개 초전도 (×1.6, stun),
속박+불 덩굴 화염 (burn 4/s), 젖음+대지 진흙 (root + 60 % slow). Every reaction's status is applied by at
least one spell, rule or combo (validated). Oil comes only from the 대지→물 타르 늪 combo.
