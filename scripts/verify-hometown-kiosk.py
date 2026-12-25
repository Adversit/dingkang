"""Extract the public exhibit, run it from file: offline, and verify public-only exports."""
import argparse
import gzip
import hashlib
import json
import runpy
import zipfile
from pathlib import Path
from urllib.parse import urlsplit

import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

PROJECT = Path(__file__).resolve().parents[1]
HOME = PROJECT/'public/apps/xilizhuang-koutou'
RIDE = runpy.run_path(Path(__file__).with_name('verify-hometown-ride.py'))
SIZES = {'wide':(1440,900),'phone':(390,844),'narrow':(320,568),'short':(812,375),
         'paper':(390,844),'atlas':(1366,820),'motion':(1366,768)}
STORAGE = """() => {
  const all=window.writes=[]
  for(const k of ['setItem','clear','removeItem']){
    const fn=Storage.prototype[k]
    Storage.prototype[k]=function(...args) { all.push([k,args[0]]); return fn.apply(this,args) }
  }
  window.addEventListener('securitypolicyviolation',e=>all.push(['policy',e.violatedDirective,e.blockedURI]))
}"""


def extract(archive, folder):
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        entries=z.namelist()
        allowed={'index.html','compare.html','START.txt','SHA256SUMS.txt','credits/Three.txt',
                 'credits/illustrations.md','credits/QR.txt','fair/models/SOURCES.txt',
                 'data/atlas.kmz','data/route.kml','data/roads.json','data/footprints.json','data/footprints-extra.json',
                 'data/SOURCES.txt','data/FOOTPRINTS.txt','data/TERRAIN.txt','data/COVER.txt'}
        assert set(entries)==allowed and len(entries)==len(allowed)
        manifest=z.read('SHA256SUMS.txt').decode().splitlines()
        assert {row[66:] for row in manifest} == allowed-{'SHA256SUMS.txt'}
        for row in manifest:
            name=row[66:]
            assert hashlib.sha256(z.read(name)).hexdigest()==row[:64]
            if name.startswith(('data/','fair/')):
                source=(HOME/name).read_bytes()
                assert z.read(name)==(source if name.endswith('.kmz') else source.replace(b'\r\n',b'\n')),name
        assert 'OpenStreetMap' in z.read('START.txt').decode()
        assert '../' not in z.read('credits/illustrations.md').decode()
        for file in ['index.html','compare.html']:
            source=z.read(file).decode()
            assert '/hub-storage.js' not in source
            assert 'http://127.' not in source and 'http://localhost' not in source
            assert 'default-src \'none\'' in source and 'script src=' not in source
        z.extractall(folder)
    print('ZIP',len(entries),'entries',archive.stat().st_size,hashlib.sha256(archive.read_bytes()).hexdigest())


def download(page, control):
    with page.expect_download() as pending:
        control.click()
    assert not pending.value.failure()
    return pending.value.path().read_bytes()


def compare(context,page,out,flat=False):
    with context.expect_page() as new_tab:
        page.locator('.show-model').click()
    twin=new_tab.value
    expect(twin.locator('.save:enabled')).to_have_count(2,timeout=25000)
    assert twin.url.endswith('/compare.html') and twin.url.startswith('file:')
    expect(twin.locator('#labels')).to_contain_text('西李庄村')
    expect(twin.locator('#labels')).to_contain_text('口头镇')
    if not flat:
        twin.locator('#north').click()
        expect(twin.locator('#north')).to_have_attribute('aria-pressed','true')
        twin.locator('#plus').click()
        expect(twin.locator('#meter')).not_to_have_text('1×')
        twin.locator('#reset').click()
    for i,place in enumerate(('village','town')):
        twin.locator('[data-mode='+place+']').click()
        data=download(twin,twin.locator('#labels button.save').nth(i))
        assert data[:4]==b'glTF' and data==gzip.decompress((HOME/('compare/'+place+'.bin')).read_bytes())
    twin.locator('[data-mode=both]').click()
    twin.screenshot(path=out/'two-places.png')
    assert not twin.evaluate('window.writes')
    twin.close()
    page.bring_to_front()


