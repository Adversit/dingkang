"""Chrome coverage for the public ride. Never read an owner's account, saves or clipboard."""
import argparse
import json
import runpy
from io import BytesIO
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

import cv2
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright, expect

atlas = runpy.run_path(Path(__file__).with_name('verify-hometown-atlas.py'))
MODULE = atlas['MODULE']
KEY = atlas['KEY']
THEMES = list(atlas['THEMES'].values())
PATH = '/apps/' + MODULE + '/index.html?map=ride'
BAR = '.hub-game-bar'
READY = 45000
TARGET = 'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=ride'
INSTRUMENT = """(() => {
 const Audio=window.AudioContext;
 window.tracks=[];
 window.AudioContext=class extends Audio {
   constructor(){
     super();
     window.tracks.push(this);
     this.meter=this.createAnalyser();
   }
   createDynamicsCompressor(){
     const node=super.createDynamicsCompressor();
     node.connect(this.meter);
     return node;
   }
 };
 window.soundLevel=()=>{
   const meter=tracks.at(-1).meter;
   const signal=new Float32Array(meter.fftSize);
   meter.getFloatTimeDomainData(signal);
   return Math.max(...signal);
 };
})();"""


def act(frame, action, touch=False):
    button = frame.locator('[data-ride='+action+']:visible').first
    if touch:
        button.tap()
    else:
        button.click()


def rendered(frame, selector='three', pace=None):
    root = frame.locator('#ride')
    expect(root).to_be_visible(timeout=READY)
    expect(root).to_have_attribute('data-view', selector, timeout=READY)
    expect(root).to_have_attribute('data-state', 'choose', timeout=READY)
    if pace:
        expect(root).to_have_attribute('data-pace', pace)
    expect(frame.locator('#hometown')).to_be_hidden()
    expect(frame.locator('#geo')).to_be_hidden()
    return root


def shot(page,out,label):
    page.wait_for_timeout(140)
    page.screenshot(path=out/(label+'.jpg'), quality=92, scale='css')


def verify_layout(root):
    faults=root.evaluate("""root=>{
      const nodes=[...root.querySelectorAll('button,a')].filter(b=>b.offsetHeight);
      const faults=[];
      for(const b of nodes){
        const r=b.getBoundingClientRect();
        const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        if(!b.contains(t)||r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)
          faults.push([b.dataset.ride||b.textContent,r.x,r.y,r.width,r.height,t?.outerHTML.slice(0,80)]);
      }
      return faults;
    }""")
    assert not faults, faults


def choose(frame, n, touch=False, keys=False):
    root = frame.locator('#ride')
    expect(root).to_have_attribute('data-collected',str(n))
    assert root.get_attribute('data-state') == 'choose'
    colors = frame.locator('.ride-pair button').evaluate_all("buttons=>buttons.map(b=>b.querySelector('span').textContent)")
    assert len(set(colors))==2
    basket = frame.locator('.ride-slots img').evaluate_all('imgs=>imgs.map(i=>i.alt)')
    assert len(basket)==n%3
    mix = '不同' in frame.locator('.ride-wish span').text_content()
    first = not basket or ((colors[0] in basket) != mix)
    if keys:
        frame.locator('.ride-view').press('ArrowLeft' if first else 'ArrowRight')
    else:
        act(frame,'left' if first else 'right',touch)


def ticket(page,frame,out,label):
    expect(frame.locator('#ride')).to_have_attribute('data-state','finish')
    expect(frame.locator('#ride')).to_have_attribute('data-metres','5322')
    expect(frame.locator('#ride')).to_have_attribute('data-score','600')
    verify_layout(frame.locator('#ride'))
    act(frame,'enlarge')
    expect(frame.locator('.ride-large img')).to_be_visible()
    shot(page,out,label+'-enlarge')
    act(frame,'dismiss')
    with page.expect_download() as dl:
        act(frame,'save')
    file=out/(label+'-ticket.png')
    dl.value.save_as(file)
    sheet=Image.open(BytesIO(file.read_bytes()))
    assert sheet.size==(1080,1520)
    assert np.std(np.array(sheet)[172:632,50:1030,:3])>18
    image=np.array(sheet.convert('L'))
    qr=cv2.QRCodeDetector()
    decoded=qr.detectAndDecode(image)[0]
    crop=qr.detectAndDecode(image[972:1294,704:1031])[0]
    assert decoded==crop==TARGET,(decoded,crop)
    return decoded

