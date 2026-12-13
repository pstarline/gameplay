// Boot, main loop, input and screen flow.
// The renderer is chosen on the next line only (legacy.js or pixel.js).
import { createRenderer } from './render/pixel.js';
import { FISH, ZONES } from '../data/fish.js';
import { createFight, update as stepFight } from './fight.js';
import { gimView } from './gimmicks.js';
import { createLoadout, createBuffEngine, equipBuff, buffIndex } from './buffs.js';
import * as Run from './run.js';
import * as UI from './ui.js';
import * as SC from './screens.js';
import { createStore, isPersistent } from './store.js';
import { createFeedback } from './feedback.js';
import { createCues } from './fight-fx.js';
import { createSfx } from './sfx.js';
import { LEAP_END } from './render/pixel-fx.js';
import { createReel, LONG_MS } from './input.js';
import { indexBuffMeta } from './gear-ui.js';

const byId = new Map(FISH.map(f => [f.id, f]));
const buffs = buffIndex(FISH);
indexBuffMeta(FISH); // rarity frames: buff id -> the fish that gives it
const store = createStore();
const sfx = createSfx();
const fb = createFeedback(sfx);
// ?speed=N runs N fight steps per frame (same dt, same formulas); for tests.
const QS = new URLSearchParams(location.search);
// ?test exposes window.__test (state + a fight-step wrapper) for e2e stubs; inert otherwise.
const TEST = QS.has('test');
const SPEED = Math.max(1, Math.min(8, Math.floor(Number(QS.get('speed'))) || 1));
const COUNTDOWN = 3;
const LAND_SEC = LEAP_END + 0.3; // catch leap on the canvas before the catch card
const CARD_GUARD_MS = 300;       // ignore a second tap that lands on a freshly swapped card
// screens that keep a fight on the canvas, and the renderer mode they map to
const FIGHT_MODE = { fight: 'fight', paused: 'paused', countdown: 'paused', landing: 'catch', catch: 'catch', compare: 'catch', fail: 'fail' };
// screens on which each card action is valid
const ACTION_ON = {
  start: 'harbour', 'resume-run': 'harbour', zone: 'zones', spot: 'spots', next: 'catch',
  compare: 'catch', equip: 'compare', pick: 'compare', swap: 'compare', keep: 'compare',
  retry: 'fail', rescue: 'fail', resume: 'paused', closelog: 'log',
};

const G = {
  screen: 'harbour',   // harbour | zones | spots | fight | paused | countdown | landing | catch | compare | fail | summary | log
  prev: 'harbour',     // screen the fish log was opened from
  run: null, F: null, B: null, hold: false, holdId: null, count: 0,
  biteArm: false,      // hook set: a press counts only if it began after the bite stage was live
  lastGold: false,     // F.inGold before the last step (fail hint when the engine has no end.gold)
  landAt: 0, lastAction: -1e9, errLogged: false,
  idleFish: FISH[0] || null,
  catchInfo: null, failEnd: null, failOutcome: null, summaryReason: null, pick: null,
  saved: store.loadRun(),
};

const el = UI.initUI();
const cues = createCues(fb, el.popfx);
const renderer = createRenderer(document.getElementById('c'));
const zoneOf = id => ZONES.find(z => z.id === id) || { id };

// ---------- screens ----------
function screenHTML(s) {
  const r = G.run;
  switch (s) {
    case 'harbour': return SC.harbourHTML({ caught: store.caughtCount(FISH), total: FISH.length, deepest: store.data.deepestZone, zones: ZONES, saved: G.saved, persistent: isPersistent(), lefty: prefs.lefty });
    case 'zones': return SC.zonesHTML({ zones: ZONES, unlocked: Run.startZones(store.data.deepestZone), store, fish: FISH });
    case 'spots': return SC.spotsHTML({ run: r, pity: store.pity(r.zone), bonus: Run.zoneBonus(r.zone, id => store.isCaught(id)) });
    case 'paused': return SC.pauseHTML({ F: G.F, lefty: prefs.lefty });
    case 'catch': return SC.catchHTML({ ...G.catchInfo, loadout: r.loadout, runOver: r.over, persistent: isPersistent() });
    case 'compare': return SC.compareHTML({ fish: G.catchInfo.fish, loadout: r.loadout, pick: G.pick });
    case 'fail': return SC.failHTML({ end: G.failEnd, outcome: G.failOutcome, run: r, fish: r.target });
    case 'summary': return SC.summaryHTML({ run: r, reason: G.summaryReason, byId });
    case 'log': return SC.logHTML({ fish: FISH, zones: ZONES, store });
    default: return '';
  }
}

