"""Check the field lesson in an anonymous, loopback-only portfolio."""
import json
from hashlib import sha256
from pathlib import Path
from urllib.parse import urlsplit

import fitz
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'outputs/v8/lesson-brief'
BASE = 'http://127.0.0.1:49331'
HASHES = json.loads((ROOT / 'scripts/showcase/sheets.json').read_text('utf8'))
NOTE = '四人分组 <操场> 复盘'


def verify_pdf(path, role):
    raw = path.read_bytes()
    assert sha256(raw).hexdigest() == HASHES[f'field-class/{role}.pdf']
    with fitz.open(path) as doc:
        assert len(doc) == 1 and not doc.metadata.get('author')
        paper = doc[0]
        assert abs(paper.rect.width-595) < 2 and abs(paper.rect.height-842) < 2
        words = ''.join(paper.get_text().split())
        for credit in ('行唐读图课', '不可用于导航', 'OpenStreetMap', 'ODbL', 'CCBY4.0'):
            assert credit in words
        assert len(paper.get_links()) == 8


def check(browser, theme, width):
    name = f'{theme}-{width}'
    touch = width == 320
    ctx = browser.new_context(viewport={'width':width, 'height':680 if touch else 900},
                              is_mobile=touch, has_touch=touch, reduced_motion='reduce',
                              locale='zh-CN', service_workers='block')
    errors, requests, downloads = [], [], []

    def guard(route):
        req = route.request
        url = urlsplit(req.url)
        if url.scheme in ('data', 'blob'):
            return route.continue_()
        if req.url.startswith(BASE + '/') and req.method == 'GET':
            if url.path == '/api/hub/session':
                return route.fulfill(json={'authenticated':False,'userId':None,'displayName':None})
            if not url.path.startswith(('/api/', '/auth/', '/signin', '/signout')):
                return route.continue_()
        errors.append(req.url)
        route.abort()

    def activate(elem):
        elem.tap() if touch else elem.press('Enter')

    ctx.route('**/*', guard)
    ctx.on('request', lambda r: requests.append(r.url) if '/assets/lessons/' in r.url else None)
    page = ctx.new_page()
    page.on('download', lambda d: downloads.append(d.url))
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.set_default_timeout(8000)
    try:
        page.goto(f'{BASE}/?space=portfolio&style={theme}&work=astra', wait_until='domcontentloaded')
        gallery = page.locator('.work-gallery:not([inert])')
        gallery.wait_for()
        expect(gallery).to_have_attribute('data-current-work', 'astra')
        expect(gallery.locator('a[href*="/assets/lessons/"]')).to_have_count(0)
        activate(gallery.locator('[data-work=hometown]'))
        expect(gallery).to_have_attribute('data-current-work', 'hometown')
        activate(page.get_by_role('button', name='产品方案', exact=True))
        panel = page.locator('dialog[open]')
        expect(panel).to_have_attribute('data-presentation', theme)
        expect(panel.locator('img')).to_be_visible()
        use = panel.locator('select')
        note = panel.locator('textarea')
        papers = panel.get_by_role('group', name='行唐读图课课堂资料')
        links = panel.locator('a[download]')
        expect(links).to_have_count(0)
        note.fill(NOTE)
        for scenario in ('研学活动', '乡村展厅', '研学活动'):
            use.select_option(label=scenario)
            expect(links).to_have_count(2 if scenario == '研学活动' else 0)
        expect(note).to_have_value(NOTE)
        expect(papers).to_contain_text('30 分钟')
        papers.scroll_into_view_if_needed()
        expect(papers).to_be_in_viewport(ratio=1)
        assert panel.evaluate('d=>d.scrollWidth<=d.clientWidth&&document.documentElement.scrollWidth<=innerWidth')
        page.screenshot(path=OUT/(name+'.png'))
        assert not requests and not downloads, (requests, downloads)
        expect(page.locator('link[href*="/assets/lessons/"]')).to_have_count(0)
        assert page.evaluate("!performance.getEntriesByType('resource').some(r=>r.name.includes('/assets/lessons/'))")
        before = page.url
        use.focus()
        for role, title in [('student','学生页'), ('teacher','教师页')]:
            link = papers.get_by_role('link', name=title+' PDF', exact=True)
            path = f'/assets/lessons/field/{role}.pdf'
            expect(link).to_have_attribute('href', path)
            expect(link).to_have_attribute('download', f'行唐读图课-{title}.pdf')
            box = link.bounding_box()
            assert box['height'] >= 44 and 0 <= box['x'] <= width-box['width']
            if not touch:
                page.keyboard.press('Tab')
                expect(link).to_be_focused()
            with page.expect_download() as pending:
                activate(link)
            item = pending.value
            assert item.url == BASE+path and item.suggested_filename == f'行唐读图课-{title}.pdf'
            dest = OUT / f'{name}-{role}.pdf'
            item.save_as(dest)
            verify_pdf(dest, role)
            assert page.url == before and len(ctx.pages) == 1
            expect(note).to_have_value(NOTE)
        # With the public page loaded, losing the network must not lose the user's brief.
        if touch:
            ctx.set_offline(True)
        with page.expect_download() as pending:
            activate(panel.get_by_role('button', name='下载方案', exact=True))
        item = pending.value
        assert item.suggested_filename.endswith('研学活动方案.html')
        doc = OUT / (name+'.html')
        item.save_as(doc)
        html = doc.read_text('utf8')
        assert '四人分组 &lt;操场&gt; 复盘' in html and '/assets/lessons/' not in html
        assert 'work=hometown' in html and '研学活动' in html
        assert page.url == before and len(ctx.pages) == 1
        expected = [f'{BASE}/assets/lessons/field/{r}.pdf' for r in ('student','teacher')]
        assert downloads == expected + [item.url] and item.url.startswith('blob:')
        # Chromium can handle native downloads outside the page's network observer.
        assert requests in ([], expected), requests
        page.keyboard.press('Escape')
        expect(panel).to_have_count(0)
        assert not errors, errors
        print('PASS', name, downloads[:2], flush=True)
    except Exception:
        page.screenshot(path=OUT/(name+'-fault.png'))
        print(name, requests, errors, flush=True)
        raise
    finally:
        ctx.close()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        print('Chrome', chrome.version, flush=True)
        for presentation in ('classic','cozy','kinetic','night-harbor'):
            for size in (320,1440):
                check(chrome, presentation, size)
        chrome.close()
