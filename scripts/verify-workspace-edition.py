"""Clean guest tabs on Next and the public production alias, no session fixtures or writes."""
import argparse
import json
import re
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


def verifier(name):
    ref = spec_from_file_location(name, Path(__file__).with_name('verify-' + name + '.py'))
    module = module_from_spec(ref)
    ref.loader.exec_module(module)
    return module


works = verifier('desk-works')
pockets = verifier('pockets-v10')
indigo = verifier('trip-indigo-v10')
gallery = works.gallery


def tab(browser, args, width):
    mobile = width < 900
    ctx = browser.new_context(viewport={'width': width, 'height': 844 if mobile else 900},
                              has_touch=mobile, is_mobile=mobile, accept_downloads=True,
                              locale='zh-CN')
    ctx.set_default_timeout(45000)
    errors = []
    ctx.on('weberror', lambda e: errors.append(str(e.error)[:240]))

    def read_only(route):
        r = route.request
        address = urlsplit(r.url)
        if r.method in ('GET', 'HEAD') and (address.netloc == urlsplit(args.base).netloc or
                                            address.scheme in ('data', 'blob')):
            return route.continue_()
        errors.append((r.method, address.path))
        return route.abort()

    ctx.route('**/*', read_only)
    guest = ctx.request.get(args.base + '/api/hub/session')
    assert guest.ok and guest.json().get('authenticated') is False and guest.json().get('userId') is None
    return ctx, errors


def visit(browser, args, width, theme):
    ctx, errors = tab(browser, args, width)
    page = gallery.gallery(ctx, theme)
    tag = theme + '-' + str(width)
    try:
        area = page.locator('#public-works')
        gallery.click(gallery.button(page, '新作'), width)
        expect(area).to_be_focused()
        outside = works.targets(area)
        assert not outside, (tag, outside)
        gallery.shot(page, tag + '-gallery')
        navigation = area.get_by_role('navigation', name='已发布的作品')
        targets = [link.get_attribute('href') for link in navigation.get_by_role('link').all()]
        trailer = '/apps/novel-studio/trailer.html'
        assert {works.SHELF, '/studio/foil', trailer, '/studio/aperture'}.issubset(targets), targets
        for path in targets:
            assert path.startswith(('/apps/', '/studio/')) and urlsplit(path).path == path
            if path == works.SHELF:
                continue
            with ctx.expect_page() as opened:
                gallery.click(navigation.locator('a[href="' + path + '"]'), width)
            child = opened.value
            destination = path + ('?book=whale&chapter=1' if path == trailer else '')
            expect(child).to_have_url(args.base + destination, timeout=35000)
            child.wait_for_load_state('domcontentloaded')
            if path == trailer:
                expect(child.locator('#title')).to_have_value('九楼的鲸')
                expect(child.locator('#export')).to_be_enabled()
                assert child.evaluate("window.opener===null&&document.referrer===''")
            if path == '/studio/foil':
                expect(child.locator('iframe').first).to_be_attached()
                expect(child.locator('body')).to_contain_text('下载互动请柬')
            if path == '/studio/aperture':
                expect(child.get_by_role('heading', name='镜头展台', exact=True)).to_be_visible()
                detach = child.get_by_role('button', name='拆开镜头')
                expect(detach).to_be_enabled()
                gallery.click(detach, width)
                expect(child.get_by_role('button', name='装回镜头')).to_be_visible()
                assert child.evaluate("window.opener===null&&document.referrer===''")
            child.close()
            page.bring_to_front()
        covers = area.get_by_role('navigation', name='直读短篇')
        for i, (book, name) in enumerate(works.BOOKS.items()):
            if i:
                gallery.click(gallery.button(area, '试读下一本'), width)
            cover = covers.locator('[data-book=' + book + ']')
            expect(cover).to_have_attribute('data-active', 'true')
            href = works.SHELF + '?book=' + book
            quote = area.locator('blockquote').inner_text()
            assert len(quote) > 18
            works.export(page, area, tag, width, False, book, name, href)
            works.check_reader(ctx, cover, width, href, name, quote)
            page.bring_to_front()
        print('PASS', tag, targets, 'three QR cards and chapters')
        assert not errors, errors
        return {'theme': theme, 'width': width, 'paths': targets, 'books': list(works.BOOKS)}
    except Exception:
        gallery.shot(page, tag + '-error')
        print('problems', errors)
        raise
    finally:
        ctx.close()


