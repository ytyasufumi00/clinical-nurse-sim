// =========================================================
// ゲーム進行・画面更新
// キャラの見た目・声・演出は director.js（と各キャラの manifest / renderer）に任せる
// =========================================================
import { fetchCases, sendChat, isDemoMode } from './api.js';
import { loadCharacters, resolveCharacter, fill, AUTO } from './characters.js';
import { createDirector } from './director.js';
import { initVoice } from './voice.js';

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

const director = createDirector(ui.stage);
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
let chars = new Map();   // id → manifest
let pref = AUTO;         // 相棒プルダウンの選択
const state = {
  caseIdx: 0,
  history: [],   // {role:'user'|'model', text}
  findings: [],
  turn: 0,
  pitfalls: 0,
  worryStreak: 0, // worry が続いた回数（表情の強さに使う）
  busy: false,
  finished: false
};
const persona = () => director.character;

// ---------------------------------------------------------
// 表示ヘルパー
// ---------------------------------------------------------
function say(text, emotion) {
  ui.bubble.textContent = text;
  director.say(text, emotion, { tts: ui.ttsOn.checked });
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
  if (persona()) director.setIdleLabel(state.finished ? '症例終了' : '待機中');
}

function showPitfall(message) {
  ui.pitfallBanner.textContent = `⚠️ ピットフォール警告：${message || '危険な処置または落とし穴が検知されました！'}`;
  ui.pitfallBanner.classList.add('show');
}

function hidePitfall() {
  ui.pitfallBanner.classList.remove('show');
  ui.pitfallBanner.textContent = '';
}

/** 表情の強さ：警告の回数と、ヤンデレ顔（worry）の連続から 0〜2 を決める */
function intensityFor(emotion) {
  if (emotion !== 'worry' && emotion !== 'panic') return 0;
  return Math.min(2, state.pitfalls + Math.max(0, state.worryStreak - 1));
}

