// 룬 캐스터 v2 — 80 duel spells (DUEL team). DATA.spells[el][shape] = SpellDef
//   { id, el, shape, role, name, desc, ink, power, status?, params }
// shape = what (role, from ROLE_OF), element = how (status + per-role tweaks below).
// The description is generated from the same numbers the engine reads, so text and data never drift.
// Semantics of power by role: attack/interrupt/break = damage, ward = parry counter damage,
// reflect = multiplier on the reflected missile, burst = damage per hit, curse = damage per second,
// ult = damage at full 100 ink (scaled by ink spent).
import { ROLE_OF, SHAPES, ELEMENTS } from '../../js/contract.js';
import { NAMES, STATUS_TEXT, ELEMENT_CHANT, ROLE_CHANT } from './spell-text.js';

/** Role defaults (engine TIMING defaults copied into params so data can override per spell). */
const BASE = {
  attack: { ink: 6, power: 6, params: { travel: 0.3, recover: 0.15 } }, // flick is fast: light, frequent hits (v2.1)
  ward: { ink: 6, power: 8, params: { active: 1.6, parry: 0.4, cut: 0.75, recover: 0.2 } },
  reflect: { ink: 7, power: 1.2, params: { window: 1.6, perfect: 0.35, recover: 0.2 } },
  interrupt: { ink: 7, power: 8, params: { stagger: 1.2, perfectStagger: 2.2, recover: 0.15 } },
  break: { ink: 10, power: 10, params: { stagger: 1.0, vulnerable: 2.5, recover: 0.15 } },
  burst: { ink: 16, power: 6, params: { hits: 4, offMul: 0.5, recover: 0.2 } },
  curse: { ink: 16, power: 3, params: { dur: 6, weak: 0.2, delay: 0.4, recover: 0.2 } },
  ult: { ink: 80, power: 40, params: { recover: 0.4 } },
};

/** Element "how": status applied by damaging roles + per-role tweaks {pm: power×, ink: +n, params, status}. */
export const HOW = {
  fire: { status: { id: 'burn', power: 3, dur: 3 },
    attack: { pm: 1.2 }, ward: { params: { cut: 0.85 } }, curse: { pm: 1.25 }, ult: { pm: 1.1 } },
  ice: { status: { id: 'chill', power: 0.25, dur: 3 },
    attack: { pm: 0.95 }, ward: { params: { parry: 0.5 } }, ult: { status: { id: 'freeze', power: 1, dur: 2 } } },
  water: { status: { id: 'wet', power: 1.15, dur: 4 },
    ward: { params: { heal: 3 } }, reflect: { params: { window: 1.9 } }, burst: { pm: 0.9 } },
  wind: { status: { id: 'stun', power: 1, dur: 0.2 },
    attack: { pm: 1.0, ink: -2, params: { travel: 0.15 } }, burst: { params: { hits: 5 }, pm: 0.8 },
    interrupt: { params: { stagger: 1.5 } } },
  earth: { status: { id: 'root', power: 0.15, dur: 2.5 },
    attack: { pm: 1.3, ink: 1, params: { travel: 0.45 } }, ward: { pm: 1.5, params: { active: 2.0, cut: 0.85 } },
    break: { pm: 1.2 }, burst: { params: { hits: 3 }, pm: 1.3 } },
  lightning: { status: { id: 'shock', power: 0.3, dur: 3 },
    attack: { pm: 1.1, ink: -1 }, ward: { params: { parry: 0.45, cut: 0.85 } }, interrupt: { params: { stagger: 1.7, perfectStagger: 2.7 } }, burst: { params: { hits: 5 }, pm: 0.85 } },
  light: { status: { id: 'blind', power: 0.25, dur: 3 },
    reflect: { params: { perfect: 0.42 } }, ward: { params: { heal: 2 } }, attack: { pm: 1.05 } },
  shadow: { status: { id: 'weak', power: 0.05, dur: 3 },
    curse: { pm: 1.3 }, ward: { params: { cut: 0.7 } } },
  nature: { status: { id: 'poison', power: 1.0, dur: 5 },
    attack: { pm: 1.05 }, ward: { params: { heal: 3 } }, curse: { pm: 1.15, params: { dur: 8 } }, interrupt: { status: { id: 'root', power: 0.3, dur: 2.5 } } },
  arcane: { status: { id: 'curse', power: 1.5, dur: 3 },
    attack: { pm: 1.3, ink: -1 }, interrupt: { params: { perfectStagger: 2.8 } }, reflect: { pm: 1.1 },
    ward: { params: { parry: 0.45, cut: 0.8 } } },
};

