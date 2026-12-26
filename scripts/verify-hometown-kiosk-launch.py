"""Exercise actual kiosk menu, road games, transitions and restart from an offline ZIP."""
import argparse
import hashlib
import json
import runpy
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

BASE = runpy.run_path(Path(__file__).with_name('verify-hometown-kiosk.py'))
PROJECT = BASE['PROJECT']
CASES = {'layout': (320, 568), 'paper': (390, 844), 'road': (1440, 900),
         'games': (390, 844), 'photos': (390, 844), 'landscape': (568, 320),
         'fallback': (320, 568)}
SIZES = [(320, 568), (375, 812), (390, 844), (430, 932), (768, 1024),
         (568, 320), (640, 360), (812, 375), (896, 414), (1024, 600), (1280, 720),
         (1366, 768), (1440, 900), (1920, 1080), (2560, 1440)]


def current_games():
    code = "import {games} from './public/apps/xilizhuang-koutou/corridor/route.mjs';console.log(JSON.stringify(games))"
    return json.loads(subprocess.check_output(['node', '--input-type=module', '-e', code], cwd=PROJECT))


def activate(node):
    if node.page.evaluate('navigator.maxTouchPoints>0'):
        node.tap()
    else:
        node.press('Enter')


def shot(page, out, name):
    page.screenshot(path=out/(name+'.jpg'), quality=92, animations='disabled')


def lobby_ready(page):
    dialog = page.locator('.show-home[open]')
    expect(dialog).to_be_visible(timeout=15000)
    expect(dialog.locator('[data-start=ride]')).to_be_focused()
    expect(dialog).to_have_attribute('aria-labelledby', 'exhibit-title')
    assert page.evaluate('window.writes.length===0 && !window.HubStorage && !navigator.onLine')
    return dialog


def assert_controls(dialog):
    result = dialog.evaluate("""root=>{
      const bad=[];
      for(const button of root.querySelectorAll('button,a')){
        const b=button.getBoundingClientRect();
        if(!b.width&&!b.height)continue;
        const hit=document.elementFromPoint(b.x+b.width/2,b.y+b.height/2);
        if(b.width<44||b.height<44||b.x<0||b.y<0||b.bottom>innerHeight+1||b.right>innerWidth+1||
           !button.contains(hit)||button.scrollWidth>button.clientWidth+1)bad.push(button.innerText);
      }
      return [root.scrollWidth-root.clientWidth,root.scrollHeight-root.clientHeight,bad];
    }""")
    assert result[0] <= 1 and result[1] <= 1 and not result[2], (dialog.page.viewport_size, result)


def layout(page, out, games, record):
    dialog = lobby_ready(page)
    menu = dialog.locator('[data-show-games]')
    titles = dialog.locator('.show-list button')
    assert titles.evaluate_all('bs=>bs.map(b=>b.dataset.start)') == [game['id'] for game in games]
    assert titles.locator('b').all_text_contents() == [game['label'] for game in games]
    assert titles.locator('small').all_text_contents() == [game['hint'] for game in games]
    expect(menu.locator('span')).to_have_text(str(len(games)))
    for w,h in SIZES:
        page.set_viewport_size({'width': w, 'height': h})
        page.evaluate('new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))')
        assert_controls(dialog)
        assert dialog.locator('h1 span').evaluate('s=>s.getClientRects().length===1'), (w,h)
        if w in (320, 390, 812, 1440, 1920):
            shot(page, out, str(w)+'-open')
        if w >= 1024:
            png = dialog.locator('.show-qr canvas').screenshot()
            address = cv2.QRCodeDetector().detectAndDecode(cv2.imdecode(np.frombuffer(png, np.uint8),0))[0]
            assert address == BASE['RIDE']['TARGET'], (w,h,address)
            record.setdefault('qr', []).append(w)
        activate(menu)
        expect(dialog).to_have_attribute('aria-labelledby', 'stops-title')
        expect(titles.first).to_be_focused()
        assert_controls(dialog)
        if w in (320, 390, 812, 1440):
            shot(page, out, str(w)+'-list')
        if w in (320, 812, 1440):
            page.keyboard.press('Escape')
        else:
            activate(dialog.locator('[data-home]'))
        expect(menu).to_be_focused()
        expect(titles.first).to_be_hidden()
        record['checked'].append([w,h])
    for _ in range(3):
        page.keyboard.press('Enter')
        expect(titles.first).to_be_focused()
        page.keyboard.press('Escape')
        expect(menu).to_be_focused()
        expect(page.locator('#hometown')).to_have_attribute('data-exhibit', 'opening')
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    assert page.locator('#hometown').get_attribute('data-exhibit') is None
    expect(page.locator('#hometown .fair-name')).to_be_focused()


