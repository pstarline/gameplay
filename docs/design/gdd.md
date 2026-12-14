# 룬 캐스터 (Rune Caster) — Game Design Document v1.0

Release target: 2026-12-15 17:30 KST. Platform: mobile web (PWA), landscape, two thumbs.
Also playable on desktop (mouse draws, WASD moves).

## 1. Pillars
1. **Draw to fight.** The shape you draw picks the spell; *where* you draw aims it.
2. **Your magic fits you.** A short personality test recommends 1 of 10 elements; each element
   changes *how you play* (a unique rule), not just colours.
3. **Alive, readable combat.** Hit-stop, shake, knockback, status animations, telegraphed attacks.
   A decision every 2–3 seconds. Precision and speed are rewarded.
4. **Short, replayable runs.** 3 floors, ~15–20 min, roguelite rewards.

Lessons from the previous prototype (deep-sea fishing): no single-answer control loop, high
decision density, reward skill, real stakes, and never put two different actions under one thumb.

## 2. Controls
- Landscape. Left thumb: floating virtual joystick (left 40% of the screen) → move.
  Right thumb: draw runes anywhere in the right 60% (over the battlefield). Left-hand mode mirrors.
- While a stroke is being drawn, time runs at 30% (**Focus**). Focus gauge: 3.0 s max, drains
  1 s/s while drawing, regenerates 0.6 s/s when not drawing. Empty → drawing continues at 100% speed.
- Live preview: while drawing, the best-guess rune is shown faintly; on release it casts or fizzles
  ("불발") with a reason.
- Desktop: WASD/arrows move, mouse draws, Space = dodge, Esc = pause.
- **Dodge roll**: double-tap the joystick area (or Space): 0.25 s i-frames, 1.2 s cooldown.