/** Roles that carry the element status (ward on parry, reflect on the returned missile). Curse has its own DoT. */
const STATUS_ROLES = new Set(['attack', 'interrupt', 'break', 'burst', 'ult', 'ward', 'reflect']);

const r1 = (v) => Math.round(v * 10) / 10;
const pct = (v) => Math.round(v * 100);

function describe(s) {
  const p = s.params;
  const base = {
    attack: `적에게 날아가 ${s.power} 피해를 줘요. 적이 빈틈을 보일 때 쓰세요.`,
    ward: `방패를 세워 다음 근접 공격 피해를 ${pct(p.cut)}% 줄여요(최대 ${p.active}초 유지). 맞기 ${p.parry}초 전 안에 그리면 패링! 적이 휘청이고 ${s.power} 반격 피해.`,
    reflect: `반사 자세로 날아오는 마법탄을 ${s.power}배로 되돌려요(최대 ${p.window}초 유지). 맞기 ${p.perfect}초 전 안에 그리면 완벽 반사(2배).`,
    interrupt: `주문을 외우는 적을 끊어 ${s.power} 피해와 ${p.stagger}초 휘청. 막바지(마지막 30%)에 끊으면 완벽 끊기로 ${p.perfectStagger}초.`,
    break: `방어 자세를 부수고 ${s.power} 피해. ${p.vulnerable}초간 적이 받는 피해 1.5배.`,
    burst: `휘청이는 적에게 ${p.hits}연타, 한 방에 ${s.power} 피해. 휘청이지 않는 적에게는 절반.`,
    curse: `${p.dur}초간 초당 ${s.power} 피해를 주고 적의 공격을 ${pct(p.weak)}% 약하게 해요.`,
    ult: `잉크 80 이상일 때 잉크를 모두 써서 최대 ${s.power} 피해.`,
  }[s.role];
  const extra = [];
  if (s.status) extra.push(STATUS_TEXT[s.status.id](s.status, s.role));
  if (p.heal) extra.push(`막아 내면 체력 ${p.heal} 회복.`);
  return [base, ...extra].join(' ');
}

function build(el, shape) {
  const role = ROLE_OF[shape];
  const b = BASE[role];
  const how = HOW[el];
  const tw = how[role] || {};
  const s = {
    id: `${el}.${shape}`, el, shape, role,
    name: NAMES[el][shape],
    chant: `${ELEMENT_CHANT[el]} ${ROLE_CHANT[role]}!`,
    ink: Math.max(4, b.ink + (role === 'ult' ? 0 : (tw.ink || 0))),
    power: r1(b.power * (tw.pm || 1)),
    params: { ...b.params, ...(tw.params || {}) },
  };
  const status = tw.status || (STATUS_ROLES.has(role) ? how.status : null);
  if (status) s.status = { ...status };
  s.desc = describe(s);
  return s;
}

export const SPELLS_V2 = Object.fromEntries(ELEMENTS.map((el) => [el,
  Object.fromEntries(SHAPES.map((shape) => [shape, build(el, shape)]))]));

/** Flat lookup by id ('fire.flick'). */
export const SPELL_V2_BY_ID = Object.fromEntries(
  Object.values(SPELLS_V2).flatMap((m) => Object.values(m)).map((s) => [s.id, s]));
