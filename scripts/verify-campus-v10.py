"""Exercise the published campus controls in isolated Chrome contexts.

Only same-origin static GETs can leave the browser. All room data is synthetic.
"""
import argparse
import base64
import io
import json
import math
import re
import runpy
import time
from contextlib import contextmanager
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops
from playwright.sync_api import expect, sync_playwright

HERE = Path(__file__).parent
OBSERVE = runpy.run_path(str(HERE/'verify-voyage-replay.py'))['OBSERVE']
KEY = 'jlu-campus-birdwatch-v1'
PREF = 'jlu-campus-preferences-v1'
FRAME = 'iframe[data-module="jlu-campus"]'
SIZES = {390:(844,'classic'),320:(568,'night-harbor'),812:(375,'cozy'),1440:(900,'kinetic'),568:(320,'classic')}
SPOTS = {
    'bell': ('喜鹊', 999.98,755.25),
    'apple': ('麻雀', 968,766),
    'cloud': ('燕子', 973.52,811.87),
    'wing': ('红尾鸲', 660.76,234.11),
    'blossom': ('白头鹎', 614,234),
    'dusk': ('灰喜鹊', 570,236),
}
TRACE = """
const paint=CanvasRenderingContext2D.prototype.drawImage;
const text=CanvasRenderingContext2D.prototype.fillText;
log.unsafe=[];
CanvasRenderingContext2D.prototype.drawImage=function(...args){
  if(this.canvas.id==='birdLens')log.frames++;
  if(args[0]?.id==='campus')log.unsafe.push('world-as-source');
  return paint.apply(this,args);
};
CanvasRenderingContext2D.prototype.fillText=function(...args){
  if(!['campus','miniMap','bigMap'].includes(this.canvas.id)&&/访客标记|合成伙伴|仅在聊天/.test(args[0]))log.unsafe.push('name-in-art');
  return text.apply(this,args);
};
"""
MOTION = """
if(location.pathname.startsWith('/apps/jlu-campus/')){
  const stored=localStorage.getItem('jlu-campus-preferences-v1');
  if(stored===null)localStorage.setItem('jlu-campus-preferences-v1',JSON.stringify({
    avatar: 4, nickname:'访客标记',speed:1.5,campus:'south',zoom:1,weather:'clear',
    timeOfDay:'day',reducedMotion:true
  }));
}
"""


def pixels(data):
    return Image.open(io.BytesIO(base64.b64decode(data.split(',',1)[1]))).convert('RGB')


def check_bounds(root, strict=True):
    issues=root.evaluate("""(root,strict)=>{
      const box=document.querySelector('#birdCamera[open]') || root.querySelector('#world');
      const issues=[];
      if(box.scrollWidth>box.clientWidth+1 || strict && box.scrollHeight>box.clientHeight+1)
        issues.push(['scroll',box.clientWidth,box.scrollWidth,box.clientHeight,box.scrollHeight]);
      const hit=box.querySelectorAll('button, #joystick, #birdLens, .photo-print');
      for(const element of hit){
        const r=element.getBoundingClientRect();
        if(!r.width || !r.height || getComputedStyle(element).visibility==='hidden')continue;
        if(r.left<-.5||r.right>innerWidth+.5||strict&&(r.top<-.5||r.bottom>innerHeight+.5))
          issues.push(['bounds',element.id,r.toJSON()]);
        if(strict&&!element.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))
          issues.push(['obstructed',element.id]);
        if(element.matches('button') && (r.height<40 || r.width<40))issues.push(['target',element.id,r.width,r.height]);
      }
      for(const element of box.querySelectorAll('button,strong,span,small,p,h2,h3')){
        if(!element.offsetWidth||!element.innerText)continue;
        const font=parseFloat(getComputedStyle(element).fontSize);
        if(font<14)issues.push(['font',element.id,font]);
        if(element.id==='photoPlace'&&element.scrollWidth>element.clientWidth+1)issues.push(['truncated',element.innerText]);
      }
      return issues
    }""",strict)
    assert not issues,issues


def press(item):
    if item.page.viewport_size['width']<1000:
        item.tap()
    else:
        item.click()


def image_of(item):
    return pixels(item.evaluate("c=>c.toDataURL()"))


def shot_key(root):
    return root.evaluate("(e,k)=>JSON.parse(localStorage.getItem(k))?.shots||{}",KEY)


def current(root):
    return json.loads(root.locator('#campus').get_attribute('data-position'))


def snap(root,name):
    root.page.wait_for_timeout(155)
    root.page.screenshot(path=args.out/f"{root.page.viewport_size['width']}-{name}.png")


