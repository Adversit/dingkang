"""Local one-to-four entry integration, keyboard, swipe and layout checks against the actual React component."""
from argparse import ArgumentParser
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

spec=spec_from_file_location('deskworks',Path(__file__).with_name('verify-desk-works.py'))
works=module_from_spec(spec)
spec.loader.exec_module(works)
gallery=works.gallery
button,hit=works.button,works.hit
BOOKS=list(works.BOOKS)
RELEASES=[
    dict(name='短篇书架',symbol='shelf',href=works.SHELF),
    dict(name='流金请柬',symbol='foil',href='/studio/foil'),
    dict(name='小说预告片',symbol='trailer',href='/apps/novel-studio/trailer.html'),
    dict(name='镜头展台',symbol='aperture',href='/studio/aperture'),
]
WIDTHS=[320,355,375,390,445,480,520,575,640,768,812,920,960,1100,1280,1440]
gallery.SIZES.update({445:822,575:890})


def open_gallery(ctx,theme,shared=True):
    urls=[]
    def observe(req):
        if urlsplit(req.url).path.endswith('/lib/hub/public-works.ts'):
            urls.append(req.url)
    ctx.on('request',observe)
    page=gallery.gallery(ctx,theme,shared=shared)
    area=page.locator('#public-works')
    button(page,'新作').click()
    expect(area).to_be_focused()
    assert urls,'Run on a local Vite dev server'
    return page,area,urls[-1]


def releases(area,url,n):
    # Mutate the module array strictly inside this isolated, disposable guest page.
    area.page.evaluate("""async ([url,items])=>{
        const {publicWorks}=await import(url);
        publicWorks.splice(0,publicWorks.length,...items);
    }""",[url,RELEASES[:n]])
    button(area,'试读下一本').click()
    button(area,'试读上一本').click()
    nav=area.get_by_role('navigation',name='已发布的作品')
    expect(nav.get_by_role('link')).to_have_count(n)
    for item in RELEASES[:n]:
        direct=nav.get_by_role('link',name=item['name'],exact=True)
        expect(direct).to_have_attribute('href',item['href'])
        expect(direct).to_have_attribute('target','_blank')
        assert set(direct.get_attribute('rel').split())=={'noopener','noreferrer'}
    return nav


def full_rows(nav):
    # A wide row and a pair of half rows are both valid. An unmatched half row isn't.
    return nav.evaluate("""el=>{
      const r=el.getBoundingClientRect()
      const rows=new Map()
      for(const item of el.children){
        const b=item.getBoundingClientRect(),key=Math.round(b.y)
        const [start,end]=rows.get(key)??[Infinity,-Infinity]
        rows.set(key,[Math.min(start,b.x),Math.max(end,b.right)])
      }
      return [...rows.values()].filter(([start,end])=>Math.abs(start-r.x)>1||Math.abs(end-r.right)>1)
    }""")


def shape(area,theme,label):
    metrics=area.evaluate("""el=>{
      const nav=el.querySelector('nav[aria-label="直读短篇"]')
      const anchors=[...nav.querySelectorAll('a')]
      const bounds=anchors.map(a=>a.getBoundingClientRect())
      const featured=el.querySelector('a[data-book]:not([data-active])')
      const vista=el.querySelector('svg[data-cover-art=false]')
      const art=anchors.map(a=>a.querySelector('svg[data-cover-art=true]').getBoundingClientRect())
      const overhang=[...el.querySelectorAll('button,a,blockquote,h3,[data-book] span')].filter(a=>{
        if(!a.getClientRects().length)return false
        const text=[...a.childNodes].some(n=>n.nodeType===3&&n.textContent.trim())
        const style=getComputedStyle(a)
        return text&&(parseFloat(style.fontSize)<16||(a.closest('[data-book]')&&
          style.writingMode==='horizontal-tb'&&a.nodeName==='SPAN'&&a.offsetHeight>parseFloat(style.lineHeight)+2))
      }).map(a=>a.innerText)
      return {
        x:bounds.map(r=>r.x),y:bounds.map(r=>r.y),hero:featured?.getBoundingClientRect().width??0,
        vista:vista?.getBoundingClientRect().width??0,covers:art.map(a=>a.width),overhang,
      }
    }""")
    x,y=metrics['x'],metrics['y']
    assert len(x)==len(y)==3 and not metrics['overhang'],(label,metrics)
    if theme=='classic':
        assert max(x)-min(x)<2 and y[2]>y[1]>y[0] and metrics['hero']>76,(label,metrics)
    elif theme=='night-harbor':
        assert metrics['vista']>215 and max(y)-min(y)<2,(label,metrics)
    elif theme=='kinetic':
        assert metrics['hero']>90 and max(y)-min(y)>115 and max(x)-min(x)>80,(label,metrics)
    else:
        assert x[0]<x[1]<x[2] and min(metrics['covers'])>75 and max(y)-min(y)<28,(label,metrics)


