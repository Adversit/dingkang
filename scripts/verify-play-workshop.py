"""Check the public game hall and the live score in an isolated local Chrome profile."""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

HALL = 'section[aria-label="游戏大厅"]'
STUDIOS = 'nav[aria-label="创作与解谜"]'
LENS = 'section[aria-label="Astra 万花琴"]'
KEYS = '[role="group"][aria-label="八拍旋律"]'
HOME = 'xilizhuang-koutou'
THEMES = ('classic', 'night-harbor', 'kinetic', 'cozy')
CREATIONS = ['music-box', 'astra', 'porcelain', 'bloom', 'tide', 'lantern']


def button(node, name):
    return node.get_by_role('button', name=name, exact=True)


def activate(node, mobile):
    node.tap() if mobile else node.press('Enter')


def page_for(browser, args, width, height):
    mobile = width < 900
    page = browser.new_page(viewport={'width':width, 'height':height},
                            service_workers='block', reduced_motion='reduce',
                            has_touch=mobile, is_mobile=mobile)
    page.set_default_timeout(24000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    page.on('console', lambda e: errors.append(e.text[:3600])
            if e.type == 'error' and re.search(r'hydrat|did not match', e.text, re.I) else None)
    page.route_web_socket('**/*', lambda _: None)  # No HMR during keyboard/touch sequences.
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',
      {value:{writeText:async value=>window.previewLink=value}});
      window.audioStarts=0;
      window.AudioContext=new Proxy(window.AudioContext,{construct(target,args) {
        window.audioStarts++;
        return Reflect.construct(target,args);
      }});""")

    def guest(route):
        request = route.request
        url = urlsplit(request.url)
        if url.netloc != urlsplit(args.base).netloc or request.method != 'GET':
            errors.append(f'Blocked {request.method} {url.path[:60]}')
            return route.abort()
        if url.path == '/api/hub/session':
            return route.fulfill(json={'authenticated': False, 'userId': None})
        if url.path.startswith('/api/'):
            errors.append(f'Unexpected {url.path[:60]}')
            return route.abort()
        route.continue_()

    page.route('**/*', guest)
    return page, errors


def settle(page):
    page.evaluate("""async () => {
      await document.fonts.ready;
      await new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(ok)));
    }""")


def snap(page, out, title):
    settle(page)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), title
    page.screenshot(path=out/(title+'.jpg'), quality=90, animations='disabled', full_page=True)


def hall_layout(page, args, theme, width, height):
    page.set_viewport_size({'width':width,'height':height})
    page.evaluate("window.scrollTo({top:0,behavior:'instant'})")
    settle(page)
    hall = page.locator(HALL)
    village = hall.locator(f'article[data-game="{HOME}"]')
    assert 0 <= village.bounding_box()['y'] < height, (theme,width,village.bounding_box())
    covers = hall.locator(STUDIOS+' button')
    expect(covers).to_have_count(6)
    page.wait_for_function("""s=>Array.from(document.querySelectorAll(s+' img'))
        .every(img=>img.complete&&img.naturalWidth>0)""", arg=STUDIOS)
    data = covers.evaluate_all("""a=>a.map(b=>[b.className,b.getBoundingClientRect().top])""")
    assert [c[0] for c in data] == [name+'-cover' for name in CREATIONS], data
    cols = sum(abs(c[1]-data[0][1]) < 16 for c in data)
    assert cols == (2 if width <= 390 else 3 if width == 812 else {
        'classic':1, 'cozy':2, 'night-harbor':3, 'kinetic':3}[theme]), (theme, width, data)
    invalid = hall.evaluate("""hall=>Array.from(hall.querySelectorAll('button'))
        .filter(b=>!b.closest('#motion-studio'))
        .filter(b=>{
          const r=b.getBoundingClientRect();
          return r.width<43.99||r.height<43.99||r.left< -1||r.right>innerWidth+1||
                 b.scrollWidth>b.clientWidth+1;
        }).map(b=>[b.ariaLabel||b.innerText,b.scrollWidth,b.clientWidth])""")
    assert not invalid, (theme, width, invalid)
    assert page.evaluate('window.audioStarts') == 0
    snap(page,args.out,f'{theme}-{width}-hall')
    return {'width':width,'height':height,'cols':cols,
            'village_y':round(village.bounding_box()['y'])}


def jumps(page, mobile):
    hall = page.locator(HALL)
    for title, target in [('小游戏','#play-rounds'), ('AI 创作','#play-creation')]:
        activate(button(hall,title),mobile)
        expect(page.locator(target)).to_be_focused()
        page.keyboard.press('Tab')
        page.wait_for_function("""selector=>{
            const node=document.activeElement, r=node.getBoundingClientRect();
            const header=document.querySelector('.hub-topbar');
            return !!node.closest(selector)&&node.matches('button')&&r.top>=
                (header?.getBoundingClientRect().bottom||0)-1&&r.top<innerHeight;
        }""",arg=target)


def saved(page, mobile):
    hall = page.locator(HALL)
    items = hall.locator('article[data-game]')
    expect(items).to_have_count(5)
    activate(button(hall,'只看收藏'),mobile)
    expect(items).to_have_count(0)
    activate(button(hall,'查看全部游戏'),mobile)
    activate(button(hall,'收藏灯塔邮航'),mobile)
    activate(button(hall,'只看收藏'),mobile)
    expect(items).to_have_count(1)
    activate(button(hall,'分享灯塔邮航'),mobile)
    page.wait_for_function('!!window.previewLink')
    link = urlsplit(page.evaluate('window.previewLink'))
    query = parse_qs(link.query)
    assert link.netloc==urlsplit(page.url).netloc
    assert query['app']==['mistbound-letters'] and query['space']==['play']
    activate(button(hall,'取消收藏灯塔邮航'),mobile)
    expect(items).to_have_count(0)
    activate(button(hall,'显示全部'),mobile)
    expect(items).to_have_count(5)


def pitch_state(studio):
    return studio.locator(KEYS).evaluate("""keys=>{
      const notes=[...keys.querySelectorAll('button')].map(b=>+b.ariaLabel.at(-1));
      const graph=keys.querySelector('svg[aria-hidden=true]');
      const y=[...graph.querySelectorAll('g')].map(g=>
        g.firstElementChild.getPointAtLength(0).y);
      const active=selector=>[...keys.closest('section').querySelectorAll(selector)]
        .map((n,i)=>n.matches('[data-lit="true"],[data-active="true"]')?i:-1)
        .filter(i=>i>=0);
      return [notes,y,active('i[data-active]'),active('g[data-active]'),active('button[data-lit]')];
    }""")


def perform(page, args, theme, width):
    mobile=width<900
    cover=page.locator(STUDIOS+' .astra-cover')
    activate(cover,mobile)
    studio=page.locator(LENS)
    mirror=studio.locator('canvas[data-state=ready]')
    expect(mirror).to_be_visible(timeout=30000)
    expect(studio.locator('h1')).to_be_focused()
    expect(studio).to_have_attribute('data-motion','false')
    settle(page)
    reset=button(studio,'重置')
    assert reset.evaluate('b=>b.getBoundingClientRect().bottom<=innerHeight+1'),(theme, width, reset.bounding_box())
    notes=studio.locator(KEYS+' button')
    before=pitch_state(studio)[0]
    activate(notes.nth(2), mobile)
    values, points, *lit = pitch_state(studio)
    assert len(values)==8 and values[2]==before[2]%8+1 and lit==[[2],[2],[2]], (values,lit)
    assert points==[9-pitch for pitch in values],(points, values)
    assert page.evaluate('window.audioStarts')>0
    snap(page,args.out,f'{theme}-{width}-instrument')
    activate(button(studio,'播放旋律'),mobile)
    expect(studio).to_have_attribute('data-run','loop')
    expect(notes.nth(1)).to_have_attribute('data-lit','true')
    activate(button(studio,'静音'),mobile)
    activate(button(studio,'开启声音'),mobile)
    activate(button(studio,'停止'),mobile)
    expect(studio).to_have_attribute('data-run','idle')
    assert pitch_state(studio)[0]==values
    activate(button(studio,'返回'),mobile)
    expect(cover).to_be_focused()
    assert 'demo' not in parse_qs(urlsplit(page.url).query)
    return values


def check_history(page):
    cover=page.locator(STUDIOS+' .lantern-cover')
    cover.tap()
    expect(page.locator('dialog[open] canvas')).to_be_focused(timeout=18000)
    page.go_back(wait_until='domcontentloaded')
    expect(cover).to_be_focused()
    settle(page)  # Native history restoration can follow React's first focus.
    assert cover.evaluate("""b=>{
        const r=b.getBoundingClientRect(), header=document.querySelector('.hub-topbar');
        return r.top>=(header?.getBoundingClientRect().bottom||0)-1 && r.bottom<=innerHeight+1;
    }"""), cover.bounding_box()


def layout(browser, args):
    results = []
    for theme in THEMES:
        for width,height in [(1440,900),(390,844)]:
            page, errors=page_for(browser,args,width,height)
            try:
                page.goto(args.base+'/?space=play&style='+theme,wait_until='domcontentloaded')
                expect(button(page.locator(HALL),'只看收藏')).to_be_enabled()
                sizes=[(width,height)] if width==1440 else [(320,640),(375,812),(812,375),(390,844)]
                geometry=[hall_layout(page,args,theme,w,h) for w,h in sizes]
                saved(page,width<900)
                jumps(page,width<900)
                notes=perform(page,args,theme,width)
                if theme=='night-harbor' and width==390:
                    check_history(page)
                assert not errors,errors
                results.append({'theme':theme,'hall':geometry,'notes':notes})
                print('layout, launch, favorites, share and score',theme,width,notes,flush=True)
            except Exception:
                print('failure',theme,width,page.url,errors)
                page.screenshot(path=args.out/f'{theme}-{width}-failure.png',full_page=True)
                raise
            finally:
                page.close()
    return results

def routes(browser, args):
    results=[]
    for width,height,theme in [(390,844,'night-harbor'),(1440,900,'classic')]:
        page,errors=page_for(browser,args,width,height)
        try:
            for label,mode in [('开始 西李庄到口头集',None),('全程沙盘','sandbox'),('沿路飞览','flight')]:
                page.goto(args.base+'/?space=play&style='+theme,wait_until='domcontentloaded')
                action=button(page.locator(HALL),label)
                expect(action).to_be_enabled()
                activate(action,width<900)
                frame=page.locator(f'iframe[data-module="{HOME}"]')
                expect(frame).to_be_visible(timeout=25000)
                path=frame.get_attribute('src')
                requested=parse_qs(urlsplit(path).query)
                address=parse_qs(urlsplit(page.url).query)
                expected=[mode] if mode else None
                assert address['app']==[HOME] and address.get('map')==requested.get('map')==expected, (label,page.url,path)
                content=frame.content_frame
                if mode:
                    scene=content.locator(f'#corridor .cr-table[data-mode="{mode}"]')
                    expect(scene).to_be_visible(timeout=40000)
                    if args.flat:
                        expect(scene.locator('.cr-survey')).to_contain_text('当前使用平面地图')
                    else:
                        expect(scene).to_have_attribute('data-houses','2846',timeout=30000)
                else:
                    root='#hometown[data-view=flat]' if args.flat else '#bell[data-view=three]'
                    expect(content.locator(root+' button:visible').first).to_be_visible(timeout=30000)
                layer='flat' if args.flat else 'scene'
                snap(page,args.out,f'{theme}-{width}-{layer}-{mode or "village"}')
                results.append({'width':width,'mode':mode,'src':path})
                page.go_back(wait_until='domcontentloaded')
                expect(page.locator(HALL)).to_be_visible()
                expect(page.locator(HALL).get_by_text('最近玩过',exact=True)).to_be_visible()
            print('flat' if args.flat else 'game scenes',width,[x['src'] for x in results[-3:]],flush=True)
            assert not errors,errors
        finally:
            page.close()
    return results


def motion(browser, args):
    results=[]
    for width,height in [(320,640),(390,844),(1440,900)]:
        page,errors=page_for(browser,args,width,height)
        try:
            root=page.locator('#motion-studio')
            hall=page.locator(HALL)
            page.goto(args.base+'/?space=play#motion-studio',wait_until='domcontentloaded')
            expect(button(hall,'只看收藏')).to_be_enabled()
            expect(root).to_be_focused()
            expect(root.locator('canvas')).to_be_visible()
            settle(page)
            def in_view():
                return root.evaluate("""e=>{
                    const r=e.getBoundingClientRect(),header=document.querySelector('.hub-topbar');
                    const bottom=header?.getBoundingClientRect().bottom||0;
                    return r.top>=bottom-1&&r.top<=bottom+24&&r.top<innerHeight-60;
                }""")
            assert in_view(),root.bounding_box()
            page.screenshot(path=args.out/f'{width}-motion-viewport.jpg',quality=92,animations='disabled')
            snap(page,args.out,f'{width}-motion')
            page.keyboard.press('Tab')
            assert root.evaluate('e=>e.contains(document.activeElement)&&e!==document.activeElement')
            title=root.get_by_role('textbox',name='片名')
            title.fill('枣园里的清晨')
            activate(button(root,'分享工坊'),width<900)
            page.wait_for_function('!!window.previewLink')
            assert page.evaluate('window.previewLink')==args.base+'/?space=play#motion-studio'
            activate(button(hall,'只看收藏'),width<900)
            expect(root).to_be_hidden()
            activate(button(hall,'显示全部'),width<900)
            activate(button(hall,'动态工坊'),width<900)
            expect(root).to_be_focused()
            assert in_view()
            expect(title).to_have_value('枣园里的清晨')
            instance=root.element_handle()
            page.evaluate("location.hash=''")
            activate(button(hall,'只看收藏'),width<900)
            page.evaluate("location.hash='motion-studio'")
            expect(root).to_be_focused()
            assert instance.evaluate('node=>node===document.getElementById("motion-studio")')
            expect(title).to_have_value('枣园里的清晨')
            assert in_view()
            activate(page.locator(STUDIOS+' .lantern-cover'),width<900)
            expect(page.locator('dialog[open] canvas')).to_be_focused(timeout=18000)
            page.go_back(wait_until='domcontentloaded')
            expect(root).to_be_focused()
            settle(page)
            assert urlsplit(page.url).fragment=='motion-studio'
            assert in_view() and not errors,errors
            results.append(width)
            print('motion first focus, tab, jumps, filter, URL event and instance',width,flush=True)
        finally:
            page.close()
    return results


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base',nargs='?',default='http://127.0.0.1:49441')
    parser.add_argument('--out',type=Path,default=Path('outputs/v9/play/qa'))
    parser.add_argument('--case',choices=('layout','routes','motion','all'),default='all')
    mode=parser.add_mutually_exclusive_group()
    mode.add_argument('--scenes',dest='flat',action='store_false',help='Use software WebGL for the game frames')
    mode.add_argument('--flat',dest='flat',action='store_true',help='Check the fallback when WebGL is disabled (default)')
    parser.set_defaults(flat=True)
    args=parser.parse_args()
    args.base=args.base.rstrip('/')
    if urlsplit(args.base).hostname not in ('localhost','127.0.0.1'):
        parser.error('Use a local guest fixture.')
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as p:
        graphics='--enable-unsafe-swiftshader' if not args.flat else '--disable-webgl'
        browser=p.chromium.launch(channel='chrome',args=[graphics,'--no-proxy-server'])
        try:
            for check in (layout,routes,motion):
                if args.case in ('all',check.__name__):
                    tag=check.__name__
                    if check==routes:
                        tag='flat' if args.flat else 'scenes'
                    run={'chrome':browser.version,tag:check(browser,args)}
                    (args.out/(tag+'.json')).write_text(json.dumps(run,ensure_ascii=False,indent=2),encoding='utf-8')
        finally:
            browser.close()


if __name__=='__main__':
    main()
