"""Guest-only A4 workshop. Requires Playwright, PyMuPDF and NumPy. No user files."""
import argparse
import base64
import json
from pathlib import Path
from urllib.parse import urlsplit
import xml.etree.ElementTree as ET

import fitz
import numpy as np
from playwright.sync_api import expect,sync_playwright


parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('base',nargs='?',default='http://127.0.0.1:5173')
parser.add_argument('--case',choices=['core','limits','layout','all'],default='all')
parser.add_argument('--browser',choices=['chrome','msedge'],default='chrome')
parser.add_argument('--out',type=Path,default=Path('outputs/v8/exhibit/workshop'))
parser.add_argument('--kit',type=Path,help='Folder containing the bundled demonstration images')
args=parser.parse_args()
out=args.out
out.mkdir(parents=True,exist_ok=True)
standalone=args.base.startswith('file:')
assert standalone or urlsplit(args.base).hostname in ['localhost','127.0.0.1','::1']
url=args.base if standalone else args.base.rstrip('/')+'/?space=play&demo=music-box&lens=1.0.57.43.97.02344310'
samples=['02344310@97','24575425@126','03201210@68','72654320@90','13576241@116']
rows=[0,1,2,4,5,7,8,9]
results={}
public='https://dingkang.vercel.app/?space=play&demo=music-box&lens='


def measure(pdf,expected):
    raw=pdf.read_bytes()
    assert b'/PrintScaling /None' in raw and b'http:' not in raw and b'private-check' not in raw
    first=[]
    with fitz.open(pdf) as doc:
        assert not doc.is_repaired and len(doc)==(len(expected)+4)//5
        for i,page in enumerate(doc):
            assert not page.get_links() and not page.first_annot
            assert abs(page.rect.width*25.4/72-210)<.001 and abs(page.rect.height*25.4/72-297)<.001
            image=page.get_pixmap(matrix=fitz.Matrix(25.4/6,25.4/6))
            rgb=np.frombuffer(image.samples,np.uint8).reshape(image.height,image.width,3)
            assert rgb.shape==(3564,2520,3)
            assert rgb[14*12-1:14*12+1,142*12:192*12,0].mean()<130
            assert rgb[14*12:34*12,192*12-1:192*12+1,0].mean()<130
            # Work from the actual PDF raster. Number tags, orientation,
            # marks and hand-off checks must all stay inside the A4 page.
            for j in range(5):
                idx=i*5+j
                y=37+49*j
                badge=rgb[(y+4)*12:(y+12)*12,18*12:28*12]
                if idx>=len(expected):
                    assert badge.min()>245
                    continue
                assert badge[:,:,0].mean()<100
                for x in (15,195):
                    assert rgb[12*y:12*(y+41),x*12-1:x*12+1,0].mean()<130
                for top in (y,y+41):
                    assert rgb[top*12-1:top*12+1,15*12:195*12,0].mean()<130
                for x in (143,161,179):
                    y0=round((y+43.2)*12)
                    assert rgb[y0:y0+40,x*12-1:x*12+1,0].mean()<130
                for beat,n in enumerate(expected[idx][:8]):
                    cx=12*(63+beat*12)
                    cy=round(12*(y+34.5-2*rows[int(n)]))
                    area=rgb[cy-17:cy+17,cx-17:cx+17]
                    inside=(area[:,:,0]>area[:,:,1]*1.7)&(area[:,:,1]<105)
                    a,b=np.where(inside)
                    assert len(a)>260 and abs(a.mean()-16.5)<1 and abs(b.mean()-16.5)<1
                    assert 22<=np.ptp(a)+1<=25 and 22<=np.ptp(b)+1<=25
                if i==0:first.append(rgb[y*12:(y+41)*12,15*12:195*12].copy())
            if i==0 or i==len(doc)-1:
                page.get_pixmap(dpi=96).save(pdf.with_name(pdf.stem+f'-p{i+1}.png'))
    return first


