"""Anonymous Chrome smoke for the two-whale challenge and the existing Lantern product."""
import argparse
import base64
import hashlib
import importlib.util
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

spec = importlib.util.spec_from_file_location('lantern', Path(__file__).with_name('verify-lantern-product.py'))
game = importlib.util.module_from_spec(spec)
spec.loader.exec_module(game)
OUT = Path(__file__).resolve().parents[1] / 'outputs' / 'v8' / 'lantern'
button, by_text, tap, keys = game.button, game.by_text, game.tap, game.keys
route = game.ROUTE


class Guest:
    """Use the product tests' real Chrome contexts with an explicit guest session and no outgoing writes."""
    def __init__(self, browser, base):
        self.browser = browser
        self.netloc = urlsplit(base).netloc
        self.writes = []

    def new_context(self, **options):
        context = self.browser.new_context(service_workers='block', **options)
        context.route('**/*', self.guard)
        return context

    def guard(self, request):
        target = urlsplit(request.request.url)
        if request.request.method != 'GET':
            self.writes.append(request.request.method)
            return request.abort()
        if target.netloc != self.netloc:
            return request.abort()
        if target.path == '/api/hub/session':
            return request.fulfill(json={'authenticated': False, 'userId': None})
        if target.path.startswith('/api/'):
            return request.abort()
        return request.continue_()


def read_card(browser, reader, card, expected):
    """Read back the entire downloaded PNG with both engines, without network access."""
    import cv2
    import numpy as np
    assert hashlib.sha256(reader.read_bytes()).hexdigest() == 'bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859'
    data = (OUT / card['file']).read_bytes()
    image = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    decoded, _, _ = cv2.QRCodeDetector().detectAndDecode(image)
    assert decoded == expected, ('OpenCV', decoded, expected)
    context = browser.new_context(offline=True)
    page = context.new_page()
    page.add_script_tag(path=reader)
    value = page.evaluate("""async data=>{
      const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();
      const canvas=document.createElement('canvas');canvas.width=img.width;canvas.height=img.height;
      const c=canvas.getContext('2d');c.drawImage(img,0,0);
      return jsQR(c.getImageData(0,0,img.width,img.height).data,img.width,img.height)?.data;
    }""", base64.b64encode(data).decode('ascii'))
    assert value == expected, ('jsQR', value, expected)
    context.close()
    return {'opencv': cv2.__version__, 'jsQR': '1.4.0', 'decoded': value}


