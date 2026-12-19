"""Verify the linked village models and byte-for-byte GLB exports in Chrome.
Run from the repository root with python -X utf8 scripts/verify-hometown-compare.py http://127.0.0.1:3287.
Pass optional viewport widths, entry, retry (local only) or fallback after the base URL to run specific checks.
"""

from urllib.parse import urlsplit
from gzip import decompress
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright, expect
import cv2
import numpy as np

data = Path('public/apps/xilizhuang-koutou/compare')
base = sys.argv.pop(1).rstrip('/')
target = base + '/apps/xilizhuang-koutou/compare.html'
preview = Path('outputs/v7/comparison') / urlsplit(base).hostname
preview.mkdir(exist_ok=True, parents=True)


def test(b, w, h, nogl=False):
    name = str(w) + ('-fallback' if nogl else '')
    mobile = w < 900
    p = b.new_page(
        viewport={'width': w, 'height': h},
        has_touch=mobile,
        is_mobile=mobile,
        device_scale_factor=1,
        reduced_motion='reduce',
        accept_downloads=True,
    )

    p.set_default_timeout(35000)
    errors = []
    p.on(
        'request',
        lambda r: (
            errors.append(('unexpected', r.url))
            if r.url.startswith('http')
            and (urlsplit(r.url).netloc != urlsplit(base).netloc or r.method != 'GET')
            else None
        ),
    )
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.goto(target, wait_until='load')
    p.wait_for_function('!!(stage.dataset.view||stage.dataset.error)')
    stage = p.locator('#stage')
    print(name, stage.get_attribute('data-view'), stage.get_attribute('data-error'), errors)

    def shot(s):
        f = preview / f'{name}-{s}.jpg'
        p.screenshot(path=f, quality=91)
        return cv2.imread(str(f))

    def press(sel):
        loc = p.locator(sel)
        p.evaluate(
            'sel=>{window.lastAction=null;document.querySelector(sel).addEventListener("click",()=>window.lastAction=sel,{once:true})}',
            sel,
        )
        if mobile:
            loc.tap()
        else:
            loc.click()
        p.wait_for_function('v=>window.lastAction===v', arg=sel, timeout=2600)
        p.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')

    def state():
        return stage.get_attribute('data-view').split()

    def fits():
        assert p.evaluate(
            'document.documentElement.scrollWidth<=innerWidth+1 && document.documentElement.scrollHeight<=innerHeight+1'
        )
        assert p.evaluate(
            """()=>[...document.querySelectorAll('button')].filter(b=>b.clientWidth>0).every(b=>{const t=b.getBoundingClientRect();return t.left>=0&&t.right<=innerWidth+1&&t.bottom<=innerHeight+1&&t.top>=0})"""
        )

    def save(k):
        with p.expect_download() as d:
            press('article:nth-child(' + str(k + 1) + ') button')
        item = d.value
        assert item.suggested_filename.endswith('1200米.glb')
        assert Path(item.path()).read_bytes() == decompress(
            (data / ['village.bin', 'town.bin'][k]).read_bytes()
        )

    initial = shot('initial')
    fits()
    if nogl:
        assert '无法显示' in stage.get_attribute('data-error')
        save(0)
        save(1)
    else:
        assert state()[0] == 'both' and state()[1] == 'tilt'
        assert (
            p.locator('.scale span').nth(0).inner_text() == p.locator('.scale span').nth(1).inner_text()
        )
        assert (
            p.locator('.scale b').nth(0).bounding_box()['width']
            == p.locator('.scale b').nth(1).bounding_box()['width']
        )
        assert [a.split(' ')[0] for a in p.locator('.description').all_inner_texts()] == ['302', '802']
        before = state()
        box = p.locator('section').first.bounding_box()
        x = round(box['x'] + box['width'] * 0.35)
        y = round(box['y'] + box['height'] * 0.5)
        if mobile:
            cd = p.context.new_cdp_session(p)

            def point(a, b):
                return {'x': a, 'y': b}

            def event(kind, *pts):
                cd.send('Input.dispatchTouchEvent', {'type': 'touch' + kind, 'touchPoints': list(pts)})

            event('Start', point(x, y))
            for i in range(1, 7):
                event('Move', point(x + 12 * i, y + 2 * i))
            event('End')
        else:
            p.mouse.move(x, y)
            p.mouse.down()
            p.mouse.move(x + 100, y + 30, steps=5)
            p.mouse.up()
        p.wait_for_function('v=>stage.dataset.view!==v', arg=' '.join(before))
        assert state()[3] != before[3]
        press('#north')
        assert state()[1] == 'north'
        top = shot('top')
        fits()
        print('view delta', round(cv2.absdiff(initial, top).mean(), 2))
        assert cv2.absdiff(initial, top).mean() > 5
        press('#route')
        assert state()[-1] == '0'
        after = shot('hidden')
        assert np.count_nonzero(cv2.absdiff(after, top).max(axis=2) > 45) > 80
        if mobile:
            event('Start', point(x - 14, y), point(x + 14, y))
            for i in range(1, 7):
                event('Move', point(x - 14 - i * 6, y), point(x + 14 + i * 6, y))
            event('End')
            p.wait_for_function('Number(stage.dataset.view.split(" ")[2])>1.1')
        else:
            p.mouse.move(x, y)
            p.mouse.wheel(0, -250)
            p.wait_for_function('Number(stage.dataset.view.split(" ")[2])>1.1')
        press('#plus')
        assert float(state()[2]) > 1.5
        press('[data-mode="town"]')
        assert state()[0] == 'town'
        shot('town')
        fits()
        save(1)
        press('[data-mode="village"]')
        assert state()[0] == 'village'
        save(0)
        press('[data-mode="both"]')
        press('#reset')
        assert state() == before
        press('#papers')
        expect(p.locator('dialog[open]')).to_contain_text('Overture Maps Foundation')
        press('#close')
        stage.focus()
        p.keyboard.press('ArrowRight')
        p.wait_for_function('v=>stage.dataset.view.split(" ")[3]!==v', arg=before[3])
        p.keyboard.press('=')
        p.wait_for_function('Number(stage.dataset.view.split(" ")[2])>1.1')
        p.keyboard.press('0')
        p.wait_for_function('v=>stage.dataset.view===v', arg=' '.join(before))
        assert state() == before
    assert not errors, errors
    print('PASS', name)
    p.close()


