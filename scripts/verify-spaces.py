"""Read-only guest smoke test. Requires Python Playwright and Chrome. Run with the hub URL."""
from pathlib import Path
import re
import sys
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:5173'
OUT = Path('outputs/v5') / urlsplit(BASE).hostname
OUT.mkdir(parents=True, exist_ok=True)
THEMES = ['classic', 'night-harbor', 'kinetic', 'cozy']


def button(page, label):
    return page.get_by_role('button', name=label, exact=True)


def width_check(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), page.url


def visit(page, query):
    page.goto(BASE + '/?' + query, wait_until='domcontentloaded')
    page.locator('.hub-topnav').wait_for(state='attached')


def check(browser, width, height):
    errors = []
    ctx = browser.new_context(viewport=dict(width=width, height=height), has_touch=True, reduced_motion='reduce')
    ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE)
    page = ctx.new_page()
    page.set_default_timeout(18000)
    page.on('pageerror', lambda exc: errors.append(str(exc)[:180]))
    page.on('dialog', lambda dialog: dialog.dismiss())
    visit(page, 'style=classic')
    nav = page.locator('.hub-topnav')
    for i, theme in enumerate(THEMES):
        page.get_by_role('radio').nth(i).click()
        expect(page.locator('.hub-shell')).to_have_attribute('data-theme', theme)
        button(nav, '技术作品集').click()
        search = page.get_by_role('searchbox')
        search.fill('我想查论文')
        expect(page.locator('.hub-launch-grid')).to_contain_text('知证')
        search.fill('')
        page.locator('.hub-launch-grid summary').first.click()
        expect(page.locator('.hub-launch-grid details').first).to_have_attribute('open','')
        width_check(page)
        button(nav, '个人管理').click()
        expect(page.get_by_text('工作空间日历', exact=True).first).to_be_visible()
        width_check(page)
        button(nav, '游戏与 Demo').click()
        expect(page.locator('.studio-cover:not(.lantern-cover)')).to_be_visible()
        width_check(page)
        page.go_back()
        expect(button(nav,'个人管理')).to_have_attribute('aria-current','page')
        page.go_forward()
        expect(button(nav,'游戏与 Demo')).to_have_attribute('aria-current','page')
        print(width, theme, 'navigation OK', flush=True)
    page.get_by_role('radio').nth(1).click()
    page.locator('.studio-cover:not(.lantern-cover)').tap()
    studio = page.locator('section[aria-label="潮汐剧场"]')
    studio.locator('canvas').wait_for()
    expect(button(studio,'播放')).to_be_visible()
    button(studio,'播放').click()
    page.wait_for_function("document.querySelector('output').value !== '16:30'")
    button(studio,'暂停').click()
    button(studio,'配乐').click()
    page.wait_for_function("!document.querySelector('section[aria-label=潮汐剧场] audio').paused")
    for label, hour in zip(['夜航','日出','晴昼','落日'],['00','06','12','18']):
        button(studio,label).click()
        expect(studio.locator('output')).to_have_text(hour+':00')
    angle=studio.get_by_role('slider',name='镜头角度')
    angle.press('ArrowRight')
    expect(angle).to_have_value('1')
    button(studio,'重置镜头').click()
    expect(angle).to_have_value('0')
    button(studio,'分享').click()
    page.wait_for_function("async()=> (await navigator.clipboard.readText()).includes('demo=tide')")
    width_check(page)
    page.screenshot(path=OUT / f'tide-{width}.png')
    button(studio,'游戏与 Demo').tap()
    page.get_by_role('button',name=re.compile('开始解谜')).tap()
    game=page.get_by_role('dialog',name='潮汐灯港')
    expect(game).to_be_visible()
    button(game, '分享').click()
    expect(button(game,'已复制')).to_be_visible()
    page.wait_for_function("async()=> (await navigator.clipboard.readText()).includes('demo=lantern')")
    button(game,'声音').press('Enter')
    button(game,'暂停').press('Enter')
    button(game,'继续航行').press('Enter')
    page.screenshot(path=OUT / f'lantern-{width}.png')
    box=game.locator('canvas').bounding_box()
    scale=min(box['width']/390,box['height']/730)
    page.touchscreen.tap(box['x']+box['width']/2,box['y']+box['height']/2+51*scale)
    expect(button(game,'下一关')).to_be_attached()
    button(game,'下一关').press('Enter')
    button(game,'提示').press('Enter')
    button(game,'重来').press('Enter')
    button(game,'选关').press('Enter')
    game.get_by_role('button',name=re.compile('每日一题')).press('Enter')
    page.reload()
    expect(button(game,'暂停')).to_be_attached()
    page.keyboard.press('Escape')
    expect(page.locator('.studio-cover:not(.lantern-cover)')).to_be_visible()
    assert not errors, errors
    print(width, 'tide, lantern, audio, share, resume, keyboard OK', flush=True)
    ctx.close()


with sync_playwright() as p:
    chrome = p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    for w,h in [(1440,960),(375,812),(390,844)]:
        check(chrome,w,h)
    fallback = chrome.new_page(viewport=dict(width=375,height=812))
    fallback.add_init_script("""const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...opts) {
        return kind.includes('webgl') ? null : context.call(this,kind,...opts)
    };""")
    visit(fallback, 'space=play&demo=tide')
    video=fallback.locator('video')
    expect(video).to_be_visible()
    video.evaluate('v=>{v.muted=true;return v.play()}')
    fallback.wait_for_function("document.querySelector('video').currentTime>0")
    print('Video fallback playback OK')
    chrome.close()
