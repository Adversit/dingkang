"""Independent close-up QA. All page sources come from the checked-out files.

Run python scripts/verify-hometown-encounters.py. A temporary browser page hosts
only the public game styles and the encounter module, without accounts or saves.
"""
import argparse
import hashlib
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1] / 'public/apps/xilizhuang-koutou'
PLACES = ('village', 'orchard', 'market', 'lake')
HTML = """<!doctype html><html lang="zh-CN"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<link rel="stylesheet" href="styles.css">
<link rel="stylesheet" href="fair/fair.css">
<link rel="stylesheet" href="fair/encounter.css">
<main id="hometown" style="background:linear-gradient(174deg,#88bcca 27%,#435d5b 28%,#72945d 44%,#a6a866 45%,#decaa1)">
  <button id="launch">走近</button><div id="host"></div>
</main><script type="module">
import {mountEncounter} from './fair/encounter-ui.mjs';
window.notes = [];
window.wins = [];
window.closes = 0;
const root = document.getElementById('host');
window.start = (place, mute=false) => {
  document.getElementById('launch').focus();
  window.destroy = mountEncounter({
    root, place,
    onComplete() { wins.push(place); },
    onClose() { window.closes++; destroy(); },
    sound: mute ? undefined : note => notes.push(note)
  });
};
</script></html>"""


