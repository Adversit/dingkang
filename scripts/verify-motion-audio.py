"""Guest UI regression for Motion Studio sound, actual downloads and decoded media."""
from argparse import ArgumentParser
import base64
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import time
import wave

from PIL import Image
from playwright.sync_api import expect, sync_playwright

SCENES = {'paper': '纸上太行', 'harbor': '一封信入港', 'launch': '点亮新作', 'showcase': '浮光展台', 'gift': '山礼开盒'}
parser = ArgumentParser(description=__doc__)
parser.add_argument('--base', required=True)
parser.add_argument('--out', required=True, type=Path)
parser.add_argument('--channel', default='chrome')
parser.add_argument('--ffprobe', default=os.getenv('FFPROBE') or shutil.which('ffprobe'))
parser.add_argument('--widths', type=int, choices=[390, 1440], nargs='+', default=[390, 1440])
parser.add_argument('--parts', choices=[*SCENES, 'interrupt', 'fallback'], nargs='+',
                    default=['launch', 'paper', 'harbor', 'showcase', 'gift', 'interrupt', 'fallback'])
args = parser.parse_args()
if not args.ffprobe and any(part != 'interrupt' for part in args.parts):
    parser.error('Set FFPROBE or use --ffprobe to specify the installed ffprobe executable')
out = args.out
out.mkdir(exist_ok=True, parents=True)
url = args.base.rstrip('/') + '/?space=play#motion-studio'

# Observe the real detached audio elements. Play, pause and object URL release stay native.
WATCH = """
(() => {
  const played=[], revoked=new Set();
  const play=HTMLMediaElement.prototype.play, revoke=URL.revokeObjectURL;
  HTMLMediaElement.prototype.play=function(...a){
    if(this instanceof HTMLAudioElement && this.src.startsWith('blob:'))played.push(this);
    return play.apply(this,a);
  };
  URL.revokeObjectURL=function(src){revoked.add(src);return revoke.call(this,src)};
  window.studioCheck=()=>{
    const audio=played.at(-1);
    return {count:played.length,active:played.filter(a=>!a.paused&&!a.ended).length,
      liveURLs:played.filter(a=>!revoked.has(a.src)).length,
      position:audio?.currentTime,duration:audio?.duration,
      timeline:Number(document.querySelector('#motion-studio input[type=range]')?.value)};
  };
  window.captureMusic=async()=>window.previewMusic=await (await fetch(played.at(-1).src)).blob();
})();
"""

# Both inputs are downloaded files, not a call to the application's renderer or codec.
DECODE = """
async (el, sound) => {
  const [movie,wav]=el.files, v=document.createElement('video');
  v.muted=true; v.playsInline=true; v.preload='auto';
  const src=URL.createObjectURL(movie), c=document.createElement('canvas');
  const ctx=c.getContext('2d',{willReadFrequently:true});
  function wait(event, action){
    return new Promise((resolve,reject)=>{
      v.onerror=()=>reject(Error(v.error?.message||'video read failed'));
      v.addEventListener(event,resolve,{once:true});
      action();
    });
  }
  try{
    await wait('loadeddata',()=>v.src=src);
    const meta={width:v.videoWidth,height:v.videoHeight,duration:v.duration,frames:[]};
    c.width=v.videoWidth;c.height=v.videoHeight;
    for(const t of [.02,3.8,5.2,7.96]){
      await wait('seeked',()=>v.currentTime=t);
      ctx.drawImage(v,0,0);
      const pixels=ctx.getImageData(0,0,c.width,c.height).data;
      let sum=0,peak=0;
      for(let i=0;i<pixels.length;i+=148){
        const l=pixels[i]+pixels[i+1]+pixels[i+2];
        sum+=l;peak=Math.max(peak,l);
      }
      meta.frames.push({t,sum,peak});
    }
    meta.png=c.toDataURL('image/png').split(',')[1];
    if(sound){
      const ac=new AudioContext({sampleRate:48000});
      try{
        const decoded=await ac.decodeAudioData(await movie.arrayBuffer());
        const ref=await ac.decodeAudioData(await wav.arrayBuffer());
        const a=decoded.getChannelData(0),b=ref.getChannelData(0);
        let aa=0,bb=0,ab=0;
        for(let i=0;i<a.length;i++){
          aa+=a[i]*a[i];bb+=b[i]*b[i];ab+=a[i]*b[i];
        }
        const preview=new Uint8Array(await window.previewMusic.arrayBuffer());
        const saved=new Uint8Array(await wav.arrayBuffer());
        meta.audio={rate:decoded.sampleRate,channels:decoded.numberOfChannels,
          duration:decoded.duration, samples:a.length,rms:Math.sqrt(aa/a.length),
          correlation:ab/Math.sqrt(aa*bb),
          samePreview:preview.length===saved.length&&saved.every((v,i)=>v===preview[i])};
      }finally{await ac.close()}
    }
    return meta;
  }finally{v.removeAttribute('src');v.load();URL.revokeObjectURL(src)}
}
"""


