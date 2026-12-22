# Clinical Pearl Sim（研修医 × ナースちゃん 医学教育対話シミュレーター）

## 1. プロジェクト概要
- **コンセプト:** 研修医（プレイヤー）が、ベッドサイドの相棒看護師「ナースちゃん（AI）」と対話しながら、問診・身体診察・検査オーダー・診断・初期治療を行い、難病や診断ピットフォール、クリニカルパールを実践的に学ぶ Web アプリ。
- **対象ユーザー:** 公開ストア向けではなく、身内・研修医・医療スタッフ同士で URL 共有して遊ぶクローズド運用（スマホ・PC 両対応）。
- **既存プロトタイプ:** `prototype/clinical_nurse_sim.html`（ローカル単体 HTML で動作確認済み）。これをモジュール分割・本番構成へ発展させる。プロトタイプ自体は参照用として残し、直接改修しない。

---

## 2. 技術スタック・役割分担
- **アプリ内の推論エンジン:** Gemini API（`gemini-3.5-flash-lite` を標準とし、判定精度を上げたい場合は定数1行で変更可能にする）
- **APIキー保護 & バックエンド:** Google Apps Script（GAS）
  - スクリプトプロパティに `GEMINI_API_KEY` を保管し、フロントエンドには絶対に露出させない。
  - 将来の音声入力（Web Speech API `SpeechRecognition`）のため、**フロントエンド（静的HTML/JS/CSS）とバックエンド（GAS `doPost` API中継）を分離**する（GAS の `HtmlService` iframe 内ではマイク権限がブロックされるため）。
  - 外部フロントエンドから GAS の `doPost` へ `fetch` する際は、CORS プリフライト回避のため `Content-Type: text/plain;charset=utf-8` で JSON 文字列を送る。
- **症例データベース:** Google スプレッドシート（1行＝1症例）または診療科別 JSON ファイル群（スプレッドシート編集 → GAS配信 or JSON出力）。
- **音声出力:** ブラウザ標準の Web Speech API（`window.speechSynthesis`）。APIコストゼロで運用する。

---

## 3. 技術的制約・ノウハウ（厳守）
1. **音声読み上げ（SpeechSynthesis）:**
   - Windows の Edge のクラウド音声（`Microsoft Keita Online` / `Nanami Online` 等）は無音化・不安定になりやすいため、ローカル音声（`localService: true` かつ名前に `Online` を含まない日本語音声）を自動優先選択する。
   - `speechSynthesis.cancel()` 直後に `speak()` を呼ぶと無音になるブラウザがあるため、50〜60ms の `setTimeout` を挟む。
2. **Gemini API コスト最適化と安定化:**
   - `generationConfig.thinkingConfig.thinkingLevel` は `'MINIMAL'`。
   - `temperature` は `0.3〜0.4`。
   - 送信履歴（`contents`）は直近 16 発言程度にスライス。
   - `responseMimeType: 'application/json'` と `responseSchema`（Structured Outputs）を必ず使用。
3. **医学教育アプリとしての安全性・ハルシネーション対策:**
   - 症例データに記載された隠し所見のみを開示し、未記載の検査・所見は架空の異常値を作らず「基準範囲内（特記すべき異常なし）」と返答させる。
   - クリア／失敗時の「確定診断・必須治療・ピットフォール解説・クリニカルパール」は AI に生成させず、**症例データ内の監修済み固定テキスト**をそのまま表示する。
4. **スマホ操作性:**
   - スマホ縦画面でもチャット入力欄・主要ボタン・ナースちゃんステージが見切れないレスポンシブ設計。

---

## 4. ナースちゃん（AIキャラクター）の仕様
- **役割:** プレイヤーを「先生」と呼び、丁寧で親しみやすい口調でサポートする相棒看護師。問診聴取・身体診察・検査結果報告・禁忌オーダーへの警告・ヒント出しの窓口を一本化する。
- **返答ルール:** 自然な日本語 1〜3 文（80〜130文字程度）。`reply` に Markdown 記号や絵文字を含めない。
- **表情・アニメーション（5状態）:**
  - `normal`: 通常の笑顔、呼吸揺れ、ランダムまばたき、バインダー揺れ
  - `worry`: 伏し目・心配眉、声速やや低下
  - `panic`: 白目拡大・小刻み振動・飛び散る汗・赤枠点滅（ピットフォール/禁忌検知時）
  - `hint`: ひらめき電球ポップアップ
  - `happy`: にっこり弧目・キラキラエフェクト・喜びジャンプ（クリア時）
  - 発話中は口パク＋首傾げアニメーションを連動。将来 SVG から立ち絵画像差分（口閉じ・口開け等）へ差し替えやすい構造にする。

