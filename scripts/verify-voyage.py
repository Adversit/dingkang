"""Play the tide charts in a clean local Chrome profile. No account or API traffic."""
import argparse
import base64
import json
import struct
import wave
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--base', default='http://127.0.0.1:5173')
parser.add_argument('--out', type=Path, default=Path('outputs/v8/arcade/voyage'))
args = parser.parse_args()
base = urlsplit(args.base)
if base.hostname not in ('127.0.0.1', 'localhost', '::1'):
    parser.error('Use a local development server')
args.out.mkdir(parents=True, exist_ok=True)

PORTS = ['晴帆港', '暮潮湾', '星夜峡', '薄雾岛']
A, B, C, D = (60, 350), (300, 70), (60, 70), (300, 350)
ROUTES = [
    [[A, (120, 350), (120, 130), (300, 130), B], [B, (300, 130), (60, 130), C],
     [C, (120, 70), (120, 290), (300, 290), D]],
    [[A, (120, 250), (300, 270), D], [D, (240, 350), (240, 110), (180, 110), B],
     [B, (240, 170), (60, 130), C]],
    [[C, (60, 190), (184, 186), (140, 190), (140, 290), (300, 290), D],
     [D, (300, 300), (118, 300), (118, 244), (118, 350), A],
     [A, (120, 350), (120, 190), (220, 190), (220, 110), (260, 110), B]],
    [[D, (240, 350), (220, 230), (180, 230), (130, 210), (130, 130), (60, 130), C],
     [C, (60, 130), (240, 130), (260, 170), (300, 170), B],
     [B, (220, 70), (220, 230), (120, 230), (60, 270), A]],
]

# This analyser receives only the local game's output, never a microphone or desktop source.
PROBE = """
window.audioSessions = new Map();
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(node,...args) {
  const ret=connect.call(this,node,...args),ctx=this.context;
  if(node===ctx.destination) {
    if(!audioSessions.has(ctx))audioSessions.set(ctx,ctx.createAnalyser());
    connect.call(this,audioSessions.get(ctx));
  }
  return ret;
};
window.level=()=>Math.max(0,...Array.from(audioSessions,([ctx,meter])=>{
  if(ctx.state!=='running')return 0;
  const data=new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(data);
  return Math.max(...data.map(Math.abs));
}));
window.recordHorn=()=>{
  const [ctx,meter]=[...audioSessions].at(-1);
  const tap=ctx.createMediaStreamDestination();
  connect.call(meter,tap);
  const rec=new MediaRecorder(tap.stream);
  rec.start();
  window.finishHorn=()=>new Promise(resolve=>{
    rec.ondataavailable=async e=>{
      const buffer=await ctx.decodeAudioData(await e.data.arrayBuffer());
      const samples=buffer.getChannelData(0);
      const bytes=new Int16Array(samples.length);
      for(let i=0;i<samples.length;i++)bytes[i]=Math.round(32767*Math.max(-1,Math.min(1,samples[i])));
      const data=new Uint8Array(bytes.buffer);
      let chars='';
      for(let i=0;i<data.length;i+=16000)chars+=String.fromCharCode(...data.subarray(i,i+16000));
      meter.disconnect(tap);
      tap.stream.getTracks().forEach(track=>track.stop());
      resolve([buffer.sampleRate,btoa(chars)]);
    };
    rec.stop();
  });
};
"""


