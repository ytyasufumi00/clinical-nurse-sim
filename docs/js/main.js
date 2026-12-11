// =========================================================
// ゲーム進行・画面更新
// =========================================================
import { fetchCases, sendChat, isDemoMode } from './api.js';
import { createNurse } from './nurse.js';
import { createDoctor } from './doctor.js';
import { CHARACTERS, AUTO, resolveCharacter } from './characters.js';
import { initVoice, speak, cancelSpeech } from './voice.js';

const el = id => document.getElementById(id);
const ui = {
  caseSelect: el('caseSelect'),
  charSelect: el('charSelect'),
  brandBadge: el('brandBadge'),
  demoBtn: el('demoBtn'),
  resetBtn: el('resetBtn'),
  setupNotice: el('setupNotice'),
  stage: el('stage'),
  turnBadge: el('turnBadge'),
  bubble: el('bubble'),
  pitfallBanner: el('pitfallBanner'),
  voiceSelect: el('voiceSelect'),
  ttsOn: el('ttsOn'),
  log: el('log'),
  msgInput: el('msgInput'),
  sendBtn: el('sendBtn'),
  chips: document.querySelectorAll('.chip'),
  caseTitle: el('caseTitleLabel'),
  statusPill: el('patientStatusPill'),
  patientIntro: el('patientIntro'),
  patientVitals: el('patientVitals'),
  findingsList: el('findingsList'),
  findingCount: el('findingCount'),
  pearlPanel: el('pearlPanel'),
  pearlResultTitle: el('pearlResultTitle'),
  pearlScore: el('pearlScore'),
  pearlDiagnosis: el('pearlDiagnosis'),
  pearlPitfall: el('pearlPitfall'),
  pearlText: el('pearlText'),
  nextCaseBtn: el('nextCaseBtn'),
  retryCaseBtn: el('retryCaseBtn'),
  rawJson: el('rawJson')
};

// 相棒キャラ（同じメソッドを持つ描画オブジェクト）。表示中のものだけ操作する
const actors = { nurse: createNurse(ui.stage), doctor: createDoctor(ui.stage) };
const actor = () => actors[state.character];
const persona = () => CHARACTERS[state.character];
initVoice(ui.voiceSelect);

const PREF_KEY = 'cps.character';

const STATUS_LABEL = {
  stable:   '状態：安定',
  caution:  '状態：要注意',
  critical: '状態：急変・危険',
  cleared:  '状態：改善・クリア'
};
const DIFF_CLASS = { '初級': 'easy', '中級': 'mid', '上級': 'hard' };
const EMPTY_FINDINGS = 'まだ追加所見はありません。問診・身体診察・検査をオーダーしてみましょう。';

let cases = [];
const state = {
  caseIdx: 0,
  history: [],   // {role:'user'|'model', text}
  findings: [],
  turn: 0,
  pitfalls: 0,
  busy: false,
  finished: false,
  character: 'nurse'
};

// ---------------------------------------------------------
// 表示ヘルパー
// ---------------------------------------------------------
function say(text, emotion) {
  ui.bubble.textContent = text;
  const a = actor();
  speak(text, emotion, {
    enabled: ui.ttsOn.checked,
    character: state.character,
    onStart: a.startTalking,
    onEnd: a.stopTalking
  });
}

function addLog(role, text) {
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.textContent = text;
  ui.log.appendChild(div);
  ui.log.scrollTop = ui.log.scrollHeight;
}

function setStatus(status) {
  const key = STATUS_LABEL[status] ? status : 'stable';
  ui.statusPill.className = `status-pill ${key}`;
  ui.statusPill.textContent = STATUS_LABEL[key];
}

function renderFindings() {
  ui.findingCount.textContent = `${state.findings.length}件`;
  ui.findingsList.innerHTML = '';
  const items = state.findings.length ? state.findings : [null];
  items.forEach(item => {
    const li = document.createElement('li');
    if (item === null) {
      li.className = 'findings-empty';
      li.textContent = EMPTY_FINDINGS;
    } else {
      li.textContent = item;
    }
    ui.findingsList.appendChild(li);
  });
}

function updateControls() {
  const locked = state.busy || state.finished || cases.length === 0;
  ui.sendBtn.disabled = locked;
  ui.msgInput.disabled = state.finished || cases.length === 0;
  ui.chips.forEach(c => { c.disabled = locked; });
  actor().setIdleLabel(state.finished ? '症例終了' : '待機中');
}

