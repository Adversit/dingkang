"""Exercise the instrument using a guest page, Chrome, Python Playwright, NumPy and OpenCV.
The canonical-origin check serves the local build through intercepted requests. It never publishes.
"""
import argparse
from base64 import b64decode
import hashlib
from itertools import product
import json
import time
from pathlib import Path
from urllib.parse import unquote, urlsplit

import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('base')
parser.add_argument('--out', type=Path, default=Path('outputs/v10/aperture/checks'))
parser.add_argument('--case', choices=['all','paper','control','fallback','tour','matrix','startup'], default='all')
args=parser.parse_args()
base=args.base.rstrip('/')
production='https://dingkang.vercel.app'
route='/studio/aperture'
assert urlsplit(base).hostname in ('127.0.0.1','localhost','::1') or base==production
if args.case in ('matrix','startup') and base==production:
    parser.error('This check imports local Vite modules. Use --case all for production.')
out=args.out.resolve()
out.mkdir(exist_ok=True,parents=True)
events=[]
dims={1440:900,1280:720,826:768,667:375,568:320,390:844,320:568}
guest='拾光展厅'
cv2.setNumThreads(1)

def note(**item):
    print(item,flush=True)
    events.append(item)
    (out/'review.json').write_text(json.dumps(events,ensure_ascii=False,indent=2),encoding='utf8')


def button(root,name):
    return root.get_by_role('button',name=name,exact=True)


def act(target,width):
    if width<1024:
        target.tap()
    else:
        target.click()


def launch(browser,width,*,solid,fragment='',mirrored=False,reduced=False,denied=False,unavailable=False,hold=None):
    origin=production if mirrored else base
    errors,addresses=[],[]
    ctx=browser.new_context(viewport={'width':width,'height':dims[width]},has_touch=width<1024,
                            reduced_motion='reduce' if reduced else 'no-preference',service_workers='block')
    ctx.route_web_socket('**/*',lambda _:None)

    def local(item):
        query=item.request
        link=urlsplit(query.url)
        if link.scheme not in ('http','https'):
            return item.continue_()
        if link.netloc!=urlsplit(origin).netloc or query.method!='GET':
            errors.append('unexpected '+query.method+' '+link.path)
            return item.abort()
        if guest in unquote(query.url) or guest in unquote(query.post_data or ''):
            errors.append('engraving in request')
        addresses.append(link.path)
        if link.path=='/lib/aperture/bench.ts' and hold is not None and not hold:
            hold.append(item)
            return
        if link.path.startswith('/api/'):
            if link.path not in ('/api/hub/session','/api/hub/feedback/session'):
                errors.append('extra API '+link.path)
            return item.fulfill(json={'authenticated':False,'userId':None})
        if mirrored and origin!=base:
            # No connection to the public hostname. Keep the canonical origin inside this isolated browser.
            headers={'accept':query.headers.get('accept','*/*')}
            response=ctx.request.get(base+link.path+('?' + link.query if link.query else ''),max_redirects=0,headers=headers)
            return item.fulfill(response=response)
        return item.continue_()

    ctx.route('**/*',local)
    mock='undefined' if denied else '{writeText:async value=>{window.copied=value}}'
    ctx.add_init_script("Object.defineProperty(navigator,'clipboard',{configurable:true,value:"+mock+"})")
    ctx.add_init_script("""window.framesDrawn=0;window.stagePaints=0;
      for (const [type,method] of [[CanvasRenderingContext2D,'clearRect'],[window.WebGL2RenderingContext,'drawElements'],[window.WebGL2RenderingContext,'clear']]) {
        if (!type) continue;
        const original=type.prototype[method];
        type.prototype[method]=function(...args){
          if(this.canvas.closest?.('[data-mode]')){
            if(method!=='clear')window.framesDrawn++;
            if(method!=='drawElements')window.stagePaints++;
          }
          return original.apply(this,args);
        };
      }
    """)
    if hold is not None:
        ctx.add_init_script("""const canvas=HTMLCanvasElement.prototype;
        const make=canvas.getContext;
        canvas.getContext=function(...args){
          const result=make.apply(this,args);
          if(args[0]==='webgl2')window.pendingDisplay=result;
          return result;
        }""")
    if unavailable:
        ctx.add_init_script("""const prototype=HTMLCanvasElement.prototype;
        const context=prototype.getContext;
        prototype.getContext=function(...args){
          return window.allowGraphics ? context.apply(this,args) : null;
        }""")
    page=ctx.new_page()
    page.set_default_timeout(15000)
    page.on('pageerror',lambda e:errors.append(str(e)[:220]))
    response=page.goto(origin+route+fragment,wait_until='domcontentloaded')
    assert response.ok,response.status
    model=page.locator('[data-mode]')
    expected='unavailable' if unavailable else ('solid' if solid else 'diagram')
    if hold is not None:
        expected='loading'
    expect(model).to_have_attribute('data-mode',expected,timeout=25000)
    if not unavailable:
        settle(page)
    assert not errors,errors
    if not solid and base!=production:
        assert '/lib/aperture/bench.ts' not in addresses and not any('/three.' in path for path in addresses)
    return page,model,errors,addresses


