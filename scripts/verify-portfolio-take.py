"""Visit all four presentations in real, isolated Chromium contexts; use synthetic identity responses."""
import argparse
import json
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

from playwright.sync_api import expect, sync_playwright

THEMES = ['classic', 'night-harbor', 'kinetic', 'cozy']
SIZES = {1440: 900, 390: 844, 320: 680, 812: 375, 920: 620}
WORKS = ['astra', 'hometown', 'research', 'agent']
NOTES = json.loads(Path('modules/zhizheng-research/lib/reading-notes.json').read_text('utf8'))
VILLAGE = Path('public/apps/xilizhuang-koutou')
INITIAL = '1.0.57.43.92.02354213'


def params(url):
    return dict(parse_qsl(urlsplit(url).query))


def button(scope, label):
    return scope.get_by_role('button', name=label, exact=True)


def context(browser, width, auth=False, reduced=True):
    ctx = browser.new_context(viewport=dict(width=width, height=SIZES[width]), has_touch=width < 900,
                              is_mobile=width < 900, locale='zh-CN', accept_downloads=True,
                              reduced_motion='reduce' if reduced else 'no-preference', service_workers='block')
    ctx.add_init_script("Object.defineProperty(navigator,'clipboard',{value:{writeText:async v=>window.shared=v}})")
    failures = []
    apis = []

    def guard(route):
        request = route.request
        url = urlsplit(request.url)
        if url.scheme in ('blob', 'data'):
            return route.continue_()
        if url.netloc != urlsplit(BASE).netloc or request.method not in ['GET', 'HEAD']:
            failures.append((request.method, url.path))
            return route.abort()
        if not url.path.startswith('/api/'):
            return route.continue_()
        apis.append(url.path)
        if url.path == '/api/hub/session':
            if auth:
                return route.fulfill(json={'authenticated': True, 'displayName': '本机用户', 'userId': 'synthetic-A'})
            return route.fulfill(json={'authenticated': False})
        if url.path == '/api/hub/state/hub-preferences':
            return route.fulfill(json={'revision': 2, 'values': {}})
        if url.path == '/api/hub/health':
            return route.fulfill(json={'ok': True})
        if url.path in ('/api/hub/files', '/api/m/zhizheng-research/workspace'):
            return route.fulfill(status=401, json={'error': '未登录'})
        return route.fulfill(status=403, json={'error': '未启用'})

    ctx.route('**/*', guard)
    ctx.on('weberror', lambda e: failures.append(str(e.error)[:160]))
    return ctx, failures, apis


def open_gallery(ctx, theme, work='astra', shared=True):
    page = ctx.new_page()
    query = '&view=show' if shared else ''
    page.goto(f'{BASE}/?space=portfolio{query}&work={work}&style={theme}', wait_until='domcontentloaded')
    expect(page.locator('.work-gallery:not([inert])')).to_have_attribute('data-current-work', work)
    return page


def select(page, work):
    page.locator(f'[data-work="{work}"]').click()
    expect(page.locator('[data-work-preview]')).to_have_attribute('data-work-preview', work)
    if work == 'astra':
        page.locator('canvas[data-ready=true]').first.wait_for()
    return page.locator('[data-work-preview]')


def tune(page):
    return params(page.locator('[data-work-preview] a[href*="porcelain"]').get_attribute('href'))['lens']


def layout(page, work, label):
    page.evaluate('document.fonts.ready')
    surface = page.locator('[data-work-preview]')
    surface.scroll_into_view_if_needed()
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), label
    invalid = surface.evaluate("""el=>{
      const box=el.getBoundingClientRect(), bad=[];
      const controls=[...el.querySelectorAll('a,button')].filter(n=>n.clientWidth>0);
      for (const n of controls){
        const r=n.getBoundingClientRect(), cx=r.x+r.width/2,cy=r.y+r.height/2;
        if (r.left<box.left-1||r.right>box.right+1||r.top<box.top-1||r.bottom>box.bottom+1||
          n.scrollWidth>n.clientWidth+2||!n.contains(document.elementFromPoint(cx,cy)))
          bad.push([n.innerText,r.width,r.height,n.scrollWidth,n.clientWidth]);
      }
      const badges=[...el.querySelectorAll('a,[data-take],button[aria-pressed] span')];
      badges.forEach((a,i)=>badges.slice(i+1).forEach(b=>{
        const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();
        if(p.right>q.left&&q.right>p.left&&p.bottom>q.top&&q.bottom>p.top) bad.push([a.innerText,b.innerText]);
      }));
      return bad;
    }""")
    assert not invalid, (label, work, invalid)
    # Check hit testing during the transition, then capture the unobscured view.
    expect(page.locator('.hub-toast')).not_to_be_visible()
    page.screenshot(path=OUT / (label + '-' + work + '.png'), animations='disabled')


