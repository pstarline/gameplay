# 룬 캐스터 v2 — Content guide (DUEL team, M2)

Data lives in `src/data/duel/*` and is exported from `src/data/index.js` as `DATA.elements / spells / foes / rewards /
relics / ascension / tutorial / achievements / quiz / strings`. Numbers live in the data and in `balance-notes.md`.
The v1 data files and keys are still exported until the lead removes them (nothing in the game reads them).

## 1. Read, then answer — the rune grammar
| Foe does | Tell (art + intent icon on floor 1) | Right rune | Payoff | Wrong / missing answer |
|---|---|---|---|---|
| strike / heavy | raised weapon, red | ○ 수호 고리 | ward holds until the hit; ≤ 0.4 s before impact = **패링**: no damage, 1.2 s stagger, counter | ward up early: 75% cut; nothing: full hit |
| missile / volley | glowing hands, blue; then missiles fly at the camera | V 거울 매듭 | holds until the missile; ≤ 0.35 s = **완벽 반사** ×2 | ○ only cuts 60%; nothing = full |
| channel | rune circle + bar | — 가르기 | stagger 1.2 s; last 30% of the bar = **완벽 끊기** | the blast lands (ward cuts 60%) |
| guard | shield up | ρ 창 인장 | guard gone, stagger, **취약** ×1.5 for 2.5 s | ⇡/ϟ into a guard = 20% and "wrong" |
| staggered | dizzy stars | ϟ 번개 인장 | 3–5 full hits | — |
| open | — | ⇡ 불씨 튕기기, @ 저주, ☆ 궁극기 | damage, DoT + weaken, big hit | — |
| feint (floor 2+, floor 1 at ascension 4) | identical to the strike it fakes | nothing | — | the ward is wasted |
| curse (smear) | ink pouch / quill | nothing | — | ink covers part of the 주문서 for 3 s |

A cast that does not fit is **wrong**: ink spent, 0.3 s recovery, combo reset. Fizzles cost nothing.

## 2. Elements — shape = what, element = how
Every element has the same 8 roles; the element adds a status to its damaging roles (ward on parry, reflect on the
returned missile) and a few per-role tweaks. Names reuse v1 where the role fits.

| Element | Status on hit | Identity |
|---|---|---|
| 불 fire | burn | strongest attack; heat stacks damage, overheat stalls casting |
| 얼음 ice | chill (slow) | widest parry; perfect answers freeze |
| 물 water | wet (next hit ×1.2) | ward heals, long reflect, ink refund on hit streaks |
| 바람 wind | stun 0.2 s (1.2 s immunity) | cheap, fast flicks; quick recovery after answers |
| 대지 earth | root (slow) | heavy slow attacks, huge ward counters |
| 번개 lightning | shock (next hit +30%) | casting on the beat stacks damage |
| 빛 light | blind (foe misses 25%) | radiance from parries/reflects heals |
| 그림자 shadow | weak (−4%) | pay HP when out of ink, small lifesteal |
| 자연 nature | poison stacks | DoT that grows; ward regrows HP |
| 비전 arcane | lingering curse | strong attack; tap to echo the last rune |
Current numbers: `balance-notes.md` §3.

Spell names (flick / circle / vee / line / spear / zig / spiral / star):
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

## 3. Opponents (12 + tutorial golem)
Every foe has `title`, `intro` (Korean intro card line), a signature move (`sig`, the intent carries `sig: true`) and a rhythm.
| Floor | Foe | Personality | Signature | Notes |
|---|---|---|---|---|
| — | 수련 골렘 training_golem | tutorial dummy, 1.6–1.8 s tells | 웅웅 울리기 (channel) | mode `tutorial` only |
| 1 | 묘지 기사 grave_knight | the teacher: even rhythm, every answer once | 대검 가르기 (heavy, 2.3 s tell) | |
| 1 | 저주 해골 hex_skeleton | rattling caster, quick rhythm, mostly missiles | 저주 세례 (3-missile volley) | reflect practice |
| 1 | 이끼 마녀 moss_witch | slow brewer: long pauses, guards, long channel | 독꽃 피우기 (channel 3 s) | interrupt / spear practice |
| 1 | 묘지기 거미 crypt_spider (boss) | pounces from the dark | 덮치기 (heavy) | phase 2 at 50%: **ink smear** on the 주문서, faster |
| 2 | 서리 결투가 frost_duelist | fencer: thrust → thrust → ice bolt, fakes the first thrust | 서리 연격 (strike chain) | |
| 2 | 책 미믹 book_mimic | ambusher: long lulls, huge bite or a fake one | 덥석 물기 (heavy) | |
| 2 | 먹물 술사 ink_sorcerer | zoner: bolt → bolt → rain, blots your pad | 먹물 범람 (channel) | curse smears on floor 2 |
| 2 | 거울 사서 mirror_librarian (boss) | calm judge, book-and-glare chains | 금서 판결 (channel) | phase 2 at 55%: **mirror** (UI calls `input.setMirror`) |
| 3 | 폭풍 기사 storm_knight | rushdown: lunge/spark mixups, short gaps | 뇌격 (heavy) | |
| 3 | 공허 보행자 void_walker | trickster: half its claws are feints | 붕괴 (channel) | |
| 3 | 세라프 등불 seraph_lantern | artillery: rays in twos and threes, wing guard | 심판 (channel) | |
| 3 | 별을 삼킨 자 star_eater (final boss) | everything at once | 초신성 (channel) | at 70% and 35%: **star seal** — draw the shown 3-rune order (damage ×0.4 until broken) |
Floor 1: single moves; floor 2: chains (`pattern.chain`) and feints; floor 3: mixed-kind chains (strike ↔ missile).
Boss phases can change rhythm (`gap`) and carry a Korean line (`state.phaseLine`).

## 4. Run
3 floors × 4 duels; HP carries over. After each win: heal 50% of the missing HP, then pick 1 of 3 (`rarity` common /
rare / epic): new rune (rare; ρ is guaranteed after duel 1), relic, spell upgrade (+20%/level, max 3), +15 max HP, heal 30%.
Boss wins grant a gift at once (floor 1: ☆ 별의 인장, floor 2: full heal; `state.bossGift`), then offer 3 relics of rarity
rare or better. +25% HP between floors. Start runes: ⇡ ○ V —.

## 5. Relics (44: 24 neutral, 2 per element)
Each relic is `{ id, name, desc, rarity, el, icon, mods }`; mods are applied by `src/js/duel/mods.js`. Element relics are
offered only to that element. Highlights: 불사조 깃털 (revive once at 30%), 사냥꾼의 표식 (first hit ×2), 가시 갑옷 (blocked
damage back), 끊김의 종 (ink on interrupt), 성광 등잔 (light radiance fills at 2), 조수의 진주 (water refund every 2 hits).
The full list with numbers is in `src/data/duel/relics.js`.

## 6. Modes
- **tutorial** (`DATA.tutorial`): vs 수련 골렘; teaches ⇡ (2 hits) → ○ → V → — → free exchange; wrong answers show
  `state.tutorial.advice`; the golem cannot kill you and cannot fall before the free step.
- **daily**: seed = local date YYYYMMDD, element = `dailyElement(seed)`; identical for everyone that day.
- **ascension 1–5** (`DATA.ascension`, stacking): +10% foe HP · tells 10% faster · less healing · feints on floor 1 · ink
  regen −15%.
- **achievements** (`DATA.achievements`, 26): `test(records, lastStats)`, null-safe.
