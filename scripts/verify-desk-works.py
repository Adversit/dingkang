"""Read the published stories and scan actual guest PNG downloads. Local Vite + Chrome only."""

from argparse import ArgumentParser
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.parse import urlsplit

import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

source=spec_from_file_location('gallery',Path(__file__).with_name('verify-portfolio-route.py'))
gallery=module_from_spec(source)
source.loader.exec_module(gallery)
button,hit=gallery.button,gallery.click
gallery.SIZES.update({355:700,375:812,480:820,520:890,640:810,768:1024,960:720,1100:820,1280:768})
SHELF='/apps/novel-studio/shelf.html'
BOOKS={'whale':'九楼的鲸','snow':'十七秒的雪','scale':'木头秤'}


def scan(path,href):
    pixels=cv2.imdecode(np.frombuffer(path.read_bytes(),np.uint8),cv2.IMREAD_COLOR)
    assert pixels.shape==(1620,1080,3),pixels.shape
    for width in (1080,540,390,360,320,240):
        view=pixels if width==1080 else cv2.resize(pixels,(width,width*3//2),interpolation=cv2.INTER_AREA)
        for reader in (cv2.QRCodeDetector,cv2.QRCodeDetectorAruco):
            address=reader().detectAndDecode(view)[0]
            assert address==href,(reader.__name__,path,width,address,href)


def targets(section):
    return section.evaluate("""el=>{
      const outside=[];
      const h=document.querySelector('.work-gallery h1');
      if(h.clientHeight>parseFloat(getComputedStyle(h).lineHeight)+1)outside.push('heading');
      if(document.documentElement.scrollWidth>innerWidth+1)outside.push('page');
      for(const a of [...el.querySelectorAll('button,a'),document.querySelector('[aria-controls="public-works"]')]){
        const r=a.getBoundingClientRect();
        const rows=a.clientHeight/parseFloat(getComputedStyle(a).lineHeight);
        if(r.x<-.5||r.right>innerWidth+.5||r.height<43.9||r.width<43.9||
            a.scrollWidth>a.clientWidth+1||a.scrollHeight>a.clientHeight+1||(!a.dataset.book&&rows>2.5)) {
          outside.push([a.ariaLabel||a.textContent,Math.round(r.x),Math.round(r.width),Math.round(r.height),
            a.scrollWidth-a.clientWidth,a.scrollHeight-a.clientHeight]);
        }
      }
      return outside;
    }""")


def check_reader(ctx,link,width,href,title,quote):
    assert link.get_attribute('href')==href
    with ctx.expect_page() as opened:
        hit(link,width)
    reader=opened.value
    expect(reader.locator('#name')).to_have_text(title)
    expect(reader.locator('#chapter')).to_contain_text(quote)
    assert reader.url==gallery.BASE+href,reader.url
    assert reader.locator('#position').inner_text().startswith('1 / ')
    assert reader.evaluate("window.opener===null&&document.referrer===''")
    reader.close()


def check_clipboard(page,area,width,name,href):
    url=gallery.BASE+href
    trigger=button(area,'复制'+name+'链接')
    page.evaluate("window.denyCopy=true")
    hit(trigger,width)
    field=area.get_by_role('textbox')
    expect(field).to_have_value(url)
    expect(field).to_be_focused()
    assert field.evaluate('e=>e.readOnly&&e.selectionStart===0&&e.selectionEnd===e.value.length')
    page.evaluate("window.denyCopy=false")
    hit(trigger,width)
    expect(area.get_by_role('status')).to_have_text(name+'链接已复制')
    assert page.evaluate("window.copied.at(-1)")==url
    expect(field).to_have_count(0)


def export(page,area,label,width,first,book,name,href):
    save=button(area,'保存《'+name+'》读书卡')
    if first:
        page.evaluate("""()=>{
          const canvas=HTMLCanvasElement.prototype,encode=canvas.toBlob;
          canvas.toBlob=function(fn,...args){
            if(this.width===1080&&this.height===1620){
              canvas.toBlob=encode;
              fn(null);
            }else encode.call(this,fn,...args);
          };
        }""")
        hit(save,width)
        expect(area.get_by_role('status')).to_contain_text('请重试或复制链接')
        expect(save).to_be_enabled()
    with page.expect_download() as receipt:
        hit(save,width)
    path=gallery.OUT/(label+'-'+book+'.png')
    assert receipt.value.suggested_filename==name+' · 读书卡.png'
    receipt.value.save_as(path)
    scan(path,gallery.BASE+href)
    expect(area.get_by_role('status')).to_have_text('已生成《'+name+'》读书卡')


def search(browser,theme,width):
    ctx,errors,_=gallery.context(browser,width,None)
    page=ctx.new_page()
    label=f'{theme}-{width}-search'
    try:
        page.goto(gallery.BASE+'/?space=personal&style='+theme,wait_until='domcontentloaded')
        draft=page.locator('#workspace-calendar [data-calendar-quick-add]')
        note='明天十点 看样张'
        draft.fill(note)
        def opened(action,title,href):
            with ctx.expect_page() as window:
                action()
            reader=window.value
            expect(reader.locator('#name')).to_have_text(title)
            expect(reader.locator('#chapter p').first).to_be_visible()
            assert reader.evaluate("window.opener===null&&document.referrer===''")
            assert reader.url==gallery.BASE+href
            reader.close()
            assert len(ctx.pages)==1

        hit(button(page,'打开命令面板'),width)
        panel=page.get_by_role('dialog',name='工作空间命令面板')
        box=panel.get_by_role('combobox')
        box.fill('写小说')
        expect(panel.locator('[data-value=novel-studio]')).to_be_visible()
        box.fill('九楼的鲸')
        option=panel.locator('[data-value=public-work]')
        expect(option).to_have_text('读《九楼的鲸》')
        expect(option).to_have_attribute('data-selected','true')
        expect(panel.get_by_role('option')).to_have_count(1)
        opened(lambda:hit(option,width) if width<900 else box.press('Enter'),'九楼的鲸',SHELF+'?book=whale')
        expect(panel).to_be_hidden()
        expect(draft).to_have_value(note)

        field=page.get_by_role('searchbox',name='搜索应用')
        field.fill('我想读《十七秒的雪》')
        entry=page.get_by_role('link',name='读《十七秒的雪》')
        expect(entry).to_be_visible()
        expect(button(page,'AI 推荐')).to_have_count(0)
        field.dispatch_event('keydown',dict(key='Enter',code='Enter',isComposing=True))
        gallery.shot(page,label)
        assert len(ctx.pages)==1
        opened(lambda:hit(entry,width) if width<900 else field.press('Enter'),'十七秒的雪',SHELF+'?book=snow')
        field.fill('读小说')
        opened(lambda:hit(page.get_by_role('link',name='打开短篇书架'),width),'九楼的鲸',SHELF)
        field.fill('写小说')
        expect(page.locator('[data-module="novel-studio"]')).to_be_visible()
        hit(button(page,'清除搜索'),width)
        expect(draft).to_have_value(note)
        assert not errors,errors
        print('PASS',label,flush=True)
    except Exception:
        print('FAIL',label,errors,flush=True)
        gallery.shot(page,label+'-failure')
        raise
    finally:
        ctx.close()


def visit(browser,theme,width,mode):
    ctx,errors,apis=gallery.context(browser,width,None)
    label=f'{theme}-{width}-{mode}'
    try:
        page=gallery.gallery(ctx,theme,shared=mode=='read')
        page.evaluate("""()=>{
          window.copied=[];
          Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
            if(window.denyCopy)throw new DOMException('no clipboard','NotAllowedError');
            window.copied.push(text);
          }}});
        }""")
        files=[]
        page.on('download',lambda item:files.append(item.suggested_filename))
        area=page.locator('#public-works')
        hit(button(page,'新作'),width)
        expect(area).to_be_focused()
        gallery.shot(page,label+'-shelf')
        expect(area.locator('[data-active=true]')).to_have_attribute('data-book','whale')
        layout=targets(area)
        assert not layout,layout
        if mode=='layout':
            assert not area.evaluate("el=>el.getAnimations({subtree:true}).length")
        else:
            covers=area.get_by_role('navigation',name='直读短篇')
            links=area.get_by_role('navigation',name='已发布的作品')
            expect(covers.get_by_role('link')).to_have_count(len(BOOKS))
            for item in links.get_by_role('link').all():
                href=item.get_attribute('href')
                assert href.startswith(('/apps/','/studio/')) and href==urlsplit(href).path
                assert item.get_attribute('target')=='_blank'
                assert set(item.get_attribute('rel').split())=={'noopener','noreferrer'}
                check_clipboard(page,area,width,item.inner_text().strip(),href)
            hit(button(area,'试读上一本'),width)
            expect(area.locator('[data-active=true]')).to_have_attribute('data-book','scale')
            hit(button(area,'试读下一本'),width)
            for i,(book,name) in enumerate(BOOKS.items()):
                if i:
                    hit(button(area,'试读下一本'),width)
                href=SHELF+'?book='+book
                cover=covers.locator('[data-book='+book+']')
                expect(cover).to_have_attribute('data-active','true')
                quote=area.locator('blockquote').inner_text()
                assert len(quote)>18
                check_clipboard(page,area,width,name,href)
                export(page,area,label,width,i==0,book,name,href)
                link=area.get_by_role('link',name='读《'+name+'》全文')
                assert link.get_attribute('href')==cover.get_attribute('href')==href
                check_reader(ctx,cover if width<900 else link,width,href,name,quote)
                if i==0:
                    check_reader(ctx,links.get_by_role('link',name='短篇书架'),width,SHELF,name,quote)
            assert files==[n+' · 读书卡.png' for n in BOOKS.values()],files
            if width>=900:
                covers.locator('[data-book=snow]').hover()
                expect(area.locator('[data-active=true]')).to_have_attribute('data-book','snow')
                covers.locator('[data-book=whale]').focus()
                expect(area.locator('[data-active=true]')).to_have_attribute('data-book','whale')
            gallery.verify_return(page,'astra',theme,True)
            assert not apis,apis
        assert not errors,errors
        print('PASS',label,files,flush=True)
    except Exception:
        print('FAIL',label,errors,apis,flush=True)
        gallery.shot(page,label+'-failure')
        raise
    finally:
        ctx.close()


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('--out',type=Path,default=Path('outputs/v10/desk/public'))
    parser.add_argument('--mode',choices=['layout','read','search'],default='read')
    parser.add_argument('--width',choices=list(gallery.SIZES),type=int,nargs='+')
    parser.add_argument('--theme',choices=gallery.THEMES,nargs='+')
    args=parser.parse_args()
    if urlsplit(args.url).hostname not in ('localhost','127.0.0.1'):
        parser.error('Use a local Vite preview.')
    gallery.BASE=args.url.rstrip('/')
    gallery.OUT=args.out
    gallery.OUT.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
        print('Chrome',browser.version,'OpenCV',cv2.__version__,flush=True)
        for width in args.width or ([390,1440] if args.mode!='layout' else list(gallery.SIZES)):
            for theme in args.theme or gallery.THEMES:
                if args.mode=='search':
                    search(browser,theme,width)
                else:
                    visit(browser,theme,width,args.mode)
        browser.close()
