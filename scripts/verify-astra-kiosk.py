"""Exercise the real curator, downloaded exhibition files and an isolated offline device."""
import argparse
import base64
from hashlib import sha256
import json
from pathlib import Path
import re
from time import monotonic
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('base', nargs='?', default='http://127.0.0.1:5175')
parser.add_argument('--case', choices=['all', 'editor', 'device', 'failure', 'handoff'], default='all',
                    help='device, failure and handoff reopen files saved by editor')
parser.add_argument('--browser', choices=['chrome','msedge'], default='chrome')
args = parser.parse_args()
base = args.base.rstrip('/')
out = Path('outputs/v7/astra-kiosk', str(urlsplit(base).port or urlsplit(base).hostname)).resolve()
out.mkdir(exist_ok=True, parents=True)
url = base + '/?space=play&demo=astra'
beat_frequency = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26]
probe = """window.meter = {peak:0,contexts:[],tones:[],errors:[],violations:[],frames:0,permissions:0};
addEventListener('securitypolicyviolation',e=>meter.violations.push(e.violatedDirective));
addEventListener('error',e=>meter.errors.push(String(e.message)));
for(const api of ['getUserMedia','getDisplayMedia']) {
  if(navigator.mediaDevices) navigator.mediaDevices[api] = () => {meter.permissions++; return Promise.reject();};
}
const raf=window.requestAnimationFrame;
window.requestAnimationFrame = f=>raf(t=>{meter.frames++;f(t)});
const start=OscillatorNode.prototype.start;
OscillatorNode.prototype.start=function(time){
  if (meter.tones.at(-1)?.time!==time) {
    const tone={time, freq:this.frequency.value};
    meter.tones.push(tone);
    queueMicrotask(()=>{
      const keys=Array.from(document.querySelectorAll('.strings button'));
      const active=document.querySelector('[aria-current=step]');
      tone.key=keys.indexOf(active);
      tone.note=Number(active?.dataset.note);
    });
  }
  return start.call(this,time);
};
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dest,...args){
  const ctx=this.context;
  if(dest===ctx.destination && !meter.contexts.includes(ctx)){
    meter.contexts.push(ctx);
    const analyser=ctx.createAnalyser(), data=new Float32Array(1024);
    connect.call(this,analyser);
    const timer=setInterval(()=>{
      if(ctx.state==='closed') {clearInterval(timer);return;}
      analyser.getFloatTimeDomainData(data);
      for(const value of data)meter.peak=Math.max(meter.peak,Math.abs(value));
    },20);
  }
  return connect.call(this,dest,...args);
};
"""


def button(place, name):
    return place.get_by_role('button', name=name, exact=True)


def make_page(browser, width, height, offline=False, reduced=True, extra=''):
    context = browser.new_context(offline=offline, viewport={'width':width,'height':height}, has_touch=True,
                                  reduced_motion='reduce' if reduced else 'no-preference')
    page = context.new_page()
    page.set_default_timeout(10000)
    page.add_init_script(probe + extra)
    page.failures = []
    page.requests_seen = []
    page.on('pageerror', lambda error: page.failures.append(str(error)[:200]))
    context.on('request', lambda req: page.requests_seen.append((req.method, req.url)))
    return page


def until(page, predicate, timeout=5):
    # wait_for_function uses eval in the document. Poll observable values
    # from the browser instead, with the exhibit's own CSP fully active.
    deadline = monotonic()+timeout
    while monotonic()<deadline:
        if predicate():
            return
        page.wait_for_timeout(50)
    raise AssertionError('Timed out waiting for observable browser state')


def finish(page, *, offline_path=None, expect_violation=False):
    assert not page.failures, page.failures
    if offline_path:
        assert page.requests_seen == [('GET', offline_path.as_uri())], page.requests_seen
        assert not page.evaluate('meter.permissions')
        assert not page.evaluate('meter.errors'), page.evaluate('meter.errors')
        violations = page.evaluate('meter.violations')
        assert bool(violations) == expect_violation, violations
        if expect_violation:
            assert violations == ['script-src-elem'], violations
    page.context.close()


