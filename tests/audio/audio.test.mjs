// Audio module tests with a fake AudioContext: every track and cue starts/stops cleanly, no node leaks
// over 1000 plays or long music runs, gain limits hold, voice cap holds, bindGame covers every event.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FakeAudioContext, installBrowser } from './fake.mjs';

const browser = installBrowser();
const { createAudio } = await import('../../src/js/audio/index.js');
const { createMixer, LIMITS, MAX_VOICES } = await import('../../src/js/audio/mixer.js');
const { createMusic, PARTS } = await import('../../src/js/audio/music.js');
const { TRACKS, TRACK_IDS } = await import('../../src/js/audio/tracks.js');
const { SFX, CUES } = await import('../../src/js/audio/sfx.js');
const { ROLES, EL } = await import('../../src/js/audio/cast.js');
const { parseMelody, compile } = await import('../../src/js/audio/score.js');
const { createAmbience, THEMES } = await import('../../src/js/audio/ambience.js');
const { GMAX } = await import('../../src/js/audio/synth.js');
const { EVENTS, ELEMENTS, MOVE_KINDS, STATUSES } = await import('../../src/js/contract.js');

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const REQUIRED_TRACKS = ['title', 'crypt', 'library', 'tower', 'boss1', 'boss2', 'boss3', 'victory', 'defeat', 'tutorial'];

function rig() {
  const ac = new FakeAudioContext(); ac.state = 'running';
  const mix = createMixer(ac);
  return { ac, mix };
}
async function unlockedAudio(settings = { sfx: 0.8, music: 0.6, haptics: true }) {
  const a = createAudio(settings);
  browser.fire('pointerdown');
  await new Promise((r) => setTimeout(r, 0));
  const { ac } = a._debug;
  return { a, ac, tick: a._debug.tick };
}
/** Every cue with representative option sets. */
function cueCalls() {
  const calls = [];
  for (const k of CUES) calls.push([k, {}]);
  for (const el of ELEMENTS) for (const role of ROLES) for (const quality of ['perfect', 'good', 'faint']) calls.push(['cast', { element: el, role, quality }]);
  for (const kind of MOVE_KINDS) calls.push(['telegraph', { kind }]);
  for (const id of [...STATUSES, 'smear']) calls.push(['status', { id }]);
  for (const rarity of ['common', 'rare', 'epic']) calls.push(['rarity', { rarity }]);
  for (const perfect of [true, false]) { calls.push(['reflect', { perfect }]); calls.push(['interrupt', { perfect }]); }
  calls.push(['hit', { crit: true }], ['block', { leak: 3 }], ['stamp', { quality: 'perfect' }], ['combo', { n: 25 }]);
  return calls;
}

test('every score section fills its bars exactly and every form compiles', () => {
  for (const id of REQUIRED_TRACKS) assert.ok(TRACKS[id], `track ${id} exists`);
  for (const [id, def] of Object.entries(TRACKS)) {
    const res = (def.meter || 4) * 2;
    for (const [k, sec] of Object.entries(def.sections)) {
      const bars = sec.chords.trim().split(/\s+/).length;
      assert.equal(parseMelody(sec.mel).slots, bars * (sec.res || res), `${id}.${k} melody length`);
    }
    const barSec = (60 / def.bpm) * (def.meter || 4);
    const unique = Object.values(def.sections).reduce((n, sec) => n + sec.chords.trim().split(/\s+/).length, 0) * barSec;
    const full = compile(def, def.form).length * barSec;
    assert.ok(unique >= 25 && unique <= 65, `${id} material ${unique.toFixed(1)} s`);
    assert.ok(full >= unique && full <= 100, `${id} loop with variations ${full.toFixed(1)} s`);
    if (def.phase2) assert.ok(compile(def, def.phase2.form).length > 0);
  }
  for (const b of ['boss1', 'boss2', 'boss3']) assert.ok(TRACKS[b].phase2, `${b} has a phase-2 variation`);
});

test('every track starts, plays, changes phase/intensity and stops without throwing or leaking', () => {
  const { ac, mix } = rig();
  const m = createMusic(ac, mix, { scheduler: false });
  const base = ac.liveNodes();
  for (const id of TRACK_IDS) {
    m.play(id);
    assert.equal(m.key, id);
    for (const I of [0, 0.5, 1]) { m.setIntensity(I); ac.advance(4, m.tick); }
    m.setPhase(2); ac.advance(8, m.tick); m.setPhase(1); ac.advance(2, m.tick);
  }
  m.play('floor1'); assert.equal(m.key, 'crypt', 'legacy alias');
  m.play('boss'); assert.equal(m.key, 'boss1');
  m.play('nope'); assert.equal(m.key, null, 'unknown key stops');
  ac.advance(5, m.tick);
  assert.equal(ac.liveSources(), 0, 'no sources left running');
  assert.ok(ac.liveNodes() <= base, `live nodes back to baseline (${ac.liveNodes()} vs ${base})`);
  m.dispose();
});

