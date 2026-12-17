# 룬 캐스터 v2 — Content guide (DUEL team)

Data lives in `src/data/duel/*` (v2) and is exported as `DATA.elements / spells / foes / rewards / quiz / strings`
from `src/data/index.js`. The v1 top-down files (`src/data/*.js`) are still exported under the old keys until the UI
and `src/js/core` stop using them. Numbers live in the data and in `balance-notes.md`.

## 1. Read, then answer — the rune grammar
| Foe does | Tell (art + intent icon on floor 1) | Right rune | Payoff | Wrong / missing answer |
|---|---|---|---|---|
| strike / heavy | raised weapon, red | ○ 방패 | released ≤ 0.25 s before impact = **패리**: no damage, 1.2 s stagger, counter hit | ward up but late in the window: 75% cut; expired: full hit |
| missile / volley | glowing hands, blue; then missiles fly at the camera | V 반사 | arrival ≤ 0.5 s after release reflects; ≤ 0.2 s = **완벽 반사** ×2 | ○ ward only cuts 60%; nothing = full |
| channel | rune circle + bar | — 끊기 | stagger 1.2 s; last 30% of the bar = **완벽 끊기** (2.2 s+) | the blast lands (ward cuts 60%) |
| guard | shield up | ↑ 관통 | guard gone, stagger 1 s, **vulnerable ×1.5** for 2.5 s | △/Z into a guard = 20% and "wrong" |
| staggered | dizzy stars | Z 연타 | 3–5 full hits (half when not staggered) | — |
| open (idle / recovering) | — | △ 공격, S 저주, ☆ 궁극기 | damage, DoT + weaken, big hit (≥ 80 ink, spends all) | — |
| feint (floor 2+) | identical to the strike it fakes | nothing | — | a ward raised against it is wasted (ink lost) |

A cast that does not fit the situation (○ with nothing incoming, V without a missile, — without a channel, ↑ without a
guard) is **wrong**: ink spent, 0.3 s recovery, combo reset. Fizzles cost nothing. Combo: +2% damage per answer/hit (max +20%).

## 2. Elements — shape = what, element = how
Every element has the same 8 roles; the element adds a status to its damaging roles (ward on parry, reflect on the
returned missile) and a few per-role tweaks. Names reuse v1 where the role fits.

| Element | Status on hit | Per-role twist | Rule (gauge) |
|---|---|---|---|
| 불 fire | burn 3/s, 3 s | attack +10%, curse +25%, ward cuts only 65% | 열기: +5% per heat; 8 heat overheats (−3 HP) |
| 얼음 ice | chill −25% speed (longer tells) | parry window 0.28 s; ult freezes 2 s | 결정: parry / perfect reflect freezes 1.5 s |
| 물 water | wet: next hit ×1.5 | ward heals 3; reflect window 0.6 s | 젖음: 3 hits refund 15 ink |
| 바람 wind | stun 0.2 s (push) | fast cheap attacks (0.15 s travel, −3 ink), burst 5 hits | 순풍: small strokes −40% ink, faster ward/reflect recovery |
| 대지 earth | root −30% speed | ward 1.08 s, cuts 95%, counter ×1.5; slow heavy attacks ×1.3 | 대지 (no gauge in M1) |
| 번개 lightning | shock: next hit +30% chain | longer interrupt stagger, burst 5 hits, ward cuts 80% | 박자: cast on the 0.6 s beat for +10% per stack (×5) |
| 빛 light | blind: foe moves miss 25% | perfect reflect 0.25 s, ward heals 4 | 광휘: parries/reflects charge 3 → next ward heals 15 |
| 그림자 shadow | weak: foe damage −10% | cheaper attack, curse +30% | 대가: pay HP when out of ink; 8% lifesteal |
| 자연 nature | poison stacks (0.8/s each, ≤ 5) | curse lasts 8 s and grows +25%/s; interrupt roots | 성장: poison gauge |
| 비전 arcane | lingering curse 1.5/s | attack +20%, ward 0.3 s parry / 80% cut, longest perfect interrupt | 메아리: tap within 3 s to recast for 2× ink |