def phone(browser, base, report, reader):
    page, root = game.create(browser, base + route + '&style=cozy&campaign=drop#omit', 390, 844, pixel_ratio=3)
    status = root.get_by_role('status')
    hit = lambda name: tap(page, button(root, name))
    touch = lambda pattern: tap(page, by_text(root, pattern))
    touch('提示位置')
    expect(button(root, '跳潮双鲸')).to_be_attached()
    page.wait_for_timeout(450)
    report['entry'] = game.capture(page, 'entrance')
    original = game.raw(page)
    assert game.save(page)['best'] == {'01': 3}
    hit('跳潮双鲸')
    expect(status).to_contain_text('w0000')
    assert page.evaluate('lanternChecks.played') == []
    report['first'] = game.capture(page, 'lesson')
    hit('声音')
    page.wait_for_function("lanternChecks.played.some(([name])=>name==='harbor.mp3')")
    touch('第3行第2列固定鲸岛')
    expect(status).to_contain_text('不用转动')
    hit('试转')
    touch('第3行第1列')
    expect(by_text(root, '第3行第4列固定鲸岛东已亮')).to_be_attached()
    expect(status).to_contain_text('试转后')
    hit('取消试转')
    expect(by_text(root, '第3行第4列固定鲸岛东未亮')).to_be_attached()
    touch('提示位置')
    page.wait_for_function("lanternChecks.played.some(([n,p])=>n==='turn.mp3'&&p===0.75)")
    page.wait_for_function("lanternChecks.played.some(([n,p])=>n==='light.mp3'&&p===1.5)")
    expect(status).to_contain_text('双鲸已传光')
    hit('撤销')
    expect(by_text(root, '第3行第1列灯岛北南未亮，提示位置')).to_be_attached()
    touch('提示位置')
    page.wait_for_timeout(250)
    report['relay'] = game.capture(page, 'relay')
    hit('暂停')
    expect(button(root, '继续航行')).to_be_attached()
    hit('继续航行')
    page.evaluate('simulateHidden(true)')
    count = page.evaluate('lanternChecks.frames')
    page.wait_for_timeout(450)
    assert page.evaluate('lanternChecks.frames') == count
    assert 'harbor.mp3' in page.evaluate('lanternChecks.paused')
    page.evaluate('simulateHidden(false)')
    touch('提示位置')
    expect(button(root, '下一张海图')).to_be_attached()
    hit('下一张海图')
    expect(button(root, '下一张海图')).to_be_attached()
    page.wait_for_timeout(600)
    report['result'] = game.capture(page, 'result')
    expect(status).to_contain_text('2 步，3 颗星光')
    assert game.raw(page) == original
    share = game.link(page, root, 'w0000')
    assert share == base + route + '&beacon=w0000&style=cozy'
    card = game.download(page, root, 'w0000')
    report['card'] = card
    if reader:
        report['scan'] = read_card(browser, reader, card, share)
        share = report['scan']['decoded']
    page.evaluate('lanternChecks.played.length=0')
    hit('水路弹奏')
    page.wait_for_function('lanternChecks.played.length>=4')
    phrase = page.evaluate('lanternChecks.played')
    assert phrase == [['light.mp3', 1], ['turn.mp3', .75], ['light.mp3', 1.5], ['light.mp3', 1.5]], phrase
    touch('第3行第2列鲸岛')
    page.wait_for_function('lanternChecks.played.length>=5')
    touch('第3行第4列鲸岛')
    page.wait_for_function('lanternChecks.played.length>=6')
    report['phrase'] = page.evaluate('lanternChecks.played')
    assert report['phrase'][4:] == phrase[1:3]
    report['instrument'] = game.capture(page, 'instrument')
    hit('返回战绩')
    hit('下一张海图')
    expect(status).to_contain_text('w0001')
    button(root, '分享').tap()
    expect(button(root, '已复制')).to_be_visible()
    report['next'] = page.evaluate('navigator.clipboard.readText()')
    assert report['next'] == share.replace('w0000', 'w0001')
    report['second'] = game.capture(page, 'second')
    hit('回原局')
    assert game.raw(page) == original
    expect(button(root, '下一关')).to_be_attached()
    expect(button(root, '分享')).to_be_visible()
    game.close(page)
    return share, original


def desktop(browser, link, original, report):
    seed = 'localStorage.setItem(' + json.dumps(game.KEY) + ',' + json.dumps(original) + ')'
    page, root = game.create(browser, link, 1440, 900, touch=False, low_motion=True, init=seed)
    page.keyboard.press('ArrowRight')
    expect(by_text(root, '第3行第1列灯岛')).to_be_focused()
    page.keyboard.press('Enter')
    expect(by_text(root, '第3行第5列灯岛')).to_be_focused()
    page.keyboard.press('Enter')
    expect(button(root, '下一张海图')).to_be_focused()
    page.keyboard.press('Enter')
    expect(root.get_by_role('status')).to_contain_text('w0001')
    expect(by_text(root, '提示位置')).to_be_focused()
    report['desktop'] = game.capture(page, 'desktop')
    count = page.evaluate('lanternChecks.frames')
    page.wait_for_timeout(1050)
    report['reducedFrames'] = page.evaluate('lanternChecks.frames') - count
    assert report['reducedFrames'] <= 2
    for _ in range(4):
        keys(root, '提示')
        expect(by_text(root, '提示位置')).to_be_focused()
        page.keyboard.press('Enter')
    expect(root.get_by_role('status')).to_contain_text('4 步，3 颗星光')
    keys(root, '再玩一次')
    expect(root.get_by_role('status')).to_contain_text('w0001')
    keys(root, '回原局')
    assert game.raw(page) == original and 'beacon' not in page.url
    assert page.evaluate('lanternChecks.played') == []
    expect(button(root, '下一关')).to_be_attached()
    game.close(page)


