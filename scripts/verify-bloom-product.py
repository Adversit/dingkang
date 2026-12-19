"""Guest acceptance for Bloom's personal invitation. Requires Playwright, Chrome and Pillow.

    python -X utf8 scripts/verify-bloom-product.py http://127.0.0.1:5173
    python -X utf8 scripts/verify-bloom-product.py http://127.0.0.1:5173 mobile fallback
"""
import argparse
import hashlib
import math
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from PIL import Image, ImageStat
from playwright.sync_api import expect, sync_playwright


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url', nargs='?', default='http://127.0.0.1:5173')
parser.add_argument('cases', nargs='*')
args = parser.parse_args()
base = args.url.rstrip('/')
out = Path('outputs/v7/bloom') / (urlsplit(base).hostname or 'local')
out.mkdir(parents=True, exist_ok=True)
marker = 'BloomLocalQ8'
pitches = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.26, 784, 880]

# Probe the actual Web Audio output without changing the user's system volume.
# Sharing writes to an isolated clipboard. The fixtures contain no private input.
probe = """
window.draws=0;
window.tones=[];
window.faults=[];
window.addEventListener('error',event=>window.faults.push(event.message));
Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>window.bloomLink=text}});
const meters=new Map(),connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(target,...args){
  const result=connect.call(this,target,...args);
  if(target===this.context.destination){
    if(!meters.has(this.context))meters.set(this.context,this.context.createAnalyser());
    connect.call(this,meters.get(this.context));
  }
  return result;
};
window.levels=()=>Array.from(meters,([ctx,analyser])=>{
  const samples=new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(samples);
  return {state:ctx.state,peak:ctx.state==='running'?Math.max(...samples.map(Math.abs)):0};
});
const start=OscillatorNode.prototype.start;
OscillatorNode.prototype.start=function(t){window.tones.push([this.frequency.value,t]);return start.call(this,t);};
const draw=WebGL2RenderingContext.prototype.drawArrays;
WebGL2RenderingContext.prototype.drawArrays=function(...args){
  if(this.canvas.closest('[data-state="ready"]'))window.draws++;
  return draw.apply(this,args);
};
"""


def button(parent, name):
    return parent.get_by_role('button', name=name, exact=True)


def launch(chrome, width, height, theme, *, reduced=True, fallback=False, broken=False):
    page = chrome.new_page(viewport={'width': width, 'height': height}, has_touch=True,
                           reduced_motion='reduce' if reduced else 'no-preference')
    page.set_default_timeout(20000)
    page.issues = []
    page.on('pageerror', lambda error: page.issues.append(str(error)[:140]))
    page.on('console', lambda m: page.issues.append(m.text[:140]) if 'Shader Error' in m.text else None)
    page.add_init_script(probe)
    if fallback:
        page.add_init_script("""const context=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(name,...args){
            return name.includes('webgl')?null:context.call(this,name,...args)
          }""")
    if broken:
        page.route('**/assets/hub/bloom.webp', lambda r: r.fulfill(status=503, body='offline fixture'))

    def inspect(request):
        if marker in request.url or marker.encode() in (request.post_data_buffer or b''):
            page.issues.append('private input sent over network')
        if request.method in ('POST', 'PATCH', 'DELETE', 'PUT') and '/api/' in request.url:
            page.issues.append('API write from guest')

    page.on('request', inspect)
    page.goto(base+'/?space=play&demo=bloom&style='+theme, wait_until='domcontentloaded')
    stage = page.locator('section[aria-label="光蝶星云"]')
    state = 'poster' if fallback else 'ready'
    expect(stage.locator('[data-state="'+state+'"]')).to_have_count(1, timeout=20000)
    expect(stage.locator('[data-state]')).to_have_count(1)
    assert stage.evaluate('s=>s.scrollWidth<=s.clientWidth+1')
    assert button(stage, '做请柬').evaluate("""el=>{
      const c=document.createElement('canvas').getContext('2d');
      c.fillStyle=getComputedStyle(el).backgroundColor;
      return c.fillStyle===getComputedStyle(el).getPropertyValue('--hub-accent').trim().toLowerCase()
    }""")
    check_buttons(stage)
    return page, stage, stage.locator('[data-state]')


