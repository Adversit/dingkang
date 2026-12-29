"""Check the public Astra instrument in Chrome. --cover captures the real stage as WebP."""
import argparse
import base64
from pathlib import Path
import re
import struct
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url', nargs='?', default='http://127.0.0.1:5175')
parser.add_argument('--case', choices=('desktop', 'touch', 'fallback', 'exhibit', 'clip', 'themes', 'all'), default='all',
                    help='themes requires the integrated workbench and runs separately from all')
parser.add_argument('--cover', action='store_true')
parser.add_argument('--out', type=Path, help='Write browser evidence to an isolated output directory')
parser.add_argument('--software-canvas', action='store_true', help='Use CPU raster for exact pixel assertions across canvas readback')
parser.add_argument('--external-check', action='store_true', help='Check decoded downloads with PyAV as well as Chrome')
args = parser.parse_args()
base = args.url.rstrip('/')
url = base + '/?space=play&demo=astra'
host = urlsplit(base)
out = args.out or Path('outputs/v7/astra') / (host.hostname if host.port in (None, 5175) else f'{host.hostname}-{host.port}')
out.mkdir(parents=True, exist_ok=True)


def button(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def launch(browser, width, height, *, reduced=False, failures=False, stamp=None):
    context = browser.new_context(viewport={'width': width, 'height': height}, has_touch=True,
                                  reduced_motion='reduce' if reduced else 'no-preference')
    if not failures:
        context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base)
    page = context.new_page()
    page.set_default_timeout(20000)
    errors = []
    if host.hostname in ('localhost','127.0.0.1','::1'):
        def guest(route):
            request=route.request
            destination=urlsplit(request.url)
            if request.method!='GET' or (destination.scheme in ('http','https') and destination.netloc!=host.netloc):
                errors.append('unexpected '+request.method+' '+destination.path[:70])
                return route.abort()
            if destination.path=='/api/hub/session':
                return route.fulfill(json={'authenticated':False,'userId':None})
            route.continue_()
        context.route('**/*',guest)
    page.on('pageerror', lambda exc: errors.append(str(exc)[:150]))
    # Observe actual samples on the output bus without recording the microphone
    # or writing any audio. Reject unexpected requests for real media access.
    page.add_init_script("""window.probe = {peak:0, devices:0, outputs:[], attacks:0, onsets:[], resizeErrors:0};
      window.addEventListener('error', event=>{
        if(event.message.startsWith('ResizeObserver loop'))probe.resizeErrors++
      });
      const play = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function(...args) {
        probe.attacks++;
        if (probe.onsets.at(-1) !== args[0]) probe.onsets.push(args[0]);
        return play.apply(this,args)
      };
      for (const name of ['getUserMedia','getDisplayMedia']) {
        if (navigator.mediaDevices) navigator.mediaDevices[name] = () => {
          probe.devices++; return Promise.reject(new Error('Not granted'));
        };
      }
      const connect = AudioNode.prototype.connect;
      AudioNode.prototype.connect = function (dest,...args) {
        if (dest === this.context.destination && !probe.outputs.includes(this.context)) {
          const ctx = this.context;
          probe.outputs.push(ctx);
          const analyser = ctx.createAnalyser();
          connect.call(this, analyser);
          const samples = new Float32Array(1024);
          const timer = setInterval(() => {
            if (ctx.state === 'closed') {clearInterval(timer);return;}
            analyser.getFloatTimeDomainData(samples);
            for (const sample of samples) probe.peak = Math.max(probe.peak, Math.abs(sample));
          }, 30);
        }
        return connect.call(this, dest, ...args);
      };""")
    if failures:
        page.add_init_script("""window.AudioContext=undefined;
          Object.defineProperty(navigator, 'clipboard', {value: undefined})""")
        page.route('**/assets/astra/1969.285.jpg', lambda route: route.abort())
    page.goto(url + ('&lens=not-a-recipe' if failures else '') + ('&indigo=' + stamp if stamp else ''), wait_until='domcontentloaded')
    studio = page.locator('section[aria-label="Astra 万花琴"]')
    expect(studio).to_be_visible(timeout=25000)
    canvas = studio.locator('canvas[role="button"]')
    expect(canvas).to_have_attribute('data-state', 'error' if failures else 'ready', timeout=20000)
    if not failures:
        page.wait_for_function("""canvas => !canvas.dataset.opening
            && canvas.getContext('2d').getImageData(540,540,1,1).data[3]>0""", arg=canvas.element_handle())
    return page, studio, canvas, errors


