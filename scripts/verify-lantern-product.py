"""Run a live Chrome verification against the local site. No account, ad or external sharing."""
import argparse
import json
import re
import struct
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

OUT = Path(__file__).resolve().parents[1] / 'outputs' / 'v7' / 'lantern'
KEY = 'dingkang.lantern.v1'
ROUTE = '/?space=play&demo=lantern'
VISIBLE = r"""
window.lanternChecks={frames:0, played:[], paused:[], text:[], errors:[]};
addEventListener('error',e=>lanternChecks.errors.push(e.message));
addEventListener('unhandledrejection',e=>lanternChecks.errors.push(String(e.reason)));
const draw=CanvasRenderingContext2D.prototype.fillText;
CanvasRenderingContext2D.prototype.fillText=function(value,...args){
  if(this.canvas.isConnected){
    if(value==='潮汐灯港'||value==='水路弹奏')lanternChecks.frames++;
    lanternChecks.text.push(value);
    if(lanternChecks.text.length>120)lanternChecks.text.splice(0,60);
  }
  return draw.call(this,value,...args);
};
const play=HTMLMediaElement.prototype.play;
HTMLMediaElement.prototype.play=function(){
  const src=this.src.split('/').pop(),rate=this.playbackRate;
  const result=play.call(this);
  result.then(()=>lanternChecks.played.push([src,rate]),()=>{});
  return result;
};
const pause=HTMLMediaElement.prototype.pause;
HTMLMediaElement.prototype.pause=function(){
  lanternChecks.paused.push(this.src.split('/').pop());
  return pause.call(this);
};
window.simulateHidden = hidden=>{
  Object.defineProperty(document,'hidden',{configurable:true,value:hidden});
  document.dispatchEvent(new Event('visibilitychange'));
};
"""


def button(root, name):
    return root.get_by_role('button', name=name, exact=True)


def by_text(root, pattern):
    return root.get_by_role('button', name=re.compile(pattern)).first


def tap(page, control):
    box = control.bounding_box()
    assert box, control
    page.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)


def keys(root, name):
    button(root, name).press('Enter')


def create(browser, url, width, height, *, touch=True, low_motion=False, init='', pixel_ratio=1):
    context = browser.new_context(viewport={'width': width, 'height': height}, device_scale_factor=pixel_ratio,
                                  has_touch=touch, is_mobile=touch and min(width, height) <= 430,
                                  reduced_motion='reduce' if low_motion else 'no-preference')
    origin = urlsplit(url)
    context.grant_permissions(['clipboard-write', 'clipboard-read'], origin=origin.scheme + '://' + origin.netloc)
    page = context.new_page()
    page.set_default_timeout(8500)
    page.add_init_script(VISIBLE + '\n' + init)
    page.goto(url, wait_until='domcontentloaded')
    root = page.get_by_role('dialog', name='潮汐灯港')
    expect(root).to_be_visible(timeout=20000)
    expect(root.locator('[data-control]').first).to_be_attached()
    page.wait_for_function("document.fonts.status==='loaded'")
    return page, root


def capture(page, tag):
    page.wait_for_timeout(140)
    layout = page.evaluate("""() => {
        const canvas = document.querySelector('dialog[open] canvas').getBoundingClientRect();
        const targets = [...document.querySelectorAll('[data-control]')].map(node=>node.getBoundingClientRect());
        const outside = targets.filter(b=>b.x<canvas.x-1||b.right>canvas.right+1||b.y<canvas.y-1||b.bottom>canvas.bottom+1);
        return {count:targets.length, clipped:outside.length, minHeight:Math.min(...targets.map(x=>x.height)),
          overflow:document.documentElement.scrollWidth-innerWidth, frame:[innerWidth,innerHeight]};
    }""")
    assert layout['count'] > 0 and not layout['clipped'] and layout['overflow'] <= 1, (tag, layout)
    assert layout['minHeight'] >= 29, (tag, layout)
    page.screenshot(path=OUT / f'{tag}.png', scale='css')
    return layout


def close(page):
    errors = page.evaluate('lanternChecks.errors')
    assert not errors, errors
    page.context.close()


