"""Local Chrome only. Capture real product handoffs, with synthetic guest APIs and microphone disabled."""
import argparse
import re
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit

from playwright.sync_api import expect, sync_playwright

THEMES = ['classic','night-harbor','kinetic','cozy']
SIZES = {1440:900,390:844,320:680,812:375,920:620}
MODULE = 'xilizhuang-koutou'
SELECT = '.work-gallery:not([inert])'


def params(url):
    return dict(parse_qsl(urlsplit(url).query))


def button(root, name):
    return root.get_by_role('button', name=name, exact=True)


def context(browser, size, account):
    ctx = browser.new_context(viewport={'width':size,'height':SIZES[size]}, has_touch=size<900, is_mobile=size<900,
        locale='zh-CN', reduced_motion='reduce', accept_downloads=True, service_workers='block')
    ctx.add_init_script("""window.micRequests=0;
    if(navigator.mediaDevices) navigator.mediaDevices.getUserMedia=async()=>{
      window.micRequests++; throw new DOMException('disabled','NotAllowedError');
    };""")
    errors, apis = [], []
    ctx.on('weberror',lambda e:errors.append(str(e.error)[:150]))

    def guard(route):
        request = route.request
        url = urlsplit(request.url)
        if url.scheme in ('blob','data'):
            return route.continue_()
        if url.netloc == urlsplit(BASE).netloc and request.method in ('GET','HEAD'):
            if not url.path.startswith(('/api/','/auth/','/signin','/signout')):
                return route.continue_()
            apis.append(url.path)
            if url.path == '/api/hub/session':
                if account:
                    return route.fulfill(json={'authenticated':True,'userId':account['user'],'displayName':'本机样本'})
                return route.fulfill(json={'authenticated':False,'userId':None,'displayName':None})
            if account and url.path in ('/api/hub/state/hub-preferences','/api/hub/state/hub-workspace-calendar'):
                return route.fulfill(json={'revision':2,'values':{}})
            if account and url.path=='/api/hub/health':
                return route.fulfill(json={'ok':True})
            if url.path == '/api/hub/recommend':
                return route.fulfill(json={'enabled':False})
        errors.append((request.method,url.path))
        route.abort()

    ctx.route('**/*',guard)
    return ctx, errors, apis


def click(locator, size):
    if size<900:
        locator.tap()
    else:
        locator.click()


def gallery(ctx, theme, shared=True, work='astra'):
    page = ctx.new_page()
    page.set_default_timeout(15000)
    page.goto(BASE+f'/?space=portfolio&style={theme}&work={work}&external=do-not-copy'+
              ('&view=show' if shared else ''), wait_until='domcontentloaded')
    expect(page.locator(SELECT)).to_have_attribute('data-current-work',work,timeout=30000)
    return page


def shot(page, name):
    page.evaluate('document.fonts.ready')
    page.screenshot(path=OUT/(name+'.png'),animations='disabled')


def layout(page, label, work, size):
    page.evaluate('window.scrollTo(0,0)')
    if work=='astra':
        page.locator('canvas[data-ready=true]').first.wait_for()
    else:
        page.wait_for_function("Array.from(document.querySelectorAll('[data-work-preview] img')).every(image=>image.complete)")
    shot(page,label+'-'+work)
    root=page.locator(SELECT)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),label
    if work=='hometown':
        text=root.inner_text()
        assert text.count('5.32 公里')==1 and text.count('西李庄')==1 and text.count('口头镇')==1,text
        fly=root.get_by_role('link',name='飞览西李庄村到口头镇，在新窗口打开')
        expect(fly).to_have_text('飞览路线')
        assert params(fly.get_attribute('href'))['map']=='route'
    controls=root.locator('[data-enter]')
    expect(controls).to_have_count(1 if work=='hometown' else 2)
    for control in controls.all():
        pos=control.bounding_box()
        assert pos and pos['height']>=44 and pos['width']>=44,(label,work,pos)
        if size in (1440,390):
            assert pos['y']+pos['height']<=SIZES[size],(label,work,pos)
        control.scroll_into_view_if_needed()
        checks=control.evaluate("""b=>{
          const r=b.getBoundingClientRect(),css=getComputedStyle(b);
          const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
          return {click:b.contains(hit),fits:b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1,
            inside:r.left>=-.5&&r.right<=innerWidth+.5,font:parseFloat(css.fontSize)>=16}
        }""")
        assert all(checks.values()),(label,work,pos,checks)


def lens(page):
    return params(page.locator('[data-work-preview] a[href*="porcelain"]').get_attribute('href'))['lens']