def settle(page,timeout=6000):
    page.evaluate('window.counted=-1')
    page.wait_for_function('window.framesDrawn>0',timeout=timeout)
    page.wait_for_function("""() => {
        const n=performance.now();
        if (window.counted!==window.framesDrawn) {
          window.counted=window.framesDrawn; window.lastDraw=n;
        }
        return n-window.lastDraw>=230;
    }""",timeout=timeout)


def layout(page):
    status=page.evaluate("""()=>{
      const root=document.documentElement;
      const labels=Array.from(document.querySelectorAll('button, input, a')).filter(e=>e.getClientRects().length)
        .filter(e=>{
          const r=e.getBoundingClientRect();
          return r.x<-.5 || r.right>innerWidth+.5;
        }).map(e=>e.ariaLabel||e.textContent);
      return [root.clientWidth,root.scrollWidth,labels];
    }""")
    assert status[0]+1>=status[1] and not status[2],status


def download(page,scope,width,label,stem):
    with page.expect_download(timeout=22000) as info:
        act(button(scope,label),width)
    entry=info.value
    assert not entry.failure()
    assert guest not in entry.suggested_filename and entry.suggested_filename.endswith('.png')
    path=out/(stem+'.png')
    entry.save_as(path)
    return cv2.imdecode(np.frombuffer(path.read_bytes(),dtype=np.uint8),cv2.IMREAD_UNCHANGED)


def inspect_qr(image,expected,stem):
    readings=[]
    for size in [1800,390,320]:
        proof=image if size==1800 else cv2.resize(image,(size,round(size*4/3)),interpolation=cv2.INTER_AREA)
        if size<1800:
            (out/f'{stem}-{size}.png').write_bytes(cv2.imencode('.png',proof)[1].tobytes())
        found=[decoder().detectAndDecode(proof)[0] for decoder in [cv2.QRCodeDetector,cv2.QRCodeDetectorAruco]]
        readings.append([size,*[value==expected for value in found]])
        assert all(not value or value==expected for value in found),found
    note(readings=readings,stem=stem,target=expected)
    assert all(row[1] and row[2] for row in readings),readings


