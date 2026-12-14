// =========================================================
// ゲーム進行・画面更新
// キャラの見た目・声・演出は director.js（と各キャラの manifest / renderer）に任せる
// =========================================================
import { fetchCases, sendChat, giveUp, isDemoMode } from './api.js';
import { loadCharacters, resolveCharacter, fill, AUTO } from './characters.js';
import { createDirector } from './director.js';
import { initVoice, getRateScale, setRateScale } from './voice.js';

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
  rateRange: el('rateRange'),
  rateValue: el('rateValue'),
  replayBtn: el('replayBtn'),
  log: el('log'),
  msgInput: el('msgInput'),
  sendBtn: el('sendBtn'),
  chips: document.querySelectorAll('.chip[data-quick]'),
  giveUpBtn: el('giveUpBtn'),
  startBtns: document.querySelectorAll('.btn-start'),
  startScreen: el('startScreen'),
  caseIntro: el('caseIntro'),
  ciBadge: el('ciBadge'),
  ciDept: el('ciDept'),
  ciTitle: el('ciTitle'),
  ciVitals: el('ciVitals'),
  counts: { all: el('countAll'), easy: el('countEasy'), hard: el('countHard') },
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
const INTRO_MS = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 900 : 2600;
// 開始ボタンの出題範囲（難易度の空欄は中級扱い）
const MODES = {
  all:  () => true,
  easy: c => (c.difficulty || '中級') === '初級',
  hard: c => (c.difficulty || '中級') !== '初級'
};
const MODE_LABEL = { all: 'ランダム', easy: '初級', hard: '中・上級' };

const state = {
  caseIdx: -1,   // -1＝まだ症例を始めていない
  mode: null,    // 直近の開始ボタン（all / easy / hard）。プルダウンで選んだときは null
  played: new Set(), // この訪問で出題済みの症例 id（ランダムで同じ症例が続かないように）
  intro: false,  // 開始アニメーション中
  history: [],   // {role:'user'|'model', text}
  findings: [],
  turn: 0,
  pitfalls: 0,
  worryStreak: 0, // worry が続いた回数（表情の強さに使う）
  jokes: 0,      // この症例でふざけ・無茶ぶりと判定された回数（1〜3 ノリツッコミ／4〜6 冷静／7〜 激怒。GAS が段階を決める）
  busy: false,
  finished: false
};
const persona = () => director.character;

// ---------------------------------------------------------
// 表示ヘルパー
// ---------------------------------------------------------
let lastLine = null;      // 直前の台詞（「もう一度」ボタン・速度変更時の再生用）
let pendingOpening = null; // 開始アニメーション後に読み上げる冒頭台詞

