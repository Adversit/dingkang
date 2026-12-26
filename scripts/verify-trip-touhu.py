"""Exercise actual lamp scoring, mirrored wind, duels, prize cards and cleanup."""
import argparse
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

from trip_studio_check import edit_souvenir

APP='xilizhuang-koutou'
SELECT=f'iframe[data-module="{APP}"]'
LINK=f'https://dingkang.vercel.app/?app={APP}&map=sandbox'
SIZES={320:(568,'classic'), 390:(844,'night-harbor'), 568:(320,'cozy'), 667:(375,'classic'),
       844:(390,'kinetic'), 1440:(900,'classic'), 1280:(720,'night-harbor'),
       768:(1024,'cozy'), 700:(535,'night-harbor'), 1060:(900,'kinetic'), 600:(568,'classic')}
AUDIO="""(()=>{
 const Audio=window.AudioContext
 if(!Audio)return
 const contexts=[]
 window.AudioContext=class extends Audio{
   constructor(...options){
     super(...options)
     contexts.push(this)
     this.meter=this.createAnalyser()
     this.meter.fftSize=2048
   }
 }
 const connect=AudioNode.prototype.connect
 AudioNode.prototype.connect=function(...args){
   if(this.context.meter&&args[0]===this.context.destination)connect.call(this,this.context.meter)
   return connect.apply(this,args)
 }
 window.readMusic=()=>contexts.map(a=>{
   const pcm=new Float32Array(a.meter.fftSize)
   a.meter.getFloatTimeDomainData(pcm)
   return {state:a.state,peak:Math.max(...pcm),time:a.currentTime}
 })
})()"""


def earn(page, *, touch=True, snap=None, drift=True, award='exit'):
    """First game. Point to two mouths, then drag into the wind or correct in five nudges."""
    game=page.frame_locator(SELECT).locator('.xt-touhu')
    expect(game).to_be_visible(timeout=45000)
    expect(game.locator('.th-lit strong')).to_have_text('0 / 3')
    use=lambda item: item.tap() if touch else item.click()
    act=lambda name: game.locator(f'[data-action={name}]')
    target=lambda name: game.locator(f'[data-bowl={name}]')
    if snap:
        snap('start')
    for n,name in enumerate(['lotus','plum'], start=1):
        use(target(name))
        expect(game.locator('.th-lit strong')).to_have_text(f'{n} / 3')
        expect(target(name)).to_have_attribute('data-lit','')
    expect(game.locator('.th-wind')).to_contain_text('强风向左')
    if drift:
        box=target('bird').bounding_box()
        x=box['x']+box['width']/2
        y=box['y']+box['height']/2
        aim=x+box['width']*.70
        if touch:
            cdp=page.context.new_cdp_session(page)

            def event(phase, px):
                cdp.send('Input.dispatchTouchEvent', dict(type='touch'+phase,
                         touchPoints=[] if phase=='End' else [dict(id=3,x=px,y=y)]))
            event('Start',x)
            event('Move',aim)
        else:
            page.mouse.move(x,y)
            page.mouse.down()
            page.mouse.move(aim,y,steps=4)
        expect(game.locator('#th-status')).to_contain_text('对准飞燕壶')
        if snap:
            snap('aim')
        if touch:
            event('End',aim)
            cdp.detach()
        else:
            page.mouse.up()
    else:
        for _ in range(5):
            use(act('east'))
        expect(game.locator('#th-status')).to_contain_text('对准飞燕壶')
        use(act('cast'))
    expect(game.locator('.th-result h2')).to_have_text('三灯齐明',timeout=10000)
    expect(game.locator('.th-points')).to_have_text('3 支矢 · 6 分')
    expect(game.locator('.th-lit strong')).to_have_text('3 / 3')
    if snap:
        snap('win')
    use(act(award))
    expect(game).to_have_count(0)
    return {'lanterns':3,'shots':3,'score':6}