def verify_return(page, work, theme, shared):
    expect(page.locator(SELECT)).to_have_attribute('data-current-work',work)
    query=params(page.url)
    assert (query['space'],query['work'],query['style'])==('portfolio',work,theme),query
    assert query.get('view')==('show' if shared else None),query
    assert not {'demo','app','map','lens'}.intersection(query),query


def music(page, theme, size, label, shared):
    preview=page.locator('[data-work-preview=astra]')
    preview.locator('canvas[data-ready=true]').first.wait_for()
    assert 'porcelain' in preview.locator('a').get_attribute('href')
    initial=lens(page)
    tuned=preview.locator('button[aria-label*=试听]')
    original=page.locator('[data-enter=box] circle').evaluate_all("dots=>dots.map(d=>d.getAttribute('cy'))")
    if size>=900:
        tuned.press('ArrowUp')
    else:
        tuned.tap(position={'x':93,'y':101})
    current=lens(page)
    assert current!=initial
    assert page.locator('[data-enter=box] circle').evaluate_all("dots=>dots.map(d=>d.getAttribute('cy'))")!=original
    open_box=button(page,'手摇八音盒')
    if size>=900:
        open_box.press('Enter')
    else:
        open_box.tap()
    studio=page.locator('section[aria-label="手摇八音盒"]:not([inert])')
    expect(studio).to_be_visible(timeout=30000)
    query=params(page.url)
    assert query==dict(space='play',demo='music-box',style=theme,lens=current),query
    sliders=studio.get_by_role('group',name='八拍旋律').locator('input')
    assert ''.join(sliders.evaluate_all('keys=>keys.map(k=>k.value)'))==current.split('.')[-1]
    handle=studio.get_by_role('button',name=re.compile('^摇动八音盒'))
    if size>=900:
        handle.press('ArrowRight')
    else:
        handle.tap()
    expect(studio.locator('[data-current=true]')).to_have_count(1)
    shot(page,label+'-machine')
    click(button(studio,'返回作品集'),size)
    verify_return(page,'astra',theme,shared)
    assert lens(page)==current
    hum=button(page,'哼成纸谱')
    dialog=page.get_by_role('dialog',name='哼成纸谱')
    click(hum,size)
    expect(dialog).to_be_visible()
    click(button(dialog,'关闭转谱'),size)
    expect(dialog).to_have_count(0)
    assert lens(page)==current
    click(hum,size)
    click(button(dialog,'试试合成示例'),size)
    expect(dialog.locator('[aria-label=待确认八拍] button')).to_have_count(8)
    assert page.evaluate('window.micRequests')==0
    shot(page,label+'-hum')
    click(button(dialog,'装入纸谱'),size)
    expect(studio).to_be_visible()
    converted=params(page.url)['lens']
    assert converted!=current
    assert ''.join(sliders.evaluate_all('keys=>keys.map(k=>k.value)'))==converted.split('.')[-1]
    page.go_back()
    verify_return(page,'astra',theme,shared)
    assert lens(page)==converted
    click(button(page,'打开万花琴'),size)
    instrument=page.locator('section[aria-label="Astra 万花琴"]')
    expect(instrument).to_be_visible()
    assert params(page.url)['lens']==converted
    click(button(instrument,'返回'),size)
    verify_return(page,'astra',theme,shared)
    assert lens(page)==converted
    return converted


def ride(page, theme, size, label, shared):
    click(page.locator('[data-work="hometown"]'),size)
    night=button(page,'村庄夜景')
    click(night,size)
    expect(night).to_have_attribute('aria-pressed','true')
    compare=page.locator('[data-work-preview] a[href*="compare.html"]')
    expect(compare).to_be_visible()
    expect(page.locator('[data-work-preview] a[href*="map=route"]')).to_be_visible()
    expect(button(page,'进村逛一逛')).to_be_enabled()
    click(page.locator('[data-enter=ride]'),size)
    frame=page.frame_locator('iframe[data-module="'+MODULE+'"]')
    root=frame.locator('#ride')
    expect(root).to_have_attribute('data-state','choose',timeout=45000)
    assert root.get_attribute('data-view') in ('three','paper')
    assert params(page.url)['map']=='ride' and params(page.url)['app']==MODULE
    assert params(page.locator('iframe[data-module]').get_attribute('src'))=={'map':'ride'}
    before=int(root.get_attribute('data-metres'))
    click(frame.locator('[data-ride=left]:visible').first,size)
    expect(root).to_have_attribute('data-collected','1',timeout=30000)
    after=int(root.get_attribute('data-metres'))
    assert after>before,(before,after)
    shot(page,label+'-riding')
    print(' ',root.get_attribute('data-view'),before,after,flush=True)
    if theme=='classic' and size==1440:
        instance=root.evaluate('()=>performance.timeOrigin')
        page.locator('.hub-game-bar [aria-controls=hub-module-tools]').click()
        button(page.locator('.hub-module-controls'),'外观与账号').click()
        for style in ('night-harbor','kinetic','cozy','classic'):
            page.locator('.hub-theme-option button:has(.preview-'+style+')').click()
            expect(page.locator('html')).to_have_attribute('data-theme',style)
            assert root.evaluate('()=>performance.timeOrigin')==instance
            assert int(root.get_attribute('data-metres'))==after
        button(page,'关闭外观设置').click()
        page.locator('.hub-module-tools-heading button').click()
    click(page.locator('.hub-game-back'),size)
    verify_return(page,'hometown',theme,shared)
    expect(night).to_have_attribute('aria-pressed','true')


