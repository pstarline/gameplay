// Gear presentation: rarity of each buff (taken from the fish that gives it),
// plain-Korean effect lines, and the markup for rarity-framed cards, the
// fight rail (3 actives + 2 passive badges) and the info popover.
// No DOM access here; ui.js and screens.js insert the markup.

import { RARITY_LABEL } from './run.js';

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
/** Escapes text for insertion into HTML (content and attribute values). */
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ESC[c]);

const META = new Map(); // buff id -> { rarity, boss, from }

/** Builds the buff id -> source fish map once at boot (data files stay untouched). */
export function indexBuffMeta(fish) {
  META.clear();
  for (const f of fish) {
    if (f.buff && f.buff.id && !META.has(f.buff.id)) META.set(f.buff.id, { rarity: f.rarity, boss: !!f.boss, from: f.name });
  }
}

/** Frame tier: starter | common..legendary | boss. */
export function tierOf(b) {
  if (!b) return 'empty';
  if (b.starter) return 'starter';
  const m = META.get(b.id);
  if (!m) return 'common';
  return m.boss ? 'boss' : (RARITY_LABEL[m.rarity] ? m.rarity : 'common');
}

export function tierLabel(b) {
  const t = tierOf(b);
  if (t === 'starter') return '기본 장비';
  if (t === 'boss') return '보스 · ' + RARITY_LABEL[META.get(b.id).rarity];
  return RARITY_LABEL[t] || '';
}

export const sourceOf = b => (b && META.get(b.id) ? META.get(b.id).from : null);
export const frameCls = b => `fr fr-${tierOf(b)}`;

const num = v => (typeof v === 'number' && isFinite(v) ? v : 0);
const n2 = v => String(Math.round(num(v) * 100) / 100);
const pct = v => String(Math.round(num(v) * 100));

/** One plain-Korean sentence per effect, with its numbers. */
export function effectText(e) {
  switch (e && e.kind) {
    case 'pullIn': {
      const t = num(e.tension), tt = t ? `텐션 ${t > 0 ? '+' : '−'}${n2(Math.abs(t))}` : '';
      if (num(e.m) <= 0) return tt;
      return `물고기를 ${n2(e.m)}m 끌어온다${tt ? ` · ${tt}` : ''}`;
    }
    case 'tensionDrop': return `텐션을 ${n2(e.amount)} 내린다`;
    case 'reelBoost': return `${n2(e.dur)}초 동안 감는 속도 ${n2(e.mul)}배`;
    case 'noSnap': return `${n2(e.dur)}초 동안 줄이 끊어지지 않는다 (텐션 최대 95)`;
    case 'freeze': return `${n2(e.dur)}초 동안 물고기가 멈춰 쉰다`;
    case 'cancelDash': return `꼬리를 틀거나 돌진하면 멈추고 ${n2(e.rest)}초 쉬게 한다 (그 밖에는 텐션 −8)`;
    case 'staminaHit': return `물고기 체력을 ${pct(e.pct)}% 깎는다`;
    case 'slow': return `${n2(e.dur)}초 동안 물고기 힘 ${pct(1 - num(e.mul))}% 약하게`;
    case 'slackGrace': return `줄이 느슨해도 ${n2(e.sec)}초 더 버틴다`;
    case 'tensionGain': return num(e.mul) <= 1
      ? `감을 때 텐션이 ${pct(1 - num(e.mul))}% 덜 오른다` : `감을 때 텐션이 ${pct(num(e.mul) - 1)}% 더 오른다`;
    case 'restReel': return `물고기가 쉴 때 감는 속도 +${pct(num(e.mul) - 1)}%`;
    case 'dashWarn': return `돌진 예고가 ${n2(e.sec)}초 더 길다`;
    case 'staminaDrain': return `물고기 체력이 ${pct(num(e.mul) - 1)}% 더 빨리 닳는다`;
    case 'lineLength': return `물고기가 ${pct(num(e.mul) - 1)}% 더 멀리 가도 줄이 남는다`;
    case 'luck': return `희귀한 물고기를 만날 확률 +${pct(e.pct)}%p`;
    default: return '';
  }
}

export const effectLines = b => (b && Array.isArray(b.effects) ? b.effects.map(effectText).filter(Boolean) : []);
export const kindLine = b => (b.type === 'active' ? `사용 장비 · 재충전 ${n2(b.cd)}초` : '패시브 · 항상 적용');

/** Everything about a buff in one sentence, for aria-labels. */
export const buffSpeech = b => `${b.name}, ${tierLabel(b)}. ${b.desc}. ${effectLines(b).join('. ')}. ${kindLine(b)}`;

/** Full card: name, rarity, short desc, every effect, cooldown. Never truncated. */
function cardBody(b, head = '') {
  const from = sourceOf(b);
  return `${head}<span class="bc-top"><b class="bc-name">${esc(b.name)}</b><span class="bc-tier">${esc(tierLabel(b))}</span></span>
    <span class="bc-desc">${esc(b.desc)}</span>
    <span class="bc-fx">${effectLines(b).map(l => `<span>· ${esc(l)}</span>`).join('')}</span>
    <span class="bc-kind">${esc(kindLine(b))}${from ? ` · ${esc(from)}에게서` : ''}</span>`;
}

/** Static card (catch screen, compare "new" card, popover). */
export function buffCardHTML(b, { head = '', cls = '' } = {}) {
  return `<div class="bcard ${frameCls(b)} ${esc(b.type)} ${cls}">${cardBody(b, head)}</div>`;
}

/** Tappable card for a current slot on the compare screen. */
export function slotCardHTML(b, i, type, focus = false) {
  const head = `<span class="bc-slot">${i + 1}번 칸</span>`;
  if (!b) {
    return `<button type="button" class="bcard empty ${esc(type)}" data-a="equip" data-slot="${i}"${focus ? ' data-focus' : ''}>${head}
      <span class="bc-desc">빈 칸 · 눌러서 바로 넣기</span></button>`;
  }
  return `<button type="button" class="bcard ${frameCls(b)} ${esc(b.type)}" data-a="pick" data-slot="${i}" aria-pressed="false"${focus ? ' data-focus' : ''}>${cardBody(b, head)}</button>`;
}

// ---------- fight rail ----------
export function railGearHTML(loadout) {
  return loadout.active.map((b, i) => (b
    ? `<button type="button" class="gbtn ${frameCls(b)}" data-g="${i}" aria-label="${esc(buffSpeech(b))} (${i + 1}번 키, 길게 누르면 설명)">`
      + `<i class="cd" aria-hidden="true"></i><span class="key" aria-hidden="true">${i + 1}</span>`
      + `<span class="gname">${esc(b.name)}</span><b class="cdn" aria-hidden="true"></b>`
      + `<span class="idot" data-info="g${i}" aria-hidden="true">i</span></button>`
    : `<button type="button" class="gbtn empty" data-g="${i}" disabled><span class="gname">빈 칸</span></button>`)).join('');
}

export function badgesHTML(loadout) {
  return '<span class="pcap" aria-hidden="true">패시브</span>' + loadout.passive.map((b, i) => (b
    ? `<button type="button" class="pbadge ${frameCls(b)}" data-p="${i}" aria-label="패시브 ${esc(buffSpeech(b))}"><span class="gname">${esc(b.name)}</span></button>`
    : `<span class="pbadge empty" data-p="${i}">빈 칸</span>`)).join('');
}

/** Detail popover content for any equipped buff. */
export function popHTML(b) {
  return `${buffCardHTML(b, { cls: 'popcard' })}<button type="button" class="popx" data-pop-close>닫기</button>`;
}
