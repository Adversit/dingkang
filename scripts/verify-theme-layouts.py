"""Capture the same three spaces for each selected theme using a fresh anonymous Chrome context."""
from pathlib import Path
from urllib.parse import urlsplit
import sys

from playwright.sync_api import expect, sync_playwright

base = sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:5173'
themes = sys.argv[2:] or ['classic', 'night-harbor', 'kinetic', 'cozy']
output = Path('outputs/v7/themes') / urlsplit(base).hostname
output.mkdir(exist_ok=True, parents=True)


def check(browser, theme, width, height):
    errors = []
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=width<900, reduced_motion='reduce')
    page.set_default_timeout(16000)
    page.on('pageerror', lambda error: errors.append(str(error)[:200]))
    page.goto(f'{base}/?style={theme}', wait_until='domcontentloaded')
    expect(page.locator('.hub-shell')).to_have_attribute('data-theme', theme)
    expect(page.get_by_role('radio').first).to_be_enabled(timeout=30000)
    nav = page.locator('.hub-topnav')

    def capture(name):
        page.evaluate('document.fonts.ready')
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), (theme,width,name,'overflow')
        page.screenshot(path=output/f'{theme}-{width}-{name}.jpg', quality=88, caret='initial')

    if theme=='classic' and width>1020:
        rail = nav.bounding_box()
        assert rail['x']==0 and rail['width']<width/4 and rail['height']>=height-1, rail
    capture('home')
    for space in ['portfolio', 'personal', 'play']:
        link = nav.locator('[data-space="'+space+'"]')
        expect(link).to_be_visible()
        if width<900:
            link.tap()
        else:
            link.click()
        expect(link).to_have_attribute('aria-current','page')
        expect(page.locator('#hub-catalog')).to_have_attribute('data-section',space)
        if space=='portfolio':
            expect(page.locator('.work-gallery:not([inert]) canvas[data-ready=true]')).to_be_visible()
            if theme=='cozy':
                finder = page.locator('.cozy-finder')
                finder.locator('summary').click()
                expect(finder.locator('[data-art=research] button')).to_have_count(3)
                finder.get_by_text('造物工坊').click()
                expect(finder.locator('[data-art=product] button')).to_have_count(2)
                capture('workshop')
                finder.locator('summary').click()
            search = page.get_by_role('searchbox')
            search.fill('我想查论文')
            expect(page.locator('.hub-launch-grid')).to_contain_text('知证')
            search.fill('')
            card = page.locator('.hub-launch-grid details').first
            card.locator('summary').click()
            expect(card).to_have_attribute('open','')
            card.locator('summary').click()
            expect(card).not_to_have_attribute('open','')
        elif space=='personal':
            expect(page.locator('#hub-workspace-calendar')).to_be_visible()
            quick=page.locator('[data-calendar-quick-add]').first
            expect(quick).to_be_visible()
            if width in (390,375):
                box=quick.bounding_box()
                assert 0 <= box['y'] and box['y'] + box['height'] <= height, (theme,width,box)
            shortcuts=page.locator('nav[aria-label="个人工具"]')
            expect(shortcuts.locator('button')).to_have_count(3)
            expect(shortcuts.get_by_role('button',name='晚灯手账')).to_have_count(1)
            shortcuts.get_by_role('button',name='晚灯手账').click()
            page.locator('.hub-module-launcher').click()
            page.locator('.hub-module-return').click()
            expect(quick).to_be_visible()
        else:
            expect(page.locator('.lantern-cover')).to_be_visible()
            studios=page.locator('nav[aria-label="创作与解谜"] button')
            expect(studios).to_have_count(6)
            expect(studios.filter(has_text='手摇八音盒')).to_be_visible()
            expect(studios.filter(has_text='音乐瓷')).to_be_visible()
            village = page.locator('article[data-game=xilizhuang-koutou]')
            expect(village).to_be_visible()
            bounds=village.bounding_box()
            assert 0 <= bounds['y'] < height, (theme,width,bounds)
            if theme=='cozy':
                map_button=page.locator('.cozy-finder summary')
                map_button.click()
                expect(page.locator('.cozy-picture[data-art=games] button')).to_have_count(3)
                capture('game-room')
                map_button.click()
            search=page.get_by_role('searchbox')
            for text, label in [('做活动请柬','打开光蝶星云'), ('编排一个片头','打开潮汐剧场'), ('逛行唐','打开西李庄到口头集')]:
                search.fill(text)
                expect(page.get_by_role('button',name=label,exact=True)).to_be_visible()
            search.fill('')
            expect(village).to_be_visible()
            expect(page.locator('[data-game=xilizhuang-koutou]')).to_have_count(1)
        page.evaluate('window.scrollTo({top:0,behavior:"instant"})')
        capture(space)
    page.go_back()
    expect(page.locator('#hub-workspace-calendar')).to_be_visible()
    assert not errors, (theme, width, errors)
    page.close()
    print(theme, width, height, 'OK',flush=True)


def cancel_open(browser, theme, method):
    """Hold the first iframe response so the initial about:blank is deterministic."""
    page=browser.new_page(viewport={'width':390,'height':844},is_mobile=True,has_touch=True,reduced_motion='reduce')
    held=[]
    page.route('**/m/wandeng-evening',lambda route: held.append(route))
    page.goto(f'{base}/?space=personal&style={theme}',wait_until='domcontentloaded')
    with page.expect_request('**/m/wandeng-evening'):
        page.locator('nav[aria-label="个人工具"] button').first.tap()
    page.locator('.hub-frame-loading').wait_for()
    if method=='browser':
        page.go_back(wait_until='commit')
    else:
        page.locator('.hub-module-launcher').tap()
        page.locator('.hub-module-return').tap()
    expect(page.locator('#hub-workspace-calendar')).to_be_visible()
    expect(page.locator('.hub-frame-loading,.hub-error,.hub-frame-wrap iframe')).to_have_count(0)
    assert len(held)==1
    held[0].abort()
    page.close()
    print('cancel',theme,method,'OK',flush=True)


with sync_playwright() as p:
    chrome = p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
    for style in themes:
        for method in ['browser','menu']:
            cancel_open(chrome,style,method)
        for w,h in [(1440,960),(390,844),(375,812),(320,640),(812,375)]:
            check(chrome,style,w,h)
    chrome.close()
