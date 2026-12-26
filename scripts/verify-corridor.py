"""Exercise the route through the public application, with real controls and WebGL."""
import argparse
import json
import re
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

APP = 'xilizhuang-koutou'
VIEWPORTS = {320: 670, 390: 844, 844: 390, 1440: 900}
STOPS = {
    'pool': ('[data-shoot]', '[data-exit]'),
    'cards': ('[data-play]', '[data-back]'),
    'ridge': ('[data-key=jump]', '.back'),
    'guardian': ('[data-key=dodge]', '[data-key=exit]'),
    'indigo': ('[data-action=hint]', '[data-action=exit]'),
    'echo': ('[data-start]', '[data-exit]'),
    'ferry': ('[data-action=row]', '[data-action=exit]'),
    'touhu': ('[data-bowl=lotus]', '[data-action=exit]'),
}


def route(browser, args, width):
    touch = width != 1440
    stepped = width in (320, 844)
    height = VIEWPORTS[width]
    page = browser.new_page(viewport={'width': width, 'height': height},
                            is_mobile=touch, has_touch=touch,
                            reduced_motion='reduce' if stepped else 'no-preference')
    page.set_default_timeout(34000)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)[:160]))
    page.on('response', lambda r: errors.append([r.status, r.url.split('?')[0]])
            if r.status >= 400 and APP in r.url else None)
    if args.flat:
        page.add_init_script("""const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(k,...r) {
          return k.startsWith('webgl') ? null : get.call(this,k,...r)
        }""")
    frame = page.locator(f'iframe[data-module="{APP}"]').content_frame
    table = frame.locator('.cr-table')
    stage = table.locator('.cr-stage')
    slider = table.locator('.cr-scrub input')
    menu = table.locator('.cr-nav select')
    info = table.locator('.cr-info')
    report = dict(width=width, height=height, touch=touch, stepped=stepped, flat=args.flat, stops=[])
    key = lambda k: table.locator('[data-cr="'+k+'"]').first

    def snap(name):
        page.screenshot(path=args.out / f'{width}-{name}.jpg', quality=90)

    def activate(locator):
        if touch:
            locator.tap()
        else:
            locator.click()

    def click(name):
        activate(key(name))

    def address(mode):
        expect(page).to_have_url(re.compile(r'[?&]map='+mode+r'(?:[&#]|$)'), timeout=15000)

    def ready(mode):
        expect(table).to_have_attribute('data-mode', mode, timeout=40000)
        expect(table.locator('.cr-busy[hidden]')).to_be_attached(timeout=40000)
        if args.flat:
            expect(key('info')).to_have_attribute('aria-label', re.compile('重试'))
            expect(table.locator('.cr-alert')).to_contain_text('已切到平面')
            expect(table.locator('.cr-land')).to_be_hidden()
        else:
            expect(table).to_have_attribute('data-houses', '2846')
            expect(table).to_have_attribute('data-trees', '15685')
            expect(table.locator('.cr-alert')).to_be_hidden()
        address(mode)

    def action(pilot, lane):
        return table.locator(f'[data-pilot="{pilot}"] [data-lane="{lane}"]')

    def save_art(name):
        panel = table.locator('.cr-album')
        expect(panel).to_be_visible()
        img = panel.locator('img')
        expect(img).to_be_visible()
        img.evaluate("i=>i.decode()")
        size = img.evaluate("i=>[i.naturalWidth,i.naturalHeight]")
        assert min(size) > 500, size
        snap(name+'-dialog')
        with page.expect_download() as packet:
            activate(panel.locator('a[download]'))
        dest = args.out / f'{width}-{name}.png'
        packet.value.save_as(dest)
        assert dest.read_bytes()[:8] == bytes.fromhex('89504e470d0a1a0a')
        report[name] = size
        activate(panel.locator('[data-cr=close]'))
        expect(panel).to_be_hidden()

    def play_kites():
        click('kite')
        address('kite')
        click('duo')
        if touch:
            session = page.context.new_cdp_session(page)
            box = stage.bounding_box()
            points = [dict(x=box['x']+box['width']*f, y=box['y']+box['height']*.47, id=i+1)
                      for i, f in enumerate((.09, .91))]
            session.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': points})
            session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            session.detach()
        else:
            page.keyboard.press('a')
            page.keyboard.press('ArrowRight')
        expect(action(0, -1)).to_have_attribute('aria-pressed', 'true')
        expect(action(1, 1)).to_have_attribute('aria-pressed', 'true')
        snap('duo')
        if not stepped:
            click('toggle')
            expect(key('toggle')).to_have_attribute('aria-pressed', 'false')
            click('kite')
            click('solo')
            activate(action(0, 1))
            expect(action(0, 1)).to_have_attribute('aria-pressed', 'true')
            expect(action(1, 0)).to_be_hidden()
            snap('solo')
            click('toggle')
            return
        for count in (2, 1):
            if count == 1:
                click('kite')
                click('solo')
            for i in range(20):
                aim = table.locator('.cr-live span')
                expect(aim).to_contain_text('蓝')
                values = re.findall(r'[蓝红] ([左中右])', aim.inner_text())
                assert len(values) == count, (count, values)
                for pilot, value in enumerate(values):
                    activate(action(pilot, '左中右'.index(value)-1))
                click('toggle')
                expect(table.locator('.cr-live b')).to_contain_text(f'· {i+1}/20')
            click('toggle')
            expect(table.locator('.cr-result strong')).to_have_text('3490 分')
            expect(table.locator('.cr-seals em')).to_have_count(4)
            snap(f'score{count}')
            report[f'score{count}'] = 3490
            if count == 1:
                activate(table.locator('.cr-result [data-cr=souvenir]'))
                save_art('first-seal')
            click('again')
            expect(table.locator('.cr-live b')).to_have_text('0 分 · 0/20')

    def visit_games():
        for name, (play, leave) in STOPS.items():
            if touch or name in ('indigo', 'echo', 'ferry', 'touhu'):
                click('games')
                activate(table.locator(f'.cr-games [data-visit={name}]'))
            else:
                activate(table.locator(f'.cr-spots [data-visit={name}]'))
            part = frame.locator('.xt-'+name)
            expect(part).to_be_visible()
            address(name)
            if name in ('indigo', 'ferry', 'touhu'):
                sound = part.locator('[data-action=sound]')
                activate(sound)
                expect(sound).to_have_attribute('aria-pressed', 'true')
            activate(part.locator(play).first)
            if name=='touhu':
                expect(part.locator('.th-lit strong')).to_have_text('1 / 3')
            snap(name)
            activate(part.locator(leave).first)
            ready('sandbox')
            report['stops'].append(name)
            print(width, 'returned', name, flush=True)

    try:
        page.goto(args.base.rstrip('/')+f'/?app={APP}&map=sandbox', wait_until='domcontentloaded')
        ready('sandbox')
        expect(page.get_by_text('加载中', exact=True)).to_have_count(0)
        expect(menu.locator('option')).to_have_count(20)
        expect(table.locator('.cr-spots button')).to_have_count(4)
        expect(table.locator('.cr-scrub output')).to_contain_text('5.32 km')
        snap('sandbox')
        print(width, 'ready', flush=True)
        for name in ('in', 'turn', 'tilt', 'out', 'reset', 'next'):
            click(name)
        expect(menu).to_have_value('0')
        menu.select_option('8')
        expect(menu).to_have_value('8')
        snap('detail')
        click('info')
        expect(info).to_be_visible()
        if args.flat:
            expect(info.locator('.cr-alert')).to_be_visible()
            expect(key('retry')).to_be_enabled()
        expect(info.locator('.cr-coords')).to_contain_text('° N')
        for link in info.locator('[data-map]').all():
            assert 'google.com' in link.get_attribute('href')
        activate(info.locator('[data-cr=close]'))
        click('music')
        expect(key('music')).to_have_attribute('aria-pressed', 'true')
        click('flight')
        address('flight')
        if stepped:
            expect(key('toggle')).to_have_attribute('aria-pressed', 'false')
            click('toggle')
            expect(menu).to_have_value('1')
        else:
            expect(key('toggle')).to_have_attribute('aria-pressed', 'true')
            expect(slider).to_have_value(re.compile(r'^[1-9]\d{2,}$'), timeout=25000)
            click('toggle')
            expect(key('toggle')).to_have_attribute('aria-pressed', 'false')
        snap('flight')
        if not args.flat:
            for metres in ('82', '1954', '3396', '5310'):
                slider.fill(metres)
                expect(slider).to_have_value(metres)
                snap('arch-'+metres)
            click('light')
            expect(key('light')).to_have_attribute('aria-pressed', 'true')
            snap('twilight')
            click('photo')
            save_art('landscape')
            click('level')
            expect(key('level')).to_have_attribute('aria-pressed', 'true')
            snap('high')
            click('light')
            click('level')
        slider.press('End')
        expect(menu).to_have_value('18')
        click('toggle')
        expect(menu).to_have_value('0')
        click('music')
        expect(key('music')).to_have_attribute('aria-pressed', 'false')
        play_kites()
        click('sandbox')
        ready('sandbox')
        click('games')
        expect(table.locator('.cr-list [data-visit]')).to_have_count(7)
        expect(table.locator('.cr-night[data-visit=touhu]')).to_be_visible()
        snap('games')
        if not stepped:
            activate(table.locator('.cr-games [data-cr=souvenir]'))
            save_art('souvenir')
        activate(table.locator('.cr-games [data-cr=close]'))
        if not args.flat and not stepped:
            visit_games()
        click('exit')
        expect(frame.locator('#hometown button:visible').first).to_be_visible(timeout=30000)
        expect(page).not_to_have_url(re.compile('[?&]map='))
        snap('village')
        assert not errors, errors
        print('verified', report, flush=True)
        return report
    except Exception:
        print('FAILED', page.url, errors, flush=True)
        snap('failure')
        raise
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('base', nargs='?', default='http://127.0.0.1:49411')
    parser.add_argument('--out', type=Path, default=Path('outputs/v9/corridor'))
    parser.add_argument('--widths', nargs='+', type=int, default=[390, 1440, 320, 844])
    parser.add_argument('--flat', action='store_true')
    parser.add_argument('--channel', default='chrome')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    expect.set_options(timeout=16000)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel=args.channel, args=['--enable-unsafe-swiftshader'])
        reports = [route(browser, args, w) for w in args.widths]
        (args.out/'results.json').write_text(json.dumps(reports, indent=2), encoding='utf8')
        browser.close()


if __name__ == '__main__':
    main()
