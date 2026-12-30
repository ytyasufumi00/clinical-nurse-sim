// =========================================================
// Web API エントリポイント
// フロントエンドは Content-Type: text/plain で JSON 文字列を POST する（CORS プリフライト回避）
//   { action: 'cases' }                                → { ok, cases: [公開情報のみ] }
//   { action: 'chat', caseId, character, history, message, jokeCount } → { ok, result, pearl|null, character }
//     jokeCount＝この症例でこれまでに off_task（ふざけ・無茶ぶり）と判定された回数
//   { action: 'giveup', caseId }                       → { ok, pearl }（ギブアップ時に監修済み解説を返す）
// =========================================================

function doPost(e) {
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    switch (body.action) {
      case 'cases':
        return jsonOut_({ ok: true, cases: listPublicCases_() });
      case 'chat':
        return jsonOut_(handleChat_(body));
      case 'giveup':
        return jsonOut_(handleGiveUp_(body));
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
  return jsonOut_({ ok: true, app: 'Clinical Pearl Sim API', model: MODEL_NAME, remainingToday: remainingToday_() });
}

function handleChat_(body) {
  var c = findCase_(String(body.caseId || ''));
  if (!c) throw new Error('症例が見つかりません（無効化されたか削除された可能性があります）');

  var message = String(body.message || '').trim().slice(0, MAX_MESSAGE_CHARS);
  if (!message) throw new Error('指示が空です');

  var history = sanitizeHistory_(body.history);
  var character = resolveCharacter_(String(body.character || 'nurse'), c);
  var jokeCount = Math.max(0, Math.min(99, Math.floor(Number(body.jokeCount) || 0)));
  consumeDailyQuota_(); // 1日の上限を超えていたらここで止まる（Gemini は呼ばない）
  var result = callGemini_(buildSystemPrompt_(c, character, jokeCount), history, message);

  // 解説は AI に作らせず、症例データの監修済み固定テキストを返す
  var pearl = (result.game_state === 'cleared' || result.game_state === 'failed') ? pearlOf_(c) : null;
  return { ok: true, result: result, pearl: pearl, character: character };
}

// ギブアップ：AI は呼ばず、監修済みの解説だけを返す
function handleGiveUp_(body) {
  var c = findCase_(String(body.caseId || ''));
  if (!c) throw new Error('症例が見つかりません（無効化されたか削除された可能性があります）');
  return { ok: true, pearl: pearlOf_(c) };
}

// =========================================================
// 1日あたりの呼び出し上限（Gemini を呼ぶ chat だけを数える）
// =========================================================

/** その日の呼び出し回数を1つ増やす。上限に達していたらエラーにして Gemini を呼ばせない。 */
function consumeDailyQuota_() {
  var props = PropertiesService.getScriptProperties();
  var key = quotaKey_();
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (e) {
    throw new Error('混み合っています。少し待ってからもう一度お試しください。');
  }
  try {
    var used = Number(props.getProperty(key) || 0);
    if (used >= DAILY_CALL_LIMIT) {
      throw new Error('本日の利用回数の上限（' + DAILY_CALL_LIMIT + '回）に達しました。日本時間で日付が変わると、また使えます。');
    }
    props.setProperty(key, String(used + 1));
    // 前日までのカウンタは消しておく（スクリプトプロパティを増やさない）
    Object.keys(props.getProperties()).forEach(function (k) {
      if (k.indexOf('calls_') === 0 && k !== key) props.deleteProperty(k);
    });
    return used + 1;
  } finally {
    lock.releaseLock();
  }
}

function quotaKey_() {
  return 'calls_' + Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
}

/** 今日あと何回使えるか。doGet とエディタからの確認用。 */
function remainingToday_() {
  var used = Number(PropertiesService.getScriptProperties().getProperty(quotaKey_()) || 0);
  return Math.max(0, DAILY_CALL_LIMIT - used);
}

/** 管理用：エディタでこの関数を実行すると、今日のカウンタを0に戻す。 */
function resetDailyQuota() {
  PropertiesService.getScriptProperties().deleteProperty(quotaKey_());
  console.log('今日の呼び出し回数をリセットしました。残り ' + DAILY_CALL_LIMIT + ' 回です。');
}

function pearlOf_(c) {
  return {
    diagnosis: c.pearlDiagnosis,
    pitfall: c.pearlPitfall,
    clinicalPearl: c.pearlClinicalPearl
  };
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