def print_package(browser,width,solid):
    suffix='solid' if solid else 'flat'
    stem=f'placard-{width}-{suffix}'
    page,model,errors,addresses=launch(browser,width,solid=solid,fragment='?origin=do-not-share#lens=1.2.3.1.0',
        mirrored=True,denied=not solid,reduced=True)
    expect(page.get_by_role('slider')).to_have_value('3')
    expect(button(page,'松绿')).to_have_attribute('aria-pressed','true')
    act(button(page,'镜圈刻字'),width)
    sheet=page.get_by_role('dialog')
    field=sheet.get_by_role('textbox',name='刻字',exact=True)
    field.fill('12345678901')
    expect(button(sheet,'确认刻字')).to_be_disabled()
    field.fill(guest)
    act(button(sheet,'确认刻字'),width)
    expect(button(page,'镜圈刻字')).to_have_text(guest)
    if not solid:
        act(button(page,'酒红'),width)
        act(button(page,'拆开镜头'),width)
        act(button(page,'查看卡口'),width)
        page.get_by_role('slider').press('End')
        act(button(page,'对焦近处小船'),width)
    for store in ['localStorage','sessionStorage']:
        assert guest not in page.evaluate('JSON.stringify(window.'+store+')')
    expected=production+route+('#lens=1.2.3.1.0' if solid else '#lens=1.3.7.0.5')
    act(button(page,'分享与下载'),width)
    url=sheet.get_by_role('textbox',name='展台链接')
    expect(url).to_have_value(expected)
    expect(button(sheet,'下载展签')).to_be_enabled()
    layout(page)
    page.screenshot(path=out/f'export-{width}.png')
    act(button(sheet,'复制链接'),width)
    if solid:
        expect(sheet.get_by_role('status')).to_contain_text('已复制')
        assert page.evaluate('window.copied')==expected
    else:
        expect(sheet.get_by_role('status')).to_contain_text('手动')
        assert url.evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)')==expected
    printout=download(page,sheet,width,'下载展签',stem)
    assert printout.shape[:2]==(2400,1800),printout.shape
    cutout=download(page,sheet,width,'保存透明图',f'cutout-{width}')
    assert cutout.shape==(1600,1920,4),cutout.shape
    assert all(np.max(side)==0 for side in (
        cutout[:8,:,3],cutout[-8:,:,3],cutout[:,:8,3],cutout[:,-8:,3]))
    visible=np.count_nonzero(cutout[:,:,3]>90)/cutout[:,:,3].size
    assert .05<visible<.90,visible
    inspect_qr(printout,expected,stem)
    if solid:
        act(button(sheet,'关闭'),width)
        act(button(page,'背面'),width)
        settle(page)
        act(button(page,'分享与下载'),width)
        rear=download(page,sheet,width,'保存透明图','cutout-rear')
        assert rear.shape==cutout.shape and np.mean(cv2.absdiff(cutout,rear))>12
        expect(sheet.get_by_role('textbox')).to_have_value(expected)
    page.goto(expected,wait_until='domcontentloaded')
    expect(model).to_have_attribute('data-mode','solid' if solid else 'diagram')
    expect(page.get_by_role('slider')).to_have_value('3' if solid else '7')
    expect(button(page,'松绿' if solid else '酒红')).to_have_attribute('aria-pressed','true')
    expect(button(page,'对焦远处灯塔' if solid else '对焦近处小船')).to_have_attribute('aria-pressed','true')
    if not solid:
        expect(button(page,'查看卡口')).to_have_attribute('aria-pressed','true')
    expect(button(page,'镜圈刻字')).to_have_text('刻字')
    assert guest not in page.locator('body').inner_text()
    assert not errors,errors
    note(origin='isolated canonical' if base!=production else 'online',reopened=True,requests=len(addresses),
         clip='fixture' if solid else 'manual',alphaFraction=round(visible,3))
    page.context.close()


def pixels(area):
    return hashlib.sha256(area.screenshot()).hexdigest()


def gesture(page,model,kind):
    if kind=='mouse':
        area=model.bounding_box()
        x=area['x']+area['width']/2
        y=area['y']+area['height']/2
        page.mouse.move(x-85,y-12)
        page.mouse.down()
        page.mouse.move(x+65,y+35,steps=7)
        page.mouse.up()
        return
    model.scroll_into_view_if_needed()
    area=model.bounding_box()
    x=area['x']+area['width']/2
    y=area['y']+area['height']/2
    cdp=page.context.new_cdp_session(page)
    for i in range(6):
        amount=25+7*i
        points=[dict(id=1,x=x-amount,y=y),dict(id=2,x=x+amount,y=y)] if kind=='pinch' else [
            dict(id=1,x=x-48+i*22,y=y-30+i*7)]
        cdp.send('Input.dispatchTouchEvent',{'type':'touchMove' if i else 'touchStart','touchPoints':points})
        # Deliver a 360 ms finger gesture. A zero-time synthetic fling suppresses the next click in Chrome.
        time.sleep(.06)
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    cdp.detach()


