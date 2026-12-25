"""Check the local sound-to-score demo without a real recording or microphone."""
import argparse
import io
import json
import math
from pathlib import Path
import struct
from urllib.parse import parse_qs, urlsplit
import wave
from xml.etree import ElementTree as ET

from playwright.sync_api import expect, sync_playwright


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url', nargs='?', default='http://127.0.0.1:5173')
parser.add_argument('--out', type=Path, default=Path('outputs/v8/exhibit/sound'))
parser.add_argument('--case', choices=['all', 'compare', 'input', 'silent'], default='all')
parser.add_argument('--browser', choices=['chrome', 'msedge'], default='chrome')
parser.add_argument('--mido', action='store_true', help='Also verify downloads with an independent SMF reader')
args = parser.parse_args()
out = args.out
out.mkdir(parents=True, exist_ok=True)
source = urlsplit(args.url)
offline = source.scheme == 'file'
assert offline or source.hostname in ('localhost', '127.0.0.1', '::1')
original = '1.2.15.21.116.01234567'
url = args.url if offline else args.url.rstrip('/')+'/?space=play&demo=music-box&lens='+original+'&style=night-harbor'
evidence = {}

# Sample the browser's actual output without accessing external input or writing audio.
probe = """
const trace=window.trace={sources:[],notes:[],contexts:[],readings:[],devices:0,writes:[]};
const deny=async()=>{trace.devices++;throw Error('Unexpected device request');};
Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:deny,getDisplayMedia:deny}});
const play=OscillatorNode.prototype.start;
OscillatorNode.prototype.start=function(t){
  trace.notes.push([t,this.frequency.value]);
  return play.call(this,t);
};
const start=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(...args){
  trace.sources.push([this.buffer.length,this.buffer.sampleRate]);
  return start.apply(this,args);
};
const connect=AudioNode.prototype.connect;
const meters=new WeakMap();
AudioNode.prototype.connect=function(dest,...args){
  const ctx=this.context;
  if(dest===ctx.destination){
    if(!meters.has(ctx)){
      trace.contexts.push(ctx);
      const meter=ctx.createAnalyser();
      meters.set(ctx,meter);
      const data=new Float32Array(1024);
      const timer=setInterval(()=>{
        if(ctx.state==='closed'){clearInterval(timer);return;}
        meter.getFloatTimeDomainData(data);
        let peak=0;
        for(const sample of data)peak=Math.max(peak,Math.abs(sample));
        trace.readings.push([ctx.currentTime,peak]);
      },25);
    }
    connect.call(this,meters.get(ctx));
  }
  return connect.call(this,dest,...args);
};
const save=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){
  if(/sound-private|audio\\/midi|data:audio|pcm|recording/i.test(k+v))trace.writes.push(k);
  return save.call(this,k,v);
};
"""


