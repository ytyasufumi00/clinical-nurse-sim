# 描画モジュール（renderer）の共通仕様

相棒キャラの「絵」を担当するモジュール。`create()` を export し、次のメソッドを持つオブジェクトを返す。
main.js / director.js はこのメソッドしか呼ばないので、SVG・差分画像・Live2D など中身は自由に差し替えられる。

| メソッド | 役割 |
|---|---|
| `mount(slot)` | `#charSlot` に自分の DOM（ルート要素に `class="char-svg"`）を差し込み、まばたき等のタイマーを始める |
| `unmount()` | DOM とタイマーを片付ける（相棒の切り替え時に呼ばれる） |
| `setExpression(name, intensity)` | 表情を変える。`name` は manifest の `expressions` のどれか（代替は director が解決済み）。`intensity` は 0〜2 |
| `setTalking(on)` | 発話中の口（開閉できる口）と、閉じた口を切り替える |
| `setMouth(level, vowel)` | 口の開き 0〜1 と母音（a/i/u/e/o/n/空）。lipsync.js が毎フレーム呼ぶ |
| `playEvent(name)` | 任意。単発演出（enter / pitfall / clear / fail）でキャラ固有の動きをしたいとき |

## 見た目の切り替えは CSS に寄せる

director.js がステージ（`#stage`）に次のクラスを付ける。キャラの CSS（`characters/<id>/style.css`）はこれを手がかりに見た目を変える。

- `char-<id>`：表示中の相棒
- `expr-<name>`：表情
- `int-0` / `int-1` / `int-2`：表情の強さ（警告の回数や、ヤンデレ顔の連続などから main.js が決める）
- `speaking` / `thinking`：発話中／確認中
- `ev-enter` / `ev-pitfall` / `ev-clear` / `ev-fail`：単発演出の再生中（数秒で自動的に外れる）

## 見た目違い（looks）

manifest に `"looks": ["描画方式A", "描画方式B"]` を書くと、同じキャラ（口調・声・台詞は共通）で見た目だけ違うものを持てる。
症例を開くたびにランダムで1つ選ばれる（main.js → `director.use(manifest, { reroll: true })`）。
キャラ確認ページでは `?who=doctor:1` のように番号で指定できる。各描画方式の SVG の id は他と重ならないようにする。

## 新しいキャラの追加手順

1. `docs/characters/<id>/manifest.json` と `style.css`（必要なら画像）を置く
2. `docs/characters/index.json` に id を足す
3. 新しい描画方式なら `renderers/index.js` に登録する
4. 口調は GAS 側（Prompt.gs の `CHARACTER_PERSONA`。id は manifest と同じ）に足す
