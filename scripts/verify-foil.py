"""Playwright acceptance of the public foil studio, downloaded cards and calendar."""
from argparse import ArgumentParser
from datetime import datetime, timezone, timedelta
import hashlib
import json
from pathlib import Path
import re
import time
from urllib.parse import unquote, urlsplit
from zipfile import ZipFile

from PIL import Image, ImageStat
from playwright.sync_api import expect, sync_playwright


parser = ArgumentParser()
parser.add_argument('base')
parser.add_argument('--out', type=Path, required=True)
parser.add_argument('--widths', nargs='+', type=int, default=[1440, 390, 320])
parser.add_argument('--channel', default='chrome')
args = parser.parse_args()
out = args.out.resolve()
out.mkdir(parents=True, exist_ok=True)
url = args.base.rstrip('/') + '/studio/foil'
tz = timezone(timedelta(hours=8))
draft = {
    'title': '春江花月夜', 'when': '2028-02-29T19:30', 'venue': '文艺厅,南门;二层',
    'guest': '致春风', 'note': '月光落在纸上。</script><b>春天</b>$& 🎐', 'host': '晚风合奏团',
}
old_title = '试稿不会进入交付件'
result = {'url': url, 'started': datetime.now(tz).isoformat(), 'checks': []}


def record(**fields):
    item = dict(fields, at=datetime.now(tz).isoformat())
    result['checks'].append(item)
    (out / 'checks.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    print(json.dumps(item, ensure_ascii=False), flush=True)


def profile(w):
    return dict(viewport={'width': w, 'height': 900 if w > 600 else (568 if w == 320 else 844)},
                has_touch=w < 600, is_mobile=w < 600, accept_downloads=True)


def actual(control, w):
    control.tap() if w < 600 else control.click()


def download(page, control, w, name):
    with page.expect_download(timeout=30000) as dl:
        actual(control, w)
    item = dl.value
    assert item.failure() is None and item.suggested_filename.endswith(Path(name).suffix), item.failure()
    path = out / name
    item.save_as(path)
    assert path.stat().st_size > 0
    return path


def check_png(path, is_front):
    with Image.open(path) as img:
        img.load()
        assert img.format == 'PNG' and img.size == (1440, 2016), (img.size, img.format)
        assert min(ImageStat.Stat(img).stddev[:3]) > 18, 'blank image'
        # The cover illustration spreads across a wide field. The back has a medallion above a letter.
        sample = [img.getpixel((x, y))[:3] for x in range(160, 1280, 12) for y in range(155, 1110, 12)]
        highlights = sum(r > 155 and g > 124 for r, g, _ in sample) / len(sample)
        assert (highlights > .09) if is_front else (highlights < .09), highlights
    return {'bytes': path.stat().st_size, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
            'highlights': round(highlights, 3)}


def fit(page, frame):
    for view in (page, frame):
        size = view.evaluate('[innerWidth,document.documentElement.scrollWidth]')
        assert size[1] <= size[0] + 1, size
    shown = frame.locator('#card').bounding_box()
    assert shown and shown['width'] >= 196 and shown['height'] > 266, shown


def observe(page, errors, requests):
    page.set_default_timeout(17000)
    page.on('pageerror', lambda error: errors.append(str(error)[:250]))
    page.on('request', lambda req: requests.append((req.url, req.post_data or '')))


def button(page, label):
    return page.get_by_role('button', name=label, exact=True)


def field(page, label):
    return page.get_by_label(label, exact=True)


def wait_for_player(page):
    p = page.locator('iframe[title="请柬预览"]')
    p.wait_for(state='attached', timeout=30000)
    frame = p.element_handle().content_frame()
    frame.wait_for_selector('html[data-side="front"]', timeout=30000)
    return frame


def drag(page, frame, w):
    card = frame.locator('#card')
    rect = card.bounding_box()
    center = rect['y'] + rect['height'] * .48
    before = card.get_attribute('style')
    x = rect['x'] + rect['width'] * .18
    distance = rect['width'] * .65
    if w < 600:
        cdp = page.context.new_cdp_session(page)

        def finger(kind, xx):
            cdp.send('Input.dispatchTouchEvent', {
                'type': kind,
                'touchPoints': [] if kind == 'touchEnd' else [{'x': xx, 'y': center}],
            })
        finger('touchStart', x)
        for i in range(1, 9):
            finger('touchMove', x + distance * i / 8)
        page.wait_for_timeout(280)
        finger('touchEnd', x + distance)
        cdp.detach()
    else:
        page.mouse.move(x, center)
        page.mouse.down()
        page.mouse.move(x + distance, center, steps=14)
        page.wait_for_timeout(310)
        page.mouse.up()
    after = card.get_attribute('style')
    assert before != after, (before, after)
    expect(frame.locator('html')).to_have_attribute('data-side', 'front')
    assert '背面' in card.get_attribute('aria-label'), 'drag toggled the face'


def payload(html, guest=None):
    content = html.read_text(encoding='utf-8')
    assert old_title not in content and '<b>春天' not in content
    data = re.search(r'<script type="application/json" id="invitation">(.*?)</script>', content)
    parsed = json.loads(data.group(1))
    assert set(parsed) == {'card', 'calendar'}
    assert parsed['card'] == dict(draft, design='orbit', guest=guest or draft['guest']), parsed['card']
    return parsed


def check_offline(browser, html, w, guest=None):
    data = payload(html,guest)
    stem = f'{w}-batch' if guest else str(w)
    with browser.new_context(**profile(w), offline=True) as ctx:
        page, errors, requests = ctx.new_page(), [], []
        observe(page, errors, requests)
        page.goto(html.as_uri(), wait_until='load')
        expect(page.locator('html')).to_have_attribute('data-design', 'orbit')
        expect(page.locator('#reading')).to_contain_text(draft['venue'])
        expect(page.locator('#reading')).to_contain_text(draft['title'])
        fit(page, page)
        page.screenshot(path=str(out / f'{stem}-recipient.png'))
        actual(page.locator('#flip'), w)
        expect(page.locator('html')).to_have_attribute('data-side', 'back')
        expect(page.locator('#reading')).to_contain_text(draft['note'])
        expect(page.locator('#reading')).to_contain_text(guest or draft['guest'])
        page.wait_for_timeout(380)
        page.screenshot(path=str(out / f'{stem}-recipient-back.png'))
        actual(button(page, '读文字'), w)
        message = page.locator('#letter').text_content()
        assert draft['note'] in message and draft['when'].replace('T', ' ') in message
        assert '北京时间' in message and page.locator('b').count() == 0
        actual(button(page,'回到请柬'), w)
        calendar = download(page, page.get_by_role('link', name='下载日历'), w, f'{stem}-invite.ics')
        raw = calendar.read_bytes()
        assert raw.decode('utf-8') == data['calendar']
        assert raw.startswith(b'BEGIN:VCALENDAR\r\n') and raw.endswith(b'END:VCALENDAR\r\n')
        assert b'DTSTART:20280229T113000Z\r\n' in raw
        assert max(map(len, raw.split(b'\r\n'))) <= 75
        assert '春江花月夜 · 文艺厅\\,南门\\;二层' in raw.decode('utf-8').replace('\r\n ', '')
        assert all(draft[key].encode() not in raw for key in ('guest', 'note', 'host'))
        assert not [req for req in requests if urlsplit(req[0]).scheme in ('http', 'https')], requests
        assert not errors, errors
        record(width=w, fromBatch=bool(guest), offline=True, http=0, html=html.stat().st_size, calendar=len(raw))


def check_batch(browser, page, w, requests):
    guests = ['松风', 'CON', '../北斗', '霜降*', '松风', '清\u202e辉', '</script>']
    if w > 600:
        guests.extend('来客' + str(i).zfill(2) for i in range(8,51))
    actual(button(page,'批量制卡'),w)
    names = field(page,'称呼名单')
    save = button(page,'下载 ZIP')
    expect(names).to_have_value('')
    expect(save).to_be_disabled()
    names.fill('日影\t第二列')
    expect(save).to_be_disabled()
    expect(page.locator('#foil-batch-status')).to_contain_text('多列')
    names.fill('花' * 13)
    expect(save).to_be_disabled()
    names.fill('新月\n' * 51)
    expect(save).to_be_disabled()
    names.fill('\n'.join(guests))
    expect(save).to_be_enabled()
    page.screenshot(path=str(out / f'{w}-batch.png'))
    package = download(page, save, w, f'{w}-invites.zip')
    expect(names).to_be_hidden()
    actual(button(page,'批量制卡'),w)
    expect(names).to_have_value('')
    actual(button(page,'关闭名单'),w)
    extracted = out / f'{w}-example.html'
    with ZipFile(package) as archive:
        assert archive.testzip() is None
        assert len(archive.namelist()) == len(set(archive.namelist())) == len(guests)
        frame = None
        for i, name in enumerate(archive.namelist()):
            assert name.startswith(f'{i+1:02d}-') and name.endswith('.html')
            assert not re.search(r'[\\/:*?"<>|\u202e]',name)
            content = archive.read(name).decode('utf8')
            data = json.loads(re.search(r'<script type="application/json" id="invitation">(.*?)</script>',content).group(1))
            assert data['card'] == dict(draft,design='orbit',guest=guests[i])
            assert draft['guest'] not in content and old_title not in content
            # The body outside the sole JSON block must be byte-for-byte identical for all guests.
            layout = re.sub(r'<script type="application/json" id="invitation">.*?</script>', '', content)
            if frame is None:
                frame = layout
            assert frame == layout and set(data) == {'card','calendar'}
            assert not any(g in data['calendar'] for g in guests)
            if i == 2:
                extracted.write_bytes(archive.read(name))
    assert not [req for req in requests if any(g in unquote(''.join(req)) for g in ('霜降*','../北斗', '来客46'))]
    record(width=w, zipped=len(guests), bytes=package.stat().st_size)
    check_offline(browser,extracted,w,guest=guests[2])


def recovery(browser):
    """Inject known failures, without changing the product or invoking real account APIs."""
    with browser.new_context(**profile(390), reduced_motion='reduce') as ctx:
        ctx.add_init_script("""(()=>{
          const nativeContext=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(kind,...rest){
            if(kind==='webgl2')return null;
            return nativeContext.call(this,kind,...rest);
          };
          const nativeBlob=HTMLCanvasElement.prototype.toBlob;
          let rejectNext=true;
          HTMLCanvasElement.prototype.toBlob=function(callback,...rest){
            if(rejectNext){
              rejectNext=false;
              window.completeFailure=()=>callback(null);
            }else nativeBlob.call(this,callback,...rest);
          };
          Object.defineProperty(navigator, 'clipboard',{value:{writeText:async()=>{throw Error('simulated')}}});
        })()""")
        ctx.route('**/assets/foil/surface.js',lambda r:r.fulfill(status=503,body='Unavailable'),times=1)
        page, errors, requests = ctx.new_page(), [], []
        observe(page, errors, requests)
        page.goto(url, wait_until='domcontentloaded')
        title = field(page,'活动名称')
        title.fill('为春天留一封信')
        expect(button(page,'下载互动请柬')).to_be_disabled()
        button(page,'重新载入').tap()
        frame = wait_for_player(page)
        expect(frame.locator('html')).to_have_attribute('data-driver','canvas')
        expect(frame.locator('#reading')).to_contain_text('为春天留一封信')
        expect(frame.locator('#light')).to_be_hidden()
        face = frame.locator('#card')
        initial = face.get_attribute('style')
        page.wait_for_timeout(420)
        assert face.get_attribute('style') == initial
        page.screenshot(path=str(out/'flat-reduced.png'))
        face.tap()
        expect(frame.locator('html')).to_have_attribute('data-side','back')
        field(page,'寄语').fill('把山风寄给你。\n\n愿你平安。')
        guest = field(page,'称呼')
        guest.fill('')
        field(page,'署名').fill('')
        expect(button(page,'下载互动请柬')).to_be_enabled()
        button(page,'保存背面图').tap()
        frame.wait_for_function("typeof completeFailure==='function'")
        expect(button(page,'下载互动请柬')).to_be_disabled()
        expect(button(page,'批量制卡')).to_be_disabled()
        frame.evaluate('completeFailure()')
        expect(page.locator('main').get_by_role('alert')).to_contain_text('图片生成失败')
        picture = download(page, button(page,'保存背面图'), 390, 'flat-back.png')
        check_png(picture,False)
        html = download(page, button(page,'下载互动请柬'),390,'flat-invite.html')
        page.locator('header').scroll_into_view_if_needed()
        button(page,'Astra 手记').tap()
        button(page,'复制提示词').tap()
        expect(page.get_by_role('dialog').get_by_role('status')).to_contain_text('请复制选中的文字')
        assert field(page,'试做一张自己的请柬').evaluate('e=>e.selectionEnd-e.selectionStart===e.value.length')
        ctx.set_offline(True)
        page.goto(html.as_uri())
        expect(page.locator('html')).to_have_attribute('data-driver','canvas')
        page.locator('#card').tap()
        expect(page.locator('#reading')).to_contain_text('愿你平安')
        expect(page.locator('#letter')).to_contain_text('为春天留一封信')
        assert '把山风寄给你。\n\n愿你平安。' in page.locator('#letter').text_content()
        assert not errors,errors
        record(retry=['initial 503','null PNG','clipboard denied'], reduced=True, canvasOffline=True)

    with browser.new_context(**profile(390), reduced_motion='reduce') as ctx:
        page = ctx.new_page()
        page.goto(url, wait_until='domcontentloaded')
        frame = wait_for_player(page)
        expect(frame.locator('html')).to_have_attribute('data-driver','webgl2')
        frame.locator('canvas').evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
        expect(frame.locator('html')).to_have_attribute('data-driver','canvas')
        button(page,'花蝶').tap()
        expect(frame.locator('html')).to_have_attribute('data-design','bloom')
        check_png(download(page,button(page,'保存正面图'),390,'context-lost.png'),True)
        record(contextLost='switched to Canvas and saved image')


def background(browser, html):
    # An unmanaged Chrome tab lets the browser dispatch trusted visibility events.
    cdp = browser.new_browser_cdp_session()
    send = cdp.send
    context = send('Target.createBrowserContext')['browserContextId']
    tab = {'browserContextId':context, 'url':'about:blank'}
    first = send('Target.createTarget',dict(tab,url=html.as_uri()))['targetId']
    target = send('Target.attachToTarget',{'targetId':first})['sessionId']
    replies = {}

    def receive(event):
        data = json.loads(event['message'])
        if 'id' in data:
            replies[data['id']] = data

    cdp.on('Target.receivedMessageFromTarget',receive)

    def js(source):
        message = json.dumps({'id':1,'method':'Runtime.evaluate','params':{'expression':source,'returnByValue':True}})
        send('Target.sendMessageToTarget',{'sessionId':target,'message':message})
        deadline = time.monotonic() + 8
        while 1 not in replies:
            assert time.monotonic() < deadline, source
            send('Target.getTargets')
        response = replies.pop(1)['result']
        assert 'exceptionDetails' not in response,response
        return response['result'].get('value')

    def wait(condition):
        deadline = time.monotonic()+15
        while not js(condition):
            assert time.monotonic()<deadline,condition
            time.sleep(.06)

    try:
        wait("document.documentElement?.dataset.side === 'front'")
        js("""window.events=[];window.stops=0;
          const oldCancel=window.cancelAnimationFrame;
          window.cancelAnimationFrame=id=>{if(id)stops++;oldCancel(id)};
          document.addEventListener('visibilitychange',e=>events.push([e.isTrusted,document.hidden]));
          window.cardStyle=()=>document.getElementById('card').style.transform;
          window.initial=cardStyle()""")
        wait('cardStyle() !== initial')
        second = send('Target.createTarget',tab)['targetId']
        send('Target.activateTarget',{'targetId':second})
        wait('document.hidden && events.length===1')
        hidden = js('cardStyle()')
        time.sleep(.29)
        assert js('cardStyle()') == hidden and js('stops>0')
        send('Target.activateTarget',{'targetId':first})
        wait('!document.hidden && events.length===2')
        wait('cardStyle() !== '+json.dumps(hidden))
        assert js('events') == [[True,True],[True,False]]
        record(trustedVisibility=js('events'), pausedAndResumed=True)
    finally:
        send('Target.disposeBrowserContext',{'browserContextId':context})
        cdp.detach()


def exercise(browser, w):
    with browser.new_context(**profile(w)) as ctx:
        # Keep the user's system clipboard untouched.
        ctx.add_init_script("""Object.defineProperty(navigator, 'clipboard', {value:{
          writeText: async value => { window.copiedPrompt=value }
        }})""")
        page, errors, requests = ctx.new_page(), [], []
        observe(page, errors, requests)
        page.goto(url, wait_until='domcontentloaded')
        frame = wait_for_player(page)
        expect(button(page, '下载互动请柬')).to_be_enabled()
        expect(frame.locator('html')).to_have_attribute('data-driver', 'webgl2')
        fit(page, frame)
        actions = button(page, '下载互动请柬').bounding_box()
        height = page.viewport_size['height']
        if w >= 390:
            assert actions['y'] + actions['height'] <= height, actions
        page.screenshot(path=str(out / f'{w}-start.png'))
        actual(frame.locator('#light'), w)
        card = frame.locator('#card')
        page.wait_for_timeout(130)
        idle = card.get_attribute('style')
        page.wait_for_timeout(260)
        assert idle == card.get_attribute('style'), 'pause did not stop animation'
        drag(page, frame, w)
        page.screenshot(path=str(out / f'{w}-drag.png'))
        if w > 600:
            card.focus()
            card.press('ArrowLeft')
            page.wait_for_timeout(230)
            assert card.get_attribute('style') != idle
            card.press('Enter')
        else:
            card.tap()
        expect(button(page,'背面 · 寄语')).to_have_attribute('aria-pressed','true')
        expect(frame.locator('html')).to_have_attribute('data-side','back')
        actual(button(page,'正面 · 活动'), w)
        expect(frame.locator('html')).to_have_attribute('data-side','front')
        actual(button(page,'花蝶'), w)
        expect(frame.locator('html')).to_have_attribute('data-design','bloom')
        page.wait_for_timeout(380)
        page.screenshot(path=str(out / f'{w}-bloom.png'))
        actual(button(page,'星航'), w)
        expect(frame.locator('html')).to_have_attribute('data-design','orbit')
        title = field(page,'活动名称')
        title.fill('')
        expect(button(page, '下载互动请柬')).to_be_disabled()
        title.fill('月' * 13)
        expect(button(page, '保存正面图')).to_be_disabled()
        actual(button(page,'背面 · 寄语'), w)
        actual(page.locator('#foil-issue button'), w)
        expect(title).to_be_focused()
        title.fill(old_title)
        title.fill(draft['title'])
        field(page, '时间').fill(draft['when'])
        field(page, '地点').fill(draft['venue'])
        expect(frame.locator('#reading')).to_contain_text(draft['venue'])
        actual(button(page,'背面 · 寄语'), w)
        field(page,'称呼').fill(draft['guest'])
        field(page,'寄语').fill('春' * 49)
        expect(button(page,'下载互动请柬')).to_be_disabled()
        field(page,'寄语').fill(draft['note'])
        field(page,'署名').fill(draft['host'])
        expect(button(page,'下载互动请柬')).to_be_enabled()
        expect(frame.locator('#reading')).to_contain_text(draft['note'])
        fit(page, frame)
        back = download(page, button(page,'保存背面图'), w, f'{w}-back.png')
        actual(button(page,'正面 · 活动'), w)
        front = download(page, button(page,'保存正面图'), w, f'{w}-front.png')
        assert front.read_bytes() != back.read_bytes()
        check_batch(browser,page,w,requests)
        html = download(page, button(page,'下载互动请柬'), w, f'{w}-invite.html')
        assert urlsplit(page.url).query == ''
        notes = button(page,'Astra 手记')
        notes.scroll_into_view_if_needed()
        # On short touch screens move the page before pressing a header control.
        page.wait_for_function('scrollY === 0')
        actual(notes, w)
        actual(button(page,'复制提示词'), w)
        copied = page.evaluate('window.copiedPrompt')
        assert 'WebGL' in copied and '1440' in copied and draft['title'] not in copied
        actual(button(page,'关闭手记'), w)
        assert not errors, errors
        assert not [u for u,data in requests if any(draft[k] in u+data for k in ('title','guest','note'))]
        record(width=w, gesture='touch' if w < 600 else 'mouse+keyboard', downloadBottom=actions['y']+actions['height'],
               front=check_png(front, True), back=check_png(back, False))
        check_offline(browser, html, w)
        actual(page.get_by_role('link', name='工作台', exact=True),w)
        page.wait_for_url(re.compile(r'/.+\?space=portfolio|/\?space=portfolio'),wait_until='commit')
        assert urlsplit(page.url).path == '/' and urlsplit(page.url).query == 'space=portfolio'
        record(width=w, returned=True)


with sync_playwright() as pw, pw.chromium.launch(channel=args.channel, args=['--enable-unsafe-swiftshader']) as browser:
    record(browser=browser.version, channel=args.channel)
    for width in args.widths:
        exercise(browser, width)
    recovery(browser)
    background(browser, out / f'{args.widths[0]}-invite.html')