def direct(page,out,label):
    frame=page.main_frame
    size=page.viewport_size
    touch=size['width']<900
    mode='paper' if label in ('flat','no-terrain') else 'three'
    root=rendered(frame,mode,'step' if label!='audio' else 'auto')
    verify_layout(root)
    shot(page,out,label+'-start')
    if label=='audio':
        assert frame.evaluate('tracks.length')==0
        act(frame,'audio')
        page.wait_for_function('window.tracks.length && soundLevel()>.01')
        assert page.evaluate('tracks[0].state')=='running'
        frame.locator('.ride-view').press('ArrowRight')
        expect(root).to_have_attribute('data-state','riding')
        frame.locator('.ride-view').press('ArrowLeft')
        expect(root).to_have_attribute('data-collected','0')
        act(frame,'skip')
        expect(root).to_have_attribute('data-collected','1')
        expect(root).to_have_attribute('data-state','choose')
        focus=page.context.new_page()
        focus.bring_to_front()
        if root.get_attribute('data-state')!='paused':
            page.evaluate("window.dispatchEvent(new Event('blur'))")
        expect(root).to_have_attribute('data-state','paused')
        page.wait_for_function("tracks.at(-1).state==='suspended'")
        now=root.get_attribute('data-metres')
        page.wait_for_timeout(600)
        assert now==root.get_attribute('data-metres')
        focus.close()
        page.bring_to_front()
        frame.locator('button[data-pace=scenic]').click()
        act(frame,'go')
        page.wait_for_function("tracks.at(-1).state==='running'")
        expect(root).to_have_attribute('data-pace','scenic')
        act(frame,'audio')
        page.wait_for_function("tracks.at(-1).state==='closed'")
        act(frame,'pause')
        act(frame,'exit')
        expect(frame.locator('#hometown')).to_be_visible()
        return {'audio':'suspended -> running -> closed','paused':now}
    assert frame.evaluate('tracks.length')==0
    act(frame,'pause',touch)
    expect(root).to_have_attribute('data-state','paused')
    expect(frame.locator('[data-satellite]')).to_have_attribute('target','_blank')
    href=urlsplit(frame.locator('[data-satellite]').get_attribute('href'))
    assert (href.scheme,href.netloc,href.path)==('https','www.google.com','/maps/@')
    fields=parse_qs(href.query)
    assert fields['basemap']==['satellite'] and fields['zoom']==['18']
    lat,lon=map(float,fields['center'][0].split(','))
    assert 38.58<lat<38.62 and 114.33<lon<114.4
    assert set(fields)=={'api','map_action','center','zoom','basemap'}
    if mode=='three':
        for light in ('day','night'):
            act(frame,'light',touch)
            expect(root).to_have_attribute('data-light',light)
        act(frame,'turn-next',touch)
        area=frame.locator('.ride-view').bounding_box()
        x,y=area['x']+area['width']/2,area['y']+area['height']*.36
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+area['width']*.16,y,steps=6)
        page.mouse.up()
        shot(page,out,label+'-moon')
        act(frame,'height',touch)
        shot(page,out,label+'-top')
    else:
        expect(frame.locator('[data-ride=light]')).to_be_hidden()
        expect(frame.locator('[data-ride=turn-next]')).to_be_hidden()
    verify_layout(root)
    act(frame,'photo',touch)
    act(frame,'info',touch)
    expect(frame.locator('.ride-info')).to_be_visible()
    assert frame.locator('.ride-info a[download$=".kml"]').get_attribute('href')=='./data/route.kml'
    assert frame.locator('.ride-info a[download$=".kmz"]').get_attribute('href')=='./data/atlas.kmz'
    assert frame.locator('.ride-info a[download$=".zip"]').get_attribute('href')=='/downloads/xingtang.zip'
    act(frame,'dismiss')
    act(frame,'go',touch)
    for n in range(12):
        if n==4 and label=='lost':
            frame.locator('.ride-view').evaluate("""c=>{
              c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
            }""")
            expect(root).to_have_attribute('data-state','paused')
            expect(root).to_have_attribute('data-view','paper')
            act(frame,'go',touch)
            shot(page,out,label+'-recovered')
        verify_layout(root)
        choose(frame,n,touch,not touch)
    shot(page,out,label+'-finish')
    target=ticket(page,frame,out,label)
    act(frame,'again')
    expect(root).to_have_attribute('data-collected','0')
    expect(root).to_have_attribute('data-score','0')
    expect(root).to_have_attribute('data-light','auto')
    if label=='old':
        frame.evaluate("async()=>{if(!HubBeforeLeave())throw Error('failed leave');await HubStorage.flush()}")
        assert frame.evaluate("HubStorage.status.revision")==17
        assert frame.evaluate('key=>localStorage.getItem(key)',KEY)==atlas['sample_save']('saved')
    act(frame,'exit',touch)
    expect(frame.locator('#hometown')).to_be_visible()
    expect(frame.locator('.fair-wait')).to_be_hidden(timeout=READY)
    expect(frame.locator('[data-fair=ride]:visible')).to_be_visible()
    shot(page,out,label+'-village')
    if label=='old':
        frame.locator('[data-fair=ride]:visible').click()
        rendered(frame)
        for n in range(12):
            choose(frame,n)
        act(frame,'market')
        expect(frame.locator('#hometown')).to_be_visible()
        expect(frame.locator('.fair-wait')).to_be_hidden(timeout=READY)
        shot(page,out,label+'-market')
    return dict(points=600,qr=target,coordinates=[lat,lon])


