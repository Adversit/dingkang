"""Exercise evening reading in Chrome with real clicks, foreground audio and decoded PNGs.

python -B -X utf8 scripts/verify-reading-room.py --base http://127.0.0.1:49412 --out outputs/v9/reading
Add --public for clean unmocked guests or --only realtime for a complete 5-minute session.
"""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import runpy
import time
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright

letter = runpy.run_path(str(Path(__file__).with_name('verify-letter-product.py')))
visit = letter['visit']
SECRET = letter['SECRET']
EXCERPT = '窗前的月亮\n也在读这本书。🌙'
SIZES = {
    390:(844,'night-harbor'), 844:(390,'cozy'), 320:(568,'classic'), 568:(320,'kinetic'),
    768:(1024,'cozy'), 1440:(900,'classic'), 412:(915,'kinetic'), 1280:(720,'night-harbor'),
}

WATCH = """
(() => {
 const w = window.readingTest = {offset:0, paints:[], printed:[], audio:[]};
 const now = Date.now;
 Date.now = () => now()+w.offset;
 const draw = CanvasRenderingContext2D.prototype.drawImage;
 CanvasRenderingContext2D.prototype.drawImage = function(img,...args) {
   if(this.canvas.classList.contains('character-canvas'))w.paints.push([args.length,args[0],args[1]]);
   return draw.call(this,img,...args);
 };
 const print = CanvasRenderingContext2D.prototype.fillText;
 CanvasRenderingContext2D.prototype.fillText = function(t,...args) {
   if(this.canvas.width===900 && this.canvas.height===1500)w.printed.push(t);
   return print.call(this,t,...args);
 };
 const blob=HTMLCanvasElement.prototype.toBlob;
 HTMLCanvasElement.prototype.toBlob=function(done,...rest){
    if(this.width===900 && w.failure) {
      const failure=w.failure;
      w.failure='';
      if(failure==='fail')return queueMicrotask(()=>done(null));
      if(failure==='hold'){w.release=()=>blob.call(this,done,...rest);return;}
    }
    return blob.call(this,done,...rest);
 };
 window.AudioContext=class extends AudioContext {
  constructor(){
    if(w.noSound)throw Error('unavailable');
    super();
    w.audio.push(this);
  }
 };
})();
"""


def snap(v, name):
    dims = v.frame.locator('.wd-reading-room').evaluate(
        'el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]')
    v.page.screenshot(path=v.out / f'{v.width}-{name}.jpg', quality=92, scale='css')
    assert dims[0]+1 >= dims[1] and dims[2]+1 >= dims[3], (v.width, name, dims)
    small = v.frame.locator('.wd-reading-room button:visible').evaluate_all(
        'els=>els.filter(el=>el.offsetWidth<44||el.offsetHeight<44).map(el=>el.innerText)')
    assert not small, small
    return dims


def observe(v, public):
    if public:
        v.ctx.unroute_all()
    log = []
    v.ctx.on('request', lambda req: log.append((req.method,req.url)))
    v.ctx.add_init_script(WATCH)
    v.page.set_default_timeout(24000)
    return log


def open_room(v):
    v.use(v.btn('伴读'))
    expect(v.btn('开始伴读')).to_be_focused()
    expect(v.frame.locator('canvas.character-canvas.loaded')).to_be_visible(timeout=24000)


def check_audio(f, expected):
    f.wait_for_function('count=>readingTest.audio.filter(ctx=>ctx.state==="running").length===count && '
                        'readingTest.audio.every(ctx=>ctx.state==="running"||ctx.state==="closed")', arg=expected,
                        timeout=6500)


def downloaded(v, label):
    canvas = v.frame.locator('.wd-bookmark-view canvas')
    png = base64.b64decode(canvas.evaluate("c=>c.toDataURL('image/png').split(',')[1]"))
    with v.page.expect_download(timeout=18000) as pending:
        v.use(v.btn('下载书签'))
    file = pending.value
    assert '晚灯书签-' in file.suggested_filename and '-5分钟.png' in file.suggested_filename
    path = v.out / f'{v.width}-{label}.png'
    file.save_as(path)
    assert png == path.read_bytes()
    with Image.open(path) as im:
        im.load()
        assert im.size == (900, 1500) and im.format == 'PNG'
        assert im.convert('L').getextrema()[0] < 55
    return hashlib.sha256(png).hexdigest()


def finish(v):
    f = v.frame
    f.evaluate('readingTest.offset += 301000')
    expect(v.btn('下载书签')).to_be_enabled(timeout=6000)
    check_audio(f, 0)
    return f.get_by_label('摘一句到书签上')


