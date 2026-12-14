# 룬 캐스터 — Balance notes (design team)

Source of truth: `src/data/*`. Model: `tests/data/model.mjs` (run it to print the tables below).
Gate: `node tests/data/validate.mjs` (schema + every target in §4; exit 1 on failure).
These numbers are from an analytic model. Bot sims on the real engine replace them; §6 lists which
knobs to turn.

## 1. Fixed numbers (GDD / engine agreement)
| | value | source |
|---|---|---|
| Player max HP | 100 | design ↔ engine agreement |
| Ink | 100 max, +14/s | GDD §3 |
| Quality multiplier | perfect ×1.3, good ×1.0, faint ×0.7 | contract `QUALITY_MUL` |
| Upgrade `up` | ×1.25 / ×1.5 / ×1.8 (levels 1–3) | scales dmg/dps/summon.dmg; shield/heal for wards |
| Resist | own element ×0.5; each element whose `strong` lists the enemy's element ×1.5 | `resistFor()` in enemies.js |

## 2. Model assumptions (`REF` in model.mjs)
- **Cast cycle 1.6 s** for a decent player (draw about 0.5 s real time under Focus, plus aiming, moving and dodging).
  Wind gets 0.8× because its short strokes draw faster. Fizzles: 5 % of attempts (time lost, no ink).
- **Quality mix**: 25 % perfect, 55 % good, 15 % faint, giving an expected multiplier of ×0.98.
- **Ink pressure**: base costs (tri 16, line 18, circle 22, zig/arrow 24, vee 22, spiral 30) are set so a
  1.6 s cycle spends about 22 ink/cast against 14/s regen plus the 100 pool. Over 30 s a decent player is
  ink-bound about as often as they are cast-rate-bound. Choosing a cheap or an expensive rune is therefore a real decision.
- **Group scenario**: 5 enemies in a 40 px blob. Area hits = 1 + 4·min(1,(r/40)²)·0.8. A slash crosses
  1 + 4·min(0.9, 0.25 + width/50) targets, a pierce 1 + 4·min(0.9, 0.2 + width/40), a chain all its jumps up to 4.
- **Traps**: 60 % chance that a single target triggers the trap; in groups, 70 % of the area hits. Summons deal 60 % of
  their nominal damage (uptime). **Fields**: targets stay inside 55 % of the time, more with pull and slow.
- **Status value**: burn = power·min(dur, 3.2 s) because it refreshes; poison = power·dur per stack;
  curse/wet = (amp−1)·dur·8 dps·0.5. Each second of control (stun/freeze/shock 1.0, root 0.5,
  chill slow·0.6, blind miss·1) counts as 1.2 enemy DPS that does not happen ("survival").
- **Rule expectations**: fire average heat 4.5 (+13.5 % dmg), with −1 HP per cast from overheat (10 % per 10 casts).
  Ice: perfect freezes 1.2 s, good chills. Water: wet ×1.5 lands on 80 % of single hits and 50 % of group hits;
  refund 15 per 3 hits at 75 % streaks, so about 3.75 ink back per cast. Wind: short-stroke chance per shape
  (tri .8, vee .8, line .6, arrow .6, zig .5, circle/spiral .1) gives −40 % cost. Earth: walls are worth 2 EHP per cast,
  +3 % dmg (spikes). Lightning: 50 % on-beat gives about 1 stack (+10 % dmg, +0.5 jump). Light: 1.5 radiance heals
  (20 %) per 30 s. Shadow: about 64 extra ink paid with 16 HP per 30 s; kill-heal 3 HP × min(8, dmg/45).
  Nature: +1 poison stack per hit (0.8 dps, 4 s); traps and fields that last past 4 s grow 50 %. Arcane: echo
  recasts the best bolt for 2× ink in the 5 s burst window.
- **Composite score** = geometric mean of (single-target DPS^0.3 · group DPS^0.3 · 5 s burst DPS^0.1 ·
  (100 + kit EHP per 30 s)^0.3), each divided by the 10-element mean. "Survival" includes the base
  100 HP so that glass cannons are not zeroed out by the geometric mean.

## 3. Element table (current data)
Full kit (all 8 shapes, upgrades ×1.5, 1 ult per 30 s):

| el | single DPS | group DPS | dmg/ink 1 | dmg/ink 5 | burst DPS | EHP/30 s | composite |
|---|---|---|---|---|---|---|---|
| fire | 21.0 | 71.6 | 1.44 | 4.67 | 26.0 | 135 | 1.07 |
| ice | 13.3 | 42.4 | 0.91 | 2.77 | 20.3 | 228 | 0.91 |
| water | 14.9 | 45.2 | 1.16 | 3.34 | 13.6 | 236 | 0.93 |
| wind | 15.5 | 50.1 | 1.28 | 3.86 | 16.5 | 174 | 0.91 |
| earth | 19.2 | 46.6 | 1.28 | 3.00 | 20.0 | 235 | 1.05 |
| lightning | 19.3 | 56.1 | 1.30 | 3.62 | 27.2 | 158 | 1.02 |
| light | 14.6 | 40.0 | 0.99 | 2.58 | 21.2 | 297 | 1.00 |
| shadow | 16.0 | 54.7 | 1.10 | 3.56 | 22.1 | 242 | 1.07 |
| nature | 17.3 | 51.6 | 1.18 | 3.36 | 12.6 | 230 | 1.00 |
| arcane | 16.1 | 54.2 | 1.04 | 3.35 | 35.3 | 187 | 1.03 |