def controls(browser,width,solid):
    stem=f'input-{width}-'+('3d' if solid else '2d')
    page,model,errors,_=launch(browser,width,solid=solid,reduced=width!=1440,denied=not solid)
    def hit(name):
        act(button(page,name),width)
    def frame():
        model.scroll_into_view_if_needed()
        settle(page)
        return cv2.imdecode(np.frombuffer(model.screenshot(),dtype=np.uint8),cv2.IMREAD_COLOR)
    def same(image):
        # SwiftShader and keyboard focus outlines can change subpixel rounding at edges.
        return np.mean(cv2.absdiff(frame(),image))<.25
    layout(page)
    expect(page.get_by_role('link',name='返回工作台')).to_have_attribute('href','/?space=portfolio')
    page.screenshot(path=out/(stem+'-start.png'),full_page=True)
    before=frame()
    gesture(page,model,'mouse' if width>=1024 else 'touch')
    dragged=frame()
    assert np.mean(cv2.absdiff(dragged,before))>3,'rotation had no effect'
    if width<1024:
        gesture(page,model,'pinch')
        assert not same(dragged),'pinch had no effect'
    else:
        model.press('ArrowUp')
        assert not same(dragged)
        model.press('Home')
        assert same(before)
        model.press('+')
        assert not same(before)
        model.press('-')
        assert same(before)
    hit('正面')
    front=frame()
    hit('背面')
    rear=frame()
    hit('复位')
    assert same(before)
    for i,item in enumerate((before,dragged,front,rear)):
        for other in (before,dragged,front,rear)[i+1:]:
            assert np.mean(cv2.absdiff(item,other))>3
    hit('放大')
    assert not same(before)
    hit('缩小')
    assert same(before)
    act(model,width)
    assert same(front)
    paint=[front]
    for name in ['墨黑','酒红','松绿']:
        hit(name)
        expect(button(page,name)).to_have_attribute('aria-pressed','true')
        current=frame()
        for prior in paint:
            # The coloured collar is visible head-on even when the painted body is hidden.
            fraction=np.mean(cv2.absdiff(current,prior).max(axis=2)>16)
            assert fraction>.007,(name,fraction)
        paint.append(current)
    assert len(paint)==4
    sample=page.get_by_role('img',name='景深示意',exact=False)
    lens=frame()
    boat=pixels(sample)
    slider=page.get_by_role('slider')
    slider.press('End')
    expect(slider).to_have_attribute('aria-valuetext','f/16')
    assert not same(lens)
    small=pixels(sample)
    slider.press('Home')
    expect(slider).to_have_attribute('aria-valuetext','f/1.4')
    hit('对焦远处灯塔')
    expect(sample).to_have_attribute('aria-label','景深示意，焦点在远处灯塔')
    assert len({boat,small,pixels(sample)})==3
    hit('拆开镜头')
    expect(model).to_be_in_viewport(ratio=.9)
    names=['前镜组','对焦环','光圈叶片','后镜组','卡口']
    expect(button(page,'查看光圈叶片')).to_have_attribute('aria-pressed','true')
    settle(page)
    layout(page)
    page.screenshot(path=out/(stem+'-open.png'),full_page=True)
    # The front cluster sits left and down, independent of selection labels.
    at=model.bounding_box()
    pos=dict(x=.17*at['width'],y=.5*at['height']+.146*at['width'])
    if width>=1024:
        model.click(position=pos)
    else:
        model.tap(position=pos)
    expect(button(page,'查看前镜组')).to_have_attribute('aria-pressed','true')
    views=set()
    for index,title in enumerate(names,1):
        label='查看'+title
        box=button(page,label).bounding_box()
        assert box['width']>=43.99 and box['height']>=43.99,(width,box)
        hit(label)
        expect(model).to_have_attribute('data-pin',str(index))
        expect(page.get_by_role('heading',name=title,exact=True)).to_be_visible()
        layout(page)
        views.add(hashlib.sha256(frame()).digest())
    assert len(views)==5
    hit('装回镜头')
    expect(button(page,'拆开镜头')).to_be_visible()
    settle(page)
    hit('创作手记')
    popup=page.get_by_role('dialog')
    layout(page)
    text=popup.get_by_role('textbox',name='创作提示')
    prompt=text.input_value()
    assert '九叶光圈' in prompt and len(prompt)>220
    page.screenshot(path=out/(stem+'-notes.png'))
    act(button(popup,'复制创作提示'),width)
    if solid:
        expect(popup.get_by_role('status')).to_have_text('已复制创作提示')
        assert page.evaluate('window.copied')==prompt
    else:
        expect(popup.get_by_role('status')).to_contain_text('手动')
        assert text.evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)')==prompt
    page.keyboard.press('Escape')
    expect(popup).to_have_count(0)
    assert not errors,errors
    note(input=stem,views=4,finishes=len(paint),parts=len(views),focus=3,gesture='touch+pinch' if width<1024 else 'mouse+keys')
    page.context.close()