def raw(page):
    return page.evaluate('(key)=>localStorage.getItem(key)', KEY)


def save(page):
    return json.loads(raw(page))


def link(page, root, expected):
    keys(root, '分享同题')
    page.wait_for_function("async code=>(await navigator.clipboard.readText()).includes('beacon='+code)", arg=expected)
    value = page.evaluate('navigator.clipboard.readText()')
    parts = urlsplit(value)
    query = parse_qs(parts.query)
    assert parts.path == '/' and not parts.fragment
    assert set(query) <= {'space', 'demo', 'style', 'beacon'}
    assert query['space'] == ['play'] and query['demo'] == ['lantern'] and query['beacon'] == [expected]
    return value


def download(page, root, beacon, prefix=''):
    with page.expect_download() as pending:
        keys(root, '保存战绩')
    download = pending.value
    assert download.suggested_filename == f'lantern-{beacon}.png'
    path = OUT / (prefix + download.suggested_filename)
    download.save_as(path)
    data = path.read_bytes()
    assert data[:8] == b'\x89PNG\r\n\x1a\n'
    assert struct.unpack('!II', data[16:24]) == (1080, 1440)
    assert len(data) > 40000
    return {'file': path.name, 'bytes': len(data), 'size': [1080, 1440]}


def welcome(browser, base, report):
    page, root = create(browser, base + ROUTE + '&style=cozy&campaign=private-note#local', 390, 844, pixel_ratio=3)
    report['first'] = capture(page, 'first-phone')
    assert page.evaluate('devicePixelRatio') == 3
    report['phoneCanvas'] = root.locator('canvas').evaluate('c=>[c.width,c.height]')
    assert report['phoneCanvas'][0] == 975
    assert page.evaluate('lanternChecks.played') == []
    button(root, '分享').tap()
    expect(button(root, '已复制')).to_be_visible()
    assert 'demo=lantern' in page.evaluate('navigator.clipboard.readText()')
    tap(page, button(root, '声音'))
    page.wait_for_function("lanternChecks.played.some(([name])=>name==='harbor.mp3')")
    tap(page, button(root, '暂停'))
    expect(button(root, '继续航行')).to_be_attached()
    assert 'harbor.mp3' in page.evaluate('lanternChecks.paused')
    tap(page, button(root, '继续航行'))
    mid = by_text(root, '第2行第2列灯岛')
    tap(page, mid)
    expect(button(root, '下一关')).to_be_attached()
    page.wait_for_function("lanternChecks.played.some(([name])=>name==='win.mp3')")
    assert save(page)['best'] == {'01': 3}
    page.wait_for_timeout(500)
    report['won'] = capture(page, 'won-phone')
    original = save(page)['rounds']['01']
    shared = link(page, root, 'c01')
    assert parse_qs(urlsplit(shared).query)['style'] == ['cozy']
    report['card'] = download(page, root, 'c01')
    tap(page, button(root, '水路弹奏'))
    page.wait_for_function("lanternChecks.played.some(([name,p])=>name==='turn.mp3'&&p===1.25)")
    page.wait_for_function("lanternChecks.played.some(([name,p])=>name==='light.mp3'&&p===1.125)")
    count = page.evaluate('lanternChecks.played.length')
    tap(page, by_text(root, '第2行第2列灯岛，弹奏'))
    page.wait_for_function('n=>lanternChecks.played.length>n', arg=count)
    assert page.evaluate('lanternChecks.played.at(-1)') == ['light.mp3', 1.125]
    report['music'] = page.evaluate('lanternChecks.played')
    capture(page, 'water-instrument')
    tap(page, button(root, '再播一次'))
    tap(page, button(root, '返回战绩'))
    assert save(page)['rounds']['01'] == original
    tap(page, button(root, '下一关'))
    tap(page, button(root, '提示'))
    tap(page, by_text(root, '提示位置'))
    assert save(page)['rounds']['02']['moves'] == 1
    page.evaluate('simulateHidden(true)')
    before = raw(page)
    count = page.evaluate('lanternChecks.frames')
    page.wait_for_timeout(1250)
    assert page.evaluate('lanternChecks.frames') == count and raw(page) == before
    page.evaluate('simulateHidden(false)')
    page.emulate_media(reduced_motion='reduce')
    page.wait_for_timeout(250)
    count = page.evaluate('lanternChecks.frames')
    page.wait_for_timeout(920)
    report['reducedFramesIn920ms'] = page.evaluate('lanternChecks.frames') - count
    assert report['reducedFramesIn920ms'] <= 2
    tap(page, button(root, '撤销'))
    assert save(page)['rounds']['02']['moves'] == 0
    tap(page, button(root, '提示'))
    tap(page, by_text(root, '提示位置'))
    tap(page, button(root, '选关'))
    tap(page, button(root, '往期潮汐'))
    capture(page, 'archive-phone')
    tap(page, by_text(root, r'^\d{2}-\d{2}$'))
    expect(button(root, '回原局')).to_be_attached()
    original = save(page)
    tap(page, button(root, '提示'))
    tap(page, by_text(root, '提示位置'))
    assert save(page) == original
    tap(page, button(root, '回原局'))
    button(root, '输入题号').tap()
    field = root.get_by_role('textbox')
    field.fill('d20260229')
    button(root, '开始挑战').tap()
    expect(root.get_by_role('alert')).to_have_text(re.compile('有效日期'))
    field.fill(' C21 ')
    button(root, '开始挑战').tap()
    expect(button(root, '回原局')).to_be_attached()
    tap(page, button(root, '试转'))
    tap(page, by_text(root, '贝壳联动'))
    expect(by_text(root, '再点确认')).to_be_attached()
    capture(page, 'shell-preview')
    page.set_viewport_size({'width': 844, 'height': 390})
    page.wait_for_timeout(220)
    report['rotated'] = capture(page, 'shell-landscape')
    tap(page, button(root, '取消试转'))
    tap(page, button(root, '回原局'))
    assert save(page)['rounds']['02']['moves'] == 1
    page.reload()
    expect(button(root, '暂停')).to_be_attached()
    assert save(page)['active'] == '02' and save(page)['rounds']['02']['moves'] == 1
    restored = raw(page)
    page.keyboard.press('Escape')
    expect(root).not_to_be_visible()
    close(page)
    return shared, restored