### 4b. 紫苑先生（ヤンデレ上級女医、2026-12-11 追加）
- **設定:** 氷室紫苑（ひむろ しおん）、総合内科の指導医。研修医に執着するヤンデレ気質。甘い大人口調、見落としには「目が笑っていない」静かな圧、危険オーダーには激しい制止、正解には恍惚。暴力・脅迫・自傷・性的表現は禁止（Prompt.gs の CHARACTER_PERSONA に明記）。
- **見た目:** 通常版（svgShion.js）のみ。2026-12-11 に Gemini 版の見た目違いを一時追加したが、ユーザーの希望で取り外した（manifest の `looks` の仕組みは残してある）。
- **表情（JSON の emotion 5種を流用）:** normal=微笑、hint=ウインク＋眼鏡の光、worry=ヤンデレ顔（ハイライト消失・瞳がにごる・顔に影・首かしげ・紫オーラ・ゴゴゴ）、panic=激昂（瞳孔が点・赤オーラ・振動）、happy=恍惚（ハート目・頬染め・ハートが舞う）。
- **実装:** `docs/characters/doctor/`（manifest.json・style.css）＋ `js/renderers/svgShion.js`。chat API は `character`（manifest の id と同じ）を受け取る。

- **担当の割り当て（2026-12-14 改定）:** おまかせ時は、初級＝ナースちゃん・チリリ、中級・上級＝紫苑先生・獅子堂先生から症例ごとにランダム（manifest の `difficulties` がおまかせの担当範囲。症例リセット・次の症例でも選び直す。症例の途中で「おまかせ」に戻したときは、今の相棒が担当内ならそのまま）。画面の「相棒」プルダウンで指名もでき（localStorage に保存）、指名した相棒は難易度に関係なく担当する。フロントは決まった相棒の id を GAS へ送るので、GAS の `resolveCharacter_` はそれをそのまま使う（GAS の difficulties / caseNoMultipleOf は "auto" が来たときの予備で、フロントとは一致しない）。症例の途中でプルダウンを変えると、会話・所見・ターン数はそのままで相棒だけが交代する（登場演出＋manifest の ui.takeover の台詞）。応答待ちと開始アニメ中は変更不可。

### 4b-2. 獅子堂先生（熱血マッチョ兄さん上級医、2026-12-11 追加）
- **設定:** 獅子堂 剛（ししどう ごう）、救急・総合内科の上級医。筋骨隆々・はちまき・テンション高め・オーバーアクション。「研修医」「君」と呼び、感嘆符多め、スポーツ・筋トレのたとえ。パワハラ的言動（怒鳴る・人格否定・根性論）、体罰・暴力・性的表現・体型いじりは禁止（Prompt.gs に明記）。
- **見た目（2026-12-14 差し替え）:** ユーザーが Gemini で作った「ゴリマッチョ熱血先生 完成版」を採用。逆立つ黒髪・極太眉・黒タンクトップに半袖白衣・赤い聴診器・右手に 100kg ダンベル・胸に「獅子堂」の名札。暗い焦げ茶のステージ。以前のはちまき・ポーズ入れ替え版は git 履歴にある。
- **表情:** normal=ダンベルをゆっくりカール＋胸筋ピクピク、hint=キラキラ星・歯がキラリ・力こぶ「グッ！」、worry=困り眉・大粒の汗・顔色が悪い・ダンベルが上がらない「ムムッ…」（int-2 で汗が2粒・首を深くかしげる）、panic=背後の炎・青筋・赤い瞳・激しい震え「ドンッ！」、happy=金色の回転後光・弧の目・ガッツポーズ連打「ムキッ！」。考え中は「…」とダンベルを下ろす。
- **単発演出（キャラ固有に上書き）:** enter=上からドスンと着地、pitfall=身を乗り出して揺れる、clear=2回ジャンプ、fail=がっくり膝をつく（灰色）、giveup=肩を落として立ち直る。
- **効果音:** manifest の `cry: "macho"`（cry.js のレシピ）。読み上げ ON のとき、hint/happy はキラッとした2音、panic は低いうなりを台詞の前に鳴らす（normal/worry は鳴らさない）。pitfall 演出では「ドンッ」という低音（cry.js の EVENT_SOUNDS）。
- **声:** manifest の `voicePrefer`（Ichiro / Otoya / Hattori / Daichi / Keita）に一致する男性のローカル音声があれば優先（手動で音声を選んだとき・Android では使わない）。ピッチ 0.65〜0.78 の野太い声。
- **実装:** `docs/characters/macho/`（manifest.json・style.css）＋ `js/renderers/svgMacho.js`。SVG の回転軸は親 `<g>` の translate で原点に置いた関節（肘・胸筋）。

