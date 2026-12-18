# 룬 캐스터 v2 — Balance notes (DUEL team)

Source of truth: `src/data/duel/*`. Measured with bots on the real engine:
`node src/js/duel/balance.mjs [--runs N] [--mode m1,run] [--foe id] [--profiles novice,decent,expert]`.
Seeds are 1..N per element and profile, so the numbers are deterministic.

## 1. Fixed numbers
| | value | source |
|---|---|---|
| Player | 100 HP, 100 ink, +12 ink/s | GDD §3, `TIMING` |
| Focus | 0.5× world speed while drawing, 2.5 s gauge, refills 0.5 s/s | GDD §2 |
| Ward | active 0.8 s, parry ≤ 0.25 s, cut 75% (strikes), 60% (missiles, channel blasts) | `TIMING`, spell params |
| Reflect | window 0.5 s, perfect ≤ 0.2 s (×2) | `TIMING` |
| Interrupt | perfect in the last 30% of the bar | `TIMING.lateInterrupt` |
| Guard break | vulnerable ×1.5 for 2.5 s | `TIMING` |
| Quality | ×1.3 / ×1.0 / ×0.7 (faint: no status) | `QUALITY_MUL` |
| Wrong rune | ink spent, 0.3 s recovery, combo reset; △/Z into a guard does 20% | contract |
| Combo | +2% damage per step, max +20% | engine |
| Role base (ink / power) | △ 12/10 · ○ 10/8 · V 12/×1.2 · — 10/8 · ↑ 14/10 · Z 16/6×4 · S 16/3 dps 6 s · ☆ ≥ 80/40 at full ink | `spells.js BASE` |

## 2. Bot profiles (`src/js/duel/bot.js`)
| | draw time (× shape effort 0.6–1.3) | reaction | tell missed | timing σ | wrong rune | feint bite | quality P/G/F/fizzle | perfect-interrupt greed |
|---|---|---|---|---|---|---|---|---|
| novice | 0.72 s | 0.45 s | 25% | 0.16 s | 14% | 85% | 15/50/25/10 | 0% |
| decent | 0.55 s | 0.30 s | 10% | 0.085 s | 6% | 50% | 30/55/12/3 | 30% |
| expert | 0.42 s | 0.20 s | 3% | 0.05 s | 2% | 20% | 55/40/4/1 | 70% |
Bots draw in real time, so focus slows the world while they draw. They aim to release 0.1 s before impact, plus their
timing error. They hold an ink reserve (0/10/14) for answers. Novices attack greedily into telegraphs (60%) and often
use ○ where V fits. Lightning bots try to hit the beat, and arcane bots echo when idle with spare ink.

## 3. M1 results: grave_knight, mode `m1`, 200 duels per cell
| profile | fire | ice | water | wind | earth | ltng | light | shadow | nature | arcane | **mean** | spread | duel time |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| novice | 2 | 2 | 10 | 2 | 6 | 1 | 1 | 1 | 2 | 2 | **3%** | ±7 | 33 s |
| decent | 75 | 82 | 88 | 87 | 86 | 74 | 84 | 87 | 76 | 74 | **81%** | ±7 | 49 s |
| expert | 98 | 97 | 100 | 100 | 98 | 100 | 100 | 100 | 98 | 100 | **99%** | ±2 | 42 s |
All targets are met: novice ≤ 40%, decent 70–90% (GDD floor 1 70–85%), expert ≥ 95%, and every element within ±10 points
of the decent mean. Novice is far below its cap; if playtests show real beginners bouncing off, lower grave_knight's
damage first (`slash` 17 / `cleave` 28 / `rite` 36), not its tells.

## 4. Run mode (skeleton, 40 runs per cell): **not balanced yet (M2)**
| profile | mean win | mean duels reached (of 12) |
|---|---|---|
| novice | 0% | 1.0 |
| decent | 1% | 5.5 |
| expert | 74% (±29 by element) | 11.8 |
The causes are known. The run starts with only △ ○ V — against a grave_knight tuned for the full 8-rune M1 kit, HP
carries over, and the other 11 foes are rough. The GDD target is decent 25–45% for a full run.

## 5. Tuning history (M1)
1. First pass, foe 230 HP: every profile won 100% in about 20 s. The ult on a full opening ink bar did 55.
   Changes: foe HP 600, gaps 0.5–1.1 s, ult power 40.
2. Novice was still at 24% mean, with shadow at 90% (lifesteal 15% + weak 20% on every hit). Raised foe damage about ×1.4,
   shadow lifesteal 8% / weak 10%, fire overheat 3 HP at 8 heat.
3. Decent was at 86% with arcane at 73% and lightning at 78%. Arcane and lightning got defensive ward params (arcane
   parry 0.3 s / cut 80%, lightning cut 80%). Arcane's attack went to +20% at −1 ink because its echo costs 2× ink.
   The echo now ignores the recovery lockout.
4. Foe HP 680 → final table above.
Bot bugs fixed along the way: per-frame random rolls made "sometimes" behave like "always" (now rolled once per
opportunity), and the beat and echo were attempted while a telegraph was running.

## 6. Knobs
- Overall difficulty: foe `hp`, move `dmg`, `pattern.gap` / `recover` (open time between moves).
- Read difficulty: `tell` (never below `TIMING.telegraphMin[floor]`; the engine clamps it).
- Element spread: per-role tweaks in `HOW` (`src/data/duel/spells.js`) and the rule `params` in `src/data/duel/elements.js`.
- Gate: `node tests/data/validate.mjs` checks schema and tell minimums; balance is checked by running `balance.mjs`.

## M1.1 retune (after the first playtest)
Feedback: drawing feels good; reacting to a missile still flying after the cast ended was awkward; heavy-attack
timing was hard; overall too hard. Changes: ward/reflect hold until the next hit (max 1.6 s), parry 0.4 s,
perfect reflect 0.35 s, intent ring counts to impact, floor tells ≥ 1.1 / 0.85 / 0.7 s, human-paced bots
(draw 1.0 / 0.78 / 0.58, react 0.6 / 0.42 / 0.28), grave_knight hp 680 → 460, damage −20 %, gap 0.9–1.5 s.
Human-paced bots on the old tuning: novice 1 %, decent 35 %, expert 100 % (matches the playtest).
After: m1 vs grave_knight, 100 duels per cell — novice 47 %, decent 95 % (87–99 %), expert 100 %.
