"""Anonymous local Chrome checks for audio loss, current chart sharing and history."""
import argparse
import json
from pathlib import Path
from importlib.util import module_from_spec, spec_from_file_location
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

spec = spec_from_file_location('lantern_next', Path(__file__).with_name('verify-lantern-next.py'))
helpers = module_from_spec(spec)
spec.loader.exec_module(helpers)
Guest, game = helpers.Guest, helpers.game
button, tap = game.button, game.tap
OUT = Path(__file__).resolve().parents[1] / 'outputs' / 'v8' / 'lantern-release'
SEED = """if(!localStorage.getItem('dingkang.lantern.v1')){
 localStorage.setItem('dingkang.lantern.v1',JSON.stringify({version:1,active:'01',music:true,best:{},rounds:{}}))
}"""


def chart(page):
    return parse_qs(urlsplit(page.url).query).get('beacon', [])


def media(page):
    return page.evaluate('lanternChecks.played.map(([file])=>file)')


def cycle(page):
    for event in ('pagehide', 'pageshow', 'pageshow'):
        page.evaluate('e=>window.dispatchEvent(new PageTransitionEvent(e,{persisted:true}))', event)
    page.evaluate('simulateHidden(true)')
    page.evaluate('simulateHidden(false)')


def phone(browser, base, reader):
    start = base+game.ROUTE+'&beacon=w0000&style=classic&extra=discard#fragment'
    page, root = game.create(browser, start, 390, 844, init=SEED)
    hit = lambda label: tap(page, button(root, label))
    status = root.get_by_role('status')
    old = game.raw(page)
    original = page.evaluate('history.length')
    expect(status).to_contain_text('w0000')
    hit('静音')
    for _ in range(2):
        tap(page, game.by_text(root, '提示位置'))
    page.wait_for_timeout(480)
    hit('下一张海图')
    expect(status).to_contain_text('w0001')
    url = base+game.ROUTE+'&beacon=w0001&style=classic'
    assert page.url == url and page.evaluate('history.length') == original
    button(root, '分享').tap()
    expect(button(root, '已复制')).to_be_visible()
    assert page.evaluate('navigator.clipboard.readText()') == url
    current = game.capture(page, 'current')
    cycle(page)
    hit('回原局')
    expect(button(root, '声音')).to_be_attached()
    cycle(page)
    hit('暂停')
    hit('继续航行')
    page.wait_for_timeout(260)
    assert media(page) == [] and not chart(page)
    assert game.save(page)['music'] is True
    game.capture(page, 'muted')
    # A failed first play must not leave the audio element permanently broken.
    page.route('**/assets/lantern/harbor.mp3', lambda r: r.abort(), times=1)
    hit('声音')
    warning = root.get_by_text('音频暂不可用，仍可继续解谜')
    expect(warning).to_be_visible()
    hit('静音')
    hit('声音')
    expect(warning).not_to_be_attached()
    page.wait_for_function('lanternChecks.played.length===1')
    cycle(page)
    page.wait_for_function('lanternChecks.played.length>=3')
    page.wait_for_timeout(160)
    played = media(page)
    assert played == ['harbor.mp3']*3, played
    hit('静音')
    cycle(page)
    assert game.save(page)['music'] is False
    button(root, '输入题号').tap()
    field = root.get_by_role('textbox')
    field.fill('w99999')
    button(root, '开始挑战').tap()
    expect(root.get_by_role('alert')).to_be_visible()
    assert not chart(page)
    field.fill(' W0001 ')
    button(root, '开始挑战').tap()
    expect(status).to_contain_text('w0001')
    assert page.url == url and page.evaluate('history.length') == original
    raw = game.raw(page)
    assert raw != old and game.save(page)['music'] is False
    assert media(page) == played
    page.reload(wait_until='domcontentloaded')
    expect(status).to_contain_text('w0001')
    assert page.url == url and page.evaluate('history.length') == original
    assert media(page) == [] and game.raw(page) == raw
    for _ in range(4):
        hit('提示')
        tap(page, game.by_text(root, '提示位置'))
    expect(button(root, '下一张海图')).to_be_attached()
    page.wait_for_timeout(480)
    assert game.link(page, root, 'w0001') == url
    card = game.download(page, root, 'w0001')
    game.capture(page, 'won')
    assert game.raw(page) == raw
    game.close(page)
    report = {'layout':current, 'afterRetry':played, 'card':card, 'current':url}
    if reader:
        report['scan'] = helpers.read_card(browser, reader, card, url)
    return report


def navigation(browser, base):
    page, root = game.create(browser, base+game.ROUTE+'&style=night-harbor', 1440, 900, touch=False)
    button(root, '返回').click()
    launch = page.locator('.lantern-cover')
    expect(launch).to_be_visible()
    launch.click()
    expect(button(root, '选关')).to_be_attached()
    initial = page.evaluate('history.length')
    state = page.evaluate('history.state')
    assert state['hubSection'] == 'lantern'
    for code in ['c02', 'd20240229', 'w0000']:
        button(root, '输入题号').click()
        root.get_by_role('textbox').fill(code)
        page.keyboard.press('Enter')
        expect(root.get_by_role('textbox')).not_to_be_attached()
        assert chart(page) == [code]
        assert page.evaluate('history.length') == initial and page.evaluate('history.state') == state
    for _ in range(2):
        game.by_text(root, '提示位置').press('Enter')
    game.keys(root, '下一张海图')
    expect(root.get_by_role('status')).to_contain_text('w0001')
    assert page.evaluate('history.length') == initial
    page.go_back()
    expect(root).not_to_be_attached()
    expect(launch).to_be_visible()
    assert not chart(page)
    page.go_forward()
    expect(root.get_by_role('status')).to_contain_text('w0001')
    assert chart(page) == ['w0001']
    game.capture(page, 'forward')
    game.keys(root, '回原局')
    assert not chart(page) and page.evaluate('history.length') == initial
    page.reload(wait_until='domcontentloaded')
    expect(button(root, '选关')).to_be_attached()
    assert not chart(page)
    button(root, '返回').click()
    expect(launch).to_be_visible()
    assert not chart(page) and page.evaluate('history.length') == initial+1
    page.go_back()
    expect(button(root, '选关')).to_be_attached()
    page.go_back()
    expect(launch).to_be_visible()
    expect(root).not_to_be_attached()
    assert not chart(page)
    game.close(page)
    return {'switches':4, 'extraHistoryOnSwitch':0, 'forward':'w0001', 'back':'play'}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://localhost:49331')
    parser.add_argument('--qr-reader', type=Path, help='Existing local jsqr@1.4.0 dist/jsQR.js, with OpenCV')
    args = parser.parse_args()
    base = args.base.rstrip('/')
    if urlsplit(base).hostname not in ('127.0.0.1', '::1', 'localhost'):
        parser.error('local dev server required')
    OUT.mkdir(parents=True, exist_ok=True)
    game.OUT = OUT
    helpers.OUT = OUT
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        browser = Guest(chrome, base)
        report = {'version':chrome.version, 'phone':phone(browser, base, args.qr_reader)}
        print('Phone OK', report['phone'], flush=True)
        report['navigation'] = navigation(browser, base)
        assert not browser.writes, browser.writes
        report['writes'] = browser.writes
        print('History OK', report['navigation'], flush=True)
        chrome.close()
    (OUT/'browser.json').write_text(json.dumps(report, ensure_ascii=False, indent=2)+'\n', encoding='utf8')


if __name__ == '__main__':
    main()
