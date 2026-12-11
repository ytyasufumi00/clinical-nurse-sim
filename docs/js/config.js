// =========================================================
// フロントエンド設定
// =========================================================

// GAS ウェブアプリの URL（デプロイ後に表示される .../exec の URL を貼る）。
// 空文字のままだと「デモモード」で起動し、通信せずに画面と表情・音声だけ確認できる。
export const GAS_URL = 'https://script.google.com/macros/s/AKfycbxypoWUoRPAQ5Yi91zN4NJAWth-FLQVQtoSFS6aL7SF3zoNwWAxpalRkFU4QfyfPjWoPQ/exec';

// Gemini に送る会話履歴の上限（発言数）。GAS 側でも同じ上限で切り詰める。
export const HISTORY_LIMIT = 16;

// GAS 呼び出しのタイムアウト（ミリ秒）
export const REQUEST_TIMEOUT_MS = 45000;
