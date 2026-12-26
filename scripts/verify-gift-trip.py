"""Play Indigo, design the gift box from its finished cloth, then go back to play."""
import argparse
import base64
from io import BytesIO
import json
from pathlib import Path
import runpy
from urllib.parse import urlsplit

from PIL import Image, ImageStat, ImageChops
from playwright.sync_api import expect, sync_playwright

from check_gift_model import inspect_model

indigo = runpy.run_path(str(Path(__file__).with_name('verify-trip-indigo.py')))
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('base')
parser.add_argument('--out', type=Path, required=True)
parser.add_argument('--widths', type=int, nargs='+', default=[390, 1440, 844, 320])
parser.add_argument('--video', action='store_true')
parser.add_argument('--sample', action='store_true', help='Deliver an interactive box before returning to the workshop')
parser.add_argument('--flat', action='store_true', help='Disable WebGL for the studio only')
args = parser.parse_args()
out = args.out
out.mkdir(exist_ok=True, parents=True)


def compare(a, b):
    images = [im.convert('RGB').resize((160, 160)) for im in [a, b]]
    delta = ImageStat.Stat(ImageChops.difference(*images)).mean
    assert max(delta) < 6, delta
    return delta


def run(browser, width):
    theme, height = {390:('night-harbor', 844), 320:('classic', 620),
                     1440:('kinetic', 940), 844:('cozy', 390)}[width]
    touch = width < 1000
    ctx = browser.new_context(viewport={'width':width, 'height':height}, has_touch=touch,
                              is_mobile=touch, accept_downloads=True, reduced_motion='reduce', locale='zh-CN')
    if args.flat:
        ctx.add_init_script("""if (window===top) {
          const get=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(id,...opts){
            return id==='webgl2'?null:get.call(this,id,...opts)
          }
        }""")
    page = ctx.new_page()
    page.set_default_timeout(30000)
    page.set_default_navigation_timeout(90000)
    errors = []
    page.on('pageerror', lambda err: errors.append(str(err)[:200]))

    def inspect(req):
        if req.url.startswith(('https://', 'http://')):
            body = req.post_data_buffer or b''
            if any(token in body or token in req.url.encode() for token in
                   [b'iVBORw0KGgo', b'\x89PNG']) or len(body)>8192:
                errors.append([req.method, urlsplit(req.url).path, len(body)])
    ctx.on('request', inspect)
    tag = str(width)
    report = {'width':width, 'theme':theme, 'browser':browser.version, 'errors':errors, 'touch':touch}
    modal = page.get_by_role('dialog', name='旅途短片', exact=True)

    def snap(label):
        page.screenshot(path=out/(tag+'-'+label+'.jpg'), quality=93)

    def on_cloth(game, activate):
        def button(label, ui=game):
            return ui.get_by_role('button',name=label,exact=True)

        def save(label, stem, ui=modal):
            with page.expect_download(timeout=150000) as pending:
                activate(button(label, ui))
            item = pending.value
            dest = out/(tag+'-'+stem+Path(item.suggested_filename).suffix)
            item.save_as(dest)
            assert item.failure() is None
            return dest

        initial = page.url
        doc = game.evaluate_handle('g=>g.ownerDocument')
        action = button('做成礼盒')
        expect(action).to_be_in_viewport(ratio=1)
        assert game.locator('.ind-actions').evaluate("""e=>[...e.querySelectorAll('button:not([hidden])')]
          .every(b=>b.offsetHeight>=44&&b.scrollWidth<=b.clientWidth+1 && b.offsetWidth>=44)""")
        activate(button('松青'))
        expect(button('松青')).to_have_attribute('aria-pressed','true')
        printable = save('保存图片', 'cloth', game)
        snap('cloth')
        activate(action)
        expect(modal).to_be_visible()
        expect(modal.get_by_label('产品名', exact=True)).to_have_value('蓝印枣礼', timeout=30000)
        expect(modal.get_by_label('落款', exact=True)).to_have_value('西李庄 · 口头镇')
        canvas = modal.locator('canvas')
        expect(canvas).to_have_attribute('data-render', 'flat' if args.flat else 'three', timeout=30000)
        expect(button('还原盒面', modal)).to_be_visible()
        assert page.url==initial and len(ctx.pages)==1
        assert modal.evaluate('d=>d.scrollWidth<=d.clientWidth+1')
        expect(button('导出短片', modal)).to_be_in_viewport(ratio=1)
        snap('studio')
        activate(button('看盒盖', modal))
        expect(modal.get_by_label('短片时间')).to_have_value('1.88')
        snap('cap')
        if args.sample:
            activate(button('互动样册',modal))
            book=page.get_by_role('dialog',name='互动样册',exact=True)
            view=book.frame_locator('iframe[title=礼盒试色与拆解]')
            expect(view.locator('h1')).to_have_text('蓝印枣礼')
            expect(view.locator('#maker')).to_have_text('西李庄 · 口头镇')
            expect(button('下载样册',book)).to_be_enabled()
            activate(button('薄荷',view))
            expect(button('用此配色',book)).to_be_visible()
            activate(button('拆解',view))
            expect(view.locator('#dial')).to_have_value('200')
            snap('sample')
            png=save('保存透明图','sample-detail',view)
            with Image.open(png) as img:
                assert img.mode=='RGBA' and max(img.size)==1920
            html=save('下载样册','sample',book)
            body=html.read_text('utf8')
            content=body.split('<script type="application/json" id="shanli-sheet-v1">')[1].split('</script>')[0]
            picked=json.loads(content)['clip']
            assert picked['title']=='蓝印枣礼' and picked['accent']=='#77e0ab'
            activate(button('返回',book))
            expect(book).to_have_count(0)
            expect(button('朱砂',modal)).to_have_attribute('aria-pressed','true')
            expect(modal.get_by_label('短片时间')).to_have_value('1.88')
            report['sampleBytes']=html.stat().st_size
        activate(button('看内盒', modal))
        model = save('下载模型 GLB', 'model')
        report['model'] = inspect_model(model)
        data = json.loads(save('保存草稿', 'draft').read_text(encoding='utf8'))
        assert data['version']==2 and data['clip']['template']=='gift'
        if args.sample:
            assert picked['image']==data['clip']['image']
        photo = base64.b64decode(data['clip']['image'].split(',')[1])
        with Image.open(printable) as image, Image.open(BytesIO(photo)) as draft, \
                Image.open(out/(tag+'-model-Cover_art.png')) as cover:
            assert image.size==(1600,1600) and draft.size==(960,960)
            report['draftError'] = compare(image,draft)
            report['printError'] = compare(image,cover.crop((66,66,958,958)))
        if width==390:
            activate(button('竖屏 9∶16', modal))
        poster = save('静帧', 'poster')
        with Image.open(poster) as picture:
            assert picture.size==((720,1280) if width==390 else (1280,720))
        if args.video:
            video = save('导出短片', 'gift')
            assert video.suffix=='.mp4' and video.stat().st_size>50000
            expect(modal.locator('[role=status]')).to_contain_text('已包含原声')
            report['movieBytes'] = video.stat().st_size
        activate(button('回到游戏', modal))
        expect(modal).to_have_count(0)
        expect(button('松青')).to_have_attribute('aria-pressed','true')
        expect(game.locator('.ind-count')).to_have_text('1000 分')
        assert doc.evaluate('d=>d===document') and page.url==initial
        assert save('保存图片','returned',game).read_bytes()==printable.read_bytes()
        activate(button('黛紫'))
        activate(action)
        expect(modal.locator('canvas')).to_be_visible(timeout=30000)
        expect(modal.get_by_label('产品名', exact=True)).to_have_value('蓝印枣礼')
        next_draft = json.loads(save('保存草稿', 'purple').read_text(encoding='utf8'))
        assert next_draft['clip']['image']!=data['clip']['image']
        page.keyboard.press('Escape')
        expect(modal).to_have_count(0)
        expect(button('黛紫')).to_have_attribute('aria-pressed','true')
        snap('return')

        # Hold the browser's PNG callback until a new game starts.
        game.evaluate("""()=>{
          const encode=HTMLCanvasElement.prototype.toBlob;
          HTMLCanvasElement.prototype.toBlob=function(fn,...args){
            HTMLCanvasElement.prototype.toBlob=encode;
            encode.call(this,blob=>{window.finishCloth=()=>fn(blob)},...args)
          }
        }""")
        activate(action)
        expect(action).to_be_disabled()
        activate(button('再来一幅'))
        expect(game.locator('.ind-count')).to_have_text('1 / 5')
        game.evaluate("""async()=>{
          while(!window.finishCloth)await new Promise(requestAnimationFrame);
          window.finishCloth();delete window.finishCloth
        }""")
        page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))')
        expect(modal).to_have_count(0)
        expect(action).to_be_hidden()
        assert doc.evaluate('d=>d===document')
        doc.dispose()
        report.update(restart=True, sameDocument=True, colors=2)

    try:
        page.goto(args.base.rstrip('/')+f'/?style={theme}&app=xilizhuang-koutou&map=indigo',wait_until='domcontentloaded')
        game=page.frame_locator(indigo['FRAME']).locator('.xt-indigo')
        expect(game.locator('[data-board]')).to_be_visible(timeout=45000)
        expect(game.locator('[data-action=gift]')).to_be_hidden()
        report.update(indigo['earn'](page, snap=snap, on_cloth=on_cloth, touch=touch))
        assert not errors, errors
        report.update(passed=True)
        print('PASS',tag,theme,report['score'],report['stamp'],report['printError'],flush=True)
    except Exception as exc:
        report['error']=str(exc)[:650]
        snap('failed')
        raise
    finally:
        (out/(tag+'.json')).write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        ctx.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
    try:
        for width in args.widths:
            run(browser,width)
    finally:
        browser.close()