// ---------- UI prefs (왼손 모드, first-time reel hint) ----------
const PREFS_KEY = 'deep-angler-ui';
const prefs = (() => {
  try { const o = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}'); return { lefty: !!o.lefty, reelHint: !!o.reelHint }; } catch { return { lefty: false, reelHint: false }; }
})();
function savePrefs() { try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* blocked storage */ } }
UI.setLefty(prefs.lefty);

function releaseHold() { reel.release(); }

function show(s) {
  const from = G.screen;
  G.screen = s;
  UI.closePop();
  if (s !== 'fight') cues.clear();
  if (s === 'countdown') G.biteArm = false; // a hold carried out of the countdown is not a hook set
  UI.setHint(!prefs.reelHint && (s === 'fight' || s === 'countdown'));
  // a hold begun during the countdown carries into the fight
  if (s !== 'countdown' && !(s === 'fight' && from === 'countdown')) releaseHold();
  UI.setScene(s);
  if (s === 'fight' || s === 'countdown' || s === 'landing') UI.hideCard();
  else {
    UI.showCard(screenHTML(s));
    UI.paintIcons(el.card, byId);
  }
  UI.setCountdown(s === 'countdown' ? Math.ceil(G.count) : 0);
  UI.setRunInfo(G.run && s !== 'harbour' && s !== 'zones' ? G.run : null, store.caughtCount(FISH), FISH.length);
  UI.setPauseEnabled(s === 'fight' || s === 'countdown');
}

const saveRun = () => { if (G.run && !G.run.over) store.saveRun(Run.serializeRun(G.run)); };

function setLoadoutUI(lo) { UI.renderGear(lo); UI.renderPassives(lo); }

function goHarbour() {
  G.run = null; G.F = null; G.B = null;
  setLoadoutUI(createLoadout());
  UI.setBand(15, 80);
  bandShown = '';
  show('harbour');
}

function goZones() {
  if (G.saved) { store.clearRun(); G.saved = null; }
  const zs = Run.startZones(store.data.deepestZone);
  if (zs.length === 1) return startRun(zs[0]);
  show('zones');
}

function startRun(z) {
  if (!Run.startZones(store.data.deepestZone).includes(z)) return;
  G.run = Run.createRun(z, createLoadout());
  setLoadoutUI(G.run.loadout);
  saveRun();
  goSpots();
}

function resumeSaved() {
  const run = Run.restoreRun(G.saved, buffs, createLoadout());
  G.saved = null;
  if (!run) { store.clearRun(); return goHarbour(); }
  G.run = run;
  setLoadoutUI(run.loadout);
  goSpots();
}

function goSpots() {
  G.F = null; G.B = null;
  const run = G.run;
  if (run.over) return endRun(run.complete ? 'complete' : 'lines');
  const spots = Run.rollSpots(run, Math.random, { pity: store.pity(run.zone), isCaught: id => store.isCaught(id) });
  if (!spots) { run.complete = run.over = true; return endRun('complete'); }
  UI.setBand(...bandFor(spots[0].fish));
  bandShown = '';
  show('spots');
}

function bandFor(fish) {
  const z = zoneOf(fish.zone);
  let [lo, hi] = Array.isArray(z.band) ? z.band : [15, 80];
  if (fish.boss) { lo += 2.5; hi -= 2.5; }
  return [lo, hi];
}

function pickSpot(i) {
  const run = G.run;
  const fish = Run.chooseSpot(run, i);
  if (!fish) return;
  if (!fish.boss) store.setPity(run.zone, Run.isRarePlus(fish) ? 0 : store.pity(run.zone) + 1);
  cast();
}

function cast(staminaPct = 1) {
  const run = G.run, fish = run.target;
  const bonus = Run.zoneBonus(run.zone, id => store.isCaught(id));
  const e = store.entry(fish.id);
  G.B = createBuffEngine(run.loadout, { cdMul: bonus.cdMul });
  G.F = createFight(fish, G.B, {
    hookSet: true, // starts in F.stage 'bite' when the engine supports it
    zone: zoneOf(fish.zone),
    practice: store.data.practice > 0,
    staminaPct,
    distMul: e && e.count >= Run.REPEAT_AT ? 0.5 : 1,
    bonus: { tell: fish.boss ? bonus.tell : 0 },
  });
  store.attempt(fish.id);
  G.idleFish = fish;
  G.biteArm = false; G.lastGold = false;
  bandShown = '';
  UI.setBand(G.F.tol.lo, G.F.tol.hi, G.F.gold);
  show('fight');
}