def paper(browser, args, width, theme):
    ctx, errors = tab(browser, args, width)
    page = ctx.new_page()
    tag = 'paper-' + theme + '-' + str(width)
    event = verifier('reading-guide')
    try:
        page.goto(args.base + '/?app=zhizheng-research&style=' + theme, wait_until='domcontentloaded')
        root = page.frame_locator('iframe[data-module=zhizheng-research]').locator('body')

        def press(scope, name):
            gallery.click(scope.get_by_role('button', name=name, exact=True), width)

        expect(page.locator('.hub-frame-loading')).to_be_hidden(timeout=32000)
        press(root, '试读示例 PDF')
        sheet = root.get_by_role('region', name='本机单份摘录')
        guide = sheet.get_by_role('region', name='论文速读')
        expect(guide).to_be_visible(timeout=28000)
        expect(guide).to_contain_text('未调用 AI')
        expect(guide.locator('blockquote')).to_have_text(event.PICKS['结果'][1])
        expect(guide.get_by_role('heading')).to_be_focused()
        gallery.shot(page, tag + '-guide')
        press(guide, '核对结果原文，PDF 第 2 页')
        modal = root.get_by_role('dialog')
        expect(modal.locator('mark')).to_have_text(event.PICKS['结果'][1])
        press(modal, '查看 PDF 版面')
        expect(modal.get_by_label('物理页码')).to_have_value('2')
        expect(modal.locator('canvas').first).to_be_visible(timeout=15000)
        gallery.shot(page, tag + '-original')
        press(modal, '关闭窗口')
        press(guide, '摘录 4 段')
        expect(sheet).to_contain_text('已选 4 段')
        with page.expect_download() as request:
            press(sheet, '下载 MD')
        doc = args.out / (tag + '.md')
        request.value.save_as(doc)
        notes = doc.read_text('utf-8')
        assert '教学示例 · 构造数据' in notes
        assert all(quote in notes for _, quote in event.PICKS.values())
        assert not errors, errors
        print('PASS', tag, 'public PDF page 2 and four excerpts')
        return {'theme': theme, 'width': width, 'paper': 2, 'excerpts': 4}
    except Exception:
        gallery.shot(page, tag + '-error')
        print('problems', errors)
        raise
    finally:
        ctx.close()