function showPitfall(message) {
  ui.pitfallBanner.textContent = `⚠️ ピットフォール警告：${message || '危険な処置または落とし穴が検知されました！'}`;
  ui.pitfallBanner.classList.add('show');
}

function hidePitfall() {
  ui.pitfallBanner.classList.remove('show');
  ui.pitfallBanner.textContent = '';
}

// クリア／失敗時の解説。本文は GAS が返す症例データの固定テキストのみを表示する
function showPearl(cleared, pearl) {
  state.finished = true;
  ui.pearlPanel.classList.toggle('failed', !cleared);
  ui.pearlPanel.classList.add('show');
  ui.pearlResultTitle.textContent = cleared ? persona().clearedTitle : persona().failedTitle;
  ui.pearlScore.textContent = `${state.turn}ターン / 警告${state.pitfalls}回`;
  ui.pearlDiagnosis.textContent = pearl?.diagnosis || '（解説を取得できませんでした）';
  ui.pearlPitfall.textContent = pearl?.pitfall || '';
  ui.pearlText.textContent = pearl?.clinicalPearl || '';
  setStatus(cleared ? 'cleared' : 'critical');
  setTimeout(() => ui.pearlPanel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
}

// ---------------------------------------------------------
// 症例の読み込み
// ---------------------------------------------------------
function loadCase(idx) {
  if (!cases.length) return;
  state.caseIdx = idx;
  const c = cases[idx];
  cancelSpeech();
  actor().stopTalking();
  actor().setThinking(false);
  applyCharacter(resolveCharacter(ui.charSelect.value, c.difficulty));

  Object.assign(state, { history: [], findings: [], turn: 0, pitfalls: 0, busy: false, finished: false });

  ui.caseSelect.value = String(idx);
  ui.caseTitle.textContent = '';
  const badge = document.createElement('span');
  badge.className = `diff-badge diff-${DIFF_CLASS[c.difficulty] || 'mid'}`;
  badge.textContent = c.difficulty || '中級';
  ui.caseTitle.append(badge, c.title);
  ui.patientIntro.textContent = c.patientSummary;
  ui.patientVitals.textContent = c.initialVitals;
  ui.turnBadge.textContent = 'TURN 0';
  setStatus('caution');
  actor().setExpression('normal');
  renderFindings();
  hidePitfall();
  ui.pearlPanel.classList.remove('show', 'failed');
  ui.rawJson.textContent = '{}';

  ui.log.innerHTML = '';
  const opening = persona().opening(c);
  ui.bubble.textContent = opening;
  addLog('ai', `${persona().logName}：${opening}`);
  updateControls();
}

// ---------------------------------------------------------
// 指示の送信
// ---------------------------------------------------------
async function sendOrder() {
  const text = ui.msgInput.value.trim();
  if (!text || state.busy || state.finished || !cases.length) return;

  const c = cases[state.caseIdx];
  state.busy = true;
  state.turn += 1;
  ui.msgInput.value = '';
  ui.turnBadge.textContent = `TURN ${state.turn}`;
  addLog('user', `研修医：${text}`);
  updateControls();

  const a = actor();
  const who = persona();
  a.setThinking(true);
  ui.bubble.textContent = who.thinking;

  try {
    const { result, pearl } = await sendChat(c.id, state.history, text, state.character);
    ui.rawJson.textContent = JSON.stringify(result, null, 2);

    const emotion = result.game_state === 'cleared' ? 'happy'
      : result.game_state === 'failed' ? 'panic'
      : result.emotion;
    a.setExpression(emotion);
    setStatus(result.patient_status);
    addLog('ai', `${who.logName}：${result.reply}`);

    (result.new_findings || []).forEach(item => {
      const s = String(item || '').trim();
      if (s && !state.findings.includes(s)) state.findings.push(s);
    });
    renderFindings();

    if (result.pitfall_triggered) {
      state.pitfalls += 1;
      showPitfall(result.pitfall_message);
    } else {
      hidePitfall();
    }

    state.history.push({ role: 'user', text });
    state.history.push({ role: 'model', text: JSON.stringify(result) });

    a.setThinking(false);
    say(result.reply || who.fallbackReply, emotion);

    if (result.game_state === 'cleared') showPearl(true, pearl);
    else if (result.game_state === 'failed') showPearl(false, pearl);
  } catch (err) {
    // 失敗したターンは数えない（入力を戻して再送しやすくする）
    state.turn -= 1;
    ui.turnBadge.textContent = `TURN ${state.turn}`;
    ui.msgInput.value = text;
    addLog('sys', `通信エラー：${err.message}`);
    ui.bubble.textContent = who.errorReply(err.message);
    a.setExpression('worry');
  } finally {
    a.setThinking(false);
    state.busy = false;
    updateControls();
    if (!state.finished && window.matchMedia('(pointer: fine)').matches) ui.msgInput.focus();
  }
}

// ---------------------------------------------------------
// イベント
// ---------------------------------------------------------
ui.sendBtn.addEventListener('click', sendOrder);
ui.msgInput.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.isComposing) sendOrder();
});
ui.chips.forEach(btn => {
  btn.addEventListener('click', () => {
    if (state.busy || state.finished) return;
    ui.msgInput.value = btn.dataset.quick;
    ui.msgInput.focus();
  });
});
ui.caseSelect.addEventListener('change', () => loadCase(Number(ui.caseSelect.value)));
ui.resetBtn.addEventListener('click', () => loadCase(state.caseIdx));
ui.retryCaseBtn.addEventListener('click', () => loadCase(state.caseIdx));
ui.nextCaseBtn.addEventListener('click', () => {
  loadCase((state.caseIdx + 1) % cases.length);
  ui.stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
});

