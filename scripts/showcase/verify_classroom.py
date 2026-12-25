"""Open each checked class in an offline profile straight from its distribution ZIP."""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright, expect

from build import check, quiet_context, unpack
from classroom import LESSONS, checked_pdf, selected


def extract(root, folder, name, meta):
    raw = (root/(name+'.zip')).read_bytes()
    check(sha256(raw).hexdigest()==meta['sha256'] and len(raw)==meta['bytes'],'Wrong ZIP')
    names = selected(name) | {'index.html','lesson.css','teacher.pdf','student.pdf','teacher.html','student.html'}
    if name=='field':
        names |= {'day.pdf','night.pdf'}
    files = unpack(raw,names)
    check(meta['files']==[{'name':k, 'sha256':sha256(files[k]).hexdigest(), 'bytes':len(files[k])}
                         for k in sorted(names)], 'Wrong file manifest')
    for path,data in files.items():
        check(data==(root/name/path).read_bytes(),'Unpacked copy changed')
        if path in ('teacher.pdf','student.pdf','day.pdf','night.pdf'):
            checked_pdf(data)
        target = folder/path
        target.parent.mkdir(parents=True,exist_ok=True)
        target.write_bytes(data)


def use(browser, folder, name, width, out):
    small = width<760
    ctx, issues = quiet_context(browser,width,850 if small else 960,has_touch=small,is_mobile=small,
                                reduced_motion='reduce')
    first = (folder/'index.html').resolve().as_uri()
    page = ctx.new_page()
    page.set_default_timeout(18000)
    def hit(el):
        el.tap() if small else el.click()

    def see(tag):
        check(page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'), 'Overflow '+tag)
        page.screenshot(path=out/f'{name}-{width}-{tag}.png',full_page=True,scale='css')

    try:
        page.goto(first)
        expect(page.get_by_role('heading',level=1)).to_have_text(LESSONS[name]['title'])
        check(page.locator('header img').evaluate('el=>el.naturalWidth>0'), 'Broken cover')
        see('entry')
        hit(page.locator('summary'))
        links = page.locator('a').evaluate_all("""aa=>aa.map(a=>[a.getAttribute('href'),a.getBoundingClientRect().height])""")
        for url,height in links:
            file = (folder/url).resolve()
            check(file.is_relative_to(folder.resolve()) and file.is_file() and height>=44, str((url,height)))
        see('expanded')
        for role in ('student','teacher'):
            hit(page.locator(f'a[href="{role}.html"]'))
            expect(page.locator('body')).to_contain_text('学生' if role=='student' else '教师')
            page.goto(first)
            hit(page.locator('summary'))
        hit(page.locator('header a').last)
        expect(page.locator('video')).to_have_js_property('videoHeight',1920,timeout=12000)
        page.locator('video').evaluate("el=>el.play()")
        page.wait_for_function('document.querySelector("video").currentTime>0.1')
        page.goto(first)
        hit(page.locator('header a').first)
        if name=='field':
            hit(page.locator('[data-start=ride]'))
            ride = page.locator('#ride')
            expect(ride).to_have_attribute('data-state','choose')
            hit(ride.locator('[data-ride=left]:visible'))
            expect(ride).to_have_attribute('data-collected','1')
        else:
            expect(page.locator('canvas[data-light=studio]')).to_be_visible(timeout=22000)
            hit(page.get_by_role('button',name='哼成纸谱',exact=True))
            panel = page.get_by_role('dialog',name='哼成纸谱')
            hit(panel.get_by_role('button',name='试试合成示例'))
            fourth = panel.get_by_role('group',name='待确认八拍').locator('b').nth(3)
            expect(fourth).to_have_text('C5')
            hit(panel.get_by_role('button',name='降一音',exact=True))
            expect(fourth).to_have_text('A4')
        see('action')
        check(not issues,str(issues))
        return {'name':name,'width':width,'links':len(links),'playback':True,'action':True}
    finally:
        ctx.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--folder',type=Path,default=Path('outputs/v8/lessons'))
    parser.add_argument('--browser',choices=['chrome','msedge'],default='chrome')
    args = parser.parse_args()
    root = args.folder.resolve()
    manifest = json.loads((root/'manifest.json').read_text('utf8'))
    out = root/'evidence'/args.browser
    out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw, TemporaryDirectory(dir=root.parent) as tmp:
        browser = pw.chromium.launch(channel=args.browser,args=['--enable-unsafe-swiftshader'])
        report = {'browser':browser.version,'checks':[]}
        for name in LESSONS:
            folder = Path(tmp)/('试课 · '+name)
            extract(root,folder,name,manifest[name])
            for width in (1366,390,320):
                row = use(browser,folder,name,width,out)
                print(row,flush=True)
                report['checks'].append(row)
        browser.close()
        (out/'check.json').write_text(json.dumps(report,indent=2),encoding='utf8')


if __name__=='__main__':
    main()