function onResult(res) {
  const F = G.F, run = G.run;
  releaseHold();
  if (res === 'caught') {
    const size = Run.rollSize(F.fish);
    const first = store.recordCatch(F.fish.id, F.t, size); // saved before the result screen
    const info = Run.recordCatch(run, F.t);
    if (info.unlocked) store.unlockZone(info.unlocked);
    G.catchInfo = { fish: F.fish, sec: F.t, size, tries: run.tries, first, info, equippedSlot: null };
    if (run.over) store.clearRun(); else saveRun();
    G.landAt = performance.now() / 1000;
    sfx.jingle(F.fish, 0.45);
    show('landing'); // the fish leaps aboard on the canvas, then the card

  } else {
    store.recordLoss(F.fish.id);
    // golden-zone greed: engine's end.gold if it has one, else whether we were in the zone just before
    G.failEnd = F.end && F.end.gold == null && res === 'snap' ? { ...F.end, gold: !!(F.inGold || G.lastGold) } : F.end;
    G.failOutcome = Run.recordFail(run, F.end);
    if (G.failOutcome === 'over') endRun(F.fish.boss ? 'boss' : 'lines');
    else { saveRun(); show('fail'); }
  }
}

function endRun(reason) {
  G.summaryReason = reason;
  G.F = null; G.B = null;
  store.clearRun();
  store.endPractice();
  show('summary');
}

function equip(slot) {
  const ci = G.catchInfo;
  if (!ci || ci.equippedSlot != null) return;
  if (!equipBuff(G.run.loadout, ci.fish.buff, slot)) return;
  ci.equippedSlot = slot;
  G.pick = null;
  setLoadoutUI(G.run.loadout);
  saveRun();
  show('catch');
}

function openCompare() {
  if (!G.catchInfo || G.catchInfo.equippedSlot != null) return;
  G.pick = null;
  show('compare');
}

function pickSlot(i) {
  const group = G.catchInfo && G.run.loadout[G.catchInfo.fish.buff.type === 'passive' ? 'passive' : 'active'];
  if (!group || !(i >= 0 && i < group.length)) return;
  G.pick = i;
  SC.markPick(el.card, i);
}

function toggleLefty() {
  prefs.lefty = !prefs.lefty;
  savePrefs();
  UI.setLefty(prefs.lefty);
  show(G.screen); // redraw the card with the new switch state
}

function pause() {
  if (G.screen !== 'fight' && G.screen !== 'countdown') return;
  saveRun();
  fb.tension(0, 0, false);
  show('paused');
}

function resume() {
  if (G.screen !== 'paused' || !G.F || G.F.result) return;
  G.count = COUNTDOWN;
  show('countdown');
}

function openLog() {
  if (G.screen === 'fight' || G.screen === 'countdown') pause();
  if (G.screen === 'log') return;
  G.prev = G.screen;
  show('log');
}

function closeLog() { show(G.prev || 'harbour'); }

const biting = () => !!G.F && G.F.stage === 'bite';

function useGear(i) {
  if (G.screen !== 'fight' || !G.B || !G.F || biting()) return; // gear is off until the hook is set
  if (G.B.use(i, G.F)) fb.cue('gear');
}

const ACTIONS = {
  start: () => goZones(),
  'resume-run': () => resumeSaved(),
  zone: b => startRun(Number(b.dataset.z)),
  spot: b => pickSpot(Number(b.dataset.i)),
  compare: () => openCompare(),
  pick: b => pickSlot(Number(b.dataset.slot)),
  swap: () => { if (G.pick != null) equip(G.pick); },
  equip: b => equip(Number(b.dataset.slot)),
  keep: () => goSpots(),
  lefty: () => toggleLefty(),
  next: () => goSpots(),
  retry: () => { if (G.run && G.run.target && !G.run.over) cast(); },
  rescue: () => { if (G.run && G.run.target && G.failOutcome === 'rescue') cast(0.7); },
  giveup: () => (G.run ? endRun('giveup') : goHarbour()),
  harbour: () => goHarbour(),
  resume: () => resume(),
  log: () => openLog(),
  closelog: () => closeLog(),
};

let bandShown = '';
const k1 = v => (typeof v === 'number' ? v.toFixed(1) : String(v));
/** Keeps the HUD band (and its golden strip) in step with gimmicks that move or narrow it (kelp, heat). */
function syncBand(F) {
  const b = F && (F.band || [F.tol.lo, F.tol.hi]);
  if (!b) return;
  const key = b.map(k1).join() + (Array.isArray(F.gold) ? '|' + F.gold.map(k1).join() : '');
  if (key !== bandShown) { bandShown = key; UI.setBand(b[0], b[1], F.gold); }
}

