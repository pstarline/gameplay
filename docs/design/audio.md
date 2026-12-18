# 룬 캐스터 — Sound design (M2)

All audio is synthesised at runtime with WebAudio. There are no audio files, and the music is an original score
(`src/js/audio/tracks.js`). The aesthetic is chiptune voices (pulse, triangle) for identity, with organ, pad,
choir and harpsichord colours for dark fantasy, all in one shared room reverb.

## Modules (`src/js/audio/`)
| File | Role |
|---|---|
| `index.js` | Facade `createAudio(settings)`: unlock, visibility, volumes, ducking, music/ambience routing, haptics |
| `bind.js` | `bindGame`: duel events → cues, duel track/ambience, intensity from HP, boss phase |
| `mixer.js` | Bus graph, limiter, soft clip, duck, SFX voice manager (polyphony cap, stealing) |
| `synth.js` | Primitives (`tone`, `hiss`, `ring`, `arp`), pulse/organ/choir waves, noise, reverb IR; self-cleaning notes |
| `music.js` | Lookahead 16th-note sequencer, layers, intensity, phase 2, crossfades |
| `score.js` / `tracks.js` | Score notation + compiler / the compositions |
| `instruments.js` | Music instruments and drum kit |
| `sfx.js` / `cast.js` / `stingers.js` | Cue table / role × element casts / musical stingers |
| `ambience.js` | Floor ambience beds and one-shots |

## Music
| Track | Piece | Key, tempo | Character |
|---|---|---|---|
| title | 룬의 서약 | A harm. minor, 84 | music box over a soft pad |
| crypt | 지하 묘지 | D harm. minor, 96 | organ, lonely pulse lead, rim clicks |
| library | 금서고 | E harm. minor, 3/4, 156 | sly harpsichord waltz, flute lead |
| tower | 폭풍의 탑 | B harm. minor, 120 | driving saw bass and lead |
| boss1 | 묘지기 거미 | C, 132 → 140 | phrygian riffs, gallop bass; phase 2: frenzy section, climbs a semitone |
| boss2 | 거울 사서 | F# harm. minor, 138 → 146 | harpsichord stabs; phase 2: the melody is **mirrored** (inverted), like the player's runes |
| boss3 | 별을 삼킨 자 | D harm. minor, 148 → 156 | brass, choir, taiko; phase 2 lifts a semitone |
| victory / defeat | 승리 / 패배 | C major 112 / A minor 66 | results screens |
| tutorial | 첫 수업 | F major, 100 | light flute and plucks |

Each track has 30–60 s of material (A + B sections) and loops with varied repeats (`A~`: turn ornaments,
octave lifts, dropped notes), drum fills on section ends and crashes on re-entry.

**Adaptive layers.** Each part (pad, bass, lead, counter, arp, drums, tension) has its own gain. Intensity (0..1)
fades layers in past per-track thresholds: floor tracks start as pad + bass, then add lead, drums, arpeggio,
a counter-melody a third below, and a string ostinato. Drums move from the light to the full pattern.
`bindGame` sets intensity from the duel: 0.32 for a normal duel, rising with the duel index; 0.55 for a boss;
up to +0.45 at low player HP; +0.1 when the enemy is under 25%; at least 0.8 in boss phase 2.
Phase 2 switches the form at the next bar line, with a fill and a crash.

Legacy keys still work: `floor1/2/3` → crypt/library/tower, `boss` → boss1. While a game is bound, any
floor/boss key a scene asks for is replaced by the duel's own track (the floor theme, `boss{floor}`, or tutorial).

## SFX
- **Casts:** a role gesture × an element timbre and signature. The 8 roles are attack (launch whoosh), ward (low swell + shield ring),
  reflect (fifth ping), interrupt (slice), break (pierce + thud + crack), burst (4 rapid hits), curse (detuned descent),
  and ult (chord swell → boom). The 10 element signatures are fire crackle, ice chime, water bubbles, wind whistle,
  earth thud, lightning zap, light shimmer, shadow whisper, nature chirp and arcane warble.
  A perfect-quality cast adds a sparkle; a faint one plays at 60%.
- **Telegraphs** per move kind: strike swoosh, heavy rumble, missile charge (rising whine), volley blips,
  channel drone, guard clank, curse whisper.
- **Outcomes:** parry (bright inharmonic ring), perfect reflect (ring + sparkle + sub), interrupt, guard break
  (glass shatter), hurt, block, wrong rune (dissonant buzz), fizzle (smoke puff), feint, stagger, status cues.
- **Meta:** boss intro sting, floor clear, run victory fanfare, defeat, reward appears / pick, rarity reveal
  (common chime, rare arpeggio, epic riser + chord), achievement jingle, tutorial step, UI tap/back/select/toggle, stamp.

## Mix
`voices → sfxBus`, and `music → duck → musicBus`, `ambience → duck → ambBus`. Each bus sends post-fader to one reverb,
and everything goes to `master (0.85) → compressor-limiter (−10 dB, 20:1, 3 ms) → tanh soft clip → out`.
- Bus ceilings: sfx 0.9, music 0.55, ambience 0.35. Sliders use a squared curve. Ambience follows the SFX slider,
  so players who mute the music for their own playlist keep the room.
- Every envelope peak is capped at 0.6 (`GMAX`).
- **Ducking:** big moments dip music + ambience. Depth by event: boss intro and floor clear 0.2, victory/defeat
  0.12, achievement 0.45, epic reveal 0.35, ult 0.35, perfect reflect / parry 0.55–0.6.
- **Polyphony:** 18 SFX voices. Per-cue caps (hit 3, telegraph 2, cast 4, …) and per-cue rate limits apply.
  A new cue steals the oldest voice of lower or equal priority with a 25 ms fade.
- **Leaks:** every note disconnects its nodes when its sources end. Stale voices are reaped even if `ended` never fires.
- **Measured** in Chromium (OfflineAudioContext, full volume): every track peaks ≤ 0.83. A dense SFX burst over
  intense music peaks 0.93, so it never clips.

## Platform
- Unlocks on the first pointerdown/keydown/touchend and plays a 1-sample buffer for iOS.
  The listeners stay so a tap recovers an iOS `interrupted` session.
- Sets `navigator.audioSession.type = 'ambient'`: respects the ring/silent switch and mixes with other apps'
  audio, as mobile games usually do.
- Suspends the context while the page is hidden (`visibilitychange`), resumes on return and `pageshow`.
  The sequencer skips the gap instead of flooding.

## Tests
`node --test tests/audio/*.test.mjs` runs with a fake AudioContext (`tests/audio/fake.mjs`). It checks:
- score integrity and loop lengths;
- every track and phase starts and stops without leaks;
- intensity layers;
- every cue variant (240 casts, all telegraphs, statuses, rarities);
- 1000 plays with bounded voices and live nodes back to baseline;
- gain limits;
- unlock, visibility and interruption handling;
- that `bindGame` handles every contract event;
- that every file is under 500 lines.