Starter kit (tri/line/circle, no upgrades), which is what floor 1 is played with:

| el | single | group | burst | EHP/30 s | composite |
|---|---|---|---|---|---|
| fire | 9.3 | 20.6 | 10.7 | 135 | 1.12 |
| ice | 5.6 | 11.8 | 7.6 | 218 | 0.91 |
| water | 6.6 | 12.4 | 9.1 | 192 | 0.95 |
| wind | 6.9 | 12.2 | 11.0 | 180 | 0.96 |
| earth | 6.6 | 14.6 | 9.1 | 235 | 1.06 |
| lightning | 7.6 | 14.8 | 8.4 | 155 | 0.98 |
| light | 5.6 | 10.4 | 7.6 | 245 | 0.91 |
| shadow | 6.4 | 14.2 | 8.2 | 204 | 0.99 |
| nature | 8.0 | 14.7 | 9.6 | 196 | 1.07 |
| arcane | 6.8 | 16.1 | 17.6 | 157 | 1.04 |

The identity shows in the shape of each row, not in the composite. Fire has the most damage and the least
survival. Light and earth are the reverse. Arcane has the highest burst (echo). Nature has the lowest burst
but grows in long fights. Wind has the best damage per ink.

## 4. Targets and results (asserted in validate.mjs)
| target | result |
|---|---|
| Composite within ±15 % of the mean (full kit and starter kit) | 0.91–1.07 full, 0.91–1.12 starter |
| Floor-1 basic dies to 2–3 good bolts (each element's tri, rule included) | basics have 16–28 HP; every element needs 2 or 3 |
| Floor-3 basic dies to 3–4 bolts upgraded twice (×1.5) | basics have 46–52 HP; every element needs 3 (nature 4) |
| Boss fight 60–120 s (mean), each element within 45–150 s | 83 / 96 / 111 s; slowest ice 131 s on floor 3, fastest fire 58 s on floor 1 |
| Never-dodge death on floor 1 in 25–40 s | 31.0 s |
| (own) floor 2 in 18–32 s, floor 3 in 14–28 s | 21.7 s, 15.2 s |

Boss time = boss HP / (single-target DPS of the floor kit × 0.6 uptime). Floor kits: F1 starter + zig, ×1.1;
F2 + vee, arrow, ×1.3; F3 all, ×1.5. Twists (fog, mirror, sequence windows) are part of the 40 % downtime.

Never-dodge death = 100 / (average incoming DPS per enemy, weighted by spawn weights, × enemies alive:
3 / 3.5 / 4). Per-enemy DPS = Σ dmg·hit chance / (cd + telegraph). Hit chances: melee/charge/slam .5,
shot/beam .6, spread .25 per bullet, bomber self-destruct .7 spread over a 10 s life.
Per-enemy DPS: F1 slime 1.20, bat 0.81, archer 1.24, wisp 0.98, shaman 0.83, bone knight 1.50.
F2 0.94–2.04 (candle golem). F3 1.29–2.86 (storm knight).

## 5. Difficulty design (why it is not boring)
- Every attack is telegraphed (≥ 0.7 s on floor 1, ≥ 0.5 s later), and dodging wins. A player who never dodges
  dies in about 30 s on floor 1 but clears a room in about 25–40 s, so ignoring telegraphs is a coin flip.
- Mixed rosters force spell choice. Bats and dashers punish slow bolts (use slash/chain). Archers and
  turrets punish standing still (wards and barriers block shots). Shamans and seraphs heal and summon (focus them).
  Splitters punish single-target play. Elites take 3–6 bolts, so use traps, fields and reactions.
- Ink at ~22 per cast against 14/s regen means a decent player meets a full or empty bar every 20–30 s.
  Cheap short runes (wind) or expensive big ones (fire spiral, arcane arrow) are real trade-offs.
- Bosses: crypt spider (360 HP) teaches fog in phase 2 at 65 %. Mirror librarian (660) flips runes from 60 %.
  Star eater (900) needs a 3-shape and then a 4-shape order to drop its shield for 6 s.

## 6. Tuning knobs for bot-sim retunes
| Symptom in sims | First knob | Second knob |
|---|---|---|
| Floor-1 clear < 70 % | `FLOORS[0].budget` −1 per room, `maxAlive` 5→4 | floor-1 attack `dmg` −1 |
| Full run > 45 % | floor-3 `budget` +2, `storm_knight`/`crystal_sentinel` weights up | boss hp +10 % |
| One element off by > 10 pts | its tri/line `dmg` ±1 (≈ ±8 % starter DPS) | rule params (e.g. fire `dmgPerHeat`) |
| Boss too long | boss `hp` (linear) | phase thresholds |
| Ink never limits | all base costs +2 | regen is GDD-fixed (14/s) |
| Fights feel samey | raise enemy speed of dashers/chargers | shorter `cd` with the same telegraph |