def corridor(page, mode, flat):
    root = page.locator('#corridor .cr-table[data-mode="'+mode+'"]')
    expect(root).to_be_visible(timeout=15000)
    expect(root.locator('.cr-busy')).to_be_hidden(timeout=20000)
    expect(root.locator('[data-cr=flight]')).to_be_enabled()
    if flat:
        expect(root.locator('.cr-survey')).to_contain_text('当前使用平面地图')
    else:
        assert int(root.get_attribute('data-houses')) > 0
    expect(page.locator('.show-home')).to_have_count(0)
    expect(page.locator('#hometown')).to_be_hidden()
    expect(page.locator('#geo')).to_be_hidden()
    assert not urlsplit(page.url).query and not urlsplit(page.url).fragment
    return root


def restart(page):
    assert not page.evaluate('window.writes')
    activate(page.locator('#corridor [data-cr=exit]'))
    expect(page.locator('#hometown [data-fair=sandbox]')).to_be_focused()
    expect(page.locator('#corridor')).to_be_empty()
    expect(page.locator('#hometown [data-fair=sound]')).to_have_attribute('aria-label', '开启声音')
    activate(page.locator('#hometown [data-fair=more]'))
    reset = page.locator('[data-fair=restart]')
    page.once('dialog', lambda popup: popup.dismiss())
    activate(reset)
    expect(reset).to_be_visible()
    assert not page.evaluate('window.writes')
    page.once('dialog', lambda popup: popup.accept())
    with page.expect_navigation(wait_until='domcontentloaded'):
        activate(reset)
    lobby_ready(page)
    assert not urlsplit(page.url).query


def save_album(table, opener, out, name, record, seal=None):
    page = table.page
    activate(opener)
    modal = table.locator('.cr-album[open]')
    preview = modal.locator('img')
    link = modal.locator('a[download]')
    expect(link).to_be_visible(timeout=15000)
    preview.evaluate('node=>node.decode()')
    src = preview.get_attribute('src')
    assert src.startswith('blob:') and src == link.get_attribute('href')
    if page.evaluate('navigator.maxTouchPoints>0'):
        expect(modal.locator('p')).to_contain_text('长按')
    shot(page, out, name+'-preview')
    data = BASE['download'](page, link)
    assert data.startswith(b'\x89PNG')
    image = cv2.imdecode(np.frombuffer(data, np.uint8),cv2.IMREAD_COLOR)
    h,w = image.shape[:2]
    assert preview.evaluate('node=>[node.naturalWidth,node.naturalHeight]') == [w,h]
    detail = {'size':[w,h], 'bytes':len(data), 'sha256':hashlib.sha256(data).hexdigest()}
    if seal is not None:
        assert (w,h)==(1080,1440)
        url = cv2.QRCodeDetector().detectAndDecode(image)[0]
        assert url == 'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox', url
        # Check the actual vermilion prints in both rows of the downloaded picture.
        marked = []
        for i,y in enumerate([994,1024,1033,1009,1220,1234,1243,1226]):
            x = 119+i%4*170
            b,g,r = cv2.split(image[y-45:y+45,x-45:x+45])
            if np.mean((r>145)&(g<105)&(b<90))>.2:
                marked.append(i)
        assert marked == seal, marked
        detail.update({'marks':marked,'qr':url})
    else:
        ratio = table.locator('.cr-land').evaluate('node=>node.clientHeight/node.clientWidth')
        photo,edge,caption = (900,28,176) if ratio>1 else (1440,35,215)
        assert w==photo+2*edge and abs(h-2*edge-caption-photo*ratio)<3, (w,h,ratio)
        image = image[edge:h-edge-caption,edge:w-edge]
        assert cv2.cvtColor(image,cv2.COLOR_BGR2GRAY).std()>5
    (out/(name+'.png')).write_bytes(data)
    record.setdefault('exports',{})[name] = detail
    activate(modal.locator('[data-cr=close]'))
    expect(modal).to_have_count(0)
    page.wait_for_function('url=>window.released.includes(url)',arg=src)
    return image


