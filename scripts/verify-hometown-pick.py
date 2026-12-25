"""Verify real Three.js locations, anonymous navigation, gestures and flight cancellation."""
from math import cos, radians, hypot
from pathlib import Path
import argparse
import json
import re
import struct
from urllib.parse import parse_qsl, urlsplit

from playwright.sync_api import expect, sync_playwright

DATA = Path('public/apps/xilizhuang-koutou/data')
LON, LAT = json.loads((DATA / 'roads.json').read_text(encoding='utf8'))['origin']
TERRAIN = (DATA / 'terrain.bin').read_bytes()


def address(link):
    expect(link).to_be_visible()
    assert link.get_attribute('target') == '_blank'
    assert {'noopener', 'noreferrer'} <= set(link.get_attribute('rel').split())
    href = urlsplit(link.get_attribute('href'))
    assert href.scheme == 'https' and not href.fragment
    if href.netloc == 'www.google.com':
        pairs = parse_qsl(href.query)
        options = dict(pairs)
        assert href.path == '/maps/@' and len(pairs) == 5
        lat, lon = map(float, options.pop('center').split(','))
        assert options == {'map_action': 'map', 'api': '1', 'basemap': 'satellite', 'zoom': '19'}
    else:
        assert href.netloc == 'earth.google.com' and not href.query and href.path.startswith('/web/@')
        lat, lon, suffix = href.path[6:].split(',', 2)
        assert suffix == '0a,740d,35y,0h,0t,0r'
        lat, lon = float(lat), float(lon)
    return (lon - LON) * 111320 * cos(radians(LAT)), (LAT - lat) * 111320


