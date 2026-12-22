// Achievement evaluation (DATA.achievements[i].test(records, lastStats)) and the unlock toast.
import { achievementList } from './modes.js';

/** Tests every locked achievement; unlocks and returns the new ones. A broken test never throws. */
export function evaluateAchievements(app, lastStats = null) {
  const save = app.save;
  const out = [];
  for (const a of achievementList(app)) {
    if (!a || !a.id || save.data.achievements[a.id] || typeof a.test !== 'function') continue;
    let ok = false;
    try { ok = !!a.test(save.data.records, lastStats); } catch (e) { console.warn('[ui] achievement test', a.id, e); }
    if (ok && save.unlock(a.id)) out.push(a);
  }
  if (out.length) save.flush();
  return out;
}

/** Shows unlock toasts one after another. */
export function showUnlocks(app, list) {
  list.slice(0, 4).forEach((a, i) => setTimeout(() => {
    app.ui.toast(`업적 달성! ${a.name}`, 'achv');
    try { app.cue('achievement', null, 'learn'); } catch { /* ignore */ }
    app.juice && app.juice.buzz('achv');
  }, 600 + i * 1500));
}