// ---------- loop ----------
function viewFor(t, dt) {
  const mode = FIGHT_MODE[G.screen === 'log' ? G.prev : G.screen];
  const F = G.F;
  if (F && mode) {
    return {
      t, dt, mode, fish: F.fish, zone: F.fish.zone, D: F.D, Dmax: F.Dmax, T: F.T, fs: F.fs,
      hold: G.hold && mode === 'fight', tired: F.sta <= 0, inked: !!(F.mods && F.mods.frozen),
      // extras beyond the schema contract (renderers may ignore them)
      band: F.band || [F.tol.lo, F.tol.hi], move: F.move, swing: F.swing, twitch: F.twitch,
      gimmick: gimView(F), banner: F.banner, jolt: F.t - F.joltAt, joltN: F.jolts, // boss gimmick + dash jolt
      stage: F.stage, gold: !!F.inGold, stun: F.stunT || 0, combo: F.combo || 0, hookQ: F.hookQ || null, biteT: F.biteT ?? -1,
      landT: F.result === 'caught' ? Math.max(0, t - G.landAt) : null,
      rare: Run.isRarePlus(F.fish) || !!F.fish.boss,
    };
  }
  const fish = G.idleFish;
  return {
    t, dt, mode: 'title', scene: G.screen === 'harbour' ? 'harbour' : null, fish, zone: G.run ? G.run.zone : fish ? fish.zone : 1,
    D: 6, Dmax: 6, T: 30, fs: 'rest', hold: false, tired: false, inked: false,
  };
}

/** The reel press the engine sees. During the bite stage only a press begun while the bite
 *  stage was live counts (a hold carried over from the countdown or a latch is not a hook set). */
function feedHold(F) {
  if (F.stage !== 'bite') return G.hold;
  if (!G.hold) G.biteArm = true;
  return G.hold && G.biteArm;
}

let lastNow = performance.now();
function step(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  reel.tick(now);
  if (G.screen === 'countdown') {
    G.count -= dt;
    if (G.count <= 0) show('fight'); else UI.setCountdown(Math.ceil(G.count));
  }
  if (G.screen === 'landing' && now / 1000 - G.landAt >= LAND_SEC) show('catch');
  if (G.screen === 'fight' && G.F) {
    const d0 = G.F.D;
    for (let k = 0; k < SPEED && G.screen === 'fight'; k++) {
      G.F.hold = feedHold(G.F);
      G.lastGold = !!G.F.inGold;
      const res = TEST && window.__test.step ? window.__test.step(G.F, dt, stepFight) : stepFight(G.F, dt);
      for (const e of G.F.events) cues.cue(e, G.F);
      G.F.events.length = 0;
      if (res) onResult(res);
    }
    sfx.reel(dt, dt > 0 && G.F ? (d0 - G.F.D) / dt / SPEED : 0, G.screen === 'fight' && G.hold); // G.F is gone if the loss ended the run
  } else sfx.reel(dt, 0, false);
  fb.tension(G.F ? G.F.T : 0, dt, G.screen === 'fight' && !!G.F);
  const view = viewFor(now / 1000, dt);
  if (TEST) window.__test.view = view;
  renderer.draw(view);
  if (G.F && FIGHT_MODE[G.screen === 'log' ? G.prev : G.screen]) { syncBand(G.F); UI.updateHUD(G.F, G.B, G.screen === 'fight'); }
  else UI.idleHUD();
}

function frame(now) {
  try { step(now); } catch (err) {
    if (!G.errLogged) { G.errLogged = true; console.error(err); }
  } finally { requestAnimationFrame(frame); }
}

function resize() {
  const r = el.stage.getBoundingClientRect();
  renderer.resize(Math.round(r.width), Math.round(r.height), Math.min(2, window.devicePixelRatio || 1));
}

// ---------- input ----------
// Reel: press and hold anywhere on the sea. Gear: the rail of round buttons
// (tap = use on release, long-press or the "i" dot = details). input.js holds
// the reel state, including the one-thumb latch from the sea to a gear button.
const canHold = () => G.screen === 'fight' || G.screen === 'countdown';
// the latch never re-engages the reel while the game says "let go", nor during the bite (no false hook set)
const letGo = F => !!F && (F.fs === 'tell' || F.fs === 'dash') && F.move !== 'dive';
const reel = createReel({
  canHold,
  canLatch: () => !letGo(G.F) && !(G.screen === 'fight' && biting()),
  onChange: h => {
    G.hold = h;
    UI.setReeling(h);
    if (h && !prefs.reelHint) { prefs.reelHint = true; savePrefs(); UI.setHint(false); }
  },
});