def aim(item,x,y,dx=480,dy=432):
    r=item.bounding_box()
    return {'x':r['x']+x*r['width']/dx,'y':r['y']+y*r['height']/dy}


def touch(page,cdp,points,hold=0,cancel=False):
    if cdp is None:
        page.mouse.move(**points[0])
        page.mouse.down()
        for point in points[1:]:
            page.mouse.move(**point)
        if hold:page.wait_for_timeout(hold)
        page.mouse.up()
    else:
        for i,p in enumerate(points):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove' if i else 'touchStart','touchPoints':[p]})
        if hold:page.wait_for_timeout(hold)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchCancel' if cancel else 'touchEnd','touchPoints':[]})


def room_response(route,method,path,posted,log):
    room=dict(id='mock-room',code='T00000',title='测试小队',campus='south',players=2,maxPlayers=8)
    me=dict(id='self-local',seq=1,nickname='访客标记',appearance={'avatar':4},
            roomId=room['id'],campus='south',x=999.98,y=755.25,direction='down',moving=False)
    other=dict(me,id='peer-local',nickname='合成伙伴',x=992)
    if (method,path)==('POST','/session'):
        assert set(posted)=={'nickname','appearance'},posted
        return route.fulfill(json={'session':dict(me,token='fixture-no-access')})
    if (method,path)==('GET','/rooms'):
        return route.fulfill(json={'rooms':[room]})
    if (method,path)==('POST','/sync'):
        assert set(posted)=={'type','x','y','direction','moving','interior','interiorX','interiorY',
                            'interiorRevision','roomId','scope','seq','after'},posted
        me.update(posted)
        log['sync']+=1
        log['moving']=posted['moving']
    if (method,path) in [('POST','/join'),('GET','/snapshot'),('POST','/sync')]:
        message=dict(id=1,roomId=room['id'],scope='plaza',playerId=other['id'],
                     text='仅在聊天里出现',nickname=other['nickname'],createdAt=1798528200)
        return route.fulfill(json=dict(type='snapshot',selfId=me['id'],room=room,
                                       players=[me,other],messages=[message],lastMessageId=1))
    raise AssertionError((method,path))


@contextmanager
def opened(browser,width,case,static=False,setup='',reduced=False):
    height,style=SIZES[width]
    mobile=width<1000
    capture={'record_video_dir':str(args.out),'record_video_size':{'width':width,'height':height}} if case=='natural' and args.record else {}
    context=browser.new_context(viewport={'width':width,'height':height},locale='zh-CN',**capture,
        is_mobile=mobile,has_touch=mobile,accept_downloads=True,service_workers='block',
        reduced_motion='reduce' if reduced else 'no-preference')
    context.set_default_timeout(9000)
    context.route_web_socket('**/*',lambda socket:None)  # A routed socket never connects upstream.
    issues=[]
    log={'width':width,'case':case,'theme':style,'sync':0,'requests':[]}

    def guest(route):
        req=route.request
        url=urlsplit(req.url)
        method=req.method
        if url.netloc==urlsplit(args.base).netloc:
            if method=='GET' and url.path=='/api/hub/session':
                return route.fulfill(json={'authenticated':False,'userId':None})
            if method=='GET' and not url.path.startswith('/api/'):
                if case=='load-error' and url.path.endswith('qianwei-south.json') and not log.get('denied'):
                    log['denied']=True
                    return route.fulfill(status=503)
                return route.continue_()
            if url.path.startswith('/api/campus/'):
                path=url.path[len('/api/campus'):]
                call=method+' '+path
                if call not in log['requests']:log['requests'].append(call)
                if case=='room':
                    body=req.post_data_json if req.post_data else None
                    return room_response(route,method,path,body,log)
                if method=='POST' and path=='/session':
                    return route.fulfill(status=503,json={'error':'offline fixture'})
        if url.netloc=='api.open-meteo.com' and method=='GET':
            return route.fulfill(status=503,json={'error':'weather fixture'})
        issues.append((method,url.path))
        return route.abort()

    context.route('**/*',guest)
    context.on('weberror',lambda e:issues.append(str(e.error)))
    context.add_init_script(OBSERVE+TRACE+setup)
    page=context.new_page()
    path='/apps/jlu-campus/index.html' if static else '/?space=play&app=jlu-campus&style='+style
    print('RUN',case,width,flush=True)
    try:
        response=page.goto(args.base+path,wait_until='domcontentloaded',timeout=22000)
        assert response.status==200
        root=page.locator('body') if static else page.frame_locator(FRAME).locator('body')
        expect(root.locator('#campus')).to_be_visible(timeout=30000)
        if case=='load-error':
            expect(root.locator('#reload')).to_be_visible()
            press(root.locator('#reload'))
        expect(root.locator('#loading')).to_be_hidden(timeout=30000)
        if not static:expect(page.locator('.hub-frame-loading')).not_to_be_visible(timeout=20000)
        expect(root.locator('#photoAction')).to_be_enabled()
        expect(root.locator('#campus')).to_have_attribute('data-position',re.compile('"x"'))
        page.wait_for_timeout(200)
        yield page,root,context.new_cdp_session(page) if mobile else None,log
        assert not issues,issues
        assert not root.evaluate('()=>log.unsafe'),root.evaluate('()=>log.unsafe')
        print('PASS',log,flush=True)
        results.append(log)
    except Exception:
        print('ISSUES',issues,log,flush=True)
        page.screenshot(path=args.out/f'{width}-{case}-error.png')
        raise
    finally:
        context.close()

