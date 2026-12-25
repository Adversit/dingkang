"""Exercise Wind Bells through the anonymous hub in a clean local Chrome profile."""
import argparse
import json
import math
import struct
import wave
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--base', default='http://127.0.0.1:5173')
parser.add_argument('--out', type=Path, default=Path('outputs/v8/arcade/bells'))
args = parser.parse_args()
base = urlsplit(args.base)
if base.hostname not in ('127.0.0.1', 'localhost', '::1'):
    parser.error('Use a local development server')
args.out.mkdir(parents=True, exist_ok=True)

PROBE = """
window.peaks = [];
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(node,...args) {
  const result=connect.call(this,node,...args);
  if(node===this.context.destination) {
    const meter=this.context.createAnalyser();
    connect.call(this,meter);
    peaks.push(meter);
  }
  return result;
};
window.level=()=>Math.max(0,...peaks.map(meter=>{
  const data=new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(data);
  return Math.max(...data.map(Math.abs));
}));
const play=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){
  if(this.src.startsWith('blob:'))window.clip=this;
  return play.call(this);
};
window.expired=new Set();
const revoke=URL.revokeObjectURL;
URL.revokeObjectURL=url=>{expired.add(url);revoke(url)};
"""


def verify_recording(wav_file, midi_file, notes):
    midi = midi_file.read_bytes()
    assert list(midi[34:130:8]) == [[69, 74, 78][note] for note in notes]
    with wave.open(str(wav_file), 'rb') as wav:
        assert wav.getsampwidth() == 2 and wav.getnchannels() == 1
        assert wav.getframerate() == 24000 and wav.getnframes() == 120120
        frames = struct.unpack('<120120h', wav.readframes(120120))
    peak = max(map(abs, frames))
    assert 5000 < peak < 32767 and abs(frames[-1]) < 2
    for i, note in enumerate(notes):
        samples = frames[7320*i:7320*i+2200]
        power = []
        for midi_key in [69, 74, 78]:
            k = 2*math.pi*440*2**((midi_key-69)/12)/24000
            power.append(math.hypot(sum(v*math.cos(j*k) for j, v in enumerate(samples)),
                                    sum(v*math.sin(j*k) for j, v in enumerate(samples))))
        assert power.index(max(power)) == note
    return peak


def bounds(nodes):
    bad = nodes.evaluate_all("""elements=>elements.filter(e=>{
      const {left,top,right,bottom,width,height}=e.getBoundingClientRect();
      return width<44 || height<44 || left<0 || top<0 || right>innerWidth+1 || bottom>innerHeight+1;
    }).map(e=>[e.innerText,e.getBoundingClientRect()])""")
    assert not bad, bad