def check_width(page, studio):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), page.viewport_size
    assert studio.evaluate('el => el.scrollWidth <= el.clientWidth + 1'), page.viewport_size
    assert button(studio, '重置').evaluate('el => el.getBoundingClientRect().bottom <= innerHeight+1'), page.viewport_size


def sample(canvas):
    return canvas.evaluate("""e => {
      const pixels=e.getContext('2d').getImageData(320,320,440,440).data;
      let acc=0;
      for(let i=0;i<pixels.length;i+=156) acc=(Math.imul(acc,31)+pixels[i])|0;
      return acc;
    }""")


def score(studio):
    return studio.get_by_role('group', name='八拍旋律').locator('button').evaluate_all(
        "els=>els.map(el=>Number(el.getAttribute('aria-label').slice(-1))-1)")


def finish(page, errors):
    assert page.evaluate('probe.devices') == 0
    assert page.evaluate('probe.resizeErrors') == 0
    assert not errors, errors
    page.context.close()


def desktop(browser):
    page, studio, canvas, errors = launch(browser, 1440, 960)
    check_width(page, studio)
    status = studio.get_by_role('status', name='演奏反馈')
    speed = studio.get_by_role('slider')
    page.screenshot(path=out/'desktop.png')
    start = sample(canvas)
    assert start != 0
    assert page.evaluate('probe.outputs.length') == 0
    canvas.focus()
    canvas.press('ArrowLeft')
    canvas.press('Enter')
    page.wait_for_function('probe.peak > 0.001')
    assert sample(canvas) != start
    button(studio, '静音').click()
    page.wait_for_function('probe.outputs.every(c=>c.state==="closed")')
    button(studio, '重置').click()
    page.wait_for_timeout(130)
    assert sample(canvas) == start
    button(studio, '开启声音').click()
    button(studio, '云纹').click()
    expect(studio).to_have_attribute('data-film', '1')
    expect(canvas).to_have_attribute('data-state', 'ready')
    page.wait_for_timeout(150)
    assert sample(canvas) != start
    page.screenshot(path=out/'gold.png')
    button(studio, '百鸟').click()
    expect(studio).to_have_attribute('data-film', '2')
    expect(canvas).to_have_attribute('data-state', 'ready')
    page.wait_for_timeout(130)
    page.screenshot(path=out/'birds.png')
    box = canvas.bounding_box()
    page.mouse.move(box['x'] + box['width']*.28, box['y'] + box['height']*.55)
    page.mouse.down()
    page.mouse.move(box['x'] + box['width']*.79, box['y'] + box['height']*.32, steps=9)
    page.mouse.up()
    page.wait_for_timeout(120)
    attacks = page.evaluate('probe.attacks')
    speed.press('End')
    expect(speed).to_have_value('144')
    page.wait_for_timeout(80)
    assert page.evaluate('probe.attacks') == attacks
    previous = score(studio)
    with page.expect_download() as pending:
        button(studio, '保存图片').click()
    download = pending.value
    header = download.path().read_bytes()[:24]
    assert header[:8] == b'\x89PNG\r\n\x1a\n' and struct.unpack('>II', header[16:24]) == (1080,1080)
    button(studio, '分享旋律').click()
    expect(studio.get_by_role('status', name='导出反馈')).to_contain_text('已复制')
    link = page.evaluate('navigator.clipboard.readText()')
    query = parse_qs(urlsplit(link).query)
    assert set(query) == {'space', 'demo', 'lens'} and query['space'] == ['play'] and query['demo'] == ['astra']
    copied = page.context.new_page()
    copied.goto(link, wait_until='domcontentloaded')
    restored = copied.locator('section[aria-label="Astra 万花琴"]')
    expect(restored).to_have_attribute('data-film', '2', timeout=20000)
    expect(restored.get_by_role('slider')).to_have_value('144')
    assert score(restored) == previous
    copied.close()
    page.bring_to_front()
    button(studio, '重置').click()
    button(studio, '案例精选').click()
    works = page.get_by_role('dialog', name='GPT-6.3 Astra 案例精选')
    expect(button(works,'12 月 23–29 日')).to_have_attribute('aria-pressed','true')
    expect(works.get_by_role('link',name='打开短篇书架')).to_be_visible()
    button(works,'12 月 19–23 日').click()
    expect(works.locator('article')).to_have_count(3)
    expect(button(works,'12 月 19–23 日')).to_have_attribute('aria-pressed','true')
    for i,(day,source) in enumerate([(19,'community.openai.com'),(21,'www.reddit.com'),(23,'news.sulat.com')]):
        article=works.locator('article').nth(i)
        expect(article).to_contain_text('12 月 ' + str(day) + ' 日')
        link=article.locator('a[href^="https://"]')
        assert urlsplit(link.get_attribute('href')).hostname==source
        expect(link).to_have_attribute('rel','noopener noreferrer')
    paper=works.get_by_role('link',name='八音盒')
    assert paper.get_attribute('href')=='/?space=play&demo=music-box&lens=1.0.57.43.92.02354213'
    expect(paper).to_have_attribute('rel','noopener noreferrer')
    page.screenshot(path=out/'season.png')
    with page.context.expect_page() as opened:
        paper.click()
    box_page=opened.value
    expect(box_page.get_by_role('region',name='手摇八音盒')).to_be_visible(timeout=20000)
    expect(button(box_page,'哼成纸谱')).to_be_visible()
    assert box_page.evaluate('!window.opener && !document.referrer')
    box_page.close()
    page.bring_to_front()
    button(works,'试编排').click()
    expect(studio).to_have_attribute('data-mode','persistent')
    expect(studio).to_have_attribute('data-run','arrange')
    button(studio,'改成快曲').click()
    button(studio,'停止').click()
    button(studio,'案例精选').click()
    button(works,'12 月 19–23 日').click()
    button(works,'试听百鸟').click()
    expect(studio).to_have_attribute('data-film','2')
    expect(studio).to_have_attribute('data-run','loop')
    button(studio,'停止').click()
    button(studio,'案例精选').click()
    button(works,'12 月 13–17 日').click()
    expect(button(works,'12 月 13–17 日')).to_have_attribute('aria-pressed','true')
    expect(works.locator('article')).to_have_count(3)
    for day in [13, 14, 17]:
        expect(works).to_contain_text('12 月 ' + str(day) + ' 日')
    page.screenshot(path=out/'works.png')
    button(works, '试听云纹').click()
    expect(studio).to_have_attribute('data-run', 'loop')
    before = sample(canvas)
    page.wait_for_timeout(560)
    assert sample(canvas) != before
    button(studio, '停止').click()
    button(studio, '放大镜面').click()
    expect(studio).to_have_attribute('data-expanded', 'true')
    page.screenshot(path=out/'expanded.png')
    button(studio, '循环展陈').click()
    expect(studio).to_have_attribute('data-run', 'loop')
    expect(studio).to_have_attribute('data-show', 'true')
    expect(button(studio,'返回')).to_be_hidden()
    expect(canvas).to_be_focused()
    page.keyboard.press('Shift+Tab')
    expect(button(studio,'结束展陈')).to_be_focused()
    page.keyboard.press('Tab')
    expect(canvas).to_be_focused()
    page.keyboard.press('ArrowLeft')
    page.wait_for_timeout(650)
    page.screenshot(path=out/'show.png')
    page.keyboard.press('Escape')
    expect(studio).to_have_attribute('data-expanded', 'false')
    expect(studio).to_have_attribute('data-run', 'idle')
    button(studio, '放大镜面').click()
    button(studio, '收起镜面').click()
    expect(studio).to_have_attribute('data-expanded', 'false')
    button(studio, '重置').click()
    studio.get_by_role('button', name=re.compile('持续编排')).click()
    button(studio, '了解 Persistent 原理').click()
    lesson = studio.get_by_role('dialog')
    expect(lesson).to_contain_text('回头核对')
    expect(lesson.get_by_role('link', name='官方说明')).to_have_attribute('href', 'https://learn.chatgpt.com/docs/long-running-work')
    page.screenshot(path=out/'learn-persistent.png')
    button(lesson, '试着编一段慢曲').click()
    page.wait_for_function("e=>e.textContent.includes('第 2 拍')", arg=status.element_handle(), timeout=7000)
    button(studio, '改成快曲').click()
    expect(speed).to_have_value('126')
    page.wait_for_function("e=>e.textContent.includes('修订')", arg=status.element_handle(), timeout=10000)
    page.screenshot(path=out/'persistent.png')
    expect(status).to_contain_text('已核对', timeout=10000)
    assert score(studio) == [2,4,5,7,5,4,2,5]
    button(studio, '编一段慢曲').click()
    button(studio, '停止').click()
    stop = score(studio)
    page.wait_for_timeout(1050)
    assert stop == score(studio)
    expect(studio).to_have_attribute('data-run', 'idle')
    button(studio, '重置').click()
    studio.get_by_role('button', name=re.compile('口令控制')).click()
    button(studio, '了解 Skydive 原理').click()
    expect(lesson).to_contain_text('边听边看')
    expect(lesson).to_contain_text('ChatGPT 桌面端')
    expect(lesson).to_contain_text('不录音、不获取桌面画面')
    expect(lesson.get_by_role('link', name='官方说明')).to_have_attribute('href', 'https://openai.com/index/meet-skydive/')
    page.screenshot(path=out/'learn-skydive.png')
    button(lesson, '试着调节速度').click()
    expect(studio.locator('[data-aim="true"]')).to_have_count(1)
    button(studio, '取消口令').click()
    button(studio, '换成云纹').click()
    expect(button(studio, '云纹')).to_have_attribute('data-aim', 'true')
    button(studio, '改第三拍').click()
    expect(studio.locator('[data-aim="true"]')).to_have_count(1)
    page.screenshot(path=out/'skydive.png')
    expect(status).to_contain_text('第三拍已换音')
    expect(studio).to_have_attribute('data-film', '0')
    assert score(studio)[2] == 5
    button(studio, '换成云纹').click()
    button(studio, '取消口令').click()
    page.wait_for_timeout(1550)
    expect(studio).to_have_attribute('data-film', '0')
    button(studio, '再快一点').click()
    expect(speed).to_have_value('116')
    button(studio, '播放旋律').click()
    expect(studio).to_have_attribute('data-run', 'loop')
    page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'))""")
    expect(studio).to_have_attribute('data-motion', 'false')
    expect(studio).to_have_attribute('data-run', 'idle')
    page.wait_for_function('probe.outputs.every(c=>c.state==="closed")')
    page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
    button(studio, '播放旋律').click()
    button(studio, '返回').click()
    expect(studio).to_have_count(0)
    page.wait_for_function('probe.outputs.every(c=>c.state==="closed")')
    peak = page.evaluate('probe.peak')
    finish(page, errors)
    print('Desktop keyboard, mouse, PNG, URL restoration, modes, cancellation, simulated hide, exit OK. Peak', peak, flush=True)


