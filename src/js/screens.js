// HTML for the overlay screens. Every piece of data text goes through esc().
// Buttons carry data-a (action) and optional data-z / data-i / data-slot;
// main.js handles them with one delegated click listener.

import { esc, iconHTML } from './ui.js';
import { buffCardHTML, slotCardHTML } from './gear-ui.js';
import { GIMMICKS } from './gimmicks.js';
import {
  zoneInfo, zoneHasFish, zoneBoss, RARITY_LABEL, SIZE_LABEL, ENCOUNTERS, SPARE_LINES,
  isBossEncounter, deepestReached, PITY_AT,
} from './run.js';
import { isEquipped } from './buffs.js';

const rarTag = f => `<span class="rar ${esc(f.rarity)}">${esc(RARITY_LABEL[f.rarity] || f.rarity)}</span>`;
const sec1 = s => (Math.round(s * 10) / 10).toFixed(1);
const date = ms => { const d = new Date(ms); return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`; };

const SPECIAL_HINT = {
  double: '두 번 연달아 돌진한다', feint: '꼬리를 틀어도 쉬는 척할 때가 있다',
  enrage: '지칠수록 더 사나워진다', zigzag: '좌우로 흔들며 텐션을 튀긴다',
  dive: '깊이 잠수해 거리를 벌린다. 감아야 한다', fakeRest: '쉬다가 움찔하면 곧 당긴다',
};

/** One-line behaviour hint for the log (from data, never hard-coded per fish). */
export function fishHint(f) {
  const sp = f.behavior && f.behavior.special;
  if (SPECIAL_HINT[sp]) return SPECIAL_HINT[sp];
  if (f.stats.dash >= 0.45) return '자주 꼬리를 틀어 돌진한다';
  if (f.stats.sta >= 80) return '오래 버틴다. 쉬는 틈을 노리자';
  if (f.stats.str >= 1.2) return '당기는 힘이 세다';
  return '쉬는 틈에 감으면 어렵지 않다';
}

const NO_SAVE = '저장 불가: 이 브라우저에서는 기록이 남지 않아요';

/** "왼손 모드" switch (harbour and pause card). */
const leftyHTML = on => `<button class="cta alt toggle" type="button" data-a="lefty" aria-pressed="${on ? 'true' : 'false'}">
  왼손 모드 <span class="sw${on ? ' on' : ''}">${on ? '켬 · 장비 왼쪽' : '끔 · 장비 오른쪽'}</span></button>`;

export function harbourHTML({ caught, total, deepest, zones, saved, persistent = true, lefty = false }) {
  const z = zoneInfo(deepest, zones), pct = total ? Math.round(caught / total * 100) : 0;
  const resume = saved
    ? `<button class="cta" type="button" data-a="resume-run" data-focus>이어하기</button>
       <p class="sub">${esc(zoneInfo(saved.zone, zones).name)} · 여분 줄 ${esc(saved.lines)}개 · 낚은 물고기 ${esc((saved.catches || []).length)}마리</p>` : '';
  return `<div class="logo"><small>DEEP ANGLER</small><h2>심해 낚시꾼</h2></div>
  <div class="stats">
    <div class="stat"><small>도감</small><b>${esc(caught)}<span>/${esc(total)}</span></b><i class="bar" aria-hidden="true"><i style="width:${pct}%"></i></i></div>
    <div class="stat"><small>가장 깊은 바다</small><b>${esc(z.id)}. ${esc(z.name)}</b><span class="sub">${esc(z.depthLabel || '')}</span></div>
  </div>
  ${persistent ? '' : `<p class="sub nosave">${NO_SAVE}</p>`}
  ${resume}
  <button class="cta${saved ? ' alt' : ''}" type="button" data-a="start"${saved ? '' : ' data-focus'}>${saved ? '새로 출항하기' : '출항하기'}</button>
  <details class="howto"${caught === 0 && !saved ? ' open' : ''}><summary>조작법</summary>
  <ol>
    <li>바다 아무 곳이나 <b>누르고 있으면 감기</b>, 떼면 줄이 풀려요.</li>
    <li>${lefty ? '왼쪽' : '오른쪽'} 둥근 버튼은 장비예요. 누르면 사용, <b>길게 누르면 설명</b>이 나와요. 감다가 손가락을 옮겨 눌러도 감기가 이어져요.</li>
    <li>텐션 바늘을 <b>초록 구간</b>에 두세요. 빨간 끝에 오래 닿으면 끊기고, 오래 느슨하면 빠져요.</li>
    <li>"꼬리를 튼다!"가 뜨면 손을 떼고, "쉬는 중"일 때 감으세요. 파란 "잠수!"는 계속 감으세요.</li>
    <li><b>챔질</b>: 입질을 기다리다 "지금! 탭!"이 뜨면 바로 바다를 탭하세요. 완벽하면 물고기가 잠깐 기절해요.</li>
    <li><b>골든존</b>: 초록 구간 맨 위 금색 띠. 그 안에서 감으면 2배 빨라지지만 끊김 바로 아래예요.</li>
    <li><b>퍼펙트</b>: 꼬리를 틀면 0.25초 안에 손을 떼세요. 연속으로 성공하면 콤보 보너스!</li>
    <li>구역마다 낚시터 ${ENCOUNTERS}곳과 보스. 여분 줄 ${SPARE_LINES}개가 다 떨어지면 귀환해요.</li>
  </ol></details>
  <button class="cta alt" type="button" data-a="log">물고기 도감</button>
  ${leftyHTML(lefty)}`;
}

export function zonesHTML({ zones, unlocked, store, fish }) {
  const rows = zones.map(z => {
    const open = unlocked.includes(z.id);
    const boss = zoneBoss(z.id, fish);
    const cleared = boss && store.isCaught(boss.id);
    const note = !zoneHasFish(z.id, fish) ? '미개척' : !open ? '잠김' : cleared ? '보스 격파' : '보스 미격파';
    return `<button type="button" data-a="zone" data-z="${esc(z.id)}" ${open ? '' : 'disabled'}>
      <span>${esc(z.id)}. ${esc(z.name)}<br><small>${esc(z.depthLabel)}</small></span><small>${esc(note)}</small></button>`;
  }).join('');
  return `<h2>어디로 갈까?</h2>
  <p class="sub">보스를 낚으면 다음 바다에서 출발할 수 있어요.</p>
  <div class="zones">${rows}</div>
  <button class="cta alt" type="button" data-a="harbour">항구로</button>`;
}

export function spotsHTML({ run, pity, bonus }) {
  const z = zoneInfo(run.zone);
  const boss = isBossEncounter(run);
  const spots = run.spots || [];
  const cards = spots.map((s, i) => `<button class="spot${s.boss ? ' boss' : ''}" type="button" data-a="spot" data-i="${i}"${i === 0 ? ' data-focus' : ''}>
      ${s.sparkle ? '<span class="spark" aria-label="반짝임">✦</span>' : ''}
      <span>${s.boss ? esc(s.fish.name) : `낚시터 ${i + 1}`}</span>
      <span class="sil ${esc(s.size)}"></span>
      <small>${esc(SIZE_LABEL[s.size])}${s.sparkle ? '<br>물결이 반짝인다' : '<br>잔잔한 물결'}</small>
    </button>`).join('');
  const preview = boss && spots[0] && spots[0].fish.behavior && spots[0].fish.behavior.preview;
  const notes = [];
  if (z.newRule && run.encounter === 0 && !boss) notes.push(`이 바다: ${esc(z.newRule)}`);
  if (spots.some(s => s.pity)) notes.push('희귀한 기척이 느껴진다! (반짝이는 곳)');
  else if (!boss && pity > 0) notes.push(`희귀어 천장 ${esc(pity)}/${PITY_AT}`);
  if (bonus.cdMul < 1) notes.push('도감 보너스: 장비 재충전 −10%');
  if (boss && bonus.tell > 0) notes.push('도감 보너스: 보스 예고 +0.2초');
  const intro = boss && spots[0] ? `<div class="warnbar" role="alert"><span aria-hidden="true">WARNING</span><b>보스 출현</b><span aria-hidden="true">WARNING</span></div>
  <div class="bossart">${iconHTML(spots[0].fish, 240, 112, false, 'bigicon', 'fitw')}</div>` : '';
  return `${intro}<h2>${boss ? esc(spots[0] ? spots[0].fish.name : '보스 출현!') : esc(z.name)}</h2>
  <p class="sub">${esc(z.name)} · ${esc(z.depthLabel)} · ${boss ? '마지막 낚시터' : `${run.encounter + 1}/${ENCOUNTERS}번째 낚시터`}</p>
  <p${boss ? ' class="preview"' : ''}>${boss ? (preview ? `<b>${esc(preview)}</b>` : '거대한 그림자가 다가온다.') : '어느 쪽에 던질까요? 그림자 크기와 반짝임을 보세요.'}</p>
  <div class="spots${spots.length === 1 ? ' one' : ''}">${cards}</div>
  ${notes.map(n => `<p class="sub">${n}</p>`).join('')}
  <p class="sub">여분 줄 ${esc(run.lines)}개${boss ? ' · 보스에게 처음 지면 한 번 더 도전' : ''}</p>
  <button class="cta alt" type="button" data-a="giveup">항구로 돌아가기</button>`;
}

const RARE_PLUS = ['rare', 'epic', 'legendary'];
const SPARKS = '<i class="sp s1"></i><i class="sp s2"></i><i class="sp s3"></i><i class="sp s4"></i><i class="sp s5"></i>';

export function catchHTML({ fish, sec, size, tries, first, info, loadout, equippedSlot, runOver, persistent = true }) {
  const b = fish.buff;
  const canSwap = equippedSlot == null && !isEquipped(loadout, b);
  let equip = '';
  if (equippedSlot != null) equip = `<p class="done">${esc(b.name)} 장착 완료 (${equippedSlot + 1}번 칸)</p>`;
  else if (!canSwap) equip = '<p>이미 장착한 장비예요.</p>';
  const bossLine = info.boss
    ? `<p><b>보스 격파!</b>${info.unlocked && zoneHasFish(info.unlocked) ? ` ${esc(zoneInfo(info.unlocked).name)}에서도 출발할 수 있어요.` : ''}</p>` : '';
  const nextLabel = runOver ? '결과 보기' : info.boss ? '더 깊이 내려가기' : '다음 낚시터';
  const shine = RARE_PLUS.includes(fish.rarity) || fish.boss;
  return `<h2 class="catchttl">${first ? '<span class="newb">NEW!</span>' : ''}${esc(fish.name)} 낚음!</h2>
  <div class="trophy r-${esc(fish.rarity)}${shine ? ' shine' : ''}">${iconHTML(fish, 240, 120, false, 'bigicon', true)}${shine ? SPARKS : ''}</div>
  <p class="catchmeta"><span class="cm"><b>${esc(size)}</b>cm</span>${rarTag(fish)}${fish.boss ? '<span class="rar boss">보스</span>' : ''}</p>
  <p class="sub">${sec1(sec)}초 · ${esc(tries)}번째 시도 · ${persistent ? '도감에 저장됨' : NO_SAVE}</p>
  ${bossLine}
  ${buffCardHTML(b, { head: '<span class="bc-slot new">새 장비</span>' })}
  ${equip}
  ${canSwap ? `<button class="cta" type="button" data-a="compare" data-focus>장비와 비교하고 고르기</button>` : ''}
  <button class="cta${canSwap ? ' alt' : ''}" type="button" data-a="next">${canSwap ? `지금 장비 유지 · ${nextLabel}` : nextLabel}</button>`;
}

/**
 * Compare-and-choose: the new buff on top, then every current slot of its
 * type as a full card. Tap a card, then 교체; empty slots fill directly.
 */
export function compareHTML({ fish, loadout, pick = null }) {
  const b = fish.buff, passive = b.type === 'passive';
  const group = passive ? loadout.passive : loadout.active;
  const what = passive ? '패시브' : '사용 장비';
  return `<h2>${what} 바꾸기</h2>
  <p class="sub">새 ${what}와 지금 ${what} ${group.length}개를 비교하고 바꿀 칸을 고르세요.</p>
  ${buffCardHTML(b, { head: '<span class="bc-slot new">새로 얻음</span>', cls: 'newcard' })}
  <h3 class="cmph">지금 ${what} · ${group.length}칸</h3>
  <div class="cmp">${group.map((g, i) => slotCardHTML(g, i, b.type, i === 0)).join('')}</div>
  <div class="cmpbar">
    <button class="cta alt" type="button" data-a="keep">지금 장비 유지</button>
    <button class="cta" type="button" data-a="swap"${pick != null ? '' : ' disabled'}>${pick != null ? `교체 (${pick + 1}번 칸)` : '칸을 고르세요'}</button>
  </div>`;
}

/** Marks the picked slot card and arms the 교체 button without re-rendering (keeps the scroll). */
export function markPick(card, i) {
  for (const c of card.querySelectorAll('.cmp [data-a=pick]')) {
    const on = Number(c.dataset.slot) === i;
    c.classList.toggle('sel', on);
    c.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  const sw = card.querySelector('[data-a=swap]');
  if (sw) { sw.disabled = false; sw.textContent = `교체 (${i + 1}번 칸)`; }
}

/** First line of the fail screen: the exact cause with this fight's numbers. */
export function failCause(e) {
  const g = e.gimmick && GIMMICKS[e.gimmick];
  const gim = g ? ` (보스 기믹 '${g.name}' 중)` : '';
  const [title, cause] = baseCause(e);
  const greed = e.reason === 'snap' && e.gold ? ' 골든존에서 욕심을 냈어요. 끊김 바로 아래니 조금씩만 머무르세요.' : '';
  return [title, cause + gim + greed];
}

function baseCause(e) {
  if (e.reason === 'snap' && e.jolt) return ['줄이 끊어졌다!', '돌진이 시작될 때 감고 있어서 텐션이 확 튀었어요. 꼬리를 틀면 바로 손을 떼세요.'];
  if (e.reason === 'snap') {
    const how = e.dashHold > 0.05 ? `돌진 중에 ${sec1(e.dashHold)}초 동안 감았어요` : `${sec1(e.holdRun)}초 동안 쉬지 않고 감았어요`;
    return ['줄이 끊어졌다!', `${how}. 텐션이 끝까지 오르면 바로 손을 떼세요.`];
  }
  if (e.reason === 'slack') {
    return ['물고기가 빠졌다', `텐션 ${Math.round(e.lo)} 아래로 ${sec1(e.slack)}초 동안 느슨했어요. 쉬는 틈에 감아 주세요.`];
  }
  return ['줄이 다 풀렸다', `물고기가 ${e.D.toFixed(1)}m까지 도망갔어요 (한계 ${e.limit.toFixed(0)}m). 돌진이 끝나면 바로 감으세요.`];
}

export function failHTML({ end, outcome, run, fish }) {
  const [title, cause] = failCause(end);
  const left = Math.max(0, end.D).toFixed(1);
  let buttons, note;
  if (outcome === 'rescue') {
    note = `거의 잡았어요! (${left}m 남기고 놓침) 물고기 체력이 30% 깎인 채로 한 번 더 도전할 수 있어요.`;
    buttons = '<button class="cta" type="button" data-a="rescue" data-focus>한 번 더!</button>';
  } else if (outcome === 'bossRetry') {
    note = '보스에게는 한 번 더 도전할 수 있어요. 장비는 그대로예요. 다시 지면 귀환합니다.';
    buttons = '<button class="cta" type="button" data-a="retry" data-focus>재도전</button>';
  } else {
    note = `여분 줄 1개를 썼어요. 남은 여분 줄 ${esc(run.lines)}개.`;
    buttons = '<button class="cta" type="button" data-a="retry" data-focus>다시 던지기</button>';
  }
  return `<h2>${title}</h2>
  <p><b>${cause}</b></p>
  <p class="sub">${esc(fish.name)} · ${note}</p>
  ${buttons}
  <button class="cta alt" type="button" data-a="giveup">항구로 돌아가기</button>`;
}

export function pauseHTML({ F, lefty = false }) {
  return `<h2>일시정지</h2>
  <p>${esc(F.fish.name)} · 남은 거리 ${esc(Math.max(0, F.D).toFixed(1))}m · 텐션 ${esc(Math.round(F.T))}</p>
  <p class="sub">계속하면 3초 뒤에 다시 시작해요. 그동안 물고기도 멈춰 있어요.</p>
  <button class="cta" type="button" data-a="resume" data-focus>계속하기</button>
  <button class="cta alt" type="button" data-a="log">물고기 도감</button>
  ${leftyHTML(lefty)}
  <button class="cta alt" type="button" data-a="giveup">항구로 돌아가기</button>`;
}

const SUMMARY_TITLE = { lines: '여분 줄이 떨어졌다', boss: '보스에게 졌다', giveup: '항구로 귀환', complete: '탐사 완료!' };

export function summaryHTML({ run, reason, byId }) {
  const names = run.catches.map(c => byId.get(c.id)).filter(Boolean);
  const list = names.length ? names.map(f => esc(f.name) + (f.boss ? ' (보스)' : '')).join(', ') : '없음';
  const best = run.catches.reduce((a, c) => (a == null || c.sec < a ? c.sec : a), null);
  const deep = zoneInfo(deepestReached(run));
  return `<h2>${esc(SUMMARY_TITLE[reason] || SUMMARY_TITLE.giveup)}</h2>
  <div class="summary">
    출발: ${esc(zoneInfo(run.startZone).name)} → 도달: ${esc(deep.name)}<br>
    낚은 물고기 ${esc(run.catches.length)}마리 · 보스 ${esc(run.bossesCleared.length)}마리 · 실패 ${esc(run.fails)}번<br>
    ${best != null ? `가장 빠른 포획 ${sec1(best)}초<br>` : ''}
    ${list}
  </div>
  <button class="cta" type="button" data-a="harbour" data-focus>항구로</button>`;
}

function logItem(f, store) {
  const e = store.entry(f.id);
  const boss = f.boss ? ' boss' : '';
  if (e) {
    const bits = [`×${esc(e.count)}`];
    if (e.bestSec) bits.push(`최고 ${esc(sec1(e.bestSec))}초`);
    const meta = [];
    if (e.firstAt) meta.push(date(e.firstAt));
    if (e.maxSize) meta.push(`최대 ${esc(e.maxSize)}cm`);
    if (e.firstTry) meta.push(`${esc(e.firstTry)}번째 시도`);
    return `<div class="logitem${boss}" title="${esc(f.lore)}">${iconHTML(f, 64, 40, false)}<b>${esc(f.name)}</b>
      ${bits.join(' · ')}<br><span class="sub">${meta.join(' · ')}</span></div>`;
  }
  if (store.isSeen(f.id)) {
    return `<div class="logitem seen${boss}">${iconHTML(f, 64, 40, true)}<b>${esc(f.name)} <span class="sub">목격</span></b>
      <span class="sub">${esc(fishHint(f))}</span></div>`;
  }
  return `<div class="logitem unk${boss}">${iconHTML(f, 64, 40, true)}<b>???</b><span class="sub">${f.boss ? '보스' : esc(RARITY_LABEL[f.rarity] || '')}</span></div>`;
}

export function logHTML({ fish, zones, store }) {
  const caught = fish.filter(f => store.isCaught(f.id)).length;
  const sections = zones.filter(z => zoneHasFish(z.id, fish)).map(z => {
    const inZone = fish.filter(f => f.zone === z.id).sort((a, b) => (a.boss - b.boss));
    const got = inZone.filter(f => store.isCaught(f.id)).length;
    return `<h3 class="logzone">${esc(z.id)}. ${esc(z.name)} <small>${esc(z.depthLabel)} · ${got}/${inZone.length}</small></h3>
    <div class="loglist">${inZone.map(f => logItem(f, store)).join('')}</div>`;
  }).join('');
  return `<h2>물고기 도감</h2>
  <p class="sub">${caught}/${fish.length}마리 · 구역의 절반을 모으면 장비 재충전 −10%, 전부 모으면 보스 예고 +0.2초</p>
  ${sections}
  <button class="cta" type="button" data-a="closelog" data-focus>닫기</button>`;
}
