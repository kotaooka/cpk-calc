from pathlib import Path
import re, markdown
root = Path(__file__).resolve().parent.parent


def render(name):
    md = (root / 'docs' / name).read_text(encoding='utf-8')
    md = re.sub(r'^( +)', lambda m: m.group(1) * 2, md, flags=re.M)
    html = markdown.markdown(md, extensions=['tables', 'fenced_code', 'sane_lists'])
    return re.sub(r'<(/?)h([1-5])>', lambda m: f'<{m.group(1)}h{int(m.group(2)) + 1}>', html)


idx = root / 'index.html'
s = idx.read_text(encoding='utf-8')
html = render('explanation.md')
new, n = re.subn(r'<!--EXPLAIN-START-->.*?<!--EXPLAIN-END-->', lambda m: '<!--EXPLAIN-START-->\n' + html + '\n<!--EXPLAIN-END-->', s, flags=re.S)
assert n == 1, '埋め込み位置の目印が見つかりません'
idx.write_text(new, encoding='utf-8', newline='\n')
# 英語版の解説。tools/make-en.js が en/index.html に埋め込む
(root / 'i18n' / 'explanation.en.html').write_text(render('explanation.en.md') + '\n', encoding='utf-8', newline='\n')
print('index.html に解説を埋め込み、i18n/explanation.en.html を書きました')