def btn(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def wav():
    stream = io.BytesIO()
    with wave.open(stream, 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(16000)
        for i, freq in enumerate((130.81, 146.83, 164.81, 0, 220, 261.63, 293.66, 329.63)):
            data = [int(1700*(i+1)*math.sin(2*math.pi*n*freq/16000)) if n < 6600 else 0
                    for n in range(8000)]
            f.writeframes(struct.pack('<8000h', *data))
    return stream.getvalue()


def check_mid(path, notes, tempo):
    b = path.read_bytes()
    assert b[:4] == b'MThd' and b[14:18] == b'MTrk'
    assert len(b) == 22+int.from_bytes(b[18:22], 'big')
    assert b[34:-4:8] == bytes(notes) and b[-3:] == b'\xff\x2f\x00'
    assert int.from_bytes(b[26:29], 'big') == round(60000000/tempo)
    assert b'sound-private' not in b and b'https' not in b
    if args.mido:
        import mido
        song = mido.MidiFile(path)
        assert song.type == 0 and len(song.tracks) == 1
        assert abs(song.length-480/tempo) < .00001
        ticks, on, off = 0, [], []
        for msg in song.tracks[0]:
            ticks += msg.time
            if msg.type == 'note_on':
                on.append((ticks, msg.note))
            elif msg.type == 'note_off':
                off.append((ticks, msg.note))
            elif msg.type == 'program_change':
                assert msg.program == 10
            else:
                assert msg.type in ('set_tempo', 'end_of_track')
        assert on == [(song.ticks_per_beat*i, note) for i, note in enumerate(notes)]
        assert off == [(start+80, note) for start, note in on]
    return len(b)


def check(browser, width, height, case):
    touch = width < 900
    reduced = width in (320, 812)
    key = f'{case}-{width}'
    ctx = browser.new_context(viewport={'width':width, 'height':height},
                              is_mobile=touch, has_touch=touch, device_scale_factor=2 if width < 500 else 1,
                              accept_downloads=True, permissions=[], offline=offline,
                              reduced_motion='reduce' if reduced else 'no-preference')
    errors = []

    def guest(route):
        addr = urlsplit(route.request.url)
        if addr.scheme in ('http', 'https'):
            if route.request.method != 'GET' or addr.netloc != source.netloc or 'sound-private' in addr.query:
                errors.append('external request or write '+addr.path[:48])
                return route.abort()
            if addr.path == '/api/hub/session':
                return route.fulfill(json={'authenticated':False, 'userId':None})
        return route.continue_()

    ctx.route('**/*', guest)
    page = ctx.new_page()
    page.add_init_script(probe)
    if case == 'silent':
        page.add_init_script('window.AudioContext=undefined;')
    page.on('pageerror', lambda exc:errors.append(str(exc)))
    page.set_default_timeout(9000)

    def press(locator):
        locator.tap() if touch else locator.click()

    def snap(stage):
        page.screenshot(path=out/f'{key}-{stage}.png', scale='css')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        if dialog.count():
            assert dialog.evaluate('e=>e.scrollWidth<=e.clientWidth+1')

    def fetch_midi(notes, tempo, name):
        with page.expect_download() as offer:
            press(midi)
        assert offer.value.suggested_filename == f'八音盒-{tempo}bpm.mid'
        path = out/f'{key}-{name}.mid'
        offer.value.save_as(path)
        return check_mid(path, notes, tempo)

    def released():
        # Wait on the actual controls. The offline kiosk disallows string eval.
        expect(btn(dialog, '停止对比')).to_have_count(0)
        assert page.evaluate("trace.contexts.every(c=>c.state==='closed')")

    try:
        page.goto(url, wait_until='domcontentloaded')
        studio = page.get_by_role('region', name='手摇八音盒')
        expect(studio.locator('canvas')).to_be_visible(timeout=24000)
        start_url = page.url
        dialog = page.get_by_role('dialog', name='哼成纸谱')
        group = dialog.get_by_role('group', name='待确认八拍')
        midi = dialog.get_by_role('link', name='存 MIDI', exact=True)
        press(btn(studio, '哼成纸谱'))
        expect(dialog).to_be_visible()
        expect(dialog).to_contain_text('本机算法测音')
        expect(dialog).to_contain_text('不调用模型')
        example = btn(dialog, '试试合成示例')
        reference = dialog.get_by_role('link', name='灵感来自 Astra 的吉他配谱演示')
        if offline:
            expect(reference).to_have_count(0)
            expect(btn(dialog, '开始录音')).to_have_count(0)
        else:
            expect(reference).to_have_attribute('href', 'https://community.openai.com/t/gpt-6-3-astra-for-developers-four-demos-with-romain-huet/1442266')
            expect(btn(dialog, '开始录音')).to_be_visible()
        assert page.evaluate('!trace.notes.length && !trace.devices')
        intro = dialog.locator('[data-wave]').get_attribute('d')
        snap('intro')
        result = {}
        if case == 'input':
            dialog.locator('input[type=file]').set_input_files({
                'name':'sound-private.wav', 'mimeType':'audio/wav', 'buffer':wav()})
            expect(group.get_by_role('button')).to_have_count(8)
            assert dialog.locator('[data-wave]').get_attribute('d') != intro
            assert not page.evaluate('trace.notes.length || trace.sources.length')
            expect(btn(dialog,'装入纸谱')).to_be_disabled()
            expect(btn(dialog,'听修前后')).to_be_disabled()
            expect(midi).to_have_count(0)
            press(btn(dialog,'纸带'))
            expect(dialog.locator('[data-paper] [data-beat]')).to_have_count(7)
            expect(dialog.locator('[data-paper] [data-beat="4"]')).to_have_count(0)
            press(btn(dialog,'升一音'))
            expect(btn(dialog,'听修前后')).to_be_disabled()
            expect(dialog).to_contain_text('没有原音可对比')
            snap('filled')
            press(btn(dialog,'纸带'))
            expect(dialog.locator('[data-paper] [data-beat="4"]')).to_have_attribute('cy','34.5')
            press(group.get_by_role('button').nth(4))
            press(btn(dialog,'听修前后'))
            expect(dialog.locator('[data-part=before]')).to_be_visible()
            page.evaluate("""()=>{
              Object.defineProperty(document,'hidden',{value:true,configurable:true});
              document.dispatchEvent(new Event('visibilitychange'));
              delete document.hidden;
            }""")
            released()
            expect(btn(dialog,'听修前后')).to_be_enabled()
            result['bytes'] = fetch_midi([60,62,64,60,69,72,74,76],120,'filled')
            press(btn(dialog,'换一段'))
            expect(example).to_be_visible()
            assert page.url == start_url
        else:
            if touch:
                press(example)
            else:
                example.press('Enter')
            expect(group.get_by_role('button')).to_have_count(8)
            assert dialog.locator('[data-wave]').get_attribute('d') == intro
            assert dialog.locator('[data-contour]').get_attribute('d').count('M') >= 8
            assert group.locator('b').all_text_contents() == ['C4','E4','G4','C5','A4','G4','D4','C4']
            if case == 'silent':
                expect(dialog.get_by_role('alert')).to_contain_text('声音暂不可用')
                expect(btn(dialog,'装入纸谱')).to_be_enabled()
                snap('muted')
                result['bytes'] = fetch_midi([60,64,67,72,69,67,62,60],97,'muted')
                press(btn(dialog, '关闭转谱'))
                assert page.url == start_url
            else:
                for phase, tone in [('before','B4'),('after','C5')]:
                    active = dialog.locator('[data-part='+phase+']')
                    expect(active).to_contain_text('第 4 拍')
                    expect(active).to_contain_text(tone)
                    expect(group.get_by_role('button').nth(3)).to_have_attribute('data-playing','true')
                    if phase == 'after':
                        expect(dialog.locator('[data-paper] [data-beat="4"]')).to_have_attribute('cy','20.5')
                    else:
                        expect(dialog.locator('[data-wave]')).to_be_visible()
                    if reduced:
                        assert dialog.evaluate("e=>e.getAnimations({subtree:true}).length===0")
                    snap(phase)
                notes = page.evaluate('trace.notes')
                assert len(notes) == 24
                onset = notes[::4]
                hz = [n[1] for n in onset]
                for measured,target in zip(hz,[392,493.88,440,392,523.25,440]):
                    assert abs(measured-target) < 3, hz
                assert all(abs(onset[i+1][0]-onset[i][0]-60/97) < .0002 for i in (0,1,3,4))
                assert onset[3][0]-onset[2][0] > 60/97
                released()
                readings = page.evaluate('trace.readings')
                peaks = [max((v for t,v in readings if n[0] <= t < n[0]+.33), default=0) for n in onset]
                assert min(peaks) > .015, peaks
                expect(btn(dialog,'听修前后')).to_be_visible()
                snap('ready')
                assert dialog.evaluate('d=>d.scrollHeight<=d.clientHeight+1'),(width,height)
                result.update(pitches=hz, peaks=peaks, timing=[round(n[0]-onset[0][0],4) for n in onset])
                # Simulate the shared shell's motion setting in the isolated fixture.
                if not offline:
                    studio.evaluate("e=>e.dataset.motion='off'")
                press(btn(dialog, '降一音'))
                expect(group.locator('b').nth(3)).to_have_text('A4')
                press(btn(dialog, '听修前后'))
                expect(dialog.locator('[data-part=before]')).to_be_visible()
                assert page.evaluate('trace.notes.length') == 52
                assert abs(page.evaluate('trace.notes[44][1]')-440)<.0001
                press(btn(dialog, '停止对比'))
                released()
                press(btn(dialog, '纸带'))
                dots = dialog.locator('[data-paper] [data-beat]')
                expect(dots).to_have_count(8)
                paper = dots.evaluate_all("list=>list.map(c=>[c.cx.baseVal.value,c.cy.baseVal.value,c.r.baseVal.value])")
                assert paper == [[48+i*12,y,1] for i,y in enumerate([34.5,30.5,26.5,24.5,24.5,26.5,32.5,34.5])],paper
                if not offline:
                    assert dialog.locator('[data-paper]').evaluate("e=>getComputedStyle(e).animationName==='none'")
                    assert dialog.evaluate("e=>e.getAnimations({subtree:true}).length===0")
                    result['hubMotionOff'] = True
                snap('paper')
                press(btn(dialog,'纸带'))
                released()
                result['bytes'] = fetch_midi([60,64,67,69,69,67,62,60],97,'edited')
                assert page.url == start_url
                press(btn(dialog,'装入纸谱'))
                expect(dialog).to_have_count(0)
                if not offline:
                    assert parse_qs(urlsplit(page.url).query)['lens'] == ['1.2.15.21.97.02344310']
                press(btn(studio,'做纸带'))
                with page.expect_download() as offer:
                    press(btn(studio,'下载 SVG 切割图'))
                doc = ET.parse(offer.value.path())
                holes = [float(circle.get('cy')) for circle in doc.findall('.//{*}circle')]
                assert paper == [[float(c.get(attr)) for attr in ('cx','cy','r')] for c in doc.findall('.//{*}circle')]
                assert holes == [34.5,30.5,26.5,24.5,24.5,26.5,32.5,34.5], holes
                result['holes'] = holes
        assert not page.evaluate('trace.devices || trace.writes.length')
        assert not errors, errors
        evidence[key] = result
        print(key, result, flush=True)
    except Exception:
        print(key, errors, page.locator('body').inner_text()[-430:], flush=True)
        page.screenshot(path=out/f'{key}-error.png', scale='css')
        raise
    finally:
        ctx.close()


with sync_playwright() as p:
    browser = p.chromium.launch(channel=args.browser,
                                args=['--use-fake-device-for-media-stream','--enable-unsafe-swiftshader'])
    print(args.browser, browser.version, 'offline' if offline else 'local', flush=True)
    for case in ('compare','input','silent'):
        if args.case in ('all',case):
            for width,height in ((1366,850),(390,844),(320,640),(812,375)) if case=='compare' else ((390,844),):
                check(browser, width, height, case)
    browser.close()
(out/'evidence.json').write_text(json.dumps(evidence,ensure_ascii=False,indent=2),encoding='utf-8')
