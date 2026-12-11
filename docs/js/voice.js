// =========================================================
// 音声読み上げ（Web Speech API / speechSynthesis）
// - Edge のクラウド音声（"Online" を含む名前）は無音化しやすいので、
//   ローカルの日本語音声を自動で優先する
// - cancel() 直後の speak() が無音になるブラウザがあるため 60ms 待つ
// - スマホ（特に iPhone の Safari）は「タップした瞬間の処理の中」で一度読み上げないと
//   以後の読み上げを許可しない。最初のタップで無音の読み上げを1回して許可を取る（unlock）
// - 再生中の発話オブジェクトは変数に持っておく（途中で破棄されて onend が来なくなるのを防ぐ）
// - Android の Chrome は音声（voice）を指定すると無音になる端末がある。Android では既定で
//   「端末の標準音声」（voice を指定せず lang=ja-JP だけ渡す）を使い、手動で選んだときだけ指定する
// - 読み上げに失敗したら、音声バーにエラー名を出す（原因の切り分け用）
// =========================================================

const synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
const CANCEL_GAP_MS = 60;
const busy = () => !!synth && (synth.speaking || synth.pending);
const IS_ANDROID = /Android/i.test(navigator.userAgent || '');
const AUTO_VALUE = '-1'; // 「端末の標準音声」：voice を指定しない

// 話速・ピッチは各キャラの manifest.json（voice）で決め、全体の速さは画面のスライダーで倍率をかける
const RATE_KEY = 'cps.rateScale';
const RATE_MIN = 0.6;
const RATE_MAX = 2.0;
let rateScale = 1;
try {
  const saved = Number(localStorage.getItem(RATE_KEY));
  if (saved >= RATE_MIN && saved <= RATE_MAX) rateScale = saved;
} catch (_) { /* 保存できない環境では 1.0 */ }

let current = null;   // 再生中の SpeechSynthesisUtterance（破棄防止）
let unlocked = false;

let voices = [];
let selectEl = null;
let userPicked = false; // 手動で選んだときだけ、音声リスト更新後も選択を引き継ぐ
let statusEl = null;

function showStatus(msg) {
  if (!statusEl) return;
  statusEl.textContent = msg || '';
  statusEl.hidden = !msg;
}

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
  if (IS_ANDROID) {
    const opt = document.createElement('option');
    opt.value = AUTO_VALUE;
    opt.textContent = '端末の標準音声（おすすめ）';
    selectEl.appendChild(opt);
  }
  voices.forEach((v, i) => {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = v.name;
    selectEl.appendChild(opt);
  });
  // 音声リストは後から追加で届くことがある（Edge 等）。自動選択のままなら毎回ローカル優先の先頭に戻す
  const keep = userPicked ? voices.findIndex(v => v.name === prevName) : -1;
  selectEl.value = keep >= 0 ? String(keep) : (IS_ANDROID ? AUTO_VALUE : '0');
}

/** 名前に指定の語を含む日本語のローカル音声（Online 以外）を、指定順に探す */
function preferredVoice(names) {
  for (const n of names) {
    const hit = voices.find(x => x.name.includes(n) && !/Online/i.test(x.name) && x.lang.toLowerCase().startsWith('ja'));
    if (hit) return hit;
  }
  return null;
}

/** 最初のタップ／クリック／キー入力の中で無音の読み上げを1回行い、以後の読み上げを許可させる */
function unlock() {
  if (unlocked || !synth) return;
  unlocked = true;
  try {
    const u = new SpeechSynthesisUtterance(' ');
    u.volume = 0;
    u.lang = 'ja-JP';
    synth.speak(u);
  } catch (_) { /* 失敗しても通常の読み上げは試す */ }
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(t => document.removeEventListener(t, unlock, true));
}