test('intensity adds floor layers; boss phase 2 switches form at the bar line', () => {
  const { ac, mix } = rig();
  const m = createMusic(ac, mix, { scheduler: false });
  m.play('crypt'); m.setIntensity(0);
  const low = m.layers; m.setIntensity(1); const high = m.layers;
  assert.ok(low.drums < 0.05 && low.arp < 0.05 && low.counter < 0.05, 'calm: sparse');
  for (const p of PARTS) assert.ok(high[p] > 0.95, `intense: ${p} on`);
  m.play('boss2'); m.setPhase(2); assert.equal(m.phase, 1, 'waits for the bar line');
  ac.advance(3, m.tick); assert.equal(m.phase, 2);
  m.dispose();
});

test('a long music run keeps a bounded node count', () => {
  const { ac, mix } = rig();
  const m = createMusic(ac, mix, { scheduler: false });
  m.play('boss3'); m.setIntensity(1); m.setPhase(2);
  let peak = 0;
  ac.advance(120, () => { m.tick(); peak = Math.max(peak, ac.liveNodes()); });
  assert.ok(peak < 600, `peak live nodes ${peak}`);
  m.play(null); ac.advance(4, m.tick);
  assert.equal(ac.liveSources(), 0);
});

test('every cue (all role × element casts, telegraphs, statuses, rarities) plays without throwing', async () => {
  const { a, ac, tick } = await unlockedAudio();
  for (const [k, o] of cueCalls()) {
    assert.doesNotThrow(() => a.play(k, o), `${k} ${JSON.stringify(o)}`);
    ac.advance(0.3, tick);
  }
  assert.equal(Object.keys(EL).length, 10);
  for (const k of ['parry', 'reflect', 'interrupt', 'guardBreak', 'hurt', 'block', 'wrong', 'fizzle', 'telegraph', 'bossIntro',
    'reward.pick', 'rarity', 'achievement', 'ui.click', 'stamp', 'floorClear', 'victory', 'defeat']) assert.ok(a.has(k), `cue ${k}`);
  a.dispose();
});

test('1000 plays: polyphony cap holds and no nodes leak', async () => {
  const { a, ac, tick } = await unlockedAudio();
  a.music(null);
  ac.advance(2, tick);
  const base = ac.liveNodes();
  const calls = cueCalls();
  let maxVoices = 0;
  for (let i = 0; i < 1000; i++) {
    const [k, o] = calls[(i * 7919) % calls.length];
    a.play(k, o);
    maxVoices = Math.max(maxVoices, a._debug.mix.liveVoices());
    if (i % 3 === 0) ac.advance(0.01, tick); // bursts: three cues per 10 ms
  }
  assert.ok(maxVoices <= MAX_VOICES, `voices ${maxVoices} ≤ ${MAX_VOICES}`);
  ac.advance(8, tick);
  assert.equal(a._debug.mix.voices, 0, 'voice list empty');
  assert.equal(ac.liveSources(), 0, 'all sources ended');
  assert.ok(ac.liveNodes() <= base, `live nodes ${ac.liveNodes()} ≤ baseline ${base}`);
  a.dispose();
});

test('gain limits hold: bus ceilings, envelope ceiling, limiter + soft clip, duck range', async () => {
  const { a, ac, tick } = await unlockedAudio();
  const { mix } = a._debug;
  a.setVolumes({ sfx: 5, music: 9 });
  assert.ok(mix.sfxBus.gain.value <= LIMITS.sfx + 1e-9 && mix.musicBus.gain.value <= LIMITS.music + 1e-9, 'clamped to bus ceilings');
  a.setVolumes({ sfx: -1, music: NaN });
  assert.equal(mix.sfxBus.gain.value, 0); assert.equal(mix.musicBus.gain.value, 0);
  a.setVolumes({ sfx: 1, music: 1 });
  assert.ok(mix.limiter.threshold.value <= -6 && mix.limiter.ratio.value >= 12, 'limiter is a limiter');
  assert.ok(mix.clip.curve && Math.max(...mix.clip.curve) <= 1 && Math.min(...mix.clip.curve) >= -1, 'soft clip bounded');
  assert.ok(mix.master.gain.value <= 0.9);
  for (const id of TRACK_IDS) { a.music(id); a.setIntensity(1); ac.advance(2, tick); }
  for (const [k, o] of cueCalls()) { a.play(k, o); ac.advance(0.05, tick); }
  const top = ac.gainPeak();
  assert.ok(top <= 1 + 1e-9, `no gain stage above unity (max ${top})`);
  a.duck(0); a.duck(-3, 99, 99); a.duck(NaN);
  ac.advance(0.1, tick);
  assert.ok(ac.peaks.every((v) => Number.isFinite(v)));
  assert.ok(GMAX <= 0.6);
  a.dispose();
});