// クリア／失敗時の解説。本文は GAS が返す症例データの固定テキストのみを表示する
function showPearl(cleared, pearl) {
  state.finished = true;
  ui.pearlPanel.classList.toggle('failed', !cleared);
  ui.pearlPanel.classList.add('show');
  ui.pearlResultTitle.textContent = cleared ? persona().ui.clearedTitle : persona().ui.failedTitle;
  ui.pearlScore.textContent = `${state.turn}ターン / 警告${state.pitfalls}回`;
  ui.pearlDiagnosis.textContent = pearl?.diagnosis || '（解説を取得できませんでした）';
  ui.pearlPitfall.textContent = pearl?.pitfall || '';
  ui.pearlText.textContent = pearl?.clinicalPearl || '';
  setStatus(cleared ? 'cleared' : 'critical');
  setTimeout(() => ui.pearlPanel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
}

// ---------------------------------------------------------
// 相棒の切り替え
// ---------------------------------------------------------
function applyCharacter(id) {
  director.use(chars.get(id) || chars.get('nurse'));
  ui.brandBadge.textContent = persona().badge;
  document.title = `Clinical Pearl Sim // ${persona().badge}`;
}

function buildCharSelect() {
  ui.charSelect.innerHTML = '';
  const add = (value, label) => {
    const opt = document.createElement('option');
    opt.value = value;
    opt.textContent = label;
    ui.charSelect.appendChild(opt);
  };
  add(AUTO, '相棒：おまかせ（難易度で自動）');
  chars.forEach(m => {
    const all = m.difficulties.length >= 3;
    add(m.id, `相棒：${m.name}${all ? '' : `（${m.difficulties.join('・')}）`}`);
  });
}

// ---------------------------------------------------------
// 症例の読み込み
// ---------------------------------------------------------
function loadCase(idx) {
  if (!cases.length) return;
  state.caseIdx = idx;
  const c = cases[idx];
  director.stopSpeech();
  director.setThinking(false);
  applyCharacter(resolveCharacter(pref, c.difficulty, chars));

  Object.assign(state, { history: [], findings: [], turn: 0, pitfalls: 0, worryStreak: 0, busy: false, finished: false });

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
  director.setExpression('normal');
  director.playEvent('enter');
  renderFindings();
  hidePitfall();
  ui.pearlPanel.classList.remove('show', 'failed');
  ui.rawJson.textContent = '{}';

  ui.log.innerHTML = '';
  const opening = fill(persona().ui.opening, { openingLine: c.openingLine });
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
  const who = persona();
  state.busy = true;
  state.turn += 1;
  ui.msgInput.value = '';
  ui.turnBadge.textContent = `TURN ${state.turn}`;
  addLog('user', `研修医：${text}`);
  updateControls();

  director.setThinking(true);
  ui.bubble.textContent = who.ui.thinking;

  try {
    const { result, pearl } = await sendChat(c.id, state.history, text, who.id);
    ui.rawJson.textContent = JSON.stringify(result, null, 2);

    const emotion = result.game_state === 'cleared' ? 'happy'
      : result.game_state === 'failed' ? 'panic'
      : result.emotion;
    if (result.pitfall_triggered) state.pitfalls += 1;
    state.worryStreak = emotion === 'worry' ? state.worryStreak + 1 : 0;

    director.setThinking(false);
    director.setExpression(emotion, intensityFor(emotion));
    setStatus(result.patient_status);
    addLog('ai', `${who.logName}：${result.reply}`);

    (result.new_findings || []).forEach(item => {
      const s = String(item || '').trim();
      if (s && !state.findings.includes(s)) state.findings.push(s);
    });
    renderFindings();

    if (result.pitfall_triggered) showPitfall(result.pitfall_message);
    else hidePitfall();

    state.history.push({ role: 'user', text });
    state.history.push({ role: 'model', text: JSON.stringify(result) });

    say(result.reply || who.ui.fallbackReply, emotion);

    if (result.game_state === 'cleared') {
      director.playEvent('clear');
      showPearl(true, pearl);
    } else if (result.game_state === 'failed') {
      director.playEvent('fail');
      showPearl(false, pearl);
    } else if (result.pitfall_triggered) {
      director.playEvent('pitfall');
    }
  } catch (err) {
    // 失敗したターンは数えない（入力を戻して再送しやすくする）
    state.turn -= 1;
    ui.turnBadge.textContent = `TURN ${state.turn}`;
    ui.msgInput.value = text;
    addLog('sys', `通信エラー：${err.message}`);
    ui.bubble.textContent = fill(who.ui.errorReply, { message: err.message });
    director.setExpression('worry');
  } finally {
    director.setThinking(false);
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

// API なしで表情・演出・音声を試せるデモ（表示中の相棒のセリフで）
let demoStep = 0;
ui.demoBtn.addEventListener('click', () => {
  if (!persona()) return;
  const seq = persona().demo;
  const item = seq[demoStep++ % seq.length];
  director.setExpression(item.expr, item.intensity || 0);
  say(item.text, item.expr);
  if (item.event) director.playEvent(item.event);
});

// 相棒の切り替え（会話の途中なら確認してから症例をやり直す）
ui.charSelect.addEventListener('change', () => {
  if (state.turn > 0 && !state.finished &&
      !confirm('相棒を変えると、この症例は最初からやり直しになります。よろしいですか？')) {
    ui.charSelect.value = pref;
    return;
  }
  pref = ui.charSelect.value;
  try { localStorage.setItem(PREF_KEY, pref); } catch (_) { /* 保存できなくても続行 */ }
  if (!cases.length) { applyCharacter(resolveCharacter(pref, '中級', chars)); return; }
  loadCase(state.caseIdx);
  const want = chars.get(pref);
  if (want && persona().id !== want.id) {
    addLog('sys', `${want.name}は${want.difficulties.join('・')}の症例を担当します。この症例は${persona().name}が担当します。`);
  }
});

// ---------------------------------------------------------
// 起動
// ---------------------------------------------------------
async function boot() {
  try { pref = localStorage.getItem(PREF_KEY) || AUTO; } catch (_) { pref = AUTO; }
  try {
    chars = await loadCharacters();
  } catch (err) {
    ui.bubble.textContent = `キャラクター設定を読み込めませんでした（${err.message}）。ページを再読み込みしてください。`;
    addLog('sys', `キャラ読み込みエラー：${err.message}`);
    return;
  }
  if (pref !== AUTO && !chars.has(pref)) pref = AUTO;
  buildCharSelect();
  ui.charSelect.value = pref;
  applyCharacter(resolveCharacter(pref, '初級', chars));
  director.setExpression('normal');
  director.playEvent('enter');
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
    ui.bubble.textContent = fill(persona().ui.loadError, { message: err.message });
    director.setExpression('worry');
    addLog('sys', `症例読み込みエラー：${err.message}`);
    updateControls();
  }
}
boot();