def from_map(browser):
    p = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    p.set_default_timeout(45000)
    fetched = []
    p.on('request', lambda r: fetched.append(r.url) if '/compare/' in r.url else None)
    p.goto(base + '/?app=xilizhuang-koutou&map=town', wait_until='domcontentloaded')
    frame = p.frame_locator('iframe[data-module=xilizhuang-koutou]')
    button = frame.locator('.geo-meta [data-geo=info]')
    button.wait_for(state='visible')
    frame.locator('.geo-loading').wait_for(state='hidden')
    button.tap()
    dialog = frame.locator('.geo-info[open]')
    link = dialog.get_by_role('link', name='并排看村镇')
    expect(link).to_have_attribute('href', './compare.html')
    assert not fetched
    with p.expect_popup() as ticket:
        link.tap()
    child = ticket.value
    child.wait_for_function('document.querySelector("#stage")?.dataset.view')
    assert child.url == target and child.evaluate('window.opener===null')
    assert child.locator('article').count() == 2
    child.close()
    p.bring_to_front()
    expect(dialog).to_be_visible()
    p.keyboard.press('Escape')
    expect(frame.locator('#geo')).to_have_attribute('data-place', 'town')
    assert not fetched
    print("PASS origin, no background model loads, 390, return to town")
    p.close()


def retry(browser):
    p = browser.new_page(viewport={'width': 320, 'height': 640}, has_touch=True, is_mobile=True)
    for failure in (dict(status=404), dict(status=200, body="not gzip")):
        p.route("**/compare/town.bin", lambda route: route.fulfill(**failure), times=1)
        p.goto(target)
        expect(p.locator('#status')).to_contain_text('模型未能打开')
        expect(p.locator('article:nth-child(2) button')).to_be_disabled()
        expect(p.locator('article:nth-child(1) button')).to_be_enabled()
        p.get_by_role('link', name='重试').tap()
        p.wait_for_function('document.querySelector("#stage")?.dataset.view')
        expect(p.locator('article:nth-child(2) button')).to_be_enabled()
        expect(p.locator('#status')).to_be_hidden()
        print("PASS recovery", failure['status'])
    p.close()


with sync_playwright() as pw:
    b = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
    print('Chrome', b.version)
    cases = [(1440, 900), (390, 844), (320, 640), (812, 375), (768, 1024)]
    for size in cases:
        if len(sys.argv) == 1 or str(size[0]) in sys.argv:
            test(b, *size)
    if len(sys.argv) == 1 or 'entry' in sys.argv:
        from_map(b)
    if urlsplit(base).hostname in ('localhost', '127.0.0.1') and (
        len(sys.argv) == 1 or 'retry' in sys.argv
    ):
        retry(b)
    b.close()
    if len(sys.argv) == 1 or 'fallback' in sys.argv:
        b = pw.chromium.launch(channel='chrome', args=['--no-proxy-server', '--disable-webgl'])
        test(b, 390, 844, True)
        b.close()