### 4b-3. チリリ（電気ハリネズミの見習いナース、2026-12-11 追加）
- **経緯:** ユーザーが Gemini で作った「ピカチュウナース」案をもとに依頼されたが、ピカチュウは他社の著作物・商標で、Public リポジトリ・公開サイトなので、似せたものは作らないと説明し、オリジナルの電気ハリネズミに置き換えた（ユーザー了承済み）。黄色・赤い丸ほっぺ・先の黒い長耳・ギザギザ尻尾など、既存キャラを連想させる要素は使わない。
- **見た目:** ラベンダーグレーの針の先が静電気で水色に光る、まんまるのハリネズミ。ナースキャップ・エプロン・体温計。panic で針が逆立って放電、worry で針がしぼんで汗、hint で手を挙げて「！」、happy で両手を上げてキラキラ。
- **出現:** おまかせ時は初級でナースちゃんとランダム（2026-12-14 までは Case 番号が3の倍数のときだけ出ていた）。指名すればどの症例でも出る。
- **鳴き声:** `js/cry.js`（Web Audio で合成、音声ファイルなし）。manifest の `cry` があるキャラは台詞の前に短く鳴いてから読み上げ（読み上げ OFF では鳴かない）、pitfall 演出で放電音。

### 4c. 相棒キャラの構成（Phase 1、2026-12-11 実装）
- **キャラ定義:** `docs/characters/<id>/manifest.json`（名前・担当難易度・描画方式・表情一覧と代替表 fallback・声色 voice・画面文言 ui・カットイン台詞 cutin・デモ台詞）。一覧は `docs/characters/index.json`。
- **描画モジュール:** `js/renderers/`（共通仕様は同フォルダの README.md：mount / unmount / setExpression / setTalking / setMouth / playEvent）。登録表 `renderers/index.js`。Phase 2 の差分画像方式はここに `sprite` を足す。
- **演出の司令塔:** `js/director.js` が4層を管理（①常時ループ ②表情 expr-*＋強さ int-0〜2 ③発話・確認中＋口パク ④単発演出 ev-enter/pitfall/clear/fail＋カットイン）。main.js はキャラの中身を知らない。
- **口パク:** `js/lipsync.js`。文章から母音タイムライン（1モーラ≒120ms、漢字2モーラ、句読点で休止）を作り、読み上げの onboundary で再同期。setInterval 約30fps（rAF は環境で止まるため不採用）。読み上げOFFでも見積もり時間だけ動く。
- **表情の強さ:** main.js の intensityFor（警告回数＋worry の連続）。
- **確認ページ:** `docs/dev/characters.html`（全キャラ×全表情の一覧、表情・強さ・演出・口パクの操作）。URL 指定 `?who=doctor&expr=worry&int=2&event=pitfall&freeze=450&solo=1` で特定の瞬間を固定して撮影できる。headless の仮想時間では演出の終了タイマーが先に進むので、budget は演出時間（1.1〜2.1秒）より短くする。
- **headless 撮影の注意:** ウィンドウの高さが低い（300px前後）と真っ白になる。`freeze` で止めても setTimeout は進むので、budget は演出・開始アニメの長さ未満にする。止まったら自分が起動した msedge だけ停止して再実行。

