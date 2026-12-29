"""Walk the public village from a clean browser. Never writes a real account."""
from argparse import ArgumentParser
from pathlib import Path
import json
from hometown_checks import enter_fair
from playwright.sync_api import sync_playwright, expect

sizes={320:568,390:844,812:375,1440:900}
places=['village','orchard','market','lake']
parser=ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:5173')
parser.add_argument('--out',default='outputs/v7/walk')
parser.add_argument('--cases',nargs='+',default=['meet','paper','walk','travel'])
parser.add_argument('--widths',type=int,nargs='+',default=list(sizes),choices=sizes)
parser.add_argument('--software',action='store_true',help='Run Chrome with ANGLE SwiftShader')
args=parser.parse_args()
out=Path(args.out)
out.mkdir(parents=True,exist_ok=True)
results=[]


def shot(page,label):
    page.screenshot(path=out/(label+'.jpg'),type='jpeg',quality=91,caret='initial')


def fit(app,selector):
    problems=app.evaluate("""sel=>{
        const boxes=Array.from(document.querySelectorAll(sel)).filter(el=>{
          const r=el.getBoundingClientRect();
          return r.width>0 && getComputedStyle(el).visibility==='visible';
        });
        const issues=[];
        for(const [i,el] of boxes.entries()){
          const a=el.getBoundingClientRect();
          if(a.left<-.5||a.right>innerWidth+.5||a.top<-.5||a.bottom>innerHeight+.5)
            issues.push([el.outerHTML.slice(0,90),a.toJSON()]);
          for(const peer of boxes.slice(0,i)){
            const b=peer.getBoundingClientRect();
            if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2 &&
               Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)
                issues.push([el.outerHTML.slice(0,50),peer.outerHTML.slice(0,50),a.toJSON(),b.toJSON()]);
          }
        }
        return issues;
    }""",selector)
    assert not problems,problems


def meet(page,app,prefix,mobile):
    root=app.locator('#hometown')
    guest=app.locator('.fair-person')
    use=lambda item:item.tap() if mobile else item.click()
    for i,place in enumerate(places):
        if i:use(app.locator('.fair-dock [data-place='+place+']'))
        expect(guest).to_be_visible()
        expect(guest).to_have_attribute('data-done','false')
        shot(page,prefix+'-'+place)
        fit(app,'.fair-locations button,.fair-header button')
        use(guest)
        dialog=app.locator('.xk-meet[open]')
        expect(dialog).to_have_attribute('data-place',place)
        expect(root).to_have_attribute('data-mode','meet')
        expect(app.locator('.fair-locations')).to_be_hidden()
        if not i:
            page.keyboard.press('Escape')
            expect(dialog).to_have_count(0)
            expect(guest).to_be_focused()
            expect(guest).to_have_attribute('data-done','false')
            use(guest)
        shot(page,prefix+'-'+place+'-visit')
        buttons=dialog.locator('.meet-work button')
        for key in [[0,0,1,1],[0,1,2,3,4],[1,3],[1,2]][i]:
            if mobile:buttons.nth(key).tap()
            else:buttons.nth(key).press('Enter')
        expect(dialog.locator('.meet-go')).to_be_visible()
        if place=='lake':expect(dialog.locator('.meet-proof img')).to_be_visible()
        assert dialog.evaluate('d=>d.scrollWidth<=d.clientWidth')
        shot(page,prefix+'-'+place+'-finish')
        use(dialog.locator('summary'))
        assert dialog.locator('a[href^="https://"]').count()>=2
        use(dialog.locator('.meet-go'))
        expect(dialog).to_have_count(0)
        expect(guest).to_have_attribute('data-done','true')
        expect(guest).to_be_focused()
        shot(page,prefix+'-'+place+'-back')
    expect(app.locator('.fair-collection')).to_contain_text('0/4')
    use(app.locator('.fair-collection'))
    expect(app.locator('.fair-people [data-done=true]')).to_have_count(4)
    shot(page,prefix+'-journal')
    use(app.locator('.fair-people [data-meet=orchard]'))
    expect(app.locator('.xk-meet')).to_have_attribute('data-place','orchard')
    use(app.locator('.meet-close'))
    expect(guest).to_have_attribute('data-done','true')
    expect(root).to_have_attribute('data-scene','orchard')
    use(app.locator('.fair-dock [data-fair=road]'))
    use(app.locator('.xk-toolbar [data-action=fair]'))
    use(app.locator('.fair-collection'))
    expect(app.locator('.fair-people [data-done=true]')).to_have_count(4)
    return {'visits':4,'seals':0,'roadReturn':'4/4'}


