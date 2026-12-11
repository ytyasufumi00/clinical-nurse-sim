// =========================================================
// バックエンド設定（ここを変えたら「デプロイを管理」→ 新バージョンで再デプロイ）
// =========================================================

// 判定精度を上げたいときはこの1行だけ変える
var MODEL_NAME = 'gemini-3.5-flash-lite';

var GEN_CONFIG = {
  temperature: 0.4,        // 医学教育用途なのでぶれを抑える（0.3〜0.4）
  maxOutputTokens: 700,
  thinkingLevel: 'MINIMAL' // 思考トークン消費と遅延を抑える
};

var HISTORY_LIMIT = 16;     // Gemini に送る会話履歴の上限（発言数）
var MAX_MESSAGE_CHARS = 1000;
var MAX_HISTORY_TEXT_CHARS = 4000;

var SHEET_NAME = 'cases';
var CASES_CACHE_SECONDS = 300; // スプレッドシート編集の反映は最大5分遅れる（clearCasesCache で即時反映）