// API なしで表情と音声を試せるデモ（表示中の相棒のセリフで）
let demoStep = 0;
ui.demoBtn.addEventListener('click', () => {
  const seq = persona().demo;
  const item = seq[demoStep++ % seq.length];
  actor().setExpression(item.expr);
  say(item.text, item.expr);
});

// 相棒の切り替え（会話の途中なら確認してから症例をやり直す）
let prevPref = AUTO;
ui.charSelect.addEventListener('change', () => {
  if (state.turn > 0 && !state.finished &&
      !confirm('相棒を変えると、この症例は最初からやり直しになります。よろしいですか？')) {
    ui.charSelect.value = prevPref;
    return;
  }
  prevPref = ui.charSelect.value;
  try { localStorage.setItem(PREF_KEY, prevPref); } catch (_) { /* 保存できなくても続行 */ }
  if (cases.length) loadCase(state.caseIdx);
  else applyCharacter(resolveCharacter(prevPref, '中級'));
  const c = cases[state.caseIdx];
  if (c && prevPref !== AUTO && state.character !== prevPref) {
    addLog('sys', `${CHARACTERS[prevPref].name}は${CHARACTERS[prevPref].difficulties.join('・')}の症例を担当します。この症例は${persona().name}が担当します。`);
  }
});

/** 相棒の表示を切り替える（ステージの見た目・ヘッダー表示） */
function applyCharacter(id) {
  if (state.character !== id) {
    actor().stopTalking();
    actor().setThinking(false);
  }
  state.character = id;
  ui.stage.classList.toggle('char-doctor', id === 'doctor');
  ui.brandBadge.textContent = persona().badge;
  document.title = `Clinical Pearl Sim // ${persona().badge}`;
}

// ---------------------------------------------------------
// 起動
// ---------------------------------------------------------
async function boot() {
  try { prevPref = localStorage.getItem(PREF_KEY) || AUTO; } catch (_) { prevPref = AUTO; }
  if (!CHARACTERS[prevPref]) prevPref = AUTO;
  ui.charSelect.value = prevPref;
  applyCharacter(resolveCharacter(prevPref, '初級'));
  actor().setExpression('normal');
  renderFindings();
  if (isDemoMode) {
    ui.setupNotice.textContent = 'デモモードで起動しています（js/config.js の GAS_URL が未設定）。症例データにはつながりません。';
    ui.setupNotice.classList.add('show');
  }
  ui.bubble.textContent = '症例データを読み込んでいます……';
  updateControls();
  try {
    cases = await fetchCases();
    if (!cases.length) throw new Error('有効な症例がありません（スプレッドシートの enabled を確認してください）');
    ui.caseSelect.innerHTML = '';
    cases.forEach((c, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      const tags = [c.difficulty || '中級', c.department].filter(Boolean).join('・');
      opt.textContent = `【${tags}】${c.title}`;
      ui.caseSelect.appendChild(opt);
    });
    loadCase(0);
  } catch (err) {
    cases = [];
    ui.bubble.textContent = persona().loadError(err.message);
    actor().setExpression('worry');
    addLog('sys', `症例読み込みエラー：${err.message}`);
    updateControls();
  }
}
boot();