def walk(page,app,prefix,mobile):
    root=app.locator('#hometown')
    use=lambda item:item.tap() if mobile else item.click()
    stick=app.locator('.stroll-stick')
    tag=app.locator('.stroll-status')
    pin=app.locator('.walker')
    canvas=app.locator('[data-three]')
    dock=lambda place:app.locator('.fair-dock [data-place='+place+']')
    pos=lambda:pin.evaluate('p=>[p.cx.baseVal.value,p.cy.baseVal.value]')
    mode=prefix.split('-')[0]
    use(app.locator('.fair-walk'))
    expect(root).to_have_attribute('data-mode','walk')
    expect(tag).to_contain_text('到了西李庄')
    expect(stick).to_be_visible()
    assert pos()[1]>8
    shot(page,prefix+'-start')
    fit(app,'.fair-locations button,.fair-header button,.stroll-stick,.stroll-info,.fair-stroll button')
    if mode=='walk':
        for place,name in [('orchard','枣园'),('market','口头集'),('lake','水库'),('village','西李庄')]:
            use(dock(place))
            expect(root).to_have_attribute('data-scene',place)
            expect(app.locator('.stroll-visit')).to_contain_text(name)
            shot(page,prefix+'-'+place)
        p=canvas.bounding_box()
        usePoint=page.touchscreen.tap if mobile else page.mouse.click
        usePoint(p['x']+p['width']*.5,p['y']+p['height']*.365)
        app.wait_for_function("document.querySelector('.walker').cy.baseVal.value<6.5")
        shot(page,prefix+'-gate')
        z=pos()[1]
        page.keyboard.press('w')
        app.wait_for_function('z=>document.querySelector(".walker").cy.baseVal.value<z',arg=z)
        page.keyboard.down('ArrowUp')
        expect(tag).to_contain_text('到了水库',timeout=15000)
        page.keyboard.up('ArrowUp')
        use(app.locator('.stroll-visit'))
        expect(root).to_have_attribute('data-mode','look')
        expect(root).to_have_attribute('data-scene','lake')
        use(app.locator('.fair-walk'))
        pad=stick.bounding_box()
        x=pad['x']+pad['width']*.5
        y=pad['y']+pad['height']*.85
        if mobile:
            finger=page.context.new_cdp_session(page)
            finger.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y}]})
        else:
            page.mouse.move(x,y)
            page.mouse.down()
        app.wait_for_function("document.querySelector('.walker').cy.baseVal.value>-10")
        if mobile:finger.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        else:page.mouse.up()
        before=pos()
        page.wait_for_timeout(220)
        assert pos()==before,(pos(),before)
        shot(page,prefix+'-lane')
        use(dock('orchard'))
        expect(root).to_have_attribute('data-scene','orchard')
        use(app.locator('[data-fair=time]'))
        expect(root).to_have_attribute('data-night','true')
        shot(page,prefix+'-dusk')
        page.keyboard.press('Escape')
        expect(root).to_have_attribute('data-mode','look')
        expect(root).to_have_attribute('data-scene','orchard')
        expect(app.locator('.fair-person')).to_be_visible()
        use(dock('market'))
        expect(root).to_have_attribute('data-scene','market')
        return {'action':'tap, keys, stick, four destinations, escape, direct'}
    use(dock('lake'))
    expect(tag).to_contain_text('前往水库')
    app.wait_for_function("document.querySelector('.walker').cy.baseVal.value<3.8")
    shot(page,prefix+'-gate')
    use(app.locator('.stroll-stop'))
    stopped=pos()
    page.wait_for_timeout(310)
    assert pos()==stopped
    use(dock('lake'))
    app.wait_for_function("document.querySelector('.walker').cy.baseVal.value<-1")
    app.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});
       document.dispatchEvent(new Event('visibilitychange'));}""")
    paused=pos()
    page.wait_for_timeout(530)
    assert pos()==paused
    app.evaluate("""()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));}""")
    shot(page,prefix+'-lanterns')
    expect(tag).to_contain_text('到了水库',timeout=15000)
    shot(page,prefix+'-lake')
    use(dock('market'))
    app.wait_for_function("document.querySelector('.walker').cy.baseVal.value>-8")
    use(dock('orchard'))
    expect(tag).to_contain_text('前往枣园')
    app.wait_for_function("document.querySelector('.walker').cx.baseVal.value<-7")
    shot(page,prefix+'-orchard')
    expect(tag).to_contain_text('到了枣园',timeout=15000)
    use(dock('market'))
    app.evaluate("""()=>document.querySelector('[data-three]').getContext('webgl2')
      .getExtension('WEBGL_lose_context').loseContext()""")
    expect(root).to_have_attribute('data-view','flat')
    expect(root).to_have_attribute('data-mode','look')
    expect(root).to_have_attribute('data-scene','orchard')
    expect(stick).to_be_hidden()
    use(app.locator('.fair-person'))
    expect(app.locator('.xk-meet')).to_have_attribute('data-place','orchard')
    return {'action':'autopilot, stop, hidden, reroute, GL loss, fallback'}


def run(browser,case,width):
    height=sizes[width]
    mobile=width!=1440
    prefix=f'{case}-{width}'
    ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=mobile,
        is_mobile=mobile,reduced_motion='no-preference' if case=='travel' else 'reduce',accept_downloads=True)
    page=ctx.new_page()
    issues=[]
    page.set_default_timeout(13500)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('request',lambda r:issues.append(r.method+' '+r.url.split('?')[0])
            if '/api/hub/' in r.url and r.method!='GET' else None)
    if case=='paper':page.route('**/models/Well.glb',lambda r:r.abort())
    try:
        page.goto(args.base.rstrip('/')+'/?app=xilizhuang-koutou&style=cozy',wait_until='domcontentloaded')
        expect(page.locator('.hub-game-bar')).to_have_attribute('aria-busy','false',timeout=35000)
        app=page.locator('iframe[src*="xilizhuang-koutou"]').element_handle().content_frame()
        enter_fair(app)
        expect(app.locator('.fair-wait')).to_be_hidden(timeout=35000)
        expect(app.locator('#hometown')).to_have_attribute('data-view','flat' if case=='paper' else 'three')
        if case in ['meet','paper']:summary=meet(page,app,prefix,mobile)
        elif case in ['walk','travel']:summary=walk(page,app,prefix,mobile)
        else:raise ValueError(case)
        assert not issues,issues
        results.append(dict(case=case,width=width,height=height,**summary))
        (out/'walk.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
        print('PASS',prefix,summary,flush=True)
    except Exception:
        print('FAILED',prefix,issues,flush=True)
        shot(page,prefix+'-failed')
        raise
    finally:ctx.close()


if __name__=='__main__':
    with sync_playwright() as pw:
        chrome=pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader']+(['--use-angle=swiftshader'] if args.software else []))
        for case in args.cases:
            for width in args.widths:run(chrome,case,width)
        chrome.close()
