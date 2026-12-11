// =========================================================
// 音声読み上げ（Web Speech API / speechSynthesis）
// - Edge のクラウド音声（"Online" を含む名前）は無音化しやすいので、
//   ローカルの日本語音声を自動で優先する
// - cancel() 直後の speak() が無音になるブラウザがあるため 60ms 待つ
// =========================================================

const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
const CANCEL_GAP_MS = 60;

// 相棒・感情ごとの話速・ピッチ
const TONES = {
  nurse: {
    panic:  { rate: 1.22, pitch: 1.32 },
    worry:  { rate: 0.98, pitch: 1.05 },
    happy:  { rate: 1.10, pitch: 1.28 },
    normal: { rate: 1.06, pitch: 1.18 }
  },
  // 紫苑先生：落ち着いた低め。ヤンデレ顔（worry）はゆっくり低く、激昂（panic）は速く鋭く
  doctor: {
    panic:  { rate: 1.12, pitch: 0.92 },
    worry:  { rate: 0.86, pitch: 0.80 },
    hint:   { rate: 0.94, pitch: 0.98 },
    happy:  { rate: 1.02, pitch: 1.14 },
    normal: { rate: 0.98, pitch: 1.00 }
  }
};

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

/**
 * 読み上げる。読み上げ不可・OFF のときも onStart/onEnd は呼ぶ（口パクだけ動かす）
 * @param {string} text
 * @param {string} emotion
 * @param {{enabled:boolean, character?:string, onStart:Function, onEnd:Function}} opts
 */
export function speak(text, emotion, { enabled, character = 'nurse', onStart, onEnd }) {
  if (!enabled || !synth || !text) {
    onStart();
    setTimeout(onEnd, Math.min(4000, 600 + text.length * 70));
    return;
  }
  synth.cancel();
  setTimeout(() => {
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    const table = TONES[character] || TONES.nurse;
    const tone = table[emotion] || table.normal;
    utter.rate = tone.rate;
    utter.pitch = tone.pitch;
    const v = voices[Number(selectEl?.value)];
    if (v) utter.voice = v;
    utter.onstart = onStart;
    utter.onend = onEnd;
    utter.onerror = onEnd;
    synth.speak(utter);
  }, CANCEL_GAP_MS);
}