def hub(page,out,label):
    theme=THEMES[int(label[-1])]
    page.goto(args.base+'/?space=play&style='+theme,wait_until='domcontentloaded',timeout=READY)
    expect(page.locator('html')).to_have_attribute('data-theme',theme,timeout=READY)
    expect(page.locator('.hub-top-actions .hub-account-trigger')).to_be_enabled(timeout=READY)
    marker='LOCALONLY'
    if theme in ('classic','kinetic'):
        page.keyboard.press('Control+k')
        popup=page.get_by_role('dialog',name='工作空间命令面板')
        popup.get_by_role('combobox').fill('骑行 西里庄 '+marker)
        expect(popup.locator('[cmdk-item][data-value=xilizhuang-koutou]')).to_be_visible()
        page.keyboard.press('Enter')
    else:
        search=page.get_by_role('searchbox',name='搜索应用')
        search.fill('骑车到口头镇 '+marker)
        page.get_by_role('button',name='打开西李庄到口头集',exact=True).tap()
    expect(page.locator(BAR)).to_have_attribute('aria-busy','false',timeout=READY)
    host=page.locator('iframe[data-module=xilizhuang-koutou]')
    frame=host.element_handle(timeout=READY).content_frame()
    root=rendered(frame)
    assert parse_qs(urlsplit(frame.url).query)=={'map':['ride']}
    assert marker not in page.url and marker not in frame.url
    shot(page,out,label+'-from-search')
    verify_layout(root)
    origin=frame.evaluate('performance.timeOrigin')
    if root.get_attribute('data-pace')!='step':
        act(frame,'pause')
        frame.locator('button[data-pace=step]').click()
        act(frame,'go')
    choose(frame,0)
    expect(root).to_have_attribute('data-collected','1')
    elapsed=root.get_attribute('data-metres')
    if theme=='classic':
        page.locator(BAR+' [aria-controls=hub-module-tools]').click()
        page.locator('.hub-module-controls').get_by_role('button',name='外观与账号').click()
        for name in THEMES:
            page.locator('.hub-theme-option button:has(.preview-'+name+')').click()
            expect(page.locator('html')).to_have_attribute('data-theme',name)
            expect(root).to_have_attribute('data-metres',elapsed)
            expect(root).to_have_attribute('data-collected','1')
            assert frame.evaluate('performance.timeOrigin')==origin
        page.get_by_role('button',name='关闭外观设置').click()
        page.locator('.hub-module-tools-heading button').click()
        theme=THEMES[-1]
    page.get_by_role('button',name='分享游戏',exact=True).click()
    page.wait_for_function('testCopy.length>0')
    link=page.evaluate('testCopy')
    destination=urlsplit(link)
    assert not destination.fragment and destination.path=='/'
    assert destination.scheme+'://'+destination.netloc==args.base
    assert parse_qs(destination.query)==dict(app=[MODULE],space=['play'],map=['ride'],style=[theme]),link
    assert frame.evaluate('performance.timeOrigin')==origin
    page.goto(link,wait_until='domcontentloaded')
    frame=host.element_handle(timeout=READY).content_frame()
    root=rendered(frame)
    expect(root).to_have_attribute('data-collected','0')
    act(frame,'exit')
    expect(frame.locator('#hometown')).to_be_visible()
    page.wait_for_function("!new URL(location.href).searchParams.has('map')")
    page.locator('.hub-game-back').click()
    expect(host).to_have_count(0)
    assert not {'app','map'}.intersection(parse_qs(urlsplit(page.url).query))
    return {'url':link,'retained':elapsed}