### 4d. 症例の開始とギブアップ（2026-12-11 追加）
- 起動時は症例を自動で始めず、ステージに開始画面を出す。開始ボタン（上部バーと開始画面）：ランダム／初級／中・上級（空欄は中級扱い）。その訪問で未出題の症例を優先し、一巡したらリセット。プルダウンでの個別指定も可。進行中なら確認ダイアログ。
- 開始アニメーション（心電図→CASE START→症例カード、約2.6秒、タップでスキップ、相棒の配色に追従）。スマホでは position: fixed で全画面に出す（症例情報がステージより上にあるため）。終了後に相棒の登場演出。
- ギブアップ：GAS の `giveup` アクションが AI を呼ばずに監修済み解説を返す。解説パネルは黄色系（`.giveup`）、相棒はギブアップ台詞（manifest の ui.giveupLine）とカットイン（cutin.giveup）。
- 「次の症例へ」は同じ開始条件でランダム（プルダウン指定時は次の番号）。
- 定型ボタン（病歴・内服聴取／身体診察／採血・尿検査／画像オーダー／ヒント）は、押した時点でその文を指示として送る（入力欄の書きかけはそのまま）。
- 選んでいる開始条件（ランダム／初級／中・上級）のボタンは `.active`（二重の縁取り＋✔）で示す。「症例リセット」は同じ開始条件から別の症例を選び直す（プルダウンで個別指定した症例はその症例をやり直す。同じ症例のやり直しは解説パネルの「やり直す」でもできる）。
- 読み上げ：冒頭台詞は開始アニメ後（リセット時は即時）に読み上げ。起動直後の歓迎台詞は操作前なので読まない（ブラウザの自動再生制限）。スマホ対策として最初のタップで無音の発話を1回して許可を取る（voice.js の unlock）、発話オブジェクトを保持、speak 前に resume()。速さスライダー（0.6〜2.0倍、localStorage `cps.rateScale`）はキャラ・感情ごとの話速に掛け、口パクの長さにも反映。「もう一度」ボタンで直前の台詞を再生。Android では音声の既定を「端末の標準音声」（voice を指定しない）にする（Chrome で voice 指定すると無音になる端末があるため）。読み上げ失敗時は音声バーにエラー名を表示。
- **今後:** Phase 2＝差分画像レンダラーと紫苑先生の高画質化（素材が必要）、Phase 3＝characters シートで人格管理・emotion 8種化・新キャラ、Phase 4＝Live2D・音声ファイル型 TTS。

---

### 4e. ふざけた発言・無茶ぶりへの反応（2026-12-14 追加）
- AI が毎回 `off_task`（ふざけ・無茶ぶりか）を判定して返す。フロントが症例ごとに回数（state.jokes、相棒を替えても引き継ぐ）を数え、`jokeCount` として GAS に送る。
- GAS の `jokeGuide_` が回数から段階を決めてプロンプトに入れる：1〜3回目＝ノリツッコミ（happy/hint）、4〜6回目＝冷静に受け流す（normal/worry）、7回目以降＝激怒（panic、表情の強さ int-2。pitfall にはしない）。激怒でも人格否定・侮辱・暴言・脅しは禁止。
- 危険なオーダーは冗談の形でもピットフォール扱いを優先する。

## 5. Gemini Structured Outputs の JSON スキーマ
```json
{
  "reply": "string (音声読み上げ用セリフ)",
  "emotion": "normal | worry | panic | hint | happy",
  "patient_status": "stable | caution | critical | cleared",
  "new_findings": ["string (今回新たに開示した重要所見のみ)"],
  "pitfall_triggered": "boolean",
  "pitfall_message": "string (警告バナー表示用メッセージ)",
  "game_state": "playing | cleared | failed",
  "off_task": "boolean (ふざけた発言・無茶ぶりなら true)"
}
```

---

