// Recogniser tuning constants (fitted on the synthetic corpus in tests/input/corpus.js;
// re-run `node tests/input/report.js --calibrate` after changing templates or features).
export const PARAMS = Object.freeze({
  minSize: 18,        // bbox diagonal below this → '너무 작아요'
  lineMin: 0.93,      // chord / path above this → line
  angleScale: 0.9,    // template angular distance (rad) mapped to similarity 0
  cornerWin: 3,       // corner window (resampled points each side)
  cornerWide: 6,      // window for measuring a detected corner's angle
  trim: 2,            // resampled points ignored at each end for turning (finger hooks)
  polyTol: 0.12,      // Douglas–Peucker tolerance (× max bbox side) for the segment count
  cornerMin: 1.05,    // rad (~60°) windowed turn to count as a corner
  closedLo: 0.22,     // end gap / max bbox side: fully closed below
  closedHi: 0.42,     // … not closed above
  minScore: 0.3,      // below → fail
  margin: 0.85,       // second best above best × margin → ambiguous
});

/** [perfect, good] score thresholds per shape; below good (and ≥ minScore) is faint. */
export const QUALITY_T = Object.freeze({
  default: [0.85, 0.7],
  tri: [0.89, 0.81],
  line: [0.95, 0.86],
  circle: [0.91, 0.84],
  zig: [0.91, 0.86],
  vee: [0.91, 0.84],
  arrow: [0.93, 0.87],
  spiral: [0.79, 0.66],
  star: [0.80, 0.60],
});