Spell names (tri / circle / vee / line / arrow / zig / spiral / star):
- fire 화염구 · 화염 장막 · 불꽃 거울 · 불길 가르기 · 화염창 · 연쇄 폭발 · 불씨 낙인 · 태양 낙하
- ice 얼음 가시 · 빙벽 · 서리 거울 · 서리 끊기 · 고드름 창 · 빙결 연타 · 동상 저주 · 절대영도
- water 물방울 탄 · 물의 막 · 물거울 · 해일 베기 · 수압 광선 · 튀는 물줄기 · 눅눅한 저주 · 대홍수
- wind 바람 칼날 · 회오리 방벽 · 되받는 바람 · 돌풍 베기 · 진공 화살 · 칼바람 난무 · 숨막힘 저주 · 대폭풍
- earth 바위 투척 · 돌벽 · 반석 튕기기 · 지진 끊기 · 지맥 관통 · 연쇄 낙석 · 가라앉는 늪 · 거신의 주먹
- lightning 벼락 · 전기 결계 · 피뢰 거울 · 전류 채찍 · 레일건 · 연쇄 번개 · 뇌운 · 천둥 심판
- light 빛의 창 · 성역 · 굴절 거울 · 섬광 베기 · 레이저 · 빛살 난무 · 눈부신 낙인 · 새벽
- shadow 그림자 송곳 · 그림자 장막 · 어둠 거울 · 어둠 낫 · 공허 화살 · 그림자 난도질 · 어둠 안개 · 일식
- nature 가시 씨앗 · 나무 방패 · 꽃잎 거울 · 덩굴 채찍 · 가시덩굴 창 · 포자 난사 · 독 늪 · 세계수
- arcane 마력탄 · 시간 정지 결계 · 차원 거울 · 공간 베기 · 마력포 · 메아리 탄 · 중력장 · 시간 역행

Descriptions are generated from the same numbers the engine reads (`src/data/duel/spells.js`), so the text always
matches the data.

## 3. Opponents
| Floor | Foe | Moves (kind) | Notes |
|---|---|---|---|
| 1 | 묘지 기사 grave_knight (**M1, tuned**) | 내려베기 strike 1.0 s · 대검 가르기 heavy 1.4 s · 영혼탄 missile · 영혼 세례 volley×2 · 방패 세우기 guard 3 s · 어둠의 의식 channel 2.4 s · (속임수 feint, weight 0 on floor 1) | teaches every answer except burst |
| 1 | 저주 해골 hex_skeleton | strike, missile, volley×3, channel | missile-heavy |
| 1 | 이끼 마녀 moss_witch | strike, missile, channel, guard | |
| 1 | 묘지기 거미 crypt_spider (boss) | strike, heavy, volley, guard; below 60% HP **smear** (ink over the 주문서 for 3 s) | |
| 2 | 서리 결투가, 책 미믹, 먹물 술사 | chains (strike→missile) and feints, tells ≥ 0.75 s | rough |
| 2 | 거울 사서 mirror_librarian (boss) | below 55%: **mirror** (pad mirrored; UI calls `input.setMirror`) | rough |
| 3 | 폭풍 기사, 공허 보행자, 세라프 등불 | faster chains, tells ≥ 0.65 s | rough |
| 3 | 별을 삼킨 자 star_eater (boss) | below 70% / 35%: **sequence**: draw the shown 3 runes in order to break its shield (−80% damage taken until broken) | rough |

## 4. Run (skeleton)
3 floors × 4 duels; HP carries over; +25% heal between floors. After each win, pick 1 of 3: learn a rune (arrow is
guaranteed after duel 1), upgrade a spell (+20%/level, max 3), +15 max HP, +15 max ink, heal 30%, element relic
(+15% damage). The floor-1 boss gives ☆, the floor-2 boss a full heal. Start runes: △ ○ V —.

## 5. M1 simplifications (marked `// M2:` in code)
- Earth's rule has no gauge mechanic; its identity is in the spell data (long, strong wards; slow heavy attacks).
- Wind's "faster recovery" only shortens the ward/reflect lockout; no push direction from the stroke.
- Element relics are one generic relic (+15% damage); no per-element relics yet.
- Only grave_knight is tuned. The other 11 foes are rough placeholders, and the full run is not balanced (see balance notes).
- Arcane echo accepts any `tap` inside the arena or the pad; it relies on input emitting `tap` for taps on the pad.
- No codex or records in the engine; the UI keeps those.