def get_file(page, work, label):
    el = page.locator(f'[data-take={work}]')
    with page.expect_download(timeout=12000) as download:
        if page.viewport_size['width'] < 900:
            el.tap()
        else:
            el.press('Enter')
    dest = OUT / (label + '-' + work + '.html')
    download.value.save_as(dest)
    assert download.value.suggested_filename.endswith('.html')
    assert 'synthetic-A' not in dest.read_text('utf8')
    assert dest.stat().st_size > 3000
    print('  ', work, dest.stat().st_size, 'bytes', flush=True)
    return dest


def extract(page, pos, original):
    with page.expect_download() as download:
        page.locator('a[download]').nth(pos).click()
    assert download.value.path().read_bytes() == original.read_bytes(), original


def offline(browser, work, dest, width, lens):
    ctx = browser.new_context(offline=True, viewport=dict(width=width, height=SIZES[width]),
                              has_touch=width < 900, is_mobile=width < 900,
                              reduced_motion='reduce', accept_downloads=True)
    page = ctx.new_page()
    issues = []
    page.on('pageerror', lambda e: issues.append(str(e)))
    page.on('request', lambda r: issues.append(r.url) if r.url.startswith('http') else None)
    try:
        page.goto(dest.resolve().as_uri())
        if work == 'astra':
            expect(page.locator('main')).to_be_visible()
            # The offline player removes its inert payload once it has read it.
            raw = dest.read_text('utf8').split('<template id="edition">', 1)[1].split('</template>', 1)[0]
            recipe = json.loads(raw)['recipe']
            assert recipe == lens and recipe != INITIAL
            keys = page.locator('.strings button')
            expect(keys).to_have_count(8)
            assert ''.join(keys.evaluate_all('items=>items.map(el=>el.dataset.note)')) == lens.split('.')[-1]
            keys.first.click()
            expect(keys.first).not_to_have_attribute('data-note', lens.split('.')[-1][0])
        elif work == 'hometown':
            expect(page.locator('#night')).to_be_checked()
            expect(page.locator('figure img').last).to_have_css('opacity', '1')
            page.locator('label').click()
            expect(page.locator('figure img').last).to_have_css('opacity', '0')
            assert page.evaluate('[...document.images].every(i=>i.naturalWidth>0)')
            extract(page, 0, VILLAGE / 'data/route.kml')
            page.emulate_media(media='print')
            expect(page.locator('label')).not_to_be_visible()
            page.emulate_media(media='screen')
        elif work == 'research':
            expect(page.locator('article')).to_have_count(2)
            for pos, entry in enumerate(reversed(NOTES)):
                article = page.locator('article').nth(pos)
                expect(article.locator('blockquote')).to_have_text(entry['quote'])
                expect(article).to_contain_text(entry['note'])
                extract(page, pos, Path('public/assets/zhizheng-research') / entry['file'])
        else:
            expect(page.locator('#repair')).to_be_checked()
            expect(page.locator('.fixed')).to_be_visible()
            expect(page.locator('.fixed b')).to_have_text(['0 项', '1 项'])
            page.locator('label[for=loss]').click()
            expect(page.locator('header')).to_contain_text('本机模拟')
            expect(page.locator('header')).not_to_contain_text('修复后')
            expect(page.locator('.missed')).to_be_visible()
            expect(page.locator('.missed b')).to_have_text(['0 项', '0 项'])
            expect(page.locator('.fixed')).to_be_hidden()
            page.emulate_media(media='print')
            expect(page.locator('.fixed')).to_be_visible()
            page.emulate_media(media='screen')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        page.screenshot(path=dest.with_suffix('.offline.png'), full_page=True, animations='disabled')
        assert not issues, issues
    finally:
        ctx.close()


def gallery(browser, width):
    ctx, errors, apis = context(browser, width)
    try:
        page = open_gallery(ctx, 'classic')
        astra = select(page, 'astra')
        astra.locator('canvas').evaluate('el=>el.parentElement.focus()')
        page.keyboard.press('ArrowRight')
        lens = tune(page)
        assert lens != INITIAL
        night = button(select(page, 'hometown'), '村庄夜景')
        night.click()
        button(select(page, 'research'), '换一段').click()
        button(select(page, 'agent'), '补上目标月份').click()
        for theme in THEMES:
            if theme != 'classic':
                page.locator('.works-mast [role=radio][aria-checked=true]').press('ArrowRight')
            expect(page.locator('.hub-shell')).to_have_attribute('data-theme', theme)
            for work in WORKS:
                surface = select(page, work)
                if work == 'astra':
                    assert tune(page) == lens
                    expect(surface).to_contain_text('第 6 拍')
                elif work == 'hometown':
                    expect(night).to_have_attribute('aria-pressed', 'true')
                    expect(surface.locator('a[href$="compare.html"]')).to_be_visible()
                elif work == 'research':
                    expect(surface.locator('mark')).to_have_text(NOTES[1]['selector'])
                else:
                    expect(surface).to_contain_text('找到 1 项')
                label = theme + '-' + str(width)
                layout(page, work, label)
                if width in (1440, 390) and (theme == 'classic' or theme == 'cozy'):
                    doc = get_file(page, work, label)
                    offline(browser, work, doc, width, lens)
            button(page, '分享作品集').click()
            expect(page.locator('.hub-toast')).to_have_css('pointer-events', 'none')
            expected = dict(space='portfolio', view='show', work='agent', style=theme)
            assert params(page.evaluate('window.shared')) == expected
            assert not apis, apis
        assert not errors, errors
        print('PASS all themes', width, flush=True)
    finally:
        ctx.close()