def photos(table, out, record):
    photo = table.locator('[data-cr=photo]')
    expect(photo).to_be_visible()
    # In a short landscape viewport the mode switch can obscure the return button.
    controls = table.locator('.cr-top button, .cr-tabs button, .cr-camera button')
    blocked = controls.evaluate_all("""buttons=>buttons.filter(b=>{
      const r=b.getBoundingClientRect();
      return !b.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }).map(b=>b.dataset.cr)""")
    assert not blocked, blocked
    shot(table.page, out, 'camera-controls')
    table.page.evaluate("""()=>{
      const original=HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob=function(callback){
        HTMLCanvasElement.prototype.toBlob=original;
        callback(null);
      }
    }""")
    activate(photo)
    modal = table.locator('.cr-album[open]')
    expect(modal.locator('[role=status]')).to_contain_text('重试')
    expect(modal.locator('a')).to_be_hidden()
    activate(modal.locator('[data-cr=close]'))
    day = save_album(table, photo, out, 'day', record)
    previous = day
    for control, name in [('light','dusk'), ('level','dusk-high')]:
        button = table.locator('[data-cr='+control+']')
        activate(button)
        expect(button).to_have_attribute('aria-pressed','true')
        current = save_album(table, photo, out, name, record)
        assert np.mean(cv2.absdiff(current,previous))>4
        previous = current


def fallback(page, out, record):
    dialog = lobby_ready(page)
    # Pause just the local atlas image while keeping the village available.
    page.evaluate("""()=>{
      const fetch=window.fetch;
      window.fetch=async (...args)=>{
        const response=await fetch(...args);
        if(args[1]?.signal && response.headers.get('content-type')==='image/png'){
          window.fetch=fetch;
          await new Promise(done=>window.resumeLayer=done);
        }
        return response;
      }
    }""")
    activate(dialog.locator('[data-start=flight]'))
    page.wait_for_function('!!window.resumeLayer')
    expect(page.locator('.cr-busy')).to_be_visible()
    activate(page.locator('[data-cr=exit]'))
    page.evaluate('window.resumeLayer()')
    expect(page.locator('#hometown [data-fair=sandbox]')).to_be_focused()
    expect(page.locator('#corridor')).to_be_empty()
    activate(page.locator('#hometown [data-fair=sandbox]'))
    table = corridor(page,'sandbox',True)
    expect(table.locator('.cr-camera')).to_be_hidden()
    record['checked'].append('exit during load')
    for game, message, close in [
        ('pool', '球桌无法显示','[data-exit]'),
        ('guardian','三维场景不可用','[data-key=exit]'),
        ('ferry','画面未能打开','[data-action=exit]')]:
        activate(table.locator('[data-cr=games]'))
        activate(table.locator('.cr-list [data-visit='+game+']'))
        root = page.locator('#corridor .xt-'+game)
        expect(root).to_contain_text(message)
        shot(page, out, game)
        activate(root.locator(close))
        table = corridor(page,'sandbox',True)
        record['checked'].append(game)
    restart(page)


