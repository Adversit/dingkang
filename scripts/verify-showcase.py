"""Exercise the visitor-facing product turntable, files and exports without an account."""
import argparse
import base64
import hashlib
import io
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageStat, PngImagePlugin
from playwright.sync_api import expect, sync_playwright

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('base')
parser.add_argument('--out', required=True, type=Path)
parser.add_argument('--widths', nargs='+', type=int, default=[390, 1440, 320, 375, 844])
parser.add_argument('--engine', choices=['chrome', 'chromium', 'firefox', 'webkit'], default='chrome')
parser.add_argument('--reuse', type=Path, help='Draft from another browser')
parser.add_argument('--media', action='store_true')
parser.add_argument('--gift', action='store_true', help='Run the package preview and verify the downloadable model')
args = parser.parse_args()
out = args.out
out.mkdir(exist_ok=True, parents=True)

LABELS = {320:'classic', 390:'night-harbor', 375:'cozy', 1440:'kinetic', 844:'night-harbor'}
COLORS = ['#ff00ff', '#00ff00', '#0000ff', '#ff0018']
MODES = """
(() => {
 const original=HTMLCanvasElement.prototype.getContext;
 window.picked=[];
 window.lostCount=0;
 HTMLCanvasElement.prototype.getContext=function(id,...options){
   if(id==='webgl2'&&window.forceFlat)return null;
   const gl=original.call(this,id,...options);
   if(id==='webgl2'&&gl&&!this.isConnected&&!window.picked.includes(gl)){
     window.picked.push(gl);
     this.addEventListener('webglcontextlost',()=>window.lostCount++);
   }
   return gl;
 };
 window.copied=[];
 Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){window.copied.push(text)}}});
})();
"""


