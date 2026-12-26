"""Chrome regression for the Kinetic 2D and 3D workstation. Local anonymous profiles only."""
import argparse
from contextlib import contextmanager
from itertools import combinations
import json
from math import hypot
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

SIZES = {320:640, 390:844, 768:1024, 812:375, 1024:768, 1366:768, 1440:900}
TOOLS = ['music-box','zhizheng-research','novel-studio','xilizhuang-koutou','wandeng-evening','starfall-creature-isles']
KEY = 'dingkang:kinetic-view:v1'
LIVE = '.orbit-universe[data-orbit=live]'
GL = """() => {
    window.graphics=[];
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(type==='webgl2' && window.noWebGL)return null;
        const gl=get.call(this,type,...args);
        if(type==='webgl2'&&gl&&!gl.watched){
            const ext=gl.getExtension('WEBGL_debug_renderer_info');
            const item={frames:0,renderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'WebGL 2'};
            const clear=gl.clear;
            gl.watched=true;
            gl.clear=function(...args){
                item.frames++;
                item.calls=0;
                item.triangles=0;
                return clear.apply(this,args);
            };
            for(const kind of ['drawArrays','drawElements']){
                const draw=gl[kind];
                gl[kind]=function(...args){
                    item.calls++;
                    if(args[0]===gl.TRIANGLES)item.triangles+=args[kind==='drawArrays'?2:1]/3;
                    return draw.apply(this,args);
                };
            }
            this.addEventListener('webglcontextlost',()=>{item.lost=true;});
            graphics.push(item);
        }
        return gl;
    };
}"""


def button(page,name):
    return page.get_by_role('button',name=name,exact=True)


@contextmanager
def guest(browser,args,width,name,init='',reduced=False):
    touch=width<=812
    ctx=browser.new_context(viewport={'width':width,'height':SIZES[width]},has_touch=touch,
        is_mobile=touch,device_scale_factor=2 if touch else 1,permissions=[],service_workers='block',
        reduced_motion='reduce' if reduced else 'no-preference')
    page=ctx.new_page()
    page.set_default_timeout(15000)
    issues=[]
    result={'chrome':browser.version,'viewport':[width,SIZES[width]],'session':0,'issues':issues}
    def route(r):
        req=r.request
        url=req.url
        if url.startswith(('blob:','data:')):
            return r.continue_()
        if not url.startswith(args.base+'/') or req.method!='GET':
            issues.append(f'blocked {req.method} {urlsplit(url).path}')
            return r.abort()
        if url==args.base+'/api/hub/session':
            result['session']+=1
            return r.fulfill(json={'authenticated':False,'userId':None})
        if url in (args.base+'/api/m/zhizheng-research/workspace',args.base+'/api/m/wandeng-evening/state'):
            result.setdefault('mock401',[]).append(urlsplit(url).path)
            return r.fulfill(status=401,json={'error':'请先登录工作空间。'})
        if url.startswith(args.base+'/api/'):
            issues.append(f'blocked API {urlsplit(url).path}')
            return r.abort()
        return r.continue_()
    ctx.route('**/*',route)
    ctx.route_web_socket('**/*',lambda ws:None)
    page.add_init_script(f'if(self===top){{({GL})();{init}}}')
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('console',lambda e:issues.append(e.text[:350]) if e.type=='error' and 'shader' in e.text.lower() else None)
    page.on('popup',lambda _:issues.append('popup'))
    page.on('download',lambda _:issues.append('download'))
    try:
        page.goto(args.base+'/?style=kinetic',wait_until='domcontentloaded')
        expect(button(page,'我的数据')).to_be_enabled(timeout=25000)
        yield page,result
        assert result['session']>0 and not issues,issues
        result['graphics']=page.evaluate('graphics')
        result['ok']=True
        print('PASS',name,flush=True)
    except Exception:
        page.screenshot(path=args.out/(name+'-failed.png'),scale='css')
        print('FAIL',name,page.url,issues,flush=True)
        raise
    finally:
        (args.out/(name+'.json')).write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
        ctx.close()


