"""Download public hometown prints from a fresh local Chrome session.

python -X utf8 scripts/verify-hometown-print.py --base http://127.0.0.1:5173
Requires Chrome, Playwright Python, NumPy and OpenCV with QRCodeDetectorAruco.
The QR contents are checked locally. No public URL is opened or uploaded.
"""
import argparse
from contextlib import contextmanager
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

APP = 'xilizhuang-koutou'
PATH = '/?app=' + APP + '&map='
TARGET = 'https://dingkang.vercel.app' + PATH
STOPS = {'route': '全程', 'village': '西李庄村', 'town': '口头镇', 'lake': '口头水库'}
MARK = 'PRIVATE_POSTCARD_ONLY_0739'
# Separate camera sizes, fresh public deep links and a genuinely disabled GL process.
VIEWS = {
    'desk': (1280, 850, 'route'),
    'narrow': (320, 568, 'town'),
    'wide': (568, 320, 'village'),
    'flat': (390, 844, 'lake'),
}
CHECKS = ('QRCodeDetector', 'QRCodeDetectorAruco')
PROBE = """
(() => {
  const data = window.printProbe = {words:[], urls:[], revoked:[], fault:''};
  const action = (canvas) => canvas.width === 1200 && canvas.height === 1600;
  const text = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function(s, ...args) {
    if(action(this.canvas)) data.words.push(String(s));
    return text.call(this, s, ...args);
  };
  const draw = CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage = function(image, ...args) {
    if(data.fault==='copy' && action(this.canvas) && image.matches?.('[data-geo-land],[data-geo-flat]')){
      data.fault='';
      throw Error('Synthetic print copy failure');
    }
    return draw.call(this, image, ...args);
  };
  const blob = HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob = function(cb, ...args) {
    if(action(this) && data.fault==='encode'){
      data.fault='';
      queueMicrotask(()=>cb(null));
      return;
    }
    if(action(this) && data.fault==='hold'){
      data.fault='';
      return blob.call(this, b=>{data.release=()=>cb(b)}, ...args);
    }
    return blob.call(this, cb, ...args);
  };
  const make = URL.createObjectURL, drop = URL.revokeObjectURL;
  URL.createObjectURL = function(object) {
    const url = make.call(this, object);
    if(object?.type==='image/png') data.urls.push(url);
    return url;
  };
  URL.revokeObjectURL = function(url) {
    if(data.urls.includes(url)) data.revoked.push(url);
    drop.call(this, url);
  };
})();
"""


def save(path, pixels):
    assert cv2.imwrite(str(path), pixels), path


