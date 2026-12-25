"""Drive the local finale in anonymous Chrome. Observe the game's own canvases and audio only."""
import argparse
import base64
import hashlib
import json
import struct
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


A, B, C, D = (60, 350), (300, 70), (60, 70), (300, 350)
FIRST = [[A, (60, 390), (120, 390), (120, 130), (300, 130), B],
         [B, (300, 130), (60, 130), C], [C, (120, 70), (120, 290), (300, 290), D]]
BAY = [[A, (120, 250), (300, 270), D], [D, (240, 350), (240, 110), (180, 110), B],
       [B, (240, 170), (60, 130), C]]
OBSERVE = """
window.log={frames:0, changes:[], clicks:[], notes:0};
const clear=CanvasRenderingContext2D.prototype.clearRect;
CanvasRenderingContext2D.prototype.clearRect=function(...args){
  if(this.canvas.matches('[data-short-game] canvas[tabindex]')) log.frames++;
  return clear.apply(this,args);
};
for(const name of ['focus','blur','visibilitychange']){
  (name==='visibilitychange'?document:window).addEventListener(name,e=>log.changes.push([name,document.hidden,e.isTrusted]));
}
window.addEventListener('click',e=>{
  const btn=e.target.closest('[data-short-game] button');
  if(btn)log.clicks.push(btn.getAttribute('aria-label')||btn.textContent);
},true);
window.meters=new Map();
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dest,...args){
  const result=connect.call(this,dest,...args),ctx=this.context;
  if(dest===ctx.destination){
    if(!meters.has(ctx))meters.set(ctx,ctx.createAnalyser());
    connect.call(this,meters.get(ctx));
    log.notes++;
  }
  return result;
};
window.peak=()=>Math.max(0,...Array.from(meters,([ctx,meter])=>{
  if(ctx.state!=='running')return 0;
  const data=new Float32Array(meter.fftSize);
  meter.getFloatTimeDomainData(data);
  return Math.max(...data.map(Math.abs));
}));
window.record=()=>{
  const [ctx,meter]=[...meters].at(-1);
  const dest=ctx.createMediaStreamDestination();
  connect.call(meter,dest);
  const rec=new MediaRecorder(dest.stream);
  rec.start();
  window.stopRecording=()=>new Promise(resolve=>{
    rec.ondataavailable=async e=>{
      const reader=new FileReader();
      reader.onloadend=()=>resolve(reader.result.split(',')[1]);
      reader.readAsDataURL(e.data);
      meter.disconnect(dest);
      dest.stream.getTracks().forEach(track=>track.stop());
    };
    rec.stop();
  });
};
"""