def probe(path):
    fields = ('stream=codec_type,codec_name,channels,sample_rate,width,height,'
              'start_time,duration,avg_frame_rate,nb_frames,nb_read_packets')
    result = subprocess.run([args.ffprobe, '-v', 'error', '-count_packets', '-show_entries', fields,
                             '-of', 'json', str(path)], check=True, capture_output=True, encoding='utf8')
    assert not result.stderr, result.stderr
    return json.loads(result.stdout)['streams']


def video_check(page, path, wav, portrait):
    tracks = probe(path)
    assert [s['codec_type'] for s in tracks] == (['video', 'audio'] if wav else ['video']), tracks
    assert all(abs(float(s['duration']) - 8) < .001 and float(s['start_time']) == 0 for s in tracks), tracks
    v = tracks[0]
    assert v['codec_name'] == 'h264' and v['avg_frame_rate'] == '30/1' and v['nb_frames'] == v['nb_read_packets'] == '240', v
    size = [720, 1280] if portrait else [1280, 720]
    assert [v['width'], v['height']] == size
    if wav:
        a = tracks[1]
        assert a['codec_name'] == 'aac' and a['sample_rate'] == '48000' and a['channels'] == 1, a
        assert a['nb_frames'] == a['nb_read_packets'] == '375', a
    field = page.evaluate_handle("()=>{let i=document.createElement('input');i.type='file';i.multiple=true;return i}")
    field.as_element().set_input_files([path, wav] if wav else [path])
    details = field.evaluate(DECODE, bool(wav))
    field.dispose()
    path.with_suffix('.png').write_bytes(base64.b64decode(details.pop('png')))
    assert [details['width'], details['height']] == size and abs(details['duration'] - 8) < .001
    assert len({f['sum'] for f in details['frames']}) >= 3 and details['frames'][-1]['peak'] > 300
    if wav:
        a = details['audio']
        assert a['samePreview'] and a['correlation'] > .9 and a['rms'] > .015, a
        assert a['samples'] == 384000 and a['channels'] == 1 and a['rate'] == 48000, a
    return {'tracks': tracks, 'decode': details}


