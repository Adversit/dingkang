"""Guest smoke test. Supply the hub URL and optionally --games for frame and cold start checks."""
from argparse import ArgumentParser
from pathlib import Path
import re
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser = ArgumentParser(description=__doc__)
parser.add_argument('base', nargs='?', default='http://127.0.0.1:5173')
parser.add_argument('--games', action='store_true', help='Run the game frame and cold start group only')
args = parser.parse_args()
BASE = args.base.rstrip('/')
OUT = Path('outputs/v7/spaces') / urlsplit(BASE).hostname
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
        expect(page.locator('.tide-cover')).to_be_visible()
        width_check(page)
        page.go_back()
        expect(button(nav,'个人管理')).to_have_attribute('aria-current','page')
        page.go_forward()
        expect(button(nav,'游戏与 Demo')).to_have_attribute('aria-current','page')
        print(width, theme, 'navigation OK', flush=True)
    page.get_by_role('radio').nth(1).click()
    page.locator('.tide-cover').tap()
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
    button(studio,'鲸跃').click()
    expect(studio.locator('output')).to_have_text('20:00')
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
    expect(page.locator('.tide-cover')).to_be_visible()
    assert not errors, errors
    print(width, 'tide, lantern, audio, share, resume, keyboard OK', flush=True)
    ctx.close()


def check_game_frame(browser, width, height):
    page = browser.new_page(viewport=dict(width=width, height=height), has_touch=True, is_mobile=True)
    # Exercise the actual share control without changing the computer's clipboard.
    page.add_init_script("""Object.defineProperty(navigator, 'clipboard', {value:{
      writeText:async text=>{window.gameLink=text;},
      readText:async ()=>window.gameLink
    }})""")
    errors = []
    page.on('pageerror', lambda exc:errors.append(str(exc)[:180]))
    page.set_default_timeout(20000)
    page.goto(BASE+'/?space=play&app=pocket-arcade-ten&style=classic',wait_until='domcontentloaded')
    bar = page.get_by_role('navigation', name='游戏操作')
    iframe = page.locator('.hub-frame-wrap iframe')
    arcade = iframe.content_frame
    arcade.locator('#relay-start').tap()
    expect(arcade.locator('#game-title')).to_have_text('数字群岛')
    canvas = arcade.locator('#stage')
    canvas.press('1')
    expect(arcade.locator('#goal')).to_contain_text(re.compile(r'合计 [1-8] / '))
    subtotal = arcade.locator('#goal').inner_text()
    arcade.locator('#pause').tap()
    button(bar,'分享游戏').tap()
    page.wait_for_function("""async()=>{
        const url=await navigator.clipboard.readText()
        if (!url) return false
        const link=new URL(url)
        return link.origin === location.origin && link.searchParams.get('space') === 'play'
            && link.searchParams.get('app') === 'pocket-arcade-ten'
    }""")
    first_doc = iframe.element_handle()
    assert first_doc
    bounds, game = bar.bounding_box(), iframe.bounding_box()
    assert bounds and game
    assert (bounds['y'] + bounds['height'] <= game['y'] or
            bounds['x'] + bounds['width'] <= game['x']), (bounds, game)
    assert game['x'] + game['width'] <= width and game['y'] + game['height'] <= height
    bar.locator('.hub-module-launcher').tap()
    page.locator('#hub-module-tools').get_by_text('外观与账号', exact=True).tap()
    page.locator('.hub-theme-option button').nth(1).tap()
    button(page,'关闭外观设置').tap()
    bar.locator('.hub-module-launcher').tap()
    assert first_doc.evaluate('el => el.isConnected && el === document.querySelector(".hub-frame-wrap iframe")')
    expect(arcade.locator('#player')).to_be_visible()
    expect(button(arcade,'继续游戏')).to_be_visible()
    expect(arcade.locator('#goal')).to_have_text(subtotal)
    expect(page.locator('.hub-shell')).to_have_attribute('data-theme','night-harbor')
    button(bar,'返回').tap()
    expect(page.locator('.lantern-cover')).to_be_visible()
    assert not errors, errors
    print(width, height, 'trilogy, share, pause, theme, frame bounds and return OK', flush=True)
    page.close()


def check_startup(browser):
    page = browser.new_page(viewport=dict(width=390, height=844), is_mobile=True, has_touch=True)
    pending = []
    # Hold the real script until the outer page has rendered a usable navigation bar.
    page.route('**/hub-storage.js', lambda route: pending.append(route))
    errors = []
    page.on('pageerror', lambda exc:errors.append(str(exc)[:180]))
    for game in ['yourwar-battle-forge', 'xilizhuang-koutou', 'mistbound-letters', 'starfall-creature-isles']:
        short = game in ('mistbound-letters', 'starfall-creature-isles')
        url = BASE+'/?space=play&app='+game
        frame = page.locator('.hub-frame-wrap iframe')
        gamebar = page.get_by_role('navigation', name='游戏操作')
        back = button(gamebar,'返回')
        if short:
            page.goto(url, wait_until='domcontentloaded')
            expect(page.locator('[data-short-game] canvas[tabindex]')).to_be_visible()
            expect(frame).to_have_count(0)
            expect(back).to_be_enabled()
            assert not pending
        with page.expect_request('**/hub-storage.js'):
            if short:
                button(page,'原作与存档').tap()
            else:
                page.goto(url, wait_until='domcontentloaded')
        expect(page.locator('[data-short-game]')).to_have_count(0)
        expect(frame).to_have_attribute('src', re.compile('/apps/'+game+'/'))
        expect(back).to_be_disabled()
        expect(button(gamebar,'分享游戏')).to_be_disabled()
        assert len(pending)==1, (game,len(pending))
        pending.pop().continue_()
        expect(back).to_be_enabled(timeout=30000)
        expect(button(gamebar,'分享游戏')).to_be_enabled()
        back.tap()
        expect(page.locator('.lantern-cover')).to_be_visible(timeout=15000)
        assert not errors, (game,errors)
        print(game,'cold start + first return OK',flush=True)
    page.close()


with sync_playwright() as p:
    chrome = p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    if not args.games:
        for w,h in [(1440,960),(375,812),(390,844)]:
            check(chrome,w,h)
    for w,h in [(390,844),(812,375),(1440,960),(320,640)]:
        check_game_frame(chrome,w,h)
    check_startup(chrome)
    if not args.games:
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
