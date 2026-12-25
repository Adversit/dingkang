"""Exercise each public studio in an isolated browser profile."""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright

STUDIOS = ('music-box', 'porcelain', 'astra', 'bloom', 'tide', 'lantern')
COVER = 'nav[aria-label="创作与解谜"] button.'
ACTIVITY = """() => {
  const el = document.activeElement
  return [el.tagName, el.className, el.ariaLabel, el.innerText?.slice(0, 12),
    scrollY, document.documentElement.scrollWidth-innerWidth]
}"""


def open_page(browser, base, width, style):
    page = browser.new_page(
        viewport={'width': width, 'height': 844 if width < 500 else 900},
        reduced_motion='reduce', has_touch=width < 500, is_mobile=width < 500,
    )
    page.set_default_timeout(9000)
    if urlsplit(base).hostname in ('127.0.0.1', 'localhost'):
        page.route('**/api/hub/session*', lambda route: route.fulfill(
            json={'authenticated': False, 'userId': None}))
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.add_init_script("""window.playbackStarts=0
        window.glStarts=0
        const context=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(type,...args) {
          if (type.startsWith("webgl")) window.glStarts++
          return context.call(this,type,...args)
        }
        window.AudioContext=new Proxy(window.AudioContext,{construct(target,args) {
          window.playbackStarts++
          return Reflect.construct(target,args)
        }})""")
    page.goto(base+'/?space=play&style='+style, wait_until='domcontentloaded', timeout=40000)
    page.locator(COVER+'music-box-cover:enabled').wait_for()
    return page, errors

def focus(page, selector):
    page.wait_for_function("""sel => {
      const el = document.activeElement
      if (!el.matches(sel)) return false
      const r = el.getBoundingClientRect()
      return r.top >= 0 && r.top < innerHeight && r.bottom > 0
    }""", arg=selector, timeout=5500)
    state = page.evaluate(ACTIVITY)
    assert state[-1] <= 1, state
    return state


def check(browser, base, width, style, out, all_studios):
    page, errors = open_page(browser, base, width, style)
    from_hall = 'nav[aria-label="创作与解谜"]'
    controls = page.locator(from_hall+' button')
    report = []
    try:
        items = controls.evaluate_all("""buttons=>buttons.map(b=>{
          const r=b.getBoundingClientRect()
          return [b.className,r.x,r.y,r.width,r.height,b.firstElementChild.naturalWidth]
        })""")
        assert {a[0] for a in items} == {s+'-cover' for s in STUDIOS}, items
        assert all(a[3] > 43 and a[4] > 43 for a in items)
        assert not page.locator('dialog canvas,section[inert] canvas').count()
        assert page.evaluate('window.playbackStarts') == 0
        assert page.evaluate('window.glStarts') == 0
        page.wait_for_function("""() => [...document.querySelectorAll('nav button img')]
            .every(el=>el.complete && el.naturalWidth > 0)""")
        page.locator(from_hall).screenshot(path=out/f'{style}-{width}.png')
        assert page.evaluate(ACTIVITY)[-1] <= 1
        cols = sum(abs(a[2]-items[0][2]) < 16 for a in items)
        assert cols in (1,2,3)
        for n in range(0,6,cols):
            row = items[n:n+cols]
            assert all(abs(a[2]-row[0][2]) < 16 for a in row), items
            assert all(a[1] < b[1] for a,b in zip(row,row[1:])), items
        if width in (390,320):
            assert cols == 2, items
        if width == 812:
            assert cols == 3, items
        for index, key in enumerate(STUDIOS if all_studios else STUDIOS[:1]):
            selector = COVER+key+'-cover'
            button = page.locator(selector)
            if width < 500:
                button.tap()
            else:
                button.focus()
                page.keyboard.press('Enter')
            region = 'dialog[open] canvas' if key == 'lantern' else 'section h1'
            before = focus(page, region)
            assert parse_qs(urlsplit(page.url).query)['demo'] == [key]
            if index % 2:
                page.go_back(wait_until='domcontentloaded')
            else:
                back = page.get_by_role('button', name=re.compile('^(返回(游戏与 Demo)?|游戏与 Demo)$')).last
                back.tap() if width < 500 else back.press('Enter')
            after = focus(page, selector)
            assert 'demo' not in parse_qs(urlsplit(page.url).query)
            report.append([key,before[:4],after[:5]])
        print('hall', style, width, len(report))
        if all_studios:
            page.get_by_role('searchbox',name='搜索应用').fill('手摇八音盒')
            page.get_by_role('button',name='打开手摇八音盒').click()
            focus(page, 'section h1')
            page.go_back(wait_until='domcontentloaded')
            focus(page, COVER+'music-box-cover')
            page.keyboard.press('Control+k')
            page.get_by_placeholder('搜索应用或操作…').press('Escape')
            focus(page,COVER+'music-box-cover')
            page.keyboard.press('Control+k')
            page.get_by_placeholder('搜索应用或操作…').fill('八音盒')
            page.get_by_role('option',name=re.compile('手摇八音盒')).click()
            focus(page, 'section h1')
            assert 'demo=music-box' in page.url
            lens = '1.0.57.43.97.02344310'
            page.goto(base+'/?space=play&demo=music-box&lens='+lens, wait_until='domcontentloaded')
            note = page.get_by_role('slider',name='第 1 拍',exact=True)
            page.locator('section[aria-label="手摇八音盒"]:not([inert])').wait_for()
            assert note.input_value() == '0'
            address = page.url
            note.press('ArrowRight')
            assert note.input_value() == '1'
            note.press('ArrowLeft')
            assert page.url == address, page.url
            note.press('ArrowRight')
            updated = parse_qs(urlsplit(page.url).query)['lens'][0]
            assert updated.endswith('.12344310')
            switcher = page.locator('.hub-theme-pill:visible button[aria-checked="true"]').first
            switcher.press('ArrowRight')
            parsed = parse_qs(urlsplit(page.url).query)
            assert parsed['lens'] == [updated] and parsed['style'] and note.input_value() == '1'
            print('search command link and theme', width, updated)
        assert not errors, errors
        (out/f'{style}-{width}.json').write_text(
            json.dumps({'grid':items,'checks':report},ensure_ascii=False,indent=2), encoding='utf8')
    except Exception:
        print(page.url, page.evaluate(ACTIVITY), errors)
        page.screenshot(path=out/f'{style}-{width}-failed.png')
        raise
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('--out',type=Path, required=True)
    parser.add_argument('--browser',default='chrome',choices=['chrome','msedge'])
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    base = args.base.rstrip('/')
    with sync_playwright() as driver:
        browser = driver.chromium.launch(channel=args.browser, args=['--no-proxy-server'])
        client = browser.new_context()
        catalog = client.request.get(base+'/api/hub/catalog').json()['showcases']
        assert {entry['id'] for entry in catalog} == set(STUDIOS)
        client.close()
        try:
            for style in ['night-harbor','classic','cozy','kinetic']:
                for width in [390,1366,320,812]:
                    check(browser,base,width,style,args.out,style=='night-harbor' and width in (390,1366))
        finally:
            browser.close()


if __name__ == '__main__':
    main()