def score(place):
    keys = place.get_by_role('group', name='八拍旋律').locator('button')
    return keys.evaluate_all("buttons=>buttons.map(b=>Number(b.getAttribute('aria-label').slice(-1))-1)")


def sample(canvas):
    return canvas.evaluate("""el=>{
      const d=el.getContext('2d').getImageData(230,230,620,620).data;
      let hash=0;
      for(let i=0;i<d.length;i+=124)hash=(Math.imul(hash,31)+d[i])|0;
      return hash;
    }""")


def studio(browser, width=1440, height=920, params=''):
    page = make_page(browser, width, height)
    page.goto(url+params, wait_until='domcontentloaded')
    root = page.get_by_role('region',name='Astra 万花琴',exact=True)
    expect(root.locator('canvas[role="button"]')).to_have_attribute('data-state','ready',timeout=20000)
    expect(button(root,'离线展演')).to_be_enabled()
    return page, root


def fit(place):
    layout = place.locator('main').evaluate("""main=>{
      const box=node=>{ const r=node.getBoundingClientRect(); return [r.x,r.y,r.width,r.height].map(Math.round) };
      return {view:[innerWidth,innerHeight],page:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
        mirror:box(main.querySelector('canvas')),controls:box(main.querySelector('nav')),
        actions:[...main.querySelectorAll('nav button')].map(box)};
    }""")
    w,h = layout['view']
    assert layout['page'][0] <= w+1 and layout['page'][1] <= h+1,layout
    x,y,side,diameter = layout['mirror']
    assert x >= 0 and y >= 0 and min(side,diameter) >= 130 and abs(side-diameter) <= 2,layout
    for left,top,width,height in layout['actions']:
        assert min(width,height) >= 44 and left >= 0 and top >= 0 and left+width <= w+1 and top+height <= h+1,layout
    return layout['view']


def open_editor(root):
    button(root,'离线展演').tap()
    panel = root.locator('dialog[open]')
    expect(panel).to_be_visible()
    expect(panel.get_by_role('textbox',name='展名')).to_be_visible()
    return panel


def preview(page, panel):
    button(panel,'预览离线展品').click()
    window = panel.locator('iframe')
    expect(window).to_be_visible()
    assert window.get_attribute('sandbox') == 'allow-scripts' and not window.get_attribute('src')
    frame = window.element_handle().content_frame()
    expect(frame.locator('main')).to_be_visible()
    save = panel.get_by_role('button', name=re.compile('下载 HTML'))
    expect(save).to_be_enabled()
    bounds = save.bounding_box()
    assert bounds['x']>=0 and bounds['y']+bounds['height']<=page.viewport_size['height']+1, bounds
    fit(frame)
    return frame, save


def download(page,panel,save,key):
    path = out / (key + '.html')
    with page.expect_download() as pending:
        save.click()
    event = pending.value
    assert event.suggested_filename.endswith('.html') and '/' not in event.suggested_filename
    event.save_as(path)
    assert path.stat().st_size <= 5*1024*1024
    text = path.read_text(encoding='utf8')
    assert panel.locator('iframe').get_attribute('srcdoc') == text
    for tag in ('script','style'):
        body, = re.findall('<'+tag+'>(.*?)</'+tag+'>', text, re.S)
        digest = base64.b64encode(sha256(body.encode('utf8')).digest()).decode('ascii')
        assert tag+"-src 'sha256-"+digest+"'" in text
    config = json.loads(re.search('<template id="edition">(.*?)</template>',text,re.S).group(1))
    print(key, path.stat().st_size, 'bytes', config['art']['kind'], config['recipe'], flush=True)
    return path,config


