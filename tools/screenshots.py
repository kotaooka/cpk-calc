import functools, http.server, re, sys, threading
from pathlib import Path
from playwright.sync_api import sync_playwright

# ---- ここから QC Workbench の撮影で共通（qc-workbench-new-tool の references/images.md） ----
ROOT = Path(__file__).resolve().parent.parent
SITE = ROOT
OUT = ROOT / 'docs' / 'screenshots'
FONT_DIR = Path(sys.argv[1] if len(sys.argv) > 1 else 'fonts')


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(SITE)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return f'http://127.0.0.1:{srv.server_port}/'


URL = serve()


def font_css():
    css = ''
    for pkg, files in [('biz-udpgothic', ['400.css', '700.css']), ('ibm-plex-mono', ['500.css'])]:
        base = next(FONT_DIR.glob(f'fontsource-{pkg}-*/package'))
        for f in files:
            css += re.sub(r'url\(\./files/([^)]+)\)', lambda m: f'url(https://fonts.local/{pkg}/{m.group(1)})', (base / f).read_text(encoding='utf-8'))
    return css


def route_fonts(page):
    css = font_css()
    page.route('https://fonts.googleapis.com/**', lambda r: r.fulfill(status=200, content_type='text/css', body=css))
    def serve_font(r):
        pkg, name = r.request.url.split('https://fonts.local/')[1].split('/', 1)
        path = next(FONT_DIR.glob(f'fontsource-{pkg}-*/package/files')) / name
        r.fulfill(status=200, content_type='font/woff2' if name.endswith('woff2') else 'font/woff', body=path.read_bytes())
    page.route('https://fonts.local/**', serve_font)
# ---- ここまで共通 ----


def open_page(b, path='index.html', **ctx):
    ctx.setdefault('viewport', {'width': 1280, 'height': 900})
    pg = b.new_context(service_workers='block', **ctx).new_page()
    route_fonts(pg)
    pg.goto(URL + path); pg.wait_for_load_state('networkidle')
    ok = pg.evaluate("""async (s) => { await document.fonts.ready;
        await document.fonts.load("500 15px 'IBM Plex Mono'", "1.33");  // 最初の画面に等幅の数字が無いので先に読む
        await document.fonts.load("15px 'BIZ UDPGothic'", s);
        return [document.fonts.check("15px 'BIZ UDPGothic'", s), document.fonts.check("500 15px 'IBM Plex Mono'", "1.33")]; }""", 'Capability' if path.startswith('en/') else '工程能力')
    assert all(ok), f'フォント未読込: {ok}'
    return pg

def shoot(page, selector, path, height):
    page.add_style_tag(content='header.top{position:static!important}.wrap,.top-in{max-width:1280px!important}')
    page.mouse.move(0, 0)
    page.evaluate('document.fonts.ready')
    y = page.locator(selector).bounding_box()['y'] + page.evaluate('scrollY')
    page.screenshot(path=str(path), full_page=True, clip={'x': 0, 'y': y - 10, 'width': 1280, 'height': height})