def disabled_graphics(browser):
    # An unavailable 2D canvas must not be labeled as a usable fallback.
    page,model,errors,_=launch(browser,390,solid=True,unavailable=True,fragment='#lens=1.2.5.1.4')
    expect(model).to_have_attribute('data-mode','unavailable')
    expect(page.get_by_role('alert')).to_contain_text('画布不可用')
    expect(button(page,'演示')).to_be_disabled()
    act(button(page,'分享与下载'),390)
    popup=page.get_by_role('dialog')
    expect(popup.get_by_role('textbox')).to_have_value(base+route+'#lens=1.2.5.1.4')
    expect(button(popup,'下载展签')).to_be_disabled()
    expect(button(popup,'保存透明图')).to_be_disabled()
    act(button(popup,'复制链接'),390)
    expect(popup.get_by_role('status')).to_have_text('已复制展台链接')
    act(button(popup,'关闭'),390)
    page.evaluate('window.allowGraphics=true')
    act(button(page,'重新加载'),390)
    expect(model).to_have_attribute('data-mode','solid',timeout=20000)
    settle(page)
    photo=page.get_by_role('img',name='景深示意，焦点在远处灯塔')
    assert photo.evaluate("c=>c.getContext('2d').getImageData(200,100,1,1).data[3]===255")
    expect(page.get_by_role('slider')).to_have_value('5')
    expect(button(page,'查看后镜组')).to_have_attribute('aria-pressed','true')
    assert not errors,errors
    note(canvas='blocked then recovered',shareable=True,sampleVisible=True)
    page.context.close()


def fallbacks(browser,solid):
    width=390 if solid else 320
    page,model,errors,addresses=launch(browser,width,solid=solid,reduced=True,fragment='#lens=1.9.0.0.0')
    expect(page.get_by_text('这个展台链接参数不完整',exact=False)).to_be_visible()
    expect(button(page,'钛银')).to_have_attribute('aria-pressed','true')
    expect(page.get_by_role('slider')).to_have_value('0')
    page.evaluate("location.hash='#lens=1.3.5.1.5'")
    expect(button(page,'酒红')).to_have_attribute('aria-pressed','true')
    expect(button(page,'查看卡口')).to_have_attribute('aria-pressed','true')
    expect(page.get_by_role('slider')).to_have_value('5')
    settle(page)
    if solid:
        model.locator('canvas').evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    expect(model).to_have_attribute('data-mode','diagram')
    act(button(page,'查看前镜组'),width)
    expect(button(page,'查看前镜组')).to_have_attribute('aria-pressed','true')
    act(button(page,'二维示意 · 重试 3D'),width)
    expect(model).to_have_attribute('data-mode','solid' if solid else 'diagram')
    settle(page)
    expect(button(page,'酒红')).to_have_attribute('aria-pressed','true')
    expect(page.get_by_role('slider')).to_have_value('5')
    expect(button(page,'查看前镜组')).to_have_attribute('aria-pressed','true')
    act(button(page,'分享与下载'),width)
    popup=page.get_by_role('dialog')
    expect(button(popup,'保存透明图')).to_be_enabled()
    expect(popup.get_by_role('textbox')).to_have_value(base+route+'#lens=1.3.5.1.1')
    downloads=[]
    page.on('download',lambda output:downloads.append(output))
    page.evaluate("""()=>{
      const proto=HTMLCanvasElement.prototype;
      const original=proto.toBlob;
      proto.toBlob=callback=>{proto.toBlob=original;callback(null)};
    }""")
    act(button(popup,'保存透明图'),width)
    expect(popup.get_by_role('status')).to_contain_text('未能生成')
    expect(button(popup,'保存透明图')).to_be_enabled()
    expect(button(popup,'下载展签')).to_be_enabled()
    assert not downloads
    image=download(page,popup,width,'保存透明图','retry-'+str(width))
    assert image.shape==(1600,1920,4)
    expect(popup.get_by_role('status')).to_contain_text('已生成')
    act(button(popup,'关闭'),width)
    expect(popup).to_have_count(0)
    layout(page)
    assert not errors,errors
    note(recovery='context loss' if solid else 'WebGL refused',retry=True,failedPng='retried',invalidLink='sample',requests=len(addresses))
    page.context.close()