def recipient(browser, shared, stored, report):
    seed = 'localStorage.setItem(' + json.dumps(KEY) + ',' + json.dumps(stored) + ');'
    page, root = create(browser, shared.replace('style=cozy', 'style=kinetic'), 1440, 900,
                        touch=False, low_motion=True, init=seed)
    report['desktop'] = capture(page, 'challenge-desktop')
    expect(button(root, '回原局')).to_be_attached()
    page.keyboard.press('ArrowRight')
    expect(by_text(root, '第2行第2列灯岛')).to_be_focused()
    page.keyboard.press('ArrowLeft')
    expect(by_text(root, '第2行第1列岛屿')).to_be_focused()
    page.keyboard.press('ArrowRight')
    page.keyboard.press('Enter')
    expect(button(root, '回到原局')).to_be_focused()
    assert raw(page) == stored
    page.keyboard.press('Enter')
    expect(button(root, '选关')).to_be_attached()
    assert raw(page) == stored and 'beacon' not in parse_qs(urlsplit(page.url).query)
    keys(root, '选关')
    by_text(root, '每日一题').press('Enter')
    day = save(page)['active']
    assert day.startswith('daily-')
    capture(page, 'daily-desktop')
    moves = 0
    while not button(root, '查看航海图').count():
        assert moves < 80
        keys(root, '提示')
        mark = by_text(root, '提示位置')
        expect(mark).to_be_focused()
        page.keyboard.press('Enter')
        moves += 1
    board = save(page)
    assert board['rounds'][day]['moves'] == moves and board['best'][day] == 3 and board['best']['01'] == 3
    code = 'd' + day[6:].replace('-', '')
    daily = link(page, root, code)
    report['daily'] = {'day': day, 'moves': moves, 'card': download(page, root, code)}
    keys(root, '水路弹奏')
    capture(page, 'daily-instrument')
    keys(root, '返回战绩')
    close(page)
    page, root = create(browser, daily, 844, 390)
    expect(button(root, '回原局')).to_be_attached()
    assert raw(page) is None
    expect(root.get_by_role('status')).to_contain_text(day[6:])
    capture(page, 'daily-guest-landscape')
    tap(page, button(root, '提示'))
    tap(page, by_text(root, '提示位置'))
    assert raw(page) is None
    close(page)