def session(browser, args, width, account=False):
    height, theme = SIZES[width]
    role = 'account' if account else 'guest'
    with visit(browser,args,width,height,role) as v:
        log = observe(v, args.public)
        v.open('' if account else '&style='+theme)
        f = v.frame
        v.field.fill(SECRET)
        if width == 568:
            v.use(v.btn('调暗灯光'))
        if not account:
            assert not any('wandeng-expressions.webp' in u for _, u in log)
        v.page.screenshot(path=v.out/f'{width}-entry.jpg',scale='css')
        open_room(v)
        expect(f.get_by_role('timer')).to_have_text('15:00')
        assert f.evaluate('readingTest.audio.length===0')
        data = {'size':[width,height], 'role':role, 'theme':None if account else theme, 'ready':snap(v,'ready')}
        v.use(v.btn('关闭伴读'))
        expect(v.btn('伴读')).to_be_focused()
        open_room(v)
        v.page.keyboard.press('Escape')
        expect(v.btn('伴读')).to_be_focused()
        expect(v.field).to_have_value(SECRET)
        open_room(v)
        v.use(v.btn('25 分钟'))
        expect(f.get_by_role('timer')).to_have_text('25:00')
        v.use(v.btn('开始伴读'))
        v.use(v.btn('开雨声'))
        check_audio(f,1)
        v.use(v.btn('暂停'))
        check_audio(f,0)
        held = f.get_by_role('timer').inner_text()
        f.evaluate('readingTest.offset += 23000')
        v.use(v.btn('继续伴读'))
        expect(f.get_by_role('timer')).to_have_text(held)
        v.use(v.btn('暂停'))
        v.use(v.btn('重新选时长'))
        v.use(v.btn('5 分钟'))
        v.use(v.btn('开始伴读'))
        v.use(v.btn('开雨声'))
        check_audio(f,1)
        data['reading'] = snap(v,'running')
        field = finish(v)
        data['blank'] = downloaded(v,'blank')
        field.fill('山'*260)
        expect(v.btn('下载书签')).to_be_disabled()
        expect(f.get_by_text('书签能放四行，请缩短摘句。')).to_be_visible()
        field.fill(EXCERPT)
        expect(v.btn('下载书签')).to_be_enabled()
        printed = f.evaluate('readingTest.printed')
        assert all(part in printed for part in EXCERPT.splitlines()) and not any(SECRET in line for line in printed)
        data['done'] = snap(v,'bookmark')
        data['quote'] = downloaded(v,'quote')
        assert data['blank'] != data['quote']
        v.use(v.btn('再读一段'))
        expect(f.get_by_role('timer')).to_have_text('05:00')
        v.use(v.btn('开始伴读'))
        expect(finish(v)).to_have_value('')
        v.use(v.btn('回去写'))
        expect(v.field).to_have_value(SECRET)
        expect(v.field).to_be_focused()
        f.wait_for_function('paperTest.images.every(u=>paperTest.released.includes(u))')
        assert not v.actions
        assert not any(m not in ('GET','HEAD') or SECRET in u for m,u in log)
        if not account:
            assert not any('/api/m/wandeng-evening' in u for _,u in log)
        assert all('closed'==s for s in f.evaluate('readingTest.audio.map(a=>a.state)'))
        data['paintCount'] = f.evaluate('readingTest.paints.length')
        assert data['paintCount'] < 26
        return data

