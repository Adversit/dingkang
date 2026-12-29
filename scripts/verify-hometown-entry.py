"""Measure the iframe's cold startup separately from account and parent page latency."""
from argparse import ArgumentParser
import json
from pathlib import Path
from urllib.parse import urlsplit

from hometown_checks import enter_fair
from playwright.sync_api import sync_playwright, expect


def visit(browser, base, place, latency, out, index):
    page = browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True)
    failures = []
    page.on('pageerror',lambda e:failures.append(str(e)))
    session = page.context.new_cdp_session(page)
    session.send('Network.enable')
    session.send('Network.setCacheDisabled',{'cacheDisabled':True})
    session.send('Network.emulateNetworkConditions',dict(
        offline=False,latency=latency,downloadThroughput=2_500_000,uploadThroughput=1_250_000))
    url = base + '/apps/xilizhuang-koutou/' + ('' if place in ('fair','adventure') else '?map='+place)
    page.goto(url,wait_until='commit')
    expect(page.locator('html')).to_have_attribute('data-game-ready','true',timeout=40000)
    ready = round(page.evaluate('performance.now()'))
    if place=='fair':
        enter_fair(page)
    stage = {'fair':'#hometown','adventure':'#bell'}.get(place,'#geo')
    expect(page.locator(stage)).to_have_attribute('data-view','three',timeout=40000)
    expect(page.locator(stage)).to_be_visible()
    if place=='fair':
        expect(page.locator('.fair-wait')).to_be_hidden()
    page.evaluate('()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)))')
    elapsed = round(page.evaluate('performance.now()'))
    files = page.evaluate("""()=>performance.getEntriesByType('resource').map(i=>({
      file:new URL(i.name).pathname.split('/').at(-1),start:Math.round(i.startTime),
      end:Math.round(i.responseEnd),size:i.transferSize,via:i.initiatorType
    }))""")
    record = dict(ready=ready,three=elapsed,case=place,latency=latency,resources=files,failures=failures)
    (out/f'{place}-{index}.json').write_text(json.dumps(record,indent=2),encoding='utf8')
    names = [r['file'] for r in files]
    print(place, index, 'ready',ready,'3D',elapsed,'ms',len(names),'requests',flush=True)
    assert not failures, failures
    for name in ('three.core.js','three.module.js','game.mjs','roads.json','scene.mjs'):
        assert names.count(name)==1, (name, [f for f in files if f['file']==name])
    if place=='fair':
        assert 'terrain.bin' not in names and 'geo-scene.mjs' not in names
        assert names.count('Cart.glb')==1
    elif place=='adventure':
        assert sorted(name for name in names if name.endswith('.glb'))==['Donkey.glb','ShibaInu.glb'],names
        assert 'terrain.bin' not in names and 'geo-scene.mjs' not in names
    else:
        assert not any(name.endswith('.glb') for name in names)
        assert names.count('terrain.bin')==1
    page.close()


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:5173')
    parser.add_argument('--latency',type=int,default=180)
    parser.add_argument('--rounds',type=int,default=2)
    parser.add_argument('--out',type=Path,required=True)
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in ('localhost','127.0.0.1','::1'):
        parser.error('run against a local server')
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        for n in range(args.rounds):
            for place in ('adventure','fair','village'):
                visit(chrome,args.base.rstrip('/'),place,args.latency,args.out,n)
        chrome.close()