def run(browser, width, height, mode, theme):
    print(width, height, mode, theme, flush=True)
    page = browser.new_page(viewport={'width': width, 'height': height},
                            is_mobile=width < 1000, has_touch=width < 1000,
                            reduced_motion='reduce' if mode == 'fallback' else 'no-preference')
    page.set_default_timeout(15000)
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
        if mode == 'fallback' and target.path.endswith('/ship-medium.glb'):
            return route.abort()
        return route.continue_()

    page.route('**/*', guest)
    page.add_init_script(PROBE)
    page.goto(args.base.rstrip('/')+'/?space=play&app=mistbound-letters&style='+theme,
              wait_until='domcontentloaded')
    root = page.locator('[data-short-game="mistbound-letters"]')
    canvas = root.locator('canvas[tabindex]')
    models = root.locator('canvas[aria-hidden]')
    status, score = root.locator('header strong'), root.locator('header b')
    touch = page.context.new_cdp_session(page) if width < 1000 else None
    result = {'width': width, 'height': height, 'mode': mode, 'theme': theme,
              'scores': [], 'peak': 0, 'writes': writes, 'errors': errors}

    def snap(name):
        page.screenshot(path=args.out/f'{width}-{name}.png', scale='css')

    def button(name):
        return root.get_by_role('button', name=name, exact=True)

    def press(name):
        action = button(name)
        if touch:
            action.tap()
        else:
            action.click()

    def bounds():
        bad = root.locator('button:visible,canvas[tabindex]').evaluate_all("""items=>items.filter(e=>{
          const {left,right,top,bottom,width,height}=e.getBoundingClientRect();
          return width<44||height<44||left<0||top<0||right>innerWidth+1||bottom>innerHeight+1;
        }).map(e=>[e.innerText,e.getBoundingClientRect()])""")
        assert not bad, bad
        assert root.evaluate('el=>el.scrollWidth<=el.clientWidth+1')

    def swipe(points, cancel=False):
        box = canvas.bounding_box()
        for i, (x, y) in enumerate(points):
            pt = {'x': box['x']+x*box['width']/360, 'y': box['y']+y*box['height']/420}
            if touch:
                touch.send('Input.dispatchTouchEvent', {
                    'type': 'touchMove' if i else 'touchStart', 'touchPoints': [pt]})
            else:
                page.mouse.move(**pt)
                if not i:
                    page.mouse.down()
        if touch:
            touch.send('Input.dispatchTouchEvent', {
                'type': 'touchCancel' if cancel else 'touchEnd', 'touchPoints': []})
        else:
            page.mouse.up()

    def card(index):
        with page.expect_download() as event:
            press('保存纪念卡')
        path = args.out/f'{width}-chart-{index}.png'
        event.value.save_as(path)
        data = path.read_bytes()
        assert data[:8] == bytes.fromhex('89504E470D0A1A0A')
        assert struct.unpack('>II', data[16:24]) == (1080, 1440)
        assert b'tEXt' not in data and b'iTXt' not in data

    expect(status).to_contain_text('船体 3/3')
    expect(models).to_have_attribute('data-model-ready', 'false' if mode == 'fallback' else 'true')
    assert page.evaluate('audioSessions.size===0')
    before = len(api)
    for index, journeys in enumerate(ROUTES):
        if index:
            press('下一航 · '+PORTS[index])
            expect(status).to_contain_text(PORTS[index])
            expect(score).to_have_text('0 分')
        snap(f'open-{index}')
        bounds()
        if index == 0:
            box = canvas.bounding_box()
            swipe([A])
            swipe([(78, 342), (81, 346)])
            expect(status).to_contain_text('从邮船起划')
            assert canvas.bounding_box() == box
            snap('still-docked')
        if index == 1:
            box = canvas.bounding_box()
            swipe([A, (120, 260), (152, 238)])
            expect(status).to_contain_text('船体 3/3 · 金标已亮')
            snap('near-reef')
            swipe([(163, 227)])
            expect(status).to_contain_text('船体 3/3 · 金标已亮')
            snap('tap')
            swipe([(163, 227), (157, 233)])
            expect(status).to_contain_text('船体 3/3 · 金标已亮')
            assert canvas.bounding_box() == box
            snap('short-stroke')
            swipe([(146, 244), (300, 270), D])
            expect(score).to_have_text('160 分')
            press('暂停游戏')
            press('重新开始')
            expect(status).to_contain_text(PORTS[index])
            expect(score).to_have_text('0 分')
            result['regrab'] = True
        if index == 1 and mode == 'retry':
            box = canvas.bounding_box()
            swipe([A, (180, 343)])
            expect(status).to_contain_text('触礁')
            assert canvas.bounding_box() == box, (box, canvas.bounding_box())
            swipe(journeys[0])
            expect(score).to_have_text('150 分')
            press('暂停游戏')
            press('重新开始')
            expect(status).to_contain_text(PORTS[index])
            swipe([A, (120, 250)], cancel=True)
            expect(status).to_contain_text('金标已亮')
            swipe([A, (180, 343)])
            expect(status).to_contain_text('船体 3/3')
            swipe([(120, 250), (180, 210)])
            expect(status).to_contain_text('船体 2/3')
            for _ in range(2):
                swipe([A, (180, 343)])
            expect(root.get_by_role('heading', name='本局结束')).to_be_visible()
            expect(root.get_by_role('button', name='下一航')).to_have_count(0)
            press('再玩一次')
            expect(status).to_contain_text(PORTS[index])
            press('静音')
            page.wait_for_timeout(180)
            assert page.evaluate('level()') < .00001
            press('开启声音')
        for leg, journey in enumerate(journeys):
            if mode == 'keyboard' and index == 1 and leg == 0:
                for move, count in [('Right', 3), ('Up', 5), ('Right', 9), ('Down', 4)]:
                    for _ in range(count):
                        canvas.press('Arrow'+move)
            else:
                if mode == 'full' and index == 1 and leg == 2:
                    page.evaluate('recordHorn()')
                swipe(journey)
            expect(status).to_contain_text(f'送信 {leg+1}/3 · 船体 3/3')
            expect(score).to_have_text(str((leg+1)*(160 if index else 130))+' 分')
            result['peak'] = max(result['peak'], round(page.evaluate('level()'), 5))
            if leg == 1:
                snap(f'signals-{index}')
        if mode == 'full' and index == 1:
            page.wait_for_timeout(2150)
            rate, blob = page.evaluate('finishHorn()')
            with wave.open(str(args.out/'signal.wav'), 'wb') as wav:
                wav.setnchannels(1)
                wav.setsampwidth(2)
                wav.setframerate(rate)
                wav.writeframes(base64.b64decode(blob))
        expect(root.get_by_role('heading', name='挑战成功')).to_be_visible()
        if index:
            expect(root.locator('header p').first).to_have_text(PORTS[index]+' · 金标 3/3')
        bounds()
        snap(f'win-{index}')
        result['scores'].append(score.inner_text())
        if mode == 'full' or (index == 1 and mode == 'fallback'):
            card(index)
        if mode == 'retry' and index == 1:
            press('再玩一次')
            expect(status).to_contain_text(PORTS[index])
            expect(score).to_have_text('0 分')
            break
        if index == 3:
            press('下一航 · '+PORTS[0])
            expect(status).to_contain_text('从邮船起划')
            expect(score).to_have_text('0 分')
    assert result['peak'] > .0001
    assert len(api) == before and not writes and not errors, (api, writes, errors)
    page.close()
    return result


with sync_playwright() as pw:
    chrome = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
    results = {'chrome': chrome.version, 'cases': []}
    for case in [(320, 568, 'retry', 'night-harbor'), (390, 844, 'full', 'kinetic'),
                 (812, 375, 'fallback', 'classic'), (1440, 900, 'keyboard', 'cozy')]:
        outcome = run(chrome, *case)
        print(outcome, flush=True)
        results['cases'].append(outcome)
    chrome.close()
    (args.out/'results.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf8')