def visibility(browser, args):
    # An unmanaged, separate Chrome context avoids Playwright's forced page focus.
    session = browser.new_browser_cdp_session()
    send = session.send
    context = send('Target.createBrowserContext')['browserContextId']
    tab = {'url':'about:blank','browserContextId':context}
    first = send('Target.createTarget', tab)['targetId']
    target = send('Target.attachToTarget', {'targetId':first})['sessionId']
    replies = {}
    driver = browser.new_page()

    def receive(event):
        msg = json.loads(event['message'])
        if 'id' in msg:
            replies[msg['id']] = msg

    session.on('Target.receivedMessageFromTarget', receive)

    def command(method, **params):
        msg = json.dumps({'id':1, 'method':method, 'params':params})
        send('Target.sendMessageToTarget', {'sessionId':target, 'message':msg})
        deadline = time.monotonic()+12
        while 1 not in replies:
            assert time.monotonic()<deadline, method
            driver.wait_for_timeout(10)
        reply=replies.pop(1)
        assert 'result' in reply, reply
        return reply['result']

    def js(expr):
        r=command('Runtime.evaluate',expression=expr,returnByValue=True)
        assert 'exceptionDetails' not in r, r
        return r['result'].get('value')

    def wait(expr):
        limit=time.monotonic()+45
        while not js(expr):
            assert time.monotonic()<limit,expr
            driver.wait_for_timeout(75)

    def tap(label):
        selector=f"findButton('{label}')"
        wait('!!'+selector)
        js(selector+".scrollIntoView({block:'center',behavior:'instant'})")
        driver.wait_for_timeout(150)
        xy=js(f"""(()=>{{
          const r={selector}.getBoundingClientRect(),f=iframe.getBoundingClientRect();
          return {{x:r.left+r.width/2+f.left,y:r.top+r.height/2+f.top}};
        }})()""")
        command('Input.dispatchTouchEvent',type='touchStart',touchPoints=[xy])
        command('Input.dispatchTouchEvent',type='touchEnd',touchPoints=[])

    try:
        command('Emulation.setDeviceMetricsOverride',width=390,height=844,deviceScaleFactor=1,mobile=True)
        command('Emulation.setTouchEmulationEnabled',enabled=True)
        command('Page.enable')
        command('Page.addScriptToEvaluateOnNewDocument',source=WATCH)
        command('Page.navigate',url=args.base+'/?app=wandeng-evening&style=kinetic')
        wait("""document.querySelector('iframe[data-module="wandeng-evening"]')?.contentDocument?.querySelector('.wd-read-entry')
                &&!document.querySelector('.hub-frame-loading')""")
        js("""window.iframe=document.querySelector('iframe[data-module="wandeng-evening"]');
              window.record=iframe.contentWindow.readingTest;
              window.clock=()=>iframe.contentDocument.querySelector('.wd-dial span')?.innerText;
              window.findButton=label=>Array.from(iframe.contentDocument.querySelectorAll('button'))
              .find(b=>b.ariaLabel===label||b.innerText.trim()===label);void 0""")
        assert js('!!record'), 'clock and audio instrumentation failed to load'
        js("""window.trusted=[];window.inRoom=[];
              document.addEventListener('visibilitychange',e=>trusted.push([e.isTrusted,document.visibilityState]));
              iframe.contentDocument.addEventListener('visibilitychange',e=>inRoom.push([e.isTrusted,iframe.contentDocument.visibilityState]));""")
        tap('伴读')
        tap('5 分钟')
        tap('开始伴读')
        tap('开雨声')
        wait("record.audio[0]?.state==='running'&&record.paints.length>0")
        before=js('clock()')
        other=send('Target.createTarget',tab)['targetId']
        send('Target.activateTarget',{'targetId':other})
        wait("document.hidden&&record.audio[0].state==='closed'")
        driver.wait_for_timeout(250)
        hidden=js("[clock(),record.paints.length]")
        driver.wait_for_timeout(3500)
        assert hidden==js("[clock(),record.paints.length]")
        send('Target.activateTarget',{'targetId':first})
        wait("!document.hidden&&clock()!=='05:00'&&clock()!=='04:59'")
        after=js('clock()')
        assert before>after and js("record.audio.every(a=>a.state==='closed')&&!!findButton('开雨声')")
        tap('开雨声')
        wait("record.audio[1]?.state==='running'")
        send('Target.activateTarget',{'targetId':other})
        wait("document.hidden&&record.audio[1].state==='closed'")
        js('record.offset+=301000')
        send('Target.activateTarget',{'targetId':first})
        wait("!document.hidden&&!!findButton('下载书签')")
        events,room_events=js('[trusted,inRoom]')
        assert events==room_events==[[True,'hidden'],[True,'visible']]*2,(events,room_events)
        assert js('record.audio.length===2&&record.audio.every(a=>a.state==="closed")')
        return {'events':events,'room':room_events,'before':before,'hidden':hidden,'after':after,'closed':2}
    finally:
        send('Target.disposeBrowserContext',{'browserContextId':context})
        session.detach()
        driver.close()


