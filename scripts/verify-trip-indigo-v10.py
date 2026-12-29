"""Play and draw in Indigo. Isolated guest contexts, public controls and real browser downloads."""
import argparse
import hashlib
import json
import re
import runpy
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import expect, sync_playwright

FRAME = 'iframe[data-module="xilizhuang-koutou"]'
BASE_GAME = '/?app=xilizhuang-koutou&map=indigo'
OBSERVE = runpy.run_path(str(Path(__file__).with_name('verify-voyage-replay.py')))['OBSERVE']
MESSAGES = """
if (window === top) {
  window.received=[];
  addEventListener('message',async e=>{
    if (e.origin !== location.origin || e.data?.type!=='hub:trip-film' || e.data.kind!=='cloth') return;
    const data=e.data.image;
    const sum=await crypto.subtle.digest('SHA-256',await data.arrayBuffer());
    const hash=[...new Uint8Array(sum)].map(x=>x.toString(16).padStart(2,'0')).join('');
    received.push({hash, type:data.type, bytes:data.size});
  });
}
"""
CASES = [(320,568,'classic'), (390,844,'night-harbor'), (812,375,'cozy'), (1440,900,'kinetic')]
FIRST = [(500,225,665,225), (500,775,335,775), (225,500,225,333), (775,500,775,668)]
SECOND = [(775,500,775,332), (225,500,225,668), (500,225,335,225), (500,775,665,775)]


def observe(root):
    root.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))')


def snap(root, name):
    observe(root)
    w = root.page.viewport_size['width']
    root.page.screenshot(path=args.out/f'{w}-{name}.jpg', quality=95)


def press(item):
    item.tap() if item.page.viewport_size['width'] < 1000 else item.click()


def button(root,name):
    return root.get_by_role('button', name=name, exact=True)


def check_bounds(root):
    issues = root.evaluate("""e=>{
      const box=e.querySelector('dialog[open]') || e;
      const err=[];
      if(e.scrollWidth>e.clientWidth+1 || e.scrollHeight>e.clientHeight+1 ||
         box.scrollWidth>box.clientWidth+1 || box.scrollHeight>box.clientHeight+1)
        err.push(['size',box.offsetWidth,box.offsetHeight,box.scrollWidth,box.scrollHeight]);
      for(const item of box.querySelectorAll('button,canvas[data-board],dialog canvas,h2,.ind-instruction')){
        const r=item.getBoundingClientRect();
        if(!r.width || !r.height) continue;
        const hit=document.elementFromPoint(r.x+r.width*.5,r.y+r.height*.5);
        if(r.left<-.1 || r.top<-.1 || r.bottom>innerHeight+.1 || r.right>innerWidth+.1 ||
           (item.matches('button') && (r.width<44 || r.height<44 || !item.contains(hit) ||
           item.scrollWidth>item.clientWidth+1 || item.scrollHeight>item.clientHeight+1)) ||
           (item.matches('canvas') && r.width<120))
          err.push([item.outerHTML.slice(0,80),r.toJSON()]);
      }
      return err;
    }""")
    assert not issues, issues


def pixel_hash(board):
    observe(board)
    return board.evaluate("""async c=>{
      // Reading the live context repeatedly changes Chrome's raster backend.
      const copy=new OffscreenCanvas(c.width,c.height).getContext('2d',{willReadFrequently:true});
      copy.drawImage(c,0,0);
      const raw=copy.getImageData(0,0,c.width,c.height).data;
      const sum=await crypto.subtle.digest('SHA-256',raw);
      return [...new Uint8Array(sum)].join(',');
    }""")