def layout(browser,theme,widths,shared):
    ctx,errors,apis=gallery.context(browser,390,None)
    try:
        page,area,url=open_gallery(ctx,theme,shared=shared)
        mode='shared' if shared else 'portal'
        for n in (4,2,3,1):
            nav=releases(area,url,n)
            for width in widths:
                page.set_viewport_size({'width':width,'height':gallery.SIZES[width]})
                label=f'{theme}-{width}-{n}-{mode}'
                hit(button(page,'新作'),width)
                expect(area).to_be_focused()
                offset=area.evaluate("""el=>{
                  const header=document.querySelector('.hub-topbar')?.getBoundingClientRect().bottom??0
                  return el.getBoundingClientRect().top-header
                }""")
                assert offset>=0,(label,offset)
                if width in (320,390,812,1440):
                    gallery.shot(page,label)
                assert not full_rows(nav),(label,full_rows(nav))
                shape(area,theme,label)
                outside=works.targets(area)
                assert not outside,(label,outside)
                assert not area.evaluate('el=>el.getAnimations({subtree:true}).length')
            print('PASS layout',mode,theme,n,'entries',len(widths),'widths',flush=True)
        assert not errors and (not shared or not apis),(errors,apis)
    finally:
        ctx.close()


def choose(area,key):
    expect(area.locator('[data-active=true]')).to_have_attribute('data-book',key)
    expect(area.locator('h3')).to_have_text(works.BOOKS[key])
    expect(area.locator('article a')).to_have_attribute('href',works.SHELF+'?book='+key)
    assert len(area.locator('blockquote').inner_text())>18


def swipe(ctx,area,dx,dy=0):
    page=area.page
    line=area.locator('blockquote')
    line.evaluate("el=>el.scrollIntoView({block:'center'})")
    box=line.bounding_box()
    x=box['x']+box['width']/2-dx/2
    y=box['y']+box['height']/2-dy/2
    cdp=ctx.new_cdp_session(page)
    # Ease the finger to a stop. Instantaneous synthetic flicks suppress the next tap in Chrome.
    for i in range(13):
        page.evaluate("new Promise(resolve=>requestAnimationFrame(resolve))")
        fraction=1-(1-i/12)**3
        event='touchStart' if i==0 else 'touchMove'
        cdp.send('Input.dispatchTouchEvent',{'type':event,'touchPoints':[{'x':x+fraction*dx,'y':y+fraction*dy}]})
    cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
    cdp.detach()


def positions(area):
    return area.evaluate("""el=>{
      const y=el.getBoundingClientRect().top
      return [...el.querySelectorAll('article button,article a,nav[aria-label="直读短篇"]')]
        .map(item=>Math.round(item.getBoundingClientRect().top-y))
    }""")


