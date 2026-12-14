// Settings: volumes, haptics, left-hand mode, reduce motion, rune preview, data reset, version.
import { h, btn } from '../dom.js';
import { createBackdrop } from './backdrop.js';

function slider(label, value, onInput, cls) {
  const out = h('span.sl-val', `${Math.round(value * 100)}`);
  const input = h('input.range', { type: 'range', min: '0', max: '100', step: '5', value: String(Math.round(value * 100)), 'aria-label': label });
  const paint = () => input.style.setProperty('--v', `${input.value}%`);
  input.addEventListener('input', () => { out.textContent = input.value; paint(); onInput(Number(input.value) / 100, false); });
  input.addEventListener('change', () => onInput(Number(input.value) / 100, true));
  paint();
  return h(`div.set-row.slider.${cls}`, h('span.set-label', label), input, out);
}

function toggle(label, desc, value, onChange, cls) {
  const b = h(`button.switch${value ? '.on' : ''}`, { type: 'button', role: 'switch', 'aria-checked': String(!!value), 'aria-label': label }, h('i'));
  const row = h(`div.set-row.toggle.${cls}`, h('div.grow', h('div.set-label', label), desc ? h('p.small.muted', desc) : null), b);
  row.addEventListener('click', () => {
    value = !value;
    b.classList.toggle('on', value); b.setAttribute('aria-checked', String(value));
    onChange(value);
  });
  return row;
}

export function settingsScene(app, { inRun = false } = {}) {
  const s = app.settings;
  const save = app.save;
  const bd = inRun ? null : createBackdrop(app, { theme: 'crypt', dim: 0.6 });
  const set = (k, v, persist = true) => { s[k] = v; app.applySettings(); if (persist) save.setSetting(k, v); };

  const sound = h('section.set-group.frame',
    h('h3', '소리와 진동'),
    slider('효과음', s.sfx, (v, done) => { set('sfx', v, done); if (done) app.audio.play('perfect'); }, 's-sfx'),
    slider('배경음', s.music, (v, done) => set('music', v, done), 's-music'),
    toggle('진동', '피격·보스 등장·완벽 판정 때 휴대폰이 떨려요.', s.haptics, (v) => { set('haptics', v); if (v) app.audio.haptic('perfect'); }, 's-haptics'));
  const play = h('section.set-group.frame',
    h('h3', '조작과 화면'),
    toggle('왼손 모드', '조이스틱을 오른쪽, 룬 그리기를 왼쪽으로 바꿔요.', s.lefty, (v) => set('lefty', v), 's-lefty'),
    toggle('룬 미리보기', '그리는 중에 어떤 룬으로 보이는지 흐리게 알려 줘요.', s.showPreview, (v) => set('showPreview', v), 's-preview'),
    toggle('움직임 줄이기', '화면 흔들림과 번쩍임을 줄여요. 다음 판부터 적용돼요.', s.reduceMotion, (v) => set('reduceMotion', v), 's-motion'));
  const data = h('section.set-group.frame',
    h('h3', '데이터'),
    h('p.small.muted', '성향 테스트 결과, 도감, 최고 기록, 이어하기 기록을 모두 지워요. 설정은 그대로 남아요.'),
    btn('기록 초기화', () => app.scenes.push('confirm', {
      title: '정말 모든 기록을 지울까요?', text: '지운 기록은 되돌릴 수 없어요.', ok: '모두 지우기', danger: true,
      onOk: () => { save.reset(); app.toast('기록을 모두 지웠어요.'); app.scenes.go('title'); },
    }), { kind: 'danger', cls: 'b-reset' }),
    h('div.about.small',
      h('div', h('span.muted', '버전 '), h('b.version', `v${app.version}`)),
      h('div.muted', '글꼴: 갈무리(Galmuri) · SIL 오픈 폰트 라이선스'),
      app.mods && app.mods.stubs.length ? h('div.muted', `임시 모듈: ${app.mods.stubs.join(', ')}`) : null));

  const el = h('div.settings',
    h('div.title-bar',
      btn('뒤로', () => app.scenes.back(), { kind: 'ghost', cls: 'back-btn b-back', sound: '' }),
      h('h2', '설정')),
    h('div.scroll.set-body', h('div.set-cols', h('div.set-col', sound, data), h('div.set-col', play))));

  return {
    el, overlay: inRun,
    render(ctx, t) { if (bd) bd.render(ctx, t); },
    exit() { save.flush(); },
  };
}