def draw(page, board, cdp, points, cancel=False, hold=False):
    r = board.bounding_box()
    coords = [dict(x=r['x']+x*r['width']/1000,y=r['y']+y*r['height']/1000) for x,y in points]
    if cdp:
        def event(kind, touches):
            cdp.send('Input.dispatchTouchEvent', dict(type='touch'+kind, touchPoints=touches))

        event('Start',[coords[0]])
        for pos in coords[1:]:
            event('Move',[pos])
        if hold:
            hold()
        event('Cancel' if cancel else 'End',[])
    else:
        page.mouse.move(**coords[0])
        page.mouse.down()
        for pos in coords[1:]:
            page.mouse.move(**pos, steps=5)
        if hold:
            hold()
        if cancel:
            page.keyboard.press('Escape')
        page.mouse.up()


def download(root, label, tag, expected):
    w = root.page.viewport_size['width']
    with root.page.expect_download(timeout=20000) as saved:
        press(button(root, label))
    file = saved.value
    dest = args.out/f'{w}-{tag}.png'
    assert file.suggested_filename.startswith('蓝印对花-')
    file.save_as(dest)
    assert file.failure() is None
    with Image.open(dest) as picture:
        assert picture.format == 'PNG' and picture.size==expected, (dest, picture.size)
        assert min(ImageStat.Stat(picture.convert('RGB')).stddev)>22, dest
    return dest


def same_print(cloth, wall):
    with Image.open(cloth) as a, Image.open(wall) as b:
        square = a.convert('RGB').resize((180,180))
        printed = b.crop((208,815,1232,1839)).convert('RGB').resize((180,180))
        error = ImageStat.Stat(ImageChops.difference(square,printed)).mean
        assert max(error)<17, error
        return round(max(error),3)