def touch(browser):
    for width, height in [(390,844), (320,640), (812,375), (640,360)]:
        page, studio, canvas, errors = launch(browser, width, height, reduced=True)
        expect(studio).to_have_attribute('data-motion', 'false')
        check_width(page, studio)
        page.screenshot(path=out/f'touch-{width}.png', full_page=True)
        original = sample(canvas)
        rect = canvas.bounding_box()
        cdp = page.context.new_cdp_session(page)
        # Separate touch samples in time. A synthetic zero-duration swipe can
        # make Chrome suppress the click following an instantaneous fling.
        for event, x, y in [('touchStart', .27, .5), ('touchMove', .42, .42),
                            ('touchMove', .60, .28), ('touchMove', .75, .25)]:
            cdp.send('Input.dispatchTouchEvent', dict(type=event, touchPoints=[{
                'x': rect['x'] + x * rect['width'], 'y':rect['y'] + y * rect['height']}]))
            page.wait_for_timeout(85)
        cdp.send('Input.dispatchTouchEvent', dict(type='touchEnd',touchPoints=[]))
        page.wait_for_timeout(150)
        assert sample(canvas) != original
        assert score(studio)[5] == 5, score(studio)
        button(studio, '播放旋律').tap()
        expect(studio).to_have_attribute('data-run', 'loop')
        button(studio, '停止').tap()
        studio.get_by_role('button', name=re.compile('持续编排')).tap()
        check_width(page, studio)
        button(studio, '编一段慢曲').tap()
        button(studio, '改成快曲').tap()
        button(studio, '停止').tap()
        button(studio, '重置').tap()
        studio.get_by_role('button', name=re.compile('口令控制')).tap()
        check_width(page, studio)
        button(studio, '再快一点').tap()
        expect(studio.locator('[data-aim="true"]')).to_be_in_viewport()
        if width in (812,640):
            for cue in ['换成云纹', '再快一点', '改第三拍']:
                assert button(studio,cue).evaluate("""e=>e.getBoundingClientRect().top>=
                  (document.querySelector('.hub-topbar')?.getBoundingClientRect().bottom || 0)""")
        page.screenshot(path=out/f'touch-{width}-cue.png')
        button(studio, '取消口令').tap()
        button(studio, '案例精选').tap()
        cases=page.get_by_role('dialog', name='GPT-6.3 Astra 案例精选')
        assert cases.evaluate('d=>d.scrollWidth<=d.clientWidth+1')
        expect(button(cases,'12 月 23–29 日')).to_have_attribute('aria-pressed','true')
        expect(cases.get_by_role('link',name='打开短篇书架')).to_be_visible()
        page.screenshot(path=out/f'touch-{width}-launch.png')
        button(cases,'12 月 19–23 日').tap()
        page.screenshot(path=out/f'touch-{width}-season.png')
        button(cases,'12 月 13–17 日').tap()
        expect(button(cases,'试听云纹')).to_be_visible()
        page.screenshot(path=out/f'touch-{width}-works.png')
        button(cases,'12 月 19–23 日').tap()
        expect(button(cases,'试编排')).to_be_visible()
        button(page, '关闭案例精选').tap()
        button(studio, '放大镜面').tap()
        expect(studio).to_have_attribute('data-expanded', 'true')
        button(studio, '静音').tap()
        button(studio, '循环展陈').tap()
        expect(studio).to_have_attribute('data-show', 'true')
        expect(studio).to_have_attribute('data-run', 'loop')
        expect(button(studio, '结束展陈')).to_be_in_viewport()
        canvas.tap()
        page.wait_for_function('probe.outputs.every(c=>c.state==="closed")')
        page.screenshot(path=out/f'touch-{width}-show.png')
        button(studio, '结束展陈').tap()
        expect(studio).to_have_attribute('data-run', 'idle')
        button(studio, '收起镜面').tap()
        page.set_viewport_size({'width':height,'height':width})
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
        expect(studio).to_have_attribute('data-film', '0')
        finish(page, errors)
        print(width, height, 'touch, orientation, reduced motion and target visibility OK', flush=True)