def faults(browser, args):
    with visit(browser,args,390,844) as v:
        observe(v,False)
        v.ctx.route('**/wandeng-expressions.webp',lambda route:route.abort(),times=1)
        v.open()
        f=v.frame
        v.use(v.btn('三句小记'))
        fields=f.locator('.wd-lines input')
        expect(fields).to_have_count(3)
        fields.nth(0).fill(SECRET)
        v.use(v.btn('伴读'))
        v.use(v.btn('重新加载人物'))
        expect(f.locator('canvas.character-canvas.loaded')).to_have_count(1)
        v.use(v.btn('5 分钟'))
        v.use(v.btn('开始伴读'))
        f.evaluate('readingTest.noSound=true')
        v.use(v.btn('开雨声'))
        expect(f.get_by_text('这个浏览器暂时无法播放环境声。')).to_be_visible()
        f.evaluate('readingTest.noSound=false')
        v.use(v.btn('开雨声'))
        check_audio(f,1)
        field=finish(v)
        field.fill(EXCERPT)
        f.evaluate("readingTest.failure='fail'")
        v.use(v.btn('下载书签'))
        expect(f.get_by_text('图片生成失败，请再试一次。')).to_be_visible()
        expect(field).to_have_value(EXCERPT)
        exported=downloaded(v,'retry')
        f.wait_for_function('paperTest.images.every(u=>paperTest.released.includes(u))')
        pending=[]
        v.page.on('download',lambda file:pending.append(file.suggested_filename))
        f.evaluate("readingTest.failure='hold'")
        v.use(v.btn('下载书签'))
        expect(v.btn('正在生成')).to_be_disabled()
        v.use(v.btn('回去写'))
        expect(fields.nth(0)).to_have_value(SECRET)
        expect(fields.nth(1)).to_be_focused()
        f.evaluate('readingTest.release()')
        v.page.wait_for_timeout(400)
        assert not pending and f.evaluate('paperTest.images.length===1')
        return {'unavailable':['portrait','audio','PNG'],'recovered':exported,'late_downloads':pending}


def avatar(browser, args):
    with visit(browser,args,1280,720,'account') as v:
        observe(v,False)
        v.page.emulate_media(reduced_motion='no-preference')
        writes=[]
        def preference(route):
            if route.request.method != 'PUT':
                return route.fallback()
            writes.append(route.request.post_data_json)
            return route.fulfill(json={'revision':19+len(writes),'values':writes[-1]['values']})
        v.ctx.route('**/api/hub/state/wandeng-evening',preference)
        v.state['provider']={'configured':True,'model':'fixture'}
        v.state['preferences']['consent']=1
        v.open('?view=chat')
        f=v.frame
        face=f.locator('.avatar-stage')
        expect(f.locator('canvas.character-canvas.loaded')).to_have_count(1)
        expect(face).to_have_attribute('data-motion','on')
        v.use(v.btn('表情'))
        v.use(v.btn('预览表情：思考'))
        expect(face).to_have_attribute('data-expression','思考')
        v.use(v.btn('回到自然状态'))
        v.page.keyboard.press('Escape')
        expect(v.btn('表情')).to_be_focused()
        v.use(v.btn('表情'))
        v.use(v.btn('关闭表情面板'))
        v.use(v.btn('打个招呼'))
        expect(face).to_have_attribute('data-expression','招手')
        v.page.screenshot(path=v.out/'hello.jpg')
        f.get_by_label('对话内容').fill(SECRET)
        expect(face).to_have_attribute('data-expression','倾听')
        f.get_by_label('对话内容').fill('')
        expect(face).to_have_attribute('data-expression','平静')
        v.use(v.btn('暂停动态'))
        expect(face).to_have_attribute('data-motion','off')
        assert f.evaluate("localStorage.getItem('wandeng-visual-motion')==='off'")
        v.page.wait_for_timeout(200)
        still=f.evaluate('readingTest.paints.length')
        v.page.wait_for_timeout(3400)
        assert f.evaluate('readingTest.paints.length')==still
        v.use(v.btn('开启动态'))
        f.wait_for_function('n=>readingTest.paints.length>=n+3',arg=still,timeout=5500)
        poses=f.evaluate('readingTest.paints.slice(-3)')
        assert [p[1] for p in poses]==[0,362,0] and all(p[0]==8 for p in poses),poses
        f.evaluate("document.documentElement.dataset.hubMotion='off'")
        expect(face).to_have_attribute('data-motion','off')
        expect(v.btn('开启动态')).to_be_disabled()
        f.evaluate("document.documentElement.dataset.hubMotion='on'")
        expect(face).to_have_attribute('data-motion','on')
        v.page.emulate_media(reduced_motion='reduce')
        expect(v.btn('开启动态')).to_be_disabled()
        v.use(v.btn('收起对话，专注陪伴'))
        expect(f.locator('.conversation-panel')).to_be_hidden()
        v.use(v.btn('展开对话'))
        expect(f.locator('.conversation-panel')).to_be_visible()
        assert not v.actions
        assert writes == [{'expectedRevision':19+i, 'values':{'wandeng-visual-motion':s}}
                          for i,s in enumerate(('off','on'))], writes
        return {'static_stopped':True,'poses':poses,'chat_actions':len(v.actions),'writes':writes}


