"""Measure the 3D bike route on a cold, high-latency connection without touching a real identity."""
import argparse
import json
import statistics
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

PATH = '/apps/xilizhuang-koutou/index.html'
ROUTE = '?map=ride'
DATA = ['terrain.bin','cover.png','footprints.json','footprints-extra.json']


def visit(browser, base, query, hold):
    context = browser.new_context(viewport={'width':390,'height':844}, has_touch=True,
                                  reduced_motion='reduce', is_mobile=True)
    page = context.new_page()
    cdp = context.new_cdp_session(page)
    cdp.send('Network.enable')
    cdp.send('Network.emulateNetworkConditions', {
        'offline':False, 'latency':140, 'downloadThroughput':2_000_000, 'uploadThroughput':600_000})
    errors, pending = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    if hold:
        page.route('**/api/hub/session*', lambda route: pending.append(route))
    try:
        page.goto(base+PATH+query,wait_until='domcontentloaded')
        early = None
        if hold:
            page.wait_for_function("""() => performance.getEntriesByType('resource')
              .some(r=>r.name.endsWith('roads.json'))""")
            assert pending, 'Expected a blocked guest session'
            # Observe downloads for a full second with no session response.
            page.wait_for_timeout(1000)
            early=page.evaluate("""() => ({
                models:performance.getEntriesByType('resource').filter(r=>r.name.endsWith('.glb')).length,
                view:document.querySelector('#ride').dataset.view || null,
                ready:document.documentElement.dataset.gameReady || null
            })""")
            for r in pending:
                r.fulfill(json={'authenticated':False,'userId':None})
        if query==ROUTE:
            root=page.locator('#ride')
            expect(root).to_have_attribute('data-state','choose',timeout=30000)
            assert root.get_attribute('data-view')=='three'
        else:
            expect(page.locator('#geo')).to_have_attribute('data-view','three',timeout=30000)
        elapsed, rows = page.evaluate("""() => [Math.round(performance.now()),
            performance.getEntriesByType('resource').map(r=>[
              new URL(r.name).pathname, r.initiatorType, Math.round(r.startTime), Math.round(r.responseEnd),
              r.transferSize])]""")
        assert not errors,errors
        return {'ms':elapsed,'early':early,'rows':rows}
    finally:
        context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('output',type=Path)
    parser.add_argument('--sample',action='store_true',help='Collect timing only, including a pre-change baseline')
    parser.add_argument('--repeat',type=int,default=3)
    args=parser.parse_args()
    if urlsplit(args.base).hostname not in ('127.0.0.1','localhost'):
        parser.error('Use the local guest server for fixed timing')
    with sync_playwright() as driver:
        browser=driver.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        visits=[visit(browser,args.base,ROUTE,False) for _ in range(args.repeat)]
        held=visit(browser,args.base,ROUTE,True)
        other=visit(browser,args.base,'?map=route',False)
        browser.close()
    times=[v['ms'] for v in visits]
    record={'visits':visits,'median':statistics.median(times),'held':held,'map':other}
    args.output.parent.mkdir(parents=True,exist_ok=True)
    args.output.write_text(json.dumps(record,indent=2),encoding='utf8')
    print(times,record['median'],held['early'])
    if args.sample:
        return
    for visit_ in visits+[held]:
        resources=visit_['rows']
        models=[r[0] for r in resources if r[0].endswith('.glb')]
        assert len(models)==len(set(models))==11, models
        for name in DATA:
            assert sum(r[0].endswith('/'+name) for r in resources)==1,(name,resources)
    assert held['early']=={'models':11,'view':None,'ready':None},held['early']
    assert not any('/ride/scene.mjs' in r[0] or r[0].endswith('.glb') for r in other['rows'])


if __name__=='__main__':
    main()
