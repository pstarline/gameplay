// Boot, main loop, input and screen flow.
// The renderer is chosen on the next line only (legacy.js or pixel.js).
import { createRenderer } from './render/legacy.js';
import { FISH, ZONES } from '../data/fish.js';
import { createFight, update as stepFight } from './fight.js';
import { createLoadout, createBuffEngine, equipBuff } from './buffs.js';
import * as Run from './run.js';
import * as UI from './ui.js';
import * as SC from './screens.js';
import { createStore } from './store.js';

const byId = new Map(FISH.map(f => [f.id, f]));
const store = createStore();
// ?speed=N runs N fight steps per frame (same dt, same formulas); for tests.
const SPEED = Math.max(1, Math.min(8, Math.floor(Number(new URLSearchParams(location.search).get('speed'))) || 1));
const FIGHT_SCREENS = ['fight', 'paused', 'catch', 'fail'];

const G = {
  screen: 'harbour',   // harbour | zones | spots | fight | paused | catch | fail | summary | log
  prev: 'harbour',     // screen the fish log was opened from
  run: null, F: null, B: null, hold: false,
  idleFish: FISH[0] || null,
  catchInfo: null, failReason: null, summaryReason: null,
};

const el = UI.initUI();
const canvas = document.getElementById('c');
const renderer = createRenderer(canvas);

function buzz(ms) {
  try { if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return; navigator.vibrate && navigator.vibrate(ms); } catch { /* unsupported */ }
}

// ---------- screens ----------
function screenHTML(s) {
  const r = G.run;
  switch (s) {
    case 'harbour': return SC.harbourHTML({ caught: store.caughtCount(FISH), total: FISH.length, deepest: store.data.deepestZone, zones: ZONES });
    case 'zones': return SC.zonesHTML({ zones: ZONES, unlocked: Run.startZones(store.data.deepestZone), store, fish: FISH });
    case 'spots': return SC.spotsHTML(r);
    case 'paused': return SC.pauseHTML({ F: G.F });
    case 'catch': return SC.catchHTML({ ...G.catchInfo, loadout: r.loadout, runOver: r.over });
    case 'fail': return SC.failHTML({ reason: G.failReason, run: r, fish: r.target });
    case 'summary': return SC.summaryHTML({ run: r, reason: G.summaryReason, byId });
    case 'log': return SC.logHTML({ fish: FISH, zones: ZONES, store });
    default: return '';
  }
}

function show(s) {
  G.screen = s;
  G.hold = false;
  if (s === 'fight') UI.hideCard();
  else {
    UI.showCard(screenHTML(s));
    UI.paintIcons(el.card, byId);
  }
  UI.setRunInfo(G.run && s !== 'harbour' && s !== 'zones' ? G.run : null, store.caughtCount(FISH), FISH.length);
  UI.setPauseEnabled(s === 'fight');
}

function goHarbour() {
  G.run = null; G.F = null; G.B = null;
  const lo = createLoadout();
  UI.renderGear(lo); UI.renderPassives(lo);
  show('harbour');
}

function goZones() {
  const zs = Run.startZones(store.data.deepestZone);
  if (zs.length === 1) return startRun(zs[0]);
  show('zones');
}

function startRun(z) {
  if (!Run.startZones(store.data.deepestZone).includes(z)) return;
  G.run = Run.createRun(z, createLoadout());
  UI.renderGear(G.run.loadout); UI.renderPassives(G.run.loadout);
  goSpots();
}

function goSpots() {
  G.F = null; G.B = null;
  if (G.run.over) return endRun(G.run.complete ? 'complete' : 'lines');
  if (!Run.rollSpots(G.run)) { G.run.complete = G.run.over = true; return endRun('complete'); }
  show('spots');
}

function pickSpot(i) {
  if (!Run.chooseSpot(G.run, i)) return;
  cast();
}

function cast() {
  G.B = createBuffEngine(G.run.loadout);
  G.F = createFight(G.run.target, G.B);
  G.idleFish = G.run.target;
  show('fight');
}

function onResult(res) {
  const F = G.F, run = G.run;
  G.hold = false;
  if (res === 'caught') {
    const first = store.recordCatch(F.fish.id, F.t);
    const info = Run.recordCatch(run, F.t);
    if (info.unlocked) store.unlockZone(info.unlocked);
    G.catchInfo = { fish: F.fish, sec: F.t, tries: run.tries, first, info, equippedSlot: null };
    buzz([30, 40, 80]);
    show('catch');
  } else {
    G.failReason = res;
    buzz(200);
    if (Run.recordFail(run)) endRun('lines');
    else show('fail');
  }
}

