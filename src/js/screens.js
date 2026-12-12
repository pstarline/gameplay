// HTML for the overlay screens. Every piece of data text goes through esc().
// Buttons carry data-a (action) and optional data-z / data-i / data-slot;
// main.js handles them with one delegated click listener.

import { esc, iconHTML } from './ui.js';
import {
  zoneInfo, zoneHasFish, zoneBoss, RARITY_LABEL, SIZE_LABEL, ENCOUNTERS, SPARE_LINES,
  isBossEncounter, deepestReached,
} from './run.js';
import { isEquipped } from './buffs.js';

const rarTag = f => `<span class="rar ${esc(f.rarity)}">${esc(RARITY_LABEL[f.rarity] || f.rarity)}</span>`;
const sec1 = s => (Math.round(s * 10) / 10).toFixed(1);

export function harbourHTML({ caught, total, deepest, zones }) {
  const z = zoneInfo(deepest, zones);
  return `<h2>심해 낚시꾼</h2>
  <p>항구에서 출항해 바다 깊은 곳의 주인을 낚아 올리세요.</p>
  <ol>
    <li>화면이나 아래 버튼을 <b>누르고 있으면 감기</b>, 떼면 줄이 풀려요.</li>
    <li>텐션 바늘을 <b>초록 구간</b>에 두세요. 빨간 끝에 닿으면 끊기고, 오래 느슨하면 빠져요.</li>
    <li>"꼬리를 튼다!"가 뜨면 손을 떼고, "쉬는 중"일 때 감으세요.</li>
    <li>구역마다 낚시터 ${ENCOUNTERS}곳과 보스. 여분 줄 ${SPARE_LINES}개가 다 떨어지면 귀환해요.</li>
    <li>잡은 물고기는 장비가 돼요. 1·2·3 키로도 쓸 수 있어요.</li>
  </ol>
  <p class="sub">도감 ${esc(caught)}/${esc(total)} · 가장 깊이: ${esc(z.name)}</p>
  <button class="cta" type="button" data-a="start" data-focus>출항하기</button>
  <button class="cta alt" type="button" data-a="log">물고기 도감</button>`;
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

export function spotsHTML(run) {
  const z = zoneInfo(run.zone);
  const boss = isBossEncounter(run);
  const spots = run.spots || [];
  const cards = spots.map((s, i) => `<button class="spot${s.boss ? ' boss' : ''}" type="button" data-a="spot" data-i="${i}"${i === 0 ? ' data-focus' : ''}>
      ${s.sparkle ? '<span class="spark" aria-label="반짝임">✦</span>' : ''}
      <span>${s.boss ? '보스의 둥지' : `낚시터 ${i + 1}`}</span>
      <span class="sil ${esc(s.size)}"></span>
      <small>${esc(SIZE_LABEL[s.size])}${s.sparkle ? '<br>물결이 반짝인다' : '<br>잔잔한 물결'}</small>
    </button>`).join('');
  return `<h2>${boss ? '보스 출현!' : esc(z.name)}</h2>
  <p class="sub">${esc(z.name)} · ${esc(z.depthLabel)} · ${boss ? '마지막 낚시터' : `${run.encounter + 1}/${ENCOUNTERS}번째 낚시터`}</p>
  <p>${boss ? '거대한 그림자가 다가온다. 준비되면 던지세요.' : '어느 쪽에 던질까요? 그림자 크기와 반짝임을 보세요.'}</p>
  <div class="spots${spots.length === 1 ? ' one' : ''}">${cards}</div>
  <p class="sub">여분 줄 ${esc(run.lines)}개</p>
  <button class="cta alt" type="button" data-a="giveup">항구로 돌아가기</button>`;
}

function buffCard(b) {
  const kind = b.type === 'active' ? `사용 장비 · 재충전 ${esc(b.cd)}초` : '패시브 · 항상 적용';
  return `<div class="buffcard ${esc(b.type)}"><b>${esc(b.name)}</b><p>${esc(b.desc)}</p><p>${kind}</p></div>`;
}

export function catchHTML({ fish, sec, tries, first, info, loadout, equippedSlot, runOver }) {
  const b = fish.buff;
  const group = b.type === 'passive' ? loadout.passive : loadout.active;
  let equip = '';
  if (equippedSlot != null) equip = `<p>${esc(b.name)} 장착 완료 (${equippedSlot + 1}번 칸)</p>`;
  else if (isEquipped(loadout, b)) equip = '<p>이미 장착한 장비예요.</p>';
  else {
    equip = `<p class="sub">${b.type === 'passive' ? '패시브' : '장비'} 칸을 골라 바꾸세요. 고르지 않으면 지금 장비를 유지해요.</p>
    <div class="slots${group.length === 2 ? ' two' : ''}">${group.map((g, i) => `<button type="button" data-a="equip" data-slot="${i}">
      ${g ? esc(g.name) : '빈 칸'}<small>${i + 1}번 칸</small></button>`).join('')}</div>`;
  }
  const bossLine = info.boss
    ? `<p><b>보스 격파!</b>${info.unlocked && zoneHasFish(info.unlocked) ? ` ${esc(zoneInfo(info.unlocked).name)}에서도 출발할 수 있어요.` : ''}</p>` : '';
  const nextLabel = runOver ? '결과 보기' : info.boss ? '더 깊이 내려가기' : '다음 낚시터';
  return `<h2>${esc(fish.name)} 낚음!</h2>
  <p>${rarTag(fish)}${first ? ' <span class="rar legendary">첫 포획</span>' : ''}</p>
  ${iconHTML(fish, 192, 112, false, 'bigicon')}
  <p class="sub">${sec1(sec)}초 · ${esc(tries)}번째 시도</p>
  ${bossLine}
  ${buffCard(b)}
  ${equip}
  <button class="cta" type="button" data-a="next">${nextLabel}</button>`;
}

const FAIL = {
  snap: ['줄이 끊어졌다!', '텐션이 빨간 구간 끝까지 올라갔어요. 돌진 신호가 보이면 손을 떼세요.'],
  slack: ['물고기가 빠졌다', '줄이 너무 오래 느슨했어요. 물고기가 쉴 때 감아 주세요.'],
  line: ['줄이 다 풀렸다', '물고기가 너무 멀리 도망갔어요. 쉬는 틈에 거리를 줄이세요.'],
};

export function failHTML({ reason, run, fish }) {
  const [title, tip] = FAIL[reason] || FAIL.snap;
  return `<h2>${title}</h2>
  <p>${tip}</p>
  <p class="sub">${esc(fish.name)} · 여분 줄 ${esc(run.lines)}개 남음</p>
  <button class="cta" type="button" data-a="retry" data-focus>다시 던지기</button>
  <button class="cta alt" type="button" data-a="giveup">항구로 돌아가기</button>`;
}

export function pauseHTML({ F }) {
  return `<h2>일시정지</h2>
  <p>${esc(F.fish.name)} · 남은 거리 ${esc(Math.max(0, F.D).toFixed(1))}m</p>
  <button class="cta" type="button" data-a="resume" data-focus>계속하기</button>
  <button class="cta alt" type="button" data-a="log">물고기 도감</button>
  <button class="cta alt" type="button" data-a="giveup">항구로 돌아가기</button>`;
}

const SUMMARY_TITLE = { lines: '여분 줄이 떨어졌다', giveup: '항구로 귀환', complete: '탐사 완료!' };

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

export function logHTML({ fish, zones, store }) {
  const caught = fish.filter(f => store.isCaught(f.id)).length;
  const sections = zones.filter(z => zoneHasFish(z.id, fish)).map(z => {
    const inZone = fish.filter(f => f.zone === z.id).sort((a, b) => (a.boss - b.boss));
    const got = inZone.filter(f => store.isCaught(f.id)).length;
    const items = inZone.map(f => {
      const e = store.entry(f.id);
      const cls = `logitem${f.boss ? ' boss' : ''}${e ? '' : ' unk'}`;
      if (!e) return `<div class="${cls}">${iconHTML(f, 64, 40, true)}<b>???</b>${f.boss ? '보스' : '&nbsp;'}</div>`;
      return `<div class="${cls}" title="${esc(f.lore)}">${iconHTML(f, 64, 40, false)}<b>${esc(f.name)}</b>
        ×${esc(e.count)}${e.bestSec ? ` · ${esc(sec1(e.bestSec))}초` : ''}</div>`;
    }).join('');
    return `<h3 class="logzone">${esc(z.id)}. ${esc(z.name)} <small>${esc(z.depthLabel)} · ${got}/${inZone.length}</small></h3>
    <div class="loglist">${items}</div>`;
  }).join('');
  return `<h2>물고기 도감</h2>
  <p class="sub">${caught}/${fish.length}마리 · 숫자는 잡은 횟수 · 초는 최고 기록</p>
  ${sections}
  <button class="cta" type="button" data-a="closelog" data-focus>닫기</button>`;
}
