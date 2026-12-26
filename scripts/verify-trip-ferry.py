"""Row the first ferry via the hub's touch controls and leave the guest trip open."""
import argparse
import json
import re
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright

APP = 'xilizhuang-koutou'
FRAME = f'iframe[data-module="{APP}"]'


def earn(page: Page, *, snap=None):
    """Start at the first dock. Leave the existing mobile page on the 3D map."""
    frame = page.frame_locator(FRAME)
    boat = frame.locator('.xt-ferry')
    row = boat.get_by_role('button', name='划一桨', exact=True)
    expect(row).to_be_visible(timeout=40000)
    expect(boat.locator('.fr-stats b')).to_contain_text('芦花渡')
    expect(boat.locator('.fr-stats span')).to_have_text('3 篮枣 · 余 5 桨')
    if snap:
        snap('start')

    # The lantern on the first line replaces one stroke and turns the current.
    # While underway the same button reads 收桨. Wait for the next full stroke.
    row.tap()
    expect(row).to_be_visible(timeout=20000)
    expect(boat.locator('output')).to_contain_text('拾到金灯')
    row.tap()
    expect(row).to_be_visible(timeout=20000)
    expect(boat.locator('.fr-stats span')).to_have_text('3 篮枣 · 余 4 桨')
    row.tap()
    arrival = boat.locator('.fr-finish')
    expect(arrival).to_be_visible(timeout=20000)
    expect(arrival.locator('b')).to_have_text('满载到岸 · 1300 分')
    expect(arrival.locator('span')).to_have_text('送达 3 篮 · 用了 3 桨 · 摘灯换流')
    if snap:
        snap('arrival')

    boat.get_by_role('button', name='返回').tap()
    expect(boat).to_have_count(0)
    expect(page).to_have_url(re.compile(r'[?&]map=sandbox(?:[&#]|$)'), timeout=20000)
    table = frame.locator('.cr-table')
    expect(table).to_have_attribute('data-mode', 'sandbox', timeout=40000)
    expect(table.locator('.cr-busy')).to_be_hidden(timeout=40000)
    expect(table.locator('.cr-land')).to_be_visible()
    expect(table).to_have_attribute('data-houses', re.compile(r'[1-9]\d*'), timeout=40000)
    expect(table.locator('.cr-alert')).to_be_hidden()

    table.locator('[data-cr=games]').tap()
    menu = table.locator('.cr-games')
    stamp = menu.locator('[data-visit=ferry] em')
    expect(stamp).to_have_text('已盖印')
    stamp.scroll_into_view_if_needed()
    expect(stamp).to_be_in_viewport()
    result = {'score': 1300, 'stamp': stamp.inner_text(), 'total': menu.locator('.cr-awards span').inner_text()}
    if snap:
        snap('stamp')
    menu.locator('[data-cr=close]').tap()
    expect(menu).to_be_hidden()
    expect(table.locator('.cr-land')).to_be_visible()
    return {**result, 'map': 'sandbox'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49411')
    parser.add_argument('--out', type=Path, default=Path('outputs/v9/run-ferry'))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True,
                                is_mobile=True, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda error: errors.append(str(error)))
        report = {'passed': False, 'browser': browser.version, 'errors': errors}

        def capture(name):
            page.screenshot(path=args.out / f'{name}.png')

        try:
            page.goto(args.base.rstrip('/') + f'/?app={APP}&map=ferry', wait_until='domcontentloaded')
            report.update(earn(page, snap=capture))
            capture('sandbox')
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
