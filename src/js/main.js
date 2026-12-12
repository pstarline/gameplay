// Boot, main loop, input and screen flow.
// The renderer is chosen on the next line only (legacy.js or pixel.js).
import { createRenderer } from './render/legacy.js';
import { FISH, ZONES } from '../data/fish.js';
import { createFight, update as stepFight } from './fight.js';
import { createLoadout, createBuffEngine, equipBuff, buffIndex } from './buffs.js';
import * as Run from './run.js';
import * as UI from './ui.js';
import * as SC from './screens.js';
import { createStore } from './store.js';
import { createFeedback } from './feedback.js';

const byId = new Map(FISH.map(f => [f.id, f]));
const buffs = buffIndex(FISH);
const store = createStore();
const fb = createFeedback();
// ?speed=N runs N fight steps per frame (same dt, same formulas); for tests.
const SPEED = Math.max(1, Math.min(8, Math.floor(Number(new URLSearchParams(location.search).get('speed'))) || 1));
const COUNTDOWN = 3;
// screens that keep a fight on the canvas, and the renderer mode they map to
const FIGHT_MODE = { fight: 'fight', paused: 'paused', countdown: 'paused', catch: 'catch', fail: 'fail' };

const G = {
  screen: 'harbour',   // harbour | zones | spots | fight | paused | countdown | catch | fail | summary | log
  prev: 'harbour',     // screen the fish log was opened from
  run: null, F: null, B: null, hold: false, count: 0,
  idleFish: FISH[0] || null,
  catchInfo: null, failEnd: null, failOutcome: null, summaryReason: null,
  saved: store.loadRun(),
};

const el = UI.initUI();
const renderer = createRenderer(document.getElementById('c'));
const zoneOf = id => ZONES.find(z => z.id === id) || { id };

// ---------- screens ----------
function screenHTML(s) {
  const r = G.run;
  switch (s) {
    case 'harbour': return SC.harbourHTML({ caught: store.caughtCount(FISH), total: FISH.length, deepest: store.data.deepestZone, zones: ZONES, saved: G.saved });
    case 'zones': return SC.zonesHTML({ zones: ZONES, unlocked: Run.startZones(store.data.deepestZone), store, fish: FISH });
    case 'spots': return SC.spotsHTML({ run: r, pity: store.pity(r.zone), bonus: Run.zoneBonus(r.zone, id => store.isCaught(id)) });
    case 'paused': return SC.pauseHTML({ F: G.F });
    case 'catch': return SC.catchHTML({ ...G.catchInfo, loadout: r.loadout, runOver: r.over });
    case 'fail': return SC.failHTML({ end: G.failEnd, outcome: G.failOutcome, run: r, fish: r.target });
    case 'summary': return SC.summaryHTML({ run: r, reason: G.summaryReason, byId });
    case 'log': return SC.logHTML({ fish: FISH, zones: ZONES, store });
    default: return '';
  }
}

function show(s) {
  G.screen = s;
  if (s !== 'countdown') G.hold = false;
  if (s === 'fight' || s === 'countdown') UI.hideCard();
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
    zone: zoneOf(fish.zone),
    practice: store.data.practice > 0,
    staminaPct,
    distMul: e && e.count >= Run.REPEAT_AT ? 0.5 : 1,
    bonus: { tell: fish.boss ? bonus.tell : 0 },
  });
  store.attempt(fish.id);
  G.idleFish = fish;
  UI.setBand(G.F.tol.lo, G.F.tol.hi);
  show('fight');
}