## 6. 構成と決定事項（2026-12-11）
- `docs/`：フロントエンド（GitHub Pages、`/docs` 配信）。ES Modules。
  - `js/config.js`（GAS_URL。空ならデモモード）、`js/api.js`（GAS通信）、`js/voice.js`（読み上げ）、`js/characters.js`（manifest 読み込み・担当決定）、`js/director.js`（演出の司令塔）、`js/lipsync.js`（口パク）、`js/renderers/`（キャラ描画）、`characters/<id>/`（キャラ定義と CSS）、`js/main.js`（ゲーム進行）
- `gas/`：バックエンド。スプレッドシートに紐づいた Apps Script。clasp は使わず、エディタに貼り付けてデプロイ（Node 未導入のため）。
- **症例データはスプレッドシート `cases` シートのみに置く**。フロントへは公開項目（id/department/title/patientSummary/initialVitals/openingLine）だけを返し、解説（pearl*）はクリア/失敗時に GAS が返す。隠し所見・ルールをフロントや Public リポジトリに置かないこと。
- `gas/SeedCases.gs` と `prototype/` は正解を含むため .gitignore 済み。
- アクセス制限なし（ユーザー判断）。URL 共有で運用する。

## 7. 症例の追加フロー（2026-12-11 確立）
- 題材：MedCaseReasoning（Hugging Face `zou-lab/MedCaseReasoning`、PMC症例報告ベース、データセットはMIT／元論文の著作権は個別）。`sources/` にダウンロード（Git管理外）。
- 英文を転載せず、事実だけを日本語の症例に再構成し、単位は日本の慣用単位へ換算。論文にない検査値は作らない。外注検査は「結果は後日」とする。解説は論文の治療・転帰に沿う。`source` に PMC URL。
- 下書きは `cases_drafts/*.json`（Git管理外）→ `python tools/push_cases.py <json>` で GAS の `importCases` へ送る。常に enabled=false・reviewStatus=下書きで入り、ユーザー（腎臓内科専門医）が監修して有効化する。
- 選定基準：初期治療で正解が決まる／典型的ピットフォールがある／内科・救急・腎臓で教育的価値が高い。外科・画像・皮膚・眼科や病理診断で終わる症例は不向き。
- 投入済み：Case 4〜9（mcr_5oxoproline, mcr_eudka, mcr_metformin_hd, mcr_ethylene_glycol, mcr_hit, mcr_sulfonylurea）、Case 10〜12（wjem_carcinoid_heart, jgim_enktl_lactate, intmed_fibrin_ft4：ソース比較の試作）。
- ユーザー評価：MedCaseReasoning 由来は「やや難しい」。ホメピゾールは国内で使用可。適応外の薬には「(適応外)」と明記する。
- ソース比較（PMC の efetch で取得。社内網の SSL 検査のため HTTP は PowerShell で行い、解析は Python）：
  - WestJEM／CPC-EM の CPC（約45件・全文取得可）：救急外来のよくある主訴が入口で、検査表と Key Teaching Points がある → 中級向き。
  - Internal Medicine（J-STAGE、症例報告 約555件・全文取得可）：日本の診療に直結するが希少・専門例が多い → 上級。厳選が必要。
  - JGIM Exercises in Clinical Reasoning（約85件中、全文取得可は1割弱）：推論の質は最高だが診断で終わる例が多い → 上級・少数。
  - MedCaseReasoning：症例報告ベースで中〜上級。
