"""Verify the public atlas recorder in fresh Chrome sessions, with no real account.

Use --base http://127.0.0.1:5175 --out <folder>. Requires Playwright Python,
Chrome, PyAV, OpenCV and NumPy. The browser records in real time. PyAV only
decodes the actual downloads. The QR target is checked locally, never visited.
"""
import argparse
from contextlib import contextmanager
import json
from pathlib import Path
from urllib.parse import urlsplit

import av
import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

APP = 'xilizhuang-koutou'
LINK = '/?app=' + APP + '&map='
QR = 'https://dingkang.vercel.app' + LINK + 'route'
SECRET = 'VISITOR_TEST_7462'
# Width, height, map entry, touch, hub wrapper.
VIEWS = {
    'desk': (1366, 878, 'route', False, False),
    'phone': (390, 844, 'town', True, True),
    'flat': (375, 812, 'lake', True, True),
    'silent': (320, 568, 'village', True, True),
    'faults': (568, 320, 'village', True, True),
    'loss': (1100, 700, 'route', False, True),
    'partial': (390, 844, 'town', True, False),
    'module': (390, 844, 'town', True, True),
    'decode': (390, 844, 'village', True, True),
    'switch': (390, 844, 'route', True, True),
}

PROBE = """
(() => {
  const p = window.filmProbe = {fault:'', devices:[], audio:[], tracks:[], urls:[], revoked:[],
    words:new Set(), takes:[], inputs:[], copies:[], frames:0, draws:0};
  for(const name of ['getUserMedia','getDisplayMedia']) {
    if(navigator.mediaDevices?.[name]) navigator.mediaDevices[name]=()=>{
      p.devices.push(name);
      return Promise.reject(Error('Unexpected device request'));
    };
  }
  if(navigator.clipboard) navigator.clipboard.writeText=async text=>{p.copies.push(text)};
  const begin=AudioContext.prototype.resume;
  AudioContext.prototype.resume=function(){
    p.audio.push(this);
    if(p.fault==='audio')return Promise.reject(new DOMException('No audio','NotAllowedError'));
    if(p.fault==='held')return new Promise(()=>{});
    return begin.call(this);
  };
  const can=MediaRecorder.isTypeSupported.bind(MediaRecorder);
  MediaRecorder.isTypeSupported=t=>p.fault!=='unsupported'&&(p.fault!=='webm'||t.startsWith('video/webm'))&&can(t);
  const start=MediaRecorder.prototype.start;
  MediaRecorder.prototype.start=function(...args){
    p.tracks.push(...this.stream.getTracks());
    if(p.fault==='start')throw new DOMException('No encoder','NotSupportedError');
    if(p.fault==='mp4'&&this.mimeType.startsWith('video/mp4')){
      throw new DOMException('MP4 rejected','NotSupportedError');
    }
    p.takes.push(this);
    return start.apply(this,args);
  };
  const make=URL.createObjectURL,drop=URL.revokeObjectURL;
  URL.createObjectURL=function(blob){
    const bad=p.fault==='decode'&&blob.type?.startsWith('video/');
    const url=make.call(this,bad?new Blob(['invalid'],{type:'video/mp4'}):blob);
    if(blob.type?.startsWith('video/'))p.urls.push([url,blob.size]);
    return url;
  };
  URL.revokeObjectURL=function(url){
    p.revoked.push(url);
    return drop.call(this,url);
  };
  const text=CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText=function(s,...args){
    if(this.canvas.matches('.geo-film canvas'))p.words.add(s);
    return text.call(this,s,...args);
  };
  const draw=CanvasRenderingContext2D.prototype.drawImage;
  CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
    if(this.canvas.matches('.geo-film canvas')){
      if(p.fault==='draw')throw new DOMException('Drawing failed','SecurityError');
      p.frames++;
      if(!p.inputs.includes(source))p.inputs.push(source);
      p.draws+=Number(source.width===this.canvas.width&&source.height===this.canvas.height);
    }
    return draw.call(this,source,...args);
  };
})();
"""