def download(page,trigger,width,height,name,canvas=None):
    with page.expect_download(timeout=9000) as event:
        press(trigger)
    dest=args.out/(str(page.viewport_size['width'])+'-'+name+'.png')
    file=event.value
    assert file.suggested_filename.endswith('.png')
    file.save_as(dest)
    with Image.open(dest) as check:
        assert check.format=='PNG'
        assert check.size==(width,height),check.size
        if canvas is not None:
            delta=ImageChops.difference(check.convert('RGB'),image_of(canvas))
            assert delta.getbbox() is None,'preview differs from saved pixels'
        return check.convert('RGB')


def wait_at(page,root,key):
    label,x,y=SPOTS[key]
    expect(root.locator('#photoName')).to_have_text('拍'+label,timeout=30000)
    expect(root.locator('#photoAction')).to_be_enabled()
    expect(root.locator('#stopNavigation')).to_be_hidden(timeout=9000)
    page.wait_for_timeout(180)
    point=current(root)
    assert math.hypot(point['x']-x,point['y']-y)<1.2,point


def walk_controls(page,root,cdp):
    L=root.locator
    expect(L('#interactButton')).to_be_visible()
    press(L('#interactButton'))
    expect(L('#touchInteract')).to_be_visible()
    assert current(root)['interior']
    expect(L('#touchInteract')).to_have_text('↓ 出口')
    expect(L('#photoAction')).to_be_hidden()
    snap(root,'inside')
    check_bounds(root)
    press(L('#photoBook'))
    press(L('#photo-bell'))
    expect(L('#birdMessage')).to_contain_text('出口')
    press(L('#birdClose'))
    if cdp:
        joy=L('#joystick')
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[aim(joy,.5,.95,1,1)]})
    else:
        L('#campus').focus()
        page.keyboard.down('s')
    # Follow the existing door hit zone, independent of concurrent frame rate.
    until=time.monotonic()+4
    while L('#touchInteract').inner_text()!='离开':
        assert time.monotonic()<until,current(root)
        page.wait_for_timeout(24)
    if cdp:
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    else:
        page.keyboard.up('s')
    page.wait_for_timeout(145)
    print('At main exit',current(root),flush=True)
    expect(L('#touchInteract')).to_have_text('离开')
    press(L('#touchInteract'))
    expect(L('#touchInteract')).to_be_hidden()
    assert not current(root)['interior']
    if cdp:
        joy=L('#joystick')
        touch(page,cdp,[aim(joy,1,1,2,2),aim(joy,.5,.95,1,1)],hold=410,cancel=True)
    else:
        L('#campus').focus()
        page.keyboard.down('s')
        page.wait_for_timeout(410)
        page.keyboard.up('s')
    page.wait_for_timeout(250)
    end=current(root)
    assert not end['moving']
    assert math.dist([end['x'],end['y']],SPOTS['bell'][1:])>.6,end
    if cdp:
        touch(page,cdp,[aim(L('#campus'),.5,.57,1,1)],cancel=True)
        expect(L('#navigationPanel')).to_be_hidden()
    press(L('#chatToggle'))
    expect(L('#chat')).to_be_visible()
    expect(L('#chatScope')).to_be_visible()
    press(L('#chatClose'))
    press(L('#settingsButton'))
    expect(L('#settingsDialog')).to_be_visible()
    press(L('#settingsDialog .close'))
    press(L('#miniMapButton'))
    expect(L('#mapDialog')).to_be_visible()
    press(L('#mapZoomIn'))
    board=L('#bigMap')
    before=board.evaluate('e=>e.toDataURL()')
    touch(page,cdp,[aim(board,.4,.44,1,1),aim(board,.55,.38,1,1),aim(board,.6,.38,1,1)])
    assert board.evaluate('e=>e.toDataURL()')!=before
    expect(L('#selectedBuilding')).to_be_hidden()
    press(L('#mapCenter'))
    snap(root,'map')
    press(L('#mapDialog .close'))
    expect(L('#photoName')).to_have_text('拍喜鹊')