def read(browser,theme,width):
    ctx,errors,apis=gallery.context(browser,width,None)
    try:
        page,area,url=open_gallery(ctx,theme,shared=False)
        page.evaluate("""()=>{
          window.copied=[];
          Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
            if(window.denyCopy)throw new DOMException('disabled','NotAllowedError');
            window.copied.push(text);
          }}})
        }""")
        nav=releases(area,url,4)
        if width>=900:
            hit(button(page,'新作'),width)
            expect(area).to_be_focused()
            for item in RELEASES:
                page.keyboard.press('Tab')
                expect(nav.get_by_role('link',name=item['name'],exact=True)).to_be_focused()
                page.keyboard.press('Tab')
                expect(button(nav,'复制'+item['name']+'链接')).to_be_focused()
        covers=area.get_by_role('navigation',name='直读短篇')
        for item in RELEASES:
            works.check_clipboard(page,area,width,item['name'],item['href'])
        choose(area,'whale')
        baseline=positions(area)
        if width>=900:
            covers.locator('[data-book=whale]').focus()
            for press,key in [('ArrowLeft','scale'),('Home','whale'),('ArrowRight','snow'),('End','scale'),
                              ('ArrowRight','whale'),('ArrowRight','snow')]:
                page.keyboard.press(press)
                choose(area,key)
                assert positions(area)==baseline,(theme,width,key,baseline,positions(area))
                expect(covers.locator('[data-book='+key+']')).to_be_focused()
            with ctx.expect_page() as opened:
                page.keyboard.press('Enter')
            reader=opened.value
            expect(reader.locator('#name')).to_have_text(works.BOOKS['snow'])
            expect(reader.locator('#chapter')).to_contain_text(area.locator('blockquote').inner_text())
            assert reader.evaluate("window.opener===null&&document.referrer===''")
            reader.close()
            page.bring_to_front()
            for key in BOOKS:
                covers.locator('[data-book='+key+']').hover()
                choose(area,key)
                assert positions(area)==baseline,(theme,width,key,baseline,positions(area))
                area.evaluate("el=>el.scrollIntoView({block:'start'})")
                gallery.shot(page,f'{theme}-{width}-read-{key}')
        else:
            assert 'pan-y' in area.locator('blockquote').evaluate("el=>getComputedStyle(el).touchAction")
            swipe(ctx,area,4,-62)
            choose(area,'whale')
            swipe(ctx,area,-15)
            choose(area,'whale')
            for dx,key in [(-88,'snow'),(-88,'scale'),(-88,'whale'),(88,'scale')]:
                swipe(ctx,area,dx)
                choose(area,key)
                assert positions(area)==baseline,(theme,width,key,baseline,positions(area))
                assert len(ctx.pages)==1
                area.evaluate("el=>el.scrollIntoView({block:'start'})")
                gallery.shot(page,f'{theme}-{width}-read-{key}')
            current=area.locator('blockquote').inner_text()
            cover=area.locator('a[data-book=scale]:not([data-active])')
            link=cover if cover.count() else covers.locator('[data-book=scale]')
            works.check_reader(ctx,link,width,works.SHELF+'?book=scale',works.BOOKS['scale'],current)
        switch={'classic':'经典工作台','night-harbor':'夜航实验室','kinetic':'灵感轨道','cozy':'暖居小镇'}
        start=gallery.THEMES.index(theme)
        for step in range(1,5):
            other=gallery.THEMES[(start+step)%4]
            hit(page.get_by_role('radio',name='切换为'+switch[other],exact=True),width)
            expect(area).to_have_attribute('data-display',other)
            choose(area,'scale')
        gallery.verify_return(page,'astra',theme,False)
        assert not errors,errors
        print('PASS interaction',theme,width,'touch' if width<900 else 'keyboard','and 4 themes',flush=True)
    except Exception:
        gallery.shot(page,f'{theme}-{width}-interaction-failure')
        print(theme,width,errors,apis,flush=True)
        raise
    finally:
        ctx.close()


def motion(browser,theme):
    ctx,errors,apis=gallery.context(browser,390,None)
    try:
        page,area,_=open_gallery(ctx,theme,shared=False)
        switch=button(page,'场景动效开关')
        def loops(target):
            return target.evaluate("""el=>el.getAnimations({subtree:true}).filter(a=>
              a.playState==='running'&&a.effect.getTiming().iterations===Infinity).length""")
        assert not loops(area)
        page.emulate_media(reduced_motion='no-preference')
        expect(area).to_have_attribute('data-motion','on')
        for book in BOOKS:
            choose(area,book)
            if theme=='night-harbor':
                visual=area.locator('svg[data-cover-art=false]')
            elif theme=='cozy':
                visual=area.locator('[data-active=true] svg[data-cover-art=true]')
            else:
                visual=area.locator('a[data-book]:not([data-active]) svg')
            assert loops(visual)==1,(theme,book,loops(visual))
            assert loops(area)==(4 if theme=='kinetic' else 1),(theme,book,loops(area))
            hit(button(area,'试读下一本'),390)
        hit(switch,390)
        expect(area).to_have_attribute('data-motion','off')
        assert not loops(area)
        hit(switch,390)
        expect(area).to_have_attribute('data-motion','on')
        page.emulate_media(reduced_motion='reduce')
        expect(area).to_have_attribute('data-motion','off')
        assert not loops(area)
        assert not errors,errors
        print('PASS motion',theme,'three covers, user switch, reduced motion',flush=True)
    finally:
        ctx.close()


def main():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('--out',type=Path,default=Path('outputs/v10/desk/editions'))
    parser.add_argument('--theme',choices=gallery.THEMES,nargs='+',default=gallery.THEMES)
    parser.add_argument('--width',choices=WIDTHS,nargs='+',type=int,default=WIDTHS)
    parser.add_argument('--area',choices=['all','layout','read','motion'],default='all')
    parser.add_argument('--view',choices=['shared','portal','both'],default='both')
    args=parser.parse_args()
    if urlsplit(args.url).hostname not in ('localhost','127.0.0.1'):
        parser.error('Use a local Vite preview only.')
    gallery.BASE=args.url.rstrip('/')
    gallery.OUT=args.out
    gallery.OUT.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
        print('Chrome',browser.version,flush=True)
        for theme in args.theme:
            if args.area in ('layout','all'):
                for mode in (False,True) if args.view=='both' else [args.view=='shared']:
                    layout(browser,theme,args.width,mode)
            if args.area in ('read','all'):
                for width in (320,390,1440):
                    read(browser,theme,width)
            if args.area in ('motion','all'):
                motion(browser,theme)
        browser.close()


if __name__=='__main__':
    main()