def take(page, target, size, name):
    with page.expect_download() as receipt:
        click(target,size)
    path=OUT/(name+'.html')
    receipt.value.save_as(path)
    assert 'do-not-copy' not in path.read_text('utf8')
    return path.resolve().as_uri()


def offline(browser, page, theme, size, label):
    instrument='https://dingkang.vercel.app/?space=play&demo=music-box'
    ride_link='https://dingkang.vercel.app/?app='+MODULE+'&map=ride'
    page.locator('canvas[data-ready=true]').first.wait_for()
    page.locator('[data-work-preview] button[aria-label*=试听]').press('ArrowUp')
    tune=lens(page)
    note='我的要求 <img src="mock"> & 线下'
    files={}
    for work in ('astra','hometown'):
        if work=='hometown':
            click(page.locator('[data-work="hometown"]'),size)
            click(button(page,'村庄夜景'),size)
        files[work]=take(page,page.locator(f'[data-take={work}]'),size,label+'-'+work)
        click(button(page,'产品方案'),size)
        dialog=page.get_by_role('dialog')
        dialog.locator('textarea').fill(note)
        files[work+'-brief']=take(page,button(dialog,'下载方案'),size,label+'-'+work+'-brief')
        click(button(dialog,'关闭产品方案'),size)

    ctx=browser.new_context(offline=True,viewport={'width':size,'height':SIZES[size]},
        has_touch=size<900,is_mobile=size<900,accept_downloads=True,reduced_motion='reduce')
    issues=[]
    local=ctx.new_page()
    local.on('pageerror',lambda error:issues.append(str(error)))
    local.on('request',lambda req:issues.append(req.url) if req.url.startswith('http') else None)
    try:
        local.goto(files['astra'])
        keys=local.locator('.strings button')
        expect(keys).to_have_count(8)
        assert ''.join(keys.evaluate_all('items=>items.map(el=>el.dataset.note)'))==tune.split('.')[-1]
        click(keys.first,size)
        expect(keys.first).not_to_have_attribute('data-note',tune.split('.')[-1][0])
        click(local.locator('#about'),size)
        sheet=local.locator('dialog a[href]')
        expect(sheet).to_be_visible()
        expect(sheet).to_have_attribute('href',instrument+'&lens='+tune)
        shot(local,label+'-offline-box')
        local.goto(files['hometown'])
        expect(local.locator('#night')).to_be_checked()
        click(local.locator('label[for=night]'),size)
        expect(local.locator('figure img').last).to_have_css('opacity','0')
        for term in ('5.32 公里','2026-12-01','不可用于导航','OpenStreetMap','ODbL 1.0','GeoNames','CC BY 4.0'):
            expect(local.locator('body')).to_contain_text(term)
        links=local.locator('a[href^="https"]').evaluate_all('items=>items.map(el=>el.href)')
        assert links==[ride_link,'https://dingkang.vercel.app/apps/'+MODULE+'/compare.html',
                      'https://dingkang.vercel.app/downloads/xingtang.zip'],links
        expect(local.locator('a[download]')).to_have_count(2)
        for name in ('route.kml','atlas.kmz'):
            with local.expect_download() as receipt:
                click(local.locator('a[download$="'+Path(name).suffix+'"]'),size)
            assert receipt.value.path().read_bytes()==Path('public/apps/'+MODULE+'/data/'+name).read_bytes()
        shot(local,label+'-offline-map')
        for work,href in [('astra',instrument),('hometown',ride_link)]:
            local.goto(files[work+'-brief'])
            expect(local.locator('body')).to_contain_text(note)
            assert local.locator('footer img').evaluate('img=>img.naturalWidth')==360
            expect(local.locator('footer a')).to_have_attribute('href',
                BASE+'/?space=portfolio&view=show&work='+work+'&style='+theme)
            expect(local.locator('section a')).to_have_attribute('href',href)
            assert local.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert not issues,issues
    finally:
        ctx.close()