function say(text, emotion) {
  lastLine = { text, emotion };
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
  const noCase = state.caseIdx < 0 || cases.length === 0;
  const locked = state.busy || state.finished || state.intro || noCase;
  ui.sendBtn.disabled = locked;
  ui.msgInput.disabled = state.finished || noCase;
  ui.chips.forEach(c => { c.disabled = locked; });
  ui.giveUpBtn.disabled = locked;
  ui.resetBtn.disabled = noCase || state.busy;
  ui.startBtns.forEach(b => {
    b.disabled = state.busy || !cases.some(MODES[b.dataset.mode]);
    const on = b.dataset.mode === state.mode; // いま選んでいる出題範囲
    b.classList.toggle('active', on);
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  });
  ui.resetBtn.title = state.mode ? `${MODE_LABEL[state.mode]}の範囲から別の症例を選び直します` : 'この症例を最初からやり直します';
  if (persona()) director.setIdleLabel(state.finished ? '症例終了' : noCase ? '症例選択中' : '待機中');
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

// クリア／失敗／ギブアップ時の解説。本文は GAS が返す症例データの固定テキストのみを表示する
const PEARL_TITLE = { cleared: 'clearedTitle', failed: 'failedTitle', giveup: 'giveupTitle' };
function showPearl(outcome, pearl) {
  const cleared = outcome === 'cleared';
  state.finished = true;
  ui.pearlPanel.classList.toggle('failed', outcome === 'failed');
  ui.pearlPanel.classList.toggle('giveup', outcome === 'giveup');
  ui.pearlPanel.classList.add('show');
  ui.pearlResultTitle.textContent = persona().ui[PEARL_TITLE[outcome]];
  ui.pearlScore.textContent = `${state.turn}ターン / 警告${state.pitfalls}回${outcome === 'giveup' ? ' / ギブアップ' : ''}`;
  ui.pearlDiagnosis.textContent = pearl?.diagnosis || '（解説を取得できませんでした）';
  ui.pearlPitfall.textContent = pearl?.pitfall || '';
  ui.pearlText.textContent = pearl?.clinicalPearl || '';
  setStatus(cleared ? 'cleared' : outcome === 'failed' ? 'critical' : 'caution');
  setTimeout(() => ui.pearlPanel.scrollIntoView({ behavior: 'smooth', block: 'start' }), 300);
}

// ---------------------------------------------------------
// 相棒の切り替え
// ---------------------------------------------------------
function applyCharacter(id, opts) {
  director.use(chars.get(id) || chars.get('nurse'), opts);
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
  add(AUTO, '相棒：おまかせ（難易度ごとにランダム）');
  chars.forEach(m => {
    add(m.id, `相棒：${m.name}（おまかせ時は${m.difficulties.join('・')}）`);
  });
}

// ---------------------------------------------------------
// 症例の読み込み
// ---------------------------------------------------------
function loadCase(idx, { intro = false } = {}) {
  if (!cases.length) return;
  endIntro(false);
  state.caseIdx = idx;
  const c = cases[idx];
  state.played.add(c.id);
  ui.startScreen.classList.remove('show');
  director.stopSpeech();
  director.setThinking(false);
  applyCharacter(resolveCharacter(pref, c, chars), { reroll: true }); // おまかせなら症例ごとに相棒を選び直す（リセット・次の症例も）

  Object.assign(state, { history: [], findings: [], turn: 0, pitfalls: 0, worryStreak: 0, jokes: 0, busy: false, finished: false });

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
  renderFindings();
  hidePitfall();
  ui.pearlPanel.classList.remove('show', 'failed', 'giveup');
  ui.rawJson.textContent = '{}';

  ui.log.innerHTML = '';
  const opening = fill(persona().ui.opening, { openingLine: c.openingLine });
  addLog('ai', `${persona().logName}：${opening}`);
  if (intro) {
    // 冒頭台詞は開始アニメーションが終わってから読み上げる
    ui.bubble.textContent = opening;
    lastLine = { text: opening, emotion: 'normal' };
    pendingOpening = lastLine;
    playIntro(c);
  } else {
    pendingOpening = null;
    director.playEvent('enter');
    say(opening, 'normal');
  }
  updateControls();
}

// ---------------------------------------------------------
// 症例の開始（ランダム出題・開始アニメーション）
// ---------------------------------------------------------
/** 進行中の症例があれば、やめてよいか確認する */
function confirmLeave() {
  if (state.caseIdx < 0 || state.finished || state.turn === 0) return true;
  return confirm('進行中の症例を終了して、新しい症例を始めますか？');
}

/** 出題範囲からランダムに1例選んで始める（この訪問でまだ出ていない症例を優先） */
function startRandom(mode) {
  if (state.busy || !confirmLeave()) return;
  const pool = cases.map((c, i) => i).filter(i => MODES[mode](cases[i]));
  if (!pool.length) {
    addLog('sys', 'この難易度の症例はまだありません。');
    return;
  }
  let candidates = pool.filter(i => !state.played.has(cases[i].id) && i !== state.caseIdx);
  if (!candidates.length) {
    // 一巡したら出題済みの記録をリセット（直前の症例だけは避ける）
    pool.forEach(i => state.played.delete(cases[i].id));
    candidates = pool.length > 1 ? pool.filter(i => i !== state.caseIdx) : pool;
  }
  state.mode = mode;
  loadCase(candidates[Math.floor(Math.random() * candidates.length)], { intro: true });
}

let introTimer = 0;
function playIntro(c) {
  ui.ciBadge.className = `ci-badge diff-${DIFF_CLASS[c.difficulty] || 'mid'}`;
  ui.ciBadge.textContent = c.difficulty || '中級';
  ui.ciDept.textContent = c.department || '';
  ui.ciTitle.textContent = c.title;
  ui.ciVitals.textContent = c.initialVitals;
  state.intro = true;
  ui.caseIntro.classList.remove('play');
  void ui.caseIntro.offsetWidth; // 連続で始めてもアニメーションを最初から再生する
  ui.caseIntro.style.setProperty('--intro-ms', `${INTRO_MS}ms`);
  ui.caseIntro.classList.add('play');
  clearTimeout(introTimer);
  introTimer = setTimeout(() => endIntro(true), INTRO_MS);
}

/** 開始アニメーションを終える。enter=true なら相棒の登場演出につなぐ */
function endIntro(enter) {
  clearTimeout(introTimer);
  if (!state.intro) return;
  state.intro = false;
  ui.caseIntro.classList.remove('play');
  const line = pendingOpening;
  pendingOpening = null;
  if (enter) {
    director.playEvent('enter');
    if (line) say(line.text, line.emotion);
    updateControls();
    if (window.matchMedia('(pointer: fine)').matches) ui.msgInput.focus();
  }
}

// ---------------------------------------------------------
// ギブアップ（AI は呼ばず、監修済みの解説だけを受け取る）
// ---------------------------------------------------------
async function doGiveUp() {
  if (state.busy || state.finished || state.intro || state.caseIdx < 0) return;
  if (!confirm('ギブアップして解説を表示しますか？')) return;
  const c = cases[state.caseIdx];
  const who = persona();
  state.busy = true;
  updateControls();
  try {
    const pearl = await giveUp(c.id);
    addLog('sys', 'ギブアップしました。解説を確認しましょう。');
    director.setExpression('worry');
    hidePitfall();
    say(who.ui.giveupLine, 'worry');
    director.playEvent('giveup');
    addLog('ai', `${who.logName}：${who.ui.giveupLine}`);
    showPearl('giveup', pearl);
  } catch (err) {
    addLog('sys', `通信エラー：${err.message}`);
  } finally {
    state.busy = false;
    updateControls();
  }
}

// ---------------------------------------------------------
// 指示の送信
// ---------------------------------------------------------
/** 指示を送る。quick（定型ボタンの文）を渡すとそれを送り、入力欄の書きかけはそのまま残す */
async function sendOrder(quick) {
  const isQuick = typeof quick === 'string';
  const text = (isQuick ? quick : ui.msgInput.value).trim();
  if (!text || state.busy || state.finished || !cases.length) return;

  const c = cases[state.caseIdx];
  const who = persona();
  state.busy = true;
  state.turn += 1;
  if (!isQuick) ui.msgInput.value = '';
  ui.turnBadge.textContent = `TURN ${state.turn}`;
  addLog('user', `研修医：${text}`);
  updateControls();

  director.setThinking(true);
  ui.bubble.textContent = who.ui.thinking;

  try {
    const { result, pearl } = await sendChat(c.id, state.history, text, who.id, state.jokes);
    if (result.off_task) state.jokes += 1;
    ui.rawJson.textContent = JSON.stringify(result, null, 2);

    const emotion = result.game_state === 'cleared' ? 'happy'
      : result.game_state === 'failed' ? 'panic'
      : result.emotion;
    if (result.pitfall_triggered) state.pitfalls += 1;
    state.worryStreak = emotion === 'worry' ? state.worryStreak + 1 : 0;

    director.setThinking(false);
    director.setExpression(emotion, result.off_task && state.jokes >= 7 ? 2 : intensityFor(emotion)); // 激怒の段階は最大の強さで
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
      showPearl('cleared', pearl);
    } else if (result.game_state === 'failed') {
      director.playEvent('fail');
      showPearl('failed', pearl);
    } else if (result.pitfall_triggered) {
      director.playEvent('pitfall');
    }
  } catch (err) {
    // 失敗したターンは数えない（入力を戻して再送しやすくする）
    state.turn -= 1;
    ui.turnBadge.textContent = `TURN ${state.turn}`;
    if (!isQuick) ui.msgInput.value = text; // 定型ボタンはもう一度押せばよいので、入力欄の書きかけを上書きしない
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
  btn.addEventListener('click', () => sendOrder(btn.dataset.quick)); // 押した時点でその指示を出したことにする
});
ui.caseSelect.addEventListener('change', () => {
  if (ui.caseSelect.value === '') return;
  if (state.busy || !confirmLeave()) {
    ui.caseSelect.value = state.caseIdx >= 0 ? String(state.caseIdx) : '';
    return;
  }
  state.mode = null;
  loadCase(Number(ui.caseSelect.value), { intro: true });
});
ui.startBtns.forEach(b => b.addEventListener('click', () => startRandom(b.dataset.mode)));
ui.caseIntro.addEventListener('click', () => endIntro(true));
ui.giveUpBtn.addEventListener('click', doGiveUp);
ui.resetBtn.addEventListener('click', () => {
  if (state.caseIdx < 0 || state.busy) return;
  if (state.mode) startRandom(state.mode);
  else loadCase(state.caseIdx);
});
ui.retryCaseBtn.addEventListener('click', () => loadCase(state.caseIdx));
ui.nextCaseBtn.addEventListener('click', () => {
  ui.stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
  if (state.mode) startRandom(state.mode);
  else loadCase((state.caseIdx + 1) % cases.length, { intro: true });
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

// 相棒の切り替え（症例の途中でも、会話・所見・ターン数はそのままで相棒だけ交代する）
ui.charSelect.addEventListener('change', () => {
  if (state.busy || state.intro) {
    ui.charSelect.value = pref;
    addLog('sys', '応答を待っている間と開始アニメーション中は、相棒を変えられません。少し待ってから選び直してください。');
    return;
  }
  pref = ui.charSelect.value;
  try { localStorage.setItem(PREF_KEY, pref); } catch (_) { /* 保存できなくても続行 */ }
  if (state.caseIdx < 0) {
    applyCharacter(resolveCharacter(pref, '初級', chars, persona()?.id)); // 症例前は選んだ相棒をそのまま見せる
    say(persona().ui.welcome, 'normal');
    return;
  }
  const id = resolveCharacter(pref, cases[state.caseIdx], chars, persona().id); // おまかせに戻したときは、今の相棒が担当内ならそのまま
  if (id === persona().id) return;

  applyCharacter(id);
  director.setExpression('normal');
  director.playEvent('enter');
  addLog('sys', `相棒が${persona().name}に交代しました。症例はそのまま続きます。`);
  const line = persona().ui.takeover || persona().ui.welcome;
  addLog('ai', `${persona().logName}：${line}`);
  say(line, 'normal');
  updateControls();
});

// 読み上げの速さ（倍率は端末に保存）。離したときに直前の台詞をその速さで読み直す
function showRate(v) { ui.rateValue.textContent = `${Number(v).toFixed(1)}×`; }
ui.rateRange.value = String(getRateScale());
showRate(getRateScale());
ui.rateRange.addEventListener('input', () => showRate(setRateScale(ui.rateRange.value)));
ui.rateRange.addEventListener('change', () => { if (lastLine && ui.ttsOn.checked) say(lastLine.text, lastLine.emotion); });
ui.replayBtn.addEventListener('click', () => { if (lastLine) say(lastLine.text, lastLine.emotion); });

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
    ui.caseSelect.appendChild(new Option('症例を指定して開始…', ''));
    cases.forEach((c, i) => {
      const opt = document.createElement('option');
      opt.value = String(i);
      const tags = [c.difficulty || '中級', c.department].filter(Boolean).join('・');
      opt.textContent = `【${tags}】${c.title}`;
      ui.caseSelect.appendChild(opt);
    });
    Object.entries(ui.counts).forEach(([mode, node]) => {
      node.textContent = `${cases.filter(MODES[mode]).length}例`;
    });
    ui.bubble.textContent = persona().ui.welcome; // 起動直後はまだ操作がないので読み上げない（ブラウザが許可しない）
    lastLine = { text: persona().ui.welcome, emotion: 'normal' };
    ui.patientIntro.innerHTML = '<span class="patient-placeholder">「ランダム」「初級」「中・上級」のボタンで症例を始めると、ここに患者情報が表示されます。</span>';
    ui.patientVitals.textContent = '';
    ui.startScreen.classList.add('show');
    updateControls();
  } catch (err) {
    cases = [];
    ui.bubble.textContent = fill(persona().ui.loadError, { message: err.message });
    director.setExpression('worry');
    addLog('sys', `症例読み込みエラー：${err.message}`);
    updateControls();
  }
}
boot();