def fallback(browser):
    page, studio, canvas, errors = launch(browser, 390, 844, failures=True)
    expect(studio).to_contain_text('分享参数有误')
    expect(studio).to_contain_text('镜片未能载入')
    page.screenshot(path=out/'failed.png',full_page=True)
    page.unroute('**/assets/astra/1969.285.jpg')
    button(studio, '重新载入').tap()
    expect(canvas).to_have_attribute('data-state', 'ready')
    canvas.tap()
    expect(studio).to_contain_text('声音暂不可用')
    button(studio, '录短片').tap()
    expect(studio).to_contain_text('不支持含声短片')
    button(studio, '分享旋律').tap()
    link = studio.get_by_role('textbox', name='旋律链接')
    expect(link).to_be_visible()
    assert 'demo=astra&lens=' in link.input_value()
    expect(studio).to_contain_text('手动复制')
    page.screenshot(path=out/'manual-link.png',full_page=True)
    finish(page, errors)
    print('Invalid recipe, missing art and retry, sound and clipboard unavailable OK', flush=True)


def exhibit(browser):
    page, studio, canvas, errors = launch(browser, 390, 844, reduced=True, stamp='18911')
    expect(studio).to_have_attribute('data-source', 'indigo')
    check_width(page, studio)
    before = sample(canvas)
    stamp_score = score(studio)
    page.screenshot(path=out/'indigo.png',full_page=True)
    button(studio, '分享旋律').tap()
    expect(studio).to_contain_text('已复制')
    linked = page.evaluate('navigator.clipboard.readText()')
    assert parse_qs(urlsplit(linked).query)['indigo'] == ['18911']
    page.goto(linked,wait_until='domcontentloaded')
    expect(studio).to_have_attribute('data-source', 'indigo',timeout=20000)
    expect(canvas).to_have_attribute('data-state', 'ready')
    assert score(studio) == stamp_score
    page.wait_for_function("e=>e.getContext('2d').getImageData(540,540,1,1).data[3]>0",arg=canvas.element_handle())
    assert sample(canvas) == before
    leaks = []
    page.on('request', lambda req: leaks.append(req.method) if req.method not in ('GET','HEAD') or 'local-check' in req.url else None)
    page.evaluate("""() => {window.privateImages=[]; window.photoBuffers=[];
      const open=window.createImageBitmap;
      window.createImageBitmap=async function(...args){
        const bitmap=await open.apply(this,args);privateImages.push(bitmap);return bitmap
      };
      const context=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(...args){
        if(this.width===1024 && this.height===1024)photoBuffers.push(this);
        return context.apply(this,args)
      }}""")
    dialog = studio.get_by_role('dialog',name='我的展品')
    upload = dialog.locator('input[type=file]')
    button(studio, '我的展品').tap()
    expect(dialog).to_contain_text('不上传')
    page.screenshot(path=out/'exhibit-import.png')
    data = (Path('public/assets/astra')/'1960.276.jpg').read_bytes()
    upload.set_input_files(dict(name='local-check.jpg',mimeType='image/jpeg',buffer=data))
    expect(studio).to_have_attribute('data-source','photo')
    first = score(studio)
    assert first != stamp_score
    page.wait_for_timeout(150)
    first_image = sample(canvas)
    assert first_image != before and first_image != 0
    page.screenshot(path=out/'exhibit.png',full_page=True)
    studio.get_by_role('group',name='八拍旋律').locator('button').first.tap()
    assert score(studio) != first
    button(studio,'重置').tap()
    assert score(studio) == first and sample(canvas) == first_image
    button(studio, '分享旋律').tap()
    warning = studio.get_by_role('dialog', name='仅分享旋律')
    expect(warning).to_contain_text('本地图片不会随链接发送')
    assert page.evaluate('navigator.clipboard.readText()') == linked
    button(warning, '仅分享旋律').tap()
    expect(studio).to_contain_text('不含本地图片')
    params = parse_qs(urlsplit(page.evaluate('navigator.clipboard.readText()')).query)
    assert set(params) == {'space','demo','lens'}
    assert params['lens'][0].split('.')[-1] == ''.join(str(n) for n in first)
    button(studio, '我的展品').tap()
    expect(dialog.get_by_role('img',name='本地展品的中心取景')).to_be_visible()
    expect(dialog.get_by_role('img',name='原始八拍的音高 ' + '、'.join(str(n+1) for n in first))).to_be_visible()
    assert page.evaluate('photoBuffers[0].isConnected')
    page.screenshot(path=out/'exhibit-score.png')
    upload.set_input_files(dict(name='local-check.png',mimeType='image/png',buffer=b'<svg>' + b' ' * 50 + b'</svg>'))
    expect(dialog.get_by_role('alert')).to_contain_text('静态')
    assert score(studio) == first and sample(canvas) == first_image
    upload.set_input_files(str(Path('public/assets/astra/cover.webp').resolve()))
    expect(dialog).not_to_be_visible()
    assert not page.evaluate('photoBuffers.some(x=>x.isConnected)')
    assert score(studio) != first
    button(studio, '我的展品').tap()
    button(dialog, '撤销替换').tap()
    assert score(studio) == first
    page.wait_for_timeout(140)
    assert sample(canvas) == first_image
    button(studio, '我的展品').tap()
    button(dialog, '移除图片').tap()
    expect(studio).to_have_attribute('data-source','indigo')
    assert score(studio) == stamp_score
    assert page.evaluate('privateImages.length===2 && privateImages.every(bitmap=>bitmap.width===0)')
    assert page.evaluate('photoBuffers.length===2 && photoBuffers.every(buffer=>buffer.width===0)')
    # Delay a file read until the visitor closes the dialog or hides the tab.
    page.evaluate("""() => {
      const read=File.prototype.arrayBuffer;
      File.prototype.arrayBuffer = function () {
        return new Promise(resolve => window.finishRead = () => resolve(read.call(this)));
      };
    }""")
    for hide in (False,True):
        button(studio, '我的展品').tap()
        upload.set_input_files(dict(name='local-check.jpg',mimeType='image/jpeg',buffer=data))
        expect(dialog).to_contain_text('正在读取')
        if hide:
            page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
              document.dispatchEvent(new Event('visibilitychange'))""")
            expect(dialog).to_contain_text('已取消读取')
            page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
        button(dialog,'关闭我的展品').tap()
        page.evaluate('finishRead()')
        page.wait_for_timeout(150)
        expect(studio).to_have_attribute('data-source','indigo')
        assert page.evaluate('privateImages.length===2')
        assert score(studio) == stamp_score
    assert not leaks, leaks
    finish(page, errors)
    print('Indigo link, local-only image, misleading image header, replacement, undo, removal and released buffers OK',flush=True)


def inspect_video(path):
    import av
    with av.open(str(path)) as movie:
        assert len(movie.streams.video) == len(movie.streams.audio) == 1
        video, audio = movie.streams.video[0], movie.streams.audio[0]
        assert (video.width, video.height) == (1080, 1080)
        times, frames, samples, peak = [], set(), 0, 0.
        for frame in movie.decode():
            if isinstance(frame, av.VideoFrame):
                times.append(frame.time)
                frames.add(frame.reformat(32, 32, format='gray').to_ndarray().tobytes())
            else:
                samples += frame.samples
                peak = max(peak, float(abs(frame.to_ndarray()).max()))
        duration = samples / audio.rate
        assert len(frames) > 4 and 2.8 < duration < 6.5 and peak > .001
        assert times[-1]-times[0] > 2.4 and abs(times[-1]-times[0]-duration) < 1
        print('PyAV', av.__version__, video.name, audio.name, len(times), 'frames,',
              round(times[-1]-times[0],2), 's video,', round(duration,2), 's audio, peak', round(peak,3), flush=True)


def clip(browser):
    page, studio, canvas, errors = launch(browser, 1280, 860)
    page.evaluate("""() => {window.trackChecks=[];window.recordedURLs=[];window.releasedURLs=[];
      const start=MediaRecorder.prototype.start;
      MediaRecorder.prototype.start=function(...args){
        trackChecks.push(this.stream.getTracks());return start.apply(this,args);
      };
      const create=URL.createObjectURL,release=URL.revokeObjectURL;
      URL.createObjectURL=data=>{
        const url=create(data);
        if(data.type.startsWith('video/'))recordedURLs.push({url,type:data.type,size:data.size});
        return url;
      };
      URL.revokeObjectURL=url=>{releasedURLs.push(url);release(url)};}""")
    button(studio, '录短片').click()
    page.wait_for_function('trackChecks.length===1')
    button(studio, '取消录制').click()
    page.wait_for_function("trackChecks[0].every(t=>t.readyState==='ended')")
    button(studio, '录短片').click()
    page.wait_for_function('trackChecks.length===2')
    page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'))""")
    page.wait_for_function("trackChecks[1].every(t=>t.readyState==='ended')")
    page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
    expect(studio).to_have_attribute('data-run','idle')
    assert page.evaluate('recordedURLs.length') == 0
    button(studio,'静音').click()
    button(studio,'录短片').click()
    expect(studio).to_contain_text('开启声音')
    assert page.evaluate('trackChecks.length') == 2
    button(studio,'开启声音').click()
    studio.get_by_role('slider').press('End')
    page.evaluate('probe.onsets=[];probe.peak=0')
    button(studio,'录短片').click()
    page.wait_for_function('trackChecks.length===3')
    expect(studio).to_contain_text('正在录制第')
    dialog = studio.get_by_role('dialog',name='八拍短片')
    expect(dialog).to_be_visible(timeout=15000)
    video = dialog.locator('video')
    page.wait_for_function('video=>video.readyState>=1',arg=video.element_handle())
    onsets = page.evaluate('probe.onsets')
    assert len(onsets) == 8 and page.evaluate('probe.peak') > .001, onsets
    print('Recorded performance, beat intervals in milliseconds:',[round(1000*(b-a)) for a,b in zip(onsets,onsets[1:])],flush=True)
    page.wait_for_function('probe.outputs.every(c=>c.state==="closed")')
    assert video.evaluate('video=>[video.videoWidth,video.videoHeight]') == [1080,1080]
    await_tracks = page.evaluate("trackChecks.map(tracks=>tracks.map(t=>[t.kind,t.readyState]).sort())")
    assert await_tracks == [[['audio','ended'],['video','ended']]] * 3, await_tracks
    meta = page.evaluate('recordedURLs.filter(x=>!releasedURLs.includes(x.url)).map(({size,type})=>({size,type}))')
    assert len(meta)==1 and meta[0]['size']>10000, meta
    video.evaluate('video=>{video.muted=true;return video.play()}')
    page.wait_for_function('v=>v.currentTime>.24 && v.getVideoPlaybackQuality().totalVideoFrames>1',arg=video.element_handle())
    assert video.evaluate("v=>v.webkitAudioDecodedByteCount>0 || v.mozHasAudio || v.audioTracks?.length>0")
    video.evaluate('v=>v.pause()')
    page.screenshot(path=out/'clip-preview.png')
    assert dialog.get_by_role('link').get_attribute('download').endswith(('.webm','.mp4'))
    with page.expect_download() as saved:
        dialog.get_by_role('link').click()
    path=saved.value.path()
    assert saved.value.suggested_filename.endswith(('.mp4','.webm')) and path.stat().st_size==meta[0]['size']
    if args.external_check:
        inspect_video(path)
    button(dialog,'放弃短片').click()
    page.wait_for_function('recordedURLs.every(x => releasedURLs.includes(x.url))')
    finish(page,errors)
    print('Short live capture, preview, cancellation, visibility, two decoded tracks, URL revoked; downloaded bytes verified',meta,flush=True)