def first_exposure(page,root,cdp,key):
    L=root.locator
    finder=L('#birdLens')
    press(L('#watchBird'))
    expect(finder).to_be_visible()
    expect(L('#birdBeat')).to_contain_text('★★★')
    assert '等它' not in L('#birdWish').inner_text()
    check_bounds(root)
    snap(root,key+'-finder')
    if cdp:
        touch(page,cdp,[aim(finder,240,245)],cancel=True)
        expect(L('#birdLens')).to_be_visible()
        assert not shot_key(root)
        touch(page,cdp,[aim(finder,16,413)])
    else:
        page.mouse.click(**aim(finder,16,413))
    expect(L('#birdGuide')).to_contain_text('没拍到')
    assert not shot_key(root)
    press(L('#birdLight'))
    press(L('#birdZoom'))
    expect(L('#birdZoom')).to_have_text('近景')
    press(L('#birdZoom'))
    assert L('#birdMotion').get_attribute('aria-pressed')=='true'
    canvas=image_of(finder)
    if cdp:
        touch(page,cdp,[aim(finder,148,300),aim(finder,224,267),aim(finder,240,245)])
    else:
        finder.focus()
        page.keyboard.press('ArrowRight')
        page.keyboard.press('ArrowLeft')
        page.keyboard.press('Space')
    expect(L('.photo-print')).to_be_visible()
    check_bounds(root)
    recorded=shot_key(root)[key]
    assert recorded['tick']==0 and recorded['light']==1 and recorded['lens']==0,recorded
    assert abs(recorded['x']-240)<2 and abs(recorded['y']-245)<2,recorded
    snap(root,key+'-photo')
    card=download(page,L('#birdDownload'),1600,1440,key+'-card',L('.photo-print'))
    # The full-frame exposure uses a 4:1 scale at the exact viewfinder focus.
    if recorded['x']==240 and recorded['y']==245:
        for dy in range(-17,18,3):
            for dx in range(-27,28,3):
                assert card.getpixel((800+dx*4+2,620+dy*4+2))==canvas.getpixel((240+dx,245+dy))
    press(L('#birdRetry'))
    expect(L('#birdLens')).to_be_visible()
    touch(page,cdp,[aim(finder,299,245)])
    expect(L('.photo-grade')).to_contain_text('保留原照')
    assert shot_key(root)[key]==recorded
    return recorded


def break_walk(page,root,cdp):
    L=root.locator
    expect(L('#stopNavigation')).to_be_visible()
    page.wait_for_timeout(360)
    snap(root,'guide')
    check_bounds(root)
    assert L('#photoPlace').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    previous=current(root)
    if cdp:
        joystick=L('#joystick')
        touch(page,cdp,[aim(joystick,.5,.5,1,1),aim(joystick,.5,.93,1,1)],hold=300)
    else:
        page.keyboard.down('s')
        page.wait_for_timeout(330)
        page.keyboard.up('s')
    expect(L('#stopNavigation')).to_be_hidden()
    expect(L('#clearMarker')).to_be_visible()
    expect(L('#photoAction')).to_be_enabled()
    page.wait_for_timeout(240)
    point=current(root)
    assert not point['moving'] and point!=previous
    press(L('#photoAction'))
    expect(L('#stopNavigation')).to_be_visible()
    expect(L('#photoName')).to_have_text('停下')
    press(L('#photoAction'))
    expect(L('#photoName')).to_have_text('继续走')
    press(L('#photoAction'))
    expect(L('#stopNavigation')).to_be_visible()
    press(L('#stopNavigation'))
    press(L('#clearMarker'))
    expect(L('#navigationPanel')).to_be_hidden()
    touch(page,cdp,[aim(L('#campus'),.5,.62,1,1)])
    expect(L('#navigationPanel')).to_be_visible()
    assert '麻雀' not in L('#navigationTarget').inner_text()
    press(L('#clearMarker'))
    press(L('#photoAction'))