def visit(browser, args, w, h, reduce=False):
    key = str(w) + ('-reduce' if reduce else '')
    mobile = w < 1000
    ctx = browser.new_context(viewport={'width': w, 'height': h}, has_touch=mobile, is_mobile=mobile,
                              offline=bool(args.offline), device_scale_factor=2 if w == 390 else 1,
                              reduced_motion='reduce' if reduce else 'no-preference', service_workers='block')
    report = {'browser': browser.version, 'passed': False, 'picked': [], 'key': key}
    outbound, errors = [], []
    url = ((args.offline / 'compare.html').resolve().as_uri() if args.offline else
           args.base.rstrip('/') + '/apps/xilizhuang-koutou/compare.html')

    def protect(route):
        req, u = route.request, urlsplit(route.request.url)
        if u.netloc in ('www.google.com', 'earth.google.com'):
            outbound.append([req.url, req.headers.get('referer')])
            return route.fulfill(status=200, body='<title>Location captured</title>', content_type='text/html')
        if u.scheme not in ('file', 'blob', 'data') and (u.netloc != urlsplit(url).netloc or req.method != 'GET'):
            errors.append((req.method, u.path))
            return route.abort()
        return route.continue_()

    ctx.route('**/*', protect)
    page = ctx.new_page()
    page.set_default_timeout(16000)
    page.on('pageerror', lambda e: errors.append(str(e)))
    stage = page.locator('#stage')
    maps, earth, pin = [page.locator('#' + s) for s in ['satellite', 'earth', 'pin']]
    box = page.locator('#spot-links')

    def shot(s):
        page.screenshot(path=args.out / (key + '-' + s + '.jpg'), type='jpeg', quality=93, scale='css')

    def ready(mag='3.60'):
        expect(stage).to_have_attribute('data-view', re.compile(r'^\S+ \S+ ' + re.escape(mag) + ' '), timeout=45000)
        return stage.get_attribute('data-view').split()

    def no_spot():
        expect(box).to_be_hidden()
        expect(pin).to_be_hidden()
        assert not maps.get_attribute('href') and not earth.get_attribute('href')

    def focus(x, z, label):
        ready()
        expect(pin).to_be_visible()
        assert address(maps) == address(earth)
        px, pz = address(maps)
        gap = hypot(px - x, pz - z)
        assert gap < .011, (x, z, px, pz)
        expect(page.locator('#guide')).to_contain_text(label)
        assert box.evaluate("""el => {
          const fits = rect => rect.top >= -1 && rect.left>=-1 && rect.right <= innerWidth+1 &&
             rect.bottom <= innerHeight+1;
          const r = el.getBoundingClientRect();
          const scale = el.parentElement.querySelector('.scale').getBoundingClientRect();
          const marker = document.querySelector('#pin').getBoundingClientRect();
          return fits(r) && fits(marker) && fits(scale) && r.right<=scale.left+.5 &&
            fits(document.querySelector('footer').getBoundingClientRect()) &&
            (marker.bottom<r.top || marker.left>r.right) && document.documentElement.scrollWidth<=innerWidth+1 &&
            [...el.children].every(c=>c.clientHeight>=44 && fits(c.getBoundingClientRect()));
        }""")
        report['picked'].append({'x': px, 'z': pz, 'difference': gap,
                                 'altitude': page.locator('#guide').inner_text()})

    def tap(selector):
        target = page.locator(selector)
        if mobile:
            target.tap()
        else:
            target.click()

    try:
        page.goto(url, wait_until='domcontentloaded', timeout=60000)
        ready('1.00')
        stage.evaluate("""s => {
            s.addEventListener('pointerdown',e=>window.anchor=[e.clientX,e.clientY]);
            window.views=[];
            new MutationObserver(()=>window.views.push(Number(s.dataset.view.split(' ')[2])))
              .observe(s,{attributes:true,attributeFilter:['data-view']});
        }""")
        no_spot()
        shot('initial')
        tap('#north')
        expect(stage).to_have_attribute('data-view', re.compile(' north '))
        panels = page.locator('section')
        areas = [el.bounding_box() for el in panels.all()]
        mw = min(a['width'] for a in areas)
        mh = min(a['height'] for a in areas)
        span = max(1270 / (.95 * mw), 1280 / max(150, mh - (40 if mh < 410 else 100)))
        for i, (cx, cz, name) in enumerate([(0, 0, '西李庄村'), (3900, -1230, '口头镇')]):
            area = areas[i]
            if i:
                tap('#reset')
                ready('1.00')
                tap('#north')
                expect(stage).to_have_attribute('data-view', re.compile(' north '))
            shift = 12 if mh < 410 else 22
            x = round(area['x'] + area['width']/2 + (147 - i*271) / span)
            y = round(area['y'] + area['height']/2 + shift + (109 - i*264) / span)
            page.evaluate('window.views=[]')
            if mobile:
                page.touchscreen.tap(x, y)
            else:
                page.mouse.click(x, y)
            ax, ay = page.evaluate('window.anchor')
            dx = (ax - area['x'] - area['width']/2) * span
            dz = (ay - area['y'] - area['height']/2 - shift) * span
            focus(cx + dx, cz + dz, name)
            stages = page.evaluate('window.views.filter(z=>z>1 && z<3.6).length')
            assert (stages == 0 if reduce else stages >= 2), stages
            report.setdefault('flight', []).append(stages)
            shot('pick-' + str(i))
            assert not outbound, outbound
            tap('#dismiss')
            no_spot()
        tap('#reset')
        ready('1.00')
        tap('#north')
        expect(stage).to_have_attribute('data-view', re.compile(' north '))
        stage.focus()
        page.keyboard.press('Shift+Enter')
        focus(3900, -1230, '口头镇')
        expect(maps).to_be_focused()
        n = 401 * ((-1230 + 8400)//30) + (3900 + 3900)//30
        expected_height = struct.unpack_from('<H', TERRAIN, 24 + n*2)[0]/10
        expect(page.locator('#guide')).to_contain_text(str(int(expected_height+.5)) + ' 米')
        page.keyboard.press('Escape')
        no_spot()
        expect(stage).to_be_focused()
        tap('#reset')
        ready('1.00')
        if not mobile:
            page.mouse.dblclick(x, y)
            ready('2.50')
            no_spot()
            page.mouse.dblclick(x, y)
            ready('1.00')
            no_spot()
        # Exercise tilt, interruption and a manual drag. A drag must never drop a pin.
        page.mouse.click(x, y)
        expect(box).to_be_visible()
        page.mouse.move(x, y)
        page.mouse.down()
        page.mouse.move(x + 42, y + 19, steps=3)
        page.mouse.up()
        no_spot()
        tap('#reset')
        ready('1.00')
        if w == 390 and not reduce and not args.offline:
            page.touchscreen.tap(x, y)
            expect(box).to_be_visible()
            page.evaluate("""() => {
              Object.defineProperty(document,'hidden',{configurable:true,value:true});
              document.dispatchEvent(new Event('visibilitychange'));
            }""")
            pending = stage.get_attribute('data-view')
            page.wait_for_timeout(670)
            assert pending == stage.get_attribute('data-view')
            page.evaluate("""() => {
              delete document.hidden;
              document.dispatchEvent(new Event('visibilitychange'));
            }""")
            ready()
            report['visibility_fixture'] = True
            page.evaluate("""() => {
              window.loss = document.querySelector('canvas').getContext('webgl2').getExtension('WEBGL_lose_context');
              window.loss.loseContext();
            }""")
            expect(page.locator('#status')).to_contain_text('图形连接已中断')
            no_spot()
            page.evaluate('window.loss.restoreContext()')
            expect(page.locator('#status')).to_be_hidden()
            report['restored'] = True
        tap('[data-mode=village]')
        tap('#reset')
        ready('1.00')
        tap('section:visible')
        expect(pin).to_be_visible()
        ready()
        shot('street')
        assert not outbound
        if not args.offline:
            for link in (maps, earth):
                before = link.get_attribute('href')
                with ctx.expect_page() as popup:
                    link.click()
                tab = popup.value
                tab.wait_for_url(lambda value: value == before, wait_until='domcontentloaded')
                report['link'] = [before, tab.url, link.get_attribute('href'), tab.evaluate('!window.opener')]
                assert report['link'] == [before, before, before, True], report['link']
                assert outbound[-1] == [tab.url, None]
                tab.close()
            assert len(outbound) == 2
        tap('[data-mode=town]')
        no_spot()
        assert not errors, errors
        report['passed'] = True
        print('PASS', key, report['flight'], 'max delta', max(p['difference'] for p in report['picked']))
    except Exception:
        shot('failed')
        raise
    finally:
        report.update(errors=errors, outbound=outbound)
        (args.out / (key+'.json')).write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf8')
        ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49301')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--offline', type=Path)
    parser.add_argument('--browser', choices=['chrome', 'msedge'], default='chrome')
    parser.add_argument('--size', nargs='+', type=int)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel=args.browser, args=['--disable-quic', '--no-proxy-server'])
        for width, height, low in [(390, 844, False), (320, 568, True), (812, 375, False), (1440, 900, False),
                                   (568, 320, True), (768, 1024, True)]:
            if args.size is None or width in args.size:
                visit(chrome, args, width, height, low)
        chrome.close()
