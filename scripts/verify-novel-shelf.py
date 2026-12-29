"""Exercise the short story reader, using only the public works and a fresh browser profile."""
from argparse import ArgumentParser
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.parse import urlsplit
import json
import re
import time

from playwright.sync_api import sync_playwright, expect

ref = spec_from_file_location("edition", Path(__file__).with_name('verify-novel-edition.py'))
edition = module_from_spec(ref)
ref.loader.exec_module(edition)

FOLDER = Path(__file__).resolve().parents[1] / "public/apps/novel-studio/stories"
ROUTE = "/apps/novel-studio/shelf.html"
TITLES = ('whale', 'snow', 'scale')
MONITOR = """
// Keep share tests off the system clipboard. Inspect real, running Web Audio.
Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
  if(window.denyShare) throw new Error('denied'); window.sharedURL=text;
}}});
window.audioRuns=[];
const AC=window.AudioContext;
window.AudioContext=class Monitored extends AC {
  constructor(...args){super(...args); window.audioRuns.push(this);}
  createGain() {
    const node=super.createGain();
    if(!this.meter) {
      this.meter=this.createAnalyser();
      node.connect(this.meter);
    }
    return node;
  }
};
window.level=()=>{
  const bus=window.audioRuns[0].meter;
  const buf=new Float32Array(bus.fftSize);
  bus.getFloatTimeDomainData(buf);
  return Math.max(...buf);
};
"""


def expected(slug):
    raw = (FOLDER / (slug+'.md')).read_text(encoding='utf8')
    first, body = raw.strip().split('\n\n', 1)
    return raw, first[2:], [(p.splitlines()[0], [s for s in p.splitlines()[1:] if s])
                             for p in re.split(r'\n\n(?=第[一二三四五六七]章)', body)]


def open_reader(browser, size, quiet=False):
    w, h = size
    touch = w <= 1024
    session = browser.new_context(viewport={'width': w, 'height': h}, is_mobile=touch, has_touch=touch,
                                  accept_downloads=True, reduced_motion='reduce' if quiet else 'no-preference',
                                  locale='zh-CN', service_workers='block')
    session.add_init_script(MONITOR)
    page = session.new_page()
    page.set_default_timeout(13500)
    errors = []
    page.on('pageerror', lambda exc: errors.append(str(exc)))
    page.on("request", lambda r: errors.append('Unexpected request '+urlsplit(r.url).path)
            if '/api/' in r.url or r.method not in ('GET', 'HEAD') else None)
    return session, page, errors


def capture(page, path):
    defects = page.evaluate("""()=>[...document.querySelectorAll('button,a,#controls,#chapter,#shelf,.gallery')].filter(
        b=>b.offsetWidth && !b.closest('[hidden]') && b.className!=='skip' &&
        (b.getBoundingClientRect().right>innerWidth+2 || b.getBoundingClientRect().left < -2 || b.scrollWidth>b.clientWidth+3)
    ).map(el=>[el.id,el.innerText.slice(0,30)])""")
    assert not defects, defects
    assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
    page.screenshot(path=path, quality=96)


def inspect_files(page, out, slug, act):
    import pymupdf
    raw, title, chapters = expected(slug)
    act('#download')
    files = {}
    for key in ('original','jacket','epub'):
        with page.expect_download(timeout=20000) as ready:
            act('#'+key)
        got = ready.value
        saved = out/got.suggested_filename
        assert saved.stem == title, (key,title,got.suggested_filename)
        assert got.url.startswith('blob:'), 'offline download went to the network'
        got.save_as(saved)
        assert not got.failure()
        files[key] = saved
    page.keyboard.press('Escape')
    assert files['original'].read_text(encoding='utf8') == raw
    edition.inspect_book(files['epub'], title, 'AI 创作', chapters, files['jacket'])
    with pymupdf.open(files['epub']) as book:
        assert [n[1] for n in book.get_toc()] == [n[0] for n in chapters]
        text = ''.join(''.join(p.get_text() for p in book).split())
        assert all(''.join(line.split()) in text for _, lines in chapters for line in lines)
        print(title, 'read back all paragraphs from', book.page_count, 'EPUB pages')