def fallback(browser, base, report):
    denied = """Object.defineProperty(navigator,'clipboard',{value:{writeText:async()=>{throw Error('declined')}}})"""
    page, root = game.create(browser, base + route + '&style=classic', 320, 568, init=denied)
    page.route('**/lib/hub/share-qr.ts*', lambda r: r.abort())
    tap(page, button(root, '选关'))
    game.capture(page, 'narrow-map')
    tap(page, button(root, '跳潮双鲸'))
    expect(root.get_by_role('status')).to_contain_text('w0000')
    button(root, '分享').tap()
    field = root.get_by_role('textbox')
    expect(field).to_have_value(base + route + '&beacon=w0000&style=classic')
    assert field.evaluate('f=>f.selectionStart===0&&f.selectionEnd===f.value.length')
    game.capture(page, 'narrow-copy')
    button(root, '返回游戏').tap()
    report['narrow'] = game.capture(page, 'narrow')
    button(root, '输入题号').tap()
    field.fill('w00001')
    button(root, '开始挑战').tap()
    expect(root.get_by_role('alert')).to_contain_text('四位数字')
    field.fill(' W0000 ')
    button(root, '开始挑战').tap()
    expect(field).not_to_be_attached()
    page.set_viewport_size({'width': 568, 'height': 320})
    expect(root.locator('canvas')).to_have_css('width', '568px')
    report['landscape'] = game.capture(page, 'landscape')
    for _ in range(2):
        tap(page, by_text(root, '提示位置'))
    expect(button(root, '下一张海图')).to_be_attached()
    page.wait_for_timeout(450)
    report['landscapeResult'] = game.capture(page, 'landscape-result')
    report['fallback'] = game.download(page, root, 'w0000', 'offline-')
    expect(root.get_by_role('status')).to_contain_text('扫码暂不可用')
    keys(root, '回到原局')
    assert game.save(page)['best'] == {}
    assert list(game.save(page)['rounds']) == ['01']
    game.close(page)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:49331')
    parser.add_argument('--channel', default='chrome')
    parser.add_argument('--qr-reader', type=Path, help='Local jsqr@1.4.0 dist/jsQR.js plus OpenCV for independent scans')
    parser.add_argument('--include-previous', action='store_true', help='Also run 009 from verify-lantern-product.py')
    options = parser.parse_args()
    base = options.base.rstrip('/')
    if urlsplit(base).hostname not in ('localhost', '127.0.0.1', '::1'):
        parser.error('Use a local dev server')
    OUT.mkdir(exist_ok=True, parents=True)
    game.OUT = OUT
    with sync_playwright() as playwright:
        engine = playwright.chromium.launch(channel=options.channel)
        browser = Guest(engine, base)
        report = {'chrome': engine.version}
        try:
            share, original = phone(browser, base, report, options.qr_reader)
            print('Phone, guest save, audio and same-chart sharing OK', flush=True)
            desktop(browser, share, original, report)
            print('Keyboard, second chart, reduced motion and return OK', flush=True)
            fallback(browser, base, report)
            print('Narrow portrait, landscape, clipboard and QR fallback OK', flush=True)
            if options.include_previous:
                game.OUT = OUT / 'previous'
                game.OUT.mkdir(exist_ok=True)
                old = report['previous'] = {}
                link, stored = game.welcome(browser, base, old)
                game.recipient(browser, link, stored, old)
                game.sizes(browser, base, old)
                game.recover(browser, base, old)
                if options.qr_reader:
                    game.qr_readers(browser, base, old, options.qr_reader)
                print('009 regression OK', flush=True)
            assert not browser.writes, browser.writes
            report['outgoingWrites'] = browser.writes
        finally:
            engine.close()
    (OUT / 'browser.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(OUT / 'browser.json')


if __name__ == '__main__':
    main()