def run(browser, width, height, mode):
    print(width, height, mode, flush=True)
    page = browser.new_page(viewport={'width': width, 'height': height},
                            is_mobile=width < 1000, has_touch=True,
                            device_scale_factor=2 if width < 500 else 1,
                            reduced_motion='reduce' if mode == 'silent' else 'no-preference')
    page.set_default_timeout(12000)
    writes, errors, api = [], [], []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def guest(route):
        request = route.request
        target = urlsplit(request.url)
        if request.method != 'GET':
            writes.append(request.method + ' ' + target.path)
            return route.abort()
        if target.netloc != base.netloc:
            return route.abort()
        if target.path == '/api/hub/session':
            return route.fulfill(json={'authenticated': False, 'userId': None})
        if target.path.startswith('/api/'):
            api.append(target.path)
            return route.abort()
        return route.continue_()

    page.route('**/*', guest)
    page.add_init_script(PROBE)
    if mode == 'fallback':
        page.add_init_script('window.AudioContext = undefined;')
    page.goto(args.base.rstrip('/')+'/?space=play&app=pocket-arcade-ten',
              wait_until='domcontentloaded')
    root = page.frame_locator('.hub-frame-wrap iframe')
    canvas = root.locator('#stage')
    title = root.locator('#panel-title')
    target = root.locator('#controls [data-current=true]')

    def snap(name):
        page.screenshot(path=args.out/f'{width}-{name}.png', scale='css')

    def button(name):
        return root.get_by_role('button', name=name, exact=True)

    def volume():
        return canvas.evaluate('()=>level()')

    if mode == 'silent':
        root.locator('#sound-open').tap()
        root.locator('#mute').tap()
        button('完成').tap()
    root.locator('[data-run=archery]').tap()
    expect(root.locator('#goal')).to_contain_text('0 / 12')
    bounds(root.locator('#controls button, #pause, #game-sound'))
    snap('open')
    if mode == 'keyboard':
        for _ in range(3):
            canvas.press('1')
        expect(title).to_have_text('这一章还差一点')
        button('重试本章').tap()
        canvas.press('2')
        canvas.press('Escape')
        expect(title).to_have_text('已暂停')
        page.wait_for_timeout(320)
        assert volume() < .00001
        button('继续游戏').tap()
        expect(root.locator('#goal')).to_contain_text('1 / 12')

    peak = 0
    played = [1] if mode == 'keyboard' else []
    box = canvas.bounding_box()
    for i in range(len(played), 12):
        n = int(target.get_attribute('data-action'))
        played.append(n)
        if mode == 'timed' and i:
            delay = (6-i//4)*305
            if i == 1:
                page.wait_for_timeout(delay-196)
                snap('in-time')
            else:
                page.wait_for_timeout(delay-50)
        if mode == 'keyboard':
            canvas.press(str(n+1))
        elif i % 3 == 0:
            target.tap()
        else:
            y = 310 if i % 3 == 1 else 164
            page.touchscreen.tap(box['x']+box['width']*(200+280*n)/960,
                                 box['y']+box['height']*(128+y)/876)
        peak = max(peak, volume())
        if i < 11:
            expect(root.locator('#goal')).to_contain_text(f'{i+1} / 12')
    expect(title).to_have_text('练习完成')
    assert '3 颗心' in root.locator('#result-text').text_content()
    expected = 11 if mode == 'timed' else 0
    assert root.locator('#song .accent').count() == expected
    expect(root.locator('#result-score')).to_contain_text(str(1590+80*expected))
    notes = root.locator('#song span').evaluate_all('ns=>ns.map(n=>+n.dataset.note)')
    assert notes == played
    bounds(root.locator('#overlay button,#overlay a'))
    snap('complete')
    before = len(api)
    links = {}
    for name, suffix in [('保存音乐 · WAV', 'wav'), ('保存铃谱 · MIDI', 'mid')]:
        with page.expect_download() as event:
            root.get_by_role('link', name=name, exact=True).tap()
        links[suffix] = args.out/f'{width}-song.{suffix}'
        event.value.save_as(links[suffix])
    file_peak = verify_recording(links['wav'], links['mid'], notes)
    replay = 0
    if mode == 'silent':
        expect(button('听我的铃谱')).to_have_count(0)
        assert not peak and not volume()
    else:
        button('听我的铃谱').tap()
        expect(root.locator('#song .playing')).to_have_count(1)
        page.wait_for_timeout(480)
        assert canvas.evaluate("""()=>clip.currentTime>.28 && !clip.paused &&
              Math.abs(clip.currentTime/.305-[...document.querySelectorAll('#song span')].findIndex(e=>e.classList.contains('playing')))<1.2""")
        replay = volume()
        if mode != 'fallback':
            assert peak > .0001 and replay > .0001, (peak, replay)
        snap('playing')
        canvas.evaluate("""()=>{
            Object.defineProperty(document,'hidden',{value:true,configurable:true});
            document.dispatchEvent(new Event('visibilitychange'));
            delete document.hidden;
        }""")
        expect(root.locator('#song .playing')).to_have_count(0)
        page.wait_for_timeout(220)
        assert canvas.evaluate('()=>clip.paused') and volume() < .00001
    button('返回大厅').tap()
    expect(root.locator('#lobby')).to_be_visible()
    assert canvas.evaluate('()=>expired.size===1')
    assert canvas.evaluate("""()=>{
        const book=JSON.parse(localStorage.getItem('pocket-arcade-v1'));
        return !book || (!book.trilogy?.attempts && !book.played && !book.accents);
    }""")
    assert len(api) == before and not writes and not errors, (api, writes, errors)
    page.close()
    return {'width': width, 'height': height, 'mode': mode, 'notes': notes,
            'accents': expected, 'gamePeak': round(peak, 5), 'replayPeak': round(replay, 5),
            'wavPeak': file_peak, 'writes': writes, 'errors': errors}


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel='chrome', args=['--disable-background-networking'])
    results = {'chrome': browser.version, 'cases': []}
    for case in [(320, 568, 'quick'), (390, 844, 'timed'), (812, 375, 'silent'),
                 (1440, 900, 'keyboard'), (360, 740, 'fallback')]:
        result = run(browser, *case)
        print(result, flush=True)
        results['cases'].append(result)
    browser.close()
    (args.out/'results.json').write_text(json.dumps(results, indent=2), encoding='utf8')
