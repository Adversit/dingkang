"""Exercise public works from a fresh guest profile. Writes screenshots and summaries only."""
from argparse import ArgumentParser
from pathlib import Path
from hashlib import sha256
import base64
import json
import re
from urllib.parse import urlsplit, parse_qsl

from playwright.sync_api import sync_playwright, expect

themes = ('classic', 'night-harbor', 'kinetic', 'cozy')
sizes = {320: 640, 390: 844, 812: 375, 1440: 900}
actions = {'astra': '打开万花琴', 'hometown': '进村逛一逛', 'research': '打开证据对照', 'agent': '开始推演'}
targets = {'hometown': 'xilizhuang-koutou', 'research': 'zhizheng-research', 'agent': 'agent-architecture-journey'}
parser = ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:5173')
parser.add_argument('--out', default='outputs/v7/portfolio')
parser.add_argument('--themes', nargs='+', choices=themes, default=themes)
parser.add_argument('--widths', nargs='+', type=int, choices=sizes, default=list(sizes))
parser.add_argument('--cases', nargs='+', choices=['gallery','launch','workbench','recovery'], default=['gallery','launch','workbench'])
parser.add_argument('--check-card', action='store_true')
parser.add_argument('--scan', action='store_true', help='Decode the downloaded invitation with OpenCV')
parser.add_argument('--qr-reader', type=Path, help='Optional local jsQR 1.4.0 bundle for a second offline scan')
args = parser.parse_args()
if args.qr_reader:
    assert sha256(args.qr_reader.read_bytes()).hexdigest() == 'bc40c8a15196236b2314db0856f72ca0b49980cd5413b8c852a7349f5fee0859'
if args.scan:
    import cv2
    import numpy as np
base = args.base.rstrip('/')
out = Path(args.out)
out.mkdir(parents=True, exist_ok=True)
passed = []
expect.set_options(timeout=12000)


def query(url):
    return dict(parse_qsl(urlsplit(url).query))


def work_keys(theme, work):
    return dict(space='portfolio', view='show', work=work, style=theme)


def public(theme, work):
    return base + f'/?space=portfolio&view=show&work={work}&style={theme}'


def shot(page, file):
    page.screenshot(path=out/(file+'.jpg'), type='jpeg', caret='initial', quality=88)


def check_layout(page):
    width, viewport, extra = page.evaluate("""()=>{
      const width=document.documentElement.scrollWidth;
      const items=[...document.querySelectorAll('.work-gallery button:not([hidden]), [data-work-preview], dialog[open]')];
      return [width,innerWidth, items.filter(el=>{
        const r=el.getBoundingClientRect();
        return r.width && (r.right>innerWidth+2 || r.left < -2);
      }).map(el=>el.outerHTML.slice(0,120))]
    }""")
    assert width <= viewport+1 and not extra, (width, viewport, extra)


def share(page, theme, work, button):
    page.evaluate('window.noteLink=null')
    button.click()
    page.wait_for_function('window.noteLink!==null')
    url = page.evaluate('window.noteLink')
    assert urlsplit(url).netloc == urlsplit(base).netloc and urlsplit(url).path == '/' and not urlsplit(url).fragment
    assert len(parse_qsl(urlsplit(url).query)) == 4 and query(url) == work_keys(theme,work), url
    return url


def pick(page, work):
    button = page.locator(f'[data-work="{work}"]')
    button.click()
    expect(button).to_have_attribute('aria-pressed','true')
    expect(page.locator('[data-work-preview]')).to_have_count(1)
    expect(page.locator(f'[data-work-preview="{work}"]')).to_be_visible()
    assert query(page.url)['work'] == work


