// Recogniser tuning constants (fitted on the synthetic corpus in tests/input/corpus.js;
// re-run `node tests/input/report.js --calibrate` after changing templates or features).
export const PARAMS = Object.freeze({
  minSize: 18,        // bbox diagonal below this → '너무 작아요' (every rune but flick)
  minFlick: 12,       // flick: path and bbox diagonal below this → '너무 작아요'
  splitElev: 37.5,    // straight stroke elevation (deg): ≥ up → flick, ≤ −down → '위로 튕기세요', else line
  flickTiltFree: 12,  // flick: tilt from vertical (deg) with no quality cost …
  flickTiltCost: 0.3, // … rising to this score cost at 50° tilt
  bowMin: 0.82,       // a stroke this straight (< lineMin) …
  bowDev: 0.18,       // … bulging at most this far from its chord (× chord) is a weaker flick / line
  lineMin: 0.93,      // chord / path above this → straight (flick / line / down)
  straightStep: 4,    // px between straightness samples on short strokes (jitter robustness)
  angleScale: 0.9,    // template angular distance (rad) mapped to similarity 0
  angleScaleBy: { star: 1.3 }, // shapes whose structure gates are decisive tolerate looser fits
  cornerWin: 3,       // corner window (resampled points each side)
  cornerWide: 6,      // window for measuring a detected corner's angle
  trim: 2,            // resampled points ignored at each end for turning (finger hooks)
  polyTol: 0.12,      // Douglas–Peucker tolerance (× max bbox side) for the segment count
  turnSmooth: 4,      // extra smoothing passes before summing the signed turning
  cornerMin: 1.05,    // rad (~60°) windowed turn to count as a corner
  closedLo: 0.22,     // end gap / max bbox side: fully closed below
  closedHi: 0.42,     // … not closed above
  minScore: 0.3,      // below → fail
  margin: 0.85,       // second best above best × margin → ambiguous
});

/** [perfect, good] score thresholds per shape; below good (and ≥ minScore) is faint. */
export const QUALITY_T = Object.freeze({
  default: [0.85, 0.7],
  flick: [0.92, 0.82],
  line: [0.95, 0.88],
  circle: [0.91, 0.85],
  zig: [0.86, 0.71],
  vee: [0.90, 0.84],
  spear: [0.85, 0.77],
  spiral: [0.79, 0.64],
  star: [0.85, 0.72],
});
