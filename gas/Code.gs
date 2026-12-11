// =========================================================
// Web API エントリポイント
// フロントエンドは Content-Type: text/plain で JSON 文字列を POST する（CORS プリフライト回避）
//   { action: 'cases' }                                → { ok, cases: [公開情報のみ] }
//   { action: 'chat', caseId, character, history, message } → { ok, result, pearl|null, character }
// =========================================================

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    switch (body.action) {
      case 'cases':
        return jsonOut_({ ok: true, cases: listPublicCases_() });
      case 'chat':
        return jsonOut_(handleChat_(body));
      case 'importCases': // 管理用：症例下書きの一括追加（ADMIN_TOKEN 必須）
        return jsonOut_(importCases_(body));
      case 'updateCases': // 管理用：難易度など一部の列だけ書き換え（ADMIN_TOKEN 必須）
        return jsonOut_(updateCases_(body));
      default:
        return jsonOut_({ ok: false, error: '不明な action です' });
    }
  } catch (err) {
    console.error(err && err.stack || err);
    return jsonOut_({ ok: false, error: String(err && err.message || err) });
  }
}

// ブラウザで URL を開いたときの疎通確認用
function doGet() {
  return jsonOut_({ ok: true, app: 'Clinical Pearl Sim API', model: MODEL_NAME });
}

function handleChat_(body) {
  var c = findCase_(String(body.caseId || ''));
  if (!c) throw new Error('症例が見つかりません（無効化されたか削除された可能性があります）');

  var message = String(body.message || '').trim().slice(0, MAX_MESSAGE_CHARS);
  if (!message) throw new Error('指示が空です');

  var history = sanitizeHistory_(body.history);
  var character = resolveCharacter_(String(body.character || 'nurse'), c);
  var result = callGemini_(buildSystemPrompt_(c, character), history, message);

  // 解説は AI に作らせず、症例データの監修済み固定テキストを返す
  var pearl = null;
  if (result.game_state === 'cleared' || result.game_state === 'failed') {
    pearl = {
      diagnosis: c.pearlDiagnosis,
      pitfall: c.pearlPitfall,
      clinicalPearl: c.pearlClinicalPearl
    };
  }
  return { ok: true, result: result, pearl: pearl, character: character };
}

function sanitizeHistory_(raw) {
  if (!Array.isArray(raw)) return [];
  var list = raw
    .filter(function (h) { return h && (h.role === 'user' || h.role === 'model') && typeof h.text === 'string'; })
    .map(function (h) { return { role: h.role, text: h.text.slice(0, MAX_HISTORY_TEXT_CHARS) }; })
    .slice(-HISTORY_LIMIT);
  // Gemini の contents は user から始める
  while (list.length && list[0].role !== 'user') list.shift();
  return list;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