def ride(page,out,touch,flat):
    enter=page.locator('[data-start=ride]')
    enter.tap() if touch else enter.press('Enter')
    root=RIDE['rendered'](page,'paper' if flat else 'three','step')
    expect(root).to_have_attribute('data-collected','0')
    page.screenshot(path=out/'ride.png')
    for i in range(12):
        expect(root).to_have_attribute('data-state','choose')
        RIDE['choose'](page,i,touch=touch,keys=not touch)
    expect(root).to_have_attribute('data-state','finish')
    page.screenshot(path=out/'finish.png')
    ticket=RIDE['ticket'](page,page,out,'end')
    RIDE['act'](page,'exit')
    expect(page.locator('#hometown')).to_be_visible()
    assert page.url.startswith('file:') and not urlsplit(page.url).query
    return ticket


def atlas(page,out):
    page.locator('[data-start=route]').click()
    root=page.locator('#geo')
    expect(root).to_have_attribute('data-view','three',timeout=15000)
    for place in ['village','town','lake','route']:
        root.locator('[data-stop='+place+']').click()
        expect(root).to_have_attribute('data-place',place)
    root.get_by_role('button',name='Google Maps 对照、地图来源与说明',exact=True).click()
    expect(root.locator('.geo-info')).to_be_visible()
    assert download(page,root.locator('a[download$=".kml"]')) == (HOME/'data/route.kml').read_bytes().replace(b'\r\n',b'\n')
    assert download(page,root.locator('a[download$=".kmz"]')) == (HOME/'data/atlas.kmz').read_bytes()
    for name in ['roads','footprints','footprints-extra']:
        source=root.locator('a[download$="'+name+'.json"]')
        assert download(page,source)==(HOME/('data/'+name+'.json')).read_bytes().replace(b'\r\n',b'\n')
    page.screenshot(path=out/'atlas-sources.png')
    root.locator('.geo-info [data-geo=dismiss]').first.click()
    root.locator('[data-geo=exit]').click()
    expect(page.locator('#hometown')).to_be_visible()


def restart_from_compare(page,folder):
    page.goto((folder/'compare.html').resolve().as_uri())
    link=page.locator('footer a')
    assert link.get_attribute('href')=='./index.html?map=route'
    with page.context.expect_page() as pop:
        link.click()
    trip=pop.value
    trip.set_default_timeout(12000)
    expect(trip.locator('#geo')).to_have_attribute('data-view','three',timeout=15000)
    trip.locator('#geo [data-geo=exit]').click()
    trip.locator('#hometown [data-fair=more]').click()
    reset=trip.locator('[data-fair=restart]')
    trip.once('dialog',lambda dialog:dialog.dismiss())
    reset.click()
    expect(reset).to_be_visible()
    assert urlsplit(trip.url).query=='map=route'
    assert not trip.evaluate('window.writes')
    trip.once('dialog',lambda dialog:dialog.accept())
    reset.click()
    expect(trip.locator('.show-home[open]')).to_be_visible(timeout=16000)
    assert not urlsplit(trip.url).query and not trip.evaluate('window.writes')
    trip.close()