def try_preview(page, work):
    surface = page.locator('[data-work-preview]')
    if work == 'astra':
        lens = surface.get_by_role('button',name=re.compile('拨动镜面'))
        canvas = surface.locator('canvas[data-ready=true]')
        canvas.wait_for()
        old = canvas.evaluate('el=>el.toDataURL()')
        lens.press('ArrowRight')
        expect(surface).to_contain_text('拍')
        assert canvas.evaluate('el=>el.toDataURL()') != old
        lens.click()
    if work == 'hometown':
        night = surface.get_by_role('button',name='村庄夜景')
        night.click()
        expect(night).to_have_attribute('aria-pressed','true')
        expect(night).to_contain_text('回到白天')
        terrain = surface.get_by_role('link',name='飞览西李庄村到口头镇，在新窗口打开')
        expect(terrain).to_be_visible()
        link = urlsplit(terrain.get_attribute('href'))
        assert not link.netloc and link.path=='/' and not link.fragment
        assert len(parse_qsl(link.query))==6
        assert dict(parse_qsl(link.query)) == dict(work_keys(query(page.url)['style'], 'hometown'),
                                                   app='xilizhuang-koutou', map='route')
    if work == 'research':
        text = surface.locator('mark').inner_text()
        surface.get_by_text('换一段').click()
        expect(surface.locator('mark')).not_to_have_text(text)
        assert surface.locator('a').get_attribute('href').endswith('.pdf#page=2')
    if work == 'agent':
        surface.get_by_text('补上目标月份').click()
        expect(surface).to_contain_text('找到 1 项')
        surface.get_by_text('模拟漏写').click()
        expect(surface).to_contain_text('日程消失了')


def brief(page, theme, work, prefix):
    button = page.get_by_role('button',name='产品方案')
    button.click()
    panel = page.locator('.work-gallery dialog[open]')
    expect(panel).to_be_visible()
    panel.locator('summary').click()
    note = '示例与场地 <script>throw 1</script> "甲乙" & 交接'
    panel.locator('textarea').fill(note)
    chosen = panel.locator('select').select_option(index=2)[0]
    check_layout(page)
    with page.expect_download() as event:
        panel.get_by_role('button',name='下载方案').click()
    file = out/(prefix+'-'+work+'.html')
    event.value.save_as(file)
    assert chosen in event.value.suggested_filename
    doc = page.context.new_page()
    external = []
    doc.on('request',lambda r: external.append(r.url) if r.url.startswith(('http://','https://')) else None)
    doc.goto(file.absolute().as_uri())
    expect(doc.locator('main')).to_contain_text(note)
    expect(doc.locator('header')).to_contain_text(chosen)
    assert not doc.locator('script').count()
    assert doc.locator('footer a').get_attribute('href') == public(theme,work)
    experience={'hometown':'?app=xilizhuang-koutou&map=ride','astra':'?space=play&demo=music-box'}.get(work)
    if experience:
        assert doc.locator('section a').get_attribute('href') == 'https://dingkang.vercel.app/'+experience
    expect(doc.locator('a')).to_have_count(2 if experience else 1)
    if urlsplit(base).hostname in ['127.0.0.1','localhost','dingkang.vercel.app','::1']:
        qr = doc.locator('footer img')
        expect(qr).to_be_visible()
        assert qr.evaluate('image=>image.naturalWidth') == 360
        if args.scan:
            data = qr.get_attribute('src')
            assert data.startswith('data:image/png;base64,')
            image = cv2.imdecode(np.frombuffer(base64.b64decode(data.split(',')[1]),dtype=np.uint8),cv2.IMREAD_GRAYSCALE)
            decoded = cv2.QRCodeDetectorAruco().detectAndDecode(image)[0]
            assert decoded == public(theme,work), (decoded, public(theme,work))
        if args.qr_reader:
            second = reader.evaluate("""async value=>{
              const image=new Image();
              image.src=value;
              await image.decode();
              const frame = document.createElement('canvas');
              frame.width=frame.height=360;
              const ctx=frame.getContext('2d');
              ctx.drawImage(image,0,0);
              return jsQR(ctx.getImageData(0,0,360,360).data,360,360)?.data;
            }""", qr.get_attribute('src'))
            assert second == public(theme,work), second
    assert not external, external
    assert doc.evaluate('document.documentElement.scrollWidth<=innerWidth')
    if theme == 'night-harbor' and work == 'agent':
        doc.screenshot(path=out/(prefix+'-sheet.png'),full_page=True,caret='initial')
    doc.close()
    page.keyboard.press('Escape')
    expect(panel).not_to_be_visible()
    expect(button).to_be_focused()
    button.click()
    expect(panel.locator('textarea')).to_have_value('')
    panel.get_by_role('button',name='关闭产品方案').click()