def fixture(width, height, fmt='PNG'):
    image = Image.new('RGB', (width, height), '#00275a')
    brush = ImageDraw.Draw(image)
    for i, color in enumerate(COLORS):
        x = (i % 2)*width*4//5
        y = (i // 2)*height*4//5
        brush.rectangle((x, y, x+width//5-1, y+height//5-1), fill=color)
    brush.ellipse((.31*width, .31*height, .69*width, .69*height), fill='#ffffff')
    info = PngImagePlugin.PngInfo()
    info.add_text('comment', 'discard-this-metadata')
    content = io.BytesIO()
    image.save(content, fmt, pnginfo=info)
    return {'name':'not-in-draft.'+fmt.lower(), 'mimeType':'image/'+fmt.lower(), 'buffer':content.getvalue()}


# The printed decal is under a warm key light. The GLB textures use unlit values.
WARM = ['#f420cb', '#21e21a', '#1f1dcb', '#f41c20']


def corners(image, colors=COLORS):
    boxes=[]
    for color in colors:
        rgb=bytes.fromhex(color[1:])
        channels=image.convert('RGB').split()
        masks=[channel.point(lambda x:255 if abs(x-target)<32 else 0)
               for channel,target in zip(channels,rgb)]
        mask=ImageChops.multiply(masks[0],ImageChops.multiply(masks[1],masks[2]))
        # Highlights on a date can match an isolated red pixel. Require a solid patch.
        if colors==WARM:
            mask=mask.filter(ImageFilter.MinFilter(3))
        box=mask.getbbox()
        assert box and mask.histogram()[255]>65, (color,box)
        boxes.append(box)
    assert boxes[0][2]<boxes[1][0] and boxes[2][2]<boxes[3][0],boxes
    assert boxes[0][3]<boxes[2][1] and boxes[1][3]<boxes[3][1],boxes
    return boxes


def check(browser, width):
    mobile=width<1000
    theme=LABELS[width]
    name=str(width)
    sample='山礼开盒' if args.gift else '浮光展台'
    scene='gift' if args.gift else 'showcase'
    restore='还原盒面' if args.gift else '还原星盘'
    flat='当前为平面预览。下载的 GLB 仍包含三维模型和开盒动画。' if args.gift else '这台设备正在使用平面展台。'
    record={'scene':scene,'width':width, 'engine':args.engine, 'version':browser.version, 'theme':theme}
    ctx=browser.new_context(viewport={'width':width, 'height':390 if width==844 else 844 if mobile else 960},
                            is_mobile=mobile and args.engine!='firefox', has_touch=mobile,
                            accept_downloads=True, locale='zh-CN')
    ctx.add_init_script(MODES)
    page=ctx.new_page()
    page.set_default_timeout(30000)
    errors=[]
    leaks=[]
    page.on('pageerror',lambda err:errors.append(str(err)[:160]))
    def console(entry):
        if entry.type=='error':
            print('console',entry.text[:200],flush=True)
            if 'WebGLProgram' in entry.text or 'shader' in entry.text.lower():
                errors.append(entry.text[:150])
    page.on('console',console)
    def observe(req):
        if req.url.startswith(('http://','https://')):
            payload=req.post_data_buffer or b''
            if urlsplit(req.url).hostname=='example.org' or any(marker in payload or marker in req.url.encode() for marker in (
                    b'iVBORw0KGgo',b'not-in-draft',b'discard-this-metadata',b'\x89PNG')) or len(payload)>8192:
                leaks.append((req.method,urlsplit(req.url).path[:80],len(payload)))
    ctx.on('request',observe)
    s=page.locator('#motion-studio')
    canvas=s.locator('canvas')
    title=s.get_by_label(re.compile('^(产品名|片名)$'))
    info=s.locator('[role=status]')
    def button(label):
        return s.get_by_role('button',name=label,exact=True)
    def click(label):
        item=button(label)
        item.tap() if mobile else item.click()
    def ready():
        expect(canvas).to_be_visible(timeout=40000)
        expect(button('播放短片')).to_be_enabled()
        page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
    def verify_layout(label):
        check=s.evaluate("""e=>({
          page:document.documentElement.scrollWidth-innerWidth, overflow:e.scrollWidth-e.clientWidth,
          bad:[...e.querySelectorAll('button, output')].filter(b=>b.clientWidth&&(
            b.scrollWidth>b.clientWidth+1||b.getBoundingClientRect().left<0||
            b.getBoundingClientRect().right>innerWidth+1)).map(b=>[b.textContent,b.clientWidth,b.scrollWidth])
        })""")
        assert check['page']<=1 and check['overflow']<=1 and not check['bad'],(label,check)
        s.evaluate("el=>el.scrollIntoView({block:'start',behavior:'instant'})")
        page.screenshot(path=out/(name+'-'+label+'.jpg'),quality=92,animations='disabled')
        if width==844 and label=='picture':
            bounds=canvas.bounding_box()
            player=button('播放短片').bounding_box()
            assert bounds['y']>56 and player['y']+player['height']<=390,(bounds,player)
        if label=='picture':
            title.evaluate("el=>el.scrollIntoView({block:'center',behavior:'instant'})")
            page.screenshot(path=out/(name+'-controls.jpg'),quality=92,animations='disabled')
    def save(label,stem):
        with page.expect_download(timeout=140000) as pending:
            click(label)
        download=pending.value
        assert download.failure() is None
        dest=out/(name+'-'+stem+Path(download.suggested_filename).suffix)
        download.save_as(dest)
        return dest
    def upload(kind,src):
        with page.expect_file_chooser() as pending:
            click(kind)
        pending.value.set_files(src)
    def still():
        return page.evaluate("()=>document.querySelector('#motion-studio canvas').toDataURL()")
    def match(expected, actual, step):
        # Compare decoded pixels. MSAA can round one channel by one code between draws.
        def pixels(src):
            stream=io.BytesIO(base64.b64decode(src.split(',')[1])) if isinstance(src,str) else src
            with Image.open(stream) as image:
                return image.convert('RGB')
        a,b=pixels(expected),pixels(actual)
        assert a.size==b.size
        delta=ImageChops.difference(a,b)
        peak=max(mx for mn,mx in delta.getextrema())
        total=sum(ImageStat.Stat(delta).sum)
        record.setdefault('pixelChecks',{})[step]=dict(peak=peak,total=total)
        assert peak<=1 and total<=128, (step,peak,total,delta.getbbox())
    def seek(key):
        control=s.get_by_label('短片时间')
        control.press(key)
        ready()
    try:
        url=args.base.rstrip('/')+'/?style='+theme+'&space=play#motion-studio'
        page.goto(url,wait_until='domcontentloaded',timeout=90000)
        ready()
        print('start',args.engine,width,flush=True)
        if args.reuse:
            upload('打开草稿',args.reuse)
            ready()
            expect(button(restore)).to_be_visible()
            expect(title).to_have_value('北岸试映')
            with Image.open(save('静帧','transferred')) as image:
                record['transferred']=corners(image,WARM if args.gift and canvas.get_attribute('data-render')=='three' else COLORS)
            click('撤销打开')
            expect(button('纸上太行')).to_have_attribute('aria-pressed','true')
        if width==320:
            page.evaluate('window.forceFlat=true')
        before=page.evaluate('window.picked.length')
        click(sample)
        ready()
        mode=canvas.get_attribute('data-render')
        record['mode']=mode
        print_colors=WARM if args.gift and mode=='three' else COLORS
        if width==320 or mode=='flat':
            expect(s.get_by_text(flat)).to_be_visible()
        if args.engine=='chrome':
            assert mode==('flat' if width==320 else 'three'), mode
        if mode=='three':
            assert page.evaluate('window.picked.length')>before
        verify_layout('gift' if args.gift else 'dial')
        expect(s.get_by_label('产品名' if args.gift else '片名',exact=True)).to_have_value(sample)
        last=still()
        if args.gift:
            click('看盒盖')
            ready()
            expect(s.get_by_label('短片时间')).to_have_value('1.88')
            cover=still()
            assert cover!=last
            click('看内盒')
            ready()
            match(last,still(),'open')
            click('播放短片')
            expect(button('暂停短片')).to_be_visible()
            click('暂停短片')
            ready()
            assert 0 <= float(s.get_by_label('短片时间').input_value()) < 8
        seek('Home')
        assert last!=still()
        seek('End')
        match(last,still(),'scrub')
        if width==390 and mode=='three':
            page.evaluate("()=>window.picked.at(-1).getExtension('WEBGL_lose_context').loseContext()")
            expect(info).to_contain_text('三维画面中断')
            expect(button('静帧')).to_be_disabled()
            click('重试载入画面')
            ready()
            assert canvas.get_attribute('data-render')=='three'
            record['recovered']=True
        if width in (320,390,375):
            click('竖屏 9∶16')
        title.fill('北岸试映')
        s.get_by_label('落款',exact=True).fill('灯与山')
        click('薄荷')
        click('换细节')
        portrait=width in (320,390,375)
        dims=(800,1600) if portrait else (1600,800)
        upload('换成我的图',fixture(*dims))
        expect(button(restore)).to_be_visible()
        ready()
        verify_layout('picture')
        expect(s.get_by_text('图片只在本机处理，保存的草稿会包含这张图。')).to_be_visible()
        art=still()
        poster=save('静帧','still')
        with Image.open(poster) as image:
            assert image.size==((720,1280) if portrait else (1280,720))
            record['corners']=corners(image,print_colors)
        if args.gift:
            from check_gift_model import inspect_model
            model=save('下载模型 GLB','sample')
            record['model']=inspect_model(model, corners)
        draft=save('保存草稿','draft')
        text=draft.read_text('utf8')
        assert 'not-in-draft' not in text and 'discard-this-metadata' not in text
        data=json.loads(text)
        assert data['version']==2 and data['clip']['title']=='北岸试映' and data['clip']['template']==scene
        assert data['clip']['portrait']==portrait and data['clip']['accent']=='#77e0ab'
        assert set(data['clip'])=={'title','signature','portrait','seed','template','accent','image'}
        png=base64.b64decode(data['clip']['image'].split(',')[1])
        assert b'discard-this-metadata' not in png
        with Image.open(io.BytesIO(png)) as image:
            assert image.size==tuple(v*960//max(dims) for v in dims)
            record['normalized']=image.size
        click('分享工坊')
        s.locator('summary').click()
        click('复制提示词')
        link,prompt=page.evaluate('window.copied')
        assert link==args.base.rstrip('/')+'/?space=play&film='+scene+'#motion-studio',link
        if width in (390,1440):
            guest=browser.new_page(viewport={'width':width,'height':844})
            guest.goto(link,wait_until='domcontentloaded',timeout=90000)
            display=guest.locator('#motion-studio')
            expect(display.get_by_role('button',name='换成我的图',exact=True)).to_be_visible(timeout=30000)
            expect(display.get_by_label('产品名' if args.gift else '片名',exact=True)).to_have_value(sample)
            expect(display.locator('canvas')).to_be_visible(timeout=35000)
            record['reopened']=urlsplit(guest.url).query
            guest.close()
            page.bring_to_front()
        assert '单独提供' in prompt and '北岸试映' in prompt and 'iVBOR' not in prompt
        assert not page.evaluate("""()=>[localStorage,sessionStorage].some(area=>Object.values(area)
          .some(x=>x.includes('iVBORw0KGgo')||x.includes('not-in-draft.')))""")
        s.locator('summary').click()
        if args.media:
            if args.gift:
                click('GIF')
                click('取消')
                expect(info).to_contain_text('已取消')
                ready()
                match(art,still(),'cancel')
            gif=save('GIF','picture')
            with Image.open(gif) as image:
                assert image.n_frames==80
                image.seek(79)
                record['gif']=corners(image,print_colors)
            if args.engine=='chrome':
                film=save('导出短片','picture')
                assert film.suffix=='.mp4'
                record['movie']=hashlib.sha256(film.read_bytes()).hexdigest()
        if width in (390,1440):
            for bad,warning in [
                (b'<svg><script/></svg>','请选择 PNG'),
                (b'\x89PNG\r\n\x1a\n'+bytes(200),'图片读不出来'),
                (bytes(8*1024*1024+1),'8 MB 以内')]:
                upload('更换图片',{'name':'bad.png','mimeType':'image/png','buffer':bad})
                expect(info).to_contain_text(warning)
                match(art,still(),'invalid')
            for invalid,message in [
                ('https://example.org/a.png','图片无效'),
                ('data:image/png;base64,'+base64.b64encode(png[:40]).decode(),'图片无效')]:
                contents=json.dumps({**data,'clip':{**data['clip'],'title':'请勿覆盖','image':invalid}}).encode()
                upload('打开草稿',{'name':'bad.json','mimeType':'application/json','buffer':contents})
                expect(info).to_contain_text(message)
                match(art,still(),'invalid')
                expect(title).to_have_value('北岸试映')
            for format in ['JPEG','WEBP']:
                upload('更换图片',fixture(*reversed(dims),format))
                ready()
                assert still()!=art
                with Image.open(save('静帧',format)) as image:
                    record[format]=corners(image,print_colors)
        click(restore)
        ready()
        expect(button('换成我的图')).to_be_visible()
        back=still()
        assert back!=art
        click('一封信入港')
        ready()
        title.fill('另一份草稿')
        upload('打开草稿',draft)
        expect(info).to_contain_text('草稿已打开')
        ready()
        expect(button(restore)).to_be_visible()
        match(art,still(),'restored')
        click('撤销打开')
        ready()
        expect(title).to_have_value('另一份草稿')
        click(sample)
        ready()
        match(back,still(),'undo')
        if width==1440:
            ctx.set_offline(True)
            upload('打开草稿',draft)
            expect(info).to_contain_text(re.compile('草稿已打开|无法读取本机文件'))
            if '无法读取本机文件' in info.inner_text():
                # WebKit 26 blocks even File.text() on an in-memory file with
                # Playwright's offline emulation. Test the refusal and the retry.
                assert args.engine=='webkit'
                assert page.evaluate("""async()=>{try{await new File(['abc'],'a').text();return false}
                    catch(e){return e.name==='NotReadableError'}}""")
                match(back,still(),'refused')
                ctx.set_offline(False)
                ctx.route(re.compile('^https?://'),lambda route:route.abort('internetdisconnected'))
                record['offlineMethod']='WebKit rejected File.text; blocked HTTP(S) on retry'
                upload('打开草稿',draft)
            else:
                record['offlineMethod']='set_offline'
            expect(info).to_contain_text('草稿已打开')
            ready()
            match(art,still(),'offline')
            match(poster,save('静帧','offline'),'poster')
            ctx.set_offline(False)
            record['inSessionOffline']=True
        if mode=='three':
            record['releasedContexts']=page.evaluate('window.lostCount')
            assert record['releasedContexts']>=3
        assert not leaks and not errors, (leaks,errors)
        record['passed']=True
        print('PASS',width,mode,record.get('releasedContexts'),flush=True)
    except Exception as exc:
        record['error']=str(exc)[:700]
        page.screenshot(path=out/(name+'-error.png'),timeout=8000)
        raise
    finally:
        record.update(errors=errors,leaks=leaks)
        (out/(name+'.json')).write_text(json.dumps(record,ensure_ascii=False,indent=2),encoding='utf8')
        ctx.close()


with sync_playwright() as pw:
    if args.engine in ('chrome','chromium'):
        browser=pw.chromium.launch(channel='chrome' if args.engine=='chrome' else None,
            args=['--enable-unsafe-swiftshader','--no-proxy-server'])
    else:
        browser=getattr(pw,args.engine).launch()
    try:
        for width in args.widths:
            check(browser,width)
    finally:
        browser.close()
