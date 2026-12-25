"""Exercise the site's actual QR writer locally with production-shaped links and a live guest download.

Requires running Vite on loopback, Chrome, Python Playwright, PyMuPDF, OpenCV, NumPy
and a local copy of jsqr@1.4.0/dist/jsQR.js. No login, API write, Web service or external URL fetch.
"""
import argparse
import base64
import hashlib
import http.client
import json
from pathlib import Path
from urllib.parse import urlsplit

import cv2
import fitz
import numpy as np
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'outputs' / 'v8' / 'qr-reading'
SITE = 'https://dingkang.vercel.app'
WORKS = ('astra', 'hometown', 'research', 'agent')
THEMES = ('classic', 'night-harbor', 'kinetic', 'cozy')
READER_SHA = 'bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859'


def link(origin, theme, work):
    return f'{origin}/?space=portfolio&view=show&work={work}&style={theme}'


def readers(page, data, expected):
    """Decode original pixels, without padding, thresholding or retries."""
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    values = {
        'opencv': cv2.QRCodeDetector().detectAndDecode(image)[0],
        'aruco': cv2.QRCodeDetectorAruco().detectAndDecode(image)[0],
        'jsQR': page.evaluate("""async data=>{
          const img=new Image();
          img.src='data:image/png;base64,'+data;await img.decode();
          const c=document.createElement('canvas');c.width=img.width;c.height=img.height;
          const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
          return jsQR(ctx.getImageData(0,0,img.width,img.height).data,img.width,img.height)?.data;
        }""", base64.b64encode(data).decode('ascii')),
    }
    for reader, text in values.items():
        assert not text or text == expected, (reader, text, expected)
    return {name: bool(value) for name, value in values.items()}


def charts(engine, origin, base, modules):
    """The page only has local source modules. The production origin is a browser fixture."""
    def intercept(route):
        target = urlsplit(route.request.url)
        if route.request.method != 'GET' or target.netloc != urlsplit(origin).netloc:
            return route.abort()
        if target.path == '/':
            return route.fulfill(content_type='text/html', body='<body></body>')
        if not (target.path.startswith('/lib/') and target.path.endswith('.ts')):
            return route.abort()
        if target.path not in modules:
            server = http.client.HTTPConnection(base.hostname, base.port, timeout=12)
            try:
                server.request('GET', target.path)
                response = server.getresponse()
                assert response.status == 200, (target.path, response.status)
                modules[target.path] = response.read()
            finally:
                server.close()
        return route.fulfill(content_type='text/javascript', body=modules[target.path])

    ctx = engine.new_context(offline=True, service_workers='block')
    ctx.route('**/*', intercept)
    page = ctx.new_page()
    page.goto(origin + '/')
    data = page.evaluate("""async()=>{
      const {works,portfolioPath}=await import('/lib/hub/portfolio.ts');
      const {hubThemes}=await import('/lib/hub/theme.ts');
      const {drawShareQr}=await import('/lib/hub/share-qr.ts');
      const {productSheet}=await import('/lib/hub/product-sheet.ts');
      return hubThemes.flatMap(({id:theme})=>works.map(work=>{
        const url=new URL(portfolioPath(theme,work.id),location.origin).href;
        const c=document.createElement('canvas');c.width=c.height=360;
        if(!drawShareQr(c.getContext('2d'),url,0,0,360))throw Error(url);
        const png=c.toDataURL();
        return {theme,work:work.id,url,png,html:productSheet(work,work.scenarios[0],'',url,png)};
      }));
    }""")
    assert {(d['theme'], d['work']) for d in data} == {(t, w) for t in THEMES for w in WORKS}
    ctx.close()
    return data


def layout(page, expected, width):
    page.set_viewport_size({'width': width, 'height': 810})
    img = page.locator('footer img')
    expect(img).to_be_visible()
    assert img.evaluate('el=>el.complete&&el.naturalWidth===360&&el.naturalHeight===360')
    expect(page.locator('footer a')).to_have_attribute('href', expected)
    assert page.evaluate("""()=> {
        const r=el=>document.querySelector(el).getBoundingClientRect();
        const a=r('footer a'),img=r('footer img');
        return document.documentElement.scrollWidth<=innerWidth&&img.left>=0&&img.right<=innerWidth&&
          img.width===img.height&&(img.bottom<=a.top||img.right<=a.left);
    }"""), (width, expected)
    return img


def print_check(page, reader, expected, name):
    body = page.pdf(format='A4', prefer_css_page_size=True, print_background=True)
    with fitz.open(stream=body, filetype='pdf') as document:
        assert len(document) == 1, (name, len(document))
        paper = document[0]
        images = paper.get_image_info()
        has_cover = page.locator('header img').count()
        assert has_cover == int(name.startswith('guest-'))
        assert len(images) == 1 + has_cover
        qr, = [image for image in images if image['width'] == image['height'] == 360]
        area = fitz.Rect(qr['bbox'])
        if has_cover:
            cover, = [image for image in images if image['width'] == 320]
            rect = fitz.Rect(cover['bbox'])
            assert rect in paper.rect and not area.intersects(rect)
        assert area in paper.rect and area.width >= 89 and area.height >= 89
        assert all(not area.intersects(fitz.Rect(item[:4])) for item in paper.get_text('blocks') if item[6] == 0)
        if name.endswith('research'):
            (OUT / (name + '.pdf')).write_bytes(body)
        image = paper.get_pixmap(dpi=192, clip=area).tobytes('png')
    return readers(reader, image, expected)


