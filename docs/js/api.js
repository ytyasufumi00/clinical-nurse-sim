// =========================================================
// GAS バックエンドとの通信
// - CORS プリフライト回避のため Content-Type: text/plain で JSON 文字列を送る
// - 症例の隠し所見・判定ルール・解説はサーバー側だけが持ち、ここには来ない
// =========================================================
import { GAS_URL, HISTORY_LIMIT, REQUEST_TIMEOUT_MS } from './config.js';

export const isDemoMode = !GAS_URL;

async function post(body) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(GAS_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body),
      redirect: 'follow',
      signal: controller.signal
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (!data.ok) throw new Error(data.error || 'サーバーエラー');
    return data;
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('応答がタイムアウトしました');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

/** 症例一覧（公開情報のみ）を取得 */
export async function fetchCases() {
  if (isDemoMode) return DEMO_CASES;
  const data = await post({ action: 'cases' });
  return data.cases;
}

/**
 * ナースちゃんへ指示を送る
 * @param {string} caseId
 * @param {{role:'user'|'model', text:string}[]} history これまでの会話
 * @param {string} message 今回の指示
 * @param {string} character manifest の id（nurse / doctor / macho） 相棒（口調はサーバー側のプロンプトで切り替わる）
 * @param {number} jokeCount この症例でこれまでにふざけ・無茶ぶり（off_task）と判定された回数
 * @returns {Promise<{result:object, pearl:object|null}>}
 */
export async function sendChat(caseId, history, message, character = 'nurse', jokeCount = 0) {
  if (isDemoMode) return demoReply(message);
  const data = await post({
    action: 'chat',
    caseId,
    character,
    history: history.slice(-HISTORY_LIMIT),
    message,
    jokeCount
  });
  return { result: data.result, pearl: data.pearl || null };
}

/** ギブアップ：監修済みの解説（確定診断・ピットフォール・パール）を受け取る */
export async function giveUp(caseId) {
  if (isDemoMode) return DEMO_PEARL;
  const data = await post({ action: 'giveup', caseId });
  return data.pearl;
}

// ---------------------------------------------------------
// デモモード（GAS_URL 未設定時）：通信せず UI だけ確認するための仮データ
// ---------------------------------------------------------
const DEMO_CASES = [
  {
    id: 'demo',
    department: 'デモ',
    title: 'デモモード（バックエンド未接続）',
    patientSummary: 'GAS_URL が未設定のため、デモモードで動いています。js/config.js に GAS ウェブアプリの URL を設定すると、スプレッドシートの症例で遊べます。',
    initialVitals: 'BP 120/70 mmHg / HR 72 / SpO2 98%(RA) / BT 36.5℃',
    openingLine: '先生、お疲れさまです！今はデモモードなので、表情や読み上げの確認だけできますよ。'
  }
];

const DEMO_PEARL = {
  diagnosis: '（デモ）ここに症例データの「確定診断・必須治療」がそのまま表示されます。',
  pitfall: '（デモ）ここに症例データの「ピットフォール解説」が表示されます。',
  clinicalPearl: '（デモ）ここに症例データの「クリニカルパール」が表示されます。'
};

async function demoReply(message) {
  await new Promise(r => setTimeout(r, 700));
  const wantsClear = /クリア|clear/i.test(message);
  return {
    result: {
      reply: wantsClear
        ? 'さすが先生、デモ症例はクリアです！解説パネルの表示も確認してみてくださいね。'
        : 'デモモードなので、まだ本当の症例にはつながっていないんです。「クリア」と送ると解説画面を試せますよ。',
      emotion: wantsClear ? 'happy' : 'hint',
      patient_status: wantsClear ? 'cleared' : 'stable',
      new_findings: wantsClear ? [] : [`デモ所見：「${message.slice(0, 20)}」を受け付けました`],
      pitfall_triggered: false,
      off_task: false,
      pitfall_message: '',
      game_state: wantsClear ? 'cleared' : 'playing'
    },
    pearl: wantsClear ? DEMO_PEARL : null
  };
}
