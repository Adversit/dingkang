"""Exercise the public artwork. --cover renders a local cover to outputs/v6/bloom."""
import argparse
import base64
import subprocess
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright, expect


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('url', nargs='?', default='http://127.0.0.1:5173')
parser.add_argument('--cover', action='store_true')
args = parser.parse_args()
base = args.url.rstrip('/')
out = Path('outputs/v6/bloom') / urlsplit(base).hostname
out.mkdir(parents=True, exist_ok=True)


def button(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def check(chrome, width, height, fallback=False):
    page = chrome.new_page(viewport={'width': width, 'height': height},
                           has_touch=True, reduced_motion='reduce')
    page.context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=base)
    page.set_default_timeout(20000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:120]))
    page.on('console', lambda m: errors.append(m.text[:160]) if 'Shader Error' in m.text else None)
    if fallback:
        page.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(kind,...args){
            return kind.includes('webgl') ? null : get.call(this,kind,...args)
          }""")
    page.goto(base+'/?space=play&demo=bloom', wait_until='domcontentloaded')
    studio = page.locator('section[aria-label="光蝶星云"]')
    surface = studio.locator('[data-state]')
    state = 'poster' if fallback else 'ready'
    expect(studio.locator(f'[data-state="{state}"]')).to_have_count(1, timeout=20000)
    expect(surface).to_have_count(1)
    expect(surface).to_have_attribute('data-state', state)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth+1")
    assert studio.evaluate("s => s.scrollWidth <= s.clientWidth + 1")
    prefix = str(width) + ('-fallback' if fallback else '')
    page.screenshot(path=out/(prefix+'.jpg'), quality=91)
    if fallback:
        expect(studio.locator('canvas')).to_have_count(0)
        assert page.evaluate("""async()=>{const img=new Image();img.src='/assets/hub/bloom.webp';
          await img.decode();return img.naturalWidth>500}""")
    else:
        canvas = surface.locator('canvas')
        expect(canvas).to_be_visible()
        expect(button(studio, '播放')).to_be_visible()
        original = canvas.screenshot()
        button(studio, '音效').tap()
        expect(button(studio, '音效')).to_have_attribute('aria-pressed','true')
        box = canvas.bounding_box()
        cdp = page.context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent',dict(type='touchStart',touchPoints=[{
            'x':box['x']+box['width']*.6,'y':box['y']+box['height']*.45}]))
        expect(surface).to_have_attribute('data-held','')
        moved = canvas.screenshot(path=out/(prefix+'-scatter.png'))
        cdp.send('Input.dispatchTouchEvent',dict(type='touchEnd',touchPoints=[]))
        assert original != moved, 'static touch response'
        expect(surface).not_to_have_attribute('data-held','')
        button(studio, '重聚').tap()
        surface.focus()
        page.keyboard.down('Space')
        expect(surface).to_have_attribute('data-held','')
        page.keyboard.up('Space')
        button(studio, '播放').tap()
        expect(button(studio,'暂停')).to_be_visible()
        assert original != canvas.screenshot(), 'static motion'
        button(studio,'暂停').tap()
        button(studio,'全屏').tap()
        expect(button(studio,'退出全屏')).to_be_visible()
        button(studio,'退出全屏').tap()
        expect(button(studio,'全屏')).to_be_visible()
    button(studio, '分享').tap()
    page.wait_for_function("async()=> (await navigator.clipboard.readText()).includes('demo=bloom')")
    button(studio, '返回').tap()
    expect(page.locator('.bloom-cover')).to_be_visible()
    assert not errors, errors
    if width == 390 and not fallback:
        page.get_by_role('searchbox').fill('我想看蝴蝶')
        button(page,'打开光蝶星云').tap()
        expect(surface).to_have_attribute('data-state','ready')
    page.close()
    print(prefix,'OK',flush=True)


def cover(chrome):
    from imageio_ffmpeg import get_ffmpeg_exe
    page = chrome.new_page(viewport={'width': 1600, 'height': 1200}, reduced_motion='reduce')
    page.goto(base+'/?space=play&demo=bloom',wait_until='domcontentloaded')
    stage = 'section[aria-label="光蝶星云"]'
    canvas = page.locator(stage+' [data-state=ready] canvas')
    canvas.wait_for()
    page.add_style_tag(content=f"""{stage}{{position:fixed!important;inset:0!important;width:1600px!important;
      height:1000px!important;z-index:999!important}}
      {stage} > :not([data-state]){{visibility:hidden!important}}""")
    page.wait_for_function("document.querySelector('[data-state=ready] canvas').clientWidth===1600")
    encoded = canvas.evaluate("el=>el.toDataURL('image/png').split(',')[1]")
    (out/'bloom.png').write_bytes(base64.b64decode(encoded))
    subprocess.run([get_ffmpeg_exe(),'-loglevel','error','-y','-i',out/'bloom.png',
                    '-quality','94',out/'bloom.webp'],check=True)
    print(out/'bloom.webp')
    page.close()


with sync_playwright() as api:
    browser = api.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    if args.cover:
        cover(browser)
    else:
        for size in [(1440,960), (390,844), (320,640), (812,375)]:
            check(browser,*size)
        check(browser,375,812,True)
    browser.close()
