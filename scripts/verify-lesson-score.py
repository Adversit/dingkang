"""Verify the local guest music-box lesson downloads in an isolated Chrome profile."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET

import fitz
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
HASH=json.loads((ROOT/'scripts/showcase/sheets.json').read_text(encoding='utf8'))
ROUTE='/assets/lessons/score/'
CASES={320:(640,'night-harbor'),390:(844,'cozy'),1366:(850,'classic'),1440:(900,'kinetic')}


def lesson(data,role):
    doc_hash=sha256(data).hexdigest()
    assert doc_hash==HASH[f'score-class/{role}.pdf']
    assert data==(ROOT/'public/assets/lessons/score'/f'{role}.pdf').read_bytes()
    with fitz.open(stream=data,filetype='pdf') as doc:
        assert len(doc)==1 and not doc[0].get_links()
        page=doc[0]
        mm=[round(n*25.4/72,2) for n in (page.rect.width,page.rect.height)]
        assert abs(mm[0]-210)<.5 and abs(mm[1]-297)<.5
        text=page.get_text()
        assert '八拍里的星光' in text and 'Dingkang' in text and '97' in text
        assert ('学生创作单' if role=='student' else '教师带领单') in text
        assert '11234567' not in text and 'Users\\' not in text and 'file:///' not in text
        assert not doc.metadata['author']
        return dict(sha256=doc_hash,mm=mm,title=doc.metadata['title'])


def button(elem,title):
    return elem.get_by_role('button',name=title,exact=True)


def run(browser,base,width,out):
    height,theme=CASES[width]
    touch=width<600
    ctx=browser.new_context(viewport={'width':width,'height':height},has_touch=touch,is_mobile=touch,
        device_scale_factor=2 if touch else 1,service_workers='block',permissions=[],accept_downloads=True)
    page=ctx.new_page()
    page.set_default_timeout(17000)
    requests,downloads,issues,session=[],[],[],[]
    armed=None
    def guest(route):
        r=route.request
        if r.url.startswith(('data:','blob:')):
            return route.continue_()
        if not r.url.startswith(base+'/') or r.method!='GET':
            issues.append('blocked '+r.method+' '+urlsplit(r.url).path)
            return route.abort()
        path=r.url[len(base):]
        if path=='/api/hub/session':
            session.append(True)
            return route.fulfill(json={'authenticated':False,'userId':None})
        if path.startswith('/api/'):
            issues.append('unexpected API '+path)
            return route.abort()
        if path.startswith('/assets/lessons/'):
            requests.append(path)
            if path!=armed:
                issues.append('unrequested asset '+path)
                return route.abort()
        route.continue_()
    ctx.route('**/*',guest)
    ctx.route_web_socket('**/*',lambda ws:None)
    page.on('pageerror',lambda e:issues.append(str(e)))
    page.on('download',lambda d:downloads.append(d.suggested_filename))
    page.on('popup',lambda _:issues.append('unexpected popup'))
    page.add_init_script("Object.defineProperty(navigator,'mediaDevices',{get(){throw Error('No media devices')}})")
    def use(el):
        el.tap() if touch else el.press('Enter')
    def capture(name):
        page.screenshot(path=out/f'{width}-{name}.png',scale='css')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert dialog.evaluate('d=>d.scrollWidth<=d.clientWidth+1')
    try:
        page.goto(base+'/?space=play&demo=music-box&lens=1.2.15.21.116.01234567&style='+theme)
        room=page.get_by_role('region',name='手摇八音盒')
        expect(room).to_have_js_property('inert',False,timeout=22000)
        expect(room.locator('canvas[data-light]')).to_be_visible(timeout=22000)
        launch=button(room,'做纸带')
        expect(launch).to_be_enabled(timeout=22000)
        links=room.locator(f'a[href^="{ROUTE}"]')
        expect(links).to_have_count(0)
        first=room.get_by_role('slider',name='第 1 拍')
        expect(first).to_have_value('0')
        first.press('ArrowUp')
        expect(first).to_have_value('1')
        url=page.url
        assert '11234567' in url,url
        use(launch)
        dialog=page.get_by_role('dialog',name='纸带打样')
        pdf=button(dialog,'下载 A4 纸谱')
        expect(pdf).to_be_enabled()
        expect(links).to_have_count(2)
        expect(button(dialog,'校对孔位')).to_be_visible()
        expect(button(dialog,'工坊拼版')).to_be_visible()
        expect(dialog).to_contain_text('原曲')
        assert dialog.evaluate('d=>d.contains(document.activeElement)')
        capture('open')
        assert session and not requests and not downloads and not issues,(session,requests,downloads,issues)
        result={'theme':theme,'width':width,'touch':touch,'automatic':len(downloads),'preload':list(requests)}
        if not touch:
            page.keyboard.press('Escape')
            expect(dialog).to_have_count(0)
            active=page.evaluate("document.activeElement.tagName + ' ' + document.activeElement.textContent.slice(0,20)")
            print('Focus after Escape',width,active,flush=True)
            expect(launch).to_be_focused()
            hum=button(room,'哼成纸谱')
            hum.press('Enter')
            listen=page.get_by_role('dialog',name='哼成纸谱')
            expect(listen).to_be_visible()
            page.keyboard.press('Escape')
            expect(listen).to_have_count(0)
            expect(hum).to_be_focused()
            result['humFocus']=True
            launch.press('Enter')
            expect(pdf).to_be_enabled()
            assert not downloads and not requests
            if args.nested:
                states={}
                for target,modal in [('校对孔位','纸带校对'),('工坊拼版','工坊拼版')]:
                    source=button(dialog,target)
                    source.press('Enter')
                    sheet=page.get_by_role('dialog',name=modal)
                    expect(sheet).to_be_visible()
                    if target=='工坊拼版':
                        button(sheet,'加入当前曲').press('Enter')
                        inspect=button(sheet,'校对 01 号')
                        inspect.press('Enter')
                        review=page.get_by_role('dialog',name='纸带校对')
                        expect(review).to_be_visible()
                        page.keyboard.press('Escape')
                        expect(review).to_have_count(0)
                        expect(inspect).to_be_focused()
                        states['校对 01 号']=True
                    page.keyboard.press('Escape')
                    expect(sheet).to_have_count(0)
                    expect(source).to_be_enabled()
                    page.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
                    states[target]=source.evaluate('b=>b===document.activeElement')
                    print('Nested focus',width,target,states[target],page.evaluate('document.activeElement.tagName'),flush=True)
                result['nestedFocus']=states
                assert all(states.values()),states
        for role in ('student','teacher'):
            path=ROUTE+role+'.pdf'
            link=dialog.locator(f'a[href="{path}"]')
            expect(link).to_be_visible()
            assert link.get_attribute('target') in (None,'','_self')
            name=link.get_attribute('download')
            label='学生页' if role=='student' else '教师页'
            expect(link).to_have_text(label+' PDF')
            assert name=='八拍里的星光-'+label+'.pdf',name
            if touch:
                link.scroll_into_view_if_needed()
            else:
                for _ in range(15):
                    if link.evaluate('a=>a===document.activeElement'):
                        break
                    page.keyboard.press('Tab')
                    assert dialog.evaluate('d=>d.contains(document.activeElement)')
                expect(link).to_be_focused()
            assert link.evaluate('''a=>{const b=a.getBoundingClientRect();
                return b.height>=44&&b.width>40&&a.scrollWidth<=a.clientWidth+1&&
                a.contains(document.elementFromPoint(b.x+b.width/2,b.y+b.height/2))}''')
            capture(role)
            armed=path
            with page.expect_download() as offer:
                use(link)
            got=offer.value
            assert got.url==base+path and got.suggested_filename==name,(got.url,name,got.suggested_filename)
            dest=out/f'{width}-{role}.pdf'
            got.save_as(dest)
            armed=None
            result[role]=dict(name=name,**lesson(dest.read_bytes(),role))
            expect(dialog).to_be_visible()
            assert page.url==url and len(ctx.pages)==1
        assert result['teacher']['name']!=result['student']['name']
        assert len(downloads)==2 and not issues,issues
        # Losing the network must not affect already loaded custom proof operations.
        ctx.set_offline(True)
        for kind,control in [('pdf',pdf),('svg',button(dialog,'下载 SVG 切割图'))]:
            control.scroll_into_view_if_needed()
            with page.expect_download() as offer:
                use(control)
            dest=out/f'{width}-custom.{kind}'
            offer.value.save_as(dest)
            assert offer.value.suggested_filename=='八音盒-D4-D4-E4-G4-A4-C5-D5-E5.'+kind
            if kind=='svg':
                root=ET.fromstring(dest.read_bytes())
                holes=[float(c.get('cy')) for c in root.findall('.//{*}circle')]
                assert holes==[32.5,32.5,30.5,26.5,24.5,20.5,18.5,16.5],holes
                result['customY']=holes
            else:
                with fitz.open(dest) as doc:
                    assert len(doc)==1 and abs(doc[0].rect.width*25.4/72-210)<.5
        if touch:
            button(dialog,'关闭打样').tap()
        else:
            page.keyboard.press('Escape')
        expect(dialog).to_have_count(0)
        if not touch:
            expect(launch).to_be_focused()
        expect(first).to_have_value('1')
        assert page.url==url and len(downloads)==4 and not issues,(downloads,issues)
        result.update(downloads=downloads,requests=requests,errors=issues,guestSession=bool(session),
                      closeFocus=launch.evaluate('n=>n===document.activeElement'))
        (out/f'{width}.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf8')
        print('PASS',width,theme,downloads,flush=True)
    except Exception:
        page.screenshot(path=out/f'{width}-failed.png',scale='css')
        print('FAIL',width,requests,downloads,issues,flush=True)
        raise
    finally:
        ctx.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base',nargs='?',default='http://127.0.0.1:49331')
    parser.add_argument('--out',type=Path,default=ROOT/'outputs/v8/lesson-score')
    parser.add_argument('--widths',nargs='+',type=int,choices=CASES,default=list(CASES))
    parser.add_argument('--nested',action='store_true',help='Check return focus from both nested tools')
    args=parser.parse_args()
    assert urlsplit(args.base).hostname in ('127.0.0.1','localhost','::1')
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--use-fake-device-for-media-stream','--enable-unsafe-swiftshader'])
        print('Chrome',browser.version,flush=True)
        for width in args.widths:
            run(browser,args.base.rstrip('/'),width,args.out)
        browser.close()
