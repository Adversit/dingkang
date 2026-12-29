"""Exercise the real village walk without account data. Pass --kiosk to check a built exhibit."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit

from hometown_checks import enter_fair
from playwright.sync_api import expect, sync_playwright


def legacy_journey():
    """A v1 save at the second stop from before the fair and keepsakes were added."""
    data = Path(__file__).resolve().parents[1] / 'public/apps/xilizhuang-koutou/data/roads.json'
    roads = json.loads(data.read_text(encoding='utf-8'))
    start = 6317010524
    end = roads['route'][roads['route'].index(start) + 1]
    x, y = next(row[1:] for row in roads['nodes'] if row[0] == start)
    return json.dumps({'version': 1, 'map': roads['version'],
                       'position': {'x': x, 'y': y, 'from': start, 'to': end, 'anchor': start},
                       'pages': [{'id': 'village', 'choice': 'light'}], 'facing': 'NE', 'sound': False})


def run(browser, args, case):
    kiosk = case == 'kiosk'
    legacy = case == 'legacy'
    touch = case != 'desktop'
    viewport = {'width': 390, 'height': 844} if touch else {'width': 1440, 'height': 900}
    ctx = browser.new_context(viewport=viewport, offline=kiosk, has_touch=touch, is_mobile=touch,
                              device_scale_factor=2 if touch else 1, service_workers='block',
                              reduced_motion='reduce' if case == 'route' else 'no-preference')
    result = {'chrome': browser.version, 'steps': {}, 'unexpected': [], 'errors': []}
    host = urlsplit(args.base).netloc
    held_art = []
    art = result['requests'] = []

    def protect(route):
        req = route.request
        url = urlsplit(req.url)
        if url.scheme in ('blob', 'data', 'file'):
            return route.continue_()
        if not kiosk and url.netloc == host and req.method == 'GET':
            if url.path.endswith(('/village.webp', '/road.webp', '/market.webp')):
                art.append(url.path.rsplit('/', 1)[1])
            if case in ('route', 'desktop', 'legacy') and url.path == '/assets/xilizhuang-koutou/village.webp' and not held_art:
                held_art.append(route)
                if case == 'desktop':
                    return route.fulfill(status=503, body='')
                return
            if url.path == '/api/hub/session':
                return route.fulfill(json={'authenticated': legacy, 'userId': 'sign-test' if legacy else None})
            if legacy and url.path == '/api/hub/state/xilizhuang-koutou':
                assert req.headers.get('x-hub-user-id') == 'sign-test'
                return route.fulfill(json={'revision': 8, 'values': {'xilizhuang-koutou.v1': legacy_journey()}})
            if not url.path.startswith('/api/'):
                return route.continue_()
        result['unexpected'].append([req.method, url.path])
        route.abort()

    ctx.route('**/*', protect)
    page = ctx.new_page()
    page.set_default_timeout(8500)
    page.on('pageerror', lambda error: result['errors'].append(str(error)))

    def shot(name):
        page.screenshot(path=args.out / f'{case}-{name}.jpg', quality=91, type='jpeg', scale='css')

    try:
        if kiosk:
            index = args.kiosk.resolve() / 'index.html'
            result['sha256'] = hashlib.sha256(index.read_bytes()).hexdigest()
            page.goto(index.as_uri(), wait_until='domcontentloaded')
            app = page.main_frame
            app.locator('[data-start=village]').tap()
        elif legacy:
            page.goto(args.base.rstrip('/') + '/apps/xilizhuang-koutou/index.html', wait_until='domcontentloaded')
            app = page.main_frame
        else:
            page.goto(args.base.rstrip('/') + '/?app=xilizhuang-koutou', wait_until='domcontentloaded')
            app = page.locator('iframe[src*="xilizhuang-koutou"]').element_handle(timeout=30000).content_frame()
        if not kiosk:
            enter_fair(app)
        loc = app.locator
        expect(loc('.fair-wait')).to_be_hidden(timeout=30000)
        road = loc('.fair-dock [data-fair=road]')
        back = loc('.xk-toolbar [data-action=fair]')
        canvas = loc('#village-world')
        sign = loc('[data-action=waypoint]')
        story = loc('[data-panel=story]')
        distance = loc('[data-game=distance]')
        progress = loc('[data-game=progress]')
        hint = loc('[data-game=hint]')
        choices = loc('[data-game=choices]')
        activate = lambda x: x.tap() if touch else x.click()
        plate = loc('[data-game=story-plate]')

        def check_plate(place):
            expect(plate).to_be_visible()
            expect(plate).to_have_attribute('data-place', place)
            info = plate.evaluate("""el => {
                const w = el.width, h = el.height;
                const bytes = new Uint32Array(el.getContext('2d').getImageData(0,0,w,h).data.buffer);
                const rect = el.getBoundingClientRect();
                const frame = el.closest('figure').getBoundingClientRect();
                return { whole:rect.bottom<=frame.bottom+.5 && rect.top>=frame.top-.5,
                    colors:new Set(bytes).size, width:w, height:h, fits:rect.left>=0 && rect.right<=innerWidth,
                    scaleX:w / el.clientWidth, scaleY:h / el.clientHeight, label:el.getAttribute('aria-label') };
            }""")
            assert info['fits'] and info['whole'] and info['colors'] > 120 and info['label'], info
            assert abs(info['scaleX'] - info['scaleY']) < .02, info
            result.setdefault('plates', []).append(info)

        assert not art, art
        activate(road)
        expect(canvas).to_be_visible()
        if legacy:
            expect(progress).to_have_text('1 / 3')
            expect(distance).to_have_text('直线 0 米')
            expect(sign).to_contain_text('辨认路标')
            sign.tap()
            expect(loc('[data-game=story-title]')).to_have_text('辨认进镇方向')
            check_plate('map')
            assert not art, art
            shot('second')
            page.keyboard.press('Escape')
            loc('.xk-toolbar [data-action=album]').tap()
            loc('[data-chapter=village]').tap()
            check_plate('village')
            page.keyboard.press('Escape')
            sign.tap()
            check_plate('map')
            assert held_art and art == ['village.webp'], art
            pixels = plate.evaluate('el=>el.toDataURL()')
            held_art[0].continue_()
            loc('[data-game=story-art]').evaluate('img => img.decode()')
            plate.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
            assert pixels == plate.evaluate('el=>el.toDataURL()')
            result['late_art'] = True
            for size in [(568, 320), (844, 390)]:
                page.set_viewport_size(dict(zip(('width', 'height'), size)))
                page.wait_for_timeout(180)
                check_plate('map')
                shot('old-' + str(size[0]))
            assert not result['errors'] and not result['unexpected'], result
            result.update(progress=progress.inner_text(), restored='road', passed=True)
            print(case, result['progress'], 'ok', flush=True)
            return
        expect(distance).to_have_text('直线 56 米')
        shot('first')
        if case in ('route', 'desktop'):
            assert art == ['village.webp'], art
        expect(sign).to_be_visible()
        expect(sign).to_contain_text('取一帧村巷')
        if touch:
            expect(hint).to_contain_text('点路标')
            expect(hint).not_to_contain_text('E')

        def check(name):
            expect(sign).to_be_visible()
            info = sign.evaluate("""el => {
                const r=el.getBoundingClientRect();
                const occupied=[...document.querySelectorAll('.xk-hud-top, .xk-dpad, .xk-prompt-bar, .xk-interact-btn, .xk-notice:not(:empty)')]
                    .filter(other=>{
                        const b=other.getBoundingClientRect();
                        return r.right>b.left && r.left<b.right && r.bottom>b.top && r.top<b.bottom;
                    }).map(n=>n.className);
                const hits=[[3,r.height/2],[r.width-3,r.height/2],[r.width/2,2],[r.width/2,r.height-2]];
                const action=document.querySelector('.xk-interact-btn');
                return {w:r.width,h:r.height,x:r.left,y:r.top,occupied,
                    actionHeight:action.querySelector('span').getBoundingClientRect().height,
                    clearance:innerHeight*.55-r.bottom,
                    inside:r.left>=0 && r.right<=innerWidth && r.top>=0 && r.bottom<=innerHeight,
                    hit:hits.every(([x,y])=>el.contains(document.elementFromPoint(x+r.left,y+r.top))),
                    hint:document.querySelector('[data-game=hint]').innerText};
            }""")
            result['steps'][name] = info
            assert info['w'] >= 44 and info['h'] >= 44 and info['inside'] and info['hit'], info
            assert not info['occupied'], info
            assert info['actionHeight'] < 36 and info['clearance'] >= 60, info
            return sign.bounding_box()

        first = check('first')
        if case == 'desktop':
            expect(hint).to_contain_text('E')
            canvas.focus()
            page.keyboard.press('Tab')
            expect(back).to_be_focused()
            page.keyboard.press('Enter')
            expect(road).to_be_focused()
            page.keyboard.press('Enter')
            canvas.click(position={'x': 200, 'y': 250})
            expect(canvas).to_be_focused()
            page.keyboard.press('e')
        else:
            if case == 'mobile':
                reject_false_taps(page, first)
                expect(distance).to_have_text('直线 56 米')
                expect(story).to_be_hidden()
                result['rejected'] = ['blank', 'outside', 'drag', 'pointercancel', 'secondary']
                for panel in ('pause', 'map', 'album'):
                    loc(f'.xk-toolbar [data-action={panel}]').tap()
                    expect(loc(f'[data-panel={panel}]')).to_be_visible()
                    expect(sign).to_be_hidden()
                    page.keyboard.press('Escape')
                    expect(sign).to_be_visible()
                result['panels'] = ['pause', 'map', 'album']
            if case == 'route':
                for width, height in [(320, 568), (844, 390), (390, 844)]:
                    page.set_viewport_size({'width': width, 'height': height})
                    page.wait_for_timeout(180)
                    check(str(width))
                    shot(str(width))
            sign.tap(position={'x': 12, 'y': 22})
        expect(distance).to_have_text('直线 0 米')
        check('arrived')
        shot('arrived')
        if case == 'desktop':
            page.keyboard.press('e')
        else:
            sign.tap()
        expect(story).to_be_visible()
        expect(loc('[data-game=story-title]')).to_have_text('村巷取景')
        expect(progress).to_have_text('0 / 3')
        expect(choices.locator('button').first).to_be_focused()
        if case == 'route':
            check_plate('village')
            shot('loading')
            image = loc('[data-game=story-art]')
            assert held_art and not image.evaluate('img => img.complete')
            choice = choices.locator('[data-value=light]')
            choice.tap(trial=True)
            before = choice.bounding_box()
            pending_art = plate.evaluate('el=>el.toDataURL()')
            held_art[0].continue_()
            image.evaluate('img => img.decode()')
            plate.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)))')
            assert pending_art != plate.evaluate('el=>el.toDataURL()')
            after = choice.bounding_box()
            result['image'] = {'pending': before, 'ready': after}
            assert all(abs(before[k] - after[k]) < 1 for k in before), result['image']
        if case == 'desktop':
            retry = story.locator('[data-action=retry-art]')
            expect(retry).to_be_visible()
            check_plate('village')
            shot('retry')
            retry.click()
            loc('[data-game=story-art]').evaluate('img => img.decode()')
            expect(retry).to_have_count(0)
            assert art == ['village.webp', 'village.webp'], art
            result['image_retry'] = True
        check_plate('village')
        shot('story')
        page.keyboard.press('Escape')
        expect(story).to_be_hidden()
        if case == 'desktop':
            sign.click()
            expect(story).to_be_visible()
            page.keyboard.press('Escape')
            page.keyboard.down('ArrowLeft')
            try:
                expect(distance).not_to_have_text('直线 0 米')
            finally:
                page.keyboard.up('ArrowLeft')
            result['walk'] = distance.inner_text()
            sign.press('Space')
        else:
            if case == 'mobile':
                left = loc('[data-dir=left]').bounding_box()
                pad = page.context.new_cdp_session(page)
                pad.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [
                    {'x': left['x'] + 20, 'y': left['y'] + 20}]})
                page.wait_for_timeout(160)
                pad.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                pad.detach()
                expect(distance).not_to_have_text('直线 0 米')
                result['walk'] = distance.inner_text()
            sign.tap()
        expect(story).to_be_visible()
        activate(choices.locator('[data-value=light]'))
        expect(progress).to_have_text('1 / 3')
        if case == 'route':
            for n, action, answer in [(2, '辨认路标', 'northeast'), (3, '接过集市纸包', 'pear')]:
                choices.locator('[data-action=guide]').tap()
                expect(sign).to_be_hidden()
                expect(distance).to_have_text('直线 0 米', timeout=45000)
                check('station-' + str(n))
                expect(sign).to_contain_text(action)
                shot('station-' + str(n))
                sign.tap()
                if n == 2:
                    assert art == ['village.webp'], art
                    check_plate('map')
                    for w, h in [(320, 568), (844, 390), (390, 844)]:
                        page.set_viewport_size({'width': w, 'height': h})
                        page.wait_for_timeout(200)
                        check_plate('map')
                        shot('map-' + str(w))
                    choices.locator('[data-value=southwest]').tap()
                    expect(progress).to_have_text('1 / 3')
                    expect(loc('[data-game=story-text]')).to_contain_text('再辨认一次')
                    check_plate('map')
                else:
                    assert art == ['village.webp', 'market.webp'], art
                    check_plate('market')
                    shot('market')
                choices.locator(f'[data-value={answer}]').tap()
                expect(progress).to_have_text(f'{n} / 3')
                if n == 2:
                    for distance_text in ['1.66 公里', '2.66 公里']:
                        expect(loc('[data-game=story-text]')).to_contain_text(distance_text)
                    shot('distances')
            expect(loc('[data-game=story-title]')).to_have_text('三枚印章齐了')
            shot('won')
            choices.locator('[data-action=album]').tap()
            loc('[data-chapter=road]').tap()
            check_plate('road')
            loc('[data-game=story-art]').evaluate('img => img.decode()')
            expect(loc('[data-game=story-title]')).to_have_text('岔路手记')
            shot('album-road')
            assert art == ['village.webp', 'market.webp', 'road.webp'], art
        page.keyboard.press('Escape')
        expect(sign).to_be_hidden()
        expect(canvas).to_be_focused()
        result['progress'] = progress.inner_text()
        activate(back)
        expect(road).to_be_focused()
        expect(sign).to_be_hidden()
        assert not result['errors'] and not result['unexpected'], result
        result['passed'] = True
        print(case, result['progress'], 'ok', flush=True)
    except Exception:
        shot('failed')
        raise
    finally:
        (args.out / f'{case}.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
        ctx.close()


def reject_false_taps(page, rect):
    """Use trusted browser input, including a drag that ends inside the same button."""
    x, y = rect['x'] + rect['width'] / 2, rect['y'] + rect['height'] / 2
    page.touchscreen.tap(60, y)
    page.touchscreen.tap(rect['x'] - 24, y)
    cdp = page.context.new_cdp_session(page)
    finger = {'id': 1, 'x': x, 'y': y}
    side = {'id': 2, 'x': 65, 'y': y + 32}

    def send(name, *points):
        cdp.send('Input.dispatchTouchEvent', {'type': 'touch' + name, 'touchPoints': list(points)})

    send('Start', finger)
    send('Move', dict(finger, x=x + 27))
    send('End')
    send('Start', finger)
    send('Cancel')
    send('Start', side)
    send('Start', side, finger)
    send('End')
    cdp.detach()
    page.wait_for_timeout(650)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:49331')
    parser.add_argument('--kiosk', type=Path, help='Existing offline exhibit directory')
    parser.add_argument('--out', default=Path('outputs/v8/walk-sign'), type=Path)
    parser.add_argument('--case', choices=['mobile', 'desktop', 'legacy', 'route', 'kiosk'])
    args = parser.parse_args()
    if args.case == 'kiosk' and not args.kiosk:
        parser.error('--case kiosk requires --kiosk')
    if urlsplit(args.base).hostname not in ('127.0.0.1', 'localhost', '::1'):
        parser.error('Use a local preview server for fixture tests')
    cases = [args.case] if args.case else ['mobile', 'desktop', 'legacy', 'route'] + (['kiosk'] if args.kiosk else [])
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', headless=True)
        for scenario in cases:
            run(chrome, args, scenario)
        chrome.close()