def identity(page, account, size):
    preview=page.locator('[data-work-preview=astra]')
    preview.locator('canvas[data-ready=true]').first.wait_for()
    expect(button(page,'哼成纸谱')).to_be_enabled()
    starting=lens(page)
    preview.locator('button[aria-label*=试听]').press('ArrowUp')
    assert lens(page)!=starting
    click(button(page,'哼成纸谱'),size)
    dialog=page.get_by_role('dialog')
    click(button(dialog,'试试合成示例'),size)
    expect(dialog.locator('[aria-label=待确认八拍] button')).to_have_count(8)
    account['user']='synthetic-B'
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(dialog).to_have_count(0)
    expect(button(page,'哼成纸谱')).to_be_enabled()
    assert lens(page)==starting
    click(button(page,'哼成纸谱'),size)
    expect(button(dialog,'试试合成示例')).to_be_visible()
    expect(dialog.locator('[aria-label=待确认八拍] button')).to_have_count(0)
    click(button(dialog,'关闭转谱'),size)
    click(button(page,'产品方案'),size)
    dialog.locator('textarea').fill('synthetic-note-B')
    account.clear()
    page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(dialog).to_have_count(0)
    expect(button(page,'哼成纸谱')).to_be_enabled()
    click(button(page,'产品方案'),size)
    expect(dialog.locator('textarea')).to_have_value('')


def visit(browser, theme, size, area):
    label=theme+'-'+str(size)
    account={'user':'synthetic-A'} if area=='identity' else {}
    ctx,errors,apis=context(browser,size,account)
    page=gallery(ctx,theme,area not in ('internal','identity'))
    try:
        if area=='layout':
            layout(page,label,'astra',size)
            click(page.locator('[data-work="hometown"]'),size)
            layout(page,label,'hometown',size)
            assert not apis,apis
        elif area=='music':
            music(page,theme,size,label,True)
        elif area=='ride':
            ride(page,theme,size,label,True)
        elif area=='recovery':
            page.locator('canvas[data-ready=true]').first.wait_for()
            original=lens(page)
            page.route('**/components/MusicBoxHum.tsx*',lambda route:route.abort(),times=1)
            click(button(page,'哼成纸谱'),size)
            retry=button(page,'重试转谱')
            expect(retry).to_be_visible()
            assert lens(page)==original and page.evaluate('window.micRequests')==0
            click(retry,size)
            dialog=page.get_by_role('dialog',name='哼成纸谱')
            expect(dialog).to_be_visible()
            click(button(dialog,'开始录音'),size)
            expect(dialog).to_contain_text('没有获得麦克风')
            assert page.evaluate('window.micRequests')==1
            click(button(dialog,'试试合成示例'),size)
            expect(dialog.locator('[aria-label=待确认八拍] button')).to_have_count(8)
            click(button(dialog,'关闭转谱'),size)
            assert lens(page)==original and not apis
        elif area=='offline':
            offline(browser,page,theme,size,label)
            assert not apis,apis
        elif area=='identity':
            identity(page,account,size)
        elif area=='internal':
            tune=music(page,theme,size,label+'-internal',False)
            ride(page,theme,size,label+'-internal',False)
            click(page.locator('[data-work="astra"]'),size)
            assert lens(page)==tune
            page.goto(BASE+'/?space=play&demo=music-box')
            studio=page.locator('section[aria-label="手摇八音盒"]:not([inert])')
            click(button(studio,'返回游戏与 Demo'),size)
            expect(studio).to_have_count(0)
            assert params(page.url).get('space')=='play' and 'demo' not in params(page.url)
        else:
            raise ValueError(area)
        assert not errors,errors
        assert page.evaluate('window.micRequests')==(1 if area=='recovery' else 0)
        print('PASS',area,label,flush=True)
    except Exception:
        print('FAIL',area,label,errors,apis,flush=True)
        shot(page,'failure-'+area+'-'+label)
        raise
    finally:
        ctx.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:49314')
    parser.add_argument('--out',type=Path,default=Path('outputs/v8/tools/route-entry'))
    parser.add_argument('--area',choices=['layout','music','ride','internal','offline','recovery','identity'],default='layout')
    parser.add_argument('--themes',choices=THEMES,nargs='+',default=THEMES)
    parser.add_argument('--sizes',choices=list(SIZES),type=int,nargs='+')
    args=parser.parse_args()
    BASE,OUT=args.base.rstrip('/'),args.out
    assert urlsplit(BASE).hostname in ['127.0.0.1','localhost']
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        chrome=pw.chromium.launch(channel='chrome', args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        print('Chrome',chrome.version,flush=True)
        for width in args.sizes or (list(SIZES) if args.area=='layout' else [1440,390]):
            for style in args.themes:
                visit(chrome,style,width,args.area)
        chrome.close()