def journey(browser,width):
    with opened(browser,width,'walk',reduced=True) as (page,root,cdp,log):
        L=root.locator
        check_bounds(root)
        snap(root,'entrance')
        assert root.evaluate('()=>peak()===0&&log.notes===0')
        walk_controls(page,root,cdp)
        press(L('#soundButton'))
        expect(L('#soundButton')).to_have_attribute('aria-pressed','true')
        expect_active_sound(root)
        before=root.evaluate('()=>log.notes')
        best=first_exposure(page,root,cdp,'bell')
        assert root.evaluate('()=>log.notes')>before
        press(L('#birdNext'))
        break_walk(page,root,cdp)
        for key in ('apple','cloud','wing','blossom','dusk'):
            if key=='wing':
                press(L('#campusSwitch'))
                expect(L('#campusDialog')).to_be_visible()
                press(L('[data-campus=north]'))
                expect(L('#campusSwitch')).to_contain_text('北区',timeout=20000)
            wait_at(page,root,key)
            snap(root,key+'-entry')
            press(L('#photoAction'))
            expect(L('#birdTitle')).to_contain_text(SPOTS[key][0])
            expect(L('#birdBeat')).to_contain_text('★★★')
            if key in ['apple','wing','blossom']:press(L('#birdZoom'))
            snap(root,key+'-finder')
            check_bounds(root)
            if key in ['cloud','dusk']:
                press(L('#birdShutter'))
            elif cdp:
                touch(page,cdp,[aim(L('#birdLens'),240,245)])
            else:
                L('#birdLens').focus()
                page.keyboard.press('Enter')
            expect(L('.photo-grade')).to_contain_text('三星')
            snap(root,key+'-photo')
            assert key in shot_key(root)
            if key not in ['cloud','dusk']:
                press(L('#birdNext'))
                continue
            school='south' if key=='cloud' else 'north'
            press(L('#birdAlbum'))
            expect(L('#sheet-'+school)).to_be_visible()
            expect(L('.photo-school').first).to_contain_text('9★')
            snap(root,school+'-album')
            check_bounds(root)
            download(page,L('#sheet-'+school),1280,3280,school+'-strip')
            press(L('#birdWalk'))
        press(L('#soundButton'))
        expect(L('#soundButton')).to_have_attribute('aria-pressed','false')
        page.wait_for_timeout(450)
        assert root.evaluate('()=>peak()')==0
        data=shot_key(root)
        assert set(data)==set(SPOTS)
        assert all(set(row)=={'tick','x','y','light','lens'} for row in data.values())
        assert data['bell']==best
        press(L('#photoBook'))
        press(L('#photo-bell'))
        expect(L('#birdRetry')).to_have_text('切换校区')
        press(L('#birdClose'))
        page.reload(wait_until='domcontentloaded')
        expect(root.locator('#loading')).to_be_hidden(timeout=20000)
        expect(root.locator('#photoCount')).to_have_text('3/3',timeout=20000)
        press(L('#photoBook'))
        assert L('.photo-slot.captured').count()==6
        assert shot_key(root)==data
        log.update(stations=list(data),interior=True,interrupted=True,sound=True,saved=True)


def expect_active_sound(root):
    timeout=time.monotonic()+4
    while root.evaluate('()=>peak()')<.001:
        assert time.monotonic()<timeout,'No audio samples'
        root.page.wait_for_timeout(55)