def active(page):
    expect(page.locator(LIVE)).to_be_visible()
    expect(page.locator(LIVE+' canvas')).to_have_count(1)


def frame_count(page):
    return page.evaluate('graphics.at(-1).frames')


def still(page):
    page.wait_for_timeout(125)
    count=frame_count(page)
    page.wait_for_timeout(281)
    assert count==frame_count(page),('unexpected render',count,frame_count(page))
    return count


def turn(page,touch=False):
    key=button(page,'向右转动轨道')
    old=page.locator(LIVE).evaluate("h=>h.querySelector('[data-lit]')?.dataset.tool??null")
    key.tap() if touch else key.click()
    page.wait_for_function("""old => {
      const el=document.querySelector('[data-lit]');
      if(!el||el.dataset.tool===old)return false;
      const b=el.getBoundingClientRect(), a=el.parentElement.getBoundingClientRect();
      const ratio=(b.x+b.width/2-a.x-a.width/2) / parseFloat(el.parentElement.style.getPropertyValue('--unit'));
      return Math.abs(ratio+2.64805)<.007;
    }""",arg=old)


def targets(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    items=page.locator('.orbit-universe button[data-tool]').evaluate_all("""buttons=>buttons.map(b=>{
        const rect=b.getBoundingClientRect(), label=b.querySelector('span').getBoundingClientRect();
        function owns(r,x=.5,y=.5) {
          return document.elementFromPoint(r.x+r.width*x,r.y+r.height*y)?.closest('button')===b;
        }
        const labelHit=[.25,.5,.75].every(x=>[.15,.5,.85].every(y=>owns(label,x,y)));
        return {id:b.dataset.tool,hit:owns(rect)&&labelHit,
           size:[rect.width,rect.height],label:[label.left,label.top,label.right,label.bottom]};
    })""")
    assert [x['id'] for x in items]==TOOLS
    for item in items:
        assert item['hit'] and min(item['size'])>=44,item
    for a,b in combinations(items,2):
        l,t,r,bottom=a['label']
        u,v,x,y=b['label']
        assert r<=u or x<=l or bottom<=v or y<=t,(a,b)
    return items


def layouts(browser,args,width):
    name=f'layout-{width}'
    with guest(browser,args,width,name) as (g,result):
        active(g)
        g.wait_for_timeout(340)
        g.screenshot(path=args.out/f'{name}.png',scale='css')
        g.locator('.orbit-universe').scroll_into_view_if_needed()
        result['three']=targets(g)
        first=frame_count(g)
        g.wait_for_timeout(800)
        result['framesIn800ms']=frame_count(g)-first
        assert result['framesIn800ms']>1
        result['rotations']=[]
        for _ in range(6):
            turn(g,width<=812)
            targets(g)
            result['rotations'].append(g.locator('[data-lit]').get_attribute('data-tool'))
        assert sorted(result['rotations'])==sorted(TOOLS)
        button(g,'2D').click()
        expect(g.locator('.orbit-universe canvas')).to_have_count(0)
        g.screenshot(path=args.out/f'{name}-flat.png',scale='css')
        g.locator('.orbit-universe').scroll_into_view_if_needed()
        result['flat']=targets(g)
        assert g.evaluate('key=>localStorage.getItem(key)',KEY)=='2d'
        g.reload(wait_until='domcontentloaded')
        expect(button(g,'2D')).to_have_attribute('aria-pressed','true')
        expect(button(g,'我的数据')).to_be_enabled()
        assert g.evaluate('graphics.length')==0
        button(g,'3D').click()
        active(g)
        assert g.evaluate('key=>localStorage.getItem(key)',KEY)=='3d'


def touch_drag(g,begin,end,mode='touchEnd',slow=False):
    cdp=g.context.new_cdp_session(g)
    def point(x,y):
        return [dict(x=x,y=y,id=1)]
    def dispatch(action,pts):
        cdp.send('Input.dispatchTouchEvent',dict(type=action,touchPoints=pts))
    x,y=begin
    dispatch('touchStart',point(x,y))
    if slow:
        g.wait_for_timeout(240)
    for step in range(1,11):
        dispatch('touchMove',point(x+(end[0]-x)*step/10,y+(end[1]-y)*step/10))
        if slow and step==1:
            g.wait_for_timeout(100)
    dispatch(mode,[])
    cdp.detach()


def inputs(browser,args,width):
    touch=width<=812
    name=f'input-{width}'
    with guest(browser,args,width,name) as (g,result):
        active(g)
        page_url=g.url
        item=g.locator('[data-tool=music-box]')
        initial=item.bounding_box()
        x=initial['x']+initial['width']/2
        y=initial['y']+initial['height']/2
        dx=g.locator(LIVE).bounding_box()['width']*.29
        if touch:
            touch_drag(g,(x,y),(x+dx,y))
        else:
            g.mouse.move(x,y)
            g.mouse.down()
            g.mouse.move(x+dx,y,steps=13)
            g.mouse.up()
        g.wait_for_timeout(960)
        end=item.bounding_box()
        assert g.url==page_url and abs(end['x']-initial['x'])>dx/3,(g.url,initial,end)
        result['dragDelta']=end['x']-initial['x']
        # A low first delta must not trigger magnetic snap while contact continues.
        start_x=end['x']+end['width']/2
        start_y=end['y']+end['height']/2
        if touch:
            touch_drag(g,(start_x,start_y),(start_x-dx,start_y),slow=True)
        else:
            g.mouse.move(start_x,start_y)
            g.mouse.down()
            g.wait_for_timeout(240)
            g.mouse.move(start_x-dx/10,start_y)
            g.wait_for_timeout(100)
            g.mouse.move(start_x-dx,start_y,steps=12)
            g.mouse.up()
        g.wait_for_timeout(960)
        stop=item.bounding_box()
        result['slowTravel']=hypot(stop['x']-end['x'],stop['y']-end['y'])
        assert g.url==page_url and result['slowTravel']>dx/3,result
        if touch:
            touch_drag(g,(x,y),(x+dx,y),'touchCancel')
            g.wait_for_timeout(580)
            assert g.url==page_url and g.locator('[data-dragging]').count()==0
            # A second finger cancels a gesture without opening the touched object.
            first=item.bounding_box()
            a=dict(x=first['x']+first['width']/2,y=first['y']+first['height']/2,id=1)
            other=dict(x=195,y=311,id=2)
            cdp=g.context.new_cdp_session(g)
            for action,pts in [('touchStart',[a]),('touchStart',[a,other]),('touchEnd',[])]:
                cdp.send('Input.dispatchTouchEvent',dict(type=action,touchPoints=pts))
            cdp.detach()
            g.set_viewport_size(dict(width=844,height=390))
            g.locator(LIVE).scroll_into_view_if_needed()
            result['landscape']=targets(g)
            g.set_viewport_size(dict(width=390,height=844))
            g.locator(LIVE).scroll_into_view_if_needed()
            targets(g)
            assert g.url==page_url and g.evaluate('graphics.length===1')
            # Fling last so the browser can coast without racing a forced scroll reset.
            assert g.evaluate('scrollY')==0
            touch_drag(g,(x,y),(x,y-145))
            g.wait_for_function('scrollY>50')
            result['verticalScroll']=g.evaluate('scrollY')
            assert g.url==page_url
        else:
            g.mouse.move(x,y)
            g.mouse.down()
            g.mouse.move(x+120,y,steps=6)
            expect(g.locator('[data-dragging]')).to_have_count(1)
            g.evaluate("window.dispatchEvent(new Event('blur'))")
            g.mouse.up()
            expect(g.locator('[data-dragging]')).to_have_count(0)
            assert g.url==page_url
            item.focus()
            g.keyboard.press('ArrowRight')
            expect(g.locator('[data-tool=zhizheng-research]')).to_be_focused()
            g.keyboard.press('ArrowLeft')
            expect(item).to_be_focused()
            g.keyboard.press('Enter')
            expect(g.get_by_role('region',name='手摇八音盒')).to_be_visible()
            assert 'demo=music-box' in g.url
            g.go_back()
            active(g)
            result['keyboardReturn']=g.url
        search=g.get_by_role('searchbox',name='搜索应用')
        search.fill('我想查论文')
        expect(search).to_be_focused()
        expect(g.locator('.orbit-station')).to_have_count(0)
        expect(g.locator('[data-module=zhizheng-research]')).to_be_visible()
        button(g,'清除搜索').click()
        expect(search).to_be_focused()
        active(g)
        assert g.url==page_url


def graphics(browser,args):
    with guest(browser,args,1366,'lifecycle') as (g,result):
        active(g)
        g.evaluate('scrollTo({top:document.body.scrollHeight,behavior:"instant"})')
        g.wait_for_function("document.querySelector('.orbit-universe').getBoundingClientRect().bottom<0")
        result['offscreen']=still(g)
        g.evaluate('scrollTo({top:0,behavior:"instant"})')
        g.wait_for_function('n=>graphics[0].frames>n',arg=result['offscreen'])
        g.evaluate("""() => {
            Object.defineProperty(document,'hidden',{value:true,configurable:true});
            document.dispatchEvent(new Event('visibilitychange'));
        }""")
        result['hidden']=still(g)
        g.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
        g.wait_for_function('n=>graphics[0].frames>n',arg=result['hidden'])
        button(g,'场景动效开关').click()
        result['off']=still(g)
        turn(g)
        assert still(g)>result['off']
        button(g,'场景动效开关').click()
        active(g)
        assert g.evaluate('graphics.length')==1
        g.locator(LIVE+' canvas').evaluate("el=>el.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        expect(g.locator('.orbit-notice')).to_contain_text('3D 暂时不可用')
        expect(button(g,'2D')).to_have_attribute('aria-pressed','true')
        targets(g)
        button(g,'3D').click()
        active(g)
        assert g.evaluate('graphics.length===2&&graphics[0].lost')
    with guest(browser,args,390,'no-webgl','window.noWebGL=true;') as (g,result):
        expect(button(g,'2D')).to_have_attribute('aria-pressed','true')
        expect(g.locator('.orbit-notice')).to_contain_text('3D 暂时不可用')
        g.screenshot(path=args.out/'no-webgl.png',scale='css')
        g.locator('[data-tool=music-box]').tap()
        expect(g.get_by_role('region',name='手摇八音盒')).to_be_visible()
        result['fallbackTarget']=g.url
    denied="""Object.defineProperty(window,'localStorage',{get(){throw new Error('blocked storage')}});"""
    with guest(browser,args,390,'reduced',denied,reduced=True) as (g,result):
        active(g)
        expect(button(g,'场景动效开关')).to_be_disabled()
        result['initial']=still(g)
        turn(g,True)
        result['rotated']=still(g)
        assert result['rotated']>result['initial']
        button(g,'2D').tap()
        expect(g.locator('.orbit-notice')).to_contain_text('本次切换仍然有效')
        expect(g.locator('.orbit-universe canvas')).to_have_count(0)
        button(g,'3D').tap()
        active(g)
        still(g)


def routes(browser,args,width):
    mode='2d' if width<600 else '3d'
    with guest(browser,args,width,'routes-'+mode,f'localStorage.setItem("{KEY}","{mode}");') as (g,result):
        result['routes']={}
        for item in [*TOOLS,'personal']:
            if mode=='3d':
                active(g)
            found=g.locator(f'[data-tool={item}]' if item!='personal' else '.orbit-clock')
            expect(found).to_be_enabled()
            found.tap() if width<600 else found.click()
            key='demo' if item=='music-box' else 'space' if item=='personal' else 'app'
            g.wait_for_url(lambda url:parse_qs(urlsplit(url).query).get(key)==[item])
            expect(g.locator('.orbit-station')).to_have_count(0)
            result['routes'][item]=g.url
            if item=='personal':
                expect(g.locator('#hub-workspace-calendar')).to_be_visible()
            elif item=='music-box':
                expect(g.get_by_role('region',name='手摇八音盒')).to_be_visible()
            else:
                expect(g.locator('.hub-frame-wrap')).to_be_visible()
                expect(g.locator('.hub-frame-loading')).to_have_count(0,timeout=22000)
                if item in ['xilizhuang-koutou','starfall-creature-isles']:
                    expect(g.locator('.hub-game-back')).to_be_enabled()
            if item=='zhizheng-research':
                iframe=g.locator('.hub-frame-wrap iframe')
                iframe.evaluate("f=>{window.beforeThemeChange=f.contentDocument}")
                g.locator('.hub-module-launcher').click()
                button(g,'外观与账号').click()
                for theme in ['经典工作台','灵感轨道']:
                    choice=button(g.locator('.hub-theme-options'),theme)
                    choice.click()
                    expect(choice).to_have_attribute('aria-pressed','true')
                    assert iframe.evaluate("f=>!!window.beforeThemeChange&&f.contentDocument===window.beforeThemeChange")
                    expect(g.locator('.orbit-station')).to_have_count(0)
                button(g,'关闭外观设置').click()
                result['modulePreserved']=True
            g.go_back()
            expect(button(g,mode.upper())).to_have_attribute('aria-pressed','true')
            if key=='app':
                expect(g.locator('.orbit-actions button').first).to_contain_text('继续')
        g.locator('.orbit-actions button').first.click()
        g.wait_for_url(lambda url:parse_qs(urlsplit(url).query).get('app')==[TOOLS[-1]])
        result['recent']=g.url
        back=g.locator('.hub-game-back')
        expect(back).to_be_enabled(timeout=22000)
        back.click()
        expect(button(g,mode.upper())).to_have_attribute('aria-pressed','true')
        for name,space in [('查看日程','personal'),('探索项目','portfolio'),('试玩游戏','play'),('我的数据','personal')]:
            g.locator('.orbit-stage').get_by_role('button',name=name,exact=True).click()
            g.wait_for_url(lambda url:parse_qs(urlsplit(url).query).get('space')==[space])
            result['routes'][name]=g.url
            g.go_back()
            expect(button(g,mode.upper())).to_have_attribute('aria-pressed','true')
        g.get_by_role('radio',name='切换为经典工作台').click()
        expect(g.locator('.classic-stage')).to_be_visible()
        g.get_by_role('radio',name='切换为灵感轨道').click()
        expect(button(g,mode.upper())).to_have_attribute('aria-pressed','true')


def profile(browser,args,width,renderer):
    name=f'{renderer}-{width}'
    with guest(browser,args,width,name,reduced=True) as (g,result):
        active(g)
        still(g)
        result['pixels']=g.locator(LIVE+' canvas').evaluate('c=>[c.width,c.height]')
        result['scene']=g.evaluate('graphics[0]')
        assert result['scene']['triangles']>0
        g.locator(LIVE).screenshot(path=args.out/f'{name}.png')
        turn(g,width<=812)
        targets(g)


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('base',nargs='?',default='http://127.0.0.1:49431')
    p.add_argument('--out',type=Path,default=Path('outputs/v9/kinetic/checked'))
    p.add_argument('--areas',nargs='+',choices=['layout','input','graphics','routes','profile'],default=['layout','input','graphics','routes'])
    p.add_argument('--widths',nargs='+',type=int,choices=SIZES,default=list(SIZES))
    args=p.parse_args()
    args.base=args.base.rstrip('/')
    assert urlsplit(args.base).hostname in ('127.0.0.1','localhost','::1')
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream'])
        if 'layout' in args.areas:
            for w in args.widths:
                layouts(browser,args,w)
        if 'input' in args.areas:
            for w in [390,1440]:
                inputs(browser,args,w)
        if 'graphics' in args.areas:
            graphics(browser,args)
        if 'routes' in args.areas:
            for w in [390,1440]:
                routes(browser,args,w)
        if 'profile' in args.areas:
            for w in [390,1440]:
                profile(browser,args,w,'hardware')
            software=pw.chromium.launch(channel='chrome',args=['--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            for w in [390,1440]:
                profile(software,args,w,'software')
            software.close()
        browser.close()
