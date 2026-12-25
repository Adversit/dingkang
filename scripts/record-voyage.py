"""Record an actual local voyage and its own Web Audio mix into a vertical phone clip."""
import argparse
import asyncio
import base64
import bisect
import hashlib
import json
import subprocess
import time
import wave
from pathlib import Path
from urllib.parse import urlsplit

import av
import imageio_ffmpeg
import numpy as np
import qrcode
from playwright.async_api import async_playwright, expect

QUERY = '/?space=play&app=mistbound-letters&style=night-harbor'
PUBLIC = 'https://dingkang.vercel.app'+QUERY
DPR, FPS = 8 / 3, 30
A, B, C, D = (60, 350), (300, 70), (60, 70), (300, 350)
FIRST = [[A, (120, 350), (120, 130), (300, 130), B],
         [B, (300, 130), (60, 130), C], [C, (120, 70), (120, 290), (300, 290), D]]
# Cubic stroke control points in chart coordinates, one continuous gesture per letter.
BAY = [
    (3.55, [A, (62, 309), (89, 264), (120, 245), (151, 229), (172, 267), (218, 269),
            (261, 271), (292, 283), D]),
    (4.10, [D, (233, 352), (239, 287), (237, 214), (235, 151), (173, 147), (187, 110),
            (194, 88), (237, 110), B]),
    (3.44, [B, (302, 110), (264, 155), (235, 167), (210, 178), (190, 139), (149, 132),
            (104, 124), (68, 142), C]),
]

# Take the chart’s own mix into a private PCM bus. Timing impulses before
# and after the cut never reach the speakers or the exported clip.
OBSERVE = """
() => {
  const root=document.querySelector('[data-short-game]');
  const cursor=document.createElement('div');
  cursor.style.cssText='position:fixed;top:0;left:0;pointer-events:none;z-index:99999;width:37px;height:37px;border-radius:50%;border:2px solid #fff9e7;box-shadow:0 0 0 1px #592d19ab,0 0 14px #ffc65a99,inset 0 0 12px #fff4c0ac;opacity:0;transition:opacity .14s ease-out';
  document.body.append(cursor);
  const events=[],notes=[],clock=[];
  const now=()=>performance.timeOrigin+performance.now();
  for(const type of ['pointerdown','pointermove','pointerup','pointercancel']){
    root.addEventListener(type,e=>{
      if(!e.isTrusted || e.pointerType!=='touch')return;
      const x=e.clientX,y=e.clientY;
      cursor.style.transform='translate3d('+x+'px,'+y+'px,0) translate(-50%,-50%)';
      cursor.style.opacity=type==='pointerdown'||type==='pointermove'?1:0;
      events.push({ms:now(),type,x,y});
    },true);
  }
  new MutationObserver(()=>{
    const text=root.querySelector('header strong').textContent;
    events.push({ms:now(),type:'hud',text,score:root.querySelector('header b').textContent});
  }).observe(root.querySelector('header'),{subtree:true,childList:true,characterData:true});
  const start=OscillatorNode.prototype.start;
  OscillatorNode.prototype.start=function(when,...args) {
    notes.push([when,this.frequency.value,this.type]);
    return start.call(this,when,...args);
  };
  const connect=AudioNode.prototype.connect;
  let ctx, mix;
  AudioNode.prototype.connect=function(to,...args){
    if(to===this.context.destination){
      ctx=this.context;
      mix??=ctx.createGain();
      connect.call(this,mix);
    }
    return connect.call(this,to,...args);
  };
  window.monitor=()=>{
    const rate=ctx.sampleRate;
    const tap=ctx.createMediaStreamDestination();
    mix.connect(tap);
    const rec=new MediaRecorder(tap.stream,{mimeType:'audio/webm;codecs=pcm'});
    const done=new Promise(resolve=>{rec.ondataavailable=e=>{
      const reader=new FileReader();
      reader.onloadend=()=>resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(e.data);
    };});
    function stamp() {
      const pulse=ctx.createBufferSource();
      pulse.buffer=ctx.createBuffer(1,1,rate);
      pulse.buffer.getChannelData(0)[0]=.95;
      pulse.connect(tap);
      const at=Math.round((ctx.currentTime+.1)*rate);
      pulse.start(at/rate);
      return at;
    }
    rec.start();
    const mark=stamp();
    const timer=setInterval(()=>{
      const t=ctx.getOutputTimestamp();
      if(t.contextTime>0)clock.push(performance.timeOrigin+t.performanceTime-1000*t.contextTime);
    },80);
    window.finish=async()=>{
      clearInterval(timer);
      const tail=stamp();
      await new Promise(resolve=>setTimeout(resolve,340));
      rec.stop();
      const pcm=await done;
      return {rate,mark,tail,events,clock,notes,pcm};
    };
  };
}
"""


