"""Exercise proposal downloads on loopback. Build customer samples from local modules in an offline context."""
import argparse
import base64
import hashlib
import runpy
from pathlib import Path
from urllib.parse import urlsplit

import cv2
import fitz
import numpy as np
from playwright.sync_api import expect, sync_playwright

CHECK = runpy.run_path(str(Path(__file__).with_name('verify-qr-reading.py')))
THEMES = ('kinetic','cozy','night-harbor','classic')
WORKS = ('astra','hometown','research','agent')
MARKUP = '注明使用范围\n</textarea><script>demo()</script> & "原文"'
LONG = MARKUP + '\n' + ('长需求换行须保留。' * 70)[:596-len(MARKUP)] + '终止符'
assert len(LONG) == 600


def assert_fit(page):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert page.evaluate("""[...document.querySelectorAll('dialog[open] select, dialog[open] textarea,dialog[open] button')]
        .every(el=>el.getBoundingClientRect().left>=0 && el.getBoundingClientRect().right<=innerWidth+1)""")


def scan(pdf, url, pages):
    with fitz.open(pdf) as doc:
        assert len(doc)==pages, (pdf.name,len(doc))
        page = doc[0]
        images = page.get_image_info()
        code, = [im for im in images if im['width'] == im['height'] == 360]
        assert len(images) == 2 and any(im['width'] == 320 for im in images)
        for image in images:
            rect = fitz.Rect(image['bbox'])
            assert rect in page.rect
            assert not any(rect.intersects(fitz.Rect(item[:4])) for item in page.get_text('blocks') if item[6]==0)
        image = page.get_pixmap(dpi=192,clip=fitz.Rect(code['bbox']),colorspace=fitz.csGRAY)
        frame = np.frombuffer(image.samples,dtype=np.uint8).reshape(image.height,-1)
        decoded = cv2.QRCodeDetector().detectAndDecode(frame)[0]
        assert decoded == url, (url,decoded)
        assert url in [link.get('uri') for link in page.get_links()]
        if pages==2:
            assert '终止符' in doc[1].get_text()
        else:
            page.get_pixmap(matrix=fitz.Matrix(1.4,1.4)).save(OUT/'previews'/(pdf.stem+'.png'))
        return round(fitz.Rect(code['bbox']).y1)


def inspect(browser, path, width, url, preview, note='', paper=False, missing=False):
    ctx=browser.new_context(offline=True,viewport={'width':width,'height':844},locale='zh-CN')
    doc=ctx.new_page()
    issues=[]
    doc.on('request',lambda req:issues.append(req.url) if req.url.startswith('http') else None)
    doc.on('pageerror',lambda err:issues.append(str(err)))
    try:
        doc.goto(path.resolve().as_uri())
        assert_fit(doc)
        assert not doc.locator('form,script,iframe,object,link').count()
        assert doc.locator('footer a').get_attribute('href') == url
        if note:
            assert doc.locator('.note p,.appendix p').text_content() == note
        for name in preview:
            assert name in doc.locator('main').text_content(),name
        assert doc.locator('header img').count() == (0 if missing else 1)
        assert doc.locator('footer img').count() == (0 if missing else 1)
        assert doc.evaluate('[...document.images].every(i=>i.complete&&i.naturalWidth>0&&i.src.startsWith("data:"))')
        ticks=doc.locator('.check input')
        expect(ticks).to_have_count(3)
        assert ticks.evaluate_all('els=>els.every(el=>!el.checked)')
        saved=path.read_bytes()
        ticks.first.press('Space')
        expect(ticks.first).to_be_checked()
        assert ticks.first.evaluate("el=>getComputedStyle(el,':after').content")!='none'
        ticks.first.click()
        expect(ticks.first).not_to_be_checked()
        assert saved==path.read_bytes()
        if paper:
            pdf=path.with_suffix('.pdf')
            doc.pdf(path=pdf,format='A4',print_background=True,prefer_css_page_size=True)
            bottom=scan(pdf,url,2 if note==LONG else 1)
            print(pdf.name,'QR bottom',bottom,flush=True)
            if not note:
                ticks.first.check()
                marked=doc.pdf(format='A4',print_background=True,prefer_css_page_size=True)
                with fitz.open(stream=marked,filetype='pdf') as marked_pdf, fitz.open(pdf) as blank_pdf:
                    assert len(marked_pdf)==len(blank_pdf)==1
                    def pixels(document):
                        rendered=document[0].get_pixmap(dpi=144,colorspace=fitz.csGRAY)
                        return np.frombuffer(rendered.samples,dtype=np.uint8).reshape(rendered.height,-1)
                    delta=cv2.absdiff(pixels(marked_pdf),pixels(blank_pdf))
                    x,y,w,h=cv2.boundingRect(delta)
                    assert x<200 and y>800 and 8<=w<=45 and 8<=h<=45 and np.count_nonzero(delta)>30,(x,y,w,h)
                doc.reload()
                expect(ticks.first).not_to_be_checked()
                assert saved==path.read_bytes()
        if width==1440 and note==MARKUP:
            with fitz.open(stream=doc.pdf(format='A4',prefer_css_page_size=True),filetype='pdf') as short:
                assert len(short)==1 and 'demo()' in short[0].get_text()
        if width<500 and not paper:
            doc.screenshot(path=OUT/'previews'/(path.stem+'-offline.png'),full_page=True)
        assert not issues,issues
    finally:
        ctx.close()