def inspect_png(path, place, out):
    raw = path.read_bytes()
    assert raw.startswith(b'\x89PNG\r\n\x1a\n') and MARK.encode() not in raw
    # A canvas PNG carries only pixel data, no embedded visitor or camera metadata.
    start = 8
    while start < len(raw):
        size = int.from_bytes(raw[start:start+4], 'big')
        block = raw[start+4:start+8]
        assert block not in (b'eXIf', b'tEXt', b'iTXt', b'zTXt'), block
        start += 12 + size
    assert start == len(raw)
    card = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    assert card.shape == (1600, 1200, 3)
    scenery = card[310:850, 150:1090]
    assert scenery.std() > 10, (path, scenery.std())
    assert cv2.cvtColor(scenery, cv2.COLOR_BGR2GRAY).std() > 8, path
    # Require a complete square of white quiet zone around the inky modules.
    y, x = np.where((card[1050:, 790:] == [0x31, 0x2d, 0x10]).all(axis=-1))
    assert len(x), path
    side = int(x.max()-x.min()+1)
    assert side == y.max()-y.min()+1 and side % 33 == 0, side
    pitch = side // 33
    gap = 4 * pitch
    left, top = int(x.min()) + 790 - gap, int(y.min()) + 1050 - gap
    size = side + 2 * gap
    qr = card[top:top+size, left:left+size]
    assert pitch >= 6 and qr.shape == (size, size, 3)
    assert (qr[:gap] == 255).all() and (qr[-gap:] == 255).all()
    assert (qr[:, :gap] == 255).all() and (qr[:, -gap:] == 255).all()
    save(out / (path.stem + '-qr.png'), qr)

    wanted = TARGET + place
    readouts = {}
    for width in (1200, 720, 600, 480, 390, 320):
        image = card if width == 1200 else cv2.resize(card, (width, width*4//3), interpolation=cv2.INTER_AREA)
        if width == 720:
            save(out / (path.stem + '-thumb.png'), image)
        decoded = {name: getattr(cv2, name)().detectAndDecode(image)[0] for name in CHECKS}
        # Always scan the entire unmodified image. Never use the QR crop for success.
        found = [value for value in decoded.values() if value]
        assert found and all(value == wanted for value in found), (path, width, decoded)
        if width >= 480:
            assert len(found) == 2, (path, width, decoded)
        readouts[width] = [name for name, value in decoded.items() if value]
    print(' ', path.name, '=>', wanted, 'detectors', [len(v) for v in readouts.values()], flush=True)
    return card, {'file': path.name, 'bytes': len(raw), 'target': wanted, 'readouts': readouts}


def still(geo):
    return geo.evaluate("""async el=>{
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const {place,view,x,z,yaw,mpp}=el.dataset;
      const layer=el.querySelector(view==='three'?'[data-geo-land]':'[data-geo-flat]');
      return [place,view,x,z,yaw,mpp,layer.width,layer.height,el.querySelector('[data-geo=scrub]').value];
    }""")


def scenery(geo):
    pixels = geo.locator('.geo-stage').screenshot(scale='css', caret='initial')
    return cv2.imdecode(np.frombuffer(pixels, np.uint8), cv2.IMREAD_COLOR)


def picture_sample(image):
    return image.evaluate("""img=>{
      const c=document.createElement('canvas');
      c.width=img.naturalWidth;c.height=img.naturalHeight;
      const ctx=c.getContext('2d');ctx.drawImage(img,0,0);
      const points=[];
      for(let y=160;y<=1440;y+=160)for(let x=100;x<=1100;x+=100)
        points.push(...ctx.getImageData(x,y,1,1).data.slice(0,3));
      return {url:img.src,w:c.width,h:c.height,points};
    }""")


def layout(dialog):
    return dialog.evaluate("""d=>{
      const r=d.getBoundingClientRect();
      const images=d.querySelector('img').getBoundingClientRect();
      const hint=document.createRange();
      hint.selectNodeContents(d.querySelector('footer span'));
      const visible=e=>e.left>=-1&&e.top>=-1&&e.right<=innerWidth+1&&e.bottom<=innerHeight+1;
      const buttons=[...d.querySelectorAll('button')].map(b=>b.getBoundingClientRect());
      return {inside:visible(r)&&visible(images)&&buttons.every(visible),hintLines:hint.getClientRects().length,
        available:d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1,
        thumb:[Math.round(images.width),Math.round(images.height)],
        sizes:buttons.map(b=>[Math.round(b.width),Math.round(b.height)])};
    }""")


@contextmanager
def visit(browser, args, name):
    w, h, place = VIEWS[name]
    mobile = name != 'desk'
    context = browser.new_context(
        viewport={'width': w, 'height': h}, reduced_motion='reduce', service_workers='block',
        is_mobile=mobile, has_touch=mobile, device_scale_factor=2 if mobile else 1)
    context.add_init_script(PROBE)
    context.set_default_timeout(15000)
    issues = []
    context.on('weberror', lambda error: issues.append(str(error.error)))

    def intercept(route):
        request = route.request
        url = urlsplit(request.url)
        if request.method not in ('GET', 'HEAD') or url.netloc != urlsplit(args.base).netloc:
            issues.append((request.method, url.netloc, url.path))
            return route.abort()
        return route.continue_()

    context.route('**/*', intercept)
    page = context.new_page()
    try:
        page.goto(args.base + PATH + place + '&note=' + MARK + '#' + MARK, wait_until='domcontentloaded')
        # The iframe can finish drawing one frame before the host removes its spinner.
        expect(page.locator('.hub-game-bar')).to_have_attribute('aria-busy', 'false', timeout=35000)
        frame = page.locator('iframe[src*="' + APP + '"]').element_handle(timeout=35000).content_frame()
        geo = frame.locator('#geo')
        expect(geo).to_be_visible(timeout=35000)
        expect(geo.locator('.geo-loading')).to_be_hidden(timeout=35000)
        expect(geo).to_have_attribute('data-view', 'flat' if name == 'flat' else 'three', timeout=35000)
        expect(geo).to_have_attribute('data-place', place)
        if name == 'flat':
            assert frame.evaluate("!document.createElement('canvas').getContext('webgl2')")
        assert MARK not in frame.url
        assert frame.evaluate('HubStorage.userId === null')
        state = frame.evaluate('HubStorage.status')
        assert page.evaluate('key=>localStorage.getItem(key)', APP + '.v1') is None
        yield page, frame, geo
        assert state == frame.evaluate('HubStorage.status')
        assert page.evaluate('key=>localStorage.getItem(key)', APP + '.v1') is None
        assert not issues, issues
        assert frame.evaluate('printProbe.urls.every(url=>printProbe.revoked.includes(url))')
    except Exception:
        if not page.is_closed():
            page.screenshot(path=args.out / (name + '-failure.png'), scale='css', caret='initial')
            print('  browser issues', issues, flush=True)
        raise
    finally:
        context.close()


def exercise(browser, args, name):
    print(name, VIEWS[name], flush=True)
    reports = []
    with visit(browser, args, name) as (page, frame, geo):
        def use(element):
            element.click() if name == 'desk' else element.tap()

        def hit(key):
            use(geo.locator('[data-geo="' + key + '"]'))

        def select(place):
            control = geo.locator('[data-stop="' + place + '"]')
            if control.get_attribute('aria-pressed') != 'true':
                use(control)
            expect(geo).to_have_attribute('data-place', place)
            expect(control).to_have_attribute('aria-pressed', 'true')
            page.wait_for_function('p=>new URL(location.href).searchParams.get("map")===p', arg=place)
            assert all(value is not None for value in still(geo))

        dialog = geo.locator('.geo-post[open]')
        photo = dialog.locator('img')
        download = dialog.locator('[data-geo=download]')

        def close():
            use(dialog.locator('[data-geo=dismiss]'))
            expect(dialog).to_have_count(0)
            expect(geo.locator('.geo-post img')).not_to_have_attribute('src', re.compile('.+'))
            expect(geo).to_be_visible()

        def shoot(place, tag, delayed=False):
            select(place)
            frame.evaluate('printProbe.words=[]')
            before = still(geo)
            initial = scenery(geo)
            expect(geo.locator('[data-geo=photo]')).to_be_enabled()
            hit('photo')
            expect(dialog).to_be_visible()
            expect(photo).to_be_visible(timeout=35000)
            expect(download).to_be_enabled()
            sample = picture_sample(photo)
            assert sample['url'].startswith('blob:') and (sample['w'], sample['h']) == (1200, 1600)
            if delayed:
                frame.evaluate('printProbe.release()')
                assert still(geo) == before
                assert photo.get_attribute('src') == sample['url']
            view = layout(dialog)
            page.screenshot(path=args.out / (tag + '-preview.png'), scale='css', caret='initial')
            assert view['inside'] and view['available'], (tag, view)
            assert min(view['thumb']) >= 115, view
            assert view['hintLines'] == 1 and min(min(pair) for pair in view['sizes']) >= 44, view
            text = frame.evaluate('printProbe.words')
            title = STOPS[place] if place != 'route' else '西李庄村到口头镇'
            assert title in text and any('OpenStreetMap' in word for word in text), text
            assert not any(MARK in word or 'http' in word or '@' in word for word in text), text
            with page.expect_download(timeout=25000) as got:
                use(download)
            file = got.value
            assert file.suggested_filename == '行唐-' + STOPS[place] + '.png'
            assert file.url == sample['url']
            path = args.out / (tag + '.png')
            file.save_as(path)
            card, result = inspect_png(path, place, args.out)
            expected = card[160:1441:160, 100:1101:100, ::-1].flatten().tolist()
            assert sample['points'] == expected, 'preview differs from saved PNG'
            close()
            frame.wait_for_function('url=>printProbe.revoked.includes(url)', arg=sample['url'])
            assert still(geo) == before
            restored = scenery(geo)
            difference = float(cv2.absdiff(initial, restored).mean())
            if difference >= .75:
                save(args.out / (tag + '-before.png'), initial)
                save(args.out / (tag + '-after.png'), restored)
            assert difference < .75, (tag, 'visible scene changed', difference)
            result.update(layout=view, sceneDelta=round(difference, 4))
            reports.append(result)
            return card[310:850, 150:1090].copy()

        def failure(fault):
            before = still(geo)
            initial = scenery(geo)
            frame.evaluate('fault=>{printProbe.fault=fault}', fault)
            hit('photo')
            expect(dialog.locator('[role=status]')).to_contain_text('重试')
            expect(download).to_be_disabled()
            expect(photo).to_be_hidden()
            assert frame.evaluate('printProbe.fault') == ''
            page.screenshot(path=args.out / (name + '-error-' + fault + '.png'), scale='css')
            close()
            assert before == still(geo)
            assert cv2.absdiff(initial, scenery(geo)).mean() < .75

        first_place = VIEWS[name][2]
        first = shoot(first_place, name + '-' + first_place)
        if name == 'desk':
            # The camera and route position must stop advancing under the photo.
            hit('play')
            frame.wait_for_function("Number(document.querySelector('#geo [data-geo=scrub]').value)>60")
            hit('photo')
            expect(photo).to_be_visible(timeout=35000)
            expect(geo.locator('[data-geo=play]')).to_have_attribute('aria-pressed', 'false')
            paused = still(geo)
            close()
            assert still(geo) == paused and float(paused[-1]) > 0
            scenes = [first]
            for spot in ('town', 'lake', 'village'):
                image = shoot(spot, 'desk-' + spot)
                assert all(cv2.absdiff(scene, image).mean() > 5 for scene in scenes)
                scenes.append(image)
            # Keep a failed render private and recover in the same session.
            hit('zoom-in')
            hit('right')
            failure('copy')
            failure('encode')
            again = shoot('village', 'desk-retake')
            assert cv2.absdiff(image, again).mean() > 3
            # Close while the previous PNG is still being encoded. It cannot
            # replace the newly selected stop when the encoder finishes later.
            frame.evaluate("printProbe.fault='hold'")
            hit('photo')
            frame.wait_for_function('typeof printProbe.release==="function"')
            expect(download).to_be_disabled()
            close()
            shoot('town', 'desk-next', delayed=True)
            geo.locator('[data-geo-land]').evaluate("""canvas=>{
              const gl=canvas.getContext('webgl2');
              gl.getExtension('WEBGL_lose_context').loseContext();
            }""")
            expect(geo).to_have_attribute('data-view', 'flat')
            shoot('town', 'desk-lost')
        if name == 'flat':
            hit('zoom-in')
            failure('copy')
            flat = shoot('lake', 'flat-retake')
            assert cv2.absdiff(first, flat).mean() > 3
    return reports


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5173')
    parser.add_argument('--out', type=Path, default=Path('outputs/v7/hometown-print'))
    parser.add_argument('--views', nargs='+', choices=tuple(VIEWS), default=list(VIEWS))
    args = parser.parse_args()
    args.base = args.base.rstrip('/')
    url = urlsplit(args.base)
    if url.scheme not in ('http', 'https') or url.hostname not in ('127.0.0.1', 'localhost', '::1'):
        parser.error('Use the local dev or preview server. Production targets are decoded offline.')
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        results = {}
        for flat in (False, True):
            views = [v for v in args.views if (v == 'flat') == flat]
            if not views:
                continue
            browser = pw.chromium.launch(channel='chrome', args=[
                '--no-proxy-server', '--disable-webgl' if flat else '--enable-unsafe-swiftshader'])
            print('Chrome', browser.version, 'OpenCV', cv2.__version__, flush=True)
            try:
                for name in views:
                    results[name] = exercise(browser, args, name)
                    (args.out / (name + '-results.json')).write_text(
                        json.dumps(results[name], ensure_ascii=False, indent=2), encoding='utf-8')
            finally:
                browser.close()
        print('Verified', sum(map(len, results.values())), 'real prints in', len(results), 'views.')


if __name__ == '__main__':
    main()