function onResult(res) {
  const F = G.F, run = G.run;
  G.hold = false;
  if (res === 'caught') {
    const size = Run.rollSize(F.fish);
    const first = store.recordCatch(F.fish.id, F.t, size); // saved before the result screen
    const info = Run.recordCatch(run, F.t);
    if (info.unlocked) store.unlockZone(info.unlocked);
    G.catchInfo = { fish: F.fish, sec: F.t, size, tries: run.tries, first, info, equippedSlot: null };
    if (run.over) store.clearRun(); else saveRun();
    show('catch');
  } else {
    store.recordLoss(F.fish.id);
    G.failEnd = F.end;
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
  setLoadoutUI(G.run.loadout);
  saveRun();
  show('catch');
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

function useGear(i) {
  if (G.screen !== 'fight' || !G.B || !G.F) return;
  if (G.B.use(i, G.F)) fb.cue('gear');
}

const ACTIONS = {
  start: () => goZones(),
  'resume-run': () => resumeSaved(),
  zone: b => startRun(Number(b.dataset.z)),
  spot: b => pickSpot(Number(b.dataset.i)),
  equip: b => equip(Number(b.dataset.slot)),
  next: () => goSpots(),
  retry: () => { if (G.run && G.run.target && !G.run.over) cast(); },
  rescue: () => { if (G.run && G.run.target && G.failOutcome === 'rescue') cast(0.7); },
  giveup: () => (G.run ? endRun('giveup') : goHarbour()),
  harbour: () => goHarbour(),
  resume: () => resume(),
  log: () => openLog(),
  closelog: () => closeLog(),
};

// ---------- loop ----------
function viewFor(t, dt) {
  const mode = FIGHT_MODE[G.screen === 'log' ? G.prev : G.screen];
  const F = G.F;
  if (F && mode) {
    return {
      t, dt, mode, fish: F.fish, zone: F.fish.zone, D: F.D, Dmax: F.Dmax, T: F.T, fs: F.fs,
      hold: G.hold && mode === 'fight', tired: F.sta <= 0, inked: !!(F.mods && F.mods.frozen),
      // extras beyond the schema contract (renderers may ignore them)
      band: [F.tol.lo, F.tol.hi], move: F.move, swing: F.swing, twitch: F.twitch,
    };
  }
  const fish = G.idleFish;
  return {
    t, dt, mode: 'title', fish, zone: G.run ? G.run.zone : fish ? fish.zone : 1,
    D: 6, Dmax: 6, T: 30, fs: 'rest', hold: false, tired: false, inked: false,
  };
}

let lastNow = performance.now();
function frame(now) {
  const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
  lastNow = now;
  if (G.screen === 'countdown') {
    G.count -= dt;
    if (G.count <= 0) show('fight'); else UI.setCountdown(Math.ceil(G.count));
  }
  if (G.screen === 'fight' && G.F) {
    for (let k = 0; k < SPEED && G.screen === 'fight'; k++) {
      G.F.hold = G.hold;
      const res = stepFight(G.F, dt);
      for (const e of G.F.events) fb.cue(e);
      G.F.events.length = 0;
      if (res) onResult(res);
    }
  }
  fb.tension(G.F ? G.F.T : 0, dt, G.screen === 'fight' && !!G.F);
  try { renderer.draw(viewFor(now / 1000, dt)); } catch (err) { console.error(err); }
  if (G.F && FIGHT_MODE[G.screen === 'log' ? G.prev : G.screen]) UI.updateHUD(G.F, G.B, G.screen === 'fight');
  else UI.idleHUD();
  requestAnimationFrame(frame);
}

function resize() {
  const r = el.stage.getBoundingClientRect();
  renderer.resize(Math.round(r.width), Math.round(r.height), Math.min(2, window.devicePixelRatio || 1));
}

// ---------- input ----------
const canHold = () => G.screen === 'fight' || G.screen === 'countdown';
function down(e) {
  if (!canHold() || e.target.closest('.gear,.ov')) return;
  G.hold = true;
  e.preventDefault();
}
const up = () => { G.hold = false; };
const interrupted = () => { G.hold = false; pause(); };

window.addEventListener('pointerdown', () => fb.unlock(), true);
window.addEventListener('keydown', () => fb.unlock(), true);
el.stage.addEventListener('pointerdown', down);
el.hold.addEventListener('pointerdown', down);
el.hold.addEventListener('pointerleave', up);
['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, up));
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (e.code === 'Space') {
    if (canHold()) { G.hold = true; e.preventDefault(); }
    return;
  }
  if (e.repeat) return;
  const d = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
  if (d >= 0) return useGear(d);
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (canHold()) pause();
    else if (G.screen === 'paused') resume();
    else if (G.screen === 'log') closeLog();
  }
});
window.addEventListener('keyup', e => { if (e.code === 'Space') G.hold = false; });
el.gear.addEventListener('pointerdown', e => {
  const b = e.target.closest('[data-g]');
  if (b) { e.preventDefault(); useGear(Number(b.dataset.g)); }
});
el.gear.addEventListener('click', e => { // keyboard activation (Enter on a focused button)
  const b = e.target.closest('[data-g]');
  if (b && e.detail === 0) useGear(Number(b.dataset.g));
});
el.card.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (!b || b.disabled) return;
  const fn = ACTIONS[b.dataset.a];
  if (fn) fn(b);
});
el.pause.addEventListener('click', pause);
el.logbtn.addEventListener('click', openLog);
document.addEventListener('visibilitychange', () => { if (document.hidden) interrupted(); });
window.addEventListener('pagehide', interrupted);
window.addEventListener('blur', interrupted);

new ResizeObserver(resize).observe(el.stage);
resize();
goHarbour();
requestAnimationFrame(frame);