def check(browser,args,width):
    height,theme=SIZES[width]
    touch=width<1000
    out=args.out
    ctx=browser.new_context(viewport={'width':width,'height':height}, is_mobile=touch, has_touch=touch,
                            reduced_motion='reduce' if args.reduced else 'no-preference',locale='zh-CN')
    ctx.add_init_script(AUDIO)
    if args.flat:
        ctx.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(name,...opts){
              if(this.classList.contains('th-model')&&name==='webgl2')return null
              return get.call(this,name,...opts)
            }""")
    page=ctx.new_page()
    page.set_default_timeout(12500)
    page.set_default_navigation_timeout(80000)
    name=str(width)
    errors=[]
    record={'viewport':[width,height],'theme':theme,'touch':touch,'version':browser.version,
            'flat':args.flat,'reduced':args.reduced,'errors':errors}
    frame=page.frame_locator(SELECT)
    game=frame.locator('.xt-touhu')
    table=frame.locator('.cr-table')
    album=table.locator('.cr-album[open]')
    mode='flat' if args.flat else 'three'
    title=game.locator('h1')
    use=lambda item: item.tap() if touch else item.click()
    action=lambda key:game.locator(f'[data-action={key}]')
    act=lambda key:use(action(key))
    page.on('pageerror',lambda exc:errors.append(str(exc)[:200]))

    def uploads(req):
        if req.url.startswith(('https://','http://')) and req.method not in ('GET','HEAD','OPTIONS'):
            body=req.post_data_buffer or b''
            if len(body)>8192 or b'iVBOR' in body:
                errors.append([req.method,urlsplit(req.url).path,len(body)])
    ctx.on('request',uploads)

    def snap(stage):
        if stage=='win' and not args.reduced:
            page.wait_for_timeout(395)
        page.screenshot(path=out/f'{name}-{stage}.jpg',quality=92,scale='css')
        if stage in ('start','duo','win','lost','aim','rotated'):
            bad=game.evaluate("""r=>[...r.querySelectorAll('button')].filter(b=>{
              if(!b.clientWidth)return false;
              const t=b.getBoundingClientRect(),el=document.elementFromPoint(t.left+t.width/2,t.top+t.height/2)
              return t.x<-.5||t.y<-.5||t.right>innerWidth+.5||t.bottom>innerHeight+.5||
                t.width<43.95||t.height<43.95||!b.contains(el)||
                !b.matches('[data-bowl]')&&b.scrollWidth>b.clientWidth+1
            }).map(b=>[b.outerHTML.slice(0,75),b.getBoundingClientRect()])""")
            assert not bad,(stage,bad)

    def start():
        expect(game).to_have_attribute('data-renderer',mode,timeout=50000)
        expect(title).to_have_text('灯下投壶')
        expect(game).to_have_attribute('data-phase','ready')
        expect(game.locator('.th-lit strong')).to_have_text('0 / 3')
        expect(action('sound')).to_have_attribute('aria-pressed','false')
        expect(page).to_have_url(re.compile(r'[?&]map=touhu(?:[&#]|$)'),timeout=12000)

    def ready():
        expect(game).to_have_count(0)
        expect(page).to_have_url(re.compile(r'[?&]map=sandbox(?:[&#]|$)'),timeout=30000)
        expect(table).to_have_attribute('data-mode','sandbox',timeout=45000)
        expect(table.locator('.cr-busy[hidden]')).to_be_attached(timeout=45000)
        expect(table.locator('.cr-land')).to_be_visible()

    def score(n):
        expect(game).to_have_attribute('data-turn',str(n))
        assert not errors,errors

    try:
        url=args.base.rstrip('/')+f'/?app={APP}&map=touhu&style={theme}'
        page.goto(url,wait_until='domcontentloaded')
        start()
        original=game.evaluate_handle('g=>g.ownerDocument')
        monitor=game.evaluate_handle('g=>g.ownerDocument.defaultView')
        baseline=monitor.evaluate('w=>w.readMusic().length')
        act('help')
        expect(game.locator('.th-help')).to_be_visible()
        snap('help')
        act('understood')
        act('sound')
        expect(action('sound')).to_have_attribute('aria-pressed','true')
        page.wait_for_timeout(132)
        music=monitor.evaluate('w=>w.readMusic().at(-1)')
        assert music and music['state']=='running' and music['peak']>.001,music
        assert monitor.evaluate('w=>w.readMusic().length')==baseline+1
        record['music']=music
        act('help')
        expect(game.locator('.th-help')).to_be_visible()
        page.wait_for_timeout(130)
        assert monitor.evaluate("w=>w.readMusic().at(-1).state")=='suspended'
        act('close')
        page.wait_for_timeout(90)
        assert monitor.evaluate("w=>w.readMusic().at(-1).state")=='running'

        record.update(earn(page,touch=touch,snap=snap,drift=not args.nudge,award='return'))
        expect(album).to_be_visible()
        expect(album.locator('[download]')).to_be_visible(timeout=32000)
        ready()
        assert original.evaluate('d=>d===document')
        assert monitor.evaluate('(w,i)=>w.readMusic()[i].state',baseline)=='closed'
        snap('prize')
        with page.expect_download(timeout=30000) as saved:
            use(album.locator('[download]'))
        card=out/f'{name}-lamp.png'
        saved.value.save_as(card)
        img=cv2.imdecode(np.frombuffer(card.read_bytes(), np.uint8),cv2.IMREAD_COLOR)
        assert img.shape[:2]==(1440,1080)
        address=cv2.QRCodeDetector().detectAndDecode(img)[0]
        assert address==LINK,address
        record['card']=dict(qr=address)
        if args.film:
            record['film']=edit_souvenir(table,out,name+'-film',touch,video=True)
        use(album.locator('[data-cr=close]'))
        expect(album).to_be_hidden()
        use(table.locator('[data-cr=games]'))
        expect(table.locator('.cr-awards span')).to_have_text('0 / 8 枚印')
        expect(table.locator('.cr-night span')).to_have_text('已点灯')
        snap('menu')
        if args.more:
            use(table.locator('.cr-night'))
            start()
            act('duo')
            snap('duo')
            first=game.locator('.th-score b').first
            for j in range(8):
                if j%2==0:
                    breeze=game.locator('.th-wind span').text_content()
                else:
                    assert game.locator('.th-wind span').text_content()==breeze
                expect(game.locator('.th-score [data-up]')).to_contain_text('二号' if j%2 else '一号')
                use(game.locator('[data-bowl='+('plum' if j%2 else 'bird')+']'))
                score(j+1)
                if j==1 and width==390:
                    page.set_viewport_size({'width':844,'height':390})
                    page.wait_for_timeout(260)
                    expect(first).to_have_text('一号 3 分')
                    snap('rotated')
                    page.set_viewport_size({'width':390,'height':844})
                    page.wait_for_timeout(260)
            expect(game.locator('.th-result h2')).to_have_text('一号获胜')
            expect(game.locator('.th-points')).to_have_text('一号 6 分 · 二号 4 分')
            snap('result')
            act('again')
            score(0)
            expect(first).to_have_text('一号 0 分')
            act('solo')
            for j in range(5):
                use(game.locator('[data-bowl=lotus]'))
                score(j+1)
            expect(game.locator('.th-result h2')).to_have_text('还差 2 盏')
            snap('lost')
            act('again')
            score(0)
            if not args.flat:
                use(game.locator('[data-bowl=lotus]'))
                score(1)
                game.locator('.th-model').evaluate("e=>e.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
                expect(game).to_have_attribute('data-renderer','flat')
                expect(game.locator('.th-lit strong')).to_have_text('1 / 3')
                snap('context')
                act('restart')
                score(0)
            if not touch:
                for key,n in [('1',1),('2',2)]:
                    page.keyboard.press(key)
                    page.keyboard.press('Space')
                    score(n)
                page.keyboard.press('3')
                way='ArrowLeft' if '向右' in game.locator('.th-wind span').inner_text() else 'ArrowRight'
                for _ in range(6):
                    page.keyboard.press(way)
                page.keyboard.press('Space')
                score(3)
                expect(game.locator('.th-result h2')).to_have_text('三灯齐明')
                record['keyboard']=True
            act('exit')
            ready()
            expect(album).to_have_count(0)
            record.update(duel=True,restart=True)
        assert not errors, errors
        record['passed']=True
        print('PASS',width,mode,record.get('duel'),music['peak'],flush=True)
    except Exception as exc:
        record['failure']=str(exc)[:800]
        snap('failed')
        raise
    finally:
        (out/(name+'.json')).write_text(json.dumps(record,ensure_ascii=False,indent=2),encoding='utf8')
        ctx.close()

if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--base',default='http://127.0.0.1:49411')
    ap.add_argument('--out',required=True,type=Path)
    ap.add_argument('--widths',nargs='+',type=int,default=[390,1440,320,568,844])
    ap.add_argument('--flat',action='store_true')
    ap.add_argument('--reduced',action='store_true')
    ap.add_argument('--film',action='store_true')
    ap.add_argument('--more',action='store_true')
    ap.add_argument('--nudge',action='store_true')
    args=ap.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        try:
            for width in args.widths:
                check(browser,args,width)
        finally:
            browser.close()