def games(browser, args, width, theme):
    ctx, errors = tab(browser, args, width)
    ctx.add_init_script(indigo.OBSERVE)
    page = ctx.new_page()
    tag = theme + '-' + str(width)
    pad = ctx.new_cdp_session(page) if width < 900 else None
    receipt = {'size': [width, gallery.SIZES[width]], 'theme': theme, 'audio': True}
    try:
        # Match the indigo verifier's still-board comparison during touch cancellation.
        page.emulate_media(reduced_motion='reduce')
        page.goto(args.base + indigo.BASE_GAME + '&style=' + theme, wait_until='domcontentloaded')
        cloth = page.frame_locator(indigo.FRAME).locator('.xt-indigo')
        expect(cloth).to_be_visible(timeout=50000)
        expect(page.locator('.hub-frame-loading')).not_to_be_visible()
        indigo.observe(cloth)
        indigo.play(page, cloth, pad, receipt)
        receipt['png'] = indigo.fingerprint(indigo.download(cloth, '保存图片', 'cloth', (1600, 1600)))
        page.emulate_media(reduced_motion='no-preference')
        for app, chart in ((pockets.ISLAND, 'twins'), (pockets.SEA, 'kelp')):
            page.goto(args.base + '/?space=play&app=' + app + '&style=' + theme + '#chart=' + chart,
                      wait_until='domcontentloaded')
            root = page.locator('[data-short-game]')
            expect(root).to_have_attribute('data-chapter', chart, timeout=45000)
            canvas = root.locator('canvas[tabindex]')
            root.locator('header button:enabled').first.wait_for()
            pockets.bounds(root)
            if chart == 'twins':
                if pad:
                    for cell in (11, 7, 2, 1, 20, 13, 12):
                        before = root.locator('header b').inner_text()
                        xy = (45 + cell % 6 * 54, 108 + cell // 6 * 54)
                        page.touchscreen.tap(**pockets.point(canvas, xy))
                        expect(root.locator('header b')).not_to_have_text(before)
                else:
                    for _ in range(8):
                        canvas.press('Space')
                expect(root.locator('h2')).to_have_text('挑战成功')
            else:
                expect(root.locator('canvas[aria-hidden]')).to_have_attribute('data-model-ready', 'true', timeout=45000)
                if pad:
                    for xy in ((120, 350), (120, 265), (300, 265), (300, 350)):
                        page.touchscreen.tap(**pockets.point(canvas, xy))
                        expect(root.locator('header')).not_to_contain_text('直航中')
                else:
                    canvas.focus()
                    for key in pockets.KEY_ROUTES[0][0]:
                        page.keyboard.press('Arrow' + pockets.ARROWS[key])
                expect(root.locator('header strong')).to_contain_text('护鲸 1/3 · 船体 3/3')
            receipt[chart] = root.locator('header b').inner_text()
            pockets.snap(page, tag + '-' + chart)
        page.goto(args.base + '/?app=pocket-arcade-ten&style=' + theme, wait_until='domcontentloaded')
        arcade = page.frame_locator('iframe[data-module="pocket-arcade-ten"]').locator('body')
        pockets.press(arcade.locator('[data-run=night]'))
        for i in range(3):
            arcade.locator('#stage').focus()
            for key in ['1', '2', '3', '4', 'Space']:
                page.keyboard.press(key)
            if i < 2:
                expect(arcade.locator('#goal')).to_contain_text(f'{4*i+4} / 12')
        expect(arcade.locator('#panel-title')).to_have_text('练习完成')
        pockets.snap(page, tag + '-relay')
        receipt['practice'] = True
        assert not errors, errors
        print('PASS', receipt)
        return receipt
    except Exception:
        pockets.snap(page, tag + '-error')
        print('problems', errors)
        raise
    finally:
        ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', required=True)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--areas', nargs='+', choices=['works', 'games', 'paper'], default=['works', 'games', 'paper'])
    parser.add_argument('--widths', nargs='+', type=int, default=[390, 1440], choices=[390, 1440])
    parser.add_argument('--themes', nargs='+', choices=['classic', 'kinetic', 'cozy', 'night-harbor'])
    args = parser.parse_args()
    args.base = args.base.rstrip('/')
    if args.base != 'https://dingkang.vercel.app' and not re.fullmatch(r'http://127\.0\.0\.1:\d+', args.base):
        parser.error('Expected loopback or the public production alias.')
    args.out.mkdir(parents=True, exist_ok=True)
    gallery.BASE, gallery.OUT = args.base, args.out
    indigo.args = pockets.args = args
    report = []
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader', '--no-proxy-server'])
        for area in args.areas:
            for width in args.widths:
                for theme in args.themes or ['night-harbor' if width == 390 else 'classic']:
                    result = {'works': visit, 'games': games, 'paper': paper}[area](chrome, args, width, theme)
                    report.append({'area': area, 'origin': args.base, **result})
                    (args.out / 'results.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf8')
        chrome.close()