def journey(page, out, flat, record):
    dialog = lobby_ready(page)
    activate(dialog.locator('[data-start=sandbox]'))
    table = corridor(page, 'sandbox', flat)
    record['houses'] = table.get_attribute('data-houses')
    activate(table.locator('[data-cr=in]'))
    expect(table.locator('.cr-spots')).to_be_hidden()
    activate(table.locator('[data-cr=reset]'))
    expect(table.locator('.cr-spots')).to_be_visible()
    activate(table.locator('[data-cr=share]'))
    page.wait_for_function('window.previewShare')
    assert page.evaluate('window.previewShare') == 'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=sandbox'
    shot(page, out, 'sandbox')
    activate(table.locator('[data-cr=games]'))
    awards = table.locator('.cr-games [data-cr=souvenir]')
    expect(awards).to_contain_text('0 / 8')
    save_album(table, awards, out, 'empty', record, [])
    activate(table.locator('.cr-games [data-cr=close]'))
    record['checked'].append('sandbox')
    restart(page)
    activate(dialog.locator('[data-start=flight]'))
    table = corridor(page, 'flight', flat)
    toggle = table.locator('[data-cr=toggle]')
    slider = table.locator('input[type=range]')
    expect(toggle).to_have_attribute('aria-pressed', 'false' if flat else 'true')
    if not flat:
        page.wait_for_function('document.querySelector(".cr-scrub input").valueAsNumber>0')
    activate(toggle)
    expect(toggle).to_have_attribute('aria-pressed', 'false')
    expect(slider).not_to_have_value('0')
    slider.press('End')
    expect(slider).to_have_value(slider.get_attribute('max'))
    shot(page, out, 'flight-end')
    if flat:
        expect(table.locator('.cr-camera')).to_be_hidden()
    else:
        photos(table, out, record)
    activate(toggle)
    expect(slider).not_to_have_value(slider.get_attribute('max'))
    record['checked'].append('flight')
    restart(page)
    activate(dialog.locator('[data-start=kite]'))
    table = corridor(page, 'kite', flat)
    expect(table.locator('[data-cr=solo]')).to_be_focused()
    activate(table.locator('[data-cr=duo]' if flat else '[data-cr=solo]'))
    expect(table.locator('.cr-lanes')).to_be_visible()
    if flat:
        scores = []
        for _ in range(20):
            target = table.locator('.cr-live span').inner_text()
            for color in ['蓝', '红']:
                lane = target.split(color+' ')[1][0]
                activate(table.get_by_role('button', name=color+'鸢向'+lane))
            activate(table.locator('[data-cr=toggle]'))
            live = table.locator('.cr-live b')
            expect(live).not_to_have_text(scores[-1] if scores else '0 分 · 0/20')
            scores.append(live.inner_text())
        assert scores[-1].endswith('20/20'), scores
        activate(table.locator('[data-cr=toggle]'))
        expect(table.locator('.cr-result')).to_be_visible()
        expect(table.locator('.cr-seals em')).to_have_count(4)
        shot(page, out, 'kite-finish')
        save_album(table, table.locator('.cr-result [data-cr=souvenir]'), out, 'kite-card', record, [0])
        activate(table.locator('[data-cr=again]'))
        expect(table.locator('.cr-live b')).to_have_text('0 分 · 0/20')
        record['performance'] = scores
    else:
        page.keyboard.press('ArrowRight')
        expect(table.locator('[data-pilot="0"] [data-lane="1"]')).to_have_attribute('aria-pressed','true')
        page.keyboard.press('Space')
        expect(table.locator('[data-cr=toggle]')).to_have_attribute('aria-pressed','false')
    shot(page, out, 'kite')
    record['checked'].append('kite')
    restart(page)
    activate(dialog.locator('[data-start=kite]'))
    table = corridor(page, 'kite', flat)
    expect(table.locator('.cr-choose')).to_be_visible()
    expect(table.locator('.cr-result')).to_be_hidden()
    record['checked'].append('clean restart')