def themes(browser):
    page, studio, canvas, errors = launch(browser, 1280, 840, stamp='23093')
    expect(studio).to_have_attribute('data-source','indigo')
    switcher = page.get_by_role('radiogroup',name='界面风格')
    expect(switcher).to_be_visible()
    motion = button(page,'场景动效开关')
    expect(motion).to_be_enabled()
    if motion.get_attribute('aria-pressed') == 'true':
        motion.click()
    expect(studio).to_have_attribute('data-motion','false')
    button(studio, '我的展品').click()
    studio.locator('input[type=file]').set_input_files(str(Path('public/assets/astra/1960.276.jpg').resolve()))
    expect(studio).to_have_attribute('data-source','photo')
    canvas.press('ArrowRight')
    canvas.press('Enter')
    studio.get_by_role('slider').press('Home')
    tune = score(studio)
    photo = sample(canvas)
    original = canvas.element_handle()
    for theme,title in [('classic','经典工作台'), ('kinetic','灵感轨道'), ('cozy','暖居小镇'), ('night-harbor','夜航实验室')]:
        entry = switcher.get_by_role('radio',name='切换为'+title)
        entry.click()
        expect(entry).to_have_attribute('aria-checked','true')
        expect(studio).to_have_attribute('data-source','photo')
        expect(studio.get_by_role('slider')).to_have_value('60')
        assert original.evaluate('node=>node.isConnected')
        assert score(studio) == tune and sample(canvas) == photo
        assert parse_qs(urlsplit(page.url).query)['indigo'] == ['23093']
        page.screenshot(path=out/f'theme-{theme}.png')
    motion.click()
    expect(studio).to_have_attribute('data-motion','true')
    assert not errors,errors
    assert page.evaluate('probe.resizeErrors') == 0
    button(studio,'播放旋律').click()
    switcher.get_by_role('radio',name='切换为经典工作台').click()
    expect(studio).to_have_attribute('data-run','loop')
    button(studio,'停止').click()
    button(studio,'返回').click()
    expect(studio).to_have_count(0)
    query = parse_qs(urlsplit(page.url).query)
    assert 'lens' not in query and 'indigo' not in query
    finish(page,errors)
    print('Integrated theme switches, motion preference, private photo, tune, playback and clean exit OK',flush=True)


def cover(browser):
    page, studio, canvas, errors = launch(browser, 1600, 900, reduced=True)
    button(studio, '放大镜面').click()
    expect(studio).to_have_attribute('data-expanded', 'true')
    page.add_style_tag(content="""section[aria-label="Astra 万花琴"] :is(header, button, [role=status]) {
      visibility: hidden !important;
    }""")
    page.wait_for_timeout(250)
    assert sample(canvas) != 0
    image = page.context.new_cdp_session(page).send('Page.captureScreenshot', dict(format='webp',quality=94))
    (out/'cover.webp').write_bytes(base64.b64decode(image['data']))
    finish(page, errors)
    print('Browser capture:', out/'cover.webp')


with sync_playwright() as playwright:
    flags=['--disable-webgl']
    if args.software_canvas:
        flags.append('--disable-accelerated-2d-canvas')
    chrome = playwright.chromium.launch(channel='chrome', args=flags)
    print('Chrome', chrome.version, 'WebGL disabled', flush=True)
    if args.cover:
        cover(chrome)
    elif args.case == 'themes':
        themes(chrome)
    else:
        for case in [desktop,touch,fallback,exhibit,clip]:
            if args.case in ('all',case.__name__):
                case(chrome)
    chrome.close()