def curve(points):
    """Sample each cubic by arc length to keep the motion smooth at joins."""
    table = []
    for a, b, c, d in zip(points[::3], points[1::3], points[2::3], points[3::3]):
        for t in np.linspace(0, 1, 100, endpoint=False):
            s = 1-t
            table.append([s**3*x+3*t*s*s*y+3*t*t*s*z+t**3*w for x, y, z, w in zip(a, b, c, d)])
    table.append(points[-1])
    pts = np.array(table)
    distances = np.r_[0, np.cumsum(np.linalg.norm(np.diff(pts, axis=0), axis=1))]

    def sample(fraction):
        position = distances[-1]*(fraction-.77*np.sin(2*np.pi*fraction)/(2*np.pi))
        return [float(np.interp(position, distances, col)) for col in pts.T]
    return sample


async def end_slate(page):
    """A separate title card in the recording tab, after the playable scene."""
    qr = qrcode.QRCode(error_correction=qrcode.constants.ERROR_CORRECT_M, border=5)
    qr.add_data(PUBLIC)
    qr.make(fit=True)
    await page.evaluate("""async rows=>{
      const card=document.createElement('aside');
      card.setAttribute('aria-hidden','true');
      card.style.cssText='position:fixed;inset:0;z-index:999999;pointer-events:none;text-align:center;background:#071d30;color:#ffedb1;opacity:0;font:600 20px/1.2 "Microsoft YaHei",system-ui';
      const art=document.createElement('div');
      art.style.cssText='height:45%;background:linear-gradient(transparent 77%,#071d30 100%),url("/apps/mistbound-letters/assets/harbor.webp") 36% top/cover';
      const heading=document.createElement('div');
      heading.textContent='灯塔邮航';
      heading.style.cssText='font-size:43px;font-weight:900;letter-spacing:6px;margin:0 0 22px 6px';
      const code=document.createElement('canvas');
      code.width=code.height=rows.length*10;
      code.style.cssText='display:block;margin:0 auto 18px;border-radius:15px;box-shadow:0 0 0 4px #f8dda54f,0 4px 35px #0a91a733;width:'+code.width/devicePixelRatio+'px';
      const c=code.getContext('2d');
      c.fillStyle='#fff';c.fillRect(0,0,code.width,code.height);
      c.fillStyle='#072439';
      rows.forEach((row,y)=>row.forEach((v,x)=>{if(v)c.fillRect(x*10,y*10,10,10);}));
      const label=document.createElement('div');
      label.style.cssText='color:#f2fff9;font-weight:500;letter-spacing:2px';
      label.textContent='扫码，从晴帆港启航';
      card.append(art,heading,code,label);
      document.body.appendChild(card);
      await card.animate([{opacity:0},{opacity:1}],{duration:420,fill:'forwards'}).finished;
    }""", qr.get_matrix())