def motion(browser,solid):
    width=826 if solid else 568
    page,model,errors,_=launch(browser,width,solid=solid)
    def hit(name):
        act(button(page,name),width)
    def tally():
        return page.evaluate('window.stagePaints')
    layout(page)
    expect(button(page,'拆开镜头')).to_be_in_viewport(ratio=.98)
    before=tally()
    hit('正面')
    settle(page)
    smooth=tally()-before
    assert smooth>=4,smooth
    page.emulate_media(reduced_motion='reduce')
    settle(page)
    before=tally()
    hit('背面')
    settle(page)
    instant=tally()-before
    assert 1<=instant<=2,instant
    hit('拆开镜头')
    settle(page)
    expected=page.evaluate("window.stagePaints")
    page.wait_for_timeout(450)
    assert expected==tally()
    layout(page)
    expect(button(page,'装回镜头')).to_be_in_viewport(ratio=.98)
    page.screenshot(path=out/f'motion-{width}.png',full_page=True)
    # The reader can open a sheet while the model is turning.
    page.emulate_media(reduced_motion='no-preference')
    hit('装回镜头')
    hit('创作手记')
    expect(page.get_by_role('dialog')).to_be_visible()
    settle(page)
    covered=tally()
    page.wait_for_timeout(900)
    assert covered==tally()
    page.keyboard.press('Escape')
    expect(page.get_by_role('dialog')).to_have_count(0)
    settle(page)
    assert tally()>covered
    assert not errors,errors
    note(width=width,ordinaryPaints=smooth,reducedPaints=instant,idle=True,covered=True)
    page.context.close()


def tour(browser,solid):
    width=1280 if solid else 320
    page,model,errors,_=launch(browser,width,solid=solid,reduced=not solid,fragment='#lens=1.1.5.1.2')
    heading=page.locator('section>div h2').first
    def hit(name):
        act(button(page,name),width)
    def still(ms):
        initial=page.evaluate("[window.framesDrawn,document.querySelector('h2').textContent]")
        page.wait_for_timeout(ms)
        assert initial==page.evaluate("[window.framesDrawn,document.querySelector('h2').textContent]"),initial

    hit('演示')
    expect(heading).to_have_text('一枚 50 mm 定焦镜头')
    timeline=page.get_by_role('group',name='演示进度')
    expect(timeline.get_by_role('button')).to_have_count(9)
    expect(heading).to_have_text('光圈全开，远处的灯化成光斑',timeout=6900)
    hit('暂停')
    settle(page)
    still(3300)
    expect(button(page,'继续')).to_be_visible()
    hit('继续')
    expect(heading).to_have_text('收小光圈，灯塔渐渐清晰',timeout=6500)
    hit('九片叶片同时收拢')
    expect(heading).to_have_text('九片叶片同时收拢')
    settle(page)
    expect(page.get_by_role('slider')).to_have_value('6')
    expect(button(page,'对焦远处灯塔')).to_have_attribute('aria-pressed','true')
    layout(page)
    page.screenshot(path=out/f'tour-{width}.png',full_page=True)
    hit('退出演示')
    expect(button(page,'查看对焦环')).to_have_attribute('aria-pressed','true')
    expect(button(page,'墨黑')).to_have_attribute('aria-pressed','true')
    expect(page.get_by_role('slider')).to_have_value('5')
    hit('演示')
    hit('卡口连接机身')
    page.keyboard.press('Escape')
    expect(button(page,'查看对焦环')).to_have_attribute('aria-pressed','true')
    hit('演示')
    hit('从前镜看进去')
    hit('对焦远处灯塔')
    expect(button(page,'查看前镜组')).to_have_attribute('aria-pressed','true')
    expect(button(page,'对焦远处灯塔')).to_have_attribute('aria-pressed','true')
    expect(page.get_by_role('slider')).to_have_value('3')
    hit('演示')
    hit('卡口连接机身')
    settle(page)
    hit('暂停')
    gesture(page,model,'mouse' if solid else 'touch')
    expect(button(page,'查看卡口')).to_have_attribute('aria-pressed','true')
    expect(button(page,'演示')).to_be_visible()
    assert not errors,errors
    note(tour=width,manual='focus and drag after pause',jump=True,exitVia='Escape and button')
    if not solid:
        # Use an actual scroll away from the model before testing tab visibility separately.
        page.set_viewport_size({'width':320,'height':410})
        hit('演示')
        expect(heading).to_have_text('一枚 50 mm 定焦镜头')
        page.evaluate("window.scrollTo(0,document.body.scrollHeight)")
        expect(model).not_to_be_in_viewport()
        page.wait_for_timeout(260)
        still(3400)
        page.evaluate('window.scrollTo(0,0)')
        expect(heading).to_have_text('光圈全开，远处的灯化成光斑',timeout=6300)
        note(offscreen='stopped and resumed',size='320x410')
    assert not errors,errors
    page.context.close()