## 3. Rune grammar (8 shapes shared by all elements)
| Shape | id | Role | Aim |
|---|---|---|---|
| △ triangle | `tri` | bolt (single target) | enemy nearest the rune's centre |
| — straight line | `line` | slash along the drawn segment | the segment itself (world coords) |
| ○ circle | `circle` | ward: self shield if drawn around the player, else barrier at the spot | centre |
| Z zigzag | `zig` | chain (jumps between enemies) | first target nearest centre |
| V vee | `vee` | trap / summon placed on the floor | centre |
| ↑ arrow (line + head, one stroke) | `arrow` | pierce from the player toward the stroke direction | stroke direction |
| S spiral | `spiral` | field / zone over time | centre, radius from drawn size |
| ☆ star (5 points) | `star` | ultimate, uses all ink (needs ≥ 80% ink) | screen |
Starting shapes: tri, line, circle. zig/vee/arrow/spiral are learned from rewards; star from floor bosses.
If a shape proves ambiguous in recogniser tests, its *drawing* may change (e.g. arrow → "check
hook"), but the 8 roles stay.

**Quality**: recogniser score → `perfect` (×1.3, +special effects), `good` (×1.0), `faint` (×0.7),
`fail` (fizzle, no ink spent). **Size**: bigger runes cost more ink and hit harder/wider
(power ×0.8–×1.25 by size). Ink: 100 max, regen 14/s; a spell's cost = base × size factor.

## 4. Elements (10) and their unique rules
| id | Name | Playstyle | Rule (engine `rules/<id>.js`) |
|---|---|---|---|
| fire | 불 | aggression | **Heat**: each cast +heat; damage +3%/heat (max 10); at 10 → overheat: 10% max HP self-damage, heat resets. Heat decays 1/s after 2 s idle. |
| ice | 얼음 | precision/control | **Crystal**: `perfect` casts freeze targets 1.2 s; good casts chill (−40% speed). |
| water | 물 | flexible support | **Wet**: hits apply wet; wet targets take ×1.5 from the next spell; 3 consecutive hits refund 15 ink. |
| wind | 바람 | speed / rapid fire | **Tailwind**: strokes shorter than 120 px cost −40%; hits push targets along the stroke direction. |
| earth | 대지 | defence / setup | **Terrain**: spells leave rock walls/spikes (block enemies and shots); bigger rune → longer life. |
| lightning | 번개 | rhythm / combo | **Beat**: a 0.6 s pulse is shown; casts released within ±0.12 s of a beat add +1 chain/+10% (stacks to 5); off-beat resets. |
| light | 빛 | survival | **Radiance**: casting without being hit charges radiance (5 casts); full → next ward heals 20% and cleanses. |
| shadow | 그림자 | high risk | **Price**: if ink is short, the rest is paid with HP (1 HP per 4 ink); kills heal 3% max HP. |
| nature | 자연 | patient growth | **Growth**: traps/fields grow over time (+50% power after 4 s); hits stack poison. |
| arcane | 비전 | tricks | **Echo**: after a cast, tapping (not drawing) recasts the last rune at the same spot for ×2 ink within 3 s. |

Every element has a weak matchup (documented in data), covered by a sub-element (floor 2+ reward).

## 5. Spells
10 elements × 8 shapes = 80 spells (`src/data/spells.js`). Names (KR):
| | tri | line | circle | zig | vee | arrow | spiral | star |
|---|---|---|---|---|---|---|---|---|
| fire | 화염구 | 불꽃 파도 | 화염 장막 | 연쇄 폭발 | 불씨 지뢰 | 화염창 | 불바다 | 태양 낙하 |
| ice | 얼음 가시 | 서리 바람 | 빙벽 | 빙결 연쇄 | 얼음 덫 | 고드름 창 | 눈보라 | 절대영도 |
| water | 물방울 탄 | 해일 | 물의 막 | 튀는 물줄기 | 소용돌이 웅덩이 | 수압 광선 | 회복의 안개비 | 대홍수 |
| wind | 바람 칼날 | 돌풍 | 회오리 방벽 | 칼바람 난무 | 소용돌이 함정 | 진공 화살 | 폭풍의 눈 | 대폭풍 |
| earth | 바위 투척 | 지진 | 돌벽 | 연쇄 낙석 | 가시 돌기 | 지맥 관통 | 늪 | 거신 소환 |
| lightning | 벼락 | 전류 채찍 | 전기 결계 | 연쇄 번개 | 피뢰침 | 레일건 | 뇌운 | 천둥 심판 |
| light | 빛의 창 | 섬광 베기 | 성역 | 굴절 광선 | 빛의 수정 | 레이저 | 축복의 빛기둥 | 새벽 |
| shadow | 그림자 송곳 | 어둠 낫 | 그림자 분신 | 저주 전염 | 그림자 손 | 공허 화살 | 어둠 안개 | 일식 |
| nature | 가시 씨앗 | 덩굴 채찍 | 나무 방패 | 포자 전염 | 식인꽃 | 가시덩굴 창 | 독 늪 | 세계수 |
| arcane | 마력탄 | 공간 베기 | 시간 정지 결계 | 메아리 탄 | 차원 지뢰 | 마력포 | 중력장 | 시간 역행 |

**Sub-element combos**: casting a main-element rune then a sub-element rune within 1 s (second cast
centre within 80 px of the first) triggers a combo spell (`src/data/combos.js`, at least 20 pairs).

**Reactions** (status × incoming element, `src/data/reactions.js`): wet+lightning = 감전 (stun, ×2),
oil+fire = 폭발, frozen+earth = 분쇄 (×2.5), burn+wind = 화염 확산, poison+fire = 독기 폭발,
wet+ice = 즉시 빙결, curse+light = 정화 폭발, etc. (≥ 10 reactions).

## 6. Enemies and bosses
- ≥ 15 regular enemies across 3 floors (chaser, shooter, charger, bomber, summoner, tank, dasher,
  sniper, healer, splitter…), each with an element (resist ×0.5 same element, ×1.5 weakness).
- Every attack is telegraphed (red floor zone or wind-up pose) ≥ 0.5 s (≥ 0.7 s on floor 1).
- 3 floor bosses, each with 2–3 phases and a rule twist:
  1. 묘지기 거미 (floor 1, 이끼 낀 지하 묘지): **ink fog** covers part of the draw area.
  2. 거울 사서 (floor 2, 얼어붙은 도서관): **mirror** — your runes are flipped horizontally in phase 2.
  3. 별을 삼킨 자 (floor 3, 별의 탑): **sequence** — shield only breaks to the shown rune order.

## 7. Run structure
- Floor = 5 combat rooms + 1 rest room (heal or upgrade) + boss room. Room: doors lock, 2–3 waves
  built from a difficulty budget, clear → chest with 3 choices.
- Rewards: learn a shape, upgrade a spell (+damage/+effect), gain a sub-element (floor 2+, choose
  1 of 3), +max HP, +max ink, heal.
- Death ends the run → results (time, accuracy %, perfect count, rooms cleared, best combo) and
  unlocks (codex entries). Victory after floor 3 boss.
- Save: settings, test result, codex, best records, and an in-progress run checkpoint at room start.

## 8. Personality test
8 situational questions × 5 answers; each answer gives +1 to two elements; every element appears
exactly 8 times (validated by a test). Tie → one tie-break question between the tied elements.
Result: element card (pixel wizard in that robe, reason line quoting the deciding answers, rule,
3 signature spells), runner-up, then a practice dummy. Buttons: 이 속성으로 시작 / 다른 속성 둘러보기 /
다시 테스트. Result is a recommendation; any element can be chosen.

## 9. Art & audio direction
- Original top-down pixel art, chunky and colourful, in the style of mobile dungeon action
  roguelites. **All characters, enemies, tiles are our own designs** (no assets or likenesses from
  existing games).
- Logical resolution 384×216, integer-scaled; tiles 16×16; wizard 16×20 with walk/idle/cast/hurt/
  dodge; enemies 12–32 px; bosses 48–64 px. One robe/staff palette per element.
- Every spell has a pixel VFX (particles + sprite) in its element palette.
- WebAudio-synthesised SFX (cast per element, hit, perfect, fizzle, telegraph, dodge, UI) and a
  simple procedural music loop per floor. Haptics on supported devices.

## 10. Quality bar (release criteria)
- 60 fps on a mid-range phone with 30 enemies and 200 particles (frame time < 12 ms in headless test).
- Recogniser: ≥ 95% accuracy on the synthetic noisy test set, ≤ 2% confusions between any pair.
- Draw-to-cast latency ≤ 1 frame after release.
- Balance (bot sims): decent bot clears floor 1 ≥ 70%, full run 25–45%; every element's full-run
  clear rate within ±10 points of the mean.
- No console errors in e2e runs; works offline after first load (service worker); text never clipped
  at 640×360, 740×360, 844×390, 932×430, 1280×720.
