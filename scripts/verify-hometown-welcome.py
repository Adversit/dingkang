"""Hold a real frame load to inspect the parent, then resume it and check the destination."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:5173')
parser.add_argument('--out', type=Path, default=Path('outputs/v7/welcome'))
args = parser.parse_args()
base = args.base.rstrip('/')
args.out.mkdir(parents=True, exist_ok=True)
image = '/assets/portfolio/hometown-route.svg'
cozy = '/assets/hub/cozy/island-v2.webp'


def check(browser, theme, width, height, place, name, fail=False):
    context = browser.new_context(viewport=dict(width=width, height=height), is_mobile=width<900,
                                  has_touch=width<900, reduced_motion='reduce' if width<400 else 'no-preference')
    page = context.new_page()
    errors, held, paths = [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda request: paths.append(urlsplit(request.url).path))
    page.route('**/apps/xilizhuang-koutou/game.mjs', lambda r: held.append(r))
    if fail:
        page.route('**'+image, lambda r:r.abort())
    try:
        dest = '' if place=='story' else '&map='+place
        page.goto(base+'/?app=xilizhuang-koutou&style='+theme+dest, wait_until='commit')
        layer = page.locator('.hub-frame-loading:visible')
        expect(layer).to_contain_text('正在打开'+name, timeout=30000)
        expect(page.locator('.hub-game-bar')).to_have_attribute('aria-busy', 'true')
        page.wait_for_function("""() => document.querySelector('.hub-route-print img')?.complete &&
          document.querySelector('iframe[data-module=xilizhuang-koutou]')?.contentDocument?.getElementById('hometown')""")
        expect(layer.locator('figcaption')).to_contain_text('OpenStreetMap')
        assert layer.locator('img').evaluate('(e)=>Boolean(e.naturalWidth)') != fail
        if fail:
            expect(layer.locator('figure')).to_be_hidden()
        for part in (['p'] if fail else ['figure','figcaption','p']):
            x = layer.locator(part).bounding_box()
            assert x['x']>=-1 and x['y']>=0 and x['x']+x['width'] <= width+1 and x['y']+x['height'] <= height+1, x
        if not held:
            page.wait_for_event('request', predicate=lambda req:req.url.endswith('game.mjs'))
        assert len(held)==1 and paths.count(image)==1, (len(held),paths)
        page.screenshot(path=args.out/(place+'.png'))
        held[0].continue_()
        expect(page.locator('.hub-game-bar')).to_have_attribute('aria-busy','false',timeout=40000)
        expect(layer).to_have_count(0)
        frame=page.frame_locator('iframe[data-module=xilizhuang-koutou]')
        expect(frame.locator('#hometown' if place=='story' else '#geo')).to_have_attribute('data-view','three',timeout=40000)
        assert not errors and (cozy not in paths or theme=='cozy'), (errors,paths)
        print(place,theme,width,'resumed','missing illustration' if fail else 'illustrated',flush=True)
    finally:
        context.close()


def lazy(browser):
    page=browser.new_page(viewport=dict(width=1440,height=900))
    paths=[]
    page.on('request',lambda request:paths.append(urlsplit(request.url).path))
    page.goto(base+'/?space=portfolio&view=show&work=astra&style=night-harbor',wait_until='domcontentloaded')
    page.locator('[data-work-preview=astra] canvas[data-ready=true]:visible').wait_for()
    assert cozy not in paths, paths
    page.goto(base+'/?space=personal&style=classic',wait_until='domcontentloaded')
    button=page.locator('.hub-account-trigger:visible')
    expect(button).to_be_enabled(timeout=20000)
    assert cozy not in paths, paths
    button.click()
    expect(page.locator('dialog.hub-settings[open]')).to_be_visible()
    page.wait_for_function("""() => {
      const imgs = [...document.querySelectorAll('dialog[open] .hub-theme-options img')];
      return imgs.length===2 && imgs.every(e=>e.complete&&e.naturalWidth>0);
    }""")
    assert paths.count(cozy)==1,paths
    page.screenshot(path=args.out/'themes.png')
    print('no single-use preview downloaded before opening settings; both available now')
    page.context.close()


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        for case in [('classic',320,568,'route','村镇全程'),('night-harbor',390,844,'village','西李庄村'),
                     ('kinetic',812,375,'town','口头镇'),('cozy',1440,900,'lake','口头水库'),
                     ('night-harbor',390,844,'story','西李庄乡集',True)]:
            check(browser,*case)
        lazy(browser)
        browser.close()