def visit(browser, theme, work, width, fault=False):
    name=f'{theme}-{work}-{width}'
    viewport={'width':width,'height':900 if width>900 else 680 if width==320 else 844}
    ctx=browser.new_context(viewport=viewport,has_touch=width<900,is_mobile=width<900,locale='zh-CN',
                            reduced_motion='reduce',service_workers='block',accept_downloads=True)
    bad=[]
    broken=False
    ctx.add_cookies([{'url':BASE,'name':'sentinel','value':'do-not-export'}])

    def local(route):
        req=route.request
        path=urlsplit(req.url)
        if path.scheme in ('data','blob'):
            return route.continue_()
        if path.netloc!=urlsplit(BASE).netloc or path.path.startswith('/api/') or req.method!='GET':
            bad.append(path.path)
            return route.abort()
        if path.path.endswith(work+'-thumb.webp') and req.resource_type=='fetch':
            assert not req.header_value('cookie') and not req.header_value('referer')
            if broken:
                return route.fulfill(status=200,body='Not a cover')
        route.continue_()

    ctx.route('**/*',local)
    page=ctx.new_page()
    page.on('pageerror',lambda err:bad.append(str(err)))
    page.set_default_timeout(14000)
    url=CHECK['link'](BASE,theme,work)
    try:
        page.goto(url+'&private=do-not-export',wait_until='domcontentloaded')
        page.locator('.work-gallery:not([inert])').wait_for()
        trigger=page.get_by_role('button', name='产品方案',exact=True)
        panel=page.locator('dialog[open]')
        use=panel.locator('select')
        notes=panel.locator('textarea')
        button=panel.get_by_role('button',name='下载方案',exact=True)
        if fault:
            page.add_init_script("HTMLCanvasElement.prototype.getContext=()=>null")
            page.evaluate("HTMLCanvasElement.prototype.getContext=()=>null")
            broken=True
        trigger.tap() if width<900 else trigger.click()
        if fault:
            expect(panel.get_by_role('alert')).to_contain_text('封面')
        else:
            expect(panel.locator('img')).to_be_visible()
        expect(button).to_be_in_viewport(ratio=1)
        assert_fit(page)
        page.screenshot(path=OUT/'previews'/(name+'-dialog.png'))
        actions=set()
        for i in range(1 if fault else 3):
            scenario=use.select_option(index=i)[0]
            if i==1:
                notes.fill(MARKUP)
            if i==2:
                expect(notes).to_have_value(MARKUP)
                notes.fill(LONG)
            expect(button).to_be_in_viewport()
            preview=panel.locator('h3, dd').all_text_contents()
            assert len(preview)==4 and preview[0] not in actions
            actions.add(preview[0])
            with page.expect_download() as d:
                button.tap() if width<900 else button.click()
            assert scenario in d.value.suggested_filename
            path=OUT/'live'/f'{name}-{i}.html'
            d.value.save_as(path)
            raw=path.read_text('utf8')
            assert 'do-not-export' not in raw
            if not fault:
                original=Path(f'public/assets/portfolio/{work}-thumb.webp').read_bytes()
                assert base64.b64encode(original).decode() in raw
            else:
                expect(panel.get_by_role('status')).to_contain_text('二维码暂不可用')
            inspect(browser,path,width,url,preview,notes.input_value(),width==1440 and i==2,fault)
        page.keyboard.press('Escape')
        expect(panel).to_have_count(0)
        if fault:
            late=[]
            page.on('download',lambda item:late.append(item.suggested_filename))
            page.evaluate("""()=>{
              const previous = window.fetch
              window.fetch = (input,opts)=>{
                if(!String(input).endsWith('-thumb.webp'))return previous(input,opts)
                window.fetch=previous
                return new Promise((_,reject)=>opts.signal.addEventListener('abort',()=>{
                  window.coverAborted = true
                  reject(opts.signal.reason)
                }))
              }
            }""")
            trigger.click()
            notes.fill('cancelled draft')
            button.click()
            expect(panel.get_by_role('button',name='正在生成…',exact=True)).to_be_disabled()
            page.keyboard.press('Escape')
            expect(panel).to_have_count(0)
            assert page.evaluate('window.coverAborted')
            broken=False
        trigger.click()
        expect(notes).to_have_value('')
        if fault:
            expect(panel.locator('img')).to_be_visible()
            assert not late,late
        assert not bad,bad
        print('PASS',name,flush=True)
    finally:
        ctx.close()


