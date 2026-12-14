# 룬 캐스터 — Personality test (design team)

Data: `src/data/quiz.js`. Asserted by `tests/data/validate.mjs`.

## Rules
- 8 situational questions × 5 answers. Each answer gives +1 to two elements.
- **Each question's 5 answers cover all 10 elements exactly once.** So every element appears exactly
  8 times in total, and no question favours an element.
- Answers are written as plausible personality choices. The pairing comes from shared playstyle cues:
  fire 몰아붙임 · ice 정밀/침착 · water 유연/지원 · wind 속도/자유 · earth 수비/준비 · lightning 박자/순발력 ·
  light 보호/생존 · shadow 위험 감수 · nature 인내/성장 · arcane 꾀/변칙.
- Each answer has a `reason` phrase ending in "당신" (e.g. "문을 부수고 들어가는 당신"). The result screen
  quotes the reasons of the picked answers that scored the top element.

## Distribution proof (answer number 1–5 that scores each element)
| question | fire | ice | water | wind | earth | lightning | light | shadow | nature | arcane |
|---|---|---|---|---|---|---|---|---|---|---|
| door | 1 | 2 | 3 | 4 | 5 | 1 | 3 | 4 | 5 | 2 |
| ally | 2 | 4 | 4 | 2 | 3 | 5 | 3 | 5 | 1 | 1 |
| book | 3 | 1 | 5 | 2 | 4 | 2 | 4 | 3 | 1 | 5 |
| chest | 2 | 3 | 4 | 4 | 2 | 1 | 3 | 5 | 1 | 5 |
| holiday | 1 | 2 | 5 | 3 | 4 | 4 | 1 | 2 | 5 | 3 |
| foe | 3 | 2 | 5 | 1 | 5 | 2 | 1 | 4 | 4 | 3 |
| role | 1 | 4 | 5 | 1 | 4 | 3 | 2 | 5 | 2 | 3 |
| scene | 3 | 3 | 1 | 5 | 5 | 1 | 2 | 4 | 4 | 2 |
| **total** | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 | 8 |

Partners vary from question to question (fire pairs with lightning, wind, shadow, earth, light, arcane
and ice). Only fire+wind and shadow+nature repeat. Answering for one element always scores 8, and its
partners score at most 2.

## API
```js
import { QUESTIONS, scoreQuiz, tieBreak } from './data/quiz.js';   // also on DATA
QUESTIONS[i] = { id, q, answers: [{ text, el: [e1, e2], reason }] × 5 }
scoreQuiz(picks /* answer index per question */, tbEl? /* el chosen in the tie-break */)
  → { scores: {el: n}, ranking: [{el, score}] (10, desc), ranked: [el], top, runnerUp,
      tie: boolean, tied: [el, el] | null, reasons: [string] }
tieBreak(e1, e2) → { id: 'tie', q, answers: [{ text, el: [e1], reason }, { text, el: [e2], reason }] }
```
Flow: if `tie`, show `tieBreak(...tied)`, then call `scoreQuiz(picks, answer.el[0])`. Ties below first
place are broken by `ELEMENTS` order (deterministic). A three-way tie for first is resolved between the
first two in that order.