def check_buttons(panel):
    areas = panel.locator('button:visible').evaluate_all("""els=>els.map(b=>{
      const r=b.getBoundingClientRect();
      return [b.getAttribute('aria-label')||b.innerText,r.width,r.height,r.left,r.right,r.top,r.bottom];
    })""")
    for name, width, height, left, right, top, bottom in areas:
        assert min(width, height) >= 44, (name, width, height)
        assert left >= 0 and right <= panel.page.viewport_size['width']+1, (name, left, right)
        assert top >= -1 and bottom <= panel.page.viewport_size['height']+1, (name, top, bottom)


def finish(page):
    assert not page.issues, page.issues
    assert not page.evaluate('window.faults'), page.evaluate('window.faults')
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    page.close()


def trace(page, surface, touch=False):
    box = surface.bounding_box()
    radius = min(box['width']*.35, box['height']*.30)
    cdp = page.context.new_cdp_session(page) if touch else None
    for i in range(37):
        t = math.tau*i/36
        x = box['x']+box['width']/2+radius*math.sin(t)**3
        y = box['y']+box['height']/2-radius*(13*math.cos(t)-5*math.cos(2*t)-2*math.cos(3*t)-math.cos(4*t)+2)/16
        if cdp:
            cdp.send('Input.dispatchTouchEvent', {'type':'touchMove' if i else 'touchStart',
                     'touchPoints':[{'x':x,'y':y}]})
        else:
            page.mouse.move(x,y)
            if not i:
                page.mouse.down()
    expect(surface).to_have_attribute('data-held', '')
    if cdp:
        cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
        cdp.detach()
    else:
        page.mouse.up()
    expect(surface).not_to_have_attribute('data-held', '')
    assert page.locator('section[aria-label="光蝶星云"] > svg path').evaluate("p=>p.getTotalLength()>500")


def edit(stage):
    button(stage, '做请柬').tap()
    panel = stage.get_by_role('dialog', name='光绘请柬')
    expect(panel).to_be_visible(timeout=15000)
    expect(panel.locator('canvas')).to_have_count(1)
    assert panel.evaluate('d=>d.scrollWidth<=d.clientWidth+1 && d.scrollHeight<=d.clientHeight+1')
    check_buttons(panel)
    return panel


def fill(panel, title='星河室内乐之夜', venue='湖畔剧场 · 春雨厅'):
    panel.get_by_label('标题',exact=True).fill(title)
    panel.get_by_label('时间',exact=True).fill('6 月 21 日　19:30')
    panel.get_by_label('地点',exact=True).fill(venue)


def pixels(canvas):
    return canvas.evaluate("""async c=>{
      const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data));
      return Array.from(bytes,v=>v.toString(16).padStart(2,'0')).join('');
    }""")


def save(page, panel, name):
    expected = pixels(panel.locator('canvas'))
    with page.expect_download() as download:
        button(panel, '下载 PNG').tap()
    file = download.value
    assert file.suggested_filename == '光蝶星云.png'
    target = out/(name+'.png')
    file.save_as(target)
    with Image.open(target) as image:
        assert image.size == (1440,1920) and image.format == 'PNG'
        assert hashlib.sha256(image.convert('RGBA').tobytes()).hexdigest() == expected
        interior = ImageStat.Stat(image.crop((135,640,1305,1305)).convert('L'))
        assert interior.stddev[0] > 18, 'empty centre'
    expect(panel.get_by_role('link')).to_have_attribute('target','_blank')
    print(name, '1440x1920 identical to preview, bytes',target.stat().st_size, 'pixel SHA256',expected[:14],flush=True)
    return expected


def audible(page):
    page.wait_for_function("levels().some(p=>p.peak>.0003)")
    return page.evaluate("Math.max(...levels().map(({peak})=>peak))")


