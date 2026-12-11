// =========================================================
// 初期セットアップ・動作確認用（Apps Script エディタから手動実行）
// =========================================================

/**
 * 「cases」シートを作成し、見出し・説明メモ・チェックボックスを設定する。
 * SeedCases.gs（Git 管理外）があれば、シートが空のときだけ初期症例を書き込む。
 * 何度実行しても既存の症例は上書きしない。
 */
function setupCaseSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) throw new Error('スプレッドシートに紐づいた Apps Script から実行してください');

  var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  var keys = CASE_COLUMNS.map(function (c) { return c.key; });

  var headerRange = sheet.getRange(1, 1, 1, keys.length);
  headerRange.setValues([keys]).setFontWeight('bold').setBackground('#e1f2f9');
  CASE_COLUMNS.forEach(function (col, i) { sheet.getRange(1, i + 1).setNote(col.note); });
  sheet.setFrozenRows(1);
  sheet.setFrozenColumns(1);

  var enabledCol = keys.indexOf('enabled') + 1;
  var dataRows = Math.max(sheet.getMaxRows() - 1, 1);

  // チェックボックスは「未チェック」という値を持つため getLastRow() では空判定できない。id 列で判定する
  var idCol = keys.indexOf('id') + 1;
  var hasCases = sheet.getRange(2, idCol, dataRows, 1).getValues()
    .some(function (r) { return String(r[0]).trim() !== ''; });

  var seeds = (typeof SEED_CASES !== 'undefined') ? SEED_CASES : [];
  if (!hasCases && seeds.length) {
    var rows = seeds.map(function (c) {
      return keys.map(function (k) {
        if (k === 'enabled') return true;
        if (k === 'hiddenFacts') return c.hiddenFacts.join('\n');
        return c[k] || '';
      });
    });
    sheet.getRange(2, 1, rows.length, keys.length).setValues(rows);
    console.log('初期症例を ' + rows.length + ' 件書き込みました');
  }

  // insertCheckboxes() は全セルを未チェックに戻すため使わず、値を変えない入力規則でチェックボックス化する
  sheet.getRange(2, enabledCol, dataRows, 1)
    .setDataValidation(SpreadsheetApp.newDataValidation().requireCheckbox().build());

  sheet.getRange(1, 1, sheet.getMaxRows(), keys.length).setWrap(true).setVerticalAlignment('top');
  sheet.setColumnWidths(1, keys.length, 220);
  sheet.setColumnWidth(1, 120);
  sheet.setColumnWidth(enabledCol, 70);

  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());
  clearCasesCache();
  console.log('セットアップ完了。有効な症例: ' + loadCases_().length + ' 件');
}

/** エディタから1往復だけ試す（APIキーと症例データの確認用） */
function testChat() {
  var c = loadCases_()[0];
  if (!c) throw new Error('有効な症例がありません');
  var result = callGemini_(buildSystemPrompt_(c), [], '詳しい病歴や生活歴、内服薬を聞いてください。');
  console.log('症例: ' + c.title);
  console.log(JSON.stringify(result, null, 2));
}
