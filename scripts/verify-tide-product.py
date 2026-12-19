"""Exercise Tide Studio in a temporary guest browser. Only screenshots persist."""
import argparse
import base64
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url', nargs='?', default='http://127.0.0.1:5173')
parser.add_argument('--case', choices=('desktop', 'files', 'touch', 'fallback', 'layout', 'all'), default='all')
args = parser.parse_args()
BASE = args.url.rstrip('/')
OUT = Path('outputs/v7/tide') / urlsplit(BASE).hostname
OUT.mkdir(parents=True, exist_ok=True)
NO_WEBGL = """const original = HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext = function(kind, ...args) {
    return kind.includes('webgl') ? null : original.call(this, kind, ...args);
};"""
DENIED = """Element.prototype.requestFullscreen = () => Promise.reject(new Error('test restriction'));
const play = HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play = function() {
  return this.tagName === 'AUDIO' ? Promise.reject(new DOMException('test restriction','NotAllowedError')) : play.call(this);
};"""


def launch(browser, width, height, theme='classic', source='ready', *, reduced=True, init='', blocked=None):
    ctx = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True,
                              reduced_motion='reduce' if reduced else 'no-preference')
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE)
    page = ctx.new_page()
    page.set_default_timeout(16000)
    page.add_init_script("""
      window.failures = []; window.bells = []; window.privateRequests = [];
      window.addEventListener('error', e => failures.push(e.message));
      window.addEventListener('unhandledrejection', e => failures.push(String(e.reason)));
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) {
        bells.push(this.context);
        return start.apply(this,args);
      };
      const send = window.fetch;
      window.fetch = function(...args) {
        if (String(args[0]).includes('玻璃海') || String(args[1]?.body).includes('玻璃海')) privateRequests.push('fetch');
        return send.apply(this,args);
      };
    """)
    if init:
        page.add_init_script(init)
    if blocked:
        page.route(blocked, lambda route: route.abort())
    page.goto(BASE + '/?space=play&demo=tide&style=' + theme, wait_until='domcontentloaded')
    studio = page.locator('section[aria-label="潮汐剧场"]')
    expect(studio).to_have_attribute('data-source', source, timeout=22000)
    page.wait_for_function("document.fonts.status === 'loaded'")
    return page, studio


def finish(page):
    errors = page.evaluate('failures.concat(privateRequests)')
    assert not errors, errors
    page.context.close()