def try_game(page, game, out, record):
    name = game['id']
    dialog = lobby_ready(page)
    activate(dialog.locator('[data-show-games]'))
    activate(dialog.locator('[data-start="'+name+'"]'))
    expect(page.locator('#hometown')).to_be_hidden()
    expect(dialog).to_have_count(0)
    root = page.locator('#corridor .xt-'+name)
    expect(root).to_be_visible(timeout=14000)
    if name in ('indigo','ferry','touhu'):
        sound = root.locator('[data-action=sound]')
        activate(sound)
        expect(sound).to_have_attribute('aria-pressed', 'true')
    if name == 'pool':
        activate(root.locator('[data-shoot]'))
        expect(root.locator('aside span')).to_contain_text('余 5 杆')
        back = root.locator('[data-exit]')
    elif name == 'cards':
        activate(root.locator('[data-play]').first)
        expect(root.locator('[data-next]')).to_be_visible()
        back = root.locator('[data-back]')
    elif name == 'guardian':
        activate(root.locator('[data-key=dodge]'))
        expect(root.locator('output span')).not_to_contain_text('点闪避')
        back = root.locator('[data-key=exit]')
    elif name == 'ridge':
        page.keyboard.press('Space')
        activate(root.locator('.pause'))
        expect(root.locator('.veil')).to_be_visible()
        activate(root.locator('.resume'))
        back = root.locator('.back')
    elif name == 'indigo':
        board = root.locator('[data-board]')
        box = board.bounding_box()
        for x,y,turns in [(.5,.5,()), (.5,.225,('left',)), (.5,.775,('right',)),
                          (.225,.5,('right',)), (.775,.5,('right','right'))]:
            page.touchscreen.tap(box['x']+box['width']*x, box['y']+box['height']*y)
            for key in turns:
                activate(root.locator('[data-action='+key+']'))
        expect(board).to_have_attribute('data-kind','done')
        expect(root.locator('.ind-count')).to_have_text('1000 分')
        png = BASE['download'](page, root.locator('[data-action=save]'))
        cloth = cv2.imdecode(np.frombuffer(png, np.uint8),0)
        assert png.startswith(b'\x89PNG') and cloth.shape == (1600,1600) and cloth.std() > 10
        (out/'indigo.png').write_bytes(png)
        back = root.locator('[data-action=exit]')
    elif name == 'echo':
        activate(root.locator('[data-start]'))
        expect(root).to_have_attribute('data-phase','answer',timeout=9000)
        activate(root.locator('[data-note][data-cue]').first)
        expect(root.locator('.token[data-step=hit]')).to_have_count(1)
        back = root.locator('[data-exit]')
    elif name == 'touhu':
        expect(root).to_have_attribute('data-renderer','three')
        for key, n in [('lotus', 1), ('plum', 2)]:
            activate(root.locator('[data-bowl='+key+']'))
            expect(root.locator('.th-lit strong')).to_have_text(f'{n} / 3')
        for _ in range(5):
            activate(root.locator('[data-action=east]'))
        activate(root.locator('[data-action=cast]'))
        expect(root.locator('.th-result h2')).to_have_text('三灯齐明')
        back = root.locator('[data-action=exit]')
    elif name == 'ferry':
        expect(root).to_have_attribute('data-phase','ready')
        activate(root.locator('[data-action=team]'))
        expect(root.locator('.fr-power input')).to_be_visible()
        stats = root.locator('.fr-stats span')
        previous = stats.inner_text()
        activate(root.locator('[data-action=row]'))
        expect(stats).not_to_have_text(previous)
        back = root.locator('[data-action=exit]')
    else:
        raise AssertionError('Add an actual stop action for '+name)
    shot(page, out, name)
    activate(back)
    expect(root).to_have_count(0)
    table = corridor(page, 'sandbox', False)
    if name == 'touhu':
        activate(table.locator('[data-cr=games]'))
        expect(table.locator('.cr-night span')).to_have_text('已点灯')
        awards = table.locator('.cr-games [data-cr=souvenir]')
        expect(awards).to_contain_text('0 / 8')
        save_album(table, awards, out, 'touhu-card', record, [])
        activate(table.locator('.cr-games [data-cr=close]'))
    if name == 'indigo':
        activate(table.locator('[data-cr=games]'))
        stamp = table.locator('.cr-list [data-visit=indigo] em')
        expect(stamp).to_be_visible()
        expect(stamp).to_have_text('已盖印')
        shot(page, out, 'stamp')
        awards = table.locator('.cr-games [data-cr=souvenir]')
        expect(awards).to_contain_text('1 / 8')
        save_album(table, awards, out, 'indigo-card', record, [5])
        activate(table.locator('.cr-games [data-cr=close]'))
    restart(page)
    if name == 'indigo':
        activate(dialog.locator('[data-start=sandbox]'))
        table = corridor(page, 'sandbox', False)
        expect(table.locator('.cr-list em')).to_have_count(0)
        expect(table.locator('.cr-games [data-cr=souvenir]')).to_contain_text('0 / 8')
        restart(page)


