// =========================================================
// 音声読み上げ（Web Speech API / speechSynthesis）
// - Edge のクラウド音声（"Online" を含む名前）は無音化しやすいので、
//   ローカルの日本語音声を自動で優先する
// - cancel() 直後の speak() が無音になるブラウザがあるため 60ms 待つ
// =========================================================

const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
const CANCEL_GAP_MS = 60;

// 話速・ピッチは各キャラの manifest.json（voice）で決める

let voices = [];
let selectEl = null;
let userPicked = false; // 手動で選んだときだけ、音声リスト更新後も選択を引き継ぐ

function rankVoice(v) {
  // 小さいほど優先：ローカルかつ非 Online → ローカル → その他
  const online = /Online/i.test(v.name);
  if (v.localService && !online) return 0;
  if (!online) return 1;
  return 2;
}

function loadVoices() {
  if (!synth) return;
  const all = synth.getVoices();
  const ja = all.filter(v => v.lang.toLowerCase().startsWith('ja'));
  voices = (ja.length ? ja : all).slice().sort((a, b) => rankVoice(a) - rankVoice(b));

  if (!selectEl) return;
  const prevName = selectEl.selectedOptions[0]?.textContent;
  selectEl.innerHTML = '';
  voices.forEach((v, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = v.name;
    selectEl.appendChild(opt);
  });
  // 音声リストは後から追加で届くことがある（Edge 等）。自動選択のままなら毎回ローカル優先の先頭に戻す
  const keep = userPicked ? voices.findIndex(v => v.name === prevName) : -1;
  selectEl.value = String(keep >= 0 ? keep : 0);
}

export function initVoice(voiceSelectEl) {
  selectEl = voiceSelectEl;
  if (!synth) {
    selectEl.innerHTML = '<option>このブラウザは読み上げ非対応</option>';
    selectEl.disabled = true;
    return;
  }
  selectEl.addEventListener('change', () => { userPicked = true; });
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

export function cancelSpeech() {
  synth?.cancel();
}

export const speechAvailable = !!synth;

/**
 * 読み上げる。読めない（非対応・空文字）ときは false を返し、何も呼ばない
 * @param {string} text
 * @param {{rate:number, pitch:number}} tone
 * @param {{onStart:Function, onEnd:Function, onBoundary?:(charIndex:number)=>void}} cb
 */
export function speak(text, tone, { onStart, onEnd, onBoundary }) {
  if (!synth || !text) return false;
  synth.cancel();
  setTimeout(() => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = tone?.rate ?? 1;
    utter.pitch = tone?.pitch ?? 1;
    const v = voices[Number(selectEl?.value)];
    if (v) utter.voice = v;
    utter.onstart = onStart;
    utter.onend = onEnd;
    utter.onerror = onEnd;
    if (onBoundary) utter.onboundary = e => onBoundary(e.charIndex);
    synth.speak(utter);
  }, CANCEL_GAP_MS);
  return true;
}