def reader(browser, base, out, w, h):
    quiet = w in (320, 1024)
    session, page, errors = open_reader(browser, (w,h), quiet)
    act = lambda selector: page.locator(selector).tap() if w<=1024 else page.locator(selector).click()
    page.goto(base+ROUTE+'?book=whale&private=drop', wait_until='domcontentloaded', timeout=60000)
    expect(page.locator('#chapter p').first).to_be_visible(timeout=35000)
    page.wait_for_function("document.querySelector('#plate canvas').width>300")
    page.wait_for_function("document.querySelector('#pause').getAttribute('title')")
    assert page.evaluate('audioRuns.length') == 0
    if quiet:
        expect(page.locator('#pause')).to_have_attribute('aria-label', '播放插画')
    else:
        act('#plate')
        act('#pause')
    image = lambda:page.locator('canvas').evaluate("c=>c.toDataURL()")
    a = image()
    page.wait_for_timeout(190)
    assert a == image()
    capture(page, out/f'{w}-whale.jpg')
    act('#pause')
    page.wait_for_timeout(250)
    assert a != image()
    if w==390:
        act('#music')
        page.wait_for_function("audioRuns[0].state==='running' && level()>.001")
        visibility(browser,base,page)
        act('#music')
        page.wait_for_function("audioRuns[0].state==='suspended'",polling=100)
    act('#format')
    act('#larger')
    assert page.locator('#chapter').evaluate('e=>parseFloat(getComputedStyle(e).fontSize)') >= 21
    act('#lights')
    page.keyboard.press('Escape')
    assert page.locator('html').evaluate("e=>e.hasAttribute('data-dark')")
    act('#index')
    act('#chapters button:nth-child(3)')
    expect(page.locator('#position')).to_have_text('3 / 6')
    capture(page,out/f'{w}-night.jpg')
    act('#share')
    page.wait_for_function("!!window.sharedURL")
    assert page.evaluate("sharedURL") == base+ROUTE+'?book=whale&chapter=3'
    page.evaluate("window.denyShare=true")
    act('#share')
    expect(page.locator('#link')).to_have_value(base+ROUTE+'?book=whale&chapter=3')
    page.keyboard.press('Escape')
    page.go_back()
    expect(page.locator('#position')).to_have_text('1 / 6')
    page.keyboard.press('ArrowRight')
    expect(page.locator('#position')).to_have_text('2 / 6')
    act('#previous')
    expect(page.locator('#position')).to_have_text('1 / 6')
    act('#format')
    act('#smaller')
    act('#lights')
    page.keyboard.press('Escape')
    for slug in TITLES:
        raw,title,chapters=expected(slug)
        if slug != 'whale':
            act(f'#shelf [data-id={slug}]')
            expect(page.locator('#name')).to_have_text(title)
            expect(page.locator('#chapter p').first).to_have_text(chapters[0][1][0])
            capture(page,out/f'{w}-{slug}.jpg')
        if w in (390,1440):
            for i,(heading,ps) in enumerate(chapters):
                if i:act('#next')
                expect(page.locator('#position')).to_have_text(f'{i+1} / {len(chapters)}')
                assert page.locator('#chapter p').all_text_contents()==ps
                assert page.locator('#chapter').get_attribute('aria-label')==heading
                if i:
                    assert page.locator('#chapter h2').bounding_box()['y']<240
            if w==390:
                session.set_offline(True)
                inspect_files(page,out,slug,act)
                session.set_offline(False)
        assert page.locator('#shelf [aria-current]').get_attribute('data-id') == slug
    if w in (390,1440):
        act('#next')
        expect(page.locator('#name')).to_have_text('九楼的鲸')
    assert not errors, errors
    session.close()
    print(w,h,'display, pause, night, link, history, switching OK')

