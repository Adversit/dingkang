"""Review both visitor search surfaces in a disposable browser without external clipboard or writes."""
import argparse
from pathlib import Path
from urllib.parse import urlsplit, parse_qs, unquote
from playwright.sync_api import sync_playwright, expect

parser = argparse.ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:3287')
parser.add_argument('--out', type=Path, default=Path('outputs/v7/search'))
args = parser.parse_args()
base = args.base.rstrip('/')
args.out.mkdir(parents=True, exist_ok=True)
key = 'xilizhuang-koutou'
marker = 'XT-VISIT-71'


def check(browser, theme, width, request, location, action):
    touch = width < 800
    page = browser.new_page(viewport={'width':width,'height':844},has_touch=touch,is_mobile=touch,
                            reduced_motion='reduce' if touch else 'no-preference')
    page.add_init_script("""Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
      writeText:async text=>{window.captured=text}}});""")
    issues = []
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('request',lambda r:issues.append((r.method,urlsplit(r.url).path))
            if marker in unquote(r.url) or r.method not in ['GET','HEAD'] and '/api/' in r.url else None)
    page.set_default_timeout(25000)
    label = f'{theme}-{location}-{action}'
    try:
        page.goto(base+'/?space=play&style='+theme,wait_until='domcontentloaded')
        search = page.get_by_role('searchbox',name='搜索应用')
        expect(search).to_be_visible(timeout=30000)
        expect(page.locator('.hub-top-actions .hub-account-trigger')).to_be_enabled(timeout=20000)
        if action=='palette':
            page.keyboard.press('Control+k')
            modal = page.get_by_role('dialog',name='工作空间命令面板')
            modal.get_by_role('combobox').fill(request+' '+marker)
            expect(modal.locator('[cmdk-item][data-value="xilizhuang-koutou"]')).to_be_visible()
            page.keyboard.press('Enter')
        else:
            if theme=='classic':
                for phrase,title in [('制作离线选编','知流'),('导出插画信笺','晚灯'),('摘录原文并批注','知证')]:
                    search.fill(phrase)
                    expect(page.get_by_role('button',name='打开'+title,exact=True)).to_be_visible()
            search.fill(request+' '+marker)
            entry = page.get_by_role('button',name='打开西李庄到口头集',exact=True)
            expect(entry).to_be_visible()
            if action=='tap':
                entry.tap()
            else:
                search.press('Enter')
        frame = page.frame_locator('iframe[data-module=xilizhuang-koutou]')
        if location:
            expect(frame.locator('#geo')).to_have_attribute('data-place',location,timeout=45000)
            expect(frame.locator('.geo-loading')).to_be_hidden(timeout=45000)
        else:
            expect(frame.locator('#bell[data-view=three]')).to_be_visible(timeout=45000)
            expect(frame.locator('.bell-do')).not_to_be_empty(timeout=45000)
        params = parse_qs(urlsplit(page.url).query)
        assert params['app']==[key] and params['style']==[theme] and marker not in unquote(page.url)
        assert params.get('map') == ([location] if location else None)
        page.get_by_role('button',name='分享游戏',exact=True).click()
        page.wait_for_function('window.captured')
        link = page.evaluate('window.captured')
        share = parse_qs(urlsplit(link).query)
        assert marker not in link and share.get('map')==params.get('map') and share['app']==[key]
        page.screenshot(path=args.out/(label+'.jpg'),quality=89)
        page.locator('.hub-game-back').click()
        expect(search).to_be_visible(timeout=25000)
        expect(search).to_have_value('' if action=='palette' else request+' '+marker)
        assert 'map' not in parse_qs(urlsplit(page.url).query) and marker not in page.url and not issues, issues
        print('PASS', label,flush=True)
    except Exception:
        print('FAIL',label,issues,flush=True)
        page.screenshot(path=args.out/(label+'-failed.png'))
        raise
    finally:
        page.context.close()


if __name__ == '__main__':
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        for case in [('classic',390,'我想看西里庄村子的布局','village','tap'),
                     ('night-harbor',1440,'看看口头镇的地图','town','palette'),
                     ('kinetic',1440,'西李庄到口头镇的路线','route','keyboard'),
                     ('cozy',390,'口头水库的卫星图','lake','tap'),
                     ('classic',1440,'我想去赶集',None,'keyboard')]:
            check(browser,*case)
        browser.close()
