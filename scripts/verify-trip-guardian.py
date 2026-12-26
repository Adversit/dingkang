"""Play the guardian through the public workspace using Playwright touch input."""
import argparse
import json
import re
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright

APP = 'xilizhuang-koutou'


def earn(page: Page):
    """Earn the first seal on an open guardian touch page. Leave the 3D map ready."""
    return _play(page, challenge=False)


def _play(page: Page, *, challenge: bool, out: Path | None = None):
    frame = page.frame_locator(f'iframe[data-module="{APP}"]')
    game = frame.locator('.xt-guardian')
    status = game.locator('output')
    bars = game.locator('.g-bars strong')
    table = frame.locator('.cr-table')
    menu = table.locator('.cr-games')

    def snap(name):
        if out is not None:
            page.screenshot(path=out / f'{name}.png')

    def button(key):
        return game.locator(f'[data-key="{key}"]')

    def play(prompt, key, label):
        # A button can change meaning between defense and the counter window.
        expect(status).to_contain_text(prompt, timeout=9000)
        control = button(key)
        expect(control).to_contain_text(label)
        control.tap(timeout=4000)

    def counter(armor, thunder=False):
        if thunder:
            play('雷斩可破两层甲', 'strike', '雷斩')
        else:
            play('玉芯露出', 'strike', '反击')
        expect(bars).to_have_text([armor, '3/3'])

    expect(game).to_be_visible(timeout=40000)
    expect(page).to_have_url(re.compile(r'[?&]map=guardian(?:[&#]|$)'), timeout=15000)
    expect(status).to_contain_text('重拳将落', timeout=30000)
    expect(bars).to_have_text(['4/4', '3/3'])
    for remaining in (3, 2, 1, 0):
        play('重拳将落' if remaining >= 2 else '双爪横扫', 'dodge', '闪避')
        counter(f'{remaining}/4')
    expect(status).to_have_text('山关已破 · 700 分')
    result = {'guardian': 700}
    snap('first-win')

    if challenge:
        button('form').tap()
        expect(bars).to_have_text(['6/6', '3/3'])
        snap('frost')
        play('点格挡蓄雷', 'strike', '格挡')
        counter('4/6', thunder=True)
        play('重拳将落', 'dodge', '闪避')
        counter('3/6')
        for armor in ('1/6', '0/6'):
            play('红招先闪避', 'dodge', '闪避')
            play('蓝雷袭来，快格挡', 'strike', '格挡')
            counter(armor, thunder=True)
        expect(status).to_have_text('霜雷已破 · 1100 分')
        result['frost'] = 1100
        snap('frost-win')
        button('again').tap()
        expect(status).to_contain_text('点格挡蓄雷')
        expect(bars).to_have_text(['6/6', '3/3'])
        expect(button('strike')).to_be_enabled()
        result['restart'] = True
        snap('restart')

    button('exit').tap()
    expect(game).to_have_count(0)
    expect(page).to_have_url(re.compile(r'[?&]map=sandbox(?:[&#]|$)'), timeout=15000)
    expect(table).to_have_attribute('data-mode', 'sandbox', timeout=40000)
    expect(table.locator('.cr-busy[hidden]')).to_be_attached(timeout=40000)
    expect(table.locator('.cr-land')).to_be_visible()
    expect(table.locator('.cr-alert')).to_be_hidden()
    expect(table).to_have_attribute('data-houses', re.compile('[1-9][0-9]*'))
    table.locator('[data-cr=games]').tap()
    stamp = menu.locator('.cr-list [data-visit=guardian] em')
    expect(stamp).to_be_visible()
    expect(stamp).to_have_text('已盖印')
    result['stamp'] = stamp.inner_text()
    snap('stamp')
    menu.locator('[data-cr=close]').tap()
    expect(menu).to_be_hidden()
    expect(table.locator('.cr-land')).to_be_visible()
    result['map'] = 'sandbox'
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49411')
    parser.add_argument('--out', type=Path, default=Path('outputs/v9/run-guardian'))
    parser.add_argument('--first-only', action='store_true', help='Run the chainable earn(page) path')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', headless=True,
                                     args=['--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True,
                                has_touch=True, reduced_motion='reduce')
        errors = []
        page.on('pageerror', lambda exc: errors.append(str(exc)))
        report = {'first_only': args.first_only, 'page_errors': errors, 'passed': False}
        try:
            page.goto(f'{args.base.rstrip("/")}/?app={APP}&map=guardian',
                      wait_until='domcontentloaded')
            report.update(earn(page) if args.first_only else _play(page, challenge=True, out=args.out))
            if args.first_only:
                # Confirm the next caller can interact with this same map.
                table = page.frame_locator(f'iframe[data-module="{APP}"]').locator('.cr-table')
                table.locator('[data-cr=games]').tap()
                expect(table.locator('.cr-games')).to_be_visible()
                table.locator('.cr-games [data-cr=close]').tap()
                expect(table.locator('.cr-games')).to_be_hidden()
            page.screenshot(path=args.out / 'sandbox.png')
            if errors:
                raise AssertionError(errors)
            report['passed'] = True
        except Exception as exc:
            report['error'] = str(exc)
            if not page.is_closed():
                page.screenshot(path=args.out / 'failure.png')
            raise
        finally:
            payload = json.dumps(report, indent=2, ensure_ascii=False)
            (args.out / 'results.json').write_text(payload + '\n', encoding='utf-8')
            print(json.dumps(report))
            browser.close()


if __name__ == '__main__':
    main()