def sizes(browser, base, report):
    for width, height in [(320, 568), (568, 320), (844, 390), (1280, 720)]:
        page, root = create(browser, base + ROUTE + '&style=night-harbor', width, height, low_motion=True)
        tag = f'{width}x{height}'
        report[tag] = capture(page, tag + '-start')
        tap(page, button(root, '暂停'))
        capture(page, tag + '-pause')
        tap(page, button(root, '继续航行'))
        mid = by_text(root, '第2行第2列灯岛')
        if width == 1280:
            # Keep the existing site regression's physical tap, independent of semantic button layout.
            box = root.locator('canvas').bounding_box()
            scale = min(box['width'] / 390, box['height'] / 730)
            page.touchscreen.tap(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2 + 51 * scale)
        else:
            tap(page, mid)
        expect(button(root, '下一关')).to_be_attached()
        capture(page, tag + '-result')
        keys(root, '水路弹奏')
        capture(page, tag + '-melody')
        tap(page, button(root, '返回战绩'))
        tap(page, button(root, '选关'))
        capture(page, tag + '-map')
        tap(page, by_text(root, '每日一题'))
        capture(page, tag + '-daily')
        close(page)


def recover(browser, base, report):
    failure = r"""
      const original=HTMLCanvasElement.prototype.toBlob;
      window.denyDownload=true;
      HTMLCanvasElement.prototype.toBlob=function(done,...args){
        if(this.width===1080&&denyDownload)done(null);
        else original.call(this,done,...args);
      };
      Object.defineProperty(navigator,'clipboard',{configurable:true,
        value:{writeText:async()=>{throw new DOMException('declined','NotAllowedError')}}});
      localStorage.setItem('dingkang.lantern.v1','{broken');
    """
    page, root = create(browser, base + ROUTE + '&style=classic&beacon=c99&hidden=omit', 390, 844, init=failure)
    expect(root.get_by_role('status')).to_contain_text('存档读取失败')
    expect(root.get_by_role('status')).to_contain_text('题号无效')
    tap(page, by_text(root, '第2行第2列灯岛'))
    keys(root, '分享同题')
    field = root.get_by_role('textbox')
    expect(field).to_be_visible()
    assert field.input_value() == base + ROUTE + '&beacon=c01&style=classic'
    assert field.evaluate('f=>f.selectionStart===0&&f.selectionEnd===f.value.length')
    capture(page, 'copy-fallback')
    page.keyboard.press('Escape')
    expect(root.get_by_role('textbox')).not_to_be_attached()
    keys(root, '保存战绩')
    expect(root.get_by_role('status')).to_contain_text('战绩图片未生成')
    page.evaluate('window.denyDownload=false')
    report['retry'] = download(page, root, 'c01')
    keys(root, '下一关')
    assert raw(page) == '{broken'
    close(page)

    page, root = create(browser, base + ROUTE + '&style=classic&beacon=c01&beacon=c15', 390, 844)
    expect(root.get_by_role('status')).to_contain_text('题号无效')
    page.route('**/assets/lantern/*.mp3', lambda route: route.abort())
    tap(page, button(root, '声音'))
    expect(root.get_by_text('音频暂不可用，仍可继续解谜')).to_be_visible()
    tap(page, by_text(root, '第2行第2列灯岛'))
    expect(button(root, '下一关')).to_be_attached()
    close(page)


