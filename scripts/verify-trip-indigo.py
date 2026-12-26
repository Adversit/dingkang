"""Earn the blue-print stamp through visible touch controls, leaving the trip open."""
import argparse
import json
import re
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright

APP = 'xilizhuang-koutou'
FRAME = f'iframe[data-module="{APP}"]'


def earn(page: Page, *, snap=None, on_cloth=None, touch=True):
    """Start on the first cloth and return to the 3D map after an optional export check."""
    def activate(item, **options):
        item.tap(**options) if touch else item.click(**options)

    frame = page.frame_locator(FRAME)
    game = frame.locator('.xt-indigo')
    board = game.locator('[data-board]')
    expect(board).to_be_visible(timeout=40000)
    expect(game.locator('.ind-count')).to_have_text('1 / 5')
    expect(page).to_have_url(re.compile(r'[?&]map=indigo(?:[&#]|$)'), timeout=15000)
    if snap:
        snap('start')

    # The five pale motifs on the first scarf, in fractions of its rendered side.
    # Start with the flower, then the upper and lower fish and the two swallows.
    for number, (x, y, turns) in enumerate([
        (.5, .5, 0),
        (.5, .225, -1),
        (.5, .775, 1),
        (.225, .5, 1),
        (.775, .5, 2),
    ], start=1):
        expect(game.locator('.ind-count')).to_have_text(f'{number} / 5')
        bounds = board.bounding_box()
        activate(board, position={'x': x * bounds['width'], 'y': y * bounds['height']})
        if turns:
            direction = '左转' if turns < 0 else '右转'
            expect(game.get_by_role('status')).to_contain_text(direction)
            for _ in range(abs(turns)):
                activate(game.get_by_role('button', name=direction, exact=True))

    expect(game.locator('.ind-count')).to_have_text('1000 分')
    expect(game.get_by_role('button', name='保存图片')).to_be_visible()
    if snap:
        snap('complete')
    if on_cloth:
        on_cloth(game, activate)
    activate(game.get_by_role('button', name='返回沙盘'))
    expect(game).to_have_count(0)
    expect(page).to_have_url(re.compile(r'[?&]map=sandbox(?:[&#]|$)'), timeout=15000)
    table = frame.locator('.cr-table')
    expect(table).to_have_attribute('data-mode', 'sandbox', timeout=40000)
    expect(table.locator('.cr-busy[hidden]')).to_be_attached(timeout=40000)
    expect(table.locator('.cr-land')).to_be_visible()
    expect(table).to_have_attribute('data-houses', re.compile(r'[1-9]\d*'))

    activate(table.locator('[data-cr=games]'))
    menu = table.locator('.cr-games')
    stamp = menu.locator('[data-visit=indigo] em')
    expect(stamp).to_have_text('已盖印')
    stamp.scroll_into_view_if_needed()
    expect(stamp).to_be_in_viewport()
    result = {'score': 1000, 'stamp': stamp.inner_text(), 'map': 'sandbox'}
    if snap:
        snap('stamp')
    activate(menu.locator('[data-cr=close]'))
    expect(menu).to_be_hidden()
    expect(table.locator('.cr-land')).to_be_visible()
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49411')
    parser.add_argument('--out', type=Path, default=Path('outputs/v9/run-indigo'))
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True,
                                is_mobile=True, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        report = {'passed': False, 'errors': errors, 'browser': browser.version}

        def capture(name):
            page.screenshot(path=args.out / f'{name}.png')

        try:
            page.goto(args.base.rstrip('/') + f'/?app={APP}&map=indigo', wait_until='domcontentloaded')
            report.update(earn(page, snap=capture))
            capture('sandbox')
            # A fresh standalone trip has exactly this stamp. A caller of earn may have others.
            table = page.frame_locator(FRAME).locator('.cr-table')
            table.locator('[data-cr=games]').tap()
            expect(table.locator('.cr-awards span')).to_have_text('1 / 8 枚印')
            table.locator('.cr-games [data-cr=close]').tap()
            expect(table.locator('.cr-games')).to_be_hidden()
            if errors:
                raise AssertionError(errors)
            report['passed'] = True
        except Exception as exc:
            report['error'] = str(exc)
            capture('failure')
            raise
        finally:
            payload = json.dumps(report, ensure_ascii=False, indent=2)
            (args.out / 'results.json').write_text(payload + '\n', encoding='utf-8')
            print(payload)
            browser.close()


if __name__ == '__main__':
    main()
