"""Exercise the gift showroom in a browser, including its offline customer file."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit

import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

SIZES={320:568, 360:640, 390:844, 430:932, 568:320, 600:568, 667:375, 768:1024,
       800:600, 844:390, 1280:720, 1440:900}
BOOK='/samples/shanli.html'
FILM='/?space=play&film=gift#motion-studio'
FRAME='iframe[title=礼盒试色与拆解]'
MODE='[data-mode="{}"]'
LAYOUT="""r=>{
 const doc=r.ownerDocument,win=doc.defaultView
 const links=[...r.querySelectorAll('button,a,input')].filter(b=>b.offsetWidth)
 return {viewport:[win.innerWidth,win.innerHeight],bounds:[r.scrollWidth,r.scrollHeight],
   targets:links.length,
   focus:links.flatMap(b=>{
     const t=b.getBoundingClientRect()
     const o=doc.elementFromPoint(t.x+t.width/2,t.y+t.height/2)
     return (t.x<-.5||t.y<-.5||t.right>win.innerWidth+.5||t.bottom>win.innerHeight+.5||
       !b.contains(o)||t.width<43.95||t.height<43.95||b.scrollWidth>b.clientWidth+1)
       ?[[b.outerHTML.slice(0,100),t,o?.tagName]]:[]
   })}
}"""


def layout(body):
    position=body.evaluate(LAYOUT)
    w,h=position['viewport']
    x,y=position['bounds']
    assert not position['focus'] and x<=w+1 and y<=h+1,position
    return position


def button(root,name):
    return root.get_by_role('button',name=name,exact=True)


def frame_for(dialog):
    return dialog.frame_locator(FRAME)


def check(browser,args,width):
    height=SIZES[width]
    touch=width<1000
    out=args.out
    ctx=browser.new_context(viewport={'width':width,'height':height},locale='zh-CN',
        is_mobile=touch,has_touch=touch,reduced_motion='no-preference' if args.motion else 'reduce')
    page=ctx.new_page()
    mode='flat' if args.flat else 'three'
    page.set_default_timeout(15000)
    prefix=str(width)+'-'
    errors=[]
    warnings=[]
    record={'viewport':[width,height],'version':browser.version,'touch':touch,'mode':mode,
            'url':args.base,'errors':errors,'console':warnings}
    offline=[]
    transfers=[]
    def requests(req):
        if not req.url.startswith(('https://','http://')):
            return
        address=urlsplit(req.url)
        if req.method not in ('HEAD','GET','OPTIONS'):
            size=len(req.post_data_buffer or b'')
            if size>8192 or b'iVBOR' in (req.post_data_buffer or b''):
                transfers.append([address.path,size])
    ctx.on('request',requests)

    def observe(p):
        p.on('pageerror',lambda exc:errors.append(str(exc)[:180]))
        p.on('console',lambda msg:warnings.append(msg.text[:156]) if msg.type=='error' else None)
    observe(page)
    def click(item):
        if touch:item.tap()
        else:item.click()
    def snap(name,p=page):
        p.screenshot(path=out/(prefix+name+'.jpg'),quality=94,scale='css')
    def settled(r,n):
        expect(r.locator('#dial')).to_have_value(str(round(n*100)))
        # Wait for the paint after the last rounded control value.
        r.locator('#turn').evaluate('el=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(true))))')
    def signature(r):
        # Review the viewport for the other states. Compare the native RGBA
        # and the label positions in transparent() for the turn and reset.
        stage=r.locator('#turn')
        pins=stage.evaluate("""el=>Array.from(el.querySelectorAll('#marks span'),b=>
            [b.innerText,b.offsetWidth,b.style.left,b.style.top])""")
        pixels=stage.screenshot(scale='css')
        return hashlib.sha256(pixels+json.dumps(pins).encode()).hexdigest()[:16]
    def transparent(r,p,label):
        with p.expect_download(timeout=18000) as action:
            click(button(r,'保存透明图'))
        png=out/(prefix+label+'.png')
        action.value.save_as(png)
        assert action.value.suggested_filename.endswith('.png')
        art=cv2.imdecode(np.frombuffer(png.read_bytes(),np.uint8),cv2.IMREAD_UNCHANGED)
        assert art.shape[2]==4 and max(art.shape)==1920,art.shape
        alpha=art[:,:,3]
        ratio=float(np.mean(alpha>0))
        assert .035<ratio<.92 and not alpha[0].any() and not alpha[-1].any()
        assert not alpha[:,0].any() and not alpha[:,-1].any()
        labels=r.locator('#marks span').evaluate_all('ls=>ls.map(b=>[b.innerText,b.offsetWidth,b.style.left,b.style.top])')
        return hashlib.sha256(art.tobytes()+json.dumps(labels).encode()).hexdigest()
    def ready(r):
        expect(r.locator('body')).to_have_attribute('data-renderer',mode,timeout=35000)
        expect(r.locator('#notice')).to_be_hidden()
        settled(r,1)
        expect(r.locator('#paper' if args.flat else '#product')).to_be_visible()
        if args.flat:expect(r.locator(MODE.format(2))).to_be_hidden()

    def perform(r,name,p=page):
        ready(r)
        row={'layout':layout(r.locator('body'))}
        row['open']=signature(r)
        snap(name+'-open',p)
        click(r.locator(MODE.format(0)))
        settled(r,0)
        row['lid']=signature(r)
        snap(name+'-lid',p)
        if not args.flat:
            click(r.locator(MODE.format(2)))
            settled(r,2)
            row['layers']=transparent(r,p,name+'-layers')
            snap(name+'-layers',p)
            stage=r.locator('#turn')
            box=stage.bounding_box()
            x=box['x']+box['width']*.44
            y=box['y']+box['height']*.46
            if touch:
                session=p.context.new_cdp_session(p)
                for phase,offset in [('Start',0),('Move',17),('Move',65),('End',65)]:
                    session.send('Input.dispatchTouchEvent',dict(type='touch'+phase,touchPoints=[]
                      if phase=='End' else [dict(id=1,x=x+offset,y=y+offset*.2)]))
                session.detach()
            else:
                p.mouse.move(x,y);p.mouse.down();p.mouse.move(x+97,y+17,steps=3);p.mouse.up()
            settled(r,2)
            row['turned']=transparent(r,p,name+'-turned')
            snap(name+'-turned',p)
            click(r.locator('#reset'))
            settled(r,2)
            if args.motion:p.wait_for_timeout(680)
            row['reset']=transparent(r,p,name+'-reset')
            assert row['reset']==row['layers'],row
            stage.press('ArrowLeft')
            settled(r,2)
            row['key']=signature(r)
            click(r.locator('#rotate'))
            expect(r.locator('#rotate')).to_have_attribute('aria-pressed','true')
            p.wait_for_timeout(340)
            click(r.locator('#rotate'))
            row['rotate']=signature(r)
            expect(r.locator('#rotate')).to_have_attribute('aria-pressed','false')
        else:
            row['picture']=transparent(r,p,name+'-lid')
        states=[h for key,h in row.items() if key not in ('layout','reset')]
        assert len(states)==len(set(states)),row
        r.locator('#dial').press('Home')
        settled(r,0)
        r.locator('#dial').press('ArrowRight')
        settled(r,.01)
        r.locator('#dial').press('End')
        settled(r,1 if args.flat else 2)
        record[name]=row
    try:
        page.goto(args.base+BOOK,wait_until='domcontentloaded',timeout=95000)
        perform(page,'public')
        expect(page.locator('#studio')).to_have_attribute('href','https://dingkang.vercel.app'+FILM)
        click(button(page,'薄荷'))
        expect(page.locator('#ink')).to_have_text('薄荷')
        if not args.studio:
            assert not errors and not warnings,(errors,warnings)
            record['passed']=True
            print('PASS',width,mode,'public',flush=True)
            return
        page.goto(args.base+FILM,wait_until='domcontentloaded',timeout=95000)
        studio=page.locator('#motion-studio')
        book=page.get_by_role('dialog',name='互动样册')
        frame=frame_for(book)
        show=button(studio,'互动样册')
        expect(show).to_be_enabled(timeout=55000)
        expect(studio.get_by_label('产品名')).to_have_value('山礼开盒')
        play=button(studio,'播放短片')
        if args.failure:
            ctx.route('**'+BOOK,lambda route:route.fulfill(status=503,body='offline'))
            click(show)
            expect(book.get_by_role('alert')).to_contain_text('作品已保留')
            expect(button(book,'下载样册')).to_be_disabled()
            ctx.unroute('**'+BOOK)
            click(button(book,'重试'))
            ready(frame)
            click(button(book,'返回'))
            expect(book).to_have_count(0)
            record['retry']=True
        click(play)
        page.wait_for_timeout(285)
        click(show)
        expect(button(book,'下载样册')).to_be_enabled(timeout=35000)
        time=studio.locator('input[type=range]').input_value()
        ready(frame)
        assert frame.locator('body').evaluate("e=>window.origin==='null'&&window.top!==window.self")
        expect(frame.locator('#studio')).to_be_hidden()
        click(button(frame,'薄荷'))
        expect(button(book,'用此配色')).to_be_visible()
        click(button(book,'返回'))
        expect(book).to_have_count(0)
        assert time==studio.locator('input[type=range]').input_value()
        expect(play).to_be_visible()
        expect(button(studio,'朱砂')).to_have_attribute('aria-pressed','true')
        if not touch:expect(show).to_be_focused()
        title='春山 & 晨光'
        signature_text='西李庄 · 枣礼'
        studio.get_by_label('产品名').fill(title)
        studio.get_by_label('落款').fill(signature_text)
        if args.fixture:
            studio.locator('input[accept^="image"]').set_input_files(args.fixture)
            expect(button(studio,'更换图片')).to_be_visible(timeout=35000)
        expect(show).to_be_enabled(timeout=30000)
        click(show)
        expect(button(book,'下载样册')).to_be_enabled(timeout=35000)
        expect(frame.locator('h1')).to_have_text(title)
        click(button(frame,'湖蓝'))
        expect(button(book,'用此配色')).to_be_enabled()
        assert not book.evaluate(LAYOUT)['focus']
        if args.fixture:expect(book.get_by_role('status')).to_contain_text('含你的图片')
        perform(frame,'studio')
        with page.expect_download(timeout=15000) as d:
            click(button(book,'下载样册'))
        filename=out/(prefix+'sample.html')
        d.value.save_as(filename)
        assert d.value.suggested_filename.endswith('互动样册.html')
        saved=filename.read_text('utf8')
        assert 'three.js authors' in saved and '春山 \\u0026 晨光' in saved
        if args.fixture:assert args.fixture.name not in saved and 'data:image/png;base64,' in saved
        record['bytes']=filename.stat().st_size
        click(button(book,'用此配色'))
        expect(book).to_have_count(0)
        expect(button(studio,'湖蓝')).to_have_attribute('aria-pressed','true')
        with page.expect_download() as draft:
            click(button(studio,'保存草稿'))
        target=out/(prefix+'selected.json')
        draft.value.save_as(target)
        record['draft']=json.loads(target.read_text('utf8'))['clip']['accent']
        assert record['draft']=='#47c7ea'
        click(show)
        ready(frame)
        expect(frame.locator('#ink')).to_have_text('湖蓝')
        frame.locator('#dial').press('Escape')
        expect(book).to_have_count(0)
        expect(show).to_be_visible()
        snap('applied')
        page.close()
        ctx.set_offline(True)
        copy=ctx.new_page()
        observe(copy)
        copy.on('request',lambda req:offline.append(req.url[:80]) if req.url.startswith(('https:','http:')) else None)
        copy.goto(filename.resolve().as_uri())
        ready(copy)
        expect(copy.locator('h1')).to_have_text(title)
        expect(copy.locator('#maker')).to_have_text(signature_text)
        expect(copy.locator('#ink')).to_have_text('湖蓝')
        perform(copy,'offline',copy)
        click(button(copy,'薄荷'))
        expect(copy.locator('#ink')).to_have_text('薄荷')
        assert not offline and not errors and not transfers,(errors,offline,transfers)
        if args.failure:
            injected=[note for note in warnings if 'status of 503' in note]
            assert len(injected)==1,warnings
            record['injectedResponse']=injected[0]
            warnings.remove(injected[0])
        if args.base.startswith('https://') or ':49412' in args.base:
            assert not warnings,warnings
        record['remote']=offline
        record['passed']=True
        print('PASS',width,mode,'studio + file',record['bytes'],flush=True)
    except Exception as exc:
        current=ctx.pages[-1] if ctx.pages else None
        if current:
            snap('failed',current)
        record['failure']=str(exc)[:580]
        raise
    finally:
        (out/(str(width)+'.json')).write_text(json.dumps(record,ensure_ascii=False,indent=2),encoding='utf8')
        ctx.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--base',default='http://127.0.0.1:49411')
    ap.add_argument('--out',type=Path,required=True)
    ap.add_argument('--widths',nargs='+',type=int,default=[390,1440])
    ap.add_argument('--flat',action='store_true')
    ap.add_argument('--motion',action='store_true')
    ap.add_argument('--studio',action='store_true')
    ap.add_argument('--fixture',type=Path)
    ap.add_argument('--failure',action='store_true')
    args=ap.parse_args()
    args.base=args.base.rstrip('/')
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--disable-webgl' if args.flat else '--enable-unsafe-swiftshader'])
        try:
            for w in args.widths:
                check(browser,args,w)
        finally:
            browser.close()
