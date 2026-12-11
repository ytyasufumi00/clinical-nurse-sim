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
  { key: 'pearlClinicalPearl', note: '【監修済み固定文】クリニカルパール' },
  { key: 'difficulty',         note: '難易度（初級／中級／上級）。空欄は中級扱い。ナースちゃんのヒントの出し方が変わる' },
  { key: 'source',             note: '出典（元になった症例報告のURLなど）。プレイヤーには表示しない' },
  { key: 'reviewStatus',       note: '監修状態（下書き／監修済み）。確認したら「監修済み」にして enabled にチェック' }
];

var PUBLIC_KEYS = ['id', 'department', 'difficulty', 'title', 'patientSummary', 'initialVitals', 'openingLine'];
var DIFFICULTIES = ['初級', '中級', '上級'];
// 管理用 updateCases で書き換えてよい列（監修済みの本文や enabled は書き換えない）
var UPDATABLE_KEYS = ['difficulty'];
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
    if (DIFFICULTIES.indexOf(c.difficulty) < 0) c.difficulty = '中級';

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

/**
 * 症例の下書きを一括追加する（管理用。スクリプトプロパティ ADMIN_TOKEN と一致する token が必要）
 * - 追加した行は必ず enabled=false（監修してからチェックを入れる運用）
 * - 同じ id が既にあればスキップ
 * - 見出しに無い列（source / reviewStatus 等）は右端に自動追加
 */
function checkAdminToken_(body) {
  var expected = PropertiesService.getScriptProperties().getProperty('ADMIN_TOKEN');
  if (!expected || String(body.token || '') !== expected) throw new Error('認証に失敗しました');
}

/** 見出し行を読み、CASE_COLUMNS にあって見出しに無い列を右端に追加して返す */
function ensureHeader_(sheet) {
  var lastCol = Math.max(sheet.getLastColumn(), 1);
  var header = sheet.getRange(1, 1, 1, lastCol).getValues()[0].map(function (h) { return String(h).trim(); });
  CASE_COLUMNS.forEach(function (col) {
    if (header.indexOf(col.key) < 0) {
      header.push(col.key);
      sheet.getRange(1, header.length).setValue(col.key).setNote(col.note)
        .setFontWeight('bold').setBackground('#e1f2f9');
    }
  });
  return header;
}

/**
 * 既存症例の一部の列だけを書き換える（管理用。UPDATABLE_KEYS の列のみ）
 * body.updates: [{ id, fields: { difficulty: '初級' } }]
 */
function updateCases_(body) {
  checkAdminToken_(body);
  if (!Array.isArray(body.updates) || !body.updates.length) throw new Error('updates が空です');
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = getCaseSheet_();
    var header = ensureHeader_(sheet);
    var idCol = header.indexOf('id');
    var lastRow = sheet.getLastRow();
    var ids = lastRow >= 2 ? sheet.getRange(2, idCol + 1, lastRow - 1, 1).getValues() : [];
    var rowOf = {};
    ids.forEach(function (r, i) { var id = String(r[0]).trim(); if (id) rowOf[id] = i + 2; });

    var updated = [], notFound = [], rejected = [];
    body.updates.forEach(function (u) {
      var row = rowOf[String(u.id || '').trim()];
      if (!row) { notFound.push(u.id); return; }
      Object.keys(u.fields || {}).forEach(function (key) {
        if (UPDATABLE_KEYS.indexOf(key) < 0) { rejected.push(u.id + '.' + key); return; }
        var value = String(u.fields[key]);
        if (key === 'difficulty' && DIFFICULTIES.indexOf(value) < 0) { rejected.push(u.id + '.' + key + '=' + value); return; }
        sheet.getRange(row, header.indexOf(key) + 1).setValue(value);
      });
      updated.push(u.id);
    });
    var diffCol = header.indexOf('difficulty') + 1;
    if (diffCol > 0 && lastRow >= 2) {
      sheet.getRange(2, diffCol, lastRow - 1, 1).setDataValidation(
        SpreadsheetApp.newDataValidation().requireValueInList(DIFFICULTIES, true).setAllowInvalid(false).build());
    }
    clearCasesCache();
    return { ok: true, updated: updated, notFound: notFound, rejected: rejected };
  } finally {
    lock.releaseLock();
  }
}

function importCases_(body) {
  checkAdminToken_(body);
  if (!Array.isArray(body.cases) || !body.cases.length) throw new Error('cases が空です');

  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var sheet = getCaseSheet_();
    var header = ensureHeader_(sheet);

    var idCol = header.indexOf('id');
    var lastRow = sheet.getLastRow();
    var existing = {};
    if (lastRow >= 2) {
      sheet.getRange(2, idCol + 1, lastRow - 1, 1).getValues().forEach(function (r) {
        var id = String(r[0]).trim();
        if (id) existing[id] = true;
      });
    }

    // 書き込み先は「id が入っている最後の行」の次（チェックボックスだけの行は空行とみなす）
    var writeRow = 2;
    if (lastRow >= 2) {
      var ids = sheet.getRange(2, idCol + 1, lastRow - 1, 1).getValues();
      for (var i = ids.length - 1; i >= 0; i--) {
        if (String(ids[i][0]).trim()) { writeRow = i + 3; break; }
      }
    }

    var added = [], skipped = [];
    var rows = [];
    body.cases.forEach(function (c) {
      var id = String(c.id || '').trim();
      if (!id || existing[id]) { skipped.push(id || '(id なし)'); return; }
      existing[id] = true;
      rows.push(header.map(function (key) {
        if (key === 'enabled') return false;
        if (key === 'hiddenFacts') return Array.isArray(c.hiddenFacts) ? c.hiddenFacts.join('\n') : String(c.hiddenFacts || '');
        if (key === 'reviewStatus') return c.reviewStatus || '下書き';
        return c[key] == null ? '' : String(c[key]);
      }));
      added.push(id);
    });

    if (rows.length) {
      sheet.getRange(writeRow, 1, rows.length, header.length).setValues(rows)
        .setWrap(true).setVerticalAlignment('top');
      var enabledCol = header.indexOf('enabled') + 1;
      sheet.getRange(writeRow, enabledCol, rows.length, 1)
        .setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());
    }
    clearCasesCache();
    return { ok: true, added: added, skipped: skipped };
  } finally {
    lock.releaseLock();
  }
}

/** スプレッドシートを編集した直後に即反映したいときに実行 */
function clearCasesCache() {
  CacheService.getScriptCache().remove(CACHE_KEY);
  console.log('症例キャッシュを削除しました');
}