def extra(browser):
    with opened(browser,390,'room',setup=MOTION) as (page,root,cdp,log):
        L=root.locator
        expect(L('#connectionText')).to_have_text('已联机')
        expect(L('#roomTitle')).to_have_text('测试小队')
        press(L('#chatToggle'))
        expect(L('#messages')).to_contain_text('仅在聊天')
        expect(L('#chatScope')).to_be_visible()
        expect(L('#messageInput')).to_be_enabled()
        press(L('#peopleButton'))
        expect(L('#playerList')).to_contain_text('合成伙伴')
        press(L('#roomsDialog .close'))
        press(L('#chatClose'))
        press(L('#connectionButton'))
        expect(L('#currentRoom')).to_contain_text('测试小队')
        press(L('#roomsDialog .close'))
        old=root.evaluate('(e,k)=>localStorage.getItem(k)',PREF)
        L('#photoAction').focus()
        page.keyboard.down('s')
        until=time.monotonic()+2
        while not log.get('moving'):
            assert time.monotonic()<until,log
            page.wait_for_timeout(35)
        page.keyboard.press('Enter')
        expect(L('#birdLens')).to_be_visible()
        page.keyboard.up('s')
        page.wait_for_timeout(520)
        assert not current(root)['moving'] and not log['moving']
        press(L('#birdShutter'))
        expect(L('.photo-print')).to_be_visible()
        download(page,L('#birdDownload'),1600,1440,'room-card',L('.photo-print'))
        press(L('#birdClose'))
        page.wait_for_timeout(450)
        assert root.evaluate('(e,k)=>localStorage.getItem(k)',PREF)==old
        assert set(shot_key(root))=={'bell'}
        assert log['sync']>=2
        assert set(log['requests'])=={'POST /session','GET /rooms','POST /join','POST /sync'}
        assert '合成伙伴' not in root.evaluate('(e,k)=>localStorage.getItem(k)',KEY)
        log.update(chatOpened=True,photosLocal=True,savedPreferences=True)

    with opened(browser,568,'motion') as (page,root,cdp,log):
        L=root.locator
        check_bounds(root)
        snap(root,'small-start')
        press(L('#photoAction'))
        expect(L('#birdBeat')).to_contain_text('★★★')
        expect(L('#birdWish')).to_contain_text('快拍')
        expect(L('#birdBeat')).to_contain_text('★★☆',timeout=5000)
        expect(L('#birdWish')).to_contain_text('等它')
        press(L('#birdMotion'))
        expect(L('#birdMotion')).to_have_attribute('aria-pressed','true')
        check_bounds(root)
        frames=root.evaluate('()=>log.frames')
        page.wait_for_timeout(470)
        assert root.evaluate('()=>log.frames')==frames
        press(L('#birdMotion'))
        expect(L('#birdBeat')).to_contain_text('★★★',timeout=7000)
        expect(L('#birdWish')).to_contain_text('快拍')
        press(L('#birdShutter'))
        expect(L('.photo-grade')).to_contain_text('三星')
        check_bounds(root)
        press(L('#birdAlbum'))
        check_bounds(root)
        snap(root,'small-gallery')
        press(L('#birdWalk'))
        log.update(graded=True,pause=True,continued=True)

    future='{"version":7,"shots":{"kept":true}}'
    setup="if(location.pathname.startsWith('/apps/jlu-campus/'))localStorage.setItem("+json.dumps(KEY)+","+json.dumps(future)+")"
    with opened(browser,320,'future',static=True,setup=setup,reduced=True) as (page,root,cdp,log):
        L=root.locator
        press(L('#photoAction'))
        expect(L('#birdStorage')).to_contain_text('暂存')
        press(L('#birdShutter'))
        expect(L('.photo-print')).to_be_visible()
        download(page,L('#birdDownload'),1600,1440,'temporary')
        press(L('#birdAlbum'))
        assert L('.photo-slot.captured').count()==1
        assert root.evaluate('(e,k)=>localStorage.getItem(k)',KEY)==future
        log.update(temporary=True,untouched=True)

    setup="""
if(location.pathname.startsWith('/apps/jlu-campus/')){
  window.AudioContext=undefined;
  window.webkitAudioContext=undefined;
  Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError')}});
  const blob=HTMLCanvasElement.prototype.toBlob;
  HTMLCanvasElement.prototype.toBlob=function(fn,...args){
    if(this.matches('.photo-print'))return fn(null);
    return blob.call(this,fn,...args);
  }
}
"""
    with opened(browser,390,'denied',static=True,setup=setup) as (page,root,cdp,log):
        L=root.locator
        press(L('#soundButton'))
        expect(L('#notice')).to_contain_text('不支持声音')
        press(L('#photoAction'))
        expect(L('#birdStorage')).to_contain_text('暂存')
        press(L('#birdShutter'))
        press(L('#birdDownload'))
        expect(L('#birdMessage')).to_contain_text('失败')
        expect(L('#birdDownload')).to_be_enabled()
        press(L('#birdRetry'))
        expect(L('#birdLens')).to_be_visible()
        press(L('#birdClose'))
        log.update(noSound=True,retry=True,exportError=True)

    setup="""
const put=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){
  if(k==='jlu-campus-birdwatch-v1')throw new DOMException('full','QuotaExceededError');
  return put.call(this,k,v);
};
const toBlob=HTMLCanvasElement.prototype.toBlob;
HTMLCanvasElement.prototype.toBlob=function(fn,...args){
  if(this.matches('.photo-print'))return toBlob.call(this,b=>setTimeout(()=>fn(b),450),...args);
  return toBlob.call(this,fn,...args);
}
"""
    with opened(browser,1440,'quota',static=True,setup=setup) as (page,root,cdp,log):
        L=root.locator
        downloads=[]
        page.on('download',lambda event:downloads.append(event.suggested_filename))
        press(L('#photoAction'))
        page.keyboard.press('Space')
        expect(L('#birdStorage')).to_contain_text('暂存')
        assert not shot_key(root)
        press(L('#birdDownload'))
        page.keyboard.press('Escape')
        page.wait_for_timeout(720)
        assert not downloads,downloads
        expect(L('#birdCamera')).to_be_hidden()
        page.keyboard.press('m')
        expect(L('#mapDialog')).to_be_visible()
        page.keyboard.press('m')
        expect(L('#mapDialog')).to_be_hidden()
        log.update(quota=True,lateDownloadCancelled=True,keyboard=True)

    with opened(browser,390,'load-error',static=True) as (page,root,cdp,log):
        assert log['denied']
        press(root.locator('#photoAction'))
        expect(root.locator('#birdLens')).to_be_visible()
        log.update(reload=True)

    with opened(browser,390,'two-tabs',static=True,setup=MOTION) as (page,root,cdp,log):
        # Two fresh anonymous pages form a deliberately stale pair. No user profile.
        other=page.context.new_page()
        other.goto(args.base+'/apps/jlu-campus/index.html')
        expect(other.locator('#loading')).to_be_hidden(timeout=20000)
        press(other.locator('#campusSwitch'))
        press(other.locator('[data-campus=north]'))
        expect(other.locator('#photoName')).to_have_text('拍红尾鸲')
        press(root.locator('#photoAction'))
        press(root.locator('#birdShutter'))
        expect(root.locator('.photo-print')).to_be_visible()
        press(other.locator('#photoAction'))
        press(other.locator('#birdShutter'))
        expect(other.locator('.photo-print')).to_be_visible()
        assert set(shot_key(root))=={'bell','wing'}
        press(root.locator('#birdAlbum'))
        assert root.locator('.photo-slot.captured').count()==2
        press(root.locator('#birdWalk'))
        press(other.locator('#birdClose'))
        # A newer application version appears after this walk has started.
        page.evaluate('([key,value])=>localStorage.setItem(key,value)',[KEY,future])
        press(other.locator('#photoBook'))
        expect(other.locator('#birdStorage')).to_contain_text('暂存')
        press(other.locator('#photo-wing'))
        press(other.locator('#birdRetry'))
        press(other.locator('#birdShutter'))
        assert page.evaluate('key=>localStorage.getItem(key)',KEY)==future
        other.close()
        log.update(bothPreserved=True,newVersionUntouched=True)