export function initVoice(voiceSelectEl) {
  selectEl = voiceSelectEl;
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(t => document.addEventListener(t, unlock, true));
  if (!synth) {
    selectEl.innerHTML = '<option>このブラウザは読み上げ非対応</option>';
    selectEl.disabled = true;
    return;
  }
  statusEl = document.createElement('span');
  statusEl.className = 'voice-status';
  statusEl.hidden = true;
  selectEl.parentElement?.appendChild(statusEl);
  selectEl.addEventListener('change', () => { userPicked = true; showStatus(''); });
  loadVoices();
  synth.addEventListener?.('voiceschanged', loadVoices);
}

export function cancelSpeech() {
  // 何も読んでいないときの cancel() は、直後の読み上げを無音にするブラウザがあるので呼ばない
  if (busy()) synth.cancel();
}

export const speechAvailable = !!synth;

/** 全体の読み上げ速度（倍率）。キャラ・感情ごとの話速にかける */
export function getRateScale() { return rateScale; }
export function setRateScale(v) {
  rateScale = Math.min(RATE_MAX, Math.max(RATE_MIN, Number(v) || 1));
  try { localStorage.setItem(RATE_KEY, String(rateScale)); } catch (_) { /* 保存できなくても続行 */ }
  return rateScale;
}
/** 実際に使う話速（ブラウザが受け付ける範囲 0.1〜10 のうち、聞き取れる範囲に収める） */
export function effectiveRate(baseRate = 1) {
  return Math.min(2.5, Math.max(0.4, baseRate * rateScale));
}

/**
 * 読み上げる。読めない（非対応・空文字）ときは false を返し、何も呼ばない
 * @param {string} text
 * @param {{rate:number, pitch:number}} tone
 * @param {{onStart:Function, onEnd:Function, onBoundary?:(charIndex:number)=>void}} cb
 */
export function speak(text, tone, { onStart, onEnd, onBoundary }) {
  if (!synth || !text) return false;
  const make = () => {
    if (!voices.length) loadVoices(); // スマホでは音声リストが遅れて届くことがある
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ja-JP';
    utter.rate = tone?.rate ?? 1;
    utter.pitch = tone?.pitch ?? 1;
    let v = voices[Number(selectEl?.value)]; // 「端末の標準音声」(-1) なら undefined → 指定しない
    // 手動で選んでいなければ、キャラに合う声（男性の声など）を優先。Android は無音化を避けて指定しない
    if (!userPicked && !IS_ANDROID && tone?.prefer?.length) v = preferredVoice(tone.prefer) || v;
    if (v && v.lang.toLowerCase().startsWith('ja')) utter.voice = v; // 日本語以外の音声は渡さない（無音になる）
    return utter;
  };
  let started = false;
  let retried = false;
  const play = utter => {
    utter.onstart = () => { started = true; showStatus(''); onStart(); };
    utter.onend = () => { if (current === utter) current = null; onEnd(); };
    utter.onerror = e => {
      // 取り消しによる中断は「終了」と同じ扱い。それ以外のエラーで未開始なら1回だけやり直す
      const err = e?.error || 'unknown';
      const aborted = err === 'interrupted' || err === 'canceled';
      if (!started && !retried && !aborted) return retry();
      if (!aborted) showStatus(`⚠ 読み上げ失敗（${err}）`);
      utter.onend();
    };
    if (onBoundary) utter.onboundary = e => onBoundary(e.charIndex);
    current = utter;
    if (synth.paused) synth.resume(); // Android の Chrome で一時停止状態のまま止まることがある
    synth.speak(utter);
  };
  // 開始前にエラーになったとき：取り消してから作り直して1回だけ再挑戦
  const retry = () => {
    if (retried) return;
    retried = true;
    current = null;
    synth.cancel();
    setTimeout(() => play(make()), CANCEL_GAP_MS);
  };
  if (busy()) {
    synth.cancel();
    setTimeout(() => play(make()), CANCEL_GAP_MS);
  } else {
    play(make()); // 何も読んでいなければすぐ読む（タップ直後なら iPhone でも許可される）
  }
  return true;
}
