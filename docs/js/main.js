// =========================================================
// ゲーム進行・画面更新
// =========================================================
import { fetchCases, sendChat, isDemoMode } from './api.js';
import { createNurse } from './nurse.js';
import { initVoice, speak, cancelSpeech } from './voice.js';

const el = id => document.getElementById(id);
const ui = {
  caseSelect: el('caseSelect'),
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

const nurse = createNurse(ui.stage);
initVoice(ui.voiceSelect);

const STATUS_LABEL = {
  stable:   '状態：安定',
  caution:  '状態：要注意',
  critical: '状態：急変・危険',
  cleared:  '状態：改善・クリア'
};
const DIFF_CLASS = { '初級': 'easy', '中級': 'mid', '上級': 'hard' };
const EMPTY_FINDINGS = 'まだ追加所見はありません。ナースちゃんに問診・身体診察・検査をオーダーしてみましょう。';

let cases = [];
const state = {
  caseIdx: 0,
  history: [],   // {role:'user'|'model', text}
  findings: [],
  turn: 0,
  pitfalls: 0,
  busy: false,
  finished: false
};

// ---------------------------------------------------------
// 表示ヘルパー
// ---------------------------------------------------------
function say(text, emotion) {
  ui.bubble.textContent = text;
  speak(text, emotion, {
    enabled: ui.ttsOn.checked,
    onStart: nurse.startTalking,
    onEnd: nurse.stopTalking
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
  nurse.setIdleLabel(state.finished ? 'NURSE // 症例終了' : 'NURSE // 待機中');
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
  ui.pearlResultTitle.textContent = cleared
    ? '🎉 診断・治療クリア！お見事です先生！'
    : '🚨 禁忌・ピットフォールにより処置中断';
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
  nurse.stopTalking();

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
  nurse.setExpression('normal');
  renderFindings();
  hidePitfall();
  ui.pearlPanel.classList.remove('show', 'failed');
  ui.rawJson.textContent = '{}';

  ui.log.innerHTML = '';
  ui.bubble.textContent = c.openingLine;
  addLog('ai', `ナース：${c.openingLine}`);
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

  nurse.setThinking(true);
  ui.bubble.textContent = 'はい、先生！ちょっと確認してきますね……';

  try {
    const { result, pearl } = await sendChat(c.id, state.history, text);
    ui.rawJson.textContent = JSON.stringify(result, null, 2);

    const emotion = result.game_state === 'cleared' ? 'happy'
      : result.game_state === 'failed' ? 'panic'
      : result.emotion;
    nurse.setExpression(emotion);
    setStatus(result.patient_status);
    addLog('ai', `ナース：${result.reply}`);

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

    nurse.setThinking(false);
    say(result.reply || '先生、確認できました！', emotion);

    if (result.game_state === 'cleared') showPearl(true, pearl);
    else if (result.game_state === 'failed') showPearl(false, pearl);
  } catch (err) {
    // 失敗したターンは数えない（入力を戻して再送しやすくする）
    state.turn -= 1;
    ui.turnBadge.textContent = `TURN ${state.turn}`;
    ui.msgInput.value = text;
    addLog('sys', `通信エラー：${err.message}`);
    ui.bubble.textContent = `すみません先生、システムエラーが出ちゃいました（${err.message}）。もう一度送ってみてください。`;
    nurse.setExpression('worry');
  } finally {
    nurse.setThinking(false);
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

// API なしで表情と音声を試せるデモ
const DEMO_SEQ = [
  { expr: 'normal', text: '先生、お疲れさまです！今日も一緒にしっかり診ていきましょうね。' },
  { expr: 'hint',   text: 'あっ先生！そういえば、ご家族から気になる生活歴を聞いたんですよ！' },
  { expr: 'worry',  text: 'うーん、バイタルが少し落ちてきましたね……早めに方針を決めましょうか。' },
  { expr: 'panic',  text: 'まっ、待ってください先生！そのオーダー、今入れると危険じゃないですか！？' },
  { expr: 'happy',  text: 'さすが先生、完璧な診断と初期治療です！患者さんも落ち着きましたよ！' }
];
let demoStep = 0;
ui.demoBtn.addEventListener('click', () => {
  const item = DEMO_SEQ[demoStep++ % DEMO_SEQ.length];
  nurse.setExpression(item.expr);
  say(item.text, item.expr);
});

// ---------------------------------------------------------
// 起動
// ---------------------------------------------------------
async function boot() {
  nurse.setExpression('normal');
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
    ui.bubble.textContent = `すみません先生、症例データを読み込めませんでした（${err.message}）`;
    nurse.setExpression('worry');
    addLog('sys', `症例読み込みエラー：${err.message}`);
    updateControls();
  }
}
boot();