async def record(browser, base, out):
    page = await browser.new_page(viewport={'width': 405, 'height': 720}, is_mobile=True,
                                  has_touch=True, device_scale_factor=DPR, reduced_motion='no-preference')
    page.set_default_timeout(12000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))

    async def guest(route):
        url = urlsplit(route.request.url)
        if route.request.method != 'GET' or url.netloc != urlsplit(base).netloc:
            errors.append((route.request.method, url.path))
            return await route.abort()
        if url.path == '/api/hub/session':
            return await route.fulfill(json={'authenticated': False, 'userId': None})
        if url.path.startswith('/api/'):
            errors.append(url.path)
            return await route.abort()
        return await route.continue_()

    await page.route('**/*', guest)
    await page.goto(base.rstrip('/')+QUERY, wait_until='domcontentloaded')
    root = page.locator('[data-short-game=mistbound-letters]')
    board = root.locator('canvas[tabindex]')
    score = root.locator('header b')
    await expect(root.locator('canvas[aria-hidden]')).to_have_attribute('data-model-ready', 'true')
    cdp = await page.context.new_cdp_session(page)
    bounds = await board.bounding_box()

    async def point(kind, p=None):
        touches = []
        if p:
            touches = [{'x': bounds['x']+p[0]*bounds['width']/360,
                        'y': bounds['y']+p[1]*bounds['height']/420}]
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touch'+kind, 'touchPoints': touches})

    for path in FIRST:
        await point('Start', path[0])
        for pt in path[1:]:
            await point('Move', pt)
        await point('End')
    await expect(score).to_have_text('390 分')
    await root.get_by_role('button', name='下一航 · 暮潮湾').tap()
    await expect(score).to_have_text('0 分')
    await expect(root.locator('header strong')).to_contain_text('暮潮湾')
    await page.evaluate('document.fonts.ready')
    bounds = await board.bounding_box()
    await page.evaluate(OBSERVE)
    # Tap and release the docked ship to start the game mix. No steering yet.
    await point('Start', A)
    await point('End')
    await page.wait_for_timeout(200)
    await page.evaluate('monitor()')
    await page.wait_for_timeout(240)
    frames = []
    with (out/'screen.mjpeg').open('wb') as stream:
        async def receive(e):
            data = base64.b64decode(e['data'])
            frames.append((e['metadata']['timestamp']*1000, stream.tell(), len(data)))
            stream.write(data)
            await cdp.send('Page.screencastFrameAck', {'sessionId': e['sessionId']})

        cdp.on('Page.screencastFrame', receive)
        await cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 95, 'everyNthFrame': 1,
                                                'maxWidth': 1080, 'maxHeight': 1920})
        await page.wait_for_timeout(990)
        for i, (duration, route) in enumerate(BAY):
            sample = curve(route)
            await point('Start', route[0])
            await asyncio.sleep(.19)
            start = time.perf_counter()
            while (fraction := (time.perf_counter()-start)/duration) < 1:
                p = sample(fraction)
                await point('Move', p)
                if fraction > .7 and np.hypot(p[0]-route[-1][0], p[1]-route[-1][1]) < 26:
                    break
            await point('End')
            await expect(score).to_have_text(f'{160*(i+1)} 分')
            print(i+1, await root.locator('header strong').text_content(), len(frames), flush=True)
            await asyncio.sleep(.81)
        await expect(root.get_by_role('heading', name='挑战成功')).to_be_visible()
        await expect(root.locator('header p').first).to_have_text('暮潮湾 · 金标 3/3')
        await asyncio.sleep(3.05)
        replay = await root.get_by_role('button', name='回放航线').bounding_box()
        await cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{
            'x': replay['x']+replay['width']/2, 'y': replay['y']+replay['height']/2}]})
        await asyncio.sleep(.19)
        await point('End')
        await asyncio.sleep(3.72)
        slate = await page.evaluate('performance.timeOrigin+performance.now()')
        await end_slate(page)
        await asyncio.sleep(3.05)
        end = await page.evaluate('performance.timeOrigin+performance.now()')
        await cdp.send('Page.stopScreencast')
        await page.wait_for_timeout(340)
    state = await page.evaluate('finish()')
    assert not errors, errors
    state.update(frames=sorted(frames), end=end, slate=slate, bounds=bounds, chrome=browser.version, link=PUBLIC)
    source = out/'audio.webm'
    source.write_bytes(base64.b64decode(state.pop('pcm')))
    samples = audio_pcm(source)
    state['markers'] = np.flatnonzero(samples[:, 0] > .75).tolist()
    (out/'take.json').write_text(json.dumps(state, ensure_ascii=False), encoding='utf8')
    print('Video frames', len(frames), 'clock', np.quantile(state['clock'], [0,.5,1]),
          'markers', state['markers'], flush=True)
    await page.close()


