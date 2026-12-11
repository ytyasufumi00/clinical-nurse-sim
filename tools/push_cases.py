"""症例データを GAS の管理用 API に送る。

使い方:
    python tools/push_cases.py cases_drafts/xxx.json            症例の下書きを追加（importCases）
    python tools/push_cases.py --update cases_drafts/yyy.json   既存症例の一部の列を書き換え（updateCases）
        yyy.json の形式: [{"id": "wernicke", "fields": {"difficulty": "初級"}}, ...]
        書き換えられる列は GAS 側の UPDATABLE_KEYS（現在は difficulty のみ）。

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

REQUIRED = ["id", "title", "patientSummary", "initialVitals", "openingLine", "hiddenFacts",
            "pitfallRule", "clearRule", "pearlDiagnosis", "pearlPitfall", "pearlClinicalPearl"]
DIFFICULTIES = {"初級", "中級", "上級"}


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


def post(payload: dict) -> dict:
    body = json.dumps({**payload, "token": admin_token()}, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(gas_url(), data=body, method="POST",
                                 headers={"Content-Type": "text/plain;charset=utf-8"})
    # GAS は 302 で結果 URL へ転送する。urllib は GET で追従するのでそのままでよい
    with urllib.request.urlopen(req, timeout=60) as res:
        result = json.loads(res.read().decode("utf-8"))
    if not result.get("ok"):
        sys.exit(f"失敗: {result.get('error')}")
    return result


def do_import(cases: list) -> None:
    for c in cases:
        missing = [k for k in REQUIRED if not c.get(k)]
        if missing:
            sys.exit(f"{c.get('id', '?')}: 未入力の項目 {missing}")
        if c.get("difficulty") and c["difficulty"] not in DIFFICULTIES:
            sys.exit(f"{c['id']}: difficulty は 初級/中級/上級 のいずれか")
    result = post({"action": "importCases", "cases": cases})
    print("追加:", ", ".join(result["added"]) or "なし")
    print("スキップ（同じ id が既に存在）:", ", ".join(result["skipped"]) or "なし")


def do_update(updates: list) -> None:
    result = post({"action": "updateCases", "updates": updates})
    print("更新:", ", ".join(result["updated"]) or "なし")
    print("見つからない id:", ", ".join(map(str, result["notFound"])) or "なし")
    print("拒否（書き換え不可の列・値）:", ", ".join(result["rejected"]) or "なし")


def main() -> None:
    args = sys.argv[1:]
    if len(args) == 1:
        do_import(json.loads(Path(args[0]).read_text(encoding="utf-8")))
    elif len(args) == 2 and args[0] == "--update":
        do_update(json.loads(Path(args[1]).read_text(encoding="utf-8")))
    else:
        sys.exit(__doc__)


if __name__ == "__main__":
    main()