def open_file(browser,path,width=1440,height=900,reduced=False,extra=''):
    page = make_page(browser, width, height, offline=True, reduced=reduced, extra=extra)
    page.goto(path.as_uri(),wait_until='domcontentloaded')
    expect(page.locator('main')).to_be_visible()
    fit(page)
    assert page.evaluate("meter.contexts.length===0")
    return page


def editor(browser):
    page,root = studio(browser)
    site_canvas = root.locator('canvas[role="button"]')
    for index,(film,number,w,h) in enumerate([
        ('珐琅','1969.285',1440,920), ('云纹','1976.1087',390,844), ('百鸟','1960.276',812,375),
    ]):
        page.set_viewport_size({'width':w,'height':h})
        button(root,film).click()
        expect(site_canvas).to_have_attribute('data-state','ready')
        root.get_by_role('slider').press('End')
        site_canvas.press('ArrowRight')
        site_canvas.press('Enter')
        original = score(root)
        panel = open_editor(root)
        expect(root).to_have_attribute('data-run','idle')
        title = panel.get_by_role('textbox',name='展名')
        if index == 0:
            for bad in ('  ', '花'*25):
                title.fill(bad)
                button(panel,'预览离线展品').click()
                expect(panel.get_by_role('alert')).to_contain_text('展名')
                expect(panel.locator('iframe')).to_have_count(0)
            title.fill('珐琅花影')
        page.screenshot(path=out/f'editor-{w}.png')
        frame,save = preview(page,panel)
        assert score(frame)==original
        assert frame.evaluate("!meter.contexts.length && !meter.violations.length")
        page.screenshot(path=out/f'preview-{w}.png')
        button(frame,'展签').click()
        expect(frame.locator('#credit')).to_contain_text(number)
        expect(frame.locator('#credit')).to_contain_text('CC0 1.0')
        button(frame,'收起展签').click()
        frame.locator('main canvas').press('Enter')
        until(page,lambda: frame.evaluate("meter.peak>0.001"))
        assert score(frame)!=original
        path,config = download(page,panel,save,'film-'+str(index))
        assert config['recipe'].endswith('.144.'+''.join(map(str,original)))
        assert config['art']['kind']=='film'
        button(panel,'关闭离线展演').click()
        assert frame.is_detached() and score(root)==original
        standalone = open_file(browser,path,w,h)
        assert score(standalone)==original
        expect(standalone.locator('h1')).to_have_text(config['title'])
        standalone.wait_for_timeout(400)
        standalone.screenshot(path=out/f'film-{index}.png')
        button(standalone,'展签').tap()
        expect(standalone.locator('#credit')).to_contain_text(number)
        expect(standalone.locator('#credit')).to_contain_text('CC0 1.0')
        standalone.screenshot(path=out/f'label-{index}.png')
        finish(standalone,offline_path=path)
    finish(page)

    page,root = studio(browser,320,640,'&indigo=18911')
    expect(root).to_have_attribute('data-source','indigo')
    page.screenshot(path=out/'entry-320.png')
    panel = open_editor(root)
    panel.get_by_role('textbox',name='展名').fill('西李庄蓝印花的春夏秋冬 · 一方蓝布里的家乡四季')
    page.screenshot(path=out/'editor-320.png')
    frame,save = preview(page,panel)
    page.screenshot(path=out/'preview-320.png')
    path,config = download(page,panel,save,'indigo')
    assert config['art']=={'kind':'indigo','mask':18911}
    original = score(frame)
    assert path.stat().st_size<60000
    button(panel,'关闭离线展演').click()
    finish(page)
    standalone = open_file(browser,path,320,640,reduced=True)
    assert score(standalone)==original
    expect(standalone.locator('h1')).to_have_text(config['title'])
    standalone.screenshot(path=out/'indigo-320.png')
    button(standalone,'展签').tap()
    expect(standalone.locator('#art-title')).to_contain_text('蓝印花')
    finish(standalone,offline_path=path)
    print('Editor, three museum labels and indigo delivered byte for byte to an offline device.', flush=True)


