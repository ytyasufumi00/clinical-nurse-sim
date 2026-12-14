// =========================================================
// Gemini API 呼び出し（APIキーはスクリプトプロパティ GEMINI_API_KEY）
// =========================================================

var EMOTIONS = ['normal', 'worry', 'panic', 'hint', 'happy'];
var PATIENT_STATUSES = ['stable', 'caution', 'critical', 'cleared'];
var GAME_STATES = ['playing', 'cleared', 'failed'];

var RESPONSE_SCHEMA = {
  type: 'OBJECT',
  properties: {
    reply: { type: 'STRING' },
    emotion: { type: 'STRING', enum: EMOTIONS },
    patient_status: { type: 'STRING', enum: PATIENT_STATUSES },
    new_findings: { type: 'ARRAY', items: { type: 'STRING' } },
    pitfall_triggered: { type: 'BOOLEAN' },
    pitfall_message: { type: 'STRING' },
    game_state: { type: 'STRING', enum: GAME_STATES },
    off_task: { type: 'BOOLEAN' } // ふざけた発言・無茶ぶりなら true（フロントが症例ごとに回数を数える）
  },
  required: ['reply', 'emotion', 'patient_status', 'new_findings', 'pitfall_triggered', 'pitfall_message', 'game_state', 'off_task']
};

// 薬剤投与量など医療の話題で誤ブロックされないよう、高リスクのみブロック
var SAFETY_SETTINGS = [
  'HARM_CATEGORY_HARASSMENT',
  'HARM_CATEGORY_HATE_SPEECH',
  'HARM_CATEGORY_SEXUALLY_EXPLICIT',
  'HARM_CATEGORY_DANGEROUS_CONTENT'
].map(function (category) { return { category: category, threshold: 'BLOCK_ONLY_HIGH' }; });

function callGemini_(systemPrompt, history, message) {
  var apiKey = PropertiesService.getScriptProperties().getProperty('GEMINI_API_KEY');
  if (!apiKey) throw new Error('サーバーに GEMINI_API_KEY が設定されていません');

  var contents = history.map(function (h) {
    return { role: h.role, parts: [{ text: h.text }] };
  }).concat([{ role: 'user', parts: [{ text: message }] }]);

  var payload = {
    systemInstruction: { parts: [{ text: systemPrompt }] },
    contents: contents,
    safetySettings: SAFETY_SETTINGS,
    generationConfig: {
      temperature: GEN_CONFIG.temperature,
      maxOutputTokens: GEN_CONFIG.maxOutputTokens,
      thinkingConfig: { thinkingLevel: GEN_CONFIG.thinkingLevel },
      responseMimeType: 'application/json',
      responseSchema: RESPONSE_SCHEMA
    }
  };

  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + MODEL_NAME + ':generateContent';
  var options = {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': apiKey },
    payload: JSON.stringify(payload),
    muteHttpExceptions: true
  };

  var res, code;
  for (var attempt = 0; attempt < 2; attempt++) {
    res = UrlFetchApp.fetch(url, options);
    code = res.getResponseCode();
    if (code !== 429 && code < 500) break;
    Utilities.sleep(1200);
  }

  var data = JSON.parse(res.getContentText() || '{}');
  if (code !== 200) {
    console.error('Gemini error ' + code + ': ' + res.getContentText());
    throw new Error(code === 429 ? 'AIが混み合っています。少し待ってから送ってください' : 'AI応答エラー（HTTP ' + code + '）');
  }

  var cand = data.candidates && data.candidates[0];
  var text = cand && cand.content && cand.content.parts && cand.content.parts[0] && cand.content.parts[0].text;
  if (!text) {
    var reason = (cand && cand.finishReason) || (data.promptFeedback && data.promptFeedback.blockReason) || 'UNKNOWN';
    throw new Error('AIの応答が空でした（' + reason + '）。言い回しを変えて送ってください');
  }

  var parsed;
  try {
    parsed = JSON.parse(text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim());
  } catch (e) {
    throw new Error('AIの応答を読み取れませんでした。もう一度送ってください');
  }
  return normalizeResult_(parsed);
}

/** スキーマ外の値が来ても画面が壊れないよう整える */
function normalizeResult_(r) {
  function pick(v, list, fallback) { return list.indexOf(v) >= 0 ? v : fallback; }
  var reply = String(r.reply || '先生、確認できました！')
    .replace(/[*#`_~>|]/g, '')
    .replace(/\p{Extended_Pictographic}/gu, '')
    .trim();
  return {
    reply: reply,
    emotion: pick(r.emotion, EMOTIONS, 'normal'),
    patient_status: pick(r.patient_status, PATIENT_STATUSES, 'caution'),
    new_findings: Array.isArray(r.new_findings)
      ? r.new_findings.map(function (s) { return String(s).trim(); }).filter(String).slice(0, 10)
      : [],
    pitfall_triggered: r.pitfall_triggered === true,
    pitfall_message: r.pitfall_triggered === true ? String(r.pitfall_message || '') : '',
    game_state: pick(r.game_state, GAME_STATES, 'playing')
  };
}
