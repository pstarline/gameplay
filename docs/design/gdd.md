# 룬 캐스터 (Rune Caster) — Game Design Document v2.0 (1인칭 1:1 마법 결투)

Supersedes v1 (top-down action). Approved direction (2026-12-17): first-person, 1-vs-1 PvE duels,
no character movement, defend and attack by drawing the rune that fits the situation, drawn on a
dedicated pad called **주문서** that shows the recognised shape immediately.

## 1. Pillars
1. **Read, then answer.** Every enemy action has a readable tell; each kind of action has a right
   rune. The core skill is choosing the right rune and releasing it at the right moment.
2. **주문서 — a pad you can trust.** Draw only inside the 주문서 (bottom of the screen). While drawing
   you see the live guess; on release a stamp shows exactly what was cast (or why it fizzled).
3. **Alive, face-to-face combat.** A big enemy fills the screen, winds up, lunges, casts; spells
   collide with attacks, parries clang, the camera shakes, the enemy staggers.
4. **Your magic fits you.** The personality test picks an element; the element changes *how* each
   rune solves a situation (shape = what, element = how).
5. **Hard enough to matter.** Difficulty comes from judgement and timing, not from tiny windows.

## 2. Screen (portrait 9:16, logical 216×384, integer-scaled, letterboxed)
- y 0–20: top HUD (enemy name, HP bar, phase pips, pause).
- y 20–232: **arena** — first-person view of the enemy (96–128 px tall sprite) in a floor-themed
  backdrop; enemy intent effects; incoming projectiles fly toward the camera; the player's hands +
  staff at the bottom edge of the arena (cast animations); player ward/reflect effects in front of
  the camera.
- y 232–248: player bar (HP, ink, element rule gauge, combo).
- y 248–384: **주문서** — a parchment scroll pad (≈200×128). Strokes only count when they start in it.
  The pad shows: the ink stroke, a live guess chip (rune icon + spell name, faint while unsure), on
  release a stamp (rune icon + spell name + 완벽/좋음/흐림) or a fizzle stamp with the reason, and
  the template ghost of the recognised rune over the stroke for 0.4 s. Known runes are listed in a
  small strip along the pad's edge (tap one for its drawing guide).
- One finger is enough; works in either hand. Desktop: mouse draws in the pad; Esc pauses.
- **Focus**: while a stroke is in progress, world time runs at 0.5× (gauge 2.5 s, regen 0.5 s/s).

## 3. Runes = roles (8 runes, shared by all elements)
v2.1 (playtest): the core four are one quick stroke (reflex answers in < 1 s); the other four are
sigils that look like real spell glyphs. △ attack was too slow for the most frequent action.
| Rune | id | Role | Situation it answers |
|---|---|---|---|
| ⇡ 불씨 튕기기 — short upward flick | flick | **공격** — bolt to the enemy | enemy is open (idle / recovering) |
| ○ 수호 고리 | circle | **방패** — ward, held until the next hit (max 1.6 s) | physical **strike** (lunge, slam, claw) |
| V 거울 매듭 | vee | **반사** — reflect stance held until the next missile (max 1.6 s) | incoming **missile** |
| — 가르기 — horizontal stroke | line | **끊기** — interrupt | enemy **channel** (bar fills) |
| ρ 창 인장 — stem up + loop at the top | spear | **관통** — guard break | enemy **guard** stance / shield |
| ↯ 번개 인장 — top→bottom lightning zigzag | zig | **연타** — multi-hit burst | enemy **staggered** |
| @ 소용돌이 인장 | spiral | **저주** — DoT + weaken | anytime; long cast, sets up |
| ☆ 별의 인장 — one-stroke pentagram | star | **궁극기** — needs ≥ 80% ink, uses all | anytime; huge |
Start: flick, circle, vee, line. Learned in the run: spear (guaranteed as a floor-1 reward before the
first guard-heavy enemy), zig, spiral; star from the floor-1 boss.

**Spell feel (v2.1):** ink glows in the element colour; on a successful release the drawn stroke morphs
into the calligraphic rune (0.15 s), glows and lifts off the page toward the enemy (0.45 s); the stamp
shows 「spell name」 and an incantation (element word + role word, e.g. 이그니스 볼타!). The first 3 times
a sigil is the right answer (guard → 창 인장, stagger → 번개 인장) its path is shown dotted on the 주문서.

**Timing = skill.** Cast time is the stroke's release.
- Ward: once drawn it holds until the next strike lands (max 1.6 s), then drops 0.45 s after the hit,
  so reading the tell and drawing early always blocks. Impact within 0.4 s of release = **패링** (no damage,
  enemy staggered 1.2 s, counter damage). (M1 playtest: tight windows made heavies feel unfair.)
