"""Capture the same three spaces for each selected theme using a fresh anonymous Chrome context."""
from pathlib import Path
import sys

from playwright.sync_api import expect, sync_playwright

base = sys.argv[1].rstrip('/') if len(sys.argv)>1 else 'http://127.0.0.1:5173'
themes = sys.argv[2:] or ['classic', 'night-harbor', 'kinetic', 'cozy']
output = Path('outputs/v6/themes')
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
        page.screenshot(path=output/f'{theme}-{width}-{name}.jpg', quality=88)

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
        else:
            expect(page.locator('.lantern-cover')).to_be_visible()
        page.evaluate('window.scrollTo({top:0,behavior:"instant"})')
        capture(space)
    page.go_back()
    expect(page.locator('#hub-workspace-calendar')).to_be_visible()
    assert not errors, (theme, width, errors)
    page.close()
    print(theme, width, height, 'OK',flush=True)


with sync_playwright() as p:
    chrome = p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    for style in themes:
        for w,h in [(1440,960),(390,844),(375,812),(320,640),(812,375)]:
            check(chrome,style,w,h)
    chrome.close()
