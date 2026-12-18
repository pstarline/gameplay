# 룬 그리기 안내 (Rune drawing guide)

Owner: input team. The recogniser is `src/js/input/recognizer.js`. The short Korean one-liners are
exported as `RUNE_GUIDE` from `src/js/input/templates.js`. `shapePath(shape, {})` gives each rune's
guide path in unit coordinates (inside [-1, 1], y down). Oriented runes run in the direction the
player draws them. The UI uses these for the codex, the tutorial, the guide animation and the
calligraphic morph target.

Rune set v2.1 (playtest): the △ attack became an upward **flick**. The ↑ arrow became the **창 인장**
(spear). The Z became the **번개 인장 ϟ** (a vertical lightning bolt).

Every rune is one stroke. Runes come in two groups:
- **Core four** (`START_SHAPES`): flick, line, circle and vee. They are quick and forgiving.
- **Sigils**: spear, zig, spiral and star. They are drawn less often and can be more elaborate.

Rotation:
- Circle, vee, spiral and star can start anywhere and go either way, at any rotation.
- Flick and line are judged by their direction.
- Spear and zig must be roughly upright: templates may rotate only ±35°.

Size makes a rune stronger (the engine scales power by size). Minimum sizes:
- flick: 12 logical px (path and bbox diagonal)
- every other rune: a bbox diagonal of 18 px

| Rune | How to draw (EN) | 그리는 법 (KR) | `g.dir` |
|---|---|---|---|
| ↑ flick (불씨 튕기기, attack) | A short, quick, roughly straight stroke **upward**, anywhere in the pad. Within ±50° of straight up. 14–40 px in 0.1–0.2 s is plenty. A slight curve or a release hook is fine. | 아래에서 위로 짧고 빠르게 휙 튕겨요. 어디서 시작해도 되고, 조금 기울거나 휘어도 돼요. | start→end (throw direction) |
| — line (가르기, interrupt) | A straight stroke within ±35° of horizontal, either way. | 가로로 곧게 한 번 그어요. 왼쪽·오른쪽 어느 방향이든 되고, 방향이 곧 베는 방향이에요. | start→end = slash direction |
| ○ circle (수호 고리, ward) | A closed loop, CW or CCW, starting anywhere. A small gap or a small overshoot is fine. | 시작점으로 돌아오는 동그라미를 그려요. | start→end |
| V vee (거울 매듭, reflect) | Two arms of about **equal** length with one turn. It can point any way (V, ^, <, >). Leave it open. | V처럼 두 팔의 길이를 비슷하게 꺾어 그려요. 어느 쪽을 향해도 돼요. | start→end |
| ᚹ spear (창 인장, guard break) | **Stem up, then a small loop at the top.** Draw the stem from the bottom up. Without lifting, draw one small loop either way: a P-shaped bowl to either side, or a ring sitting on top. Stem ≈ 1–2× the loop's width. | 아래에서 위로 창대를 그은 뒤, 꼭대기에서 떼지 말고 작은 고리를 한 바퀴 그려요 (P 모양). | tail → spear head (the stem) |
| ϟ zig (번개 인장, burst) | A lightning bolt **top → bottom** with 2–3 sharp turns, taller than wide. Either draw ↙ → ↙ (step across in the middle) or a vertical zigzag ↘↙↘↙. Mirrored is fine. | 위에서 아래로 번개(ϟ)를 그려요. 날카롭게 두세 번 꺾고, 옆보다 위아래로 길게. | start→end |
| @ spiral (소용돌이 인장, curse) | Coil at least 1.5 turns (2 is comfortable). Go inward or outward, CW or CCW. The radius must clearly grow or shrink; two turns on the same radius count as a circle. | 안에서 밖으로(또는 밖에서 안으로) 한 바퀴 반 이상 돌돌 말아요. | start→end |
| ☆ star (별의 인장, ult) | A five-point star (pentagram) in one stroke. Start at any point, go either way, and close it. | 다섯 꼭짓점 별을 한 번에 그려요. 시작점으로 돌아와 닫아요. | start→end |

## Straight strokes: flick, line or neither
A stroke whose chord / path ratio is above 0.93 is **straight**. It is judged by its direction before
any template matching. The direction is the elevation of the chord above the horizontal, from
−90° (down) to +90° (up). Left and right count the same.
- Elevation ≥ 40° (within ±50° of straight up) → **flick**.
- |elevation| ≤ 35° → **line**.
- Elevation ≤ −40° (clearly downward) → fizzle `위로 튕기세요`.
- The 35°–40° gaps are split at exactly ±37.5° (`PARAMS.splitElev`), so the result is always
  deterministic.

