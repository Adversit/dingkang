"""Same-document album -> editor -> album checks for the interactive trip."""
import argparse
import base64
import hashlib
import io
import json
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import expect, sync_playwright

APP='xilizhuang-koutou'
TITLES={'行唐寻影':'沿途寻影','乡路飞览':'飞过太行','乡路纪念卡':'乡路纪念卡'}


def edit_souvenir(table, out, tag, touch, video=False, repeat=False, flat=False):
    page=table.page
    album=table.locator('.cr-album[open]')
    action=album.locator('[data-film]')
    link=album.locator('[download]')
    expect(action).to_be_in_viewport()
    expect(link).to_be_in_viewport()
    href=link.get_attribute('href')
    expect(album.locator('img')).to_have_attribute('src',href)
    title=TITLES[album.locator('h2').inner_text()]
    landscape=album.locator('img').evaluate('e=>e.naturalWidth>e.naturalHeight')
    position=table.locator('.cr-scrub input').input_value()
    original=table.evaluate_handle('t=>t.ownerDocument')
    popup=page.get_by_role('dialog',name='旅途短片',exact=True)
    initial=page.url
    entry=popup.locator('#motion-studio')
    screen=entry.locator('canvas')
    report={'title':title,'position':position,'touch':touch}

    def activate(el):
        el.tap() if touch else el.click()
    def click(label):
        activate(popup.get_by_role('button',name=label,exact=True))
    def capture(label):
        page.screenshot(path=out/(tag+'-'+label+'.jpg'),quality=92)
    def download(label):
        with page.expect_download(timeout=150000) as pending:
            click(label)
        item=pending.value
        dest=out/(tag+Path(item.suggested_filename).suffix)
        item.save_as(dest)
        assert item.failure() is None
        print(dest,dest.stat().st_size,flush=True)
        return dest
    def enter():
        activate(action)
        expect(popup).to_be_visible()
        expect(screen).to_be_visible(timeout=30000)
        expect(screen).to_have_attribute('data-render','flat' if flat else 'three')
        expect(entry.get_by_label('片名',exact=True)).to_have_value(title)
        expect(entry.get_by_label('落款',exact=True)).to_have_value('西李庄 · 口头镇')
        expect(entry.get_by_role('button',name='还原星盘')).to_be_visible()
        expect(screen).to_have_attribute('width','960' if landscape else '540')
        export=entry.get_by_role('button',name='导出短片',exact=True)
        expect(export).to_be_enabled(timeout=25000)
        expect(export).to_be_in_viewport(ratio=1)
        layout=popup.evaluate('el=>[el.scrollWidth-el.clientWidth,document.documentElement.scrollWidth-innerWidth]')
        assert max(layout)<=1,layout
        assert len(page.context.pages)==1 and page.url==initial
    def same_album():
        expect(popup).to_have_count(0)
        expect(album).to_be_visible()
        expect(link).to_have_attribute('href',href)
        expect(table.locator('.cr-scrub input')).to_have_value(position)
        assert original.evaluate('d=>d===document') and page.url==initial
        assert len(page.context.pages)==1

    capture('album')
    enter()
    capture('studio')
    try:
        click('播放短片')
        expect(popup.get_by_role('button',name='暂停短片')).to_be_visible()
        page.wait_for_function("Number(document.querySelector('#motion-studio input[type=range]').value)>.1")
        click('暂停短片')
        playhead=float(entry.locator('input[type=range]').input_value())
        assert 0<playhead<8,playhead
        click('湖蓝')
        expect(entry.locator('input[type=range]')).to_have_value('8')
        path=download('保存草稿')
        data=json.loads(path.read_text('utf8'))
        project=data['clip']
        assert data['version']==2 and project['title']==title and project['template']=='showcase'
        assert project['portrait']!=landscape and project['accent']=='#47c7ea'
        assert set(project)=={'template','signature','title','portrait','accent','image','seed'}
        decoded=base64.b64decode(project['image'].split(',')[1])
        with Image.open(io.BytesIO(decoded)) as image:
            assert max(image.size)<=960
            report['draft']=image.size
        still=download('静帧')
        with Image.open(still) as image:
            assert image.size==((1280,720) if landscape else (720,1280)),image.size
            report['poster']=image.size
        if video:
            shot=download('导出短片')
            assert shot.suffix=='.mp4' and shot.stat().st_size>50000
            expect(entry.locator('[role=status]')).to_contain_text('已包含原声')
            report['movie']=hashlib.sha256(shot.read_bytes()).hexdigest()
        click('回到游戏')
        same_album()
        if repeat:
            page.context.set_offline(True)
            try:
                enter()
                expect(entry.get_by_role('button',name='静帧',exact=True)).to_be_enabled()
                report['offlineReopen']=True
            finally:
                page.context.set_offline(False)
            click('一封信入港')
            expect(popup.get_by_label('一封信入港预览')).to_be_visible()
            click('浮光展台')
            expect(screen).to_be_visible()
            expect(popup.get_by_role('button',name='还原星盘')).to_be_visible()
            click('GIF')
            click('取消')
            expect(entry.locator('[role=status]')).to_contain_text('已取消')
            if touch:
                click('回到游戏')
            else:
                page.keyboard.press('Escape')
            same_album()
        with page.expect_download() as saved:
            activate(link)
        photo=saved.value
        image_path=out/(tag+'-original.png')
        photo.save_as(image_path)
        with Image.open(io.BytesIO(decoded)) as draft, Image.open(image_path) as image:
            # Independent resize of the original, not just an assertion that a picture exists.
            size=(120,120)
            scaled=[x.convert('RGB').resize(size) for x in (draft,image)]
            delta=ImageStat.Stat(ImageChops.difference(*scaled)).mean
            assert max(delta)<5,delta
            report['meanError']=delta
        same_album()
        capture('returned')
        return report
    except Exception:
        capture('failed')
        raise
    finally:
        original.dispose()


