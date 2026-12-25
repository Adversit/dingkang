"""Check public studios with a pending session, no real login or backend writes."""
import argparse
import asyncio
import json
import re
from pathlib import Path
from time import monotonic
from urllib.parse import parse_qs, urlsplit

from playwright.async_api import async_playwright

PUBLIC = ('music-box', 'astra', 'porcelain', 'bloom', 'tide')
NAV = 'nav[aria-label="创作与解谜"]'
COVERS = NAV + ' button'
ACCOUNT = '.hub-account-trigger'
THEMES = '.hub-topbar .hub-theme-pill button'
HALL = '/?space=play&style='
RETURN = re.compile('^(返回(游戏与 Demo)?|游戏与 Demo)$')
DIRECT = '&demo=music-box&lens=1.0.57.43.97.02344310'

async def static(browser,base):
    context=await browser.new_context(java_script_enabled=False)
    try:
        page=await context.new_page()
        await page.goto(base+HALL+'night-harbor',wait_until='domcontentloaded',timeout=40000)
        items=page.locator(COVERS)
        await items.first.wait_for(state='attached')
        assert await items.count()==6
        assert await page.locator(COVERS+':disabled').count()==6
        return {'disabled_without_js':6}
    finally:
        await context.close()

async def focused(page,selector):
    await page.wait_for_function("""selector=>{
      const el=document.activeElement;
      if (!el.matches(selector)||el.closest('[inert]')) return false;
      const box=el.getBoundingClientRect();
      return box.top>=0 && box.top<innerHeight && box.bottom>0 &&
             document.documentElement.scrollWidth<=innerWidth+1;
    }""",arg=selector)

async def locks(page):
    controls=await page.locator(COVERS).evaluate_all(
        'buttons=>buttons.filter(b=>!b.disabled).map(b=>b.className)')
    assert controls == [key+'-cover' for key in PUBLIC],controls
    assert await page.locator('.lantern-cover').is_disabled()
    for selector,count in [
        ('[data-game] button',15),(THEMES,4),(ACCOUNT,1),('.hub-motion-trigger',1),
    ]:
        buttons=page.locator(selector)
        assert await buttons.count()==count,(selector,await buttons.count())
        assert await buttons.evaluate_all('items=>items.every(b=>b.disabled)'),selector
    assert await page.get_by_role('button',name='只看收藏').is_disabled()