The coarse straightness samples are at least 4 px apart, so touch jitter on a 15-px flick does not
read as curvature.

A slightly bowed stroke still counts as a weaker flick or line (score just above the fail line, so
usually `faint`). Bowed means:
- straightness 0.82–0.93,
- bulge ≤ 18% of the chord,
- no backtracking.

Flick quality:
- `perfect`: straight and within ~15° of vertical.
- `good`, then `faint`: as the stroke curves or tilts toward 50°.

## Confusable pairs and how the recogniser separates them
- **flick ↔ spear**: a flick has no loop. The straight-stroke rule fires first, so the stem of a
  spear previews as flick until the loop starts. The final cast is a spear.
- **spear ↔ circle**: the spear starts at the bottom of its bbox, far from where it ends
  (end gap > ~0.3 of its size). Its loop is on top. A circle comes back to its start.
- **spear ↔ spiral**: a spear turns about one loop (≈ 2π). A spiral turns ≥ 1.5 loops and its radius
  grows or shrinks from the centre.
- **zig ↔ vee**: a ϟ has 2–3 sharp turns of alternating sign. A V has one bend.
- **zig ↔ line / down stroke**: a ϟ must be taller than wide, go downward overall and have ≥ 2
  turns. A straight downward stroke is a `위로 튕기세요` fizzle.
- **vee ↔ bowed flick / line**: a V bends sharply, or bulges > ~20% off its chord, and both arms
  are straight. A gentle curve is a bowed flick or line. A C-shaped arc (bent arms) is rejected.
- **circle ↔ spiral**: a spiral needs ≥ 1.5 turns *and* a growing/shrinking radius.
- **Rejected as `모양이 애매해요`**: figure-8s, S-curves, C-arcs, zigzag hatching and random
  scribbles. Downward strokes fizzle with `위로 튕기세요`. Squares are the most common garbage
  false positive (read as circles).

## Accuracy (synthetic corpus, `node tests/input/report.js --seed 777`)
The corpus (`tests/input/corpus.js`) is seeded and has 300 samples per rune plus 300 garbage. Its
hands vary in:
- jitter and tremor,
- low-frequency wobble,
- speed,
- 60 or 120 Hz sampling,
- size (30–110 px; flicks 14–70 px drawn in 0.08–0.25 s),
- small rotation (sigils ±12–20°, flick ±30–42°, line ±25–32°),
- sloppy closure and proportions (30% of samples).

Seed 1234 is for tuning. Seeds 777 and 4242 are held out. On held-out seed 777:

| | flick | line | circle | zig | vee | spear | spiral | star | overall |
|---|---|---|---|---|---|---|---|---|---|
| accuracy | 99.7% | 99.7% | 99.3% | 98.3% | 99.7% | 99.3% | 100% | 100% | 99.5% |

On seed 777:
- The worst pairwise confusion is 0.3% (line→vee).
- 92% of garbage is rejected.
- Recognition takes about 0.1 ms per stroke in node.

`tests/input/recognizer.test.js` enforces these targets on seeds 1234, 777 and 4242:
- overall ≥ 97%,
- each core rune ≥ 98%,
- each rune ≥ 95%,
- worst confusion ≤ 1.5%,
- garbage ≥ 80% rejected,
- < 0.5 ms per stroke.

## Quality
`perfect` / `good` / `faint` thresholds are per shape. They are calibrated so that careful drawings
from the synthetic corpus come out about 40% perfect, 45% good and 15% faint
(`node tests/input/report.js --calibrate --write`). A `fail` happens when the best score < 0.3,
or when the runner-up is within 85% of the best. Each fail carries a Korean reason:
- `모양이 애매해요`: no rune is clear enough.
- `너무 작아요`: the stroke is below the minimum size (see above), or it is a still press ≥ 250 ms.
- `위로 튕기세요`: a straight stroke going down (flicks go up).
- `아직 배우지 않은 룬이에요`: the rune was recognised but is not in `setAllowed()`. `g.shape` is
  still set.
- `그림판이 가려졌어요`: the stroke started inside an ink-fog rect. No cast is made. poll() gets
  `{type:'blocked', x, y, reason}`.

## Mirror twist (boss 2, phase 2)
While `setMirror(true)` is on, the stroke is flipped horizontally around its own bounding-box centre
before recognition. The cast gesture carries:
- the flipped `points`, `start`, `end` and `dir`,
- `mirrored: true`,
- an unchanged `center`.

Every rune is accepted in both chiralities: CW/CCW, a mirrored ϟ, a spear loop on either side.
Up stays up, so the *shape* is still recognised. What flips is the **aim**:
- a line drawn left→right slashes right→left,
- a flick leaning right is thrown leaning left.

Rune placement (`center`) does not move.