def gallery(page, theme, prefix, requests):
    page.goto(public(theme,'agent')+'&private=local-only', wait_until='domcontentloaded')
    gallery = page.locator('.work-gallery:not([inert])')
    expect(gallery.get_by_role('heading',level=1)).to_have_text('丁康的作品')
    expect(gallery.locator('[data-work]')).to_have_count(4)
    expect(page.locator('.hub-topbar,.hub-archive-drawer,.hub-catalog-search,.hub-files')).to_have_count(0)
    if args.check_card:
        url = page.locator('meta[property="og:image"]').get_attribute('content')
        assert url == 'https://dingkang.vercel.app/assets/portfolio/share.png'
        assert page.locator('meta[name="twitter:card"]').get_attribute('content')=='summary_large_image'
    brief(page, theme,'agent',prefix)
    for work in actions:
        pick(page,work)
        if args.scan and work != 'agent':
            brief(page,theme,work,prefix)
        if work == 'astra':
            gallery.locator('canvas[data-ready=true]').wait_for()
            page.evaluate('document.fonts.ready')
            page.evaluate('scrollTo(0,0)')
            shot(page,prefix)
        check_layout(page)
        try_preview(page,work)
        share(page,theme,work,gallery.get_by_role('button',name='分享作品集'))
    pill = page.locator('.works-mast [role=radio][aria-checked=true]')
    pill.press('ArrowRight')
    next_theme = themes[(themes.index(theme)+1)%len(themes)]
    expect(page.locator('.hub-shell')).to_have_attribute('data-theme',next_theme)
    expect(gallery).to_have_attribute('data-current-work','agent')
    assert query(page.url)['style'] == next_theme
    share(page,next_theme,'agent',gallery.get_by_role('button',name='分享作品集'))
    assert not requests, requests
    page.locator('.works-entry').click()
    expect(page.locator('.hub-topbar')).to_be_visible()
    page.wait_for_function("!document.querySelector('.hub-topbar [role=radio]').disabled")
    assert not {'view','work'}.intersection(query(page.url))
    assert '/api/hub/session' in requests
    page.go_back()
    expect(gallery).to_have_attribute('data-current-work','agent')
    expect(page.locator('.hub-shell')).to_have_attribute('data-theme',next_theme)


def launch(page, theme, prefix):
    page.goto(public(theme,'astra'),wait_until='domcontentloaded')
    host = page.locator('.work-gallery:not([inert])')
    for key,action in actions.items():
        pick(page,key)
        try_preview(page,key)
        host.get_by_role('button',name=action).click()
        if key == 'astra':
            product = page.locator('section[aria-label="Astra 万花琴"]')
            product.locator('canvas[data-state=ready]').first.wait_for()
            params = query(page.url)
            assert params['demo']=='astra' and params['lens']!='1.0.57.43.92.02354213'
            assert 'work' not in params and 'view' not in params
            product.get_by_role('button',name='返回').click()
        else:
            frame = page.locator('iframe').first
            expect(frame).to_be_attached()
            assert query(page.url)['app']==targets[key]
            if key == 'hometown':
                page.locator('.hub-game-back').click()
            else:
                page.locator('.hub-module-launcher').click()
                page.locator('.hub-module-return').click()
        expect(host).to_have_attribute('data-current-work',key)
        expect(page.locator('.hub-shell')).to_have_attribute('data-theme',theme)
        assert query(page.url)==work_keys(theme,key)