def shoot_all(b, path, pre, words):
    """path のページで撮る。pre はファイル名の頭（英語版は en-）、words は貼り付ける見出し（ロット・検査数・不良数・外径・長さ）"""
    lot, n_, d_, od, ln = words
    pg = open_page(b, path)
    pg.click('#sampleBtn'); pg.wait_for_selector('#targetChips input')
    for t in 'ABC': pg.check(f'#targetChips input[value="{t}"]')
    pg.check('#sameSpec'); pg.fill('#specBody input[data-k="usl"]', '1.3'); pg.fill('#specBody input[data-k="lsl"]', '-0.3')
    pg.click('#runCap'); pg.wait_for_selector('#summary table'); pg.wait_for_timeout(500)
    pg.evaluate('document.fonts.ready'); pg.click('#themeBtn'); pg.click('#themeBtn'); pg.click('#themeBtn')
    shoot(pg, '#capResult', OUT / f'{pre}capability.png', 1250)
    pg.click('nav.tabs button[data-tab="test"]'); pg.select_option('#tKind', 'welch'); pg.check('#doOverlay')
    pg.click('#runTest'); pg.wait_for_selector('#testCards .res'); pg.wait_for_timeout(500)
    shoot(pg, '#testResult', OUT / f'{pre}test.png', 900)
    pg3 = open_page(b, path)
    pg3.click('#srcSeg button[data-v="grid"]'); pg3.wait_for_selector('#gridWrap input[data-r="0"]')
    ns = [200, 150, 250, 200, 180, 220, 200, 160, 240, 200, 190, 210, 200, 170, 230, 200, 150, 200, 250, 210]
    ds = [5, 4, 9, 6, 4, 7, 5, 3, 8, 6, 5, 6, 7, 4, 7, 5, 13, 6, 8, 5]
    tsv = f'{lot}\t{n_}\t{d_}\n' + '\n'.join(f'L{i + 1:02d}\t{n}\t{d}' for i, (n, d) in enumerate(zip(ns, ds)))
    pg3.click('#gridWrap input[data-r="0"][data-c="0"]')
    pg3.evaluate("""t => { const el = document.activeElement; const dt = new DataTransfer(); dt.setData('text/plain', t); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }""", tsv)
    pg3.wait_for_timeout(600)
    pg3.click('nav.tabs button[data-tab="attr"]'); pg3.click('#runAttr'); pg3.wait_for_selector('#attrCharts svg')
    pg3.click('#propExample'); pg3.click('#runProp'); pg3.wait_for_selector('#propCards .res'); pg3.wait_for_timeout(500)
    pg3.evaluate('document.fonts.ready'); pg3.click('#themeBtn'); pg3.click('#themeBtn'); pg3.click('#themeBtn')
    shoot(pg3, '#attrResult', OUT / f'{pre}attr.png', 755)
    shoot(pg3, '#propResult', OUT / f'{pre}prop.png', 760)
    pg2 = open_page(b, path)
    pg2.click('#srcSeg button[data-v="grid"]'); pg2.wait_for_selector('#gridWrap input[data-r="0"]')
    tsv = f'{lot}\t{od}\t{ln}\n' + '\n'.join(f'L{1 + i // 5:02d}\t{10 + ((i * 7) % 9 - 4) * 0.006:.3f}\t{50 + ((i * 5) % 7 - 3) * 0.02:.2f}' for i in range(30))
    pg2.click('#gridWrap input[data-r="0"][data-c="0"]')
    pg2.evaluate("""t => { const el = document.activeElement; const dt = new DataTransfer(); dt.setData('text/plain', t); el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true })); }""", tsv)
    pg2.wait_for_timeout(600)
    pg2.fill(f'#specBody input[data-t="{od}"][data-k="draw"]', 'φ10 +0.05/-0.03'); pg2.fill(f'#specBody input[data-t="{ln}"][data-k="draw"]', '50±0.15')
    pg2.evaluate('document.querySelector("#gridWrap").scrollTop = 0'); pg2.mouse.move(0, 0)
    pg2.add_style_tag(content='header.top{position:static!important}.wrap,.top-in{max-width:1280px!important}.grid-wrap{max-height:330px!important}')
    y = pg2.locator('#dataSec').bounding_box()['y'] + pg2.evaluate('scrollY')
    y2 = pg2.locator('#capSetup').bounding_box(); h = y2['y'] + y2['height'] + pg2.evaluate('scrollY') - y + 20
    pg2.screenshot(path=str(OUT / f'{pre}input.png'), full_page=True, clip={'x': 0, 'y': y - 10, 'width': 1280, 'height': h})

with sync_playwright() as p:
    b = p.chromium.launch()
    shoot_all(b, 'index.html', '', ['ロット', '検査数', '不良数', '外径', '長さ'])
    shoot_all(b, 'en/index.html', 'en-', ['Lot', 'Sample size', 'Defectives', 'OD', 'Length'])
    m = open_page(b, 'en/index.html', viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True, color_scheme='dark')
    m.click('#sampleBtn'); m.wait_for_selector('#targetChips input'); m.evaluate('document.fonts.ready'); m.wait_for_timeout(300)
    m.screenshot(path=str(OUT / 'en-mobile.png'))
    b.close()
print('docs/screenshots/ に保存しました')