# Assemble a synthetic photograph using the printed third strip. No local
# images or recording devices. The virtual punch follows the expected score.
def punched(page,strip):
    image=fitz.Pixmap(fitz.csRGB,strip.shape[1],strip.shape[0],strip.tobytes(),False)
    encoded=base64.b64encode(image.tobytes('png')).decode()
    data=page.evaluate("""async encoded=>{
      const source=new Image();
      source.src='data:image/png;base64,'+encoded;
      await source.decode();
      const c=document.createElement('canvas'),ctx=c.getContext('2d');
      c.width=1600;c.height=728;
      ctx.fillStyle='#152424';ctx.fillRect(0,0,c.width,c.height);
      ctx.fillStyle='#efc374';ctx.fillRect(56,46,8,48);
      ctx.font='600 32px "Microsoft YaHei",sans-serif';ctx.fillText('模拟打孔样张   /   03 号',84,82);
      ctx.font='26px "Microsoft YaHei",sans-serif';ctx.fillStyle='#fffaea';
      ctx.fillText('180 × 41 毫米     /     03 03201210@68',56,678);
      ctx.fillStyle='#152424';
      ctx.translate(800,364);ctx.rotate(-.12);ctx.scale(7,7);
      ctx.translate(-90,-20.5);ctx.drawImage(source,0,0,180,41);
      [34.5,26.5,30.5,34.5,32.5,30.5,32.5,34.5].forEach((y,i)=>{
        ctx.beginPath();ctx.arc(48+12*i,y,1.03,0,Math.PI*2);ctx.fill();
      });
      return c.toDataURL('image/jpeg',.91).split(',')[1];
    }""",encoded)
    raw=base64.b64decode(data)
    (out/'synthetic-03.jpg').write_bytes(raw)
    return raw


probe="""
const events=window.workshopProbe={media:0,writes:[]};
Object.defineProperty(navigator,'mediaDevices',{get(){events.media++;throw Error('media disabled')}});
const write=Storage.prototype.setItem;
Storage.prototype.setItem=function(k,v){events.writes.push(k);return write.call(this,k,v)};
const encode=HTMLCanvasElement.prototype.toBlob;
HTMLCanvasElement.prototype.toBlob=function(cb,...args){
  if(events.fail!==undefined && --events.fail===0){delete events.fail;cb(null);return}
  if(events.pause){
    events.pause=false;events.release=()=>encode.call(this,cb,...args);
    return;
  }
  return encode.call(this,cb,...args)
};
"""


def button(parent,title):
    return parent.get_by_role('button',name=title,exact=True)