def wav_check(path):
    with wave.open(str(path), 'rb') as f:
        assert (f.getframerate(), f.getnchannels(), f.getsampwidth(), f.getnframes()) == (48000, 1, 2, 384000)
    return {'sha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'tracks': probe(path)}


def gif_check(path, portrait):
    frames, ms = set(), 0
    with Image.open(path) as im:
        assert im.size == ((243, 432) if portrait else (432, 243)), im.size
        for n in range(im.n_frames):
            im.seek(n)
            frame = im.convert('RGB')
            frames.add(hashlib.sha256(frame.tobytes()).digest())
            ms += im.info['duration']
            if n in (0, 50, im.n_frames - 1):
                suffix = {0: '-gif-start', 50: '-gif-core'}.get(n, '-gif')
                frame.save(path.with_name(path.stem + suffix + '.png'))
        assert im.n_frames == 80 and ms == 8000 and len(frames) > 45, (ms, len(frames))
        return {'dimensions': im.size, 'frames': im.n_frames, 'duration_ms': ms, 'different': len(frames)}


def background_check(browser, width, page):
    # Playwright keeps managed pages focused. An isolated Chrome context without
    # focus emulation lets switching tabs fire trusted visibilitychange events.
    session = browser.new_browser_cdp_session()
    send = session.send
    context = send('Target.createBrowserContext')['browserContextId']
    tab = {'url': 'about:blank', 'browserContextId': context}
    first = send('Target.createTarget', tab)['targetId']
    target = send('Target.attachToTarget', {'targetId': first})['sessionId']
    replies, downloads = {}, []

    def receive(event):
        data = json.loads(event['message'])
        if 'id' in data:
            replies[data['id']] = data

    session.on('Target.receivedMessageFromTarget', receive)
    session.on('Browser.downloadWillBegin', lambda event: downloads.append(event['suggestedFilename']))

    def command(method, **params):
        # Commands to this tab are sequential. Wait for its reply, not just the browser's receipt.
        message = json.dumps({'id': 1, 'method': method, 'params': params})
        send('Target.sendMessageToTarget', {'sessionId': target, 'message': message})
        deadline = time.monotonic() + 10
        while 1 not in replies:
            assert time.monotonic() < deadline, method
            page.wait_for_timeout(10)
        reply = replies.pop(1)
        assert 'result' in reply, reply
        return reply['result']

    def js(expression):
        result = command('Runtime.evaluate', expression=expression, returnByValue=True)
        assert 'exceptionDetails' not in result, result
        return result['result'].get('value')

    def wait(condition):
        deadline = time.monotonic() + 40
        while not js(condition):
            assert time.monotonic() < deadline, condition
            time.sleep(.08)

    def press(label):
        js(f"studioButton('{label}').scrollIntoView({{block:'center',behavior:'instant'}})")
        time.sleep(.15)
        point = js(f"""(()=>{{
          const r=studioButton('{label}').getBoundingClientRect();
          return {{x:r.left+r.width/2,y:r.top+r.height/2}};
        }})()""")
        if width == 390:
            command('Input.dispatchTouchEvent', type='touchStart', touchPoints=[point])
            command('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[])
        else:
            for kind in ['mousePressed', 'mouseReleased']:
                command('Input.dispatchMouseEvent', type=kind, button='left', clickCount=1, **point)

    def switch():
        other = send('Target.createTarget', tab)['targetId']
        send('Target.activateTarget', {'targetId': other})
        wait('document.hidden')
        send('Target.activateTarget', {'targetId': first})
        wait('!document.hidden')
        send('Target.closeTarget', {'targetId': other})
        time.sleep(.25)
        state = js('studioCheck()')
        assert not state['active'] and not state['liveURLs'], state
        return state

    try:
        send('Browser.setDownloadBehavior', {'behavior': 'allowAndName', 'downloadPath': str(out.resolve()),
                                            'browserContextId': context, 'eventsEnabled': True})
        command('Emulation.setDeviceMetricsOverride', width=width, height=844 if width == 390 else 960,
                deviceScaleFactor=1, mobile=width == 390)
        if width == 390:
            command('Emulation.setTouchEmulationEnabled', enabled=True)
        command('Page.navigate', url=url)
        wait("""document.querySelector('#motion-studio button[aria-label="播放短片"]:enabled')!=null""")
        js(WATCH)
        js("""window.events=[];
          window.addEventListener('visibilitychange',e=>events.push([e.isTrusted,document.visibilityState]));
          window.studioButton=label=>Array.from(document.querySelectorAll('#motion-studio button'))
            .find(b=>b.ariaLabel===label || b.innerText.trim()===label);""")
        press('播放短片')
        wait('studioCheck().active===1 && studioCheck().position>.35')
        playing = js('studioCheck()')
        hidden = switch()
        wait("!!studioButton('播放短片')")
        press('导出短片')
        wait("!!document.querySelector('#motion-studio progress')")
        cancelled = switch()
        wait("!document.querySelector('#motion-studio progress')")
        notice = js("document.querySelector('#motion-studio [role=status]').innerText")
        events = js('events')
        assert events == [[True, 'hidden'], [True, 'visible']] * 2, events
        assert '已取消' in notice and not downloads, (notice, downloads)
        return {'events': events, 'playing': playing, 'afterHide': hidden, 'cancelled': cancelled,
                'message': notice, 'downloads': downloads}
    finally:
        send('Target.disposeBrowserContext', {'browserContextId': context})
        session.detach()


def check(browser, width, part):
    mobile = width == 390
    layout = 'portrait' if mobile else 'wide'
    name = part + '-' + layout
    context = browser.new_context(viewport={'width': width, 'height': 844 if mobile else 960},
                                  is_mobile=mobile, has_touch=mobile, accept_downloads=True, locale='zh-CN')
    context.add_init_script(WATCH)
    if part == 'fallback':
        context.add_init_script("Object.defineProperty(window,'AudioEncoder',{value:undefined,configurable:true})")
    page = context.new_page()
    page.set_default_timeout(35000)
    errors, downloads = [], []
    page.on('pageerror', lambda error: errors.append(str(error)[:150]))
    page.on('download', lambda dl: downloads.append(dl.suggested_filename))
    page.on('console', lambda msg: print('console', msg.text[:180], flush=True) if msg.type == 'error' else None)
    section = page.locator('#motion-studio')
    canvas = section.locator('canvas')
    status = section.locator('[role=status]')
    timeline = section.locator('input[type=range]')
    record = {'url': url, 'width': width, 'browser': browser.version, 'part': part,
              'downloads': downloads, 'errors': errors, 'files': {}}

    def button(label):
        return section.get_by_role('button', name=label, exact=True)

    def click(label):
        item = button(label)
        item.tap() if mobile else item.click()

    def shot(label, element):
        element.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
        page.wait_for_timeout(160)
        page.screenshot(path=out / (name + '-' + label + '.png'))

    def choose(which):
        click(SCENES[which])
        expect(button(SCENES[which])).to_have_attribute('aria-pressed', 'true')
        expect(canvas).to_be_visible(timeout=40000)
        expect(button('播放短片')).to_be_enabled()
        expect(timeline).to_have_value('8')

    def stopped():
        page.wait_for_function('()=>studioCheck().active===0 && studioCheck().liveURLs===0')
        return page.evaluate('studioCheck()')

    def start():
        click('播放短片')
        expect(button('暂停短片')).to_be_visible()

    def audition():
        start()
        page.wait_for_function('()=>studioCheck().active===1 && studioCheck().position>.48')
        page.evaluate('async()=>{await captureMusic()}')
        state = page.evaluate('studioCheck()')
        assert abs(state['duration'] - 8) < .001 and abs(state['position'] - state['timeline']) < .4, state
        click('暂停短片')
        paused = stopped()
        start()
        page.wait_for_function('prior=>studioCheck().active===1 && studioCheck().position>prior+.2',
                               arg=paused['timeline'])
        resumed = page.evaluate('studioCheck()')
        click('暂停短片')
        stopped()
        record['audition'] = {'sample': state, 'pause': paused, 'resume': resumed}
        timeline.press('End')
        expect(timeline).to_have_value('8')

    def download(label, extension, stem=name):
        started = time.monotonic()
        with page.expect_download(timeout=180000) as event:
            click(label)
        dl = event.value
        assert dl.failure() is None and dl.suggested_filename.endswith('.' + extension), dl.suggested_filename
        path = out / (stem + '.' + extension)
        dl.save_as(path)
        expect(button('导出短片')).to_be_enabled()
        assert path.stat().st_size > (0 if extension == 'json' else 1000)
        record['files'][path.name] = {'bytes': path.stat().st_size, 'download': dl.suggested_filename,
                                      'seconds': round(time.monotonic() - started, 2)}
        print('saved', path, path.stat().st_size, flush=True)
        return path

    def interruptions():
        start()
        page.wait_for_function('()=>studioCheck().position>.35')
        click('配乐')
        record['toggleOff'] = stopped()
        click('配乐')
        page.wait_for_function('()=>studioCheck().active===1 && studioCheck().position>.55')
        record['toggleOn'] = page.evaluate('studioCheck()')
        choose('harbor')
        record['afterScene'] = stopped()
        start()
        page.wait_for_function('()=>studioCheck().active===1 && studioCheck().position>.3')
        click('导出短片')
        click('取消')
        expect(status).to_contain_text('已取消')
        expect(button('导出短片')).to_be_enabled()
        record['cancel'] = stopped()
        page.wait_for_timeout(400)
        assert not downloads, downloads
        draft = download('保存草稿', 'json', name + '-draft')
        assert json.loads(draft.read_text(encoding='utf8'))['clip']['template'] == 'harbor'
        choose('paper')
        start()
        page.wait_for_function('()=>studioCheck().active===1 && studioCheck().position>.35')
        with page.expect_file_chooser() as chooser:
            click('打开草稿')
        chooser.value.set_files(draft)
        expect(status).to_contain_text('草稿已打开')
        expect(button(SCENES['harbor'])).to_have_attribute('aria-pressed', 'true')
        record['afterProject'] = stopped()
        start()
        page.wait_for_function('()=>studioCheck().active===1 && studioCheck().position>.35')
        click('撤销打开')
        expect(button(SCENES['paper'])).to_have_attribute('aria-pressed', 'true')
        record['afterUndo'] = stopped()
        choose('launch')
        start()
        page.wait_for_function('()=>studioCheck().active===1 && studioCheck().position>.1')
        before = time.monotonic()
        samples = []
        while time.monotonic() - before < 16:
            current = page.evaluate('studioCheck()')
            if not current['active']:
                break
            samples.append(current)
            page.wait_for_timeout(480)
        expect(button('播放短片')).to_be_visible(timeout=5000)
        expect(timeline).to_have_value('8')
        record['naturalEnd'] = stopped()
        record['clockSamples'] = [[s['position'], s['timeline']] for s in samples]
        assert len(samples) >= 5 and samples[-1]['position'] > 6, samples
        record['maxClockGap'] = max(abs(s['position'] - s['timeline']) for s in samples)
        assert record['maxClockGap'] < .4, record['clockSamples']
        start()
        page.wait_for_function('()=>studioCheck().active===1 && studioCheck().position>.3')
        page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
        expect(button('播放短片')).to_be_visible()
        record['offscreen'] = stopped()
        record['background'] = background_check(browser, width, page)
        assert len(downloads) == 1 and downloads[0].endswith('.json'), downloads

    try:
        print('start', name, flush=True)
        page.goto(url, wait_until='domcontentloaded', timeout=90000)
        expect(canvas).to_be_visible(timeout=50000)
        expect(button('配乐')).to_have_attribute('aria-pressed', 'true')
        page.evaluate('document.fonts.ready')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert section.evaluate('el=>el.scrollWidth<=el.clientWidth+2')
        if part == 'interrupt':
            interruptions()
        else:
            choose(part if part in SCENES else 'launch')
            click('竖屏 9∶16' if mobile else '横屏 16∶9')
            expect(canvas).to_have_attribute('height', '960' if mobile else '540')
            if part == 'launch':
                section.get_by_label('片名', exact=True).fill('星屿工作室')
                section.get_by_label('落款', exact=True).fill('新作发布')
                click('湖蓝')
                expect(section.get_by_label('片名', exact=True)).to_have_value('星屿工作室')
                expect(section.get_by_label('落款', exact=True)).to_have_value('新作发布')
            shot('editor', canvas)
            audition()
            song = download('另存配乐', 'wav')
            record['wav'] = wav_check(song)
            if part == 'fallback':
                warning = section.locator('#studio-video-note')
                expect(warning).to_contain_text('静音')
                expect(warning).to_contain_text('另存配乐')
                expect(button('导出短片')).to_have_attribute('aria-describedby','studio-video-note')
                record['beforeExport'] = warning.inner_text()
                shot('before', warning)
            movie = download('导出短片', 'mp4')
            record['message'] = status.inner_text()
            assert downloads[-1].endswith('-静音.mp4') == (part == 'fallback'), downloads[-1]
            if part == 'fallback':
                assert '静音' in record['message'] and '另存配乐' in record['message'], record['message']
                record['noticeBeforeScroll'] = status.evaluate("""el=>{
                  const r=el.getBoundingClientRect(),bar=document.querySelector('.hub-topbar');
                  return {top:r.top,bottom:r.bottom,height:innerHeight,
                          visible:r.top>=(bar?.getBoundingClientRect().bottom||0) && r.bottom<=innerHeight};
                }""")
                page.screenshot(path=out / (name + '-result.png'))
                assert record['noticeBeforeScroll']['visible'], record['noticeBeforeScroll']
                shot('notice', status)
                record['silent'] = video_check(page, movie, None, mobile)
            else:
                assert '已包含原声' in record['message'], record['message']
                record['music'] = video_check(page, movie, song, mobile)
                print('decoded', name, record['music']['decode']['audio'], flush=True)
            if part == 'launch':
                gif = download('GIF', 'gif')
                record['gif'] = gif_check(gif, mobile)
                click('配乐')
                expect(button('配乐')).to_have_attribute('aria-pressed', 'false')
                start()
                page.wait_for_function('()=>studioCheck().timeline>.25 && studioCheck().timeline<8')
                click('暂停短片')
                record['mutedPlayback'] = stopped()
                expect(section.locator('#studio-video-note')).to_contain_text('静音')
                silent = download('导出短片', 'mp4', name + '-silent')
                assert downloads[-1].endswith('-静音.mp4'), downloads[-1]
                record['silentMessage'] = status.inner_text()
                assert '静音' in record['silentMessage']
                record['silent'] = video_check(page, silent, None, mobile)
        if part != 'interrupt':
            record['last'] = stopped()
        assert not errors, errors
        record['ok'] = True
        print('PASS', name, flush=True)
    except Exception as exc:
        record.update(ok=False, failure=str(exc)[:750])
        page.screenshot(path=out / (name + '-error.png'), timeout=8000)
        raise
    finally:
        (out / (name + '.json')).write_text(json.dumps(record, indent=2, ensure_ascii=False), encoding='utf8')
        context.close()


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=args.channel, args=['--no-proxy-server', '--enable-unsafe-swiftshader'])
    try:
        for width in args.widths:
            for part in args.parts:
                check(browser, width, part)
    finally:
        browser.close()