def internal(browser):
    ctx, errors, _ = context(browser, 390)
    try:
        page = open_gallery(ctx, 'cozy', 'research', shared=False)
        button(page, '换一段').click()
        button(page, '打开证据对照').click()
        frame = page.frame_locator('.hub-frame-wrap iframe')
        expect(button(frame, '重开摘录单')).to_be_visible(timeout=25000)
        page.locator('.hub-module-launcher').click()
        page.locator('.hub-module-return').click()
        expect(page.locator('[data-work-preview] mark')).to_have_text(NOTES[1]['selector'])
        page.go_back()
        expect(button(frame, '重开摘录单')).to_be_visible(timeout=25000)
        page.go_forward()
        expect(page.locator('[data-work-preview] mark')).to_have_text(NOTES[1]['selector'])
        assert not errors, errors
        print('PASS internal module return and browser history', flush=True)
    finally:
        ctx.close()


def identity(browser):
    ctx, errors, apis = context(browser, 1440, auth=True)
    try:
        page = open_gallery(ctx, 'classic', 'hometown')
        village = button(page, '村庄夜景')
        village.click()
        expect(village).to_have_attribute('aria-pressed', 'true')
        assert not apis
        page.locator('.works-entry').click()
        expect(page.locator('.hub-topbar [data-space=portfolio]')).to_be_enabled()
        page.locator('.hub-topbar [data-space=portfolio]').click()
        select(page, 'hometown')
        expect(village).to_have_attribute('aria-pressed', 'false')
        village.click()
        expect(village).to_have_attribute('aria-pressed', 'true')
        button(page.locator('.hub-footer'), '管理文件与存档').click()
        expect(page.locator('.hub-error')).to_contain_text('登录状态已变更')
        page.locator('.hub-topbar [data-space=portfolio]').click()
        select(page, 'hometown')
        expect(village).to_have_attribute('aria-pressed', 'false')
        assert not errors, errors
        print('PASS synthetic login and HTTP 401 reset', flush=True)
    finally:
        ctx.close()


def recovery(browser):
    ctx, errors, _ = context(browser, 390)
    try:
        page = open_gallery(ctx, 'kinetic', 'research')
        button(page, '换一段').click()
        original = '**/notes-collaboration-v1.pdf'
        page.route(original, lambda route: route.fulfill(body='bad document'))
        downloads = []
        page.on('download', lambda d: downloads.append(d))
        button(page, '下载引文').click()
        expect(page.locator('[data-work-preview] [role=alert]')).to_be_visible()
        expect(page.locator('[data-work-preview] mark')).to_have_text(NOTES[1]['selector'])
        assert not downloads
        page.unroute(original)
        get_file(page, 'research', 'retry')
        assert len(downloads) == 1
        held = []
        page.route(original, lambda route: held.append(route))
        with page.expect_request(original):
            button(page, '下载引文').click()
        select(page, 'agent')
        assert held
        held.pop().abort()
        expect(button(page, '补上目标月份')).to_be_visible()
        assert not errors and len(downloads) == 1, errors
        print('PASS changed PDF, retry and interruption', flush=True)
    finally:
        ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49314')
    parser.add_argument('--out', type=Path, default=Path('outputs/v8/tools/works'))
    parser.add_argument('--width', type=int, choices=list(SIZES))
    parser.add_argument('--area', choices=['all', 'gallery', 'internal', 'identity', 'recovery'], default='all')
    args = parser.parse_args()
    BASE = args.base.rstrip('/')
    if urlsplit(BASE).hostname not in ('127.0.0.1', 'localhost'):
        parser.error('local development server required')
    OUT = args.out
    OUT.mkdir(parents=True, exist_ok=True)
    expect.set_options(timeout=13000)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        print(chrome.version, flush=True)
        try:
            if args.area in ('all', 'gallery'):
                for size in ([args.width] if args.width else SIZES):
                    gallery(chrome, size)
            for action in [internal, identity, recovery]:
                if args.area in ('all', action.__name__):
                    action(chrome)
        finally:
            chrome.close()