async def capture(base, out):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel='chrome', args=[
            '--enable-unsafe-swiftshader', f'--force-device-scale-factor={DPR}'])
        try:
            await record(browser, base, out)
        finally:
            await browser.close()


def audio_pcm(source):
    with av.open(str(source)) as raw:
        return np.concatenate([frame.to_ndarray().reshape(-1, 2) for frame in raw.decode(audio=0)])


def encode(out):
    """The AudioContext output timestamp and screen metadata use the same epoch."""
    state = json.loads((out/'take.json').read_text(encoding='utf8'))
    rate = state['rate']
    clock = state['clock']
    samples = audio_pcm(out/'audio.webm')
    first, last = state['markers']
    assert last-first == state['tail']-state['mark'], 'Lost audio samples, record again'
    assert len(clock) > 50 and np.ptp(clock) < 18, 'Unstable browser/audio clock'
    frames = state['frames']
    times = [f[0] for f in frames]
    begin = times[0]
    count = int((state['end']-begin)*FPS/1000)
    assert 15*FPS <= count <= 30*FPS
    origin = float(np.median(clock))
    start = round((begin-origin)*rate/1000)-state['mark']+first
    stop = start+count*rate//FPS
    assert first < start < stop < last
    mix = samples[start:stop]
    assert .04 < np.max(np.abs(mix)) < 1
    # A very short ramp at the cut avoids clicking into an already playing note.
    mix[:rate//40] *= np.linspace(0, 1, rate//40)[:, None]
    with wave.open(str(out/'mix.wav'), 'wb') as wav:
        wav.setparams((2, 2, rate, 0, 'NONE', 'NONE'))
        wav.writeframes(np.rint(mix*32767).astype('<i2').tobytes())
    frames_used = []
    clip = out/'lighthouse-voyage.mp4'
    command = [
        imageio_ffmpeg.get_ffmpeg_exe(), '-loglevel', 'error', '-y',
        '-f', 'image2pipe', '-framerate', str(FPS), '-vcodec', 'mjpeg', '-threads', '2',
        '-i', 'pipe:0', '-i', str(out/'mix.wav'), '-map', '0:v:0', '-map', '1:a:0',
        '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '4', '-profile:v', 'high',
        '-vf', 'scale=in_range=full:out_range=tv:out_color_matrix=bt709,format=yuv420p',
        '-color_range', 'tv', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
        '-crf', '16', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k',
        '-movflags', '+faststart', str(clip),
    ]
    # Hold the most recently displayed frame through genuine still intervals.
    # Never advance a touch or a replay just because the previous image was static.
    with subprocess.Popen(command, stdin=subprocess.PIPE) as encoder, (out/'screen.mjpeg').open('rb') as source:
        for i in range(count):
            index = bisect.bisect_right(times, begin+i*1000/FPS)-1
            frames_used.append(index)
            _, offset, size = frames[index]
            source.seek(offset)
            encoder.stdin.write(source.read(size))
        encoder.stdin.close()
        if encoder.wait():
            raise RuntimeError('FFmpeg encode failed')
    print(clip, count/FPS, 's,', clip.stat().st_size, 'bytes', flush=True)
    return state, origin, frames_used, clip


def check_clip(out, state, origin, frames_used, clip):
    """Find actual colour changes in decoded phone frames and compare with the horn attacks."""
    import cv2

    video = cv2.VideoCapture(str(clip))
    assert video.isOpened() and video.get(cv2.CAP_PROP_FPS) == FPS
    count, regions = 0, []
    yy, xx = np.ogrid[-53:54, -53:54]
    ring = (xx*xx+yy*yy >= 33**2) & (xx*xx+yy*yy < 52**2)
    # The normalized 360 × 640 view includes the real navigation and HUD.
    # Detector points are the 3 landing rings in the settled chart.
    ports = [(293, 468), (293, 205), (67, 205)]
    while True:
        ok, frame = video.read()
        if not ok:
            break
        assert frame.shape == (1920, 1080, 3)
        if count == len(frames_used)-10:
            qr_sizes = []
            for width in (1080, 540, 360):
                small = cv2.resize(frame, (width, width*16//9), interpolation=cv2.INTER_AREA)
                decoded, _, _ = cv2.QRCodeDetector().detectAndDecode(small)
                assert decoded == PUBLIC, (width, decoded)
                qr_sizes.append(width)
            cv2.imwrite(str(out/'share.png'), frame)
        small = cv2.resize(frame, (360, 640), interpolation=cv2.INTER_AREA)
        red = small[:, :, 2].astype(np.float32)
        signals = [red[136:151, 134:214].flatten(), red[69:100, 22:106].flatten()]
        signals.extend(red[y-53:y+54, x-53:x+54][ring] for x, y in ports)
        regions.append(signals)
        if count in (0, 3*FPS, 9*FPS, 15*FPS, 18*FPS):
            cv2.imwrite(str(out/f'live-{count//FPS}.jpg'), frame, [cv2.IMWRITE_JPEG_QUALITY, 96])
        count += 1
    video.release()
    assert count == len(frames_used)
    with av.open(str(clip)) as container:
        v, a = container.streams.video[0], container.streams.audio[0]
        assert v.codec_context.name == 'h264' and a.codec_context.name == 'aac'
        assert a.codec_context.channels == 2 and a.codec_context.sample_rate == state['rate']
        assert v.start_time == a.start_time == 0
        assert v.codec_context.pix_fmt == 'yuv420p'
        decoded_pcm = np.concatenate([frame.to_ndarray() for frame in container.decode(audio=0)], axis=1).T
    with wave.open(str(out/'mix.wav'), 'rb') as source:
        original = np.frombuffer(source.readframes(source.getnframes()), dtype='<i2').reshape(-1, 2)/32767
    assert abs(len(decoded_pcm)-len(original)) <= 1024
    start = state['frames'][0][0]
    notes = [((when*1000+origin-start)/1000, freq)
             for when, freq, kind in state['notes'] if kind == 'triangle']
    events = [((e['ms']-start)/1000, e) for e in state['events'] if e['ms'] >= start]
    marks = [t for t, e in events if '金标已亮' in e.get('text', '')]
    deliveries = [t for t, e in events if '金标 +30' in e.get('text', '') or e.get('score') == '480 分']
    assert len(marks) == len(deliveries) == 3
    touches = [t for t, e in events if e['type'] == 'pointerdown']
    assert len(touches) == 4
    replay = next(t for t, e in events if e['type'] == 'pointerup' and t > touches[-1])
    checks = []

    def compare(label, expected, region, i):
        n = round(expected*FPS)
        # Allow the score header to move on the transition to its settled layout.
        # The nine audiovisual checks below keep the same 85 ms limit.
        end = n+14 if label == 'delivered3' else n+6
        before = regions[n-4][region]
        after = regions[end][region]
        assert np.mean(np.abs(after-before)) > 2
        changed = next(j for j in range(n-3, end)
                       if np.mean(np.abs(regions[j][region]-after)) < np.mean(np.abs(regions[j][region]-before)))
        visible = changed/FPS
        item = {'event': label, 'at': round(visible, 3), 'frame': changed,
                'screenDelayMs': round((visible-expected)*1000, 1)}
        if i is not None:
            pitch = 220*2**([0, 4, 7][i]/12)
            horn = min((t for t, hz in notes if abs(hz-pitch) < .2), key=lambda t: abs(t-expected))
            # Check the encoded AAC in the same sample window as the original
            # mix. This also rejects a priming delay or a displaced soundtrack.
            pos = round(horn*state['rate'])
            a = original[pos:pos+8000, 0]
            b = decoded_pcm[pos:pos+8000, 0]
            similarity = float(np.corrcoef(a, b)[0, 1])
            assert similarity > .985 and np.max(np.abs(b)) > .05
            item.update(horn=round(horn, 4), deltaMs=round((horn-visible)*1000, 1),
                        pcmCorrelation=round(similarity, 6))
            assert abs(horn-visible) < .085, item
        checks.append(item)

    for i, t in enumerate(marks):
        compare('mark'+str(i+1), t, 0, i)
        compare('delivered'+str(i+1), deliveries[i], 1, None)
    for name, anchor in [('finish', deliveries[-1]), ('replay', replay)]:
        for i in range(3):
            compare(name+str(i+1), anchor+(i+1)*60/94, 2+i, i)
    data = clip.read_bytes()
    assert data.index(b'moov') < data.index(b'mdat')
    return {'link': PUBLIC, 'chrome': state['chrome'], 'file': clip.name, 'bytes': len(data),
            'sha256': hashlib.sha256(data).hexdigest(), 'duration': count/FPS,
            'dimensions': [1080, 1920], 'fps': FPS, 'frames': count, 'format': 'H.264 yuv420p + AAC',
            'sourceFrames': len(state['frames']), 'outputClockSpreadMs': round(float(np.ptp(state['clock'])), 3),
            'stampGapSamples': state['tail']-state['mark'], 'stampDeltaSamples': 0,
            'peak': float(np.max(np.abs(decoded_pcm))), 'stereoRate': state['rate'],
            'touches': [round(t, 3) for t in touches], 'qrWidths': qr_sizes, 'events': checks}


async def play(clip):
    async with async_playwright() as pw:
        browser = await pw.chromium.launch(channel='chrome')
        page = await browser.new_page(viewport={'width': 390, 'height': 844})
        await page.goto(clip.resolve().as_uri())
        await page.wait_for_function('document.querySelector("video")?.readyState>=2')
        await page.evaluate("""async()=>{
          const v=document.querySelector('video');
          v.currentTime=0;
          await v.play();
        }""")
        await page.wait_for_function("document.querySelector('video').currentTime>.5")
        result = await page.evaluate("""async()=>{
          const v=document.querySelector('video');
          const seek=[];
          for(const s of [8.5,15,22]){
            const ready=new Promise(ok=>v.addEventListener('seeked',ok,{once:true}));
            v.currentTime=s;
            await ready;
            seek.push(v.currentTime);
          }
          return {duration:v.duration, width:v.videoWidth, height:v.videoHeight,
                  muted:v.muted, audioBytes:v.webkitAudioDecodedByteCount,
                  frames:v.webkitDecodedFrameCount, seek, error:v.error?.message};
        }""")
        await browser.close()
        assert not result['muted'] and not result.get('error') and result['audioBytes'] > 0
        assert [result['width'], result['height']] == [1080, 1920]
        return result


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49331')
    parser.add_argument('--out', type=Path, default=Path('outputs/v8/voyage-film'))
    parser.add_argument('--from-take', action='store_true', help='Recheck and encode the same raw take')
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in ('127.0.0.1', '::1', 'localhost'):
        parser.error('Use a local anonymous preview')
    args.out.mkdir(exist_ok=True, parents=True)
    if not args.from_take:
        asyncio.run(capture(args.base, args.out))
    take, zero, indices, film = encode(args.out)
    verification = check_clip(args.out, take, zero, indices, film)
    verification['playback'] = asyncio.run(play(film))
    text = json.dumps(verification, ensure_ascii=False, indent=2)
    (args.out/'verified.json').write_text(text, encoding='utf8')
    print(text)