def background(browser):
    # An unmanaged Chrome tab lets the browser dispatch trusted visibility events.
    cdp = browser.new_browser_cdp_session()
    send = cdp.send
    context = send('Target.createBrowserContext')['browserContextId']
    tab = {'browserContextId':context, 'url':'about:blank'}
    first = send('Target.createTarget',dict(tab,url=base+route))['targetId']
    target = send('Target.attachToTarget',{'targetId':first})['sessionId']
    replies = {}

    def receive(event):
        data = json.loads(event['message'])
        if 'id' in data:
            replies[data['id']] = data

    cdp.on('Target.receivedMessageFromTarget',receive)

    def js(source):
        message = json.dumps({'id':1,'method':'Runtime.evaluate','params':{'expression':source,'returnByValue':True}})
        send('Target.sendMessageToTarget',{'sessionId':target,'message':message})
        deadline = time.monotonic() + 8
        while 1 not in replies:
            assert time.monotonic() < deadline, source
            send('Target.getTargets')
        response = replies.pop(1)['result']
        assert 'exceptionDetails' not in response,response
        return response['result'].get('value')

    def wait(condition):
        deadline = time.monotonic()+15
        while not js(condition):
            assert time.monotonic()<deadline,condition
            time.sleep(.06)

    try:
        wait("document.querySelector('[data-mode]')?.dataset.mode === 'solid'")
        js("""window.events=[];window.draws=0;
          const gl=WebGL2RenderingContext.prototype, draw=gl.drawElements;
          gl.drawElements=function(...args){
            if(this.canvas.closest('[data-mode]'))window.draws++;
            return draw.apply(this,args)
          };
          document.addEventListener('visibilitychange',e=>events.push([e.isTrusted,document.hidden]));
          window.title=()=>document.querySelector('h2').textContent;
          [...document.querySelectorAll('button')].find(b=>b.textContent==='演示').click();
          true;""")
        wait("title()==='一枚 50 mm 定焦镜头' && draws>0")
        second=send('Target.createTarget',tab)['targetId']
        send('Target.activateTarget',{'targetId':second})
        wait('document.hidden && events.length===1')
        frozen=js('[draws,title()]')
        time.sleep(3.8)
        assert js('[draws,title()]')==frozen,frozen
        send('Target.activateTarget',{'targetId':first})
        wait('!document.hidden && events.length===2')
        wait("title()==='光圈全开，远处的灯化成光斑'")
        assert js('draws')>frozen[0]
        assert js('events')==[[True,True],[True,False]]
        note(trustedVisibility=js('events'),hiddenMs=3800,suspended=frozen)
    finally:
        send('Target.disposeBrowserContext',{'browserContextId':context})
        cdp.detach()


def startup(browser):
    """Pause the local Vite split point, interact, then complete or interrupt it."""
    for kind in ('active','lost','abort'):
        hold=[]
        page,model,errors,addresses=launch(browser,390,solid=True,reduced=True,hold=hold)
        assert len(hold)==1 and page.evaluate('!!window.pendingDisplay')
        act(button(page,'拆开镜头'),390)
        act(button(page,'查看卡口'),390)
        expect(model).to_have_attribute('data-pin','5')
        page.evaluate("location.hash='#lens=1.3.6.1.4'")
        expect(button(page,'查看后镜组')).to_have_attribute('aria-pressed','true')
        if kind=='lost':
            page.evaluate("window.pendingDisplay.getExtension('WEBGL_lose_context').loseContext()")
        if kind=='abort':
            hold[0].abort()
        else:
            hold[0].continue_()
        if kind!='active':
            expect(model).to_have_attribute('data-mode','diagram')
            act(button(page,'二维示意 · 重试 3D'),390)
        expect(model).to_have_attribute('data-mode','solid',timeout=10000)
        settle(page)
        expect(button(page,'查看后镜组')).to_have_attribute('aria-pressed','true')
        expect(button(page,'酒红')).to_have_attribute('aria-pressed','true')
        expect(page.get_by_role('slider')).to_have_value('6')
        expect(button(page,'对焦远处灯塔')).to_have_attribute('aria-pressed','true')
        downloads=addresses.count('/lib/aperture/bench.ts')
        assert downloads==(2 if kind=='abort' else 1)
        assert not errors,errors
        note(inFlight=kind,requests=downloads,restored=True)
        page.context.close()


