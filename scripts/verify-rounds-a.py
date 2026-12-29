"""Launch the six direct routes through the hub, check their original views and return.

    python -X utf8 scripts/verify-rounds-a.py [--desktop] [http://127.0.0.1:5173] [module ...]

The campus map runs offline so the test does not join a real room.
"""
from argparse import ArgumentParser
from pathlib import Path
import re
from urllib.parse import urlsplit

from hometown_checks import enter_fair
from playwright.sync_api import expect, sync_playwright


DIRECT = ('jlu-campus', 'xilizhuang-koutou')
ARCHIVE = ('cloudrush-runner', 'yourwar-battle-forge', 'moonlit-immortal-chronicle', 'yunque-sanguo')
GAMES = DIRECT + ARCHIVE


def check_view(frame, game):
    if game == 'jlu-campus':
        expect(frame.locator('#campus')).to_be_visible()
        expect(frame.locator('#loading')).to_be_hidden(timeout=30000)
        frame.locator('#miniMapButton').click()
        expect(frame.locator('#mapDialog')).to_be_visible()
    elif game == 'xilizhuang-koutou':
        enter_fair(frame)
        expect(frame.locator('#hometown')).to_have_attribute('data-view', 'three', timeout=30000)
        expect(frame.locator('.fair-wait')).to_be_hidden(timeout=30000)
        expect(frame.locator('[data-fair="activity"]:visible').first).to_be_enabled()
    elif game == 'cloudrush-runner':
        expect(frame.locator('#app button:visible').first).to_be_enabled(timeout=30000)
    elif game == 'yourwar-battle-forge':
        expect(frame.locator('#viewport canvas')).to_be_visible(timeout=30000)
        expect(frame.locator('#error')).to_be_hidden()
    elif game == 'moonlit-immortal-chronicle':
        nested = frame.frame_locator('iframe[src*="moonlit-immortal-chronicle"]')
        expect(nested.locator('#date-label')).not_to_be_empty(timeout=30000)
    elif game == 'yunque-sanguo':
        expect(frame.locator('.city-scene h1')).to_have_text('云阙主城', timeout=30000)


def verify(browser, base, game, desktop):
    width, height = (1440, 960) if desktop else (390, 844)
    host = Path('outputs/v7/direct') / urlsplit(base).hostname
    host.mkdir(parents=True, exist_ok=True)
    page = browser.new_page(viewport={'width':width, 'height':height}, has_touch=not desktop,
                            is_mobile=not desktop, reduced_motion='reduce')
    page.set_default_timeout(25000)
    errors, writes = [], []
    page.on('pageerror', lambda err:errors.append(str(err)[:160]))

    def api(route):
        path = urlsplit(route.request.url).path
        if path.startswith(('/api/campus/', '/api/games/jlu-campus/')):
            route.fulfill(status=503, json={'error':'offline'})
        elif route.request.method not in ('GET', 'HEAD', 'OPTIONS'):
            writes.append((route.request.method, path))
            route.abort()
        else:
            route.continue_()

    page.route('**/api/**', api)
    try:
        page.goto(base+'/?space=play&style=classic&app='+game, wait_until='domcontentloaded')
        back = page.locator('.hub-game-back')
        host_frame = page.locator('.hub-frame-wrap iframe')
        expect(host_frame).to_have_attribute('src', re.compile('/(apps|m)/'+game))
        expect(page.locator('[data-short-game]')).to_have_count(0)
        expect(back).to_be_enabled(timeout=40000)
        check_view(host_frame.content_frame, game)
        page.screenshot(path=host/f'{game}-{width}.jpg',quality=85,caret='initial')
        if desktop:
            back.click()
        else:
            back.tap()
        hall = page.locator('section[aria-label="游戏大厅"]')
        expect(hall).to_be_visible(timeout=18000)
        for current in DIRECT:
            expect(hall.locator(f'[data-game="{current}"]')).to_have_count(1)
        for old in ARCHIVE:
            expect(page.locator(f'[data-game="{old}"], [data-module="{old}"]')).to_have_count(0)
        assert not errors and not writes, (game,errors,writes)
        print(game, width, 'direct frame + return + curated hall OK', flush=True)
    finally:
        page.close()


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--desktop', action='store_true', help='Use mouse controls at 1440x960')
    parser.add_argument('base', nargs='?', default='http://127.0.0.1:5173')
    parser.add_argument('games', nargs='*')
    options = parser.parse_args()
    if not set(options.games).issubset(GAMES):
        parser.error('Use verify-rounds-b.py for short games.')
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
        print('Chrome', chrome.version, flush=True)
        for module in options.games or GAMES:
            verify(chrome, options.base.rstrip('/'), module, options.desktop)
        chrome.close()