def check(browser, case, folder, output, games):
    out = output/case
    out.mkdir(exist_ok=True, parents=True)
    width, height = CASES[case]
    mobile = case != 'road'
    context = browser.new_context(viewport={'width':width, 'height':height}, device_scale_factor=1,
                                  has_touch=mobile, is_mobile=mobile, offline=True,
                                  reduced_motion='reduce' if mobile else 'no-preference')
    context.add_init_script('('+BASE['STORAGE']+')()')
    context.add_init_script("""
        Object.defineProperty(navigator,'share',{value:async ({url})=>{window.previewShare=url}})
        window.released=[]
        const releaseURL=URL.revokeObjectURL
        URL.revokeObjectURL=url=>{window.released.push(url); releaseURL(url)}
    """)
    if case in ('paper', 'layout', 'fallback'):
        context.add_init_script("""const get=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(k,...args) {
          return k.startsWith('webgl')?null:get.call(this,k,...args)
        }""")
    report = {'browser':browser.version, 'case':case, 'passed':False, 'checked':[], 'unexpected':[], 'errors':[]}
    def network(request):
        url = urlsplit(request.url)
        if url.scheme not in ('data','blob','about') and not (
            url.scheme=='file' and request.is_navigation_request() and url.path.endswith('/index.html')
        ):
            report['unexpected'].append(url.path)
    context.on('request', network)
    context.on('weberror', lambda e:report['errors'].append(str(e.error)[:220]))
    page = context.new_page()
    page.set_default_timeout(12000)
    try:
        page.goto((folder/'index.html').resolve().as_uri(), wait_until='domcontentloaded')
        if case == 'layout':
            layout(page, out, games, report)
        elif case == 'games':
            for game in games:
                try_game(page, game, out, report)
                report['checked'].append(game['id'])
        elif case == 'fallback':
            fallback(page, out, report)
        elif case in ('photos', 'landscape'):
            activate(lobby_ready(page).locator('[data-start=flight]'))
            table = corridor(page, 'flight', False)
            photos(table, out, report)
            restart(page)
            report['checked'].append('mobile camera')
        else:
            journey(page, out, case=='paper', report)
        report['writes'] = page.evaluate('window.writes')
        assert not report['unexpected'] and not report['errors'] and not report['writes'], report
        report['passed'] = True
        print('PASS', case, report['checked'], flush=True)
    except Exception:
        shot(page, out, 'error')
        raise
    finally:
        (out/'evidence.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
        context.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--zip', type=Path, default=PROJECT/'public/downloads/xingtang.zip')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--browser', choices=('chrome', 'msedge'), default='chrome')
    parser.add_argument('--cases', nargs='+', choices=CASES, default=list(CASES))
    args = parser.parse_args()
    folder = args.out/'家乡 展台'
    BASE['extract'](args.zip, folder)
    games = current_games()
    build = {'sha256':hashlib.sha256(args.zip.read_bytes()).hexdigest(), 'catalog':games}
    (args.out/'package.json').write_text(json.dumps(build, ensure_ascii=False, indent=2), encoding='utf-8')
    with sync_playwright() as p:
        browser = p.chromium.launch(channel=args.browser, args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        try:
            for case in args.cases:
                check(browser, case, folder, args.out, games)
        finally:
            browser.close()


if __name__=='__main__':
    main()