def natural(browser):
    setup=MOTION.replace("reducedMotion:true","reducedMotion:false").replace("访客标记","小栩")
    with opened(browser,390,'natural',setup=setup) as (page,root,cdp,log):
        L=root.locator
        press(L('#soundButton'))
        expect_active_sound(root)
        keys=[]
        for key in SPOTS:
            if key=='wing':
                press(L('#campusSwitch'))
                press(L('[data-campus=north]'))
                expect(L('#campusSwitch')).to_contain_text('北区',timeout=20000)
            wait_at(page,root,key)
            press(L('#watchBird'))
            expect(L('#birdLens')).to_be_visible()
            if key!='bell':
                expect(L('#birdBeat')).to_have_text('★★☆',timeout=2200)
                assert '快拍' not in L('#birdWish').inner_text()
                snap(root,'waiting-'+key)
            expect(L('#birdBeat')).to_have_text('★★★',timeout=4500)
            expect(L('#birdWish')).to_contain_text('快拍')
            snap(root,'ready-'+key)
            press(L('#birdShutter'))
            expect(L('.photo-grade')).to_contain_text('三星')
            page.wait_for_timeout(460)
            keys.append(key)
            if key in ['cloud','dusk']:
                press(L('#birdAlbum'))
                expect(L('.photo-school').first).to_contain_text('9★')
                snap(root,'reward-'+key)
                page.wait_for_timeout(440)
                press(L('#birdWalk'))
            else:
                press(L('#birdNext'))
        assert set(shot_key(root))==set(SPOTS)
        log.update(allStars=18,stations=keys,frames=root.evaluate('()=>log.frames'))
        if page.video:log['clip']=Path(page.video.path()).name