def inspect_recording(path, width, silent, *, target=QR, reduced=False):
    raw = path.read_bytes()
    webm = path.suffix == '.webm'
    assert raw[:4] == b'\x1aE\xdf\xa3' if webm else raw[4:8] == b'ftyp'
    assert SECRET.encode() not in raw
    marks = [.6, 3.7, 5.5, 8.7, 10.4, 13.5, 14.5, 15.95, 17.8]
    images, times = [], []
    with av.open(str(path)) as media:
        assert len(media.streams.video) == 1 and len(media.streams.audio) == int(not silent)
        v = media.streams.video[0]
        video = v.codec_context.name
        assert video in (('vp9', 'vp8') if webm else ('h264',))
        assert (v.width, v.height) == (width, width*16//9)
        for frame in media.decode(v):
            times.append(frame.time)
            if marks and frame.time >= marks[0]:
                key = marks.pop(0)
                image = frame.to_ndarray(format='bgr24')
                images.append(cv2.resize(image, (405, 720), interpolation=cv2.INTER_AREA))
                assert cv2.imwrite(str(path.with_suffix('.' + str(key) + '.png')), images[-1])
    assert not marks and 18 <= times[-1] < 20 and len(times) >= 190, (len(times), times[-1])
    gaps = np.diff(times)
    assert min(gaps) > 0 and np.percentile(gaps, 95) < .14, np.percentile(gaps, 95)
    # All four shots should show recognisable, changing scenery below the captions.
    delta = []
    for a, b in zip(images[0:8:2], images[1:8:2]):
        assert cv2.cvtColor(a[210:595, 45:-45], cv2.COLOR_BGR2GRAY).std() > 10
        diff = float(cv2.absdiff(a[210:590], b[210:590]).mean())
        if reduced:
            # The final receipt enters during the last take. Check the scenery above it.
            still = float(cv2.absdiff(a[160:340], b[160:340]).mean())
            assert still < 1.5, still
        else:
            assert diff > 2, diff
        delta.append(round(diff, 2))
    if reduced:
        for a, b in zip(images[:6:2], images[2:8:2]):
            assert cv2.absdiff(a[160:510], b[160:510]).mean() > 3
    readers = [cv2.QRCodeDetector(), cv2.QRCodeDetectorAruco()]
    for sample in [image, images[-1]]:
        found = [reader.detectAndDecode(sample)[0] for reader in readers]
        assert target in found and all(code in ('', target) for code in found), found
    result = dict(bytes=len(raw), codec=video, width=width, frames=len(times), duration=round(times[-1], 3),
                  frame95ms=round(np.percentile(gaps, 95)*1000, 2), sceneDelta=delta, qr=target)
    if not silent:
        with av.open(str(path)) as media:
            a = media.streams.audio[0]
            assert a.codec_context.name == ('opus' if webm else 'aac')
            pcm = np.concatenate([f.to_ndarray() for f in media.decode(a)], axis=1).astype(np.float32)
            duration = pcm.shape[1]/a.rate
            assert pcm.shape[0] == 2 and abs(duration-times[-1]) < .45
            rms = np.sqrt((pcm**2).mean())
            peak = np.max(np.abs(pcm))
            assert .025 < rms < .23 and .14 < peak < .99
            assert min(np.sqrt((x**2).mean()) for x in np.array_split(pcm, 8, axis=1)) > .02
            assert np.abs(pcm[0]-pcm[1]).mean() > .003
            result.update(audio=a.codec_context.name, audioSeconds=round(duration, 3), rate=a.rate,
                          rms=round(float(rms), 4), peak=round(float(peak), 4))
    return result


def layout(dialog):
    state = dialog.evaluate("""d=>{
      const inside=e=>e.left>=-1&&e.top>=-1&&e.right<=innerWidth+1&&e.bottom<=innerHeight+1;
      const controls=[...d.querySelectorAll('button:not([hidden])')].map(b=>b.getBoundingClientRect());
      const windowBox=d.querySelector('.geo-film-window').getBoundingClientRect();
      return {inside:[d.getBoundingClientRect(),windowBox,...controls].every(inside),
        fits:d.scrollWidth<=d.clientWidth+1&&d.scrollHeight<=d.clientHeight+1,
        target:controls.every(b=>b.width>=44&&b.height>=44),window:[windowBox.width,windowBox.height]};
    }""")
    assert state['inside'] and state['fits'] and state['target'], state
    return state


def snapshot(geo):
    return geo.evaluate("""async el=>{
      await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
      const {place,view,x,z,mpp,yaw}=el.dataset;
      const layer=el.querySelector(view==='three'?'[data-geo-land]':'[data-geo-flat]');
      return [place,view,x,z,mpp,yaw,layer.width,layer.height,el.querySelector('[data-geo=scrub]').value,
        el.querySelector('[data-geo=music]').getAttribute('aria-pressed'),location.href];
    }""")


def drained(frame):
    frame.wait_for_function("""()=>{
      const p=filmProbe;
      return p.tracks.every(t=>t.readyState==='ended')&&p.audio.every(c=>c.state==='closed')&&
        p.takes.every(t=>t.state==='inactive')&&p.urls.every(([url])=>p.revoked.includes(url));
    }""", timeout=5000)
    assert not frame.evaluate('filmProbe.devices')

@contextmanager
def visit(engine, args, case):
    w, h, place, touch, hub = VIEWS[case]
    launch = ['--no-proxy-server', '--disable-webgl' if case == 'flat' else '--enable-unsafe-swiftshader']
    browser = engine.chromium.launch(channel='chrome', args=launch)
    context = browser.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2 if touch else 1,
                                  service_workers='block', is_mobile=touch, has_touch=touch, accept_downloads=True,
                                  reduced_motion='reduce' if case == 'faults' else 'no-preference')
    context.add_init_script(PROBE)
    context.set_default_timeout(11000)
    errors = []
    context.on('weberror', lambda e: errors.append(str(e.error)))

    def intercept(route):
        req = route.request
        url = urlsplit(req.url)
        if req.method not in ('GET', 'HEAD') or url.netloc != urlsplit(args.base).netloc:
            errors.append((req.method, url.netloc, url.path))
            return route.abort()
        if case == 'partial' and url.path.endswith('/data/cover.png'):
            return route.fulfill(status=503, body='not available')
        if case == 'module' and url.path.endswith('/fair/geo-film.mjs'):
            return route.fulfill(status=503, body='not available')
        return route.continue_()

    context.route('**/*', intercept)
    page = context.new_page()
    try:
        entry = LINK if hub else '/apps/' + APP + '/index.html?map='
        page.goto(args.base + entry + place + '&note=' + SECRET + '#' + SECRET, wait_until='domcontentloaded')
        if hub:
            expect(page.locator('.hub-game-bar')).to_have_attribute('aria-busy', 'false', timeout=35000)
            frame = page.locator('iframe[src*="' + APP + '"]').element_handle(timeout=35000).content_frame()
            assert SECRET not in frame.url and frame.evaluate('HubStorage.userId===null')
        else:
            frame = page.main_frame
        geo = frame.locator('#geo')
        view = 'flat' if case in ('flat', 'partial') else 'three'
        expect(geo).to_have_attribute('data-view', view, timeout=35000)
        expect(geo).to_have_attribute('data-place', place)
        if case == 'flat':
            assert frame.evaluate("!document.createElement('canvas').getContext('webgl2')")
        user = frame.evaluate('[HubStorage.status,JSON.stringify(sessionStorage)]')
        stores = context.storage_state()['origins']
        assert 'xilizhuang-koutou.v1' not in json.dumps(stores)
        yield page, frame, geo, touch
        drained(frame)
        assert not errors, errors
        assert frame.evaluate('[HubStorage.status,JSON.stringify(sessionStorage)]') == user
        assert context.storage_state()['origins'] == stores
    except Exception:
        page.screenshot(path=args.out / (case + '-failure.png'), scale='css')
        raise
    finally:
        context.close()
        browser.close()


