"""症例の下書き JSON を GAS の importCases に送り、スプレッドシートへ追加する。

使い方:
    python tools/push_cases.py cases_drafts/mcr_batch1.json

- GAS の URL は docs/js/config.js から読む。
- 管理用トークンは .secrets.local.json（Git 管理外）の {"ADMIN_TOKEN": "..."} から読む。
- 追加された症例は enabled=false（下書き）。スプレッドシートで確認してからチェックを入れる。
"""
import json
import re
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def gas_url() -> str:
    text = (ROOT / "docs" / "js" / "config.js").read_text(encoding="utf-8")
    m = re.search(r"GAS_URL\s*=\s*'([^']+)'", text)
    if not m:
        sys.exit("docs/js/config.js に GAS_URL が設定されていません")
    return m.group(1)


def admin_token() -> str:
    path = ROOT / ".secrets.local.json"
    if not path.exists():
        sys.exit(".secrets.local.json がありません")
    return json.loads(path.read_text(encoding="utf-8"))["ADMIN_TOKEN"]


REQUIRED = ["id", "title", "patientSummary", "initialVitals", "openingLine", "hiddenFacts",
            "pitfallRule", "clearRule", "pearlDiagnosis", "pearlPitfall", "pearlClinicalPearl"]


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    cases = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
    for c in cases:
        missing = [k for k in REQUIRED if not c.get(k)]
        if missing:
            sys.exit(f"{c.get('id', '?')}: 未入力の項目 {missing}")

    body = json.dumps({"action": "importCases", "token": admin_token(), "cases": cases},
                      ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(gas_url(), data=body, method="POST",
                                 headers={"Content-Type": "text/plain;charset=utf-8"})
    # GAS は 302 で結果 URL へ転送する。urllib は GET で追従するのでそのままでよい
    with urllib.request.urlopen(req, timeout=60) as res:
        result = json.loads(res.read().decode("utf-8"))
    if not result.get("ok"):
        sys.exit(f"失敗: {result.get('error')}")
    print("追加:", ", ".join(result["added"]) or "なし")
    print("スキップ（同じ id が既に存在）:", ", ".join(result["skipped"]) or "なし")


if __name__ == "__main__":
    main()