def visit(browser,label):
    size=sizes[label]
    phone=size[0]<900
    context=browser.new_context(viewport=dict(zip(('width','height'),size)),has_touch=phone,is_mobile=phone,
                                device_scale_factor=1.5 if phone else 1,service_workers='block',accept_downloads=True,
                                reduced_motion='no-preference' if label=='audio' else 'reduce')
    context.add_init_script(INSTRUMENT+atlas['INSTRUMENT'])
    if label=='flat':
        context.add_init_script(atlas['NO_GL'])
    page=context.new_page()
    page.set_default_timeout(11000)
    errors=[]
    report={'case':label,'engine':browser.version,'size':size,'errors':errors,'pass':False}

    def protect(route):
        req=route.request
        path=urlsplit(req.url).path
        if path=='/api/hub/session' and req.method=='GET':
            who={'authenticated':True,'userId':'ride-test'} if label=='old' else {'authenticated':False,'userId':None}
            route.fulfill(json=who)
        elif label=='old' and req.method=='GET' and path=='/api/hub/state/'+MODULE and req.headers.get('x-hub-user-id')=='ride-test':
            route.fulfill(json={'revision':17,'values':{KEY:atlas['sample_save']('saved')}})
        elif req.method in ('GET','HEAD') and label.startswith('hub'):
            route.continue_()
        else:
            route.abort()
            errors.append(req.method+' '+path)
    context.route('**/api/**',protect)
    if label=='no-terrain':
        context.route('**/data/terrain.bin',lambda r:r.fulfill(status=503,body='unavailable'))
    page.on('pageerror',lambda err:errors.append(str(err)[:270]))
    page.on('console',lambda e:errors.append(e.text[:320]) if 'WebGLProgram' in e.text and e.type=='error' else None)
    try:
        if label.startswith('hub'):
            report.update(hub(page,args.out,label))
        else:
            page.goto(args.base+PATH,wait_until='domcontentloaded',timeout=READY)
            report.update(direct(page,args.out,label))
        assert errors==[],errors
        report['pass']=True
    except Exception:
        page.screenshot(path=args.out/(label+'-error.png'))
        raise
    finally:
        (args.out/(label+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2),'utf8')
        print(report,flush=True)
        context.close()


if __name__=='__main__':
    sizes={'small':(320,568),'phone':(390,844),'wide':(812,375),'old':(1360,800),'audio':(1110,720),
           'lost':(1080,690),'flat':(390,800),'no-terrain':(756,540),
           'hub0':(1360,850),'hub1':(390,844),'hub2':(1250,768),'hub3':(360,740)}
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('base')
    ap.add_argument('out',type=Path)
    ap.add_argument('cases',nargs='*')
    args=ap.parse_args()
    args.base=args.base.rstrip('/')
    args.out.mkdir(parents=True,exist_ok=True)
    failed=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        for case in args.cases or sizes:
            try:
                visit(b,case)
            except Exception as exc:
                failed.append(case)
                print(type(exc).__name__,str(exc)[:670],flush=True)
        b.close()
    if failed:
        raise SystemExit(', '.join(failed)+' failed')