def run(browser,case,w,h):
    touch=w<900
    ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=touch,has_touch=touch,
        reduced_motion='reduce',permissions=[],offline=standalone,accept_downloads=True)
    page=ctx.new_page()
    page.add_init_script(probe)
    page.set_default_timeout(12000)
    issues=[]
    seen=[]
    downloads=[]

    def guarded(route):
        req=route.request
        parts=urlsplit(req.url)
        if req.method!='GET' or 'private-check' in req.url or (
          parts.scheme in ('http','https') and parts.netloc!=urlsplit(url).netloc):
            issues.append('network '+parts.path[:70])
            return route.abort()
        if parts.path=='/api/hub/session':
            return route.fulfill(json={'authenticated':False,'userId':None})
        seen.append(parts.path)
        route.continue_()
    ctx.route('**/*',guarded)
    page.on('pageerror',lambda e:issues.append(str(e)[:180]))
    page.on('download',lambda d:downloads.append(d.suggested_filename))
    key=str(w)+'-'+case
    room=page.get_by_role('region',name='手摇八音盒')
    proof=page.get_by_role('dialog',name='纸带打样')
    shop=page.get_by_role('dialog',name='工坊拼版')
    checker=page.get_by_role('dialog',name='纸带校对')
    lines=shop.get_by_role('textbox')
    group=shop.get_by_role('list',name='本页纸带')

    def click(name,parent=shop):
        target=button(parent,name)
        target.tap() if touch else target.click()

    def shot(name):
        page.wait_for_function("""()=>Array.from(document.querySelectorAll('dialog canvas')).every(c=>c.width>400)""")
        page.screenshot(path=out/(key+'-'+name+'.png'),scale='css')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert page.locator('dialog').last.evaluate('d=>d.scrollWidth<=d.clientWidth+1')

    def download(name,filename,expected):
        with page.expect_download(timeout=25000) as got:click(name)
        assert got.value.suggested_filename.endswith('.pdf')
        path=out/(key+'-'+filename+'.pdf')
        got.value.save_as(path)
        return measure(path,expected)

    try:
        page.goto(url)
        expect(room.locator('canvas')).to_have_attribute('data-light','paper',timeout=18000)
        before=page.evaluate('workshopProbe.writes.length')
        start=page.url
        click('做纸带',room)
        expect(button(proof,'下载 A4 纸谱')).to_be_enabled()
        assert not any('MusicBoxWorkshop' in item for item in seen)
        shot('proof')
        click('工坊拼版',proof)
        expect(button(shop,'试排 5 条')).to_be_enabled()
        if any('MusicBoxStudio.tsx' in item for item in seen):
            assert any('MusicBoxWorkshop.tsx' in item for item in seen)
        if case!='limits':
            shot('empty')
            click('试排 5 条')
            expect(group.locator('li')).to_have_count(5)
            assert group.locator('code').all_text_contents()==samples
            shot('five')
            click('看纸样')
            shot('zoom')
            page.keyboard.press('Escape')
            expect(button(shop,'看纸样')).to_be_visible()
            if case=='core':
                original=download('下载拼版 PDF','five',samples)
                single=download('重印 03 号','03',samples[2:3])
                diff=float(np.abs(single[0].astype(float)-original[2]).mean())
                assert diff<2,diff
                click('校对 03 号')
                expect(checker).to_be_visible()
                expect(checker.get_by_role('heading')).to_contain_text('03 号')
                good=punched(page,single[0])
                if args.kit:good=(args.kit/'03号-模拟打孔正确.jpg').read_bytes()
                checker.locator('input[type=file]').set_input_files({
                    'name':'synthetic-03.jpg','mimeType':'image/jpeg','buffer':good})
                tabs=checker.locator('[data-verdict]')
                expect(tabs).to_have_count(8)
                assert tabs.evaluate_all('a=>a.map(b=>b.dataset.verdict)')==['match']*8
                expect(checker.locator('header')).to_contain_text('模拟样张')
                expect(button(checker,'下载样张')).to_have_count(0)
                shot('cross-check')
                click('关闭校对',checker)
                click('校对 03 号')
                if args.kit:
                    checker.locator('input[type=file]').set_input_files({
                        'name':'synthetic-03.png','mimeType':'image/png','buffer':(args.kit/'03号-模拟打孔失误.png').read_bytes()})
                else:click('试模拟样张',checker)
                expect(tabs).to_have_count(8)
                assert tabs.evaluate_all('a=>a.map(b=>b.dataset.verdict)')==['match','match','missing','match','off','match','extra','match']
                if args.kit:expect(button(checker,'下载样张')).to_have_count(0)
                else:
                    with page.expect_download() as photo:click('下载样张',checker)
                    assert '03号-' in photo.value.suggested_filename
                    photo.value.save_as(out/(key+'-faulty.png'))
                with page.expect_download() as receipt:click('保存校对单',checker)
                assert '03号-' in receipt.value.suggested_filename
                receipt.value.save_as(out/(key+'-receipt.png'))
                with page.expect_download() as got:click('下载原谱切割图',checker)
                assert '03号-' in got.value.suggested_filename
                svg=ET.parse(got.value.path())
                assert [float(dot.attrib['cy']) for dot in svg.findall('.//{*}circle')]==[34.5,26.5,30.5,34.5,32.5,30.5,32.5,34.5]
                click('关闭校对',checker)
                click('移除 01 号')
                assert group.locator('li b').all_text_contents()==['02','03','04','05']
                click('撤销')
                click('清空本批')
                click('撤销')
                click('关闭拼版')
                click('关闭打样',proof)
                click('做纸带',room)
                expect(button(proof,'下载 A4 纸谱')).to_be_enabled()
                click('工坊拼版',proof)
                expect(group.locator('li')).to_have_count(5)
                click('校对 02 号')
                expect(checker.get_by_role('heading')).to_contain_text('02 号')
                click('关闭校对',checker)
                click('清空本批')
                click('加入当前曲')
                expect(group).to_contain_text(samples[0])
                lines.fill(public+'1.1.61.45.140.02344310&style=kinetic\n03 '+samples[2])
                click('加入清单')
                expect(shop.get_by_role('status')).to_contain_text('合并 1')
                assert group.locator('code').all_text_contents()==[samples[0],samples[2]]
                assert group.locator('li b').all_text_contents()==['01','03']
                shot('import')
                restored=download('重印 03 号','restored',samples[2:3])
                assert np.array_equal(restored[0],single[0])
                # The teacher hands the same device to the next participant.
                # Editing the main instrument must preserve the earlier work.
                page.keyboard.press('Escape')
                page.keyboard.press('Escape')
                first=room.get_by_role('slider',name='第 1 拍',exact=True)
                first.press('ArrowRight')
                expect(first).to_have_value('1')
                button(room,'做纸带').press('Enter')
                expect(button(proof,'下载 A4 纸谱')).to_be_enabled()
                button(proof,'工坊拼版').press('Space')
                expect(group.locator('li')).to_have_count(2)
                button(shop,'加入当前曲').press('Enter')
                assert group.locator('code').all_text_contents()==[samples[0],samples[2],'12344310@97']
                click('关闭拼版')
                click('关闭打样',proof)
                first.press('ArrowLeft')
                expect(first).to_have_value('0')
                click('做纸带',room)
                expect(button(proof,'下载 A4 纸谱')).to_be_enabled()
                click('工坊拼版',proof)
                expect(group.locator('li')).to_have_count(3)
                results[key]={'printDelta':round(diff,4),'restored':True,'punches':40,'check':'03','sameDevice':True}
            else:
                expect(group).to_be_visible()
                results[key]='ok'
        else:
            click('加入当前曲')
            expect(group.locator('li')).to_have_count(1)
            for raw,reason in [('0123','第 1 行'),('77777777@89\n01 12345670@84','第 2 行'),(
                    '77777777@89\n<img src="https://invalid.example/private-check">','第 2 行'),(
                    public+'1.0.50.50.95.43210001&user=private-check','第 1 行')]:
                lines.fill(raw)
                click('加入清单')
                expect(shop.get_by_role('alert')).to_contain_text(reason)
                expect(group.locator('li')).to_have_count(1)
                assert not page.locator('img[src*=private-check]').count()
            click('清除输入')
            click('清空本批')
            all_codes=[f'{i:08o}@{90+i}' for i in range(31)]
            lines.fill('\n'.join(all_codes))
            click('加入清单')
            expect(shop.get_by_role('alert')).to_contain_text('第 31 行')
            expect(group).to_have_count(0)
            lines.fill('\n'.join(all_codes[:6]))
            download('加入并下载','partial',all_codes[:6])
            expect(group.locator('li b')).to_have_text('06')
            click('上一页')
            expect(group.locator('li')).to_have_count(5)
            click('下一页')
            lines.fill('\n'.join(all_codes[6:30]))
            click('加入清单')
            expect(shop).to_contain_text('30 条纸带 · 6 页')
            shot('last')
            count=len(downloads)
            page.evaluate('workshopProbe.fail=2')
            click('下载拼版 PDF')
            expect(shop.get_by_role('alert')).to_contain_text('无法保存')
            assert len(downloads)==count
            page.evaluate('workshopProbe.pause=true')
            click('下载拼版 PDF')
            page.wait_for_function('!!workshopProbe.release')
            page.keyboard.press('Escape')
            expect(shop).to_have_count(0)
            page.evaluate('workshopProbe.release()')
            click('工坊拼版',proof)
            expect(shop).to_contain_text('30 条纸带 · 6 页')
            download('下载拼版 PDF','full',all_codes[:30])
            assert len(downloads)==count+1
            results[key]={'pages':6,'punches':240,'lateSave':False,'retry':True}

        click('关闭拼版')
        expect(button(proof,'下载 A4 纸谱')).to_be_enabled()
        click('关闭打样',proof)
        assert page.url==start
        assert not page.evaluate('workshopProbe.media') and page.evaluate('workshopProbe.writes.length')==before
        assert not issues,issues
        print(key,results[key],flush=True)
    except Exception:
        print(key,issues,page.locator('body').inner_text()[-650:],flush=True)
        page.screenshot(path=out/(key+'-failed.png'),scale='css')
        raise
    finally:ctx.close()


with sync_playwright() as p:
    browser=p.chromium.launch(channel=args.browser,args=['--use-fake-device-for-media-stream','--disable-webgl'])
    results['browser']=browser.version
    for case in ['core','limits','layout']:
        if args.case not in ['all',case]:continue
        devices=[(1366,850),(390,844)] if case!='layout' else [(320,640),(812,375),(1024,768)]
        for width,height in devices:run(browser,case,width,height)
    browser.close()
(out/(args.case+'.json')).write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