def verify(browser, args, width, height, mode, theme):
    mobile, reduced = width < 1000, mode == 'reduced'
    video = mode == 'record'
    print(width, mode, flush=True)
    size = {'width': width, 'height': height}
    options = {'record_video_dir': str(args.out), 'record_video_size': size} if video else {}
    context = browser.new_context(viewport=size, has_touch=mobile, is_mobile=mobile,
                                  device_scale_factor=2 if width <= 390 else 1,
                                  reduced_motion='reduce' if reduced else 'no-preference', **options)
    page = context.new_page()
    page.set_default_timeout(10000)
    errors, blocked = [], []
    page.on('pageerror', lambda error: errors.append(str(error)))

    def guest(route):
        req = route.request
        url = urlsplit(req.url)
        if req.method != 'GET' or url.netloc != urlsplit(args.base).netloc:
            blocked.append([req.method, url.path])
            return route.abort()
        if url.path == '/api/hub/session':
            return route.fulfill(json={'authenticated': False, 'userId': None})
        if url.path.startswith('/api/'):
            blocked.append(url.path)
            return route.abort()
        return route.continue_()

    page.route('**/*', guest)
    page.add_init_script(OBSERVE)
    if reduced or mode == 'silent':
        page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(t,...args){
              return t.includes('webgl')?null:get.call(this,t,...args);
            }""")
    if mode == 'silent':
        page.add_init_script('window.AudioContext=undefined;')
    session = page.context.new_cdp_session(page)
    page.goto(args.base.rstrip('/')+'/?space=play&app=mistbound-letters&style='+theme,
              wait_until='domcontentloaded')
    root = page.locator('[data-short-game="mistbound-letters"]')
    board = root.locator('canvas[tabindex]')
    score = root.locator('header b')
    report = {'width': width, 'height': height, 'mode': mode, 'theme': theme}
    replay = '重听船号' if reduced else '回放航线'

    def button(name):
        return root.get_by_role('button', name=name, exact=True)

    def press(name):
        btn = button(name)
        if mobile:
            btn.tap()
        else:
            btn.press('Enter')

    def picture(name):
        page.screenshot(path=args.out/f'{width}-{mode}-{name}.png', scale='css')

    def fingerprint():
        data = board.evaluate('canvas=>canvas.toDataURL()')
        return hashlib.sha256(data.encode()).hexdigest()

    def card(phase):
        with page.expect_download() as event:
            press('保存纪念卡')
        path = args.out/f'{width}-{mode}-{phase}.png'
        event.value.save_as(path)
        data = path.read_bytes()
        assert data.startswith(b'\x89PNG') and struct.unpack('>II', data[16:24]) == (1080, 1440)
        return hashlib.sha256(data).hexdigest()

    def sail(routes, target):
        for leg, points in enumerate(routes):
            box = board.bounding_box()
            for i, (x, y) in enumerate(points):
                pt = {'x': box['x']+x*box['width']/360, 'y': box['y']+y*box['height']/420}
                if mobile:
                    session.send('Input.dispatchTouchEvent', {
                        'type': 'touchMove' if i else 'touchStart', 'touchPoints': [pt]})
                else:
                    page.mouse.move(**pt)
                    if not i:
                        page.mouse.down()
            if mobile:
                session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            else:
                page.mouse.up()
            if leg == 0:
                assert board.bounding_box() == box, (box, board.bounding_box())
                if mode == 'silent' and routes is FIRST:
                    expect(root.get_by_role('status').filter(has_text='声音暂不可用')).to_be_visible()
                    expect(button('开启声音')).to_have_accessible_description('声音暂不可用，可静音游玩。')
                    expect(root.locator('header p').first).to_have_text('按住船拖动，绕开红圈到亮岛。')
                    picture('quiet')
        expect(score).to_have_text(target)
        expect(root.get_by_role('heading', name='挑战成功')).to_be_visible()
        expect(button(replay)).to_be_visible()
        expect(button('原作与存档')).to_be_visible()
        bad = root.locator('button:visible,canvas[tabindex]').evaluate_all("""items=>items.filter(e=>{
          const {left,right,top,bottom,width,height}=e.getBoundingClientRect();
          return width<44||height<44||left<0||top<0||right>innerWidth+1||bottom>innerHeight+1;
        }).map(e=>[e.innerText,e.getBoundingClientRect()])""")
        assert not bad, bad
        assert board.evaluate("""e=>{
          const r=e.getBoundingClientRect();
          return [.2,.5,.8].every(x=>[.2,.5,.8].every(y=>
            document.elementFromPoint(r.left+x*r.width,r.top+y*r.height)===e));
        }""")

    expect(root.locator('header strong')).to_contain_text('从邮船起划')
    expect(root.locator('canvas[aria-hidden]')).to_have_attribute(
        'data-model-ready', 'false' if reduced or mode == 'silent' else 'true')
    before = page.evaluate('log.notes')
    assert before == 0
    initial_blocked = len(blocked)
    sail(FIRST, '390 分')
    assert page.evaluate('log.clicks') == []
    start = page.evaluate('performance.now()')
    press('下一航 · 暮潮湾')
    expect(score).to_have_text('0 分')
    report['nextMs'] = round(page.evaluate('performance.now()')-start)
    assert report['nextMs'] < 2500
    assert page.evaluate('[...meters.keys()].every(c=>c.state==="closed")')
    sail(BAY, '480 分')
    assert page.evaluate('log.clicks') == ['下一航 · 暮潮湾']
    picture('arrival')
    if video:
        page.evaluate('record()')
    press(replay)
    page.wait_for_timeout(285)
    picture('letter')
    mid = fingerprint()
    report['peak'] = page.evaluate('peak()')
    assert (report['peak'] > .0001) == (mode != 'silent')
    if video:
        page.wait_for_timeout(650)
        picture('beacon')
        page.wait_for_timeout(1100)
        picture('reply')
        page.wait_for_timeout(1680)
        (args.out/'song.webm').write_bytes(base64.b64decode(page.evaluate('stopRecording()')))
    elif not reduced:
        page.wait_for_timeout(3380)
    still = fingerprint()
    assert (mid == still) == reduced
    picture('still')
    frames = page.evaluate('log.frames')
    page.wait_for_timeout(270)
    assert fingerprint() == still and page.evaluate('log.frames') == frames
    report['still'] = still
    press(replay)
    press(replay)
    if video or reduced:
        during = card('during')
        page.wait_for_timeout(3630 if video else 100)
        after = card('after')
        assert during == after, (during, after)
        report['card'] = after
        assert fingerprint() == still
    if mode == 'silent':
        expect(button('开启声音')).to_be_visible()
        assert page.evaluate('log.notes') == 0
    else:
        press('静音')
        page.wait_for_timeout(180)
        notes = page.evaluate('log.notes')
        if reduced:
            expect(button(replay)).to_be_disabled()
        else:
            press(replay)
        assert page.evaluate('peak()') == 0 and page.evaluate('log.notes') == notes
        press('开启声音')
        page.wait_for_timeout(650)
        assert page.evaluate('peak()') < .0001
        press(replay)
        page.wait_for_function('peak()>.001')
        # Headless Chrome keeps tabs visible. Use native focus changes with
        # focus emulation disabled, then separately exercise simulated hiding.
        session.send('Emulation.setFocusEmulationEnabled', {'enabled': False})
        tab = context.new_page()
        tab.bring_to_front()
        page.wait_for_timeout(200)
        assert page.evaluate('peak()') == 0
        page.bring_to_front()
        tab.close()
        if video:
            tab.video.delete()
        page.wait_for_timeout(220)
        assert page.evaluate('log.changes.some(([name,,trusted])=>name==="blur"&&trusted)')
        assert page.evaluate('log.changes.some(([name,,trusted])=>name==="focus"&&trusted)')
        assert page.evaluate('peak()') == 0
        assert fingerprint() == still
        press(replay)
        page.wait_for_function('peak()>.001')
        page.evaluate("""Object.defineProperty(document,'hidden',{value:true,configurable:true});
            document.dispatchEvent(new Event('visibilitychange'));""")
        page.wait_for_timeout(200)
        assert page.evaluate('peak()') == 0
        page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
        page.wait_for_timeout(100)
        report['lifecycle'] = page.evaluate('log.changes')
        assert ['visibilitychange', True, False] in report['lifecycle']
        assert page.evaluate('peak()') == 0
        assert fingerprint() == still
        press(replay)
        page.wait_for_function('peak()>.001')
        if not reduced:
            page.wait_for_timeout(240)
            assert fingerprint() != still
    press('再玩一次')
    expect(root.locator('header strong')).to_contain_text('暮潮湾')
    expect(score).to_have_text('0 分')
    assert page.evaluate('[...meters.keys()].every(c=>c.state==="closed")')
    report['clicks'] = page.evaluate('log.clicks')
    report['before'] = blocked[:initial_blocked]
    assert not errors and not blocked[initial_blocked:], (errors, blocked)
    clip = page.video
    context.close()
    if video:
        clip.save_as(args.out/'finale-390.webm')
        clip.delete()
    print(report, flush=True)
    return report


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5173')
    parser.add_argument('--out', default=Path('outputs/v8/voyage-replay/check'), type=Path)
    parser.add_argument('--mode', choices=['touch', 'record', 'reduced', 'keyboard', 'silent'])
    arguments = parser.parse_args()
    if urlsplit(arguments.base).hostname not in ('127.0.0.1', 'localhost', '::1'):
        parser.error('Use a local development server')
    arguments.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        chrome = p.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        checks = []
        for case in [(320, 568, 'touch', 'night-harbor'), (390, 844, 'record', 'night-harbor'),
                     (812, 375, 'reduced', 'classic'), (1440, 900, 'keyboard', 'cozy'),
                     (320, 568, 'silent', 'kinetic')]:
            if not arguments.mode or arguments.mode == case[2]:
                checks.append(verify(chrome, arguments, *case))
        results = {'chrome': chrome.version, 'checks': checks}
        chrome.close()
        name = arguments.mode or 'results'
        (arguments.out/(name+'.json')).write_text(json.dumps(results, indent=2, ensure_ascii=False), encoding='utf8')