def workbench(page, theme):
    page.goto(base+'/?style='+theme+'&extra=ignored',wait_until='domcontentloaded')
    page.wait_for_function("!document.querySelector('.hub-topbar [role=radio]').disabled")
    share(page,theme,'astra',page.locator('.hub-works-link'))
    page.locator('.hub-topbar [data-space=portfolio]').click()
    expect(page.locator('.work-gallery h1')).to_have_text('技术作品集')
    pick(page,'research')
    share(page,theme,'research',page.locator('.work-gallery').get_by_role('button',name='分享作品集'))
    search = page.get_by_role('searchbox',name='搜索应用')
    search.fill('知证')
    expect(page.locator('.work-gallery')).to_have_count(0)
    expect(page.locator('[data-module=zhizheng-research] .hub-launch-action')).to_be_visible()
    search.press('Enter')
    page.locator('.hub-module-launcher').click()
    page.locator('.hub-module-return').click()
    expect(search).to_have_value('知证')
    page.get_by_role('button',name='清除搜索').click()
    expect(page.locator('.work-gallery')).to_have_attribute('data-current-work','research')
    assert page.locator('.hub-launch-grid [data-module]').count()>=5
    panel=page.locator('.hub-archive-drawer')
    panel.locator('summary').click()
    expect(panel.locator('.hub-archive-item').first).to_be_visible()


def recovery(page,theme):
    art = '**/assets/astra/1969.285-web.jpg'
    images = []
    page.route(art,lambda r:r.abort())
    page.on('request',lambda r: images.append(urlsplit(r.url).path) if r.resource_type=='image' else None)
    page.goto(public(theme,'astra'),wait_until='domcontentloaded')
    preview = page.locator('[data-work-preview=astra]')
    retry = preview.get_by_role('button',name='重新载入镜面')
    expect(retry).to_be_visible()
    control = preview.get_by_role('button',name=re.compile('拨动镜面'))
    control.press('ArrowUp')
    expect(preview).to_contain_text('仍可试音')
    page.unroute(art)
    retry.click()
    expect(control).to_be_focused()
    expect(preview.locator('canvas[data-ready=true]')).to_be_visible(timeout=5000)
    expect(preview).to_contain_text('拍')
    expect(retry).to_have_count(0)
    assert images.count('/assets/astra/1969.285-web.jpg')>=2
    assert not set(images).intersection(['/assets/astra/cover.webp','/assets/astra/1969.285.jpg',
        '/assets/portfolio/hometown-day.webp','/assets/portfolio/research.png','/assets/portfolio/agent.png']), images
    check_layout(page)


def run(browser,case,theme,width):
    prefix=f'{case}-{theme}-{width}'
    context=browser.new_context(viewport={'width':width,'height':sizes[width]},
        has_touch=width<900, is_mobile=width<900, reduced_motion='reduce',accept_downloads=True)
    context.add_init_script("""
        Object.defineProperty(navigator,'clipboard',{value:{writeText: async value=> {window.noteLink=value}}});
    """)
    page=context.new_page()
    page.set_default_timeout(16000)
    errors=[]
    requests=[]
    page.on('pageerror',lambda e: errors.append(str(e)[:220]))
    page.on('request',lambda r: requests.append(urlsplit(r.url).path) if '/api/hub/' in r.url else None)
    try:
        if case=='gallery':
            gallery(page,theme,prefix,requests)
        elif case=='recovery':
            recovery(page,theme)
        elif case=='launch':
            launch(page,theme,prefix)
        else:
            workbench(page,theme)
        assert not errors, errors
        passed.append(prefix)
        print('PASS',prefix,flush=True)
        (out/'passed.json').write_text(json.dumps(passed,indent=2),encoding='utf-8')
    except Exception:
        shot(page,'failed-'+prefix)
        print('FAILED',prefix,urlsplit(page.url).path,errors,flush=True)
        raise
    finally:
        context.close()


if __name__=='__main__':
    with sync_playwright() as p:
        chrome=p.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        if args.qr_reader:
            reader = chrome.new_context(offline=True).new_page()
            reader.add_script_tag(path=args.qr_reader)
        for case in args.cases:
            for name in args.themes:
                for w in args.widths:
                    run(chrome,case,name,w)
        chrome.close()
        print('PASS',len(passed),'browser contexts',flush=True)