async def play(browser,base,out,mode,width,theme):
    direct=mode=='direct'
    mobile=width<600
    signed=mode=='identity'
    tag=f'{mode}-{width}-{theme}'
    context=await browser.new_context(
        viewport={'width':width,'height':844 if mobile else 900},has_touch=mobile,is_mobile=mobile,
        service_workers='block',reduced_motion='reduce')
    page=await context.new_page()
    page.set_default_timeout(15000)
    gate,started=asyncio.Event(),asyncio.Event()
    preferences=asyncio.Event()
    calls,errors=[],[]
    result={'mode':mode,'width':width,'theme':theme,'apis':calls}
    owner='fixture-one'
    t0=monotonic()

    def at():
        return round(monotonic()-t0,3)
    async def session(route):
        if not started.is_set():
            result['session_started']=at()
        started.set()
        await gate.wait()
        if mode=='error':
            await route.fulfill(status=503,json={'error':'unavailable'})
        else:
            data={'authenticated':False}
            if signed:
                data={'authenticated':True,'userId':owner,'displayName':owner}
            await route.fulfill(json=data)
    async def fixture(route):
        # The identity-change path is fully mocked. All other paths stall only /session.
        request=route.request
        path=urlsplit(request.url).path
        if path=='/api/hub/session':
            return await session(route)
        if request.method!='GET':
            errors.append('unexpected write: '+path)
            return await route.abort()
        if path.startswith('/api/hub/state/') or path=='/api/hub/health':
            if request.headers.get('x-hub-user-id')!=owner:
                errors.append('wrong simulated owner: '+path)
        if path=='/api/hub/state/hub-workspace-calendar':
            return await route.fulfill(json={'values':{},'revision':0})
        if path=='/api/hub/state/hub-preferences':
            await preferences.wait()
            return await route.fulfill(json={'values':{'appearance':'{"theme":"cozy","motion":false}'},'revision':5})
        if path=='/api/hub/health':
            return await route.fulfill(json={'ok':True})
        if path=='/api/hub/recommend':
            return await route.fulfill(json={'enabled':False})
        errors.append('unexpected account request: '+path)
        await route.fulfill(status=404,json={})
    if signed:
        await context.route('**/api/**',fixture)
    else:
        await context.route('**/api/hub/session',session)
    page.on('pageerror',lambda e:errors.append(str(e)[:200]))
    page.on('console',lambda m:errors.append(m.text[:250]) if re.search(r'hydrat|did not match',m.text,re.I) and m.type=='error' else None)
    page.on('request',lambda r:calls.append([r.method,urlsplit(r.url).path]) if '/api/' in r.url else None)

    async def enter(key):
        button=page.locator(NAV+' .'+key+'-cover')
        if mobile: await button.tap()
        else: await button.press('Enter')
        await focused(page,'section h1')
        assert parse_qs(urlsplit(page.url).query)['demo']==[key]
    async def leave(key,history=False):
        if history:
            await page.go_back(wait_until='domcontentloaded')
        else:
            button=page.get_by_role('button',name=RETURN).last
            if mobile:await button.tap()
            else:await button.press('Enter')
        await focused(page,NAV+' .'+key+'-cover')
        assert 'demo' not in parse_qs(urlsplit(page.url).query)
    try:
        await page.goto(base+HALL+theme+(DIRECT if direct else ''),wait_until='commit',timeout=40000)
        result['committed']=at()
        await asyncio.wait_for(started.wait(),timeout=25)
        if not direct:
            await page.locator('.music-box-cover:enabled').wait_for()
            result['usable']=at()
            await locks(page)
            if mode=='all':
                await page.locator(NAV).screenshot(path=out/(tag+'-covers.png'))
                for index,key in enumerate(PUBLIC):
                    await enter(key)
                    if not index:result['first_studio']=at()
                    await leave(key,index%2==1)
                    await locks(page)
                result['opened_and_returned']=list(PUBLIC)
            await enter('music-box')
        else:
            await focused(page,'section h1')
            result['usable']=at()
        note=page.get_by_role('slider',name='第 1 拍',exact=True)
        old=int(await note.input_value())
        await note.press('ArrowRight' if old<7 else 'ArrowLeft')
        edited=await note.input_value()
        assert old!=int(edited)
        lens=parse_qs(urlsplit(page.url).query)['lens']
        if direct: assert lens==['1.0.57.43.97.12344310']
        await note.evaluate('node=>{window.firstSlider=node}')
        assert await page.locator(ACCOUNT).is_disabled()
        assert await page.locator(THEMES+':enabled').count()==0
        assert all(call==['GET','/api/hub/session'] for call in calls)
        result['edited_before_response']=at()
        if mode=='all':
            await page.screenshot(path=out/(tag+'-editing.png'))
        result['released']=at()
        gate.set()
        if signed:
            await page.wait_for_function("()=>document.querySelector('.hub-account-trigger').innerText.includes('fixture-one')")
            assert await page.locator(ACCOUNT).is_disabled()
            assert await note.input_value()==edited
            preferences.set()
        await page.locator(ACCOUNT+':enabled').wait_for(state='attached')
        result['account_ready']=at()
        if mode=='error':
            await page.get_by_role('button',name='重新连接',exact=True).first.wait_for()
        assert await note.evaluate('node=>node===window.firstSlider')
        assert await note.input_value()==edited
        assert parse_qs(urlsplit(page.url).query)['lens']==lens
        if mode=='direct':
            await page.locator(THEMES+'[aria-checked="true"]').first.press('ArrowRight')
            address=parse_qs(urlsplit(page.url).query)
            assert address['style']!=[theme] and address['lens']==lens
            assert await note.evaluate('node=>node===window.firstSlider')
            assert await note.input_value()==edited
            result['theme_after_edit']=address['style'][0]
        await leave('music-box')
        assert await page.locator(COVERS+':enabled').count()==6
        if signed:
            await enter('bloom')
            await page.get_by_role('button',name='做请柬').click()
            title=page.get_by_placeholder('例如 星光音乐会')
            await title.fill('切换身份前的模拟草稿')
            await title.evaluate('node=>{window.oldDraft=node}')
            owner='fixture-two'
            await page.evaluate("""()=>{
              const channel=new BroadcastChannel('hub:session');
              channel.postMessage('verify');channel.close();
            }""")
            await page.wait_for_function("()=>document.querySelector('.hub-account-trigger').innerText.includes('fixture-two')")
            await page.locator(ACCOUNT+':enabled').wait_for(state='attached')
            assert await page.evaluate('!window.oldDraft.isConnected')
            await page.get_by_role('button',name='做请柬').click()
            assert await title.input_value()!='切换身份前的模拟草稿'
            result['identity_reset']=True
        else:
            assert all(call==['GET','/api/hub/session'] for call in calls),calls
        assert await page.evaluate("localStorage.getItem('dingkang.lantern.v1')===null")
        assert not errors,errors
        print(tag,result,flush=True)
        return result
    except Exception:
        print('FAILED',tag,errors,page.url,calls,flush=True)
        await page.screenshot(path=out/(tag+'-failed.png'))
        raise
    finally:
        gate.set()
        preferences.set()
        await context.close()

async def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('base',nargs='?',default='http://127.0.0.1:49331')
    cli.add_argument('--out',type=Path,default=Path('outputs/v8/public-first'))
    options=cli.parse_args()
    base=options.base.rstrip('/')
    if urlsplit(base).hostname not in ('localhost','127.0.0.1'):
        cli.error('Only run this fixture on the local guest server.')
    out=options.out
    out.mkdir(parents=True,exist_ok=True)
    async with async_playwright() as pw:
        browser=await pw.chromium.launch(channel='chrome',headless=True,args=['--no-proxy-server'])
        try:
            report={'chrome':browser.version,'ssr':await static(browser,base),'cases':[]}
            for mode,w,theme in [('all',390,'night-harbor'),('identity',1366,'night-harbor'),
                                 ('error',320,'cozy'),('direct',1366,'classic'),('all',1366,'kinetic')]:
                report['cases'].append(await play(browser,base,out,mode,w,theme))
            (out/'report.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf8')
        finally:
            await browser.close()

if __name__=='__main__':
    asyncio.run(main())