def visibility(browser):
    # Independent CDP targets deliver real tab visibility events. Playwright's
    # managed pages keep focus emulation on. All API calls remain intercepted.
    session=browser.new_browser_cdp_session()
    send=session.send
    context=send('Target.createBrowserContext')['browserContextId']
    blank={'url':'about:blank','browserContextId':context}
    first=send('Target.createTarget',blank)['targetId']
    target=send('Target.attachToTarget',{'targetId':first})['sessionId']
    answer={}

    def receive(event):
        message=json.loads(event['message'])
        if 'id' in message:answer[message['id']]=message

    session.on('Target.receivedMessageFromTarget',receive)

    def call(method,**params):
        command=json.dumps({'id':1,'method':method,'params':params})
        send('Target.sendMessageToTarget',{'sessionId':target,'message':command})
        until=time.monotonic()+9
        while 1 not in answer:
            assert time.monotonic()<until,method
            send('Browser.getVersion')
        response=answer.pop(1)
        assert 'result' in response,response
        return response['result']

    def read(js):
        response=call('Runtime.evaluate',expression=js,returnByValue=True)
        assert 'exceptionDetails' not in response,response
        return response['result'].get('value')

    def wait(js):
        timeout=time.monotonic()+10
        while not read('Boolean('+js+')'):
            assert time.monotonic()<timeout,(js,read('log'))
            time.sleep(.06)

    def press_id(name):
        point=read(f"""(()=>{{
          const r=document.getElementById('{name}').getBoundingClientRect();
          return {{x:r.left+r.width/2,y:r.top+r.height/2}}
        }})()""")
        for kind in ['mousePressed','mouseReleased']:
            call('Input.dispatchMouseEvent',type=kind,button='left',clickCount=1,**point)

    observer=OBSERVE+TRACE+"""
const staticFetch=window.fetch;
window.denied=[];
window.fetch=(input,init={})=>{
  const url=new URL(input.url||input,location.href);
  if(url.pathname==='/api/campus/session' || url.hostname==='api.open-meteo.com') {
    return Promise.resolve(Response.json({error:'fixture'},{status:503}));
  }
  if((init.method||input.method||'GET')==='GET' && url.origin===location.origin && !url.pathname.startsWith('/api/')) {
    return staticFetch(input,init);
  }
  denied.push(url.pathname);
  return Promise.reject(new Error('Unexpected request'));
};
"""
    try:
        call('Page.enable')
        call('Page.addScriptToEvaluateOnNewDocument',source=observer)
        call('Network.enable')
        call('Network.setBlockedURLs',urls=['https://*',args.base+'/api/*','ws://*','wss://*'])
        call('Page.navigate',url=args.base+'/apps/jlu-campus/index.html')
        wait("document.getElementById('loading')?.hidden && !document.hidden")
        press_id('soundButton')
        wait('peak()>.001')
        press_id('photoAction')
        wait('log.frames>8')
        read('log.changes=[];true')
        second=send('Target.createTarget',blank)['targetId']
        send('Target.activateTarget',{'targetId':second})
        wait("document.hidden&&[...meters.keys()].every(c=>c.state==='suspended')")
        count=read('log.frames')
        time.sleep(.35)
        assert read('log.frames')==count
        send('Target.activateTarget',{'targetId':first})
        wait("!document.hidden&&document.getElementById('birdMotion').getAttribute('aria-pressed')==='true'")
        events=read("log.changes.filter(e=>e[0]==='visibilitychange')")
        assert events==[['visibilitychange',True,True],['visibilitychange',False,True]],events
        time.sleep(.2)
        assert read('log.frames')==count
        assert read("localStorage.getItem('jlu-campus-birdwatch-v1')") is None
        press_id('birdMotion')
        wait('log.frames>'+str(count+5))
        press_id('birdShutter')
        wait("document.querySelector('.photo-print')")
        assert not read('denied.length+log.unsafe.length')
        result=dict(case='tabs',events=events,framesHidden=0,pausedOnReturn=True,continued=True)
        print('PASS',result,flush=True)
        results.append(result)
    finally:
        send('Target.disposeBrowserContext',{'browserContextId':context})
        session.detach()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:49431')
    parser.add_argument('--out',type=Path,default=Path('outputs/v10/campus'))
    parser.add_argument('--case',choices=['walk','extra','tabs','natural','all'],default='all')
    parser.add_argument('--record',action='store_true',help='Record a mobile natural-motion walkthrough')
    parser.add_argument('--sizes',default='390,320,812,1440')
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    results=[]
    with sync_playwright() as pw:
        agent=pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        if args.case in ['all','walk']:
            for width in map(int,args.sizes.split(',')):
                journey(agent,width)
        if args.case in ('all','extra'):
            extra(agent)
        if args.case in ('all','natural'):
            natural(agent)
        if args.case in ('all','tabs'):
            visibility(agent)
        agent.close()
    (args.out/'checks.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