def matrix(browser):
    """Exhaustive local Vite probe using the real templates. The two actual downloads are tested separately."""
    page,_,errors,_=launch(browser,390,solid=False,mirrored=True,reduced=True)
    page.evaluate("""async()=>{
        const [{createDiagram},{shot},{placard,shareCode}]=await Promise.all([
            import('/lib/aperture/diagram.ts'),import('/lib/aperture/pose.ts'),import('/lib/aperture/placard.ts')]);
        const glass=document.createElement('canvas'),diagram=createDiagram(glass);
        const code=document.createElement('canvas'),thumbnail=document.createElement('canvas');
        code.width=code.height=410;
        function scaled(art,size){
            thumbnail.width=size;
            thumbnail.height=Math.round(size*art.height/art.width);
            const c=thumbnail.getContext('2d');
            c.imageSmoothingQuality='high';
            c.drawImage(art,0,0,size,thumbnail.height);
            return thumbnail.toDataURL().split(',')[1];
        }
        window.proof=([finish,stop,focus,part])=>{
            const recipe={finish,stop,focus,part};
            const stage={capture(w,h){diagram.render(shot(recipe,''),w,h);return glass}};
            const sheet=placard(stage,recipe,'',true);
            if(!shareCode(code,recipe))throw Error('Missing QR');
            return [scaled(sheet,320),scaled(sheet,390),scaled(code,123),scaled(code,164)];
        };
    }""")
    readings={}
    decoders=[cv2.QRCodeDetector(),cv2.QRCodeDetectorAruco()]
    for i,recipe in enumerate(product(range(4),range(8),range(2),range(6)),1):
        wanted=production+route+'#lens=1.'+'.'.join(map(str,recipe))
        images=page.evaluate('r=>proof(r)',list(recipe))
        assert len(images)==4
        for width,data in zip([320,390,123,164],images):
            raw=b64decode(data)
            frame=cv2.imdecode(np.frombuffer(raw,dtype=np.uint8),cv2.IMREAD_GRAYSCALE)
            found=[detector.detectAndDecode(frame)[0] for detector in decoders]
            assert all(not link or link==wanted for link in found),(found,wanted)
            key=str(width)+'-'+''.join('y' if link else 'n' for link in found)
            readings.setdefault(key,[]).append(wanted)
            if not all(found) and len(readings[key])<=4:
                (out/f'{key}-{i}.png').write_bytes(raw)
        if i%32==0:
            print(i,{key:len(values) for key,values in readings.items()},flush=True)
    (out/'readings.json').write_text(json.dumps(readings,indent=2),encoding='utf8')
    note(decoders=['OpenCV','OpenCV ArUco'],matrix={key:len(values) for key,values in readings.items()})
    assert i==384 and all(key.endswith('-yy') for key in readings),readings.keys()
    assert not errors,errors
    page.context.close()


with sync_playwright() as api:
    for solid in ((False,) if args.case=='matrix' else (True,False)):
        with api.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'] if solid else ['--disable-webgl']) as browser:
            note(browser=browser.version,webgl=solid)
            if args.case=='matrix':
                matrix(browser)
            if solid and base!=production and args.case in ('all','startup'):
                startup(browser)
            if args.case in ('all','paper'):
                print_package(browser,1440 if solid else 390,solid)
            if args.case in ('all','control'):
                for width in ([1440,390] if solid else [320,667]):
                    controls(browser,width,solid)
            if args.case in ('all','fallback'):
                fallbacks(browser,solid)
                if solid:
                    disabled_graphics(browser)
            if args.case in ('all','tour'):
                motion(browser,solid)
                tour(browser,solid)
                if solid:
                    background(browser)
