"""Exercise the real game through Chrome. Writes only to local test artifacts.

Use the hub for gallery checks. Storage and injected failures run in an isolated
context with the HTTP account and state routes replaced by in-memory fixtures.
"""
import argparse
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from hometown_checks import enter_fair
from playwright.sync_api import sync_playwright, expect

MODULE = 'xilizhuang-koutou'
KEY = MODULE + '.v1'
DIRECT = '/apps/' + MODULE + '/index.html'
HUB = '/?app=' + MODULE + '&style=classic'
PLACES = ['village', 'orchard', 'market', 'lake']
MUSIC = [[0, 1, 2], [2, 1, 3, 2], [1, 3, 2, 1, 0]]
parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:5173')
parser.add_argument('--out', default='outputs/v7/hometown')
parser.add_argument('--cases', nargs='+', default=['touch', 'desktop', 'narrow', 'loader', 'storage', 'flat', 'wide', 'tour', 'tour-narrow', 'tour-wide', 'tour-desk'])
parser.add_argument('--software', action='store_true', help='Run Chrome with ANGLE SwiftShader')
args = parser.parse_args()
base = args.base.rstrip('/')
out = Path(args.out)
out.mkdir(parents=True, exist_ok=True)

instrument = """(() => {
  window.testSound=[];
  window.testCopy='';
  Object.defineProperty(navigator,'clipboard',{value:{writeText:async s=>{window.testCopy=s;}}});
  if(window.AudioContext){
    const Base=window.AudioContext;
    window.AudioContext=class extends Base{
      constructor(...args){super(...args);window.testSound.push(this);}
    };
  }
  window.frameCount=0;
  const request=window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame=f=>request(t=>{window.frameCount++; f(t)});
})();"""


def target(app, action):
    if app.locator('.fair-dialog[open]').count():
        app = app.locator('.fair-dialog[open]')
    return app.locator(f'[data-fair="{action}"]:visible').first


def start(app, where):
    app.locator(f'.fair-dock button[data-place="{where}"]').click()
    expect(app.locator('#hometown')).to_have_attribute('data-scene', where)
    expect(target(app, 'activity')).to_be_visible(timeout=20000)


def check_box(node, w, h):
    bounds = node.bounding_box()
    assert bounds and min(bounds['x'], bounds['y']) >= -1, bounds
    assert bounds['x'] + bounds['width'] <= w + 1 and bounds['y'] + bounds['height'] <= h + 1, bounds


def capture(page, name):
    page.screenshot(path=out/(name+'.png'), caret='initial')


def open_game(page, direct=False, mode='three'):
    page.goto(base+(DIRECT if direct else HUB), wait_until='domcontentloaded', timeout=45000)
    if not direct:
        host = page.locator('iframe[src*="xilizhuang-koutou"]')
        expect(page.locator('.hub-game-bar')).to_have_attribute('aria-busy','false',timeout=30000)
        host.wait_for(timeout=30000)
        app = host.element_handle().content_frame()
    else:
        app = page.main_frame
    if mode:
        enter_fair(app, flat=mode=='flat')
        expect(app.locator('#hometown')).to_have_attribute('data-view', mode, timeout=30000)
        if mode == 'three':
            expect(app.locator('.fair-wait')).to_be_hidden(timeout=30000)
    return app


