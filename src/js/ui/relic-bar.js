// Relic bar in the duel HUD (run modes, canvas): small relic icons under the top HUD; tap one for its description.
import { TOP_HUD } from '../contract.js';
import { relicInfo, runState, RARITY_NAME } from './modes.js';
import { C, T } from './cui/theme.js';

const RAR_C = { common: C.common, rare: C.rare, epic: C.epic };

export function createRelicBar(app, game) {
  let ids = [], count = -1, newAt = -9, tip = null, tipUntil = 0;
  return {
    update() {
      ids = runState(game).relics;
      if (count >= 0 && ids.length > count) newAt = app.ui.t;
      count = ids.length;
    },
    render(ctx, t, ui) {
      const shown = ids.slice(-8), y = TOP_HUD.h + 2;
      let x = 3;
      if (ids.length > shown.length) { const m = `+${ids.length - shown.length}`; ui.text(m, x, y + 3, { size: T.xs, small: true, color: C.muted }); x += ui.measure(m, T.xs) + 2; }
      shown.forEach((id, i) => {
        const r = relicInfo(app, id), on = tip && tip.id === id;
        const pulse = i === shown.length - 1 && t - newAt < 1.6 && Math.floor((t - newAt) * 5) % 2 === 0 ? 2 : 0;
        ctx.fillStyle = C.edge; ctx.fillRect(x - pulse, y - pulse, 13 + pulse * 2, 13 + pulse * 2);
        ctx.fillStyle = on ? '#4a3d66' : 'rgba(11,6,18,0.75)'; ctx.fillRect(x + 1, y + 1, 11, 11);
        ctx.fillStyle = RAR_C[r.rarity] || C.common; ctx.fillRect(x + 1, y + 1, 11, 1);
        ui.icon('relic', id, x + 2, y + 2, 16, 9);
        ui.hit(`relic-${id}`, x - 1, y - 1, 15, 15, () => { if (on) tip = null; else { tip = r; tipUntil = t + 3.2; } });
        x += 14;
      });
      if (tip && t < tipUntil) {
        const w = 150, lines = ui.wrap(tip.desc || '', w - 10, T.xs), h = 8 + ui.lineH(T.s) + lines.length * ui.lineH(T.xs);
        const ty = y + 16;
        ui.frame(3, ty, w, h);
        ui.icon('relic', tip.id, 7, ty + 4, 16, 10);
        ui.text(tip.name, 20, ty + 4, { size: T.s, bold: true });
        ui.text(RARITY_NAME[tip.rarity] || '', w - 2, ty + 5, { size: T.xs, small: true, align: 'right', color: RAR_C[tip.rarity] || C.common });
        ui.text(tip.desc || '', 8, ty + 4 + ui.lineH(T.s), { size: T.xs, small: true, w: w - 10 });
        ui.hit('relic-tip', 3, ty, w, h, () => { tip = null; }, { sound: null });
      } else tip = null;
    },
    destroy() {},
  };
}