function endRun(reason) {
  G.summaryReason = reason;
  G.F = null; G.B = null;
  show('summary');
}

function equip(slot) {
  const ci = G.catchInfo;
  if (!ci || ci.equippedSlot != null) return;
  if (!equipBuff(G.run.loadout, ci.fish.buff, slot)) return;
  ci.equippedSlot = slot;
  UI.renderGear(G.run.loadout); UI.renderPassives(G.run.loadout);
  show('catch');
}

function pause() {
  if (G.screen !== 'fight') return;
  show('paused');
}

function resume() {
  if (G.screen === 'paused' && G.F && !G.F.result) show('fight');
}

function openLog() {
  if (G.screen === 'fight') pause();
  if (G.screen === 'log') return;
  G.prev = G.screen;
  show('log');
}

function closeLog() { show(G.prev || 'harbour'); }

function useGear(i) {
  if (G.screen !== 'fight' || !G.B || !G.F) return;
  if (G.B.use(i, G.F)) buzz(20);
}

const ACTIONS = {
  start: () => goZones(),
  zone: b => startRun(Number(b.dataset.z)),
  spot: b => pickSpot(Number(b.dataset.i)),
  equip: b => equip(Number(b.dataset.slot)),
  next: () => goSpots(),
  retry: () => { if (G.run && G.run.target && !G.run.over) cast(); },
  giveup: () => (G.run ? endRun('giveup') : goHarbour()),
  harbour: () => goHarbour(),
  resume: () => resume(),
  log: () => openLog(),
  closelog: () => closeLog(),
};

// ---------- loop ----------
function viewFor(t, dt) {
  const scr = G.screen === 'log' ? G.prev : G.screen;
  const F = G.F;
  if (F && FIGHT_SCREENS.includes(scr)) {
    return {
      t, dt, mode: scr, fish: F.fish, zone: F.fish.zone, D: F.D, Dmax: F.Dmax, T: F.T, fs: F.fs,
      hold: G.hold && scr === 'fight', tired: F.sta <= 0, inked: !!(F.mods && F.mods.frozen),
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
  if (G.screen === 'fight' && G.F) {
    for (let k = 0; k < SPEED && G.screen === 'fight'; k++) {
      G.F.hold = G.hold;
      const res = stepFight(G.F, dt);
      for (const e of G.F.events) { if (e === 'tell') buzz(60); else if (e === 'dash') buzz([40, 30, 40]); }
      G.F.events.length = 0;
      if (res) onResult(res);
    }
  }
  try { renderer.draw(viewFor(now / 1000, dt)); } catch (err) { console.error(err); }
  if (G.F && FIGHT_SCREENS.includes(G.screen === 'log' ? G.prev : G.screen)) UI.updateHUD(G.F, G.B, G.screen === 'fight');
  else UI.idleHUD();
  requestAnimationFrame(frame);
}

function resize() {
  const r = el.stage.getBoundingClientRect();
  renderer.resize(Math.round(r.width), Math.round(r.height), Math.min(2, window.devicePixelRatio || 1));
}

// ---------- input ----------
function down(e) {
  if (G.screen !== 'fight') return;
  if (e.target.closest('.gear,.ov')) return;
  G.hold = true;
  e.preventDefault();
}
const up = () => { G.hold = false; };

el.stage.addEventListener('pointerdown', down);
el.hold.addEventListener('pointerdown', down);
el.hold.addEventListener('pointerleave', up);
['pointerup', 'pointercancel'].forEach(ev => window.addEventListener(ev, up));
window.addEventListener('blur', up);
window.addEventListener('contextmenu', e => e.preventDefault());
window.addEventListener('keydown', e => {
  if (e.code === 'Space') {
    if (G.screen === 'fight') { G.hold = true; e.preventDefault(); }
    return;
  }
  if (e.repeat) return;
  const d = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
  if (d >= 0) return useGear(d);
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (G.screen === 'fight') pause();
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
document.addEventListener('visibilitychange', () => { if (document.hidden) { G.hold = false; pause(); } });

new ResizeObserver(resize).observe(el.stage);
resize();
goHarbour();
requestAnimationFrame(frame);