- 難易度（2026-12-11 導入）：`difficulty` 列（初級/中級/上級、空欄＝中級）。プロンプトの DIFFICULTY_GUIDE でナースのヒント量が変わる（初級＝抜けを指摘し所見の意味を添える、上級＝聞かれたことだけ）。危険オーダーの警告は全難易度で必須。既存症例の難易度変更は `push_cases.py --update`（difficulty のみ書き換え可）。
- 初級症例はガイドライン準拠のオリジナル（論文の症例は希少例が多く初級に向かない）：Case 13〜17（basic_hyperkalemia, basic_hyponatremia, basic_dka, basic_obstructive_pyelo, basic_anaphylaxis）。
- 初級 第2弾（2026-12-11 投入、下書き・監修待ち）：Case 18〜30 の13件（`cases_drafts/beginner_batch2.json`）。循環器・呼吸器・電解質・救急・中毒・神経・消化器から、初期治療で正解が決まり典型的ピットフォールがある題材を選定。Case 18/21/24/27/30 は3の倍数なのでおまかせ時はチリリ担当。適応が不確かな薬は解説内で「添付文書で確認」「(適応外)」と明記。
- 中級 第1弾（2026-12-14 投入、下書き・監修待ち）：Case 31〜40 の10件（`cases_drafts/intermediate_batch1.json`）。ガイドライン準拠のオリジナルで「初級の典型＋もう一段の落とし穴」。循環器・腎臓・内分泌・血液・消化器から選定。
- 症例追加の計画（2026-12-14 合意）：目安 初級20・中級20・上級15。次は上級（論文症例から厳選、約8件、Case 41〜）、その後に分野の穴埋め。1回8〜10件ずつ、監修結果を次の弾に反映する。
- 上級 第1弾（2026-12-14 投入、下書き・監修待ち）：Case 41〜48 の8件（`cases_drafts/advanced_batch1.json`）。MedCaseReasoning 4件（電解質・中毒）と Internal Medicine 4件（腎臓・感染症・呼吸器・神経）。これで目安（初級20・中級20・上級15）に対し 初級19・中級17・上級12。次は分野の穴埋め（中級と上級を混ぜて）。
- 分野の穴埋め 第1弾（2026-12-15 投入、下書き・監修待ち）：Case 49〜56 の8件（`cases_drafts/mixed_batch1.json`）。初級1（消化器）・中級4（腸管虚血・中毒・神経筋・脊椎感染、ガイドライン準拠のオリジナル）・上級3（MedCaseReasoning：腎臓・膠原病／内分泌・血液／膠原病・血液）。これで目安に対し 初級20・中級21・上級15（全件 enabled=false のため、監修後に有効化）。
- 大量追加（2026-12-15 投入、下書き・監修待ち）：ユーザー指示「初級と中・上級を同じぐらいの割合で、それぞれ20症例ずつ目安」。初級 Case 57〜76 の20件（`cases_drafts/beginner_batch3.json`・`beginner_batch4.json`、ガイドライン準拠のオリジナル）、中級 Case 77〜88 の12件（`intermediate_batch2.json`、オリジナル）、上級 Case 89〜96 の8件（`advanced_batch2.json`、MedCaseReasoning）。合計 初級40・中級33・上級23（中・上級 56）。
- 別チャットで Case 97〜116 の20件（初級8・中級8・上級4）が追加・有効化済み（ローカル下書きなし）。番号・題材の重複に注意。
- 追加（2026-12-22 投入、下書き・監修待ち）：Case 117〜140 の24件（`cases_drafts/batch_117_140.json`）。初級8（眼科・泌尿器・肝臓・腎臓・血管・神経・外科・中毒、オリジナル）、中級6（アレルギー・肝臓・循環器・感染症・腎臓・産科、オリジナル）、上級10（MedCaseReasoning）。Case 97〜116 と重なる題材は除外済み。合計 初級56・中級47・上級37。
- 追加 第2弾（2026-12-22 投入、下書き・監修待ち）：Case 141〜170 の30件。初級10（`beginner_batch6.json`、眼科・皮膚・耳鼻科・循環器・中毒・内分泌・産科・感染症・神経・血液、オリジナル）、中級10（`intermediate_batch4.json`、中毒2・消化器・腫瘍・循環器・泌尿器・代謝・感染症・神経・呼吸器、オリジナル）、上級10（`advanced_batch4.json`、MedCaseReasoning：腎臓3・膠原病3・血液・感染症など）。合計 初級66・中級57・上級47。
## 8. 開発ルール
- git identity は `ytyasufumi00` / `yt.yasufumi00@gmail.com`（本名・病院メールを混入させない）。
- やりとりは日本語で行う。
- docs/ の JS・CSS・JSON を変えたら、commit 前に必ず `python -I tools/stamp_version.py` を実行する。GitHub Pages は max-age=600 でキャッシュするため、これを忘れると新しい HTML と古い JS が混ざって動く。index.html の build:version ブロックは手で編集しない。