def visibility(page, hidden):
    page.evaluate("""v=>{
      if(v)Object.defineProperty(document,'hidden',{value:true,configurable:true});else delete document.hidden;
      document.dispatchEvent(new Event('visibilitychange'));
    }""", hidden)


def mobile(chrome):
    page,stage,surface = launch(chrome,390,844,'night-harbor')
    original_size = surface.locator('canvas').evaluate('c=>[c.width,c.height]')
    trace(page,surface,touch=True)
    page.screenshot(path=out/'mobile-sketch.jpg',quality=91)
    panel = edit(stage)
    fill(panel)
    button(panel,'月蓝').tap()
    page.screenshot(path=out/'mobile-editor.jpg',quality=92)
    baseline = save(page,panel,'concert')
    button(panel,'青岚').tap()
    assert baseline != pixels(panel.locator('canvas'))
    private = '<'+marker+'> & "夏夜"'
    fill(panel,title='湖畔仲夏之夜与小提琴室内乐的二十周年纪念庆典',venue=private)
    assert private in panel.locator('canvas').get_attribute('aria-label')
    page.evaluate("""()=>{const original=HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob=function(callback){
        HTMLCanvasElement.prototype.toBlob=original;callback(null);
      }}""")
    button(panel,'下载 PNG').tap()
    expect(panel.get_by_role('status')).to_contain_text('失败')
    assert save(page,panel,'retry-green')!=baseline
    button(panel,'返回光蝶').tap()
    assert surface.locator('canvas').evaluate('c=>[c.width,c.height]')==original_size
    for label in ['切换为经典工作台','切换为灵感轨道','切换为暖居小镇','切换为夜航实验室']:
        theme=page.get_by_role('radio',name=label,exact=True)
        theme.tap()
        expect(theme).to_have_attribute('aria-checked','true')
        expect(surface).to_have_attribute('data-state','ready')
    panel=edit(stage)
    expect(panel.get_by_label('地点',exact=True)).to_have_value(private)
    expect(button(panel,'青岚')).to_have_attribute('aria-pressed','true')
    page.keyboard.press('Escape')
    expect(stage.locator('dialog')).to_have_count(0)
    button(stage,'分享').tap()
    page.wait_for_function('Boolean(window.bloomLink)')
    url=page.evaluate('window.bloomLink')
    assert parse_qs(urlsplit(url).query)=={'space':['play'],'demo':['bloom'],'style':['night-harbor']},url
    assert page.evaluate("""key=>![location.href,JSON.stringify(localStorage),JSON.stringify(sessionStorage),
                           JSON.stringify(history.state)].some(x=>x?.includes(key))""",marker)
    button(stage,'返回').tap()
    expect(page.locator('.bloom-cover')).to_be_visible()
    finish(page)
    print('mobile: palette, retry, four-theme draft, back, clean guest share OK',flush=True)


def desktop(chrome):
    page,stage,surface=launch(chrome,1440,900,'classic',reduced=False)
    page.wait_for_function('window.draws>1')
    button(stage,'暂停').click()
    trace(page,surface)
    panel=edit(stage)
    fill(panel,'星光下的约定','月湖花园 · 西岸')
    button(panel,'绯霞').click()
    page.screenshot(path=out/'desktop-editor.jpg',quality=90)
    save(page,panel,'anniversary')
    button(panel,'试听光轨').click()
    peak=audible(page)
    page.wait_for_function('window.tones.length===24')
    notes=page.evaluate('window.tones.filter((_,i)=>i%3===0)')
    stars=panel.locator('span[aria-hidden=true]').evaluate_all("els=>els.map(s=>parseFloat(s.style.top)*19.2)")
    assert len(stars)==len(notes)==8
    for i,(frequency,t) in enumerate(notes):
        pitch=round((1769-stars[i])/11)
        assert 0<=pitch<10 and abs(pitches[pitch]-frequency)<.01
        assert abs(t-notes[0][1]-.375*i)<.001
    visibility(page,True)
    page.wait_for_function("levels().every(p=>p.state==='closed')")
    visibility(page,False)
    button(panel,'试听光轨').click()
    assert audible(page)>.0003
    button(panel,'返回光蝶').click()
    page.wait_for_function("levels().every(p=>p.state==='closed')")
    button(stage,'重聚').click()
    assert stage.locator(':scope > svg path').get_attribute('d') is None
    expect(button(stage,'播放')).to_be_visible()
    page.wait_for_timeout(100)
    n=page.evaluate('window.draws')
    page.wait_for_timeout(220)
    assert n==page.evaluate('window.draws')
    button(stage,'播放').click()
    page.wait_for_function('n=>window.draws>n',arg=n)
    finish(page)
    print('desktop: eight notes matched, audio peak',round(peak,5),'hidden and close silent, pause restored',flush=True)