def visibility(browser,base,pump):
    # Managed Playwright tabs keep focus emulation on. Use a clean unmanaged
    # target to observe Chrome's trusted visibility events during a real switch.
    session=browser.new_browser_cdp_session()
    send=session.send
    context=send('Target.createBrowserContext')['browserContextId']
    tab={'url':'about:blank','browserContextId':context}
    first=send('Target.createTarget',tab)['targetId']
    target=send('Target.attachToTarget',{'targetId':first})['sessionId']
    results={}

    def receive(event):
        payload=json.loads(event['message'])
        if 'id' in payload:
            results[payload['id']]=payload

    session.on('Target.receivedMessageFromTarget',receive)

    def call(method, **params):
        command=json.dumps({'id':1,'method':method,'params':params})
        send('Target.sendMessageToTarget',{'sessionId':target,'message':command})
        deadline=time.monotonic()+15
        while 1 not in results:
            assert time.monotonic()<deadline, method
            pump.wait_for_timeout(10)
        answer=results.pop(1)
        assert 'result' in answer, answer
        return answer['result']

    def read(expr):
        reply=call('Runtime.evaluate',expression=expr,returnByValue=True)
        assert 'exceptionDetails' not in reply, reply
        return reply['result'].get('value')

    def wait(expr):
        deadline=time.monotonic()+40
        while not read(expr):
            assert time.monotonic()<deadline, expr
            pump.wait_for_timeout(80)

    try:
        call('Page.enable')
        call('Page.addScriptToEvaluateOnNewDocument',source=MONITOR)
        call('Page.navigate',url=base+ROUTE)
        wait("document.querySelector('#chapter p')&&document.querySelector('canvas').width>300")
        read("window.events=[];document.addEventListener('visibilitychange',e=>events.push([e.isTrusted,document.hidden]))")
        point=read("(()=>{const r=document.querySelector('#music').getBoundingClientRect();return {x:r.left+25,y:r.top+17}})()")
        for kind in ['mousePressed','mouseReleased']:
            call('Input.dispatchMouseEvent',type=kind,button='left',clickCount=1,**point)
        wait("audioRuns.length && audioRuns[0].state==='running' && level()>.001")
        other=send('Target.createTarget',tab)['targetId']
        send('Target.activateTarget',{'targetId':other})
        wait("document.hidden && audioRuns[0].state==='suspended'")
        read("window.beforeImage=document.querySelector('canvas').toDataURL();true")
        pump.wait_for_timeout(250)
        assert read("beforeImage===document.querySelector('canvas').toDataURL()")
        send('Target.activateTarget',{'targetId':first})
        wait("!document.hidden && audioRuns[0].state==='running' && level()>.001")
        wait("beforeImage!==document.querySelector('canvas').toDataURL()")
        assert read('events')==[[True,True],[True,False]]
        print('trusted tab switch froze and resumed sound and canvas')
    finally:
        send('Target.disposeBrowserContext',{'browserContextId':context})
        session.detach()


def failures(browser,base):
    session,p,errors=open_reader(browser,(375,830))
    requests=[]
    session.route("**/stories/scale.md", lambda route: requests.append(route))
    p.goto(base+ROUTE+'?book=scale')
    assert requests
    p.locator('[data-id=whale]').click()
    expect(p.locator('#chapter p').first).to_be_visible()
    requests[0].fulfill(status=500,body='Failed!')
    expect(p.locator('#name')).to_have_text('九楼的鲸')
    expect(p.locator('#retry')).to_be_hidden()
    session.unroute("**/stories/scale.md")
    session.route("**/stories/snow.md", lambda route: route.fulfill(status=200,body="<html>Not found</html>"))
    p.locator('[data-id=snow]').click()
    expect(p.locator('#status')).to_contain_text('完整')
    expect(p.locator('#download')).to_be_disabled()
    session.unroute("**/stories/snow.md")
    p.locator('#retry').click()
    expect(p.locator('#chapter p').first).to_have_text(expected('snow')[2][0][1][0])
    p.goto(base+ROUTE+'?book=unknown')
    expect(p.locator('#status')).to_contain_text('没有这本')
    p.locator('#retry').click()
    expect(p.locator('#chapter p').first).to_be_visible()
    p.evaluate("window.fflate=null")
    p.locator('#download').click()
    p.locator('#epub').click()
    expect(p.locator('#export-status')).to_contain_text('制书工具')
    expect(p.locator('#jacket')).to_be_enabled()
    expect(p.locator('#original')).to_be_enabled()
    assert not errors, errors
    session.close()
    print('stale title, network retry, invalid link, packager missing OK')


if __name__ == '__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5175')
    parser.add_argument('--out',default='outputs/v10/shelf', type=Path)
    parser.add_argument('--quick',action='store_true')
    args=parser.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        for w,h in [(390,844),(1440,900)] + ([] if args.quick else [(320,659),(1024,1366),(844,390)]):
            reader(browser,args.base.rstrip('/'),args.out,w,h)
        failures(browser,args.base.rstrip('/'))
        browser.close()
