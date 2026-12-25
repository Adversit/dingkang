"""Play a twelve-pick ride, record its real vertical clip and inspect the media offline.

Run with the local Vite --base and optionally --out or --cases. Uses the dependencies
of verify-hometown-film.py and the public game controls. All contexts are guests.
"""
import argparse
import json
from pathlib import Path
import runpy
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ride = runpy.run_path(Path(__file__).with_name('verify-hometown-ride.py'))
atlas = runpy.run_path(Path(__file__).with_name('verify-hometown-film.py'))
VIEWS = {
    'phone': (390, 844), 'desktop': (1360, 780), 'faults': (568, 320),
    'loss': (1090, 728), 'flat': (375, 812), 'silent': (320, 568),
    'still': (375, 667), 'module': (360, 640), 'decode': (412, 840),
}


def run(pw, args, case):
    w, h = VIEWS[case]
    touch = w < 900
    flat = case == 'flat'
    reduced = case == 'still'
    silent = case == 'silent'
    browser = pw.chromium.launch(channel='chrome', args=[
        '--no-proxy-server', '--disable-webgl' if flat else '--enable-unsafe-swiftshader'])
    context = browser.new_context(
        viewport={'width': w, 'height': h}, is_mobile=touch, has_touch=touch,
        service_workers='block', accept_downloads=True, device_scale_factor=2 if touch else 1,
        reduced_motion='reduce' if reduced else 'no-preference')
    context.add_init_script(atlas['PROBE'])
    context.set_default_timeout(10000)
    errors = []

    def intercept(route):
        req = route.request
        url = urlsplit(req.url)
        if req.method not in ('GET', 'HEAD') or url.netloc != urlsplit(args.base).netloc:
            errors.append((req.method, url.netloc, url.path))
            return route.abort()
        if url.path == '/api/hub/session':
            return route.fulfill(json={'authenticated': False, 'userId': None})
        if case == 'module' and url.path.endswith('/ride/film.mjs'):
            return route.abort()
        return route.continue_()

    context.route('**/*', intercept)
    context.on('weberror', lambda e: errors.append(str(e.error)))
    page = context.new_page()
    film = page.locator('#ride .geo-film')
    ticket = page.locator('.ride-receipt canvas')
    secret = atlas['SECRET']
    url = args.base + ride['PATH'] + '&note=' + secret + '#' + secret

    def action(name):
        ride['act'](page, name, touch)

    def fault(code):
        page.evaluate('code=>{filmProbe.fault=code}', code)

    def shot(tag):
        page.screenshot(path=args.out / (case + '-' + tag + '.png'), scale='css')

    def press(action):
        button = film.locator('[data-film="' + action + '"]')
        button.tap() if touch else button.click()

    def phase(name):
        expect(film).to_have_attribute('data-phase', name, timeout=33000 if name == 'ready' else 9500)
        return atlas['layout'](film)

    def failed(message):
        phase('error')
        expect(film.locator('.geo-film-wait')).to_contain_text(message)
        expect(film.locator('[data-film=save]')).to_be_hidden()
        atlas['drained'](page)

    def intact():
        expect(film).to_be_hidden()
        expect(ticket).to_be_visible()
        assert ticket.evaluate('c=>c.toDataURL()') == png
        assert page.locator('#ride').get_attribute('data-score') == '600'
        atlas['drained'](page)
        assert page.url == url
        assert not errors, errors

    def back():
        press('back')
        intact()

    def play():
        for n in range(12):
            ride['choose'](page, n, touch)
        expect(ticket).to_be_visible()
        expect(root).to_have_attribute('data-score', '600')
        expect(root).to_have_attribute('data-metres', '5322')
        ride['verify_layout'](root)

    try:
        page.goto(url, wait_until='domcontentloaded')
        root = ride['rendered'](page, 'paper' if flat else 'three', 'step' if reduced else 'auto')
        if not reduced:
            action('pause')
            page.locator('button[data-pace=step]').click()
            action('go')
        state = context.storage_state()['origins']
        user = page.evaluate('[HubStorage.status,JSON.stringify(sessionStorage)]')
        play()
        shot('ticket')
        png = ticket.evaluate('c=>c.toDataURL()')
        assert page.evaluate('filmProbe.takes.length+filmProbe.audio.length') == 0
        if case == 'module':
            action('film')
            expect(page.locator('.ride-toast')).to_contain_text('短片未加载')
            expect(root.locator('[data-ride=film]')).to_be_enabled()
            intact()
            with page.expect_download() as event:
                action('save')
            assert event.value.suggested_filename.endswith('.png')
            return {'missing': 'film module, score and ticket kept'}
        if case == 'faults':
            for code, message in [('unsupported', '不支持录制'), ('start', '无法启动'), ('draw', '录制未完成')]:
                fault(code)
                action('film')
                failed(message)
                shot(code)
                back()
            fault('held')
            action('film')
            phase('preparing')
            back()
            fault('mp4')
            action('film')
            phase('recording')
            assert page.evaluate("filmProbe.takes.at(-1).mimeType.includes('webm')")
            page.keyboard.press('Escape')
            intact()
            fault('')
            action('film')
            phase('recording')
            back()
            action('film')
            phase('recording')
            page.evaluate("window.dispatchEvent(new Event('blur'))")
            failed('离开页面')
            press('retry')
            phase('recording')
            page.evaluate("""()=>{
              Object.defineProperty(document,'hidden',{value:true,configurable:true});
              document.dispatchEvent(new Event('visibilitychange'));
            }""")
            failed('离开页面')
            page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
            press('retry')
            phase('recording')
            page.evaluate('filmProbe.audio.at(-1).suspend()')
            failed('声音已中断')
            back()
            assert page.evaluate('filmProbe.urls.length') == 0
            return {'faults': ['unsupported', 'start', 'draw', 'held', 'mp4-to-webm', 'escape',
                               'cancel', 'blur', 'hidden', 'audio-suspended']}
        if case == 'loss':
            action('film')
            phase('recording')
            root.locator('.ride-view').evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
            failed('三维画面已中断')
            expect(root).to_have_attribute('data-view', 'paper')
            back()
            action('film')
            phase('recording')
            expect(film.locator('[role=status]')).to_contain_text('平面图')
            page.evaluate("window.dispatchEvent(new Event('pagehide'))")
            intact()
            return {'fallback': 'three to paper, pagehide'}
        if case == 'decode':
            fault('decode')
            action('film')
            phase('recording')
            expect(film).to_have_attribute('data-phase', 'error', timeout=33000)
            failed('无法播放')
            expect(film.locator('[data-film=retry]')).to_have_text('改录 WebM')
            press('retry')
            phase('recording')
            assert page.evaluate("filmProbe.takes.at(-1).mimeType.includes('webm')")
            back()
            return {'fallback': 'prevented corrupt save, retry WebM'}

        if flat:
            fault('webm')
        if silent:
            fault('audio')
        action('film')
        if silent:
            failed('配乐无法启动')
            shot('blocked-audio')
            press('silent')
        active = phase('recording')
        page.wait_for_function("document.querySelector('#ride .geo-film progress').value>1.7")
        shot('active')
        ready = phase('ready')
        expect(film.locator('[data-film=back]')).to_have_text('返回赶集票')
        video = film.locator('video')
        expect(video).to_be_visible()
        width = 720 if touch else 1080
        source = video.evaluate('v=>[v.currentSrc,v.videoWidth,v.videoHeight,v.paused,v.readyState]')
        assert source[0].startswith('blob:') and source[1:4] == [width, width*16//9, True] and source[4] >= 2
        probe = page.evaluate("""()=>{
          const p=filmProbe;
          return {words:[...p.words],urls:p.urls,frames:p.frames,tracks:p.tracks.length,
            inputs:p.inputs.map(e=>e.matches('canvas.ride-view')?'ride':'other')};
        }""")
        assert probe['inputs'] == ['ride'] and probe['frames'] >= 200, probe
        assert probe['tracks'] == (1 if silent else 2)
        words = '\n'.join(probe['words'])
        assert all(s in words for s in ['西李庄村','骑车赶集','口头镇','山前暮色','5.32 公里','S241',
                                        '600 分','公开路网推算','OpenStreetMap','Copernicus','CC BY 4.0','非导航']), words
        assert words.count('的礼篮') == 4, words
        assert ('风过枣林' in words) == (not silent)
        assert not any(s in words for s in [secret, 'http', 'blob:', '@', '取消录制'])
        shot('ready')
        context.set_offline(True)
        video.evaluate('v=>{v.muted=true;return v.play()}')
        page.wait_for_function("document.querySelector('#ride .geo-film video').currentTime>.5")
        video.evaluate('v=>v.pause()')
        if case == 'phone':
            page.set_viewport_size({'width': 844, 'height': 390})
            phase('ready')
            shot('rotated')
            page.set_viewport_size({'width': 390, 'height': 844})
            phase('ready')
        with page.expect_download() as event:
            press('save')
        download = event.value
        suffix = '.webm' if flat else '.mp4'
        assert download.suggested_filename == '行唐-骑车去口头集' + suffix
        assert download.url == source[0]
        path = args.out / (case + suffix)
        download.save_as(path)
        assert probe['urls'] == [[source[0], path.stat().st_size]]
        back()
        with page.expect_download() as event:
            action('save')
        assert event.value.suggested_filename.endswith('.png')
        action('again')
        expect(root).to_have_attribute('data-state', 'choose')
        expect(root).to_have_attribute('data-collected', '0')
        expect(root).to_have_attribute('data-score', '0')
        expect(film).to_be_hidden()
        expect(ticket).to_have_count(0)
        assert not errors and context.storage_state()['origins'] == state, errors
        assert page.evaluate('[HubStorage.status,JSON.stringify(sessionStorage)]') == user
        result = atlas['inspect_recording'](path, width, silent, target=ride['TARGET'], reduced=reduced)
        result.update(active=active, ready=ready, reduced=reduced, view='paper' if flat else 'three')
        return result
    except Exception:
        shot('failure')
        raise
    finally:
        context.close()
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49301')
    parser.add_argument('--out', type=Path, default=Path('outputs/v8/ride-film'))
    parser.add_argument('--cases', nargs='+', choices=VIEWS, default=list(VIEWS))
    args = parser.parse_args()
    args.base = args.base.rstrip('/')
    args.out.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        for case in args.cases:
            print('Checking', case, flush=True)
            report = run(pw, args, case)
            print(json.dumps(report, ensure_ascii=False), flush=True)
            (args.out / (case + '.json')).write_text(
                json.dumps(report, indent=2, ensure_ascii=False) + '\n', encoding='utf-8')


if __name__ == '__main__':
    main()