def edge(chrome):
    for w,h,theme in [(320,640,'kinetic'),(812,375,'cozy')]:
        page,stage,surface=launch(chrome,w,h,theme)
        expect(button(stage,'播放')).to_be_visible()
        surface.focus()
        for key in ['ArrowUp','ArrowLeft','ArrowLeft','ArrowDown','Space']:
            page.keyboard.press(key)
        path=stage.locator(':scope > svg path').get_attribute('d')
        assert 'L' in path
        panel=edit(stage)
        fill(panel)
        button(panel,'琥珀').tap()
        page.screenshot(path=out/(theme+'-editor.jpg'),quality=90)
        if theme=='kinetic':
            before=pixels(panel.locator('canvas'))
            art_only = panel.get_by_label('无字版', exact=True)
            art_only.check()
            expect(panel.get_by_label('标题',exact=True)).to_be_disabled()
            unlettered = pixels(panel.locator('canvas'))
            assert unlettered != before
            art_only.uncheck()
            expect(panel.get_by_label('标题',exact=True)).to_have_value('星河室内乐之夜')
            assert pixels(panel.locator('canvas')) == before
            for field in ['标题','时间','地点']:
                panel.get_by_label(field,exact=True).fill('')
            assert save(page,panel,'artwork')==unlettered
            button(panel,'试听光轨').click()
            assert audible(page)>.0003
            assert panel.locator('span[aria-hidden=true]').count()==0
            button(panel,'停止试听').click()
            page.wait_for_function("levels().every(p=>p.state==='closed')")
        button(panel,'返回光蝶').tap()
        expect(button(stage,'播放')).to_be_visible()
        finish(page)
        print(w,theme,'keyboard, reduced motion, touch geometry OK',flush=True)


def fallback(chrome):
    page,stage,surface=launch(chrome,375,812,'night-harbor',fallback=True,broken=True)
    expect(stage.locator('canvas')).to_have_count(0)
    button(stage,'做请柬').tap()
    expect(stage.get_by_role('status')).to_contain_text('重试')
    page.unroute('**/assets/hub/bloom.webp')
    trace(page,surface,touch=True)
    panel=edit(stage)
    expect(panel.get_by_role('status')).to_contain_text('静态底图')
    fill(panel,'萤火与晚风','山谷草坪')
    button(panel,'青岚').tap()
    page.evaluate("()=>{window.AudioContext=class {constructor(){throw Error('fixture')}}}")
    button(panel,'试听光轨').tap()
    expect(panel.get_by_role('status')).to_contain_text('无法播放')
    save(page,panel,'fallback')
    button(panel,'返回光蝶').tap()
    expect(stage.locator('canvas')).to_have_count(0)
    finish(page)
    page,stage,surface=launch(chrome,390,844,'classic')
    surface.locator('canvas').evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    expect(surface).to_have_attribute('data-state','poster')
    panel=edit(stage)
    expect(panel.get_by_role('status')).to_contain_text('静态底图')
    save(page,panel,'lost-context')
    finish(page)
    print('fallback: no GPU, missing image retry, audio denied and lost WebGL OK',flush=True)


cases={'mobile':mobile,'desktop':desktop,'edge':edge,'fallback':fallback}
with sync_playwright() as api:
    browser=api.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
    print('Chrome',browser.version,flush=True)
    for group in args.cases or cases:
        cases[group](browser)
    browser.close()
