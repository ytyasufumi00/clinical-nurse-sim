"""
公開ファイルにバージョン番号を付ける（ブラウザのキャッシュで古い JS/CSS が混ざるのを防ぐ）

GitHub Pages は全ファイルを 10 分キャッシュさせるため、更新直後は
「新しい index.html ＋ 古い main.js」のような食い違いが起きる。
docs/ の JS・CSS・キャラ定義の中身からハッシュを作り、index.html の
  - CSS の読み込み（?v=ハッシュ）
  - import map（すべての JS モジュールを ?v=ハッシュ 付きの URL に読み替え）
  - main.js の読み込み（?v=ハッシュ）
を書き換える。キャラの CSS は characters.js が自分の ?v= を引き継いで付ける。

使い方（コミット前に毎回）：  python -I tools/stamp_version.py
"""
import hashlib
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / 'docs'
INDEX = DOCS / 'index.html'
START = '<!-- build:version'
END = '<!-- /build:version -->'


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    files = sorted(
        p for p in DOCS.rglob('*')
        if p.is_file() and p.suffix in {'.js', '.css', '.json'}
        and not any(part.startswith('_') for part in p.relative_to(DOCS).parts)
        and 'dev' not in p.relative_to(DOCS).parts
    )
    h = hashlib.sha256()
    for p in files:
        h.update(p.relative_to(DOCS).as_posix().encode())
        h.update(p.read_bytes())
    ver = h.hexdigest()[:10]

    js = [p.relative_to(DOCS).as_posix() for p in files if p.suffix == '.js' and p.parts[-2] != 'characters']
    imports = ',\n'.join(f'      "./{j}": "./{j}?v={ver}"' for j in js)
    block = (
        f'{START} tools/stamp_version.py が自動生成。手で編集しない -->\n'
        f'  <link rel="stylesheet" href="css/style.css?v={ver}" />\n'
        f'  <script type="importmap">\n  {{\n    "imports": {{\n{imports}\n    }}\n  }}\n  </script>\n'
        f'  {END}'
    )

    html = INDEX.read_text(encoding='utf-8')
    if START in html:
        html = re.sub(re.escape(START) + r'.*?' + re.escape(END), lambda _: block, html, flags=re.S)
    else:
        html, n = re.subn(r'<link rel="stylesheet" href="css/style\.css[^"]*" />', lambda _: block, html, count=1)
        if n != 1:
            sys.exit('index.html に css/style.css の読み込みが見つかりません')
    html, n = re.subn(r'<script type="module" src="js/main\.js[^"]*"></script>',
                      f'<script type="module" src="js/main.js?v={ver}"></script>', html)
    if n != 1:
        sys.exit('index.html に js/main.js の読み込みが見つかりません')
    INDEX.write_text(html, encoding='utf-8', newline='\n')
    print(f'version={ver}  JS {len(js)} 本')


if __name__ == '__main__':
    main()