def gallery(page, width, height, case):
    mobile = case != 'desktop'
    paper = case == 'flat'
    if paper:
        page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
            HTMLCanvasElement.prototype.getContext=function(k,opts){return k.startsWith('webgl')?null:get.call(this,k,opts)};""")
    app = open_game(page, mode='flat' if paper else 'three')
    root = app.locator('#hometown')
    if paper:
        expect(app.locator('.fair-wait')).to_be_hidden(timeout=30000)
        expect(app.locator('.fair-notice')).to_contain_text('轻量')
    action = lambda name: target(app, name).tap() if mobile else target(app, name).click()
    expect(root).to_be_visible()
    assert app.evaluate('testSound.length') == 0
    assert app.evaluate("document.documentElement.scrollWidth<=innerWidth")
    check_box(target(app, 'activity'), width, height)
    capture(page, case+'-village')
    action('sound')
    app.wait_for_function("testSound.some(s=>s.state==='running')")
    action('time')
    expect(root).to_have_attribute('data-night','true')
    if not mobile:
        page.wait_for_timeout(940)
        canvas = app.locator('[data-three]')
        box = canvas.bounding_box()
        x, y = width/2, box['y']+box['height']*.56
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+width*.21,y+41,steps=7)
        page.mouse.up()
        page.mouse.wheel(0,-140)
        page.keyboard.press('ArrowRight')
        page.wait_for_timeout(370)
        capture(page, case+'-turn')
    action('activity')
    plate = app.locator('.indigo canvas')
    expect(plate).to_be_visible()
    app.locator('[data-motif="1"]').click()
    if mobile:
        plate.tap(position={'x':12, 'y':13})
    else:
        plate.focus()
        page.keyboard.press('Space')
    capture(page, case+'-indigo')
    action('dye')
    expect(app.locator('#fair-title')).to_contain_text('蓝印花布')
    link=app.locator('a.fair-song').get_attribute('href')
    query=parse_qs(urlsplit(link).query)
    assert urlsplit(link).path=='/' and query=={'space':['play'],'demo':['astra'],'indigo':[str(0x2492 ^ 1)]}, link
    capture(page, case+'-stamp')
    app.locator('dialog [data-place="orchard"]').click()
    action('activity')
    green=app.locator('[data-fruit="5"]')
    expect(green).to_be_visible(timeout=18000)
    for node in app.locator('[data-fruit]').all():
        check_box(node, width, height)
    green.click()
    expect(app.locator('.fair-notice')).to_contain_text('还青')
    expect(app.locator('.picking em')).to_have_text('0 / 5')
    capture(page, case+'-harvest')
    for fruit in range(5):
        button=app.locator(f'[data-fruit="{fruit}"]')
        button.tap() if mobile else button.click()
    expect(app.locator('#fair-title')).to_contain_text('一篮红枣')
    app.locator('dialog [data-place="market"]').click()
    action('activity')
    action('listen')
    for n,notes in enumerate(MUSIC):
        expect(app.locator('.verses em')).to_contain_text(f'{n+1} / 3')
        expect(app.locator('[data-note="0"]')).to_be_enabled(timeout=25000)
        if n == 0:
            app.locator('[data-note="3"]').click()
            expect(app.locator('.verses p')).to_contain_text('再点')
            capture(page,case+'-notes')
        for note in notes:
            if mobile: app.locator(f'[data-note="{note}"]').tap()
            else: page.keyboard.press(str(note+1))
    expect(app.locator('#fair-title')).to_contain_text('小调')
    app.locator('dialog [data-place="lake"]').click()
    action('activity')
    for i in range(3):
        expect(target(app,'wind')).to_have_attribute('aria-label',f'飞向第{i+1}个风圈')
        check_box(target(app,'wind'),width,height)
        action('wind')
    expect(app.locator('#fair-title')).to_contain_text('纸鸢')
    action('photo')
    expect(app.locator('.fair-postcard canvas')).to_have_attribute('aria-label','远眺口头水库明信片，已盖4枚章')
    # Catch a camera inside geometry, even when the PNG header and dimensions pass.
    detail=app.locator('.fair-postcard canvas').evaluate('''c=>{
        const ctx=c.getContext('2d'), colors=new Set();
        for(let y=50;y<c.height*.72;y+=18)for(let x=50;x<c.width-50;x+=24){
          const [r,g,b]=ctx.getImageData(x,y,1,1).data;
          colors.add([r>>3,g>>3,b>>3].join());
        }
        return colors.size;
    }''')
    assert detail>30,('no view',detail)
    capture(page,case+'-postcard')
    with page.expect_download() as event:
        action('download')
    file=out/(case+'-download.png')
    event.value.save_as(file)
    image=file.read_bytes()
    assert image[:8] == b'\x89PNG\r\n\x1a\n'
    assert (int.from_bytes(image[16:20],'big'),int.from_bytes(image[20:24],'big')) in ((1000,1430),(1440,1000))
    assert len(image)>12000
    action('copy')
    expect(app.locator('.fair-message')).to_contain_text('链接')
    assert app.evaluate('testCopy')==base+'/?app=xilizhuang-koutou'
    action('close')
    expect(app.locator('.fair-collection')).to_contain_text('4/4')
    # Interrupted replays must retain the earned seals.
    start(app, 'orchard')
    action('activity')
    app.locator('[data-fruit="0"]').click()
    action('leave')
    expect(app.locator('.fair-collection')).to_contain_text('4/4')
    action('album')
    expect(app.locator('dialog .fair-seal[data-earned=true]')).to_have_count(4)
    action('close')
    action('more')
    app.locator('.fair-detail summary').click()
    expect(app.locator('details .fair-sources a')).to_have_count(7)
    expect(app.locator('details a[href$="SOURCES.txt"]')).to_be_visible()
    action('close')
    action('sound')
    app.wait_for_function("testSound.every(s=>s.state==='suspended')")
    action('road')
    expect(app.locator('#village-world')).to_be_visible()
    expect(root).to_be_hidden()
    app.locator('.xk-toolbar [data-action=map]').click()
    expect(app.locator('[data-panel="map"]')).to_be_visible()
    page.keyboard.press('Escape')
    app.locator('.xk-toolbar [data-action=fair]').click()
    expect(root).to_be_visible()
    expect(app.locator('.fair-collection')).to_contain_text('4/4')
    assert app.evaluate('HubBeforeLeave()') is True
    if not paper:
        action('more')
        action('switch')
        expect(root).to_have_attribute('data-view','flat')
        action('more')
        action('switch')
        expect(root).to_have_attribute('data-view','three')
        expect(app.locator('.fair-collection')).to_contain_text('4/4')
    return {'indigo':query['indigo'][0],'png':len(image),'colors':detail,'stamps':4,'view':'paper' if paper else '3D'}

def tour(page, width, height, case):
    app=open_game(page)
    act=lambda what:target(app,what).click()
    act('more')
    act('atlas')
    sites=app.locator('.fair-atlas button')
    expect(sites.first).to_be_visible(timeout=22000)
    def check():
        boxes=[]
        for site in sites.all():
            check_box(site,width,height)
            b=site.bounding_box()
            for other in boxes:
                dx,dy=b['x']-other['x'],b['y']-other['y']
                assert dx>=other['width'] or dx<=-b['width'] or dy>=other['height'] or dy<=-b['height'],(b,other)
            boxes.append(b)
        return boxes
    assert len(check())==4
    capture(page,case+'-atlas')
    app.locator('.fair-atlas [data-place="market"]').click()
    expect(app.locator('#hometown')).to_have_attribute('data-scene','market')
    expect(target(app,'activity')).to_be_visible()
    act('more')
    act('atlas')
    expect(sites.first).to_be_visible()
    page.keyboard.press('Escape')
    expect(app.locator('#hometown')).to_have_attribute('data-scene','market')
    expect(app.locator('#hometown')).to_have_attribute('data-mode','look')
    act('more')
    act('atlas')
    app.locator('.fair-atlas [data-place="village"]').click()
    act('activity')
    app.locator('[data-motif="2"]').click()
    act('dye')
    with page.context.expect_page(timeout=20000) as launched:
        app.locator('dialog .fair-song').click()
    studio=launched.value
    stage=studio.get_by_role('region',name='Astra 万花琴',exact=True)
    expect(stage).to_be_visible(timeout=30000)
    expect(stage).to_have_attribute('data-source','indigo')
    expect(stage.locator('canvas[data-state=ready]').first).to_be_visible(timeout=30000)
    assert parse_qs(urlsplit(studio.url).query)=={'space':['play'],'demo':['astra'],'indigo':[str(0x96cc)]}
    notes=stage.get_by_role('group',name='八拍旋律').locator('button')
    expect(notes).to_have_count(8)
    stage.get_by_role('button',name='播放旋律',exact=True).click()
    expect(stage.get_by_role('button',name='停止',exact=True)).to_be_visible()
    capture(studio,case+'-astra')
    stage.get_by_role('button',name='停止',exact=True).click()
    stage.get_by_role('button',name='分享旋律').click()
    studio.wait_for_function("window.testCopy.length>0")
    shared=urlsplit(studio.evaluate('testCopy'))
    params=parse_qs(shared.query)
    assert set(params)=={'space','demo','lens','indigo'} and params['indigo']==[str(0x96cc)],params
    stage.get_by_role('button',name='返回',exact=True).click()
    expect(studio.locator('.astra-cover')).to_be_visible()
    assert 'lens' not in parse_qs(urlsplit(studio.url).query)
    assert 'indigo' not in parse_qs(urlsplit(studio.url).query)
    studio.close()
    page.bring_to_front()
    act('close')
    expect(app.locator('.fair-collection')).to_contain_text('1/4')
    return {'atlas':4,'session':'guest','stamp':0x96cc,'music':8,'back':'1/4'}


def loader(page):
    # A slow GLB must not steal the flower choices from an already active paper game.
    taken=[]
    page.route('**/fair/models/Cart.glb',lambda route:taken.append(route))
    app=open_game(page,direct=True,mode='flat')
    target(app,'activity').tap()
    app.locator('[data-motif="2"]').tap()
    page.wait_for_timeout(150)
    assert len(taken)==1, 'Model request never arrived'
    taken[0].abort()
    expect(app.locator('.fair-wait')).to_be_hidden()
    expect(app.locator('#hometown')).to_have_attribute('data-view','flat')
    expect(app.locator('[data-motif="2"]')).to_have_attribute('aria-pressed','true')
    target(app,'dye').tap()
    assert urlsplit(app.locator('.fair-song').get_attribute('href')).query.endswith('indigo='+str(0x96cc))
    target(app,'close').tap()
    page.unroute('**/fair/models/Cart.glb')
    target(app,'more').tap()
    target(app,'switch').tap()
    expect(app.locator('#hometown')).to_have_attribute('data-view','three',timeout=30000)
    expect(app.locator('.fair-collection')).to_contain_text('1/4')
    target(app,'sound').tap()
    page.wait_for_function("testSound[0]?.state==='running'")
    # Simulate the browser's visibility policy and observe what the game requests.
    app.evaluate("""window.hideTest=true;
        Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.hideTest});
        document.dispatchEvent(new Event('visibilitychange'))""")
    page.wait_for_function("testSound[0]?.state==='suspended'")
    page.wait_for_timeout(220)
    count=app.evaluate('window.frameCount')
    page.wait_for_timeout(360)
    assert count==app.evaluate('window.frameCount')
    app.evaluate("window.hideTest=false;document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_function("testSound[0]?.state==='running'")
    start(app,'orchard')
    target(app,'activity').tap()
    app.locator('[data-fruit="3"]').tap()
    app.locator('[data-three]').evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    expect(app.locator('#hometown')).to_have_attribute('data-view','flat')
    expect(app.locator('[data-fruit="3"]')).to_be_hidden()
    for i in [0,1,2,4]:app.locator(f'[data-fruit="{i}"]').tap()
    expect(app.locator('#fair-title')).to_contain_text('一篮红枣')
    capture(page,'lost-gl-after-stamp')
    target(app,'close').tap()
    expect(app.locator('.fair-collection')).to_contain_text('2/4')
    return {'duringLoad':'paper dye','retry':'3D','background':'suspended','contextLost':'paper harvest'}


def storage(page):
    host=urlsplit(base).hostname
    assert host in ['127.0.0.1','localhost'], 'Use a local server for account fixtures'
    cloud={'revision':0,'values':{}}
    puts=[]
    reject=[False]
    def handle(route):
        req=route.request
        assert req.headers['x-hub-user-id']=='test-fair'
        if req.method == 'PUT':
            body=req.post_data_json
            if reject[0]:
                cloud['revision']+=1
                reject[0]=False
            if body['expectedRevision']!=cloud['revision']:
                route.fulfill(status=409,json=cloud)
                return
            cloud['revision']+=1
            cloud['values']=body['values']
            puts.append(body)
        route.fulfill(json=cloud)
    page.route('**/api/hub/session',lambda r:r.fulfill(json={'authenticated':True,'userId':'test-fair','displayName':'体验'}))
    page.route('**/api/hub/state/'+MODULE,handle)
    app=open_game(page,True)
    def saved():
        assert app.evaluate("async()=>{HubBeforeLeave();await HubStorage.flush();return HubStorage.status.state}")=='saved'
        return json.loads(cloud['values'][KEY])
    target(app,'activity').click()
    app.locator('[data-motif="2"]').click()
    target(app,'dye').click()
    target(app,'close').click()
    target(app,'meet').click()
    app.locator('.meet-close').click()
    assert saved()['fair']['encounters']==0
    target(app,'meet').click()
    for i in [0,0,1,1]:
        app.locator('.meet-cups button').nth(i).press('Enter')
    expect(app.locator('.meet-go')).to_be_visible()
    assert saved()['fair']['encounters']==1
    app.locator('.meet-go').click()
    count=len(puts)
    target(app,'meet').click()
    for i in [0,0,1,1]:
        app.locator('.meet-cups button').nth(i).press('Enter')
    app.locator('.meet-go').click()
    assert saved()['fair']['encounters']==1 and len(puts)==count
    start(app,'orchard')
    target(app,'activity').click()
    app.locator('[data-fruit="4"]').click()
    stored=saved()
    assert stored['fair']['encounters']==1
    assert stored['fair']['picked']==16 and stored['fair']['print']==0x96cc
    page.reload(wait_until='domcontentloaded')
    enter_fair(app)
    expect(app.locator('#hometown')).to_have_attribute('data-scene','orchard')
    target(app,'activity').click()
    expect(app.locator('.picking em')).to_have_text('1 / 5')
    expect(app.locator('[data-fruit="4"]')).to_be_hidden()
    target(app,'leave').click()
    reject[0]=True
    target(app,'time').click()
    app.wait_for_function("HubStorage.status.state==='conflict'")
    expect(app.locator('.fair-notice')).to_contain_text('冲突')
    target(app,'more').click()
    target(app,'sync').click()
    expect(app.locator('[data-panel=pause]')).to_be_visible()
    expect(app.locator('[data-action=use-cloud]')).to_be_visible()
    app.locator('[data-action=keep-local]').click()
    app.wait_for_function("HubStorage.status.state==='saved'")
    assert saved()['fair']['night'] is True
    assert saved()['fair']['encounters']==1
    page.keyboard.press('Escape')
    app.locator('[data-action=fair]').click()
    expect(app.locator('#hometown')).to_have_attribute('data-night','true')
    old=stored.copy()
    del old['fair']
    cloud.update(revision=cloud['revision']+1,values={KEY:json.dumps(old)})
    page.reload(wait_until='domcontentloaded')
    enter_fair(app)
    expect(app.locator('.fair-collection')).to_contain_text('0/4')
    assert app.evaluate('HubBeforeLeave()')
    assert 'fair' not in json.loads(cloud['values'][KEY])
    num_puts=len(puts)
    cloud.update(revision=cloud['revision']+1,values={KEY:'broken'})
    page.reload(wait_until='domcontentloaded')
    expect(app.locator('[data-action=guest]')).to_be_visible()
    app.locator('[data-action=guest]').click()
    enter_fair(app)
    expect(app.locator('#hometown')).to_be_visible()
    target(app,'time').click()
    assert app.evaluate('HubBeforeLeave()')
    page.wait_for_timeout(930)
    assert num_puts==len(puts) and cloud['values'][KEY]=='broken'
    return {'partialHarvest':'1/5','account':'simulated','conflict':'kept local',
            'legacy':'intact','corrupt':'temporary play only','writes':num_puts}


def run(browser, case):
    width,height={'tour':(390,844),'tour-wide':(812,375),'tour-narrow':(320,640),'tour-desk':(1366,900),'touch':(390,844),'narrow':(320,640),'wide':(812,375),'desktop':(1366,900),
        'flat':(375,812),'storage':(390,844),'loader':(402,825)}[case]
    touch=case not in ['desktop','tour-desk']
    ctx=browser.new_context(viewport={'width':width,'height':height},device_scale_factor=1,
        is_mobile=touch,has_touch=touch,reduced_motion='reduce' if touch else 'no-preference',
        accept_downloads=True)
    ctx.add_init_script(instrument)
    page=ctx.new_page()
    page.set_default_timeout(15000)
    errors=[]
    page.on('pageerror', lambda e:errors.append(str(e)))
    try:
        if case.startswith('tour'): result=tour(page,width,height,case)
        elif case == 'loader': result=loader(page)
        elif case == 'storage': result=storage(page)
        else: result=gallery(page,width,height,case)
        assert not errors,errors
        print(case,width,height,result,flush=True)
        (out/(case+'.json')).write_text(json.dumps({'width':width,'height':height,
            'base':base,**result},ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    except Exception:
        capture(page,case+'-failed')
        print('failed',case,errors,flush=True)
        raise
    finally:ctx.close()


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader']+(['--use-angle=swiftshader'] if args.software else []))
        try:
            for case in args.cases:run(browser,case)
        finally:browser.close()
