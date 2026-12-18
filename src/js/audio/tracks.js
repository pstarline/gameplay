// 룬 캐스터 original score. Notation: see score.js. All pieces are original compositions for this game.
//
// layers: intensity threshold at which each part fades in (0 = always). Floor tracks start sparse and
// gain drums → arpeggio → counter-melody → string ostinato as the duel heats up (low HP, boss phase 2).
// drums: pattern per level (1 light, 2 full), 16 steps per 4/4 bar (12 for 3/4). x hit, X accent, o ghost.
//   k kick, s snare, h hat, o open hat, r rim, t taiko, m tom, p clap.

const FLOOR = { pad: 0, bass: 0, lead: 0.12, drums: 0.25, arp: 0.42, counter: 0.68, tension: 0.84 };
const BOSS = { pad: 0, bass: 0, lead: 0, drums: 0, arp: 0.2, counter: 0.55, tension: 0.7 };
const CALM = { pad: 0, bass: 0, lead: 0, arp: 0.3, drums: 0.45, counter: 0.8, tension: 2 };

const FILL = { s: '........x.x.xxXX', m: '............x.x.' };
const FILL3 = { s: '......x.x.xX', m: '........x.x.' };

export const TRACKS = {
  // 룬의 서약 — title: a music-box invitation over a soft pad. A harmonic minor, 84 bpm.
  title: {
    bpm: 84, root: 57, scale: 'harm', inst: { lead: 'musicbox', counter: 'flute', bass: 'bassTri', pad: 'pad', arp: 'arpTri' },
    bass: 'root', arp: 'broken8', layers: CALM, reverb: 0.55, delay: 0.25, drumLevel: 1,
    drums: { 1: { k: 'x.......x.......', r: '....x.......x..o' }, 2: { k: 'x.......x.......', s: '....o.......x...', h: '..x...x...x...x.' } },
    sections: {
      A: { chords: 'i VI III VII i iv V V',
        mel: "5, 1 2 3 - 2 1 - | 3 - 2 1 6, - - . | 5, 1 3 5 - 4 3 - | 2 - b7, 2 4 - 3 2 | 1 - 3 5 1' - 7 5 | 4 - 6 4 3 - 2 1 | 7, 1 2 3 2 - 7, - | 5, - - - - . 7, ." },
      B: { chords: 'VI VII III VI iv V i i',
        mel: "1' - b7 6 5 - 3 - | 2 3 4 - 5 - 4 3 | 3 - 5 1' 3' - 2' 1' | 1' - 6 - 3 - 4 5 | 6 - 4 - 6 1' 2' - | 7 - 5 - 7 2' 4' - | 3' 2' 1' 7 1' - 5 - | 1' - - - - - . ." },
    },
    form: ['A', 'B', 'A~', 'B~'],
  },

  // 지하 묘지 — crypt (floor 1): organ and a lonely pulse lead; patient, damp, ominous. D harmonic minor, 96 bpm.
  crypt: {
    bpm: 96, root: 50, scale: 'harm', inst: { lead: 'pulse25', counter: 'bell', bass: 'bassTri', pad: 'organ', arp: 'arpPulse' },
    bass: 'pulse8', arp: 'up16', layers: FLOOR, reverb: 0.6, delay: 0.3,
    drums: { 1: { k: 'x.......x.......', r: '....x.......x...' }, 2: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.xo' } },
    sections: {
      A: { chords: 'i i VI VI iv iv V V',
        mel: "1 - - 3 2 - 1 - | 7, - 1 - 5, - - . | 6, - 1 3 5 - 4 3 | 4 - 3 - 1 - - . | 4 - - 6 5 - 4 - | 3 - 4 - 6 - 1' - | 7 - 1' - 7 6 5 - | 5 - - - . . . ." },
      B: { chords: 'VI III VII i iv VI V V',
        mel: "1' - 6 - 4 - 6 - | 5 - 3 - 1 - 3 5 | b7 - 2' - b7 - 5 - | 1' - - - 5 - 3 - | 6 - 5 - 4 - 6 - | 1' - 6 - 1' 3' 2' 1' | 7 - 5 - 7 - 2' - | 5 - - - 7 - - ." },
    },
    form: ['A', 'B', 'A~', 'B~'],
  },

  // 금서고 — library (floor 2): a sly harpsichord waltz; the books are watching. E harmonic minor, 3/4, 156 bpm.
  library: {
    bpm: 156, meter: 3, root: 52, scale: 'harm', inst: { lead: 'flute', counter: 'pulse12', bass: 'bassPulse', pad: 'reedPad', arp: 'harpsi' },
    bass: 'waltz', arp: 'waltz', layers: FLOOR, reverb: 0.45, delay: 0.2,
    drums: { 1: { k: 'x...........', r: '....x...x...' }, 2: { k: 'x.....x.....', s: '....x...x...', h: 'x.x.x.x.x.x.' } },
    sections: {
      A: { chords: 'i i iv iv VII VII III III VI VI iv iv V V i V',
        mel: "5 - 3 - 1 - | 2 - 3 - 4 - | 6 - - - 5 4 | 3 - 1 - 3 - | 2 - 4 - b7, - | 1' - b7 - 4 - | 5 - 3 - 5 6 | 5 - - - . . | 6 - 1' - 3' - | 2' 1' 6 - 5 - | 4 - 6 - 1' - | 1' - 6 - 4 - | 7 - 2' - 4' - | 3' 2' 1' - 7 - | 1' - 5 - 3 - | 2 - 4 - 7, -" },
      B: { chords: 'III III VII VII VI VI V V III III VII VII iv V i i',
        mel: "3' - 2' 1' b7 - | 1' - 5 - 3 - | 2' - 1' - b7 - | 4 - - - . . | 1' - 6 - 3 - | 6 - 5 - 4 - | 7, - 2 - 4 - | 7 - - - . . | 5 - 3' - 2' 1' | 5 - - - 3 - | 4 - 2' - 1' b7 | 4 - - - 2 - | 1' - 6 - 4 - | 7 - 2' - 4' - | 3' - 2' - 7 - | 1' - - - . ." },
    },
    form: ['A', 'B', 'A~', 'B~'], fill: FILL3,
  },

  // 폭풍의 탑 — tower (floor 3): driving bass, saw lead, storm in the rafters. B harmonic minor, 120 bpm.
  tower: {
    bpm: 120, root: 47, scale: 'harm', inst: { lead: 'sawLead', counter: 'square', bass: 'bassSaw', pad: 'pad', arp: 'arpPulse' },
    bass: 'drive8', arp: 'wide16', layers: FLOOR, reverb: 0.4, delay: 0.3,
    drums: { 1: { k: 'x...x...x...x...', h: '..x...x...x...x.' }, 2: { k: 'x...x...x..xx...', s: '....x.......x...', h: 'xxXxxxXxxxXxxxXx' } },
    sections: {
      A: { chords: 'i VI III VII i VI iv V',
        mel: "1 5 1' - 2' - 3' - | 3' - 1' - 6 - 1' - | 5 - 3 - 5 - b7 - | b7 - 4 - 2' - 1' b7 | 1' - - 3' 2' 1' 5 - | 6 - 1' - 3' - 1' - | 4' - 3' 1' 6 - 4 - | 5 - 7 - 2' - 7 - " },
      B: { chords: 'VI VII i i VI VII V V',
        mel: "6 - 5 - 6 - 1' - | b7 - 1' - 2' - 4' - | 5' - 3' - 1' - 3' - | 2' 3' 2' 1' 5 - - - | 6 - 1' - 3' 2' 1' 6 | b7 - 2' - 4' 3' 2' b7 | 7 - 5 - 7 - 2' - | 5 - - - - - 7 -" },
    },
    form: ['A', 'B', 'A~', 'B~'],
  },

  // 묘지기 거미 — boss 1: phrygian riffs, skittering hats; phase 2 frenzies and climbs a semitone. C, 132 bpm.
  boss1: {
    bpm: 132, root: 48, scale: 'harm', inst: { lead: 'square', counter: 'pulse12', bass: 'bassSaw', pad: 'organ', arp: 'arpPulse' },
    bass: 'gallop', arp: 'up16', layers: BOSS, reverb: 0.4, delay: 0.25,
    drums: { 1: { k: 'x..x..x.x..x..x.', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' }, 2: { k: 'x.xxx.x.x.xxx.x.', s: '....x.......x..x', h: 'xxXxxxXxxxXxxxXx', t: 'x.......x.......' } },
    sections: {
      A: { chords: 'i bII i bII iv V i V',
        mel: "1' - 7 1' 5 - - - | b2' - 1' b2' 6 - - - | 3' - 2' 1' 7 1' 2' 3' | 4' - 3' b2' 1' - 7 - | 4 - 6 - 1' - 6 - | 7 - 2' - 4' - 2' - | 3' - 1' - 5 - 3 - | 7, - 2 - 5 - 7 -" },
      C: { chords: 'i i bII bII VI VI V V',
        mel: "5' - 3' - 1' - 3' 5' | 6' - 5' - 3' - - - | 4' - b2' - 6 - b2' 4' | 6' - 4' - b2' - - - | 1' - 6 - 3 - 6 1' | 3' - 1' - 6 - - - | 7 - 2' - 4' - 5' 4' | 2' - 7 - 5 - 7 -" },
    },
    form: ['A', 'A~'], phase2: { form: ['C', 'A+1', 'C~', 'A~+1'], bpm: 140 },
  },

  // 거울 사서 — boss 2: harpsichord stabs; in phase 2 the melody is mirrored, like your runes. F# harmonic minor, 138 bpm.
  boss2: {
    bpm: 138, root: 54, scale: 'harm', inst: { lead: 'harpsi', counter: 'flute', bass: 'bassPulse', pad: 'reedPad', arp: 'harpsi' },
    bass: 'drive8', arp: 'broken16', layers: BOSS, reverb: 0.5, delay: 0.3,
    drums: { 1: { k: 'x.......x.x.....', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' }, 2: { k: 'x..x..x.x.x..x..', p: '....x.......x...', h: 'xxXxxxXxxxXxxxXx' } },
    sections: {
      A: { chords: 'i iv VII III VI iio V V',
        mel: "1' - 3' - 5' - 3' 1' | 4' - 6' - 4' 3' 2' - | b7 - 2' - 4' - 2' - | 3' - 5' - 3' - 1' - | 6 - 1' - 3' - 1' - | 2' - 4' - 6' - 4' - | 5 - 7 - 2' - 5' - | 2' - 7 - 5 - 7, -" },
      B: { chords: 'VI VI VII VII i i V V',
        mel: "1' - - 6 1' 3' 2' 1' | 6 - - - 3 - 4 - | 2' - - b7 2' 4' 5' 4' | 2' - - - b7 - - - | 1' - 5 - 3 - 5 - | 1' - 3' - 5' - 3' - | 2' - 7 - 5 - 7 - | 2' - 5' - 4' - 2' -" },
    },
    form: ['A', 'B', 'A~', 'B~'], phase2: { form: ['A!', 'B!', 'A~!', 'B~!'], bpm: 146 },
  },

  // 별을 삼킨 자 — boss 3: choir and taiko, cosmic dread; phase 2 lifts a semitone and pushes. D harmonic minor, 148 bpm.
  boss3: {
    bpm: 148, root: 50, scale: 'harm', inst: { lead: 'brass', counter: 'sawLead', bass: 'bassSaw', pad: 'choir', arp: 'arpPulse' },
    bass: 'drive16', arp: 'wide16', layers: BOSS, reverb: 0.55, delay: 0.3,
    drums: { 1: { k: 'x.....x.x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.', t: 'x...............' }, 2: { k: 'x.x...x.x.x...xx', s: '....X.......X...', h: 'xxXxxxXxxxXxxxXx', t: 'x.....x.x.......' } },
    sections: {
      A: { chords: 'i i bII bII VI VI V V',
        mel: "5 - 1' - 2' - 3' - | 2' - 1' - 5 - - - | b2' - 6 - 4 - 6 - | b2' 1' 7 1' b2' - - - | 6 - 1' - 3' - 4' 3' | 1' - - - 6 - 1' 3' | 5' - 2' - 7 - 2' - | 4' - 3' - 2' - 7 - " },
      B: { chords: 'VI VII i i VI VII V V',
        mel: "3' - - - 1' - 6 - | 4' - - - 2' - b7 - | 1' - 3' - 5' - - - | 5' - 4' - 3' - 1' - | 6' - - - 4' - 3' - | 4' - 2' - b7 - 2' - | 5' - 7 - 2' - 5' - | 5' - - - 2' - 7 -" },
    },
    form: ['A', 'B', 'A~', 'B~'], phase2: { form: ['B+1', 'A+1', 'B~+1', 'A~+1'], bpm: 156 },
  },

  // 승리 — victory (results): a bright march. C major, 112 bpm.
  victory: {
    bpm: 112, root: 48, leadOct: 24, scale: 'major', inst: { lead: 'brass', counter: 'pulse25', bass: 'bassTri', pad: 'pad', arp: 'arpPulse' },
    bass: 'pulse8', arp: 'up16', layers: CALM, intensity: 0.7, reverb: 0.4, delay: 0.2,
    drums: { 1: { k: 'x...x...x...x...', s: '....x.......x.xx', h: 'x.x.x.x.x.x.x.x.' }, 2: { k: 'x...x...x...x...', s: '....x.......x.xx', h: 'x.x.x.x.x.x.x.x.' } },
    sections: {
      A: { chords: 'I V vi IV I V IV V',
        mel: "5, - 1 - 3 - 5 - | 7, - 2 - 5 - 4 - | 3 - 1 - 6, - 3 - | 4 - 6 - 1' - 6 - | 5 - - 3 1' - 5 - | 4 - 2 - 7, - 2 - | 6 - 5 - 4 - 6 - | 5 - - - 7 - 2' -" },
      B: { chords: 'vi IV I V vi IV V V',
        mel: "6, - 1 - 3 - 6 - | 1' - 6 - 4 - 6 - | 5 - 3 - 5 - 1' - | 7 - 5 - 2' - - - | 1' - 7 - 6 - 3 - | 4 - 6 - 1' - 4' - | 2' - 7 - 5 - 7 - | 2' - - - 5 - 7 -" },
    },
    form: ['A', 'B', 'A~', 'B~'],
  },

  // 패배 — defeat (results): slow, sparse, gentle. A minor, 66 bpm.
  defeat: {
    bpm: 66, root: 57, scale: 'harm', inst: { lead: 'musicbox', counter: 'flute', bass: 'bassTri', pad: 'pad', arp: 'arpTri' },
    bass: 'root', arp: 'broken8', layers: { pad: 0, bass: 0, lead: 0, arp: 0.6, drums: 2, counter: 2, tension: 2 }, intensity: 0.4, reverb: 0.7, delay: 0.3,
    drums: {},
    sections: {
      A: { chords: 'i VI iv V i VI iv V',
        mel: "1' - - - 7 - 5 - | 6 - - - 1' - 6 - | 4 - - - 3 - 2 - | 7, - - - - - . . | 3 - - - 2 - 1 - | 1 - - - 6, - 1 - | 6, - - - 4, - - - | 5, - - - - - . ." },
    },
    form: ['A', 'A~'],
  },

  // 첫 수업 — tutorial: light and friendly, flute over plucks. F major, 100 bpm.
  tutorial: {
    bpm: 100, root: 53, scale: 'major', inst: { lead: 'flute', counter: 'musicbox', bass: 'bassTri', pad: 'reedPad', arp: 'pluck' },
    bass: 'walk', arp: 'broken8', layers: CALM, intensity: 0.55, reverb: 0.35, delay: 0.15,
    drums: { 1: { k: 'x.......x.......', r: '....x.......x...', h: '..x...x...x...x.' }, 2: { k: 'x.......x.......', s: '....x.......x...', h: 'x.x.x.x.x.x.x.x.' } },
    sections: {
      A: { chords: 'I vi IV V I vi ii V',
        mel: "3 - 5 - 1' - 5 - | 6 - 1' - 6 - 3 - | 4 - 6 - 1' - 6 - | 5 - 7 - 2' - 5 - | 3' - 2' - 1' - 5 - | 6 - 1' - 3' - 1' - | 2' - 1' - 6 - 4 - | 5 - - - . . . ." },
      B: { chords: 'IV V iii vi IV V I I',
        mel: "6 - 4 - 6 1' 2' - | 2' - 1' - 7 - 5 - | 7 - 5 - 3 - 5 - | 6 - - - 1' - 3' - | 4' - 2' - 1' - 6 - | 5 - 7 - 2' - 4' - | 3' - - 2' 1' - 5 - | 1' - - - . . . ." },
    },
    form: ['A', 'B', 'A~', 'B~'],
  },
};

/** Legacy / alias keys → track ids. */
export const ALIAS = { floor1: 'crypt', floor2: 'library', floor3: 'tower', boss: 'boss1', menu: 'title', result: 'victory' };
export const TRACK_IDS = Object.freeze(Object.keys(TRACKS));
export const DEFAULT_FILL = FILL;
