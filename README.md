# Clinical Pearl Sim

研修医がナースちゃん（AI 看護師）と対話しながら、問診・診察・検査・診断・初期治療を進める医学教育シミュレーター。

```
docs/   フロントエンド（GitHub Pages で公開する静的サイト）
gas/    バックエンド（Google Apps Script。Gemini 中継と症例配信）
```

- 症例データは Google スプレッドシートの `cases` シート（1行＝1症例）に置く。
- 隠し所見・判定ルール・解説は GAS 側だけが持ち、ブラウザに送るのは公開情報だけ。解説はクリア／失敗時に初めて返す。
- Gemini API キーは GAS のスクリプトプロパティ `GEMINI_API_KEY` に保管する。

## セットアップ

### 1. スプレッドシートと GAS
1. Google ドライブで新しいスプレッドシートを作る（名前の例：`Clinical Pearl Sim 症例DB`）。
2. メニューの「拡張機能 → Apps Script」を開く。
3. `gas/` の `.gs` ファイル7つ（`Config` / `Code` / `Cases` / `Prompt` / `Gemini` / `Setup` / `SeedCases`）をこの順に1つにまとめ、エディタの `コード.gs` の中身と全部置き換えて保存する。ファイル名は `コード.gs` のままでよい（Claude に頼むと、まとめたものをメモ帳で開いてくれる）。
4. （`appsscript.json` の設定は、デプロイ画面で同じことを選べるので不要）
5. 「プロジェクトの設定（歯車）」の「スクリプト プロパティ」に `GEMINI_API_KEY` を追加する（値は Google AI Studio で発行したキー）。
6. エディタで `setupCaseSheet` を選んで実行する。初回だけ権限の承認が求められる。
   → `cases` シートができ、初期症例3件が入る。
7. `testChat` を実行し、実行ログにナースちゃんの JSON 応答が出れば、Gemini との接続は成功。
8. 「デプロイ → 新しいデプロイ → 種類：ウェブアプリ」を選ぶ。実行ユーザーは「自分」、アクセスできるユーザーは「全員」にする。
   → 表示される `https://script.google.com/macros/s/.../exec` の URL を控える。

### 2. フロントエンド
1. `docs/js/config.js` の `GAS_URL` に、控えた URL を貼る。
2. GitHub に push し、リポジトリの Settings → Pages で「Branch: main / フォルダ: /docs」を選ぶ。

`GAS_URL` が空のままだとデモモードで起動する（通信せず、画面・表情・読み上げだけ確認できる）。

### ローカルで確認する
ES Modules を使っているため、`index.html` をダブルクリックで開いても動かない。簡易サーバー経由で開く。
```
python -m http.server 8000 -d docs
```
→ http://localhost:8000

## 症例の追加・編集
- `cases` シートに1行追加し、`enabled` にチェックを入れる。各見出しセルのメモに、列ごとの書き方がある。
- `hiddenFacts` は、1つのセル内で項目ごとに改行（Alt+Enter）して書く。
- 編集した内容は最大5分で反映される。すぐ反映したいときは、エディタで `clearCasesCache` を実行する。
- `pearlDiagnosis` / `pearlPitfall` / `pearlClinicalPearl` は、そのままプレイヤーに表示される監修済みの文章。AI は生成しない。

## 症例の下書きを一括で送り込む（管理用）
1. GAS のスクリプトプロパティに `ADMIN_TOKEN`（任意の長いランダム文字列）を登録し、同じ値を `.secrets.local.json` に `{"ADMIN_TOKEN": "..."}` の形で保存する（Git 管理外）。
2. 症例 JSON（`cases_drafts/` に置く。Git 管理外）を用意して送る。
   ```
   python tools/push_cases.py cases_drafts/xxx.json
   ```
3. 送り込まれた症例は `enabled` が外れた下書き（`reviewStatus: 下書き`）になる。シートで内容を確認し、`reviewStatus` を「監修済み」にしてから `enabled` にチェックを入れると出題される。

## GAS を更新したとき
コードを貼り替えたら「デプロイ → デプロイを管理 → 編集（鉛筆）→ バージョン：新バージョン」で更新する。こうすると URL が変わらない。

## 注意
- アクセス制限はかけていない。GAS の URL を知っていれば誰でも Gemini を呼び出せる（課金は自分の API キー）。URL は信頼できる相手にだけ共有すること。
- Gemini の呼び出しは **1日100回まで**（日本時間の暦日でリセット）。上限は `gas/Config.gs` の `DAILY_CALL_LIMIT` で変える。
  - 今日あと何回使えるかは、GAS の URL をブラウザで開くと `remainingToday` に出る。
  - 途中でリセットしたいときは、エディタで `resetDailyQuota` を実行する。
  - 上限はあくまで課金の歯止めで、アクセス制限の代わりにはならない。
- `gas/SeedCases.gs` と `prototype/` は正解を含むため `.gitignore` で除外している。
