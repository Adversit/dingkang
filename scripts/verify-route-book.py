"""Read-only static downloads in local Chrome. No production browsing or user data."""
import argparse
import hashlib
from io import BytesIO
from pathlib import Path
from urllib.parse import urlsplit
from zipfile import ZipFile

import cv2
import fitz
import numpy as np
from playwright.sync_api import expect, sync_playwright

APP = Path('public/apps/xilizhuang-koutou/data')
THEMES = ['classic', 'night-harbor', 'kinetic', 'cozy']
ORIGINALS = {'route.kml': (APP/'route.kml').read_bytes(), 'atlas.kmz': (APP/'atlas.kmz').read_bytes()}


def check_bundle():
    with ZipFile('public/downloads/xingtang.zip') as archive:
        assert archive.testzip() is None
        for filename, original in ORIGINALS.items():
            member, = [n for n in archive.namelist() if Path(n).name == filename]
            assert archive.read(member) == original
            print(filename, len(original), hashlib.sha256(original).hexdigest())
    with ZipFile(BytesIO(ORIGINALS['atlas.kmz'])) as atlas:
        assert atlas.namelist() == ['doc.kml']
        assert atlas.read('doc.kml').count(b'<gx:FlyTo>') == 12


def capture(page, dest):
    page.screenshot(path=OUT/(dest+'.png'), full_page=True, animations='disabled')


def offline(chrome, dest, size, night, basic=False, paper=False):
    ctx = chrome.new_context(viewport=size, is_mobile=size['width']<900, has_touch=size['width']<900,
                             offline=True, locale='zh-CN', accept_downloads=True, reduced_motion='reduce')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: errors.append(r.url) if r.url.startswith('http') else None)
    try:
        page.goto(dest.resolve().as_uri())
        assert not page.locator('script,form,iframe,link,object,video').count()
        assert page.locator('#night').is_checked() == night
        assert page.evaluate('[...document.images].every(i=>i.naturalWidth>0 && i.src.startsWith("data:"))')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        expect(page.get_by_text('不可用于导航', exact=False)).to_be_visible()
        expect(page.locator('label')).to_be_visible()
        capture(page, dest.stem+'-initial')
        jump = page.locator('header a')
        expect(jump).to_be_in_viewport()
        jump.click()
        expect(page.locator('#files a[download]').first).to_be_in_viewport()
        page.evaluate('window.scrollTo(0,0)')
        if basic:
            expect(page.get_by_text('重新下载路书', exact=False)).to_be_visible()
            expect(page.locator('article')).to_have_count(0)
        else:
            for i, (forks, roofs) in enumerate([(5,302),(9,789)]):
                art = page.locator('article').nth(i)
                expect(art.locator('h3')).to_contain_text(str(roofs))
                expect(art.locator('.fork')).to_have_count(forks)
                expect(art.locator('strong')).to_be_hidden()
                assert art.locator('svg').bounding_box()['width'] >= 276
                assert abs(art.locator('.measure span').bounding_box()['width'] * 6 -
                           art.locator('svg').bounding_box()['width']) < .2
            if paper:
                pdf = OUT/(dest.stem+'.pdf')
                page.pdf(path=pdf, format='A4', prefer_css_page_size=True, print_background=not night)
                with fitz.open(pdf) as pages:
                    print(pdf.name, len(pages), 'pages')
                    for n, sheet in enumerate(pages):
                        sheet.get_pixmap(matrix=fitz.Matrix(1.4,1.4)).save(OUT/(dest.stem+f'-paper-{n}.png'))
                    assert len(pages) == 1
                    words = ''.join(pages[0].get_text().split())
                    for label in ('西李庄村','口头镇','5处路口','9处路口','现场记录','ODbL','不可用于导航'):
                        assert label in words, (label, words)
                    assert '下载展台' not in words and '圈出路口' not in words
                    paper_image = pages[0].get_pixmap(matrix=fitz.Matrix(3,3),colorspace=fitz.csGRAY)
                    frame = np.frombuffer(paper_image.samples,dtype=np.uint8).reshape(paper_image.height,-1)
                    address = cv2.QRCodeDetector().detectAndDecode(frame)[0]
                    assert address == 'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=route',address
                    print('Decoded paper QR', address, flush=True)
            key = page.locator('summary')
            key.focus()
            key.press('Enter')
            expect(page.locator('article strong').last).to_be_visible()
            expect(page.locator('.fork').last).to_be_visible()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            capture(page, dest.stem+'-answer')
            if size['width'] < 900:
                key.tap()
            else:
                key.click()
            expect(page.locator('article strong').first).to_be_hidden()
        page.locator('label').click()
        assert page.locator('#night').is_checked() != night
        expect(page.locator('figure img').last).to_have_css('opacity', '0' if night else '1')
        expect(page.locator('a[download]')).to_have_count(1 if basic else 2)
        for name, original in ORIGINALS.items():
            if basic and name.endswith('.kmz'):
                continue
            with page.expect_download() as receipt:
                page.locator('a[download$="'+Path(name).suffix+'"]').click()
            assert receipt.value.path().read_bytes() == original
        assert not errors, errors
    finally:
        ctx.close()


