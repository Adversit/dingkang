"""Check the public launch, in-memory round and original-mode handoff on a touch browser."""
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

base = sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:5173'
registered = ['starfall-creature-isles', 'mistbound-letters']
games = sys.argv[2:] or registered
if not set(games).issubset(registered):
    raise SystemExit('Use verify-rounds-a.py for direct or archived launch routes.')
root = Path('outputs/v7/short') / urlsplit(base).hostname
root.mkdir(parents=True, exist_ok=True)


def verify(browser, game, w, h):
    page = browser.new_page(viewport={'width':w,'height':h},has_touch=True, is_mobile=w<1000, reduced_motion='reduce')
    errors, saves = [], []
    page.on('pageerror', lambda error:errors.append(str(error)[:120]))
    page.on('request', lambda req: saves.append(req.method) if ('/state/'+game in req.url or '/games/'+game+'/state' in req.url) else None)
    page.goto(base+'/?space=play&style=night-harbor&app='+game,wait_until='domcontentloaded')
    section = page.locator('[data-short-game="'+game+'"]')
    canvas = section.locator('canvas[tabindex]')
    expect(canvas).to_be_visible(timeout=20000)
    expect(page.locator('.hub-frame-wrap iframe')).to_have_count(0)
    back = page.locator('.hub-game-back')
    expect(back).to_be_enabled(timeout=20000)
    expect(section.locator('header strong')).not_to_be_empty()
    box = canvas.bounding_box()
    assert box and 0<=box['x'] and box['x']+box['width']<=w+1, box
    assert section.evaluate('s=>s.scrollWidth<=s.clientWidth+1'), game
    page.screenshot(path=root/(game+'-'+str(w)+'.jpg'),quality=85,caret='initial')
    section.get_by_role('button',name='静音',exact=True).tap()
    expect(section.get_by_role('button',name='开启声音')).to_be_visible()
    if game=='starfall-creature-isles':
        page.touchscreen.tap(box['x']+box['width']*99/360,box['y']+box['height']*162/420)
        expect(section.locator('header b')).not_to_have_text('0 分')
    else:
        cdp=page.context.new_cdp_session(page)
        for i,(x,y) in enumerate(((60,350),(120,350),(120,130),(300,130),(300,70))):
            point={'x':box['x']+x*box['width']/360,'y':box['y']+y*box['height']/420}
            cdp.send('Input.dispatchTouchEvent',{'type':'touchStart' if i==0 else 'touchMove','touchPoints':[point]})
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        cdp.detach()
        expect(section.locator('header b')).to_have_text('130 分')
    section.get_by_role('button',name='暂停游戏').tap()
    expect(section.get_by_role('heading',name='已暂停')).to_be_visible()
    old = canvas.element_handle()
    score = section.locator('header b').inner_text()
    page.locator('.hub-game-bar .hub-module-launcher').tap()
    page.locator('#hub-module-tools').get_by_text('外观与账号',exact=True).tap()
    page.locator('.hub-theme-option button').nth(0).tap()
    page.get_by_role('button',name='关闭外观设置').tap()
    page.locator('.hub-game-bar .hub-module-launcher').tap()
    expect(page.locator('.hub-shell')).to_have_attribute('data-theme','classic')
    assert old and old.evaluate('e=>e.isConnected && e===document.querySelector("[data-short-game] canvas[tabindex]")')
    expect(section.locator('header b')).to_have_text(score)
    section.locator('[role=status]').get_by_role('button',name='继续游戏').tap()
    assert not saves, (game,saves)
    if w==390:
        section.get_by_role('button',name='原作与存档').tap()
        expect(section).to_have_count(0)
        frame = page.locator('.hub-frame-wrap iframe')
        expect(frame).to_be_visible(timeout=20000)
        expect(frame).to_have_attribute('src', re.compile('/(m|apps)/'+game))
        expect(back).to_be_enabled(timeout=30000)
    back.tap()
    expect(page.locator('.lantern-cover')).to_be_visible(timeout=15000)
    assert not errors, (game,errors)
    page.close()
    print(game,w,h,'short + original' if w==390 else 'short', 'OK',flush=True)


with sync_playwright() as p:
    chrome=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    for game in games:
        for width,height in [(390,844),(812,375),(1440,960)]:
            verify(chrome,game,width,height)
    chrome.close()