def check(browser,label,folder,base):
    out=base/label
    out.mkdir(exist_ok=True,parents=True)
    w,h=SIZES[label]
    touch=w<=812
    context=browser.new_context(viewport={'width':w,'height':h}, device_scale_factor=1,
                                has_touch=touch,is_mobile=touch,offline=True,
                                reduced_motion='no-preference' if label=='motion' else 'reduce')
    context.add_init_script('('+STORAGE+')()')
    if label=='paper':
        context.add_init_script("""const real=HTMLCanvasElement.prototype.getContext
        HTMLCanvasElement.prototype.getContext=function(k,...x) {
          return k.startsWith("webgl")?null:real.call(this,k,...x)
        }""")
    unexpected,errors=[],[]
    context.on('request',lambda r:unexpected.append(urlsplit(r.url).path)
               if urlsplit(r.url).scheme not in ('data','blob','about')
               and not (urlsplit(r.url).scheme=='file' and r.is_navigation_request()
                        and urlsplit(r.url).path.endswith(('/index.html','/compare.html'))) else None)
    context.on('weberror',lambda e:errors.append(str(e.error)[:220]))
    page=context.new_page()
    page.set_default_timeout(13000)
    report={'viewport':[w,h],'browser':browser.version,'external':unexpected,'errors':errors,'passed':False}
    try:
        page.goto((folder/'index.html').resolve().as_uri())
        root=page.locator('#hometown')
        lobby=page.locator('.show-home')
        expect(lobby).to_be_visible()
        expect(lobby.locator('[data-start=ride]')).to_be_focused()
        expect(root).to_have_attribute('data-view','flat' if label=='paper' else 'three',timeout=15000)
        assert lobby.evaluate('el=>el.scrollWidth<=el.clientWidth+1 && el.scrollHeight<=el.clientHeight+1')
        assert root.locator('.fair-locations').evaluate('el=>getComputedStyle(el).opacity')=='0'
        page.screenshot(path=out/'lobby.png')
        if not touch:
            qr=lobby.locator('.show-qr canvas').screenshot()
            text=cv2.QRCodeDetector().detectAndDecode(cv2.imdecode(np.frombuffer(qr,np.uint8),0))[0]
            assert text==RIDE['TARGET'],text
            report['join']=text
        if label in ('wide','paper'):
            compare(context,page,out,label=='paper')
        if label in ('wide','phone','paper'):
            report['ticket']=ride(page,out,touch,label=='paper')
            assert page.evaluate('window.writes')==[]
            if label=='phone':
                page.goto((folder/'index.html').resolve().as_uri()+'?map=ride')
            else:
                page.reload()
            expect(lobby).to_be_visible()
            page.locator('[data-start=ride]').click()
            expect(page.locator('#ride')).to_have_attribute('data-collected','0')
            RIDE['rendered'](page,'paper' if label=='paper' else 'three','step')
            expect(page.locator('link')).to_have_count(0)
        elif label=='atlas':
            atlas(page,out)
            assert page.evaluate('window.writes')==[]
            restart_from_compare(page,folder)
        elif label=='motion':
            page.wait_for_timeout(11500)
            page.screenshot(path=out/'lanterns.png')
            page.keyboard.press('Escape')
            expect(lobby).to_have_count(0)
            expect(root).to_have_attribute('data-night','false')
        else:
            page.locator('[data-start=village]').tap()
            expect(lobby).to_have_count(0)
            root.locator('[data-fair=more]').tap()
            expect(root.locator('[data-fair=restart]')).to_be_visible()
            expect(root.locator('[data-fair=sync]')).to_have_count(0)
        report['writes']=page.evaluate('window.writes')
        assert not unexpected and not errors and not report['writes'], report
        report['passed']=True
        print('PASS',label,report)
    except Exception:
        print('FAIL',label,report)
        page.screenshot(path=out/'error.png')
        raise
    finally:
        (out/'evidence.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        context.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--zip',type=Path,default=PROJECT/'public/downloads/xingtang.zip')
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--browser',choices=['chrome','msedge'],default='chrome')
    parser.add_argument('--cases',nargs='+',choices=SIZES,default=list(SIZES))
    args=parser.parse_args()
    folder=args.out/'行唐 乡集'
    extract(args.zip,folder)
    failed=[]
    with sync_playwright() as driver:
        browser=driver.chromium.launch(channel=args.browser)
        for label in args.cases:
            try:
                check(browser,label,folder,args.out)
            except Exception as e:
                failed.append(label)
                print(type(e).__name__,str(e)[:500])
        browser.close()
    if failed:
        raise SystemExit(', '.join(failed)+' failed')


if __name__=='__main__':
    main()