def qr_readers(browser, base, report, reader_path):
    """Optional independent readers, supplied locally. No outside requests or credentials."""
    import base64
    import hashlib
    import cv2
    import numpy as np
    assert hashlib.sha256(reader_path.read_bytes()).hexdigest() == 'bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859'
    reader = browser.new_context(offline=True)
    isolated = reader.new_page()
    isolated.add_script_tag(path=reader_path)
    detector = cv2.QRCodeDetector()
    results = {}

    def check(label, data, url):
        opencv, _, _ = detector.detectAndDecode(cv2.imdecode(np.frombuffer(data, dtype=np.uint8), cv2.IMREAD_COLOR))
        assert opencv == url, (label, 'OpenCV', opencv, url)
        decoded = isolated.evaluate("""async payload=>{
            const image = new Image();
            image.src = 'data:image/png;base64,' + payload;
            await image.decode();
            const canvas=document.createElement('canvas');
            canvas.width=image.width;canvas.height=image.height;
            const c=canvas.getContext('2d');
            c.drawImage(image,0,0);
            const raw=c.getImageData(0,0,image.width,image.height);
            return jsQR(raw.data,raw.width,raw.height)?.data;
        }""", base64.b64encode(data).decode('ascii'))
        assert decoded == url, (label, 'jsQR', decoded, url)
        results[label] = url

    for field, style in [(report['retry'], 'classic'), (report['daily']['card'], 'kinetic')]:
        image = OUT / field['file']
        code = image.stem.removeprefix('lantern-')
        check(image.name, image.read_bytes(), base + ROUTE + '&beacon=' + code + '&style=' + style)

    page, _ = create(browser, base + ROUTE, 390, 844)
    paths = ['/?space=portfolio&view=show&work=' + name + '&style=night-harbor'
             for name in ['agent', 'research', 'hometown', 'astra']]
    paths.extend(['/?app=xilizhuang-koutou', '/?space=play&demo=astra&indigo=65534',
                  '/?space=play&demo=bloom', '/?space=play&demo=tide'])
    images = page.evaluate("""async paths=>{
        const {drawShareQr}=await import('/lib/hub/share-qr.ts');
        const c=document.createElement('canvas');
        c.width=c.height=360;
        const ctx=c.getContext('2d');
        return paths.map(path=>{
            if(!drawShareQr(ctx,path,0,0,360))throw Error(path);
            return c.toDataURL().split(',')[1];
        });
    }""", paths)
    for i, (path, pixels) in enumerate(zip(paths, images, strict=True)):
        check('360-' + str(i), base64.b64decode(pixels), base + path)
    close(page)
    reader.close()
    report['qrReadback'] = {'opencv': cv2.__version__, 'jsQR': '1.4.0', 'verified': results}

    # A stale chunk after a new site deploy must still produce an image with the human-readable code.
    page, root = create(browser, base + ROUTE, 390, 844)
    page.route('**/lib/hub/share-qr.ts*', lambda route: route.abort())
    tap(page, by_text(root, '第2行第2列灯岛'))
    report['offlineCard'] = download(page, root, 'c01', 'offline-')
    expect(root.get_by_role('status')).to_contain_text('扫码暂不可用')
    keys(root, '下一关')
    assert save(page)['active'] == '02'
    close(page)


def main():
    args = argparse.ArgumentParser()
    args.add_argument('--base', default='http://127.0.0.1:5175')
    args.add_argument('--channel', default='chrome')
    args.add_argument('--qr-reader', type=Path, help='Optional local jsqr@1.4.0 dist/jsQR.js; requires OpenCV and dev server')
    options = args.parse_args()
    base = options.base.rstrip('/')
    OUT.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel=options.channel)
        report = {'browser': browser.version, 'base': base}
        try:
            shared, stored = welcome(browser, base, report)
            print('Phone, archive, audio, lifecycle, rotation and restore OK', flush=True)
            recipient(browser, shared, stored, report)
            print('Keyboard, shared chart, full daily solution and guest restore OK', flush=True)
            sizes(browser, base, report)
            print('Landscape and short viewports OK', flush=True)
            recover(browser, base, report)
            print('Clipboard, storage, invalid chart, media and PNG fallbacks OK', flush=True)
            if options.qr_reader:
                qr_readers(browser, base, report, options.qr_reader)
                print('PNG, portfolio and demo QR readback with OpenCV and offline jsQR OK', flush=True)
        finally:
            browser.close()
    evidence = json.dumps(report, ensure_ascii=False, indent=2)
    (OUT / 'browser.json').write_text(evidence + '\n', encoding='utf-8')
    print(evidence)


if __name__ == '__main__':
    main()