def fixture(browser, width, height, reduced=False):
    page = browser.new_page(viewport={'width': width, 'height': height}, has_touch=True,
                            reduced_motion='reduce' if reduced else 'no-preference')
    page.set_default_timeout(4000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    def assets(route):
        url = urlsplit(route.request.url)
        if url.hostname == 'encounter.test':
            if url.path == '/':
                return route.fulfill(body=HTML, content_type='text/html; charset=utf-8')
            resource = (ROOT / url.path[1:]).resolve()
            if resource.is_relative_to(ROOT) and resource.suffix in ('.css', '.mjs'):
                mime = 'text/css' if resource.suffix == '.css' else 'text/javascript'
                return route.fulfill(path=resource, content_type=mime + '; charset=utf-8')
        errors.append('outside fixture: ' + route.request.url)
        route.abort()

    page.context.route('**/*', assets)
    page.add_init_script("""(() => {
      const snapshot = window.createImageBitmap.bind(window);
      window.createImageBitmap = (image,...args) => {
        if (image.width === 1920) window.originalPrint = image;
        return snapshot(image,...args);
      };
      window.encoders = {opened:0, stopped:0, native:0};
      window.Worker = class extends Worker {
        constructor(...args){super(...args);encoders.opened++;}
        postMessage(picture,list) {
          if (window.failOnce) {
            window.failOnce = false;
            this.dispatchEvent(new MessageEvent('message',{data:null}));
          } else if (window.keepPending) {
            window.held = blob=>this.dispatchEvent(new MessageEvent('message',{data:blob}));
          } else super.postMessage(picture,list);
        }
        terminate() {encoders.stopped++;super.terminate();}
      };
      const original = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function(callback, ...args) {
        if (this.width === 1920) {
          encoders.native++;
          window.originalPrint = this;
        }
        return original.call(this, callback, ...args);
      };
      window.urls = new Set();
      const create = URL.createObjectURL, revoke = URL.revokeObjectURL;
      URL.createObjectURL = blob => {const v = create(blob); urls.add(v); return v;};
      URL.revokeObjectURL = url => {urls.delete(url); revoke(url);};
    })()""")
    page.goto('https://encounter.test/')
    page.wait_for_function('typeof window.start === "function"')
    return page, errors


def open_task(page, place, action='tap', mute=False):
    page.evaluate("""([place,mute]) => {
        document.getElementById('launch').onclick = () => start(place, mute);
    }""", [place, mute])
    trigger = page.locator('#launch')
    if action == 'key':
        trigger.focus()
        page.keyboard.press('Enter')
    else:
        getattr(trigger, action)()
    expect(page.locator('dialog')).to_be_visible()


def fits(page):
    layout = page.locator('dialog').evaluate("""d => {
        const small = [...d.querySelectorAll('button,a,summary')].filter(e => {
          const r = e.getBoundingClientRect();
          return r.width && Math.min(r.height,r.width) < 43.9;
        });
        return [d.scrollWidth - d.clientWidth, d.scrollHeight - d.clientHeight,
            ...small.map(e=>e.outerHTML.slice(0,100))];
    }""")
    assert layout == [0, 0], (page.viewport_size, layout)
    box = page.locator('dialog').bounding_box()
    assert box and box['x'] >= 0 and box['y'] >= 0, box
    assert box['x'] + box['width'] <= page.viewport_size['width'] + 1, box
    assert box['y'] + box['height'] <= page.viewport_size['height'] + 1, box


def contact(session, kind, x=0, y=0):
    points = [{'x': x, 'y': y}] if kind in ('Start', 'Move') else []
    session.send('Input.dispatchTouchEvent', {'type': 'touch' + kind, 'touchPoints': points})


def gallery(browser, width, height, out):
    page, errors = fixture(browser, width, height)
    if width == 320:
        page.evaluate('window.Worker=undefined')
    action = 'click' if width > 1000 else 'tap'
    touch = page.context.new_cdp_session(page)
    for i, place in enumerate(PLACES):
        open_task(page, place, action)
        fits(page)
        if width in (320, 390, 812, 1280):
            page.screenshot(path=out / f'{width}-{place}.png')
        buttons = page.locator('.meet-work button')
        press = lambda n: getattr(buttons.nth(n), action)()
        if place == 'village':
            if width == 390:
                for n in (1, 0):
                    target = buttons.nth(n)
                    rect = target.bounding_box()
                    contact(touch, 'Start', rect['x'] + 34, rect['y'] + 33)
                    expect(target).to_be_disabled(timeout=2600)
                    contact(touch, 'End')
            else:
                for n in (0, 0, 1, 1):
                    press(n)
        elif place == 'orchard':
            if width in (390, 1280):
                rect = page.locator('.meet-pin').bounding_box()
                left, y = rect['x'] + 10, rect['y'] + 38
                right = rect['x'] + rect['width'] - 12
                if width == 390:
                    contact(touch, 'Start', right, y)
                    contact(touch, 'Move', left, y)
                    contact(touch, 'End')
                else:
                    page.mouse.move(left, y)
                    page.mouse.down()
                    page.mouse.move(right, y, steps=2)
                    page.mouse.up()
            else:
                for n in (0, 4, 1, 2, 3):
                    press(n)
        elif place == 'market':
            press(1)
            press(2)
            expect(page.locator('#meet-hint')).to_contain_text('590')
            press(2)
            press(3)
        else:
            for n in (0, 1, 2):
                press(n)
            assert page.evaluate('wins.length') == i
            press(0)
            expect(page.locator('.meet-proof img')).to_be_visible()
        expect(page.locator('.meet-go')).to_be_visible()
        assert page.evaluate('wins') == list(PLACES[:i+1])
        fits(page)
        if width in (320, 390, 812, 1280):
            page.screenshot(path=out / f'{width}-{place}-done.png')
        details = page.locator('details')
        details.locator('summary').click()
        assert details.locator('a').count() >= 2
        assert page.locator('dialog').evaluate('d=>d.scrollWidth === d.clientWidth')
        details.locator('summary').click()
        if place == 'lake' and width == 390:
            with page.expect_download() as waiting:
                page.locator('a[download]').tap()
            download = waiting.value
            assert download.suggested_filename == '行唐-九口子乡-落日湾.png'
            path = out / 'sunset.png'
            download.save_as(path)
            # Verify the actual PNG payload and every RGBA channel of its preview.
            preview = page.evaluate("""async () => {
                const img = document.querySelector('.meet-proof img');
                const c = document.createElement('canvas');
                c.width = img.naturalWidth; c.height = img.naturalHeight;
                const g = c.getContext('2d');
                g.drawImage(img,0,0);
                const a = g.getImageData(0,0,c.width,c.height).data;
                const b = originalPrint.getContext('2d').getImageData(0,0,c.width,c.height).data;
                const bytes = await (await fetch(img.src)).arrayBuffer();
                const digest = await crypto.subtle.digest('SHA-256',bytes);
                const hash = Array.from(new Uint8Array(digest),x=>x.toString(16).padStart(2,'0')).join('');
                return [c.width,c.height,a.every((x,i)=>x===b[i]),hash];
            }""")
            assert preview == [1920, 1200, True, hashlib.sha256(path.read_bytes()).hexdigest()], preview
            print('PNG', path.stat().st_size, preview)
        getattr(page.locator('.meet-go'), action)()
        expect(page.locator('dialog')).to_have_count(0)
        assert page.evaluate('urls.size') == 0
    assert not errors, errors
    assert page.evaluate('wins') == list(PLACES)
    assert page.evaluate('closes') == len(PLACES)
    assert page.evaluate('Object.values(encoders)') == ([0, 0, 1] if width == 320 else [1, 1, 0])
    notes = page.evaluate('notes')
    assert notes and all(isinstance(n, int) and 0 <= n <= 127 for n in notes), notes
    print('Pointer', width, height, 'ok', notes)
    page.close()


def keyboard(browser):
    page, errors = fixture(browser, 390, 844, reduced=True)
    for place in PLACES:
        open_task(page, place, 'key', mute=True)
        assert page.evaluate('document.activeElement.closest(".meet-work") !== null')
        assert page.locator('dialog').evaluate("""d=>[...d.querySelectorAll('*')].every(
          e=>getComputedStyle(e).transitionDuration === '0s')""")
        for key in {
            'village': ['Enter', 'Space', 'Enter', 'Space'],
            'orchard': ['Enter', 'Tab'] * 4 + ['Space'],
            'market': ['Enter', 'Tab', 'Tab', 'Space'],
            'lake': ['Tab', 'Enter', 'Tab', 'Space'],
        }[place]:
            page.keyboard.press(key)
        expect(page.locator('.meet-go')).to_be_focused()
        page.keyboard.press('Escape')
        expect(page.locator('dialog')).to_have_count(0)
        expect(page.locator('#launch')).to_be_focused()
    assert page.evaluate('wins') == list(PLACES)
    assert page.evaluate('closes') == len(PLACES)
    assert page.evaluate('notes') == []
    assert not errors, errors
    print('Keyboard, silent play and OS reduced motion ok')
    page.close()


def interruption(browser):
    page, errors = fixture(browser, 390, 844)
    page.evaluate("document.documentElement.dataset.hubMotion = 'off'")
    open_task(page, 'village')
    assert page.locator('.meet-pot').evaluate("e=>getComputedStyle(e).transitionDuration") == '0s'
    rect = page.locator('.meet-cups button').first.bounding_box()
    x, y = rect['x'] + 36, rect['y'] + 38
    touch = page.context.new_cdp_session(page)
    for end in ['Cancel', 'blur', 'hidden', 'destroy']:
        contact(touch, 'Start', x, y)
        expect(page.locator('[data-pour]')).to_be_visible()
        if end == 'blur':
            page.evaluate("window.dispatchEvent(new Event('blur'))")
        if end == 'hidden':
            page.evaluate("""() => {
              Object.defineProperty(document,'hidden',{value:true, configurable:true});
              document.dispatchEvent(new Event('visibilitychange'));
              delete document.hidden;
            }""")
        if end == 'destroy':
            page.evaluate('destroy()')
        contact(touch, 'Cancel' if end == 'Cancel' else 'End')
        expect(page.locator('[data-pour]')).to_have_count(0)
    assert page.evaluate('[wins.length,notes.length,closes]') == [0, 0, 0]
    open_task(page, 'village')
    page.locator('.meet-close').tap()
    expect(page.locator('dialog')).to_have_count(0)
    page.evaluate('window.failOnce=true')
    open_task(page, 'lake')
    for i in (1, 2):
        page.locator('.meet-pages button').nth(i).tap()
    expect(page.locator('.meet-proof canvas')).to_be_visible()
    page.get_by_role('button', name='重新生成图片').tap()
    expect(page.locator('.meet-proof img')).to_be_visible()
    page.locator('a[download]').evaluate("a=>a.addEventListener('click',e=>e.preventDefault())")
    page.locator('a[download]').tap()
    expect(page.locator('.meet-proof img')).to_be_visible()
    assert page.evaluate('wins') == ['lake']
    page.keyboard.press('Escape')
    page.evaluate('window.keepPending=true')
    open_task(page, 'lake')
    for i in (2, 1):
        page.locator('.meet-pages button').nth(i).tap()
    page.wait_for_function("typeof held === 'function'")
    page.keyboard.press('Escape')
    page.evaluate('held(new Blob())')
    assert page.evaluate('[urls.size,wins.length,closes]') == [0, 2, 3]
    assert page.evaluate('Object.values(encoders)') == [3, 3, 0]
    assert not errors, errors
    print('App reduced motion, cancellation, blocked download, retry and late encode ok')
    page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=Path('work/v7/encounters'))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel='chrome')
        for width, height in [(320, 568), (390, 844), (568, 320), (812, 375), (1280, 720)]:
            gallery(browser, width, height, args.out)
        keyboard(browser)
        interruption(browser)
        browser.close()


if __name__ == '__main__':
    main()
