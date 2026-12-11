// =========================================================
// ナースちゃん描画（SVG 版）
// main.js からは下の createNurse() が返すメソッドだけを使う。
// 将来、立ち絵画像の差分（口閉じ/口開け等）に差し替えるときは、
// 同じメソッドを持つ別の実装を作り、main.js の import 先を変えればよい。
// =========================================================

export const EXPRESSIONS = ['normal', 'worry', 'panic', 'hint', 'happy'];

// 表情ごとの眉・閉じた口の形（SVG path）
const FACE = {
  normal: { browL: 'M98,97 Q108,93 117,97', browR: 'M143,97 Q152,93 162,97', mouth: 'M121,137 Q130,144 139,137', eyes: 'eyesNormal' },
  hint:   { browL: 'M98,97 Q108,93 117,97', browR: 'M143,97 Q152,93 162,97', mouth: 'M121,137 Q130,144 139,137', eyes: 'eyesNormal' },
  worry:  { browL: 'M97,99 Q108,92 118,95', browR: 'M142,95 Q152,92 163,99', mouth: 'M122,140 Q130,136 138,140', eyes: 'eyesWorry' },
  panic:  { browL: 'M96,100 Q108,88 118,93', browR: 'M142,93 Q152,88 164,100', mouth: 'M121,141 Q130,133 139,141', eyes: 'eyesPanic' },
  happy:  { browL: 'M98,94 Q108,89 117,94', browR: 'M143,94 Q152,89 162,94', mouth: 'M118,136 Q130,148 142,136', eyes: 'eyesHappy' }
};
const EYE_IDS = ['eyesNormal', 'eyesWorry', 'eyesPanic', 'eyesHappy'];

export function createNurse(stage) {
  const $ = id => stage.querySelector(`#${id}`);
  const browL = $('browL');
  const browR = $('browR');
  const eyelids = $('eyelids');
  const mouthIdle = $('mouthIdle');
  const mouthTalk = $('mouthTalk');
  const mouthOuter = $('mouthOuter');
  const mouthTongue = $('mouthTongue');
  const hud = $('hudState');

  let current = 'normal';
  let mouthTimer = null;
  const PREFIX = 'NURSE // ';
  let idleHud = PREFIX + '待機中';

  // ランダムまばたき（パニック・喜び中はしない）
  (function scheduleBlink() {
    setTimeout(() => {
      if (current !== 'happy' && current !== 'panic') {
        eyelids.style.display = 'inline';
        setTimeout(() => { eyelids.style.display = 'none'; }, 125);
      }
      scheduleBlink();
    }, 2300 + Math.random() * 3200);
  })();

  function setExpression(expr) {
    current = EXPRESSIONS.includes(expr) ? expr : 'normal';
    EXPRESSIONS.forEach(e => stage.classList.remove(`expr-${e}`));
    stage.classList.add(`expr-${current}`);

    const face = FACE[current];
    EYE_IDS.forEach(id => { $(id).style.display = id === face.eyes ? 'inline' : 'none'; });
    browL.setAttribute('d', face.browL);
    browR.setAttribute('d', face.browR);
    mouthIdle.setAttribute('d', face.mouth);
  }

  function startTalking() {
    stage.classList.add('speaking');
    hud.textContent = PREFIX + '報告中';
    mouthIdle.style.display = 'none';
    mouthTalk.style.display = 'inline';
    clearInterval(mouthTimer);
    mouthTimer = setInterval(() => {
      const ry = 2.5 + Math.random() * 7.5;
      const rx = 5.5 + Math.random() * 5;
      mouthOuter.setAttribute('ry', ry.toFixed(1));
      mouthOuter.setAttribute('rx', rx.toFixed(1));
      mouthTongue.style.display = ry > 5 ? 'inline' : 'none';
    }, 90);
  }

  function stopTalking() {
    clearInterval(mouthTimer);
    mouthTimer = null;
    stage.classList.remove('speaking');
    mouthTalk.style.display = 'none';
    mouthIdle.style.display = 'inline';
    hud.textContent = idleHud;
  }

  function setThinking(on) {
    stage.classList.toggle('thinking', on);
    if (on) hud.textContent = PREFIX + '確認・オーダー実行中…';
    else if (!stage.classList.contains('speaking')) hud.textContent = idleHud;
  }

  /** 発話していないときに HUD に出す文言（待機中／症例終了） */
  function setIdleLabel(text) {
    idleHud = PREFIX + text;
    if (!stage.classList.contains('speaking') && !stage.classList.contains('thinking')) {
      hud.textContent = text;
    }
  }

  return { setExpression, startTalking, stopTalking, setThinking, setIdleLabel };
}