- Reflect: once drawn it holds until the next missile arrives (max 1.6 s; whole volleys reflect); impact
  within 0.35 s of release = **완벽 반사** (×2). The intent ring counts down to the missile's *impact*
  (tell + flight), not its launch, so there is one timing to read. (M1 playtest: the second timing
  after the cast ended felt awkward.)
  A ward also stops a missile but only reduces its damage by 60%.
- Interrupt: works only while the enemy channels. Late interrupt (last 30% of the bar) = **완벽 끊기**
  (longer stagger) — risk/reward.
- Guard break: removes guard and makes the enemy vulnerable (×1.5 damage) for 2.5 s.
- Wrong answers are punished: a ward vs a missile leaks damage, an attack into a guard does 20%,
  a missing answer takes full damage. **Feints**: some wind-ups cancel; a wasted ward costs ink.

**Quality** from the recogniser: 완벽 ×1.3 (and the element's perfect effect), 좋음 ×1.0, 흐림 ×0.7 and
no status, fizzle = nothing (no ink spent). Ink 100, regen 12/s; each spell has a cost.

## 4. Elements (10) — shape = what, element = how
Each element has 8 spells (one per role) with its own twist, plus its unique rule:
fire 열기 (attacks stack heat → damage; overheat burns you), ice 결정 (perfect parry/reflect freezes the
enemy 1.5 s), water 젖음 (hits wet the enemy: next hit ×1.5; 3 hits refund ink), wind 순풍 (short strokes
cost less; faster ward/reflect recovery), earth 대지 (wards last longer and block more; slower attacks),
lightning 박자 (casts on the beat pulse add chain/+10%), light 광휘 (parries/reflects charge radiance → heal),
shadow 대가 (pay HP when out of ink; lifesteal on hits), nature 성장 (curse DoT grows over time),
arcane 메아리 (tap the pad to recast the last rune for 2× ink within 3 s).
Balance target: every element's full-run clear rate within ±10 points of the mean.

## 5. Enemies (first person)
Each enemy is an authored move set + an AI that picks sequences with randomness:
moves = strike, heavy strike (slower, more damage), missile (single / volley of 2–3), channel,
guard (stance for 2–4 s), feint (fake strike), combo (strike→missile chains), curse (smears ink
over part of the 주문서 for 3 s). Floor 1 tells ≥ 1.1 s and single moves; floor 2 adds chains and
feints (≥ 0.85 s); floor 3 adds mixups and faster chains (≥ 0.7 s).
Readability aid on floor 1 only: an intent icon above the enemy (hidden from floor 2; accessibility
setting "의도 아이콘 항상 표시").
Roster: 3 floors × 3 duelists + 1 boss = 12 opponents (crypt / library / tower themes). Bosses have
2–3 phases and one twist each: 묘지기 거미 (ink smears on the 주문서), 거울 사서 (your runes are mirrored in
phase 2: the pad shows a mirrored frame), 별을 삼킨 자 (shows a rune order to break its shield).

## 6. Run
Tower of 3 floors × 4 duels (3 + boss). After each win: choose 1 of 3 rewards (learn a rune, upgrade a
spell, +max HP, +max ink, heal 30%, element relic). HP carries over; heal 25% between floors.
Death → results (time, accuracy, 패리/완벽 반사/완벽 끊기 counts, best combo) and codex unlocks.
Run length 12–18 min. Save: settings, quiz result, codex, records, checkpoint at each duel start.

## 7. Difficulty targets (bot sims with novice / decent / expert skill profiles)
decent: floor 1 70–85%, full run 25–45%; novice full run ≤ 15%; expert ≥ 60%; elements ±10 points.
Bots must model: drawing time per rune (0.35–1.6 s by skill and shape; human-paced since the M1 playtest), perception of tells (miss
rates), timing error, wrong-rune rate, feint bites, and the bosses' 주문서 handicaps.

## 8. Art & audio
Original pixel art (no imitation of existing games). Enemies 96–128 px, front-facing, with idle,
tell per move type (clear silhouettes: raised weapon = strike, glowing hands = missile, rune circle =
channel, shield up = guard), attack, hurt, stagger, die. First-person arena backdrops per floor.
Player hands + staff per element. Parchment 주문서. Spell VFX travel from the staff to the enemy;
ward = rune barrier in front of the camera; reflect = mirror flash returning the missile. Reuse
element palettes, icons, portraits, audio.

## 9. Release criteria
60 fps on mid phones; recogniser ≥ 95% on the synthetic corpus inside the pad's size range; no
console errors; offline PWA; no text clipping at 360×640, 375×667, 390×844, 412×915, 768×1024 and a
desktop window; landscape phones show "세로로 돌려주세요".