def private(browser):
    page,root = studio(browser,390,844,'&indigo=33331')
    button(root,'我的展品').tap()
    public_photo=Path('public/assets/astra/1960.276.jpg').read_bytes()
    start = len(page.requests_seen)
    root.locator('input[type=file]').set_input_files({
        'name':'synthetic-private-name.jpg','mimeType':'image/jpeg','buffer':public_photo,
    })
    expect(root).to_have_attribute('data-source','photo')
    canvas=root.locator('canvas[role="button"]')
    canvas.press('ArrowUp')
    canvas.press('Enter')
    original = score(root)
    panel = open_editor(root)
    title = panel.get_by_role('textbox',name='展名')
    attempt = '</template><img src=x>'
    title.fill(attempt)
    expect(button(panel,'预览离线展品')).to_be_disabled()
    expect(panel.locator('iframe')).to_have_count(0)
    checkbox = panel.get_by_role('checkbox')
    expect(checkbox).not_to_be_checked()
    page.screenshot(path=out/'consent.png')
    link = panel.get_by_role('link',name='做件音乐瓷')
    assert link.get_attribute('target')=='_blank'
    assert set(link.get_attribute('rel').split()) == {'noopener','noreferrer'}
    requests = []
    def porcelain_target(route):
        requests.append(route.request)
        route.fulfill(status=200,content_type='text/html',body='<!doctype html><title>Destination stub</title>')
    # Keep this an isolated navigation test, even if the destination exists.
    page.context.route('**/*demo=porcelain*',porcelain_target)
    with page.expect_popup() as pending:
        link.click()
    popup = pending.value
    popup.wait_for_load_state()
    dest, args = urlsplit(popup.url),parse_qs(urlsplit(popup.url).query,keep_blank_values=True)
    assert dest.netloc==urlsplit(base).netloc and dest.path=='/' and not dest.fragment
    assert set(args)=={'space','demo','lens'} and args['space']==['play'] and args['demo']==['porcelain']
    assert args['lens'][0].endswith('.'+''.join(map(str,original)))
    assert len(requests)==1 and 'referer' not in requests[0].headers
    assert popup.evaluate("!window.opener && document.referrer===''")
    popup.close()
    expect(root).to_have_attribute('data-source','photo')
    expect(title).to_have_value(attempt)
    checkbox.check()
    frame,save = preview(page,panel)
    expect(frame.locator('h1')).to_have_text(attempt)
    assert frame.locator('img').count()==0
    path,config = download(page,panel,save,'photo')
    assert config['art']['kind']=='photo' and args['lens']==[config['recipe']]
    assert set(config)=={'title','recipe','art'} and set(config['art'])=={'kind','jpeg'}
    data = base64.b64decode(config['art']['jpeg'].split(',')[1],validate=True)
    assert data[:2]==b'\xff\xd8' and data!=public_photo and b'Exif\x00' not in data
    assert b'synthetic-private-name' not in path.read_bytes()
    button(panel,'修改').click()
    assert frame.is_detached()
    expect(checkbox).not_to_be_checked()
    expect(button(panel,'预览离线展品')).to_be_disabled()
    button(panel,'关闭离线展演').click()
    assert score(root)==original
    panel = open_editor(root)
    expect(panel.get_by_role('checkbox')).not_to_be_checked()
    button(panel,'关闭离线展演').click()
    button(root,'珐琅').click()
    panel = open_editor(root)
    frame,save = preview(page,panel)
    clean,public_config=download(page,panel,save,'after-photo')
    assert public_config['art']['kind']=='film'
    assert config['art']['jpeg'] not in clean.read_text(encoding='utf8')
    assert all(method=='GET' and addr.startswith(base+'/') for method,addr in page.requests_seen[start:])
    finish(page)
    standalone = open_file(browser,path,640,360)
    expect(standalone.locator('h1')).to_have_text(attempt)
    expect(standalone.locator('img')).to_have_count(0)
    assert score(standalone)==original
    button(standalone,'展签').tap()
    assert standalone.locator('.sample canvas').evaluate('e=>e.width===1024 && e.height===1024')
    expect(standalone.locator('#credit')).to_contain_text('请联系展方')
    finish(standalone,offline_path=path)
    print('Consent resets, photo stays private, inert markup, clean music-porcelain popup, clean subsequent film.',flush=True)


