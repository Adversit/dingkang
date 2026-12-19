"""Follow real gallery links in separate, disposable tabs. No account or clipboard changes."""
import argparse
from pathlib import Path
from urllib.parse import parse_qsl, urlsplit, urlencode

from playwright.sync_api import sync_playwright, expect

parser=argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:5173')
parser.add_argument('--out',type=Path,default=Path('outputs/v7/visitor-return'))
parser.add_argument('--themes',nargs='+',default=['classic','night-harbor','cozy','kinetic'])
args=parser.parse_args()
base=args.base.rstrip('/')
args.out.mkdir(parents=True,exist_ok=True)
capture="""Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{window.copied=text}}});"""


def params(url):
    fields=parse_qsl(urlsplit(url).query,keep_blank_values=True)
    assert len(fields)==len(dict(fields)),url
    return dict(fields)


def gallery(page, fields):
    expect(page.locator('.work-gallery:not([inert]):visible')).to_have_attribute('data-current-work',fields['work'],timeout=35000)
    expect(page.locator('.hub-shell:visible')).to_have_attribute('data-theme',fields['style'])
    assert params(page.url)==fields,page.url


def revisit(browser, theme, shared):
    width,height=(390,844) if shared else (1440,900)
    context=browser.new_context(viewport=dict(width=width,height=height),has_touch=shared,is_mobile=shared,
                                reduced_motion='reduce' if shared else 'no-preference')
    context.add_init_script(capture)
    issues=[]
    context.on('weberror',lambda e:issues.append(str(e.error)[:180]))
    context.on('request',lambda r:issues.append((r.method,urlsplit(r.url).path))
               if r.method not in ['GET','HEAD'] and '/api/' in r.url else None)
    parent=context.new_page()
    child=None
    tag=f'{theme}-{width}'
    try:
        fields=dict(space='portfolio',work='astra',style=theme)
        if shared:
            fields['view']='show'
        parent.goto(base+'/?'+urlencode(fields),wait_until='domcontentloaded')
        gallery(parent,fields)
        lens=parent.locator('[data-work-preview=astra]:visible')
        lens.locator('canvas[data-ready=true]').wait_for()
        key=lens.locator('button:has(canvas)')
        key.press('ArrowRight')
        link=lens.locator('a[href*="demo=porcelain"]')
        before=link.get_attribute('href')
        tune=params(before)['lens']
        with parent.expect_popup() as popup:
            link.click()
        child=popup.value
        cup=child.get_by_role('region',name='音乐瓷',exact=True)
        expect(cup).to_be_visible(timeout=35000)
        assert child.evaluate('window.opener===null')
        cup.get_by_role('button',name='花口钵',exact=True).click()
        expect(cup).to_have_attribute('data-shape','bowl')
        assert params(child.url)['via']==('show' if shared else 'portfolio') and params(child.url)['style']==theme
        child.reload(wait_until='domcontentloaded')
        expect(cup).to_have_attribute('data-shape','bowl',timeout=35000)
        assert cup.locator('[data-note]').evaluate_all("keys=>keys.map(k=>k.dataset.note).join('')")==tune.split('.')[-1]
        cup.get_by_role('button',name='复制作品链接',exact=True).first.click()
        child.wait_for_function('window.copied')
        copied=params(child.evaluate('window.copied'))
        assert copied==dict(space='play',demo='porcelain',shape='bowl',glaze='midnight',lens=tune),copied
        cup.get_by_role('button',name='返回作品集',exact=True).click()
        gallery(child,fields)
        child.close()
        expect(link).to_have_attribute('href',before)
        parent.locator('[data-work="hometown"]:visible').click()
        fields['work']='hometown'
        gallery(parent,fields)
        with parent.expect_popup() as popup:
            parent.locator('a[href*="map=route"]:visible').click()
        child=popup.value
        assert child.evaluate('window.opener===null')
        frame=child.frame_locator('iframe[data-module=xilizhuang-koutou]')
        geo=frame.locator('#geo')
        expect(geo).to_have_attribute('data-place','route',timeout=45000)
        expect(geo.locator('.geo-loading')).to_be_hidden(timeout=45000)
        geo.locator('[data-stop=town]').click()
        child.wait_for_function("new URL(location.href).searchParams.get('map')==='town'")
        assert params(child.url)==dict(fields,app='xilizhuang-koutou',map='town')
        child.locator('.hub-game-back').click()
        gallery(child,fields)
        child.screenshot(path=args.out/(tag+'.jpg'),quality=85)
        child.locator('[data-work=astra]:visible').click()
        gallery(child,dict(fields,work='astra'))
        gallery(parent,fields)
        assert not issues,issues
        print('PASS',tag,'bowl, reload, share, home, town, home, tune unchanged',flush=True)
    except Exception:
        for label,page in [('parent',parent),('child',child)]:
            if page and not page.is_closed():
                page.bring_to_front()
                page.screenshot(path=args.out/f'{label}-{tag}-fail.png')
        print('FAIL',tag,issues,flush=True)
        raise
    finally:
        context.close()


if __name__=='__main__':
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        for theme in args.themes:
            for shared in [True,False]:
                revisit(browser,theme,shared)
        browser.close()
