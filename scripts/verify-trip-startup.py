"""Chrome journey startup with independently controlled parent and frame session replies (local only)."""
import argparse
import json
import time
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

APP = 'xilizhuang-koutou'
PATH = '/api/hub/state/'+APP
MODES = ['race','unavailable','offline','retry','member','state-unavailable','direct','known-guest','bare','index']
SIZES = {320:660,390:844,844:390,1440:880}

def run(browser,args,case,width):
    tag=f'{case}-{width}'
    signed=case in ('member','state-unavailable')
    direct={'direct':'/','bare':'','index':'/index.html'}
    report={'width':width,'case':case,'errors':[],'requests':[]}
    touch=width<900
    ctx=browser.new_context(viewport={'width':width,'height':SIZES[width]},is_mobile=touch,has_touch=touch,
                            service_workers='block',locale='zh-CN',reduced_motion='reduce')
    page=ctx.new_page()
    page.set_default_timeout(23000)
    page.on('pageerror',lambda e:report['errors'].append(str(e)[:220]))
    page.on('response',lambda r:report['errors'].append([r.status,urlsplit(r.url).path])
            if r.status>=400 and not urlsplit(r.url).path.startswith('/api/') else None)
    page.on('requestfailed',lambda r:report.setdefault('failed',[]).append(urlsplit(r.url).path))
    pending=[]
    healthy=case in ('member','state-unavailable','known-guest')
    failed_read=case=='state-unavailable'
    def action_start():
        return round(time.monotonic()-started,3)
    def api(route):
        req=route.request
        url=urlsplit(req.url)
        assert url.netloc==urlsplit(args.base).netloc
        if not url.path.startswith('/api/'):
            return route.continue_()
        frame=req.frame!=page.main_frame
        report['requests'].append([url.path,req.method,frame])
        if req.method!='GET':
            return route.abort()
        if url.path=='/api/hub/session':
            if frame:
                report['frameProbe']=action_start()
            if not healthy:
                if case=='offline' or (case=='race' and frame):
                    pending.append(route)
                    return
                if case!='race':
                    return route.fulfill(status=503,json={'error':'fixture'})
            return route.fulfill(json={'authenticated':signed,'userId':'member-test' if signed else None},
                                 headers={'Cache-Control':'no-store'})
        if url.path=='/api/hub/health':
            return route.fulfill(json={'ok':True})
        if url.path==PATH and (failed_read or req.headers.get('x-hub-user-id')!='member-test'):
            return route.fulfill(status=503,json={'error':'fixture'})
        if signed and url.path.startswith('/api/hub/state/'):
            return route.fulfill(json={'revision':6,'values':{},'updatedAt':None})
        return route.fulfill(status=403,json={'error':'unexpected'})
    ctx.route('**/*',api)
    def activate(node):
        node.tap() if touch else node.click()
    def shot(suffix):
        page.screenshot(path=args.out/(tag+'-'+suffix+'.jpg'),quality=90)
    started=time.monotonic()
    try:
        addr=('/apps/'+APP+direct[case]+'?map=flight' if case in direct else '/?app='+APP+'&map=flight&style=cozy')
        if case=='known-guest':
            page.goto(args.base+'/?space=play&style=cozy',wait_until='domcontentloaded')
            activate(page.get_by_role('button',name='沿路飞览',exact=True))
        else:
            page.goto(args.base+addr,wait_until='domcontentloaded')
        frame=page if case in direct else page.frame_locator('iframe[data-module="'+APP+'"]')
        root=frame.locator('html')
        preview=frame.get_by_role('button',name='先试玩',exact=True)
        if case in direct or case in ('unavailable','offline','retry','state-unavailable'):
            expect(frame.get_by_role('button',name='重新连接',exact=True)).to_be_visible(timeout=22000)
            assert root.evaluate('e=>e.scrollWidth<=innerWidth+1')
            expect(page.locator('.hub-frame-loading')).to_have_count(0)
            expect(frame.get_by_role('button',name='重新连接',exact=True)).to_be_in_viewport(ratio=1)
            shot('error')
            if case=='state-unavailable':
                expect(preview).to_have_count(0)
                assert root.evaluate('()=>HubStorage.userId')=='member-test'
                failed_read=False
                activate(frame.get_by_role('button',name='重新连接',exact=True))
            elif case=='retry':
                healthy=True
                activate(frame.get_by_role('button',name='重新连接',exact=True))
            else:
                expect(preview).to_be_in_viewport(ratio=1)
                expect(frame.locator('.xk-arrival')).to_contain_text('不保存')
                activate(preview)
        if case=='known-guest':
            expect(page.locator('iframe[data-trip-visitor="true"]')).to_have_count(1)
        table=frame.locator('.cr-table')
        expect(table).to_have_attribute('data-mode','flight',timeout=18000)
        expect(table.locator('.cr-busy')).to_be_hidden(timeout=30000)
        report['elapsed']=action_start()
        if case=='race':
            assert report['elapsed']-report.get('frameProbe',report['elapsed'])<11,report
        shot('flight')
        activate(table.locator('[data-cr=sandbox]').first)
        expect(table).to_have_attribute('data-mode','sandbox')
        expect(preview).to_have_count(0)
        storage=root.evaluate("""()=>({user:HubStorage.userId,untouched:HubStorage.canLeaveWithoutSaving,
           status:HubStorage.status.state,revision:HubStorage.status.revision})""")
        report['storage']=storage
        if signed:
            assert storage['user']=='member-test' and storage['revision']==6 and not storage['untouched']
        else:
            assert storage['user'] is None and storage['untouched']
            assert root.evaluate("""()=>{try{localStorage.getItem('test');return false}
                catch(e){return e.name==='InvalidStateError'}}""")
        if case in direct:
            parsed=urlsplit(page.url)
            assert parsed.path in ('/apps/'+APP+'/','/apps/'+APP+'/index.html') and parsed.query=='map=sandbox',parsed
            healthy=True
            page.reload(wait_until='domcontentloaded')
            expect(table).to_have_attribute('data-mode','sandbox',timeout=25000)
        else:
            activate(page.locator('button.hub-game-back'))
            expect(page.locator('iframe[data-module="'+APP+'"]')).to_have_count(0)
        calls=report['requests']
        assert not report['errors'] and all(method=='GET' for _,method,_ in calls),report
        if case=='known-guest':
            assert 'frameProbe' not in report,calls
        assert len([path for path,_,_ in calls if path==PATH])==int(signed)+int(case=='state-unavailable'),calls
        if not signed:
            assert not [path for path,_,_ in calls if path.startswith('/api/hub/state/')],calls
        report['passed']=True
        print('PASS',tag,report.get('elapsed',''),len(calls),'requests',flush=True)
    except Exception as exc:
        report['issue']=str(exc)[:400]
        shot('failed')
        print('FAIL',tag,report['issue'][:160],flush=True)
    finally:
        (args.out/(tag+'.json')).write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf8')
        for route in pending:
            route.abort()
        ctx.close()
    return report.get('passed',False)

def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--base',required=True)
    cli.add_argument('--out',type=Path,required=True)
    cli.add_argument('--widths',type=int,nargs='+',choices=list(SIZES),default=[390,1440])
    cli.add_argument('--cases',nargs='+',choices=MODES,default=MODES)
    args=cli.parse_args()
    args.base=args.base.rstrip('/')
    assert urlsplit(args.base).hostname in ('localhost','127.0.0.1')
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        try:
            results=[run(browser,args,case,w) for case in args.cases for w in args.widths]
            assert all(results),results
        finally:
            browser.close()

if __name__=='__main__':
    main()