def examples(browser):
    # Public origins are offline fixtures. All JavaScript comes from the loopback Vite server.
    modules={}
    entries=CHECK['charts'](browser, CHECK['SITE'], urlsplit(BASE), modules)
    ctx=browser.new_context(offline=True,service_workers='block')

    def serve(route):
        url=urlsplit(route.request.url)
        assert url.netloc==urlsplit(CHECK['SITE']).netloc
        if url.path=='/':
            return route.fulfill(content_type='text/html',body='<body></body>')
        route.fulfill(content_type='text/javascript',body=modules[url.path])

    ctx.route('**/*',serve)
    page=ctx.new_page()
    page.goto(CHECK['SITE']+'/')
    try:
        for theme,work in zip(THEMES,WORKS):
            entry,=[e for e in entries if e['work']==work and e['theme']==theme]
            cover=Path(f'public/assets/portfolio/{work}-thumb.webp').read_bytes()
            output=page.evaluate("""async ([entry,image])=>{
                const {works}=await import('/lib/hub/portfolio.ts');
                const {productSheet,proposalFor}=await import('/lib/hub/product-sheet.ts');
                const work=works.find(w=>w.id===entry.work);
                return work.scenarios.map(s=>({
                    scenario:s, preview:Object.values(proposalFor(work,s)).flat(),
                    html:productSheet(work,s,'',entry.url,entry.png,'data:image/webp;base64,'+image)
                }));
            }""",[entry,base64.b64encode(cover).decode()])
            for row in output:
                dest=OUT/'交付'/(row['scenario']+'.html')
                assert '127.0.0.1' not in row['html'] and 'localhost' not in row['html']
                dest.write_text(row['html'],encoding='utf8',newline='\n')
                assert dest.read_text('utf8') == row['html']
                inspect(browser,dest,390,entry['url'],row['preview'],paper=True)
    finally:
        ctx.close()
    artifacts=sorted((OUT/'交付').iterdir())
    assert len(artifacts)==24
    (OUT/'samples.txt').write_text('\n'.join(f'{hashlib.sha256(p.read_bytes()).hexdigest()} {p.stat().st_size} {p.name}' for p in artifacts)+'\n',encoding='utf8',newline='\n')


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default='http://127.0.0.1:49318')
    parser.add_argument('--out',type=Path,default=Path('outputs/v8/tools/proposals'))
    parser.add_argument('--area',choices=['live','samples','all'],default='all')
    args=parser.parse_args()
    BASE,OUT=args.base.rstrip('/'),args.out
    assert urlsplit(BASE).hostname in ('localhost','127.0.0.1')
    for folder in ('live','previews','交付'):
        (OUT/folder).mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        chrome=pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        print('Chrome',chrome.version,flush=True)
        try:
            if args.area!='live':
                examples(chrome)
            if args.area!='samples':
                for theme,work in zip(THEMES,WORKS):
                    for width in (1440,390):
                        visit(chrome,theme,work,width)
                visit(chrome,'classic','research',320,fault=True)
        finally:
            chrome.close()
