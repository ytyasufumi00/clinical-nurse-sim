// =========================================================
// 症例データベース（スプレッドシート「cases」シート、1行＝1症例）
// 1行目の見出し名で列を特定するので、列の並べ替えは自由
// =========================================================

var CASE_COLUMNS = [
  { key: 'id',                 note: '症例ID（英数字・一意）。プレイヤーには見えない' },
  { key: 'enabled',            note: 'チェックを入れた症例だけ出題される' },
  { key: 'department',         note: '診療科（例：救急、内分泌、腎臓）。症例選択の頭に【】で表示' },
  { key: 'title',              note: '症例タイトル（プレイヤーに表示）' },
  { key: 'patientSummary',     note: '初期情報（プレイヤーに表示）' },
  { key: 'initialVitals',      note: '初期バイタル（プレイヤーに表示）' },
  { key: 'openingLine',        note: 'ナースちゃんの第一声（プレイヤーに表示）' },
  { key: 'hiddenFacts',        note: '隠し所見。1行に1項目（セル内改行 Alt+Enter で区切る）。ここに書いたものだけが開示される' },
  { key: 'pitfallRule',        note: 'ピットフォール・禁忌の判定ルール（AIへの指示）' },
  { key: 'clearRule',          note: 'クリア条件（AIへの指示）' },
  { key: 'pearlDiagnosis',     note: '【監修済み固定文】確定診断・必須治療' },
  { key: 'pearlPitfall',       note: '【監修済み固定文】ピットフォール解説' },
  { key: 'pearlClinicalPearl', note: '【監修済み固定文】クリニカルパール' }
];

var PUBLIC_KEYS = ['id', 'department', 'title', 'patientSummary', 'initialVitals', 'openingLine'];
var REQUIRED_KEYS = ['id', 'title', 'patientSummary', 'openingLine', 'hiddenFacts', 'clearRule', 'pearlDiagnosis'];
var CACHE_KEY = 'cases_v1';

function getCaseSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    var id = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
    if (!id) throw new Error('スプレッドシートが見つかりません（SPREADSHEET_ID を設定してください）');
    ss = SpreadsheetApp.openById(id);
  }
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('シート「' + SHEET_NAME + '」がありません（setupCaseSheet を実行してください）');
  return sheet;
}

/** 有効な全症例（隠し情報を含む）。サーバー内部でのみ使う */
function loadCases_() {
  var cache = CacheService.getScriptCache();
  var hit = cache.get(CACHE_KEY);
  if (hit) return JSON.parse(hit);

  var values = getCaseSheet_().getDataRange().getValues();
  if (values.length < 2) return [];
  var header = values[0].map(function (h) { return String(h).trim(); });

  var cases = [];
  for (var r = 1; r < values.length; r++) {
    var row = {};
    header.forEach(function (key, i) { if (key) row[key] = values[r][i]; });
    if (row.enabled !== true && String(row.enabled).toUpperCase() !== 'TRUE') continue;

    var c = {};
    CASE_COLUMNS.forEach(function (col) {
      if (col.key === 'enabled') return;
      c[col.key] = String(row[col.key] == null ? '' : row[col.key]).trim();
    });
    c.hiddenFacts = c.hiddenFacts.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(String);

    var missing = REQUIRED_KEYS.filter(function (k) { return k === 'hiddenFacts' ? !c.hiddenFacts.length : !c[k]; });
    if (missing.length) {
      console.warn('症例 ' + (r + 1) + '行目をスキップ（未入力: ' + missing.join(', ') + '）');
      continue;
    }
    cases.push(c);
  }

  try { cache.put(CACHE_KEY, JSON.stringify(cases), CASES_CACHE_SECONDS); } catch (e) { /* 100KB超などは無視 */ }
  return cases;
}

/** フロントエンドへ渡す公開情報だけ */
function listPublicCases_() {
  return loadCases_().map(function (c) {
    var pub = {};
    PUBLIC_KEYS.forEach(function (k) { pub[k] = c[k]; });
    return pub;
  });
}

function findCase_(id) {
  var list = loadCases_();
  for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
  return null;
}

/** スプレッドシートを編集した直後に即反映したいときに実行 */
function clearCasesCache() {
  CacheService.getScriptCache().remove(CACHE_KEY);
  console.log('症例キャッシュを削除しました');
}
