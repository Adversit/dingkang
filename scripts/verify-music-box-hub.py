"""Check a real local hub with a guest session. No external account or writes."""
import argparse
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('base', nargs='?', default='http://127.0.0.1:5173')
parser.add_argument('--out', type=Path, default=Path('outputs/v8/exhibit/hub'))
args = parser.parse_args()
base = args.base.rstrip('/')
assert urlsplit(base).hostname in {'127.0.0.1', 'localhost', '::1'}
out = args.out
out.mkdir(exist_ok=True,parents=True)
custom = '1.2.15.21.116.01234567'
route = '/?space=play&demo=music-box'
observations = {}


def box(page):
    room = page.get_by_role('region',name='手摇八音盒')
    expect(room.locator('canvas[data-light]')).to_be_visible(timeout=25000)
    expect(room.locator('canvas[data-light]')).to_have_attribute('data-light','studio',timeout=18000)
    return room


def query(page):
    return parse_qs(urlsplit(page.url).query,keep_blank_values=True)


def button(item,name):
    return item.get_by_role('button',name=name,exact=True)


def notes(room):
    return room.get_by_role('group',name='八拍旋律').locator('input').evaluate_all('els=>els.map(e=>e.value).join("")')


def run(browser,w,h):
    touch=w<900
    context=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if w<600 else 1,
                                is_mobile=touch,has_touch=touch)
    problems=[]
    def anonymous(call):
        if call.request.method!='GET':
            problems.append('write '+urlsplit(call.request.url).path)
            return call.abort()
        if urlsplit(call.request.url).path=='/api/hub/session':
            return call.fulfill(status=200,json={'authenticated':False,'userId':None})
        if 'private-fixture' in call.request.url:
            problems.append('private filename')
        call.continue_()
    context.route('**/*',anonymous)
    context.on('weberror',lambda e:problems.append((e.page.url if e.page else '',str(e.error)[:300])))
    page=context.new_page()
    page.set_default_timeout(12000)
    page.add_init_script("""
      const source=AudioContext.prototype.createOscillator;
      AudioContext.prototype.createOscillator=function(...args){
        window.playerAudio=this;
        return source.apply(this,args);
      };
    """)
    def press(control):
        control.tap() if touch else control.click()
    def photo(name):
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        page.screenshot(path=out/f'{w}-{name}.png',scale='css',full_page=True)
    try:
        page.goto(base+route+'&lens='+custom)
        room=box(page)
        assert notes(room)=='01234567'
        photo('direct')
        room.get_by_role('slider',name='第 1 拍').press('ArrowUp')
        expect(room.get_by_role('slider',name='第 1 拍')).to_have_value('1')
        assert query(page)['lens']==[custom[:-8]+'11234567'],page.url
        room.get_by_role('slider',name='每分钟拍数').fill('73')
        score=custom.replace('.116.0','.73.1')
        assert query(page)['lens']==[score],page.url
        page.reload()
        room=box(page)
        assert notes(room)=='11234567'
        expect(room.get_by_role('slider',name='每分钟拍数')).to_have_value('73')
        press(button(room,'自动演奏'))
        expect(button(room,'暂停')).to_be_visible()
        press(button(room,'暂停'))
        photo('edited')
        press(button(room,'做纸带'))
        expect(button(room,'下载 A4 纸谱')).to_be_enabled()
        photo('print')
        press(button(room,'关闭打样'))
        press(button(room,'自动演奏'))
        page.wait_for_function("window.playerAudio?.state==='running'")
        press(button(room,'返回游戏与 Demo'))
        expect(room).to_have_count(0)
        page.wait_for_function("window.playerAudio?.state==='closed'")
        assert 'lens' not in query(page)
        originals=[]
        for demo, name in [('astra','Astra 万花琴'),('porcelain','音乐瓷')]:
            params='&indigo=33331' if demo=='astra' else '&lens='+custom+'&shape=bowl&glaze=jade'
            page.goto(base+'/?space=play&demo='+demo+params)
            root=page.get_by_role('region',name=name)
            expect(root).to_be_visible(timeout=18000)
            expect(root).to_have_js_property('inert',False)
            if demo=='astra':
                expect(root.locator('canvas[role=button]')).to_have_attribute('data-state','ready')
                press(button(root,'我的展品'))
                root.locator('input[type=file]').set_input_files({
                    'name':'private-fixture.jpg','mimeType':'image/jpeg',
                    'buffer':Path('public/assets/astra/1960.276.jpg').read_bytes()})
                expect(root).to_have_attribute('data-source','photo')
                root.locator('canvas[role="button"]').press('Enter')
            else:
                first=root.get_by_role('group',name='八拍旋律').locator('button').first
                expect(first).to_have_attribute('data-note','0')
                first.press('ArrowUp')
                expect(first).to_have_attribute('data-note','1')
                expect(root).to_have_attribute('data-shape','bowl')
            target=root.get_by_role('link',name='手摇八音盒')
            expect(target).to_be_visible()
            path=target.get_attribute('href')
            assert path.startswith(route+'&lens=') and len(parse_qs(urlsplit(path).query))==3
            assert set(target.get_attribute('rel').split())=={'noopener','noreferrer'}
            photo(demo)
            with context.expect_page() as new_tab:
                press(target)
            popup=new_tab.value
            new_box=box(popup)
            assert popup.evaluate('!opener && !document.referrer')
            assert notes(new_box)==path.split('.')[-1]
            assert query(popup)==parse_qs(urlsplit(path).query)
            originals.append(query(popup)['lens'][0])
            popup.close()
            expect(target).to_have_attribute('href',path)
            if demo=='astra':expect(root).to_have_attribute('data-source','photo')
            else:assert originals[-1]==custom[:-8]+'11234567'
        assert not problems,problems
        observations[w]={'desktop':not touch,'edited':score,'from':originals,'errors':problems}
        print(w,observations[w],flush=True)
    except Exception:
        print(problems,page.url,flush=True)
        photo('failure')
        raise
    finally:
        context.close()


with sync_playwright() as pw:
    app=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    for width,height in [(1366,850),(390,844)]:
        run(app,width,height)
    app.close()
(out/'observations.json').write_text(json.dumps(observations,ensure_ascii=False,indent=2),encoding='utf-8')