def button(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def field(scope, name):
    return scope.get_by_label(name, exact=True)


def capture(page, name):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
    page.screenshot(path=OUT / (name + '.png'))


def file_bytes(page, studio, action, ext):
    with page.expect_download() as result:
        button(studio, action).click()
    download = result.value
    assert download.suggested_filename.endswith(ext)
    return download.path().read_bytes()


def load(studio, raw, name='演出.json'):
    studio.locator('input[type=file]').set_input_files({'name': name, 'mimeType': 'application/json', 'buffer': raw})


def visibility(page, hidden):
    page.evaluate("""h=>{
      Object.defineProperty(document,'hidden',{value:h,configurable:true});
      document.dispatchEvent(new Event('visibilitychange'));
    }""", hidden)


def desktop(browser):
    page, r = launch(browser, 1440, 920)
    expect(r.locator('canvas')).to_have_count(1)
    expect(r.locator('output')).to_have_text('16:30')
    assert r.locator('audio').evaluate('a=>a.paused')
    button(r, '播放').click()
    page.wait_for_function("document.querySelector('output').value !== '16:30'")
    button(r, '暂停').click()
    button(r, '配乐').click()
    page.wait_for_function("!document.querySelector('audio').paused && bells.length >= 3")
    for key, expected in [('夜航','00:00'),('日出','06:00'),('晴昼','12:00'),('落日','18:00'),('鲸跃','20:00')]:
        button(r, key).click()
        expect(r.locator('output')).to_have_text(expected)
    pan = field(r, '镜头角度')
    pan.press('ArrowRight')
    expect(pan).to_have_value('1')
    button(r, '重置镜头').click()
    expect(pan).to_have_value('0')
    screen = r.locator('[data-movable]')
    bounds = screen.bounding_box()
    page.mouse.move(bounds['x'] + .35*bounds['width'], bounds['y'] + .5*bounds['height'])
    page.mouse.down()
    page.mouse.move(bounds['x'] + .6*bounds['width'], bounds['y'] + .5*bounds['height'], steps=5)
    page.mouse.up()
    assert 32 <= int(pan.input_value()) <= 33, pan.input_value()
    field(r, '亮度').press('ArrowLeft')
    expect(field(r,'亮度')).to_have_value('99')
    button(r, '夜航').click()
    expect(pan).to_have_value('0')
    button(r, '鲸跃').click()
    expect(field(r,'亮度')).to_have_value('99')
    button(r, '追鲸').click()
    expect(pan).to_have_value('0')
    button(r, '环岛').click()
    expect(pan).to_have_value('4')
    button(r, '重置亮度').click()
    expect(field(r, '亮度')).to_have_value('100')
    field(r,'片名').fill('玻璃海')
    field(r,'副题').fill('冬日光影展')
    button(r, '极光').click()
    button(r, '鲸跃时').click()
    capture(page,'director-classic')
    for theme in ('夜航实验室','灵感轨道','暖居小镇','经典工作台'):
        page.get_by_role('radio', name='切换为' + theme).click()
        expect(field(r,'片名')).to_have_value('玻璃海')
        expect(pan).to_have_value('4')
    button(r, '分享').click()
    page.wait_for_function("async()=> (await navigator.clipboard.readText()).includes('demo=tide')")
    url = page.evaluate('navigator.clipboard.readText()')
    params = parse_qs(urlsplit(url).query)
    assert params.get('demo') == ['tide'] and set(params) <= {'demo','space','style'}, params
    for key, ext in [('下载短片','mp4'),('下载动图','gif')]:
        link = r.get_by_role('link', name=key, exact=True)
        expect(link).to_have_attribute('href','/assets/hub/tide.'+ext)
        assert (page.request.head(BASE + '/assets/hub/tide.' + ext)).ok
    button(r,'重播').click()
    page.wait_for_function("document.querySelector('output').value !== '16:30'")
    visibility(page, True)
    page.wait_for_function("document.querySelector('audio').paused && bells.at(-1).state==='suspended'")
    at = r.locator('output').inner_text()
    page.wait_for_timeout(400)
    assert at == r.locator('output').inner_text()
    visibility(page, False)
    page.wait_for_function("!document.querySelector('audio').paused && bells.at(-1).state==='running'")
    button(r,'配乐').click()
    page.wait_for_function("document.querySelector('audio').paused && bells.at(-1).state==='closed'")
    button(r,'放映').click()
    expect(r.locator('dialog:modal [data-stage=true]')).to_be_visible()
    page.wait_for_function("document.fullscreenElement !== null")
    assert r.locator('[data-stage=true]').evaluate("p=>p.hasAttribute('data-idle')")
    capture(page,'stage')
    page.keyboard.press('Escape')
    page.wait_for_function("!document.fullscreenElement && !document.querySelector('dialog:modal')")
    expect(field(r, '片名')).to_have_value('玻璃海')
    button(r,'游戏与 Demo').click()
    expect(r).to_have_count(0)
    assert 'demo=tide' not in page.url
    finish(page)
    print('desktop, release, themes, share, visibility, audio, native fullscreen and return OK', flush=True)

def files(browser):
    page, r = launch(browser, 1370, 930, 'kinetic')
    for glyph in ('W','海'):
        field(r,'片名').fill(glyph * 18)
        field(r,'副题').fill(glyph * 36)
        text_bounds = r.locator('svg text').evaluate_all('rows=>rows.map(r=>[r.getBBox().x,r.getBBox().width])')
        assert len(text_bounds) == 2 and all(x >= 120 and x+w <= 1800 for x,w in text_bounds),text_bounds
    field(r,'片名').fill('玻璃海')
    field(r,'副题').fill('冬日光影展')
    button(r,'30 秒').click()
    button(r,'极光').click()
    button(r,'鲸跃时').click()
    field(r,'亮度').press('End')
    field(r,'场记').fill('<img src=x> & 按提示上台')
    button(r,'环岛').click()
    field(r,'镜头角度').press('ArrowRight')
    expect(r.locator('output')).to_have_text('20:00')
    field(r,'场记').fill('灯光收束，等主讲人上台')
    capture(page, 'project-kinetic')
    field(r,'场记').fill('<img src=x> & 按提示上台')
    raw = file_bytes(page, r, '保存项目', '.json')
    data = json.loads(raw)
    assert data['title'] == '玻璃海' and data['grade'] == 'violet' and data['reveal'] == 'crest'
    assert data['shots'][2] == {'pan': 5, 'light': 140, 'note': '<img src=x> & 按提示上台'}
    assert [s['pan'] for s in data['shots']] == [26,18,5,-22,-46,-8]
    html = file_bytes(page,r,'导出演出单','.html')
    sheet = page.context.new_page()
    sheet.set_viewport_size({'width':1230,'height':865})
    requests = []
    sheet.on('request', lambda request: requests.append(request.url))
    sheet.set_content(html.decode('utf-8'))
    expect(sheet.locator('tbody tr')).to_have_count(6)
    expect(sheet.locator('tbody tr').nth(2)).to_contain_text('<img src=x> & 按提示上台')
    expect(sheet.locator('body')).to_contain_text('3.375s – 9.375s')
    expect(sheet.locator('img, script, iframe')).to_have_count(0)
    assert requests == [], requests
    sheet.emulate_media(media='print')
    capture(sheet,'run-sheet')
    sheet.close()
    png = file_bytes(page,r,'透明片名','.png')
    assert png.startswith(b'\x89PNG')
    size = page.evaluate("""async b64=>{
      const blob = new Blob([Uint8Array.from(atob(b64),x=>x.charCodeAt(0))],{type:'image/png'});
      const image = await createImageBitmap(blob);
      const {width,height} = image;
      const ctx = new OffscreenCanvas(width,height).getContext('2d');
      ctx.drawImage(image,0,0);
      const pixels = ctx.getImageData(0,0,width,height).data;
      let ink=0, top=height, bottom=0, left=width, right=0;
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==0){
        const pt=(i-3)/4;
        const x=pt%width,y=Math.floor(pt/width);
        ink++; top=Math.min(y,top);bottom=Math.max(y,bottom);left=Math.min(x,left);right=Math.max(x,right);
      }
      image.close();return [width,height,ink,left,right,top,bottom];
    }""",base64.b64encode(png).decode('ascii'))
    assert size[:2] == [1920,1080] and 5000 < size[2] < 300000, size
    assert size[3] > 50 and size[4] < 1870 and 680 < size[5] < size[6] < 1060, size
    print('bytes for project, sheet and PNG',len(raw), len(html), len(png), 'alpha bounds',size, flush=True)
    # A fresh browser context has no state from the editor.
    finish(page)
    page, r = launch(browser, 1200, 840,'night-harbor')
    expect(field(r,'片名')).to_have_value('星鲸越塔')
    with page.expect_file_chooser() as chooser:
        button(r,'打开项目').click()
    chooser.value.set_files({'name':'开场.json','mimeType':'application/json','buffer':raw})
    expect(field(r,'片名')).to_have_value('玻璃海')
    button(r,'鲸跃').click()
    expect(field(r,'副题')).to_have_value('冬日光影展')
    expect(field(r,'镜头角度')).to_have_value('5')
    expect(field(r,'亮度')).to_have_value('140')
    expect(field(r,'场记')).to_have_value('<img src=x> & 按提示上台')
    assert json.loads(file_bytes(page, r, '保存项目', '.json')) == data
    button(r,'撤销导入').click()
    expect(field(r,'片名')).to_have_value('星鲸越塔')
    for invalid, name, message in [
        (raw, 'oops.txt', '16 KB'),(b'x' * 16385,'huge.json','16 KB'),
        (b'{','bad.json','无法读取 JSON'),(b'{}','no.json','格式'),
        (json.dumps({**data, 'version':2}).encode(),'later.json','格式'),
    ]:
        load(r,invalid,name)
        expect(r).to_contain_text(message)
        expect(field(r,'片名')).to_have_value('星鲸越塔')
    load(r,raw)
    expect(field(r,'片名')).to_have_value('玻璃海')
    field(r,'片名').fill('')
    field(r,'副题').fill('')
    expect(button(r,'透明片名')).to_be_disabled()
    field(r,'片名').fill('恢复输出')
    page.evaluate("()=>{HTMLCanvasElement.prototype.toBlob = cb=>cb(null)}")
    button(r,'透明片名').click()
    expect(r).to_contain_text('透明片名导出失败')
    assert json.loads(file_bytes(page,r,'保存项目','.json'))['title'] == '恢复输出'
    finish(page)
    print('fresh reload, import rollback, file limits, escaped cue, transparent image and failed export OK', flush=True)


def touch(browser):
    for width, height, theme in ((320,640,'classic'),(390,844,'night-harbor'),(812,375,'cozy'),(1024,768,'kinetic')):
        page, r = launch(browser, width, height, theme)
        frame = r.locator('[data-movable]')
        rect = frame.bounding_box()
        assert abs(rect['width']/rect['height'] - 16/9)<.02
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        button(r,'鲸跃').tap()
        expect(r.locator('output')).to_have_text('20:00')
        frame.scroll_into_view_if_needed()
        rect = frame.bounding_box()
        session = page.context.new_cdp_session(page)
        def finger(kind,x,y=.50):
            points = [] if kind in ('touchCancel','touchEnd') else [{
                'x':rect['x']+x*rect['width'],'y':rect['y']+y*rect['height'],'id':1}]
            session.send('Input.dispatchTouchEvent', {'type':kind,'touchPoints':points})
        finger('touchStart',.3)
        for step in range(1,6):
            finger('touchMove',.3+.04*step)
        finger('touchEnd',.5)
        assert 25 <= int(field(r, '镜头角度').input_value()) <= 27, (width, rect,field(r,'镜头角度').input_value())
        button(r,'重置镜头').tap()
        expect(field(r,'镜头角度')).to_have_value('0')
        if width == 390:
            page.evaluate('scrollTo({top:0,behavior:"instant"})')
            rect = frame.bounding_box()
            finger('touchStart',.55,.85)
            for step in range(1,6):
                finger('touchMove',.55+.006*step,.85-.14*step)
                page.wait_for_timeout(55)
            finger('touchEnd',.58,.15)
            page.wait_for_function('scrollY>30')
            expect(field(r,'镜头角度')).to_have_value('0')
        button(r,'追鲸').tap()
        field(r,'亮度').scroll_into_view_if_needed()
        if width < 500:
            small = frame.bounding_box()
            top = page.locator('.hub-topbar').bounding_box()
            assert small['y'] >= top['height'] and small['y']+small['height'] < height, (small,top)
        capture(page, 'edit-'+str(width))
        button(r,'放映').tap()
        expect(r.locator('dialog:modal')).to_have_count(1)
        page.touchscreen.tap(width//2,height//2)
        button(r.locator('dialog:modal'),'退出放映').tap()
        expect(r.locator('dialog:modal')).to_have_count(0)
        page.evaluate('scrollTo({top:0,behavior:"instant"})')
        button(r,'鲸跃').tap()
        page.evaluate('scrollTo({top:0,behavior:"instant"})')
        capture(page,'touch-'+str(width))
        finish(page)
        print('touch',width,height,theme,'OK',flush=True)

def fallback(browser):
    page, r = launch(browser, 390,844,'night-harbor',source='video',init=NO_WEBGL+DENIED)
    expect(r.locator('video')).to_be_visible()
    expect(field(r,'镜头角度')).to_be_disabled()
    expect(button(r,'环岛')).to_be_disabled()
    button(r,'播放').tap()
    page.wait_for_function("document.querySelector('video').currentTime > 0")
    button(r,'30 秒').tap()
    page.wait_for_function("document.querySelector('video').playbackRate === .6")
    button(r,'鲸跃').tap()
    expect(r.locator('output')).to_have_text('20:00')
    page.wait_for_function("""()=>{const v=document.querySelector('video');
        return !v.seeking && v.readyState>=2 && Math.abs(v.currentTime-2.625)<.1;}""")
    field(r,'片名').fill('玻璃海')
    button(r,'配乐').tap()
    expect(r).to_contain_text('配乐未能播放')
    button(r,'放映').tap()
    expect(r.locator('dialog:modal')).to_have_count(1)
    assert not page.evaluate('!!document.fullscreenElement')
    page.touchscreen.tap(190,355)
    button(r.locator('dialog:modal'),'退出放映').tap()
    expect(r).to_contain_text('系统全屏受限')
    visibility(page,True)
    page.wait_for_function("document.querySelector('video').paused")
    visibility(page,False)
    page.wait_for_function("!document.querySelector('video').paused")
    button(r,'日出').tap()
    page.wait_for_function("""()=>{const v=document.querySelector('video');
        return !v.seeking && v.readyState>=2 && Math.abs(v.currentTime-10.125)<.1;}""")
    page.evaluate('scrollTo({top:0,behavior:"instant"})')
    capture(page,'fixed-camera')
    saved = file_bytes(page, r,'保存项目','.json')
    assert json.loads(saved)['title']=='玻璃海'
    finish(page)
    page, r = launch(browser, 1280,840, 'kinetic',source='still',init=NO_WEBGL,blocked='**/assets/hub/tide.mp4')
    expect(r).to_contain_text('标准视频未能加载')
    expect(button(r,'放映')).to_be_disabled()
    load(r,saved)
    expect(field(r,'片名')).to_have_value('玻璃海')
    assert '玻璃海' in file_bytes(page,r,'导出演出单','.html').decode('utf-8')
    page.unroute('**/assets/hub/tide.mp4')
    button(r,'重试视频').click()
    expect(r).to_have_attribute('data-source','video')
    button(r,'播放').click()
    page.wait_for_function("document.querySelector('video').currentTime>0")
    finish(page)
    page, r = launch(browser,1200,800,'cozy',reduced=False)
    field(r,'片名').fill('保留片名')
    button(r,'环岛').click()
    button(r,'重播').click()
    page.wait_for_function("document.querySelector('output').value !== '16:30'")
    r.locator('canvas').evaluate("el=>el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    expect(r).to_have_attribute('data-source','video')
    expect(r.locator('canvas')).to_have_count(0)
    expect(field(r,'片名')).to_have_value('保留片名')
    page.wait_for_function("document.querySelector('video').currentTime>0")
    restored=json.loads(file_bytes(page,r,'保存项目','.json'))
    assert restored['shots'][2]['pan']==4
    finish(page)
    print('WebGL startup, context loss, video retry, restricted audio and page presentation OK',flush=True)


def layout(browser):
    page, r = launch(browser,1410,900,'classic',source='video',init=NO_WEBGL)
    sizes = [
        (320,568),(320,640),(360,660),(374,730),(375,667),(390,844),(412,915),(430,932),
        (568,320),(640,360),(667,375),(680,375),(681,375),(740,412),(768,1024),(800,375),
        (812,375),(844,390),(896,414),(910,600),(940,570),(941,570),(960,640),(1000,655),
        (1024,768),(1112,728),(1200,760),(1380,777),(1500,1020),(1920,1080),
    ]
    for w, h in sizes:
        page.set_viewport_size({'width':w,'height':h})
        page.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))")
        geometry = r.evaluate("""el=>{
          const rect = node => node.getBoundingClientRect();
          const controls = el.querySelectorAll('button, [type=text], fieldset, [role=group], dialog');
          const wide = [...controls].filter(n => rect(n).width &&
            (rect(n).left < 0 || rect(n).right > innerWidth || n.scrollWidth > n.clientWidth + 2));
          return {
            overflow: document.documentElement.scrollWidth - innerWidth,
            controls: wide.map(n=>n.getAttribute('aria-label') || n.innerText.slice(0,15)),
            combined: rect(document.querySelector('.hub-topbar')).height+rect(el.querySelector('[data-movable]')).height
          }
        }""")
        assert not geometry['controls'] and geometry['overflow'] <= 0 and geometry['combined'] <= h, (w,h,geometry)
        if w == 568:
            capture(page,'compact-568')
    finish(page)
    print('standard-film layout:',len(sizes),'sizes OK',flush=True)


with sync_playwright() as engine:
    chrome = engine.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
    print('Chrome',chrome.version,BASE,flush=True)
    for group in (desktop,files,touch,fallback,layout):
        if args.case in ('all',group.__name__):
            group(chrome)
    chrome.close()
