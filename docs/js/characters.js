// =========================================================
// 相棒キャラの設定（画面に出す文言・担当できる難易度）
// キャラの口調そのものは GAS 側（Prompt.gs）が決める。ここは画面側の固定文言だけ
// =========================================================

export const CHARACTERS = {
  nurse: {
    id: 'nurse',
    name: 'ナースちゃん',
    logName: 'ナース',
    badge: '研修医 × ナースちゃん',
    difficulties: ['初級', '中級', '上級'],
    thinking: 'はい、先生！ちょっと確認してきますね……',
    opening: c => c.openingLine,
    errorReply: msg => `すみません先生、システムエラーが出ちゃいました（${msg}）。もう一度送ってみてください。`,
    loadError: msg => `すみません先生、症例データを読み込めませんでした（${msg}）`,
    fallbackReply: '先生、確認できました！',
    clearedTitle: '🎉 診断・治療クリア！お見事です先生！',
    failedTitle: '🚨 禁忌・ピットフォールにより処置中断',
    demo: [
      { expr: 'normal', text: '先生、お疲れさまです！今日も一緒にしっかり診ていきましょうね。' },
      { expr: 'hint',   text: 'あっ先生！そういえば、ご家族から気になる生活歴を聞いたんですよ！' },
      { expr: 'worry',  text: 'うーん、バイタルが少し落ちてきましたね……早めに方針を決めましょうか。' },
      { expr: 'panic',  text: 'まっ、待ってください先生！そのオーダー、今入れると危険じゃないですか！？' },
      { expr: 'happy',  text: 'さすが先生、完璧な診断と初期治療です！患者さんも落ち着きましたよ！' }
    ]
  },
  doctor: {
    id: 'doctor',
    name: '紫苑先生',
    logName: '紫苑',
    badge: '研修医 × 紫苑先生',
    difficulties: ['中級', '上級'],
    thinking: 'ふふ……結果、取ってきてあげる。いい子で待っていてね？',
    opening: c => `ふふ、来てくれたのね、私の研修医くん。ナースからの申し送りはこうよ。「${c.openingLine}」……さあ、どこから診る？`,
    errorReply: msg => `……あら、システムが邪魔をしたみたい（${msg}）。もう一度、私に聞かせて？`,
    loadError: msg => `症例データが読み込めなかったわ（${msg}）`,
    fallbackReply: 'ふふ、確認してきたわ。',
    clearedTitle: '🎉 診断・治療クリア！……ふふ、合格よ。',
    failedTitle: '🚨 禁忌・ピットフォールにより処置中断',
    demo: [
      { expr: 'normal', text: 'ふふ、今日も来てくれたのね。あなたの指導医は、私だけでいいでしょう？' },
      { expr: 'hint',   text: 'ねえ、内服薬の確認はした？ここだけの話……答えはいつも、病歴の中にあるのよ。' },
      { expr: 'worry',  text: '……ねえ、今の推論で本当にいいの？私、ちゃんと見てるのよ。ずっと、ね。' },
      { expr: 'panic',  text: '待ちなさい。そのオーダーは許さない。患者さんも、あなたも、私が守るの。' },
      { expr: 'happy',  text: 'さすが私の研修医……完璧よ。もう、他の指導医には渡してあげない。' }
    ]
  }
};

export const AUTO = 'auto';

/** 難易度と好みから、実際に担当する相棒を決める（紫苑先生は中級・上級のみ） */
export function resolveCharacter(pref, difficulty) {
  const diff = difficulty || '中級';
  if (pref === AUTO || !CHARACTERS[pref]) return diff === '初級' ? 'nurse' : 'doctor';
  return CHARACTERS[pref].difficulties.includes(diff) ? pref : 'nurse';
}