test('volumes, unlock, visibility suspend/resume, legacy API surface', async () => {
  const a = createAudio({ sfx: 0.5, music: 0.5, haptics: true });
  assert.equal(a.play('parry'), false, 'silent before the first gesture');
  a.music('floor1');
  browser.fire('pointerdown'); await new Promise((r) => setTimeout(r, 0));
  const { ac, music } = a._debug;
  assert.equal(ac.state, 'running');
  assert.equal(music.key, 'crypt', 'track requested before unlock starts after it');
  globalThis.document.hidden = true; browser.fire('visibilitychange');
  assert.equal(ac.state, 'suspended');
  globalThis.document.hidden = false; browser.fire('visibilitychange'); await new Promise((r) => setTimeout(r, 0));
  assert.equal(ac.state, 'running');
  a.suspend(true); assert.equal(ac.state, 'suspended'); a.suspend(false); assert.equal(ac.state, 'running');
  ac.state = 'interrupted'; browser.fire('touchend'); assert.equal(ac.state, 'running', 'iOS interruption recovers on tap');
  for (const f of ['unlock', 'play', 'music', 'setVolumes', 'setHaptics', 'haptic', 'suspend', 'bindGame', 'duck', 'setIntensity', 'setPhase', 'ambience', 'has']) assert.equal(typeof a[f], 'function', f);
  a.setVolumes({ sfx: 0 }); assert.equal(a.play('parry'), false, 'sfx muted');
  a.dispose();
});

test('ambience themes start, tick and stop cleanly', () => {
  const { ac, mix } = rig();
  const amb = createAmbience(ac, mix.ambIn);
  const base = ac.liveNodes();
  for (const th of THEMES) { amb.set(th); ac.advance(40, amb.tick); }
  amb.set(null); ac.advance(3, amb.tick);
  assert.equal(ac.liveSources(), 0);
  assert.ok(ac.liveNodes() <= base);
});

function fakeGame(state) {
  const h = {};
  return {
    state, _G: { foe: { boss: false } },
    on(ev, f) { (h[ev] ||= []).push(f); }, off(ev, f) { h[ev] = (h[ev] || []).filter((x) => x !== f); },
    emit(ev, ...a) { for (const f of h[ev] || []) f(...a); }, count() { return Object.values(h).reduce((n, l) => n + l.length, 0); },
  };
}

test('bindGame: every engine event is handled, music follows floor/boss/phase, unbind cleans up', async () => {
  const { a, ac, tick } = await unlockedAudio();
  const st = { floor: 1, duel: 1, player: { hp: 100, maxHp: 100 }, enemy: { id: 'grave_knight', hp: 50, maxHp: 50, phase: 1 } };
  const g = fakeGame(st);
  a.music('floor1');
  const unbind = a.bindGame(g, 'fire');
  assert.equal(a.playing, 'crypt');
  const args = {
    cast: [{ el: 'fire', role: 'attack' }, { quality: 'perfect' }, 'wrong'], hit: [10, true], hurt: [5, 'strike'], block: [2],
    reflect: [true], interrupt: [true], telegraph: [{ kind: 'channel' }], status: ['burn', 'enemy'], rule: ['lightning', 'beat'],
    combo: [10], reward: [[{ rarity: 'rare' }, { rarity: 'epic' }]], bossPhase: [2, 'mirror'], floorClear: [1], tutorial: [1],
  };
  for (const ev of [...EVENTS, 'bossIntro', 'tutorial']) {
    if (ev === 'victory' || ev === 'death') continue;
    assert.doesNotThrow(() => g.emit(ev, ...(args[ev] || [])), ev);
    ac.advance(0.2, tick);
  }
  st.player.hp = 10; g.emit('hurt', 5); assert.ok(a.intensity > 0.6, 'low HP raises intensity');
  st.floor = 2; st.duel = 4; st.enemy = { id: 'mirror_librarian', hp: 80, maxHp: 80, phase: 1 };
  g.emit('duelStart', {}); assert.equal(a.playing, 'boss2', 'boss track on the floor-2 boss');
  a.music('floor1'); assert.equal(a.playing, 'boss2', 'scene refresh cannot override the duel track');
  g.emit('bossPhase', 2); ac.advance(4, tick); assert.equal(a._debug.music.phase, 2);
  g.emit('victory', {}); assert.equal(a.playing, null, 'music yields to the victory stinger');
  unbind();
  assert.equal(g.count(), 0, 'all handlers removed');
  a.music('title'); assert.equal(a.playing, 'title');
  a.music('result'); a.music('defeat'); assert.equal(a.playing, 'defeat');
  a.dispose();
});

test('audio files stay under 500 lines', () => {
  const dir = path.join(ROOT, 'src/js/audio');
  for (const f of fs.readdirSync(dir)) {
    const n = fs.readFileSync(path.join(dir, f), 'utf8').split('\n').length;
    assert.ok(n < 500, `${f}: ${n} lines`);
  }
});