def matrix(engine, reader, base):
    modules, rows = {}, []
    offline = engine.new_context(offline=True)
    document = offline.new_page()
    for origin in [SITE, 'http://localhost:' + str(base.port), 'http://127.0.0.1:' + str(base.port)]:
        for data in charts(engine, origin, base, modules):
            work, theme = data['work'], data['theme']
            expected = link(origin, theme, work)
            assert data['url'] == expected
            image = base64.b64decode(data['png'].split(',')[1], validate=True)
            name = theme + '-' + work
            row = {'url': expected, 'source': readers(reader, image, expected)}
            if origin == SITE:
                (OUT / (name + '.png')).write_bytes(image)
                (OUT / (name + '.html')).write_text(data['html'], encoding='utf-8')
                document.set_content(data['html'])
                label = layout(document, expected, 390)
                row['screen'] = readers(reader, label.screenshot(), expected)
                layout(document, expected, 320)
                layout(document, expected, 1440)
                row['print'] = print_check(document, reader, expected, name)
            rows.append(row)
        print('Checked', origin, flush=True)
    offline.close()
    return rows


def download(engine, reader, base, width, work):
    """Check the real product action and the downloaded, offline document at phone and desktop widths."""
    def local(route):
        req = route.request
        target = urlsplit(req.url)
        if target.netloc != base.netloc or req.method != 'GET':
            return route.abort()
        if target.path == '/api/hub/session':
            return route.fulfill(json={'authenticated': False, 'userId': None})
        if target.path.startswith('/api/'):
            return route.abort()
        return route.continue_()

    viewport = {'width': width, 'height': 844}
    ctx = engine.new_context(viewport=viewport, service_workers='block', has_touch=width < 500,
                             is_mobile=width < 500, reduced_motion='reduce')
    ctx.route('**/*', local)
    page = ctx.new_page()
    url = link(base.geturl(), 'night-harbor', work)
    page.goto(url, wait_until='domcontentloaded')
    expect(page.locator('.work-gallery:not([inert])')).to_have_attribute('data-current-work', work, timeout=15000)
    action = page.get_by_role('button', name='产品方案', exact=True)
    if width < 500:
        action.tap(timeout=15000)
    else:
        action.focus()
        expect(action).to_be_focused()
        page.keyboard.press('Enter')
    panel = page.locator('.work-gallery dialog[open]')
    expect(panel).to_be_visible()
    with page.expect_download(timeout=10000) as pending:
        button = panel.get_by_role('button', name='下载方案')
        if width < 500:
            button.tap()
        else:
            button.press('Enter')
    name = f'guest-{width}-{work}'
    file = OUT / (name + '.html')
    pending.value.save_as(file)
    ctx.close()
    offline = engine.new_context(viewport=viewport, offline=True)
    doc = offline.new_page()
    doc.goto(file.as_uri())
    img = layout(doc, url, width)
    data = base64.b64decode(img.get_attribute('src').split(',')[1], validate=True)
    doc.screenshot(path=OUT / (name + '.png'), full_page=True)
    row = {'url': url, 'source': readers(reader, data, url), 'screen': readers(reader, img.screenshot(), url),
           'print': print_check(doc, reader, url, name)}
    offline.close()
    return row


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:49331')
    parser.add_argument('--channel', default='chrome', choices=['chrome', 'msedge'])
    parser.add_argument('--qr-reader', type=Path, required=True, help='Local jsqr@1.4.0 dist/jsQR.js')
    options = parser.parse_args()
    base = urlsplit(options.base.rstrip('/'))
    if base.scheme != 'http' or base.hostname not in ('localhost', '127.0.0.1') or not base.port:
        parser.error('Use the local dev origin including the port')
    assert hashlib.sha256(options.qr_reader.read_bytes()).hexdigest() == READER_SHA
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        engine = pw.chromium.launch(channel=options.channel)
        reader = engine.new_page(offline=True)
        reader.add_script_tag(path=options.qr_reader)
        report = {'browser': engine.version, 'opencv': cv2.__version__, 'jsQR': '1.4.0'}
        try:
            report['matrix'] = matrix(engine, reader, base)
            report['live'] = [download(engine, reader, base, width, work)
                              for width, work in [(320, 'research'), (390, 'hometown'), (1440, 'research')]]
        finally:
            engine.close()
    (OUT / f'report-{options.channel}.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    rows = report['matrix'] + report['live']
    for group in ['source', 'screen', 'print']:
        checks = [r[group] for r in rows if group in r]
        print(group, len(checks), {name: sum(s[name] for s in checks) for name in checks[0]})
    misses = [(r['url'], key, result) for r in rows for key, result in r.items()
              if key != 'url' and not all(result.values())]
    assert not misses, misses


if __name__ == '__main__':
    main()