def fingerprint(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


@contextmanager
def opened(browser,w,h,style,no_audio=False,no_canvas=False):
    mobile = w<1000
    context = browser.new_context(viewport=dict(width=w,height=h),has_touch=mobile,is_mobile=mobile,
                                  service_workers='block', locale='zh-CN', accept_downloads=True,
                                  reduced_motion='reduce' if w!=812 else 'no-preference')
    context.set_default_timeout(10000)
    issues = []

    def guest(route):
        req = route.request
        url = urlsplit(req.url)
        if req.method=='GET' and url.netloc==urlsplit(args.base).netloc:
            if url.path=='/api/hub/session':
                return route.fulfill(json={'authenticated':False,'userId':None})
            if not url.path.startswith('/api/'):
                return route.continue_()
        issues.append([req.method,url.path])
        return route.abort()

    context.route('**/*',guest)
    context.on('weberror',lambda e: issues.append(str(e.error)))
    context.add_init_script(OBSERVE+MESSAGES)
    if no_audio:
        context.add_init_script("window.AudioContext=undefined")
    if no_canvas:
        context.add_init_script("""const getContext=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(...args){
              return this.matches('canvas[data-board]')?null:getContext.apply(this,args)
            }""")
    page = context.new_page()
    record = {'size':[w,h],'theme':style,'touch':mobile,'audio':not no_audio,'canvas':not no_canvas}
    print('RUN',record,flush=True)
    try:
        page.goto(args.base+BASE_GAME+'&style='+style,wait_until='domcontentloaded')
        root = page.frame_locator(FRAME).locator('.xt-indigo')
        expect(root).to_be_visible(timeout=35000)
        expect(page.locator('.hub-frame-loading')).not_to_be_visible()
        expect(page).to_have_url(re.compile('[?&]map=indigo(?:[&#]|$)'))
        observe(root)
        yield page, root, context.new_cdp_session(page) if mobile else None, record
        assert not issues, issues
        results.append(record)
        print('PASS',record,flush=True)
    except Exception:
        print('Browser issues:',issues,flush=True)
        page.screenshot(path=args.out/f'{w}-error.png')
        raise
    finally:
        context.close()


def keyboard(page,root,board):
    board.focus()
    page.keyboard.press('Space')
    for i,(keys,turns) in enumerate([
        (['Right']*7+['Up']*6,0),(['Right']*8,-1),(['Left']*8,1),
        (['Left']*15+['Down']*8,1),(['Right']*16+['Up']*7,2),
    ]):
        expect(root.locator('.ind-count')).to_have_text(f'{i+1} / 5')
        for key in keys:
            page.keyboard.press('Arrow'+key)
        page.keyboard.press('Enter')
        if turns:
            direction='左转' if turns<0 else '右转'
            expect(root.get_by_role('status')).to_contain_text(direction)
            expect(button(root,direction)).to_have_class(re.compile('ind-main'))
            for _ in range(abs(turns)):
                page.keyboard.press('Shift+Space' if turns<0 else 'Space')
    expect(root.locator('.ind-count')).to_have_text('1000 分')
    expect(root.locator('h2')).to_have_text('菊影双鲤')


def play(page,root,cdp,record):
    board = root.locator('[data-board]')
    check_bounds(root)
    sound = root.locator('[data-action=sound]')
    if not record['audio']:
        expect(sound).to_be_disabled()
    else:
        # Start the meter at the click. The two chimes can finish before an
        # overloaded browser returns the Playwright input acknowledgement.
        sound.evaluate("""button=>button.addEventListener('click',()=>{
          window.chimeProbe=new Promise(resolve=>{
            const start=performance.now();
            function measure(){
              const v=peak(), elapsed=performance.now()-start;
              if(v>.001||elapsed>2500){
                resolve({v,elapsed,notes:log.notes,states:[...meters.keys()].map(c=>c.state)});
              }else requestAnimationFrame(measure);
            }
            requestAnimationFrame(measure);
          });
        },{capture:true,once:true})""")
        press(sound)
        expect(sound).to_have_attribute('aria-pressed','true')
        probe = board.evaluate("()=>window.chimeProbe")
        measured = probe['v']
        assert measured>.001, probe
        record['peak'] = round(measured,3)
    snap(root,'first')
    if not cdp:
        keyboard(page,root,board)
    else:
        def step(path, **kwargs):
            draw(page,board,cdp,path,**kwargs)

        step([(500,500)])
        expect(board).to_have_attribute('data-kind','fish')
        check_bounds(root)
        if record['size'][0]!=812:
            before = pixel_hash(board)
            step([(500,225),(490,70)],cancel=True)
            assert pixel_hash(board)==before
            record['cancelledTurn']=True
        snap(root,'arrows')

        def watch():
            expect(root.get_by_role('status')).to_contain_text('松手落印')
            expect(root.locator('.ind-count')).to_have_text('2 / 5')
            snap(root,'held')

        for i,(x,y,u,v) in enumerate(FIRST):
            # First fish starts on its gold plate. Other three start from their shadows.
            step(([(225,228),(338,224)] if i==0 else [])+[(x,y),(u,v)],hold=watch if i==0 else None)
            if i<3:
                expect(root.locator('.ind-count')).to_have_text(f'{i+3} / 5')
        expect(root.get_by_role('status')).to_contain_text('一划落印 4 次')
        expect(root.locator('.ind-count')).to_have_text('1000 分')
    record['score']=1000
    check_bounds(root)
    snap(root,'complete')


def design(page,root,cdp,record):
    board = root.locator('[data-board]')
    count = root.locator('.ind-count')
    visible = root.get_by_role('status')
    original = download(root,'保存图片','plain',(1600,1600))

    def draw_here(*points, **kwargs):
        draw(page,board,cdp,list(points),**kwargs)

    press(button(root,'画花边'))
    check_bounds(root)
    expect(button(root,'撤一笔')).to_be_disabled()
    expect(button(root,'用花边')).to_be_disabled()
    expect(count).to_have_text('0 / 12 笔')
    blank = pixel_hash(board)
    draw_here((70,500))
    expect(visible).to_contain_text('从中间')
    draw_here((325,393),(548,200),cancel=True)
    assert pixel_hash(board)==blank
    draw_here((300,425))
    expect(count).to_have_text('1 / 12 笔')
    observe(board)
    assert board.evaluate("""c=>{
      const copy=new OffscreenCanvas(c.width,c.height).getContext('2d',{willReadFrequently:true});
      copy.drawImage(c,0,0);
      return [300,700].every(x=>{
        const [r,g,b]=copy.getImageData(x*1.24,425*1.24,1,1).data;
        return r>235&&g>210&&b>165;
      });
    }""")
    press(button(root,'撤一笔'))
    assert pixel_hash(board)==blank
    if not cdp:
        board.focus()
        for key in ['ArrowRight','Enter','Space','ArrowUp','ArrowUp','ArrowRight','Space']:
            page.keyboard.press(key)
        expect(count).to_have_text('2 / 12 笔')
        for key in ['Backspace','Space','ArrowDown','Escape']:
            page.keyboard.press(key)
        expect(count).to_have_text('1 / 12 笔')
        page.keyboard.press('Escape')
        expect(count).to_have_text('1000 分')
        press(button(root,'画花边'))
        assert pixel_hash(board)==blank
        record['keyboard']='all five, drawn line, dot, undo, cancelled stroke and draft'
    if record['size'][0]==320:
        for i in range(13):
            draw_here((300,240+40*i))
        expect(count).to_have_text('12 / 12 笔')
        expect(visible).to_contain_text('画满')
        press(button(root,'撤一笔'))
        expect(count).to_have_text('11 / 12 笔')
        press(button(root,'放弃修改'))
        press(button(root,'画花边'))
        assert pixel_hash(board)==blank
        record['strokeCap']=12
    preset = root.locator('[data-action=preset]')
    for label in ['枣花','水纹','燕尾','空白']:
        press(preset)
        expect(preset).to_have_text(label)
        check_bounds(root)
    assert pixel_hash(board)==blank
    for _ in range(record['size'][0]%3):
        press(preset)
    draw_here((500,498),(606,289),(693,251),(698,372),(633,482),(500,498))
    draw_here((528,566),(668,532),(742,590),(703,716),(580,655),(528,566))
    draw_here((500,755))
    draw_here((755,447))
    expect(count).to_have_text('4 / 12 笔')
    if record['size'][0]==390:
        # The host menu takes focus outside the game's frame.
        press(page.locator('button[aria-controls="hub-module-tools"]'))
        expect(page.locator('#hub-module-tools')).to_be_visible()
        assert root.evaluate('()=>peak()')==0
        press(page.locator('#hub-module-tools button[aria-label="收起工作台菜单"]'))
        expect(count).to_have_text('4 / 12 笔')
        record['hostMenu']=True
    pictures = set()
    for n in [8,4,6]:
        item = button(root,f'{n} 朵')
        press(item)
        expect(item).to_have_attribute('aria-pressed','true')
        pictures.add(pixel_hash(board))
    assert len(pictures)==3
    snap(root,'drawing')
    press(button(root,'用花边'))
    expect(count).to_have_text('1000 分')
    check_bounds(root)
    framed = download(root,'保存图片','framed',(1600,1600))
    assert fingerprint(framed)!=fingerprint(original)
    press(button(root,'画花边'))
    expect(count).to_have_text('4 / 12 笔')
    press(button(root,'撤一笔'))
    press(preset)
    press(button(root,'放弃修改'))
    restored = download(root,'保存图片','restored',(1600,1600))
    assert fingerprint(framed)==fingerprint(restored)
    record.update(mirroredDot=True, repeats=3, discard='byte-identical')
    snap(root,'printed')
    return framed


def delay_encoder(root):
    root.evaluate("""()=>{
      const encoder=HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob=function(fn,...args) {
        HTMLCanvasElement.prototype.toBlob=encoder;
        window.late=new Promise(resolve=>encoder.call(this,v=>resolve(()=>fn(v)),...args));
      };
    }""")


def delivery(page,root,record,framed):
    dialog = root.get_by_role('dialog',name='手机壁纸')
    message = root.get_by_role('status')
    press(button(root,'预览手机壁纸'))
    expect(dialog).to_be_visible()
    check_bounds(root)
    snap(root,'wall')
    portrait = download(root,'保存壁纸','night',(1440,2560))
    record['nightError'] = same_print(framed,portrait)
    page.keyboard.press('Escape')
    expect(dialog).not_to_be_visible()
    expect(root).to_be_visible()

    # Empty encoder: retain the print and allow instant retry.
    root.evaluate("""()=>{
      const encoder=HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob=function(fn) {
        HTMLCanvasElement.prototype.toBlob=encoder;
        fn(null);
      };
    }""")
    press(button(root,'保存图片'))
    expect(message).to_contain_text('请重试')
    retry = download(root,'保存图片','retry',(1600,1600))
    assert fingerprint(retry)==fingerprint(framed)
    if record['size'][0]==390:
        # Closing the wallpaper preview also cancels any late download.
        press(button(root,'预览手机壁纸'))
        delay_encoder(root)
        press(button(root,'保存壁纸'))
        expect(button(root,'保存壁纸')).to_be_disabled()
        press(button(root,'返回花布'))
        root.evaluate("""async()=>{
          window.lateDownloads=0;
          const click=HTMLAnchorElement.prototype.click;
          HTMLAnchorElement.prototype.click=()=>lateDownloads++;
          (await late)();
          HTMLAnchorElement.prototype.click=click;
          delete window.late;
        }""")
        assert root.evaluate('()=>lateDownloads')==0
        # Delay a real PNG until entering a new draft. No late gift target may open.
        delay_encoder(root)
        press(button(root,'做成礼盒'))
        expect(button(root,'做成礼盒')).to_be_disabled()
        press(button(root,'画花边'))
        root.evaluate("async()=>{(await late)();delete window.late}")
        press(button(root,'放弃修改'))
        expect(page.get_by_role('dialog',name='旅途短片')).not_to_be_visible()
        assert not page.evaluate('received.length')
        record['lateIgnored']=True
    color = '松青' if record['size'][0] in (390,812) else '黛紫'
    press(button(root,color))
    print_file = download(root,'保存图片','dyed',(1600,1600))
    assert fingerprint(print_file)!=fingerprint(framed)
    press(button(root,'画花边'))
    expect(root.locator('.ind-count')).to_have_text('4 / 12 笔')
    press(button(root,'放弃修改'))
    press(button(root,'预览手机壁纸'))
    recolored = download(root,'保存壁纸','dyed-wall',(1440,2560))
    snap(root,'dyed-wall')
    assert fingerprint(recolored)!=fingerprint(portrait)
    record['dyedError'] = same_print(print_file,recolored)
    press(button(root,'返回花布'))
    expect(dialog).not_to_be_visible()
    press(button(root,'做成礼盒'))
    studio = page.get_by_role('dialog',name='旅途短片')
    expect(studio).to_be_visible(timeout=15000)
    expect(studio.get_by_label('产品名',exact=True)).to_have_value('蓝印枣礼')
    expect(studio.locator('canvas')).to_have_attribute('data-render',re.compile('three|flat'),timeout=20000)
    page.wait_for_function('received.length===1')
    reply = page.evaluate('received[0]')
    assert reply['type']=='image/png' and reply['bytes']<=8*1024**2
    assert reply['hash']==fingerprint(print_file), reply
    snap(root,'gift')
    press(button(studio,'回到游戏'))
    expect(button(root,color)).to_have_attribute('aria-pressed','true')
    expect(root.locator('.ind-count')).to_have_text('1000 分')
    press(button(root,'画花边'))
    for _ in range(4):
        press(button(root,'撤一笔'))
    change = root.locator('[data-action=preset]')
    for _ in range(3):
        if change.inner_text()=='空白':
            break
        press(change)
    press(button(root,'去花边'))
    expect(message).to_contain_text('已恢复原花布')
    expect(root.locator('.ind-count')).to_have_text('1000 分')
    record.update(gift=reply,dye=color,encoderRetry=True)


def retry(page,root,cdp,record):
    board=root.locator('[data-board]')
    press(button(root,'再来一幅'))
    expect(root.locator('.ind-count')).to_have_text('1 / 5')
    expect(button(root,record['dye'])).to_have_attribute('aria-pressed','true')
    draw(page,board,cdp,[(67,61)])
    expect(root.get_by_role('status')).to_contain_text('扣 20 分')
    for _ in range(2):
        press(root.locator('[data-action=hint]'))
    draw(page,board,cdp,[(500,500)])
    for x,y,u,v in SECOND:
        draw(page,board,cdp,[(x,y),(u,v)])
    expect(root.locator('.ind-count')).to_have_text('950 分')
    expect(root.get_by_role('status')).to_contain_text('失手 1 次，提示 1 次')
    press(button(root,'画花边'))
    expect(root.locator('.ind-count')).to_have_text('0 / 12 笔')
    press(button(root,'放弃修改'))
    if record['audio']:
        press(button(root,'音效开'))
        expect(button(root,'音效关')).to_be_visible()
    press(button(root,'返回沙盘'))
    expect(root).to_have_count(0)
    frame = page.frame_locator(FRAME)
    table = frame.locator('.cr-table')
    expect(table).to_have_attribute('data-mode','sandbox',timeout=45000)
    expect(table.locator('.cr-busy[hidden]')).to_be_attached(timeout=45000)
    press(table.locator('[data-cr=games]'))
    expect(table.locator('.cr-awards span')).to_have_text('1 / 8 枚印')
    stamp = table.locator('.cr-games [data-visit=indigo]')
    expect(stamp.locator('em')).to_have_text('已盖印')
    press(stamp)
    expect(root.locator('.ind-count')).to_have_text('1 / 5')
    expect(root.locator('[data-action=sound]')).to_have_attribute('aria-pressed','false')
    draw(page,board,cdp,[(500,500)])
    draw(page,board,cdp,[(688,225)])
    expect(button(root,'左转')).to_have_class(re.compile('ind-main'))
    draw(page,board,cdp,[(688,225)])
    expect(root.locator('.ind-count')).to_have_text('3 / 5')
    record['arrowEdge']=True
    record.update(next=950,stamps=1,reentry=True)


def visibility(browser):
    # A managed Playwright page keeps focus emulation on. Use an isolated target
    # as in verify-novel-shelf.py to obtain actual Chrome visibility events.
    session = browser.new_browser_cdp_session()
    send = session.send
    context = send('Target.createBrowserContext')['browserContextId']
    tab = {'url': 'about:blank', 'browserContextId': context}
    first = send('Target.createTarget', tab)['targetId']
    target = send('Target.attachToTarget', {'targetId': first})['sessionId']
    result = {}

    def receive(event):
        message = json.loads(event['message'])
        if 'id' in message:
            result[message['id']] = message

    session.on('Target.receivedMessageFromTarget', receive)

    def call(method, **params):
        command = json.dumps({'id': 1, 'method': method, 'params': params})
        send('Target.sendMessageToTarget', {'sessionId': target, 'message': command})
        until = time.monotonic() + 10
        while 1 not in result:
            assert time.monotonic() < until, method
            send('Browser.getVersion')
        response = result.pop(1)
        assert 'result' in response, response
        return response['result']

    def read(js):
        answer = call('Runtime.evaluate', expression=js, returnByValue=True)
        assert 'exceptionDetails' not in answer, answer
        return answer['result'].get('value')

    def wait(js):
        until = time.monotonic()+18
        while not read('Boolean('+js+')'):
            assert time.monotonic() < until, js
            time.sleep(.06)

    def click(selector, u=.5, v=.5):
        position = read(f"""(()=>{{
          const frame=document.querySelector('iframe[data-module]');
          const f=frame.getBoundingClientRect(),r=frame.contentDocument.querySelector('{selector}').getBoundingClientRect();
          return {{x:f.x+r.left+r.width*{u},y:f.y+r.top+r.height*{v}}}
        }})()""")
        for kind in ['mousePressed', 'mouseReleased']:
            call('Input.dispatchMouseEvent', type=kind, button='left', clickCount=1, **position)

    observer = OBSERVE + """
      const paint=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(...args) {
        if (this.canvas.matches('canvas[data-board]')) log.frames++;
        return paint.apply(this,args);
      };
      const originalFetch=window.fetch;
      window.denied=[];
      window.fetch=(input,init={})=>{
        const url=new URL(input.url||input,location.href);
        if((init.method||input.method||'GET')==='GET' && url.origin===location.origin){
          if (url.pathname==='/api/hub/session')return Promise.resolve(Response.json({authenticated:false,userId:null}));
          if (!url.pathname.startsWith('/api/'))return originalFetch(input,init);
        }
        denied.push(url.pathname);
        return Promise.reject(new Error('Unexpected fetch'));
      };
    """
    try:
        call('Page.enable')
        call('Page.addScriptToEvaluateOnNewDocument', source=observer)
        call('Network.enable')
        call('Network.setBlockedURLs', urls=['https://*', args.base+'/api/*'])
        call('Page.navigate', url=args.base+BASE_GAME)
        wait("""document.querySelector('iframe[data-module]')?.contentDocument?.querySelector('.xt-indigo [data-board]')""")
        read("""window.scout = document.querySelector('iframe[data-module]').contentWindow;
            scout.log.changes=[];true""")
        wait("""scout.log.frames>0 && !document.querySelector('.hub-frame-loading')""")
        click('.xt-indigo [data-action=sound]')
        wait('scout.meters.size>0&&scout.peak()>.001')
        second = send('Target.createTarget', tab)['targetId']
        send('Target.activateTarget', {'targetId': second})
        wait('scout.document.hidden&&[...scout.meters.keys()].every(c=>c.state==="suspended")')
        frames = read('scout.log.frames')
        time.sleep(.25)
        assert read('scout.log.frames') == frames
        send('Target.activateTarget', {'targetId': first})
        wait('!scout.document.hidden && scout.log.frames>'+str(frames))
        events = read('scout.log.changes.filter(e=>e[0]==="visibilitychange")')
        assert events == [['visibilitychange', True, True], ['visibilitychange', False, True]], events
        assert read('scout.peak()')==0
        notes = read('scout.log.notes')
        click('.xt-indigo [data-board]')
        wait(f'scout.peak()>.001 && scout.log.notes>{notes}')
        assert read("""scout.document.querySelector('[data-board]').dataset.kind""")=='fish'
        assert not read('denied.length+scout.denied.length')
        send('Target.closeTarget',{'targetId':second})
        results.append({'case':'visibility','events':events,'framesWhileHidden':0,'continued':'fish'})
        print('PASS',results[-1],flush=True)
    finally:
        send('Target.disposeBrowserContext',{'browserContextId': context})
        session.detach()


def main(browser):
    for w,h,style in CASES:
        if args.widths and w not in args.widths:
            continue
        with opened(browser,w,h,style,no_audio=w==320) as (page,root,cdp,record):
            play(page,root,cdp,record)
            framed=design(page,root,cdp,record)
            delivery(page,root,record,framed)
            retry(page,root,cdp,record)
    if not args.widths:
        visibility(browser)
        with opened(browser,390,844,'classic',no_canvas=True) as (page,root,_,record):
            expect(root.get_by_role('alert')).to_contain_text('无法绘制蓝印花布')
            press(button(root,'返回沙盘'))
            expect(root).to_have_count(0)
            expect(page).to_have_url(re.compile('map=sandbox'),timeout=15000)
            record['fallback']='map=sandbox'


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:49431')
    parser.add_argument('--out',type=Path,default=Path('outputs/v10/indigo'))
    parser.add_argument('--widths',type=int,nargs='+')
    args=parser.parse_args()
    args.base=args.base.rstrip('/')
    args.out.mkdir(exist_ok=True,parents=True)
    results=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
        report={'browser':browser.version,'runs':results,'passed':False}
        try:
            main(browser)
            report['passed']=True
        finally:
            (args.out/'results.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
            browser.close()