def visit(chrome, theme, width, height, night, failure=False, paper=False):
    label = theme+'-'+str(width)+('-night' if night else '-day')
    size = {'width':width, 'height':height}
    ctx = chrome.new_context(viewport=size, is_mobile=width<900, has_touch=width<900, accept_downloads=True,
                             reduced_motion='reduce', locale='zh-CN', service_workers='block')
    leaks, requests, errors = [], [], []
    fault = None

    def guard(route):
        url = urlsplit(route.request.url)
        if url.scheme in ('blob','data'):
            return route.continue_()
        if url.netloc != urlsplit(BASE).netloc or route.request.method != 'GET':
            leaks.append(route.request.url)
            return route.abort()
        if url.path.startswith('/api/'):
            leaks.append(url.path)
            return route.abort()
        if url.path.endswith(('.kml','.kmz')):
            assert not route.request.header_value('cookie') and not url.query
            requests.append(url.path)
            if fault == 'missing' and url.path.endswith('.kmz'):
                return route.fulfill(status=404)
            if fault == 'altered' and url.path.endswith('.kml'):
                return route.fulfill(body=ORIGINALS['route.kml']+b'changed')
        return route.continue_()

    ctx.route('**/*',guard)
    ctx.add_cookies([{'url':BASE,'name':'sample','value':'do-not-include'}])
    page = ctx.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(20000)
    try:
        page.goto(BASE+f'/?space=portfolio&style={theme}&work=hometown&view=show&private=do-not-include',
                  wait_until='domcontentloaded')
        expect(page.locator('.work-gallery:not([inert])')).to_have_attribute('data-current-work','hometown')
        if night:
            page.get_by_role('button',name='村庄夜景',exact=True).click()
        target=page.get_by_role('button',name='下载路书',exact=True)
        expect(target).to_be_visible()
        assert not requests, requests

        def download(suffix=''):
            with page.expect_download() as result:
                target.tap() if width<900 else target.click()
            dest = OUT/(label+suffix+'.html')
            result.value.save_as(dest)
            assert '夜游' in result.value.suggested_filename if night else '日游' in result.value.suggested_filename
            raw = dest.read_bytes()
            assert b'do-not-include' not in raw and BASE.encode() not in raw and len(raw) < 1024*1024
            print(dest.name, len(raw), hashlib.sha256(raw).hexdigest(), flush=True)
            return dest

        if failure:
            fault='missing'
            basic=download('-basic')
            offline(chrome,basic,size,night,True)
            fault='altered'
            target.click()
            expect(page.get_by_role('alert')).to_contain_text('重试')
            expect(target).to_contain_text('重试下载')
            fault=None
        dest=download()
        assert requests.count('/apps/xilizhuang-koutou/data/atlas.kmz') == (3 if failure else 1)
        assert not leaks and not errors, (leaks,errors)
        offline(chrome,dest,size,night,paper=paper)
        print('PASS',label,flush=True)
    finally:
        ctx.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:49318')
    parser.add_argument('--out',type=Path,default=Path('outputs/v8/tools/route-book'))
    args=parser.parse_args()
    BASE,OUT=args.base.rstrip('/'),args.out
    assert urlsplit(BASE).hostname in ('localhost','127.0.0.1')
    OUT.mkdir(exist_ok=True,parents=True)
    check_bundle()
    with sync_playwright() as pw:
        chrome=pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        print('Chrome',chrome.version,flush=True)
        for i,theme in enumerate(THEMES):
            visit(chrome,theme,1440,900,i%2==1,paper=i<2)
            visit(chrome,theme,390,844,i%2==0)
        visit(chrome,'cozy',320,680,True,failure=True)
        chrome.close()