def device(browser):
    path = out / 'film-0.html'
    page = open_file(browser,path,1366,820)
    original = score(page)
    canvas=page.locator('main canvas')
    first = sample(canvas)
    page.wait_for_timeout(610)
    assert sample(canvas)!=first
    button(page,'全屏').click()
    until(page,lambda: page.evaluate('!!document.fullscreenElement'))
    button(page,'退出').click()
    until(page,lambda: page.evaluate('!document.fullscreenElement'))
    loc=canvas.bounding_box()
    points=[(.20,.35),(.3,.65),(.58,.55),(.74,.18)]
    channel=page.context.new_cdp_session(page)
    for i,(u,v) in enumerate(points):
        channel.send('Input.dispatchTouchEvent',{
            'type':'touchStart' if i==0 else 'touchMove',
            'touchPoints':[{'x':loc['x']+u*loc['width'],'y':loc['y']+v*loc['height']}],
        })
        page.wait_for_timeout(120)
    channel.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    assert score(page)[5]==6 and score(page)!=original
    assert sample(canvas)!=first
    until(page,lambda: page.evaluate('meter.peak>0.001'))
    page.screenshot(path=out/'visitor.png')
    until(page,lambda: page.evaluate('meter.tones.length>=12'), timeout=8)
    tones = page.evaluate('meter.tones')
    assert all(event['key']>=0 and abs(beat_frequency[event['note']]-event['freq'])<0.02 for event in tones),tones
    last=[t['key'] for t in tones[-8:]]
    assert sorted(last)==list(range(8)),last
    intervals=[round((b['time']-a['time'])*1000) for a,b in zip(tones[-8:-1],tones[-7:])]
    print('Actual live bus peak',round(page.evaluate('meter.peak'),4),
          'last eight matching keys',last,'intervals ms',intervals,flush=True)
    button(page,'静音').click()
    until(page,lambda: page.evaluate("meter.contexts.every(c=>c.state==='closed')"))
    count=page.evaluate('meter.tones.length')
    button(page,'还原').click()
    assert score(page)==original
    canvas.press('ArrowLeft')
    canvas.press('Enter')
    assert score(page)!=original
    page.wait_for_timeout(900)
    assert page.evaluate('meter.tones.length')==count
    button(page,'还原').click()
    button(page,'开启声音').click()
    until(page,lambda: page.evaluate('meter.tones.length')>count)
    page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))")
    until(page,lambda: page.evaluate("meter.contexts.every(c=>c.state==='closed')"))
    before=page.evaluate('[meter.tones.length,meter.frames]')
    page.wait_for_timeout(1200)
    assert before==page.evaluate('[meter.tones.length,meter.frames]')
    page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
    expect(button(page,'开启声音')).to_be_visible()
    assert score(page)==original
    page.emulate_media(reduced_motion='reduce')
    assert page.locator('.mirror').evaluate("e=>getComputedStyle(e,'::before').animationName")=='none'
    page.set_viewport_size({'width':390,'height':844})
    page.wait_for_timeout(220)
    fit(page)
    page.locator('.strings button').nth(3).tap()
    assert score(page)[3]==(original[3]+1)%8
    until(page,lambda: page.evaluate('meter.contexts.some(c=>c.state==="running")'))
    started=monotonic()
    page.wait_for_timeout(28500)
    assert score(page)!=original
    until(page,lambda: score(page)==original,timeout=4)
    elapsed=monotonic()-started
    until(page,lambda: page.evaluate("meter.contexts.every(c=>c.state==='closed')"))
    page.screenshot(path=out/'restored.png')
    print('Real idle reset',round(elapsed,2),'seconds, silent presentation restored. Keyboard, drag, full screen and hide OK.',flush=True)
    finish(page,offline_path=path)