def run(engine, args, case):
    with visit(engine, args, case) as (page, frame, geo, touch):
        def click(action):
            if action.startswith('film:'):
                element = geo.locator('[data-film="' + action.split(':')[1] + '"]')
            else:
                element = geo.locator('[data-geo="' + action + '"]')
            element.tap() if touch else element.click()

        def fault(code):
            frame.evaluate('code=>{filmProbe.fault=code}', code)

        def shot(name):
            page.screenshot(path=args.out / (case + '-' + name + '.png'), scale='css')

        def phase(name):
            expect(film).to_have_attribute('data-phase', name, timeout=33000 if name == 'ready' else 9000)
            return layout(film)

        def failed(text):
            phase('error')
            expect(film.locator('.geo-film-wait')).to_contain_text(text)
            expect(film.locator('[data-film=save]')).to_be_hidden()
            drained(frame)

        def back():
            click('film:back')
            expect(film).to_be_hidden()
            expect(post).to_be_visible()
            assert photo.get_attribute('src') == png
            drained(frame)

        def close():
            post.locator('[data-geo=dismiss]').click()
            expect(post).to_be_hidden()
            frame.wait_for_function('url=>filmProbe.revoked.includes(url)', arg=png)
            expect(geo).to_be_visible()

        post = geo.locator('.geo-post[open]')
        photo = post.locator('img')
        film = geo.locator('.geo-film')
        if case == 'desk':
            geo.locator('[data-geo=scrub]').fill('2473')
            click('left')
            click('zoom-in')
        if case == 'switch':
            click('music')
            expect(geo.locator('[data-geo=music]')).to_have_attribute('aria-pressed', 'true')
            click('play')
            frame.wait_for_function("Number(document.querySelector('[data-geo=scrub]').value)>122")
        sound = frame.evaluate('filmProbe.audio.length')
        before = snapshot(geo)
        address = page.url
        click('photo')
        expect(photo).to_be_visible(timeout=25000)
        png = photo.get_attribute('src')
        assert png.startswith('blob:')
        assert frame.evaluate('filmProbe.audio.length+filmProbe.takes.length') == sound
        if case == 'module':
            expect(post.locator('[data-geo=film]')).to_be_disabled()
            expect(post.locator('footer')).to_contain_text('短片未载入')
            with page.expect_download() as download:
                click('download')
            assert download.value.url == png
            shot('unavailable')
            close()
            return {'missing': 'film, kept PNG'}
        expect(post.locator('[data-geo=film]')).to_be_enabled()
        shot('post')
        if case == 'switch':
            expect(geo.locator('[data-geo=play]')).to_have_attribute('aria-pressed', 'false')
            stopped = snapshot(geo)
            click('film')
            phase('recording')
            page.locator('.hub-module-launcher').tap()
            phase('error')
            page.keyboard.press('Escape')
            expect(film.locator('.geo-film-wait')).to_contain_text('离开页面')
            frame.wait_for_function("""()=>filmProbe.tracks.every(t=>t.readyState==='ended')
                &&filmProbe.audio.at(-1).state==='closed'""")
            assert frame.evaluate("filmProbe.audio[0].state!=='closed'")
            click('film:back')
            close()
            assert snapshot(geo) == stopped and int(stopped[8]) > 122
            click('play')
            frame.wait_for_function("m=>Number(document.querySelector('[data-geo=scrub]').value)>m+40",
                                    arg=int(stopped[8]))
            click('exit')
            expect(geo).to_be_hidden()
            return {'music': 'paused, interrupted, resumed and released', 'metres': stopped[8]}
        if case == 'faults':
            for code, reason in [('unsupported', '不支持录制'), ('start', '无法启动'), ('draw', '录制未完成')]:
                fault(code)
                click('film')
                failed(reason)
                if code == 'start':
                    click('film:silent')
                    failed('无法启动视频编码')
                shot(code)
                back()
            fault('held')
            click('film')
            phase('preparing')
            back()
            fault('mp4')
            click('film')
            phase('recording')
            assert frame.evaluate("filmProbe.takes.at(-1).mimeType.includes('webm')")
            shot('wide')
            page.keyboard.press('Escape')
            expect(film).to_be_hidden()
            expect(post).to_be_visible()
            drained(frame)
            fault('')
            click('film')
            phase('recording')
            back()
            click('film')
            phase('recording')
            frame.evaluate("window.dispatchEvent(new Event('blur'))")
            failed('离开页面')
            click('film:retry')
            phase('recording')
            frame.evaluate("""()=>{
              Object.defineProperty(document,'hidden',{value:true,configurable:true});
              document.dispatchEvent(new Event('visibilitychange'));
            }""")
            failed('离开页面')
            frame.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
            click('film:retry')
            phase('recording')
            frame.evaluate('filmProbe.audio.at(-1).suspend()')
            failed('声音已中断')
            click('film:retry')
            phase('recording')
            frame.evaluate('filmProbe.takes.at(-1).stop()')
            failed('没有完成')
            back()
            assert frame.evaluate('filmProbe.urls.length') == 0
            close()
            assert snapshot(geo) == before
            return {'faults': ['unsupported', 'start', 'draw', 'held', 'mp4-to-webm', 'escape',
                               'cancel', 'blur', 'hidden', 'audio-suspended', 'recorder-ended']}
        if case == 'loss':
            click('film')
            phase('recording')
            geo.locator('[data-geo-land]').evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
            failed('三维画面已中断')
            expect(geo).to_have_attribute('data-view', 'flat')
            back()
            click('film')
            phase('recording')
            expect(film.locator('[role=status]')).to_contain_text('平面图')
            frame.evaluate("window.dispatchEvent(new Event('pagehide'))")
            expect(film).to_be_hidden()
            drained(frame)
            close()
            return {'fallback': 'three to flat, pagehide'}
        if case == 'partial':
            click('film')
            phase('recording')
            expect(film.locator('[role=status]')).to_contain_text('缺少地表')
            shot('incomplete')
            assert frame.evaluate("filmProbe.words.has('图层不全 · 详见地图')")
            back()
            close()
            return {'missing': 'cover'}
        if case == 'decode':
            fault('decode')
            click('film')
            phase('recording')
            expect(film).to_have_attribute('data-phase', 'error', timeout=32000)
            failed('无法播放')
            expect(film.locator('[data-film=retry]')).to_have_text('改录 WebM')
            click('film:retry')
            phase('recording')
            assert frame.evaluate("filmProbe.takes.at(-1).mimeType.includes('webm')")
            back()
            close()
            return {'corrupt': 'never saved, retry WebM'}
        if case == 'flat':
            fault('webm')
        if case == 'silent':
            fault('audio')
        click('film')
        if case == 'silent':
            failed('配乐无法启动')
            shot('sound-denied')
            click('film:silent')
        active = phase('recording')
        frame.wait_for_function("document.querySelector('.geo-film progress').value>1.3")
        shot('active')
        ready = phase('ready')
        video = film.locator('video')
        expect(video).to_be_visible()
        short = case != 'desk'
        width, height = (720, 1280) if short else (1080, 1920)
        source = video.evaluate('v=>[v.currentSrc,v.videoWidth,v.videoHeight,v.paused,v.readyState]')
        assert source[0].startswith('blob:') and source[1:4] == [width, height, True] and source[4] >= 2
        probe = frame.evaluate("""()=>{
          const p=filmProbe;
          return {words:[...p.words],urls:p.urls,frames:p.frames,draws:p.draws,tracks:p.tracks.length,
            inputs:p.inputs.map(e=>e.matches('[data-geo-land]')?'land':e.matches('[data-geo-flat]')?'flat':'other')};
        }""")
        assert probe['inputs'] == (['flat'] if case == 'flat' else ['land'])
        assert probe['draws'] == probe['frames'] and probe['frames'] >= 200, probe
        assert probe['tracks'] == (1 if case == 'silent' else 2)
        words = '\n'.join(probe['words'])
        assert all(s in words for s in ['西李庄村','口头镇','口头水库','5.32 公里','公开路网推算','OpenStreetMap','Copernicus','CC BY 4.0','非导航'])
        assert ('风过枣林' in words) == (case != 'silent')
        assert not any(s in words for s in [SECRET, 'http', 'blob:', '@', '取消录制'])
        shot('ready')
        video.evaluate('v=>{v.muted=true;return v.play()}')
        frame.wait_for_function("document.querySelector('.geo-film video').currentTime>.34")
        video.evaluate('v=>v.pause()')
        if case == 'phone':
            page.set_viewport_size({'width': 844, 'height': 390})
            phase('ready')
            shot('rotated')
            page.set_viewport_size({'width': 390, 'height': 844})
            phase('ready')
        with page.expect_download() as event:
            click('film:save')
        download = event.value
        suffix = '.webm' if case == 'flat' else '.mp4'
        assert download.suggested_filename == '行唐-西李庄村到口头镇' + suffix
        assert download.url == source[0]
        path = args.out / (case + suffix)
        download.save_as(path)
        assert probe['urls'] == [[source[0], path.stat().st_size]]
        back()
        with page.expect_download() as event:
            click('download')
        assert event.value.url == png and event.value.suggested_filename.endswith('.png')
        close()
        after = snapshot(geo)
        assert before == after and page.url == address, [before, after]
        click('copy')
        frame.wait_for_function('filmProbe.copies.length>0')
        assert frame.evaluate('filmProbe.copies.at(-1)') == args.base + LINK + before[0]
        result = inspect_recording(path, width, case == 'silent')
        result.update(active=active, ready=ready, place=before[0], metres=before[8])
        return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5175')
    parser.add_argument('--out', type=Path, default=Path('outputs/v7/film'))
    parser.add_argument('--cases', nargs='+', choices=VIEWS, default=list(VIEWS))
    args = parser.parse_args()
    args.base = args.base.rstrip('/')
    args.out.mkdir(exist_ok=True, parents=True)
    report = {}
    with sync_playwright() as engine:
        for case in args.cases:
            print('Checking', case, flush=True)
            report[case] = run(engine, args, case)
            print(json.dumps(report[case], ensure_ascii=False), flush=True)
            (args.out / 'film-report.json').write_text(
                json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')


if __name__ == '__main__':
    main()