def run(browser,args,width):
    touch=width<1000
    h={390:844,320:620,844:390,1440:900}[width]
    ctx=browser.new_context(viewport={'width':width,'height':h},is_mobile=touch,has_touch=touch,
                            reduced_motion='reduce',locale='zh-CN',accept_downloads=True)
    if args.flat:
        ctx.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(id,...a){
          return id.startsWith('webgl')?null:get.call(this,id,...a)
        }""")
    page=ctx.new_page()
    page.set_default_timeout(28000)
    page.set_default_navigation_timeout(90000)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)[:160]))
    def observe(req):
        if req.url.startswith(('https://','http://')) and req.method not in ('GET','HEAD','OPTIONS'):
            payload=req.post_data_buffer or b''
            if b'iVBORw0KGgo' in payload or b'\x89PNG' in payload or len(payload)>8192:
                errors.append([req.method,urlsplit(req.url).path,len(payload)])
    ctx.on('request',observe)
    name=str(width)
    report={'width':width,'browser':browser.version,'mode':'flat' if args.flat else '3D','errors':errors}
    base=args.base.rstrip('/')
    theme={390:'night-harbor',320:'classic',844:'cozy',1440:'kinetic'}[width]
    try:
        print('start',width,theme,flush=True)
        page.goto(f'{base}/?style={theme}&app={APP}&map=flight',wait_until='domcontentloaded')
        frame=page.frame_locator('iframe[data-module="'+APP+'"]')
        table=frame.locator('.cr-table')
        key=lambda name:table.locator('[data-cr="'+name+'"]').first
        def activate(el):
            el.tap() if touch else el.click()
        expect(table).to_have_attribute('data-mode','flight',timeout=55000)
        expect(table.locator('.cr-busy')).to_be_hidden(timeout=50000)
        if width==390:
            # A different document cannot present a reel. A broken local file gets a visible exit.
            page.evaluate("""()=>window.postMessage({type:'hub:trip-film',kind:'card',
             image:new Blob(['bad'],{type:'image/png'})},location.origin)""")
            page.wait_for_timeout(200)
            expect(page.locator('dialog[open]')).to_have_count(0)
            table.evaluate("""()=>parent.postMessage({type:'hub:trip-film',kind:'card',
             image:new Blob(['bad'],{type:'image/png'})},location.origin)""")
            popup=page.get_by_role('dialog',name='旅途短片')
            expect(popup).to_contain_text('图片没能载入',timeout=18000)
            activate(popup.get_by_role('button',name='回到游戏'))
            expect(popup).to_have_count(0)
            report['invalid']=True
        if not args.flat:
            table.locator('.cr-scrub input').fill('2450')
            activate(key('photo'))
            expect(table.locator('.cr-album[open] img')).to_be_visible(timeout=18000)
            report['scene']=edit_souvenir(table,args.out,name+'-photo',touch,video=args.video,repeat=True)
            activate(table.locator('.cr-album [data-cr=close]'))
        activate(key('games'))
        activate(table.locator('.cr-games [data-cr=souvenir]'))
        expect(table.locator('.cr-album[open] img')).to_be_visible(timeout=18000)
        report['card']=edit_souvenir(table,args.out,name+'-card',touch,flat=args.flat)
        activate(table.locator('.cr-album [data-cr=close]'))
        activate(table.locator('.cr-games [data-cr=close]'))
        expect(table.locator('.cr-album')).to_be_hidden()
        activate(key('sandbox'))
        expect(table).to_have_attribute('data-mode','sandbox')
        assert not errors,errors
        report['passed']=True
        print('PASS',width,flush=True)
    except Exception as exc:
        report['error']=str(exc)[:700]
        page.screenshot(path=args.out/(name+'-error.jpg'),quality=90)
        raise
    finally:
        (args.out/(name+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        ctx.close()


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',required=True)
    parser.add_argument('--out',type=Path,required=True)
    parser.add_argument('--widths',nargs='+',type=int,default=[390,1440,844,320])
    parser.add_argument('--video',action='store_true')
    parser.add_argument('--flat',action='store_true')
    args=parser.parse_args()
    assert urlsplit(args.base).hostname in ('127.0.0.1','localhost','dingkang.vercel.app')
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        try:
            for width in args.widths:
                run(browser,args,width)
        finally:
            browser.close()


if __name__=='__main__':
    main()