def realtime(browser, args):
    # No clock or audio wrappers: observe a real session from first tap to download.
    with visit(browser,args,390,844) as v:
        if args.public:
            v.ctx.unroute_all()
        log=[]
        v.ctx.on('request',lambda req:log.append((req.method,req.url)))
        v.page.emulate_media(reduced_motion='no-preference')
        v.open('&style=kinetic')
        v.field.fill(SECRET)
        open_room(v)
        v.use(v.btn('5 分钟'))
        start=time.monotonic()
        v.use(v.btn('开始伴读'))
        v.use(v.btn('开雨声'))
        expect(v.btn('关雨声')).to_be_visible()
        samples=[]
        for prefix in ['04:','03:','02:','01:','00:']:
            v.frame.wait_for_function(
                "s=>document.querySelector('.wd-dial span')?.innerText.startsWith(s)",arg=prefix,timeout=73000)
            now=v.frame.get_by_role('timer').inner_text()
            v.page.screenshot(path=v.out/(prefix[:2]+'.jpg'),scale='css')
            samples.append([round(time.monotonic()-start,2),now])
            print('Wall time',samples[-1],flush=True)
        expect(v.btn('下载书签')).to_be_visible(timeout=73000)
        elapsed=time.monotonic()-start
        assert 299.5<=elapsed<=305,elapsed
        v.frame.get_by_label('摘一句到书签上').fill(EXCERPT)
        snap(v,'real')
        sha=downloaded(v,'real')
        v.use(v.btn('回去写'))
        expect(v.field).to_be_focused()
        expect(v.field).to_have_value(SECRET)
        v.frame.wait_for_function('paperTest.images.every(u=>paperTest.released.includes(u))')
        assert not any(m not in ('GET','HEAD') or SECRET in u or '/api/m/wandeng-evening' in u for m,u in log)
        return {'seconds':round(elapsed,3),'samples':samples,'sha256':sha}


def narrow_chat(browser, args):
    results=[]
    for w,h in ((320,568),(844,390),(768,1024)):
        with visit(browser,args,w,h,'account') as v:
            v.open('?view=chat')
            f=v.frame
            face=f.locator('.avatar-stage')
            canvas=f.locator('canvas.character-canvas.loaded')
            expect(canvas).to_be_visible()
            assert f.evaluate('window.scrollY')==0,(w,f.evaluate('window.scrollY'))
            v.use(v.btn('表情'))
            for label in ('平静','眨眼','微笑','开心','倾听','思考','安慰','惊讶','俏皮','招手','回应 · 开口','回应 · 收口'):
                v.use(v.btn('预览表情：'+label))
                expect(face).to_have_attribute('data-expression',label)
                assert canvas.evaluate("""async c=>{
                  await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
                  const px=c.getContext('2d').getImageData(0,0,c.width,4).data;
                  return !px.some((n,i)=>i%4===3&&n>80);
                }"""),(w,label)
            v.use(v.btn('关闭表情面板'))
            expect(v.btn('表情')).to_be_focused()
            v.page.screenshot(path=v.out/f'{w}-avatar.jpg',scale='css')
            rect=canvas.bounding_box()
            assert rect['y']>=0 and abs(rect['height']-rect['width'])<2
            results.append([w,h,12])
    return results


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--base', required=True)
    parser.add_argument('--out', required=True, type=Path)
    parser.add_argument('--public', action='store_true')
    parser.add_argument('--widths', type=int, nargs='+', default=list(SIZES))
    parser.add_argument('--only', choices=('layouts','extras','visibility','realtime','narrow'))
    args=parser.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    assert args.public or urlsplit(args.base).hostname in ('localhost','127.0.0.1')
    rows=[]
    def note(kind, result):
        print(kind,result,flush=True)
        rows.append([kind,result])
        (args.out/'reading.json').write_text(json.dumps(rows,indent=2,ensure_ascii=False),encoding='utf8')
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        if args.only in (None,'layouts'):
            for width in args.widths:
                note('layout',session(browser,args,width))
        if not args.public and args.only in (None,'extras'):
            note('account',session(browser,args,1280,True))
            note('faults',faults(browser,args))
            note('avatar',avatar(browser,args))
        if not args.public and args.only in (None,'narrow'):
            note('narrow',narrow_chat(browser,args))
        if args.only in (None,'visibility'):
            note('visibility',visibility(browser,args))
        if args.only=='realtime':
            note('realtime',realtime(browser,args))
        browser.close()


if __name__ == '__main__':
    main()