function down(e) {
  if (G.screen === 'landing' && performance.now() / 1000 - G.landAt > 0.35) { show('catch'); return; } // tap skips the leap
  if (e.target.closest('.rail,.ov,.pop')) return;
  UI.closePop();
  if (!reel.seaDown(e.pointerId, performance.now())) return;
  try { if (e.currentTarget.setPointerCapture) e.currentTarget.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  e.preventDefault();
}
/** Releases the reel only for the pointer that started the hold. */
function up(e) { reel.seaUp(e.pointerId, performance.now()); }
const interrupted = () => { releaseHold(); pause(); };

function toggleInfo(kind, i) {
  if (UI.popOpen() && el.pop.dataset.for === kind + i) UI.closePop();
  else UI.openPop(kind, i);
}

const press = new Map(); // gear pointerId -> { i, btn, info, timer }
function railDown(e) {
  const b = e.target.closest('[data-g],[data-p]');
  if (!b || b.disabled) return;
  e.preventDefault();
  if (b.dataset.g != null && G.screen === 'fight' && biting()) return; // gear rail is off during the bite
  try { b.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
  if (b.dataset.p != null) return toggleInfo('p', Number(b.dataset.p)); // passive badge: tap shows details
  const i = Number(b.dataset.g);
  if (e.target.closest('.idot')) return toggleInfo('g', i);            // info dot: details, no reel, no use
  reel.gearDown(e.pointerId, performance.now());
  const p = { i, btn: b, info: false, timer: 0 };
  p.timer = setTimeout(() => { p.info = true; reel.unlatch(e.pointerId); UI.openPop('g', i); }, LONG_MS);
  press.set(e.pointerId, p);
}
function railUp(e) {
  const p = press.get(e.pointerId);
  if (!p) return;
  press.delete(e.pointerId);
  clearTimeout(p.timer);
  reel.gearUp(e.pointerId, performance.now());
  if (p.info || e.type === 'pointercancel') return;
  const r = p.btn.getBoundingClientRect(), pad = 16; // a little slack for a rolling thumb
  if (e.clientX >= r.left - pad && e.clientX <= r.right + pad && e.clientY >= r.top - pad && e.clientY <= r.bottom + pad) useGear(p.i);
}

const unlock = () => fb.unlock();
['pointerdown', 'pointerup', 'touchend', 'keydown'].forEach(ev => window.addEventListener(ev, unlock, true));
el.rail.addEventListener('pointerdown', railDown);
el.stage.addEventListener('pointerdown', down);
['pointerup', 'pointercancel'].forEach(ev => { window.addEventListener(ev, railUp); window.addEventListener(ev, up); });
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (e.code === 'Space') {
    if (canHold()) { reel.keyDown(); e.preventDefault(); }
    return;
  }
  if (e.repeat) return;
  const d = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
  if (d >= 0) return useGear(d);
  if (e.code === 'Escape' && UI.popOpen()) return UI.closePop();
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (canHold()) pause();
    else if (G.screen === 'paused') resume();
    else if (G.screen === 'log') closeLog();
  }
});
window.addEventListener('keyup', e => { if (e.code === 'Space') reel.keyUp(); });
el.rail.addEventListener('click', e => { // keyboard activation (Enter on a focused button)
  if (e.detail !== 0) return;
  const g = e.target.closest('[data-g]'), p = e.target.closest('[data-p]');
  if (g) useGear(Number(g.dataset.g));
  else if (p) toggleInfo('p', Number(p.dataset.p));
});
el.pop.addEventListener('click', e => { if (e.target.closest('[data-pop-close]')) UI.closePop(); });
el.card.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const a = b.dataset.a, fn = ACTIONS[a], now = performance.now();
  if (!fn || now - G.lastAction < CARD_GUARD_MS) return;
  if (ACTION_ON[a] && ACTION_ON[a] !== G.screen) return;
  G.lastAction = now;
  sfx.cue('tap');
  fn(b);
});
UI.setMute(sfx.muted);
el.mute.addEventListener('click', () => { sfx.unlock(); sfx.setMuted(!sfx.muted); UI.setMute(sfx.muted); });
el.pause.addEventListener('click', pause);
el.logbtn.addEventListener('click', openLog);
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupted(); });
window.addEventListener('pagehide', interrupted);
window.addEventListener('blur', interrupted);

new ResizeObserver(resize).observe(el.stage);
resize();
goHarbour();
if (TEST) window.__test = { G, step: null, cues };
requestAnimationFrame(frame);