def failure(browser):
    path = out / 'film-0.html'
    disabled = """window.AudioContext=undefined;
        Element.prototype.requestFullscreen=()=>Promise.reject(new DOMException('Denied'))"""
    page = open_file(browser,path,390,844,reduced=True,extra=disabled)
    original = score(page)
    button(page,'开启声音').tap()
    expect(page.locator('#status')).to_contain_text('暂时无法发声')
    page.locator('.strings button').first.tap()
    assert score(page)!=original
    button(page,'全屏').tap()
    expect(page.locator('#status')).to_contain_text('未允许全屏')
    page.screenshot(path=out/'limited-device.png')
    button(page,'还原').tap()
    assert score(page)==original
    finish(page,offline_path=path)

    html = path.read_text(encoding='utf8')
    # Maintain the HTML policy verbatim. A harmless marker added to the
    # embedded script must cause Chrome to block that entire script.
    edited = out/'edited-script.html'
    edited.write_text(html.replace('<script>', '<script>window.changed=true;'),encoding='utf8',newline='\n')
    page=make_page(browser,1024,720,offline=True)
    page.goto(edited.as_uri())
    until(page,lambda: page.evaluate('meter.violations.length>0'))
    assert page.evaluate('window.changed===undefined')
    expect(page.locator('main')).to_be_hidden()
    finish(page,offline_path=edited,expect_violation=True)

    payload = re.search('<template id="edition">(.*?)</template>',html,re.S).group(1)
    data = json.loads(payload)
    for key,change in [('location',{'art':{'kind':'film','jpeg':'https://example.invalid/blocked.jpg'}}),
                       ('image',{'art':{'kind':'film','jpeg':'data:image/jpeg;base64,aW52YWxpZA=='}}),
                       ('recipe',{'recipe':'invalid'})]:
        corrupt = out/('bad-'+key+'.html')
        corrupt.write_text(html.replace(payload,json.dumps({**data,**change})), encoding='utf8', newline='\n')
        page=make_page(browser,1024,720,offline=True)
        page.goto(corrupt.as_uri())
        expect(page.locator('#opening')).to_contain_text('展品未能打开')
        expect(page.locator('main')).to_be_hidden()
        finish(page,offline_path=corrupt)
    print('Audio/fullscreen denial, CSP rejects changed script, bad sources and bad score stay local.',flush=True)


def handoff(browser):
    here = out/'交接样本'
    here.mkdir(exist_ok=True)
    path = here/'万花琴 · 珐琅花影.html'
    path.write_bytes((out/'film-0.html').read_bytes())
    page=open_file(browser,path,1920,1080)
    original=score(page)
    page.screenshot(path=out/(args.browser+'-handoff.png'))
    for w,h in [(1366,768), (1024,768), (768,1024), (1440,900), (390,844), (320,640), (640,360), (812,375)]:
        page.set_viewport_size({'width':w,'height':h})
        fit(page)
    page.locator('main canvas').press('Enter')
    until(page,lambda: page.evaluate('meter.peak>0.001'))
    assert score(page)!=original
    button(page,'还原').click()
    assert score(page)==original
    finish(page,offline_path=path)
    print('Copied standalone file under a new name, eight resizes, local keyboard audio, restore OK.',flush=True)


with sync_playwright() as runner:
    engine=runner.chromium.launch(channel=args.browser,args=['--disable-webgl'])
    print(args.browser,engine.version,'WebGL disabled',flush=True)
    if args.case in ('all','editor'):
        editor(engine)
        private(engine)
    if args.case in ('all','failure'):
        failure(engine)
    if args.case in ('all','handoff'):
        handoff(engine)
    if args.case in ('all','device'):
        device(engine)
    engine.close()
