# 룬 캐스터 v2 — Balance notes (DUEL team, M2)

Source of truth: `src/data/duel/*`. Measured with the human-paced bots (`src/js/duel/bot.js`) on the real engine:
`node src/js/duel/balance.mjs [--mode run|m1] [--runRuns N] [--floor 1] [--asc 0..5] [--profiles novice,decent,expert]`.
Seeds are 1..N per element and profile, so every number below is reproducible.

## 1. Results (ascension 0, 80 runs per cell)
Full run, 3 floors × 4 duels:
| profile | fire | ice | water | wind | earth | ltng | light | shadow | nature | arcane | **mean** | spread | winning run |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| novice | 0 | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | **0%** | ±1 | — (reaches duel 4.5) |
| decent | 54 | 56 | 50 | 49 | 50 | 60 | 53 | 50 | 49 | 48 | **52%** | ±8 | 13.8 min |
| expert | 98 | 100 | 100 | 100 | 100 | 100 | 100 | 99 | 98 | 100 | **99%** | ±2 | 11.9 min |

Floor 1 only (run until floor 2): decent **100%**, expert 100%, novice 41% (±33 by element).
Single duel `m1` vs grave_knight with all 8 runes: novice 100%, decent 100%, expert 100% (it is now the first, gentlest duel).

Ascension (decent / expert, 20 runs per cell): 1 → 39% / 100% · 2 → 22% / 96% · 3 → 7% / 91% · 4 → 9% / 87% · 5 → 3% / 89%.

| target (brief) | result | |
|---|---|---|
| decent 35–55% | 52% | met |
| expert ≥ 75% | 99% | met |
| every element within ±10 points (decent) | ±8 | met |
| floor 1 alone, decent ≥ 80% | 100% | met |
| run length 12–18 min (sim time) | decent 13.8 min, expert 11.9 min | met for decent; experts finish a little faster |
| novice 8–20% | 0–1% | **not met** (see §4) |

## 2. Fixed numbers
| | value | source |
|---|---|---|
| Player | 100 HP, 100 ink, +12 ink/s | `TIMING` |
| Role ink / power | ⇡ 6/6 · ○ 6/8 · V 7/×1.2 · — 7/8 · ρ 10/10 · ϟ 16/6×4 · @ 16/3 dps · ☆ ≥ 80 / 40 | `spells.js BASE` |
| Ward | holds ≤ 1.6 s, parry ≤ 0.4 s, cut 75% (strike), 60% (missile/channel) | `TIMING`, spell params |
| Reflect | holds ≤ 1.6 s, perfect ≤ 0.35 s (×2) | `TIMING` |
| Hit control | stun/freeze from hits have a 1.2 s immunity after they end | `combat.js CC_IMMUNE` |
| Star seal | damage ×0.4 until the shown rune order is drawn | `combat.js SEAL_MUL` |
| After each win | heal 50% of the missing HP (catch your breath) | `rewards.winHealMissing` |
| Between floors | heal 25% of max HP; floor-2 boss gift: full heal | `rewards.floorHeal`, `boss[2]` |
| Rewards | 3 choices; relic rarity weights 60/30/10; boss pick = 3 relics ≥ rare | `rewards.js`, `relics.js` |
| Foe tells (min) | floor 1 ≥ 1.5 s, floor 2 ≥ 1.1 s, floor 3 ≥ 0.9 s (contract minimums 1.1 / 0.85 / 0.7) | `foes.js` |

## 3. Element knobs (per-role tweaks in `HOW`, rule params in `elements.js`)
| element | attack (power ×, ink) | defence | rule |
|---|---|---|---|
| fire | ×1.25 | ward cut 85% | heat +5%/stack, overheat at 10 stalls casting 0.6 s (no HP loss) |
| ice | ×0.95 | parry 0.5 s | chill −17.5% foe speed; perfect parry/reflect freezes |
| water | ×1.0 | ward heals 3, reflect holds 1.9 s | wet ×1.2; 3 hits refund 8 ink |
| wind | ×1.0, 4 ink, fast | — | small strokes −25% ink; fast ward/reflect recovery |
| earth | ×1.22, slow | ward ×1.5 counter, 2 s, cut 85% | root −15% foe speed |
| lightning | ×1.2, 5 ink | parry 0.45 s, cut 85% | beat stacks +10% |
| light | ×1.0 | ward heals 2 | blind 25%; radiance heal 10 |
| shadow | ×1.0 | ward cut 70% | weak −4%; lifesteal 2%; pay HP at 2.5 ink/HP |
| nature | ×1.15 | ward heals 3 | poison 1/s per stack (5) |
| arcane | ×1.45, 5 ink | parry 0.45 s, cut 80% | echo for 1.3× ink |

## 4. What we learned (M2 tuning log)
1. **Duel length vs damage.** Longer duels for a 12–18 min run mean more incoming hits, so foe HP went up ×3–4 while
   per-hit damage went down. Damage now has one decimal (e.g. 7.5); the UI rounds it.
2. **Control statuses dominated.** Wind's 0.2 s stun on every cheap hit, and earth/ice slows, kept foes from acting (decent
   wind 75%, fire 0%). Fix: hit-applied stun/freeze get a 1.2 s immunity, and the slows are smaller.
3. **Ink is the real damage stat.** With 12 ink/s, damage per second is regen ÷ cost × power, so a −3 ink attack is worth
   more than +30% power. Water's 15-ink refund and shadow's cheap attack made them outliers. All attacks are now 6 ink, and
   defensive runes are cheaper (6–7), so an answer is affordable even after spamming ⇡.
4. **Fire overheat** cost HP every 8 casts; across 60 s duels that added up to 12 HP per duel. Overheat now stalls casting
   for 0.6 s instead. The risk stays, but it is about timing, not attrition.
5. **Most damage is taken while still drawing the answer.** For all profiles, "hit while drawing ○" was the top cause.
   Tells went up 35% (floor 1: 1.5–2.3 s). This fits the GDD pillar "judgement, not tiny windows".
6. **Novice gap.** At the same tuning a novice bot takes 3–4× the damage of the decent bot per duel (25% missed tells,
   14% wrong rune, 85% feint bite, 60% greedy attacks into wind-ups). Heals compress attrition but not single-duel deaths.
   Even a full heal after every duel gave novice 0.5% at decent 43%. Novice 8–20% together with decent ≤ 55% cannot be
   reached with these profiles; we chose to keep decent, expert and the element spread on target. Levers if playtests
   say beginners bounce: floor-1 damage (novice dies on floor 1 59% of the time) or an assist setting. Do not shorten tells.

## 5. Knobs
- Overall difficulty: foe `hp`, move `dmg`, `pattern.gap` / `recover`, `rewards.winHealMissing`.
- Read difficulty: `tell` (never below `TIMING.telegraphMin[floor]`; the engine clamps, ascension 2 then scales ×0.9).
- Element spread: `HOW` in `src/data/duel/spells.js`, rule `params` in `src/data/duel/elements.js`.
- Ascension: `src/data/duel/meta.js` (levels stack).
- Gate: `node tests/data/validate.mjs` (schema, tells, relic mods), `node --test tests/duel/*.test.mjs`; balance via `balance.mjs`.

## Apprentice (easy) mode — lead, M2 integration
`opts.easy` / DATA.easy: foe HP −20%, tells ×1.25 slower, +15% floor heal, +6 HP per win, one revive per run.
Full run, 10 per cell: novice 32% (was 0% on normal), decent 100%. Normal difficulty is unchanged.
Purpose: a first-time player can finish a run; normal stays the "real" game and ascension the long tail.
