// Art API (see src/js/contract.js). Everything is generated procedurally at load time.
import { SpriteBank } from './sprites.js';
import { palette, ELEMENT_LIST } from './palette.js';
import { buildWizard } from './wizard.js';
import { buildTiles, drawTile } from './tiles.js';
import { buildProps } from './props.js';
import { buildEnemy } from './enemy-kit.js';
import { CRYPT_ENEMIES } from './enemies-crypt.js';
import * as LIB from './enemies-library.js';
import * as TOWER from './enemies-tower.js';
import { crypt_spider, mirror_librarian, star_eater, golem } from './bosses.js';
import { createVfx } from './vfx.js';
import { drawStatus } from './status.js';
import { createIcons } from './icons.js';

const ENEMY_DEFS = { ...CRYPT_ENEMIES, ...LIB, ...TOWER };

export async function loadArt() {
  const t0 = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const bank = new SpriteBank();
  for (const el of ELEMENT_LIST) bank.add('wizard.' + el, buildWizard(el));
  buildProps(bank);
  for (const [id, def] of Object.entries(ENEMY_DEFS)) bank.add('enemy.' + id, buildEnemy(def));
  for (const [id, def] of Object.entries({ crypt_spider, mirror_librarian, star_eater })) bank.add('boss.' + id, buildEnemy(def));
  bank.add('golem', buildEnemy(golem));
  const tiles = buildTiles();
  const errors = { count: 0, last: null };
  const vfx = createVfx(errors);
  const icons = createIcons(bank);
  const buildMs = (typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0;

  const Art = {
    buildMs,
    debug: { errors },
    drawSprite(ctx, id, anim, t, x, y, opts) {
      try { if (!bank.draw(ctx, id, anim, t, x, y, opts)) bank.draw(ctx, 'wizard.arcane', 'idle', t, x, y, opts); } catch (e) { errors.count++; errors.last = e; }
    },
    spriteSize: (id) => bank.size(id),
    has: (id) => bank.has(id),
    animInfo: (id, anim) => bank.info(id, anim),
    palette,
    vfx,
    drawStatus(ctx, id, x, y, t, h) { drawStatus(ctx, id, x, y, t, h); },
    icon(kind, id, size) { try { return icons.icon(kind, id, size); } catch (e) { return icons.icon('reward', 'upgrade', size); } },
    portrait: (el, size) => icons.portrait(el, size),
    logo: (scale) => icons.logo(scale),
    drawTile(ctx, theme, id, x, y) { try { drawTile(tiles, ctx, theme, id, x, y); } catch (e) { /* ignore */ } },
  };
  return Art;
}
