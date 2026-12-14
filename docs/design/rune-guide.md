# 룬 그리기 안내 (Rune drawing guide)

Owner: input team. The recogniser is `src/js/input/recognizer.js`; the short Korean one-liners are
exported as `RUNE_GUIDE` from `src/js/input/templates.js`, so the UI can show them in the codex or tutorial.

Every rune is a single stroke. Unless a rune says otherwise, you can start at any point, draw in
either direction and at any rotation. Size works the same for every rune: the bounding box
diagonal must be at least 18 logical px, and bigger runes are stronger (the engine scales power by size).

| Rune | How to draw (EN) | 그리는 법 (KR) | `g.dir` |
|---|---|---|---|
| △ tri | A closed triangle. Start at any corner (a mid-edge start also works) and go either way. Come back to where you started. | 세 꼭짓점을 이어 닫힌 세모를 그려요. 아무 꼭짓점에서, 어느 방향으로든 시작해도 돼요. | start→end (≈ meaningless: closed) |
| — line | One straight stroke in any direction. Its chord / path ratio must be above 0.93. | 곧게 한 번 그어요. 방향이 곧 베는 방향이에요. | start→end = slash direction |
| ○ circle | A closed loop, CW or CCW, starting anywhere. A small gap or a small overshoot is fine. | 시작점으로 돌아오는 동그라미를 그려요. | start→end |
| Z zig | Three straight segments with two sharp, alternating turns: Z, mirrored Z, or N / И (a Z turned 90°). | Z처럼 세 번 꺾어 그려요 (거꾸로 된 Z, N 모양도 돼요). | start→end |
| V vee | Two arms of about **equal** length with one sharp turn. It can point any way (V, ^, <, >). Leave it open; closing it makes a triangle. | V처럼 두 팔의 길이를 비슷하게 꺾어 그려요. 어느 쪽을 향해도 돼요. | start→end |
| ↗ arrow | **Shaft, then a short flick back.** Draw a long straight shaft toward the target. At the tip, without lifting, flick back ~30–45° off the shaft for **¼–⅓ of the shaft length** (one barb, like ⇀). Either side works. | 쏠 방향으로 길게 그은 뒤, 끝에서 짧게 뒤로 꺾어 화살촉을 그려요 (몸통의 1/4~1/3 길이). | tail → tip (the shaft), not start→end |
| @ spiral | Coil at least 1.5 turns (2 is comfortable). Go inward or outward, CW or CCW. The radius must clearly grow or shrink; two turns on the same radius count as a circle. | 안에서 밖으로(또는 밖에서 안으로) 한 바퀴 반 이상 돌돌 말아요. | start→end |
| ☆ star | A five-point star (pentagram) in one stroke. Start at any point, go either way, and close it. | 다섯 꼭짓점 별을 한 번에 그려요. 시작점으로 돌아와 닫아요. | start→end |

## Confusable pairs and how the recogniser separates them
- **vee ↔ arrow**: arm-length ratio. Second arm / first arm ≥ ~0.55 reads as vee, ≤ ~0.55 as arrow.
  An arrow barb longer than about half the shaft becomes a V. Tell players to keep the barb short.
- **tri ↔ vee**: closure. A triangle must come back near its start (end gap < ~25% of the rune's size).
- **tri ↔ circle**: corners and polygon fit. A triangle has 3 straight sides. A circle has no sharp corner.
- **circle ↔ spiral**: a spiral needs ≥ 1.5 turns *and* a growing/shrinking radius.
- **line ↔ others**: anything with straightness > 0.93 is a line, checked before any other rune.
- Squares, figure-8s, C-arcs, S-curves and random scribbles are rejected (`모양이 애매해요`). The
  synthetic garbage set is ≥ 90% rejected.

## Quality
`perfect` / `good` / `faint` thresholds are per shape. They are calibrated so that careful drawings
from the synthetic corpus come out about 40% perfect, 45% good and 15% faint
(`node tests/input/report.js --calibrate --write`). A `fail` happens when the best score < 0.3
or the runner-up is within 85% of the best. Each fail carries a Korean reason:
- `모양이 애매해요`: no rune is clear enough.
- `너무 작아요`: bbox diagonal or path length < 18 px, or a still press ≥ 220 ms.
- `아직 배우지 않은 룬이에요`: recognised, but not in `setAllowed()`. `g.shape` is still set.
- `그림판이 가려졌어요`: the stroke started inside an ink-fog rect. No cast is made; poll() gets
  `{type:'blocked', x, y, reason}`.

## Mirror twist (boss 2, phase 2)
While `setMirror(true)` is on, the stroke is flipped horizontally around its own bounding-box centre
before recognition. The cast gesture carries the flipped `points/start/end/dir` and `mirrored: true`;
`center` is unchanged. Every rune is accepted in both chiralities (CW/CCW, mirrored Z, barb on
either side), so the *shape* is still recognised. What flips is the **aim**: a line drawn
left→right slashes right→left, and an arrow drawn pointing right fires left. To aim right,
the player draws the rune pointing left. Rune placement (`center`) does not move.
