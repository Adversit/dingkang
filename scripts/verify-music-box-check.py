"""Guest workflow for strip inspection. Only generated images and public test data."""
import argparse
import base64
import json
from pathlib import Path
import struct
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('url',nargs='?',default='http://127.0.0.1:5173')
parser.add_argument('--out',type=Path,default=Path('outputs/v8/exhibit/inspect'))
parser.add_argument('--browser',choices=['chrome','msedge'],default='chrome')
parser.add_argument('--case',choices=['check','negative','sizes','all'],default='all')
parser.add_argument('--sample',type=Path,help='Generated demo PNG from the offline workshop kit')
args=parser.parse_args()
out=args.out
out.mkdir(parents=True,exist_ok=True)
base=args.url.rstrip('/')
standalone=urlsplit(base).scheme=='file'
assert standalone or urlsplit(base).hostname in {'127.0.0.1','localhost','::1'}
url=base if standalone else base+'/?space=play&demo=music-box&lens=1.0.57.43.97.02344310'
report={}
positions=['match','match','missing','match','off','match','extra','match']

def btn(parent,name):
    return parent.get_by_role('button',name=name,exact=True)


probe="""
window.checkLog={asks:[],tones:[],speakers:[],writes:[],log:[]};
const table=checkLog;
Object.defineProperty(navigator,'mediaDevices',{get(){table.asks.push(1);throw Error('Permission requested')}});
const start=OscillatorNode.prototype.start;
OscillatorNode.prototype.start=function(time){
  table.tones.push([time,this.frequency.value]);table.speakers.push(this.context);
  return start.call(this,time)
};
const set=Storage.prototype.setItem;
Storage.prototype.setItem=function(key,value){
  table.writes.push([key,typeof value==='string'?value.length:-1]);
  return set.call(this,key,value);
};
const read=File.prototype.arrayBuffer;
File.prototype.arrayBuffer=function(){
 if(checkLog.delay)return new Promise(resolve=>{table.finish=()=>resolve(read.call(this))});
 return read.call(this)
};
"""

# Use browser transformations of this product's generated output to exercise
# wrong orientation and framing without opening any camera roll.
variants="""async([base,kind])=>{
 const source=new Image();
 source.src='data:image/png;base64,'+base;
 await source.decode();
 const c=document.createElement('canvas'),ctx=c.getContext('2d');
 c.width=kind==='crop'?1220:kind==='upright'?728:1600;
 c.height=kind==='upright'?1600:728;
 if(kind==='reverse'){ctx.translate(1600,728);ctx.rotate(Math.PI)}
 if(kind==='mirror'){ctx.translate(0,728);ctx.scale(1,-1)}
 if(kind==='upright'){ctx.translate(728,0);ctx.rotate(Math.PI/2)}
 ctx.drawImage(source,0,0);
 if(kind==='blank'){ctx.fillStyle='white';ctx.fillRect(0,0,1600,728);}
 if(kind==='wrong'){
   ctx.fillStyle='black';ctx.fillRect(0,0,1600,728);
   ctx.fillStyle='white';ctx.fillRect(440,50,650,628);
 }
 if(kind==='unmarked'){
   ctx.fillStyle='#f6ecd6';
   ctx.fillRect(197,371,90,115);
 }
 if(kind==='faint'){
   ctx.fillStyle='#777';ctx.beginPath();ctx.arc(506,494,8,0,Math.PI*2);ctx.fill();
 }
 if(kind==='aligned'||kind==='miss'){
   ctx.fillStyle='black';ctx.fillRect(0,0,1600,728);
   ctx.fillStyle='white';ctx.fillRect(170,200,1260,287);
   ctx.fillStyle='#122228';
   [34.5,30.5,26.5,24.5,24.5,26.5,32.5,34.5].forEach((y,i)=>{
      if(kind==='miss'&&i===3)return;
      ctx.beginPath();ctx.arc(170+7*(48+12*i),200+7*y,7,0,Math.PI*2);ctx.fill();
   });
 }
 return c.toDataURL('image/'+(['jpeg','webp'].includes(kind)?kind:'png'),.83).split(',')[1];
}"""


def run(browser,w,h,test):
    touch=w<900
    ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if w<600 else 1,permissions=[],
        has_touch=touch,is_mobile=touch,offline=standalone,reduced_motion='reduce',accept_downloads=True)
    issues=[]
    seen=[]
    def guarded(route):
        req=route.request
        path=urlsplit(req.url)
        if req.method!='GET' or 'private-check' in req.url or (
          path.scheme in ('http','https') and path.netloc!=urlsplit(base).netloc):
            issues.append('network '+path.path[:80])
            return route.abort()
        if path.path=='/api/hub/session':
            return route.fulfill(json={'authenticated':False,'userId':None})
        seen.append(path.path)
        route.continue_()
    ctx.route('**/*',guarded)
    page=ctx.new_page()
    page.add_init_script(probe)
    page.on('pageerror',lambda e:issues.append(str(e)[:200]))
    page.set_default_timeout(11000)
    original=''
    def press(b):
        b.tap() if touch else b.click()
    def capture(name):
        page.screenshot(path=out/f'{w}-{test}-{name}.png',scale='css')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        if dialog.count():
            assert dialog.evaluate('d=>d.scrollWidth<=d.clientWidth+1'),name
    def upload(data,kind='png'):
        dialog.locator('input[type=file]').set_input_files({
          'name':'private-check.'+kind,'mimeType':'image/'+kind,'buffer':data})
    def values():
        expect(tabs).to_have_count(8)
        return tabs.evaluate_all('tabs=>tabs.map(b=>b.dataset.verdict)')
    def png(title,dims,filename):
        with page.expect_download() as received:
            press(btn(dialog,title))
        data=received.value.path().read_bytes()
        assert data[:8]==b'\x89PNG\r\n\x1a\n' and struct.unpack('>II',data[16:24])==dims
        assert b'private-check' not in data and b'127.0.0.1' not in data
        (out/f'{w}-{test}-{filename}.png').write_bytes(data)
        return data
    try:
        page.goto(url)
        room=page.get_by_role('region',name='手摇八音盒')
        expect(room.locator('canvas')).to_have_attribute('data-light','paper',timeout=20000)
        press(btn(room,'做纸带'))
        proof=page.get_by_role('dialog',name='纸带打样')
        expect(btn(proof,'下载 A4 纸谱')).to_be_enabled()
        assert not any('MusicBoxCheck.tsx' in item or 'music-box-scan.ts' in item for item in seen)
        original=page.url
        before=page.evaluate('checkLog.writes.length')
        press(btn(proof,'校对孔位'))
        dialog=page.get_by_role('dialog',name='纸带校对')
        tabs=dialog.locator('button[data-verdict]')
        expect(dialog).to_be_visible()
        if any('MusicBoxStudio.tsx' in item for item in seen):
            assert any('MusicBoxCheck.tsx' in item for item in seen)
        capture('intro')
        press(btn(dialog,'试模拟样张'))
        assert values()==positions
        expect(dialog).to_contain_text('模拟样张')
        expect(dialog).to_contain_text('目标 G4')
        capture('result')
        if test=='sizes':
            press(btn(dialog,'调四角'))
            capture('edges')
            assert dialog.evaluate('d=>d.scrollHeight<=d.clientHeight+1'),w
            press(btn(dialog,'取消调整'))
            assert values()==positions
            report[str(w)+test]=True
        else:
            sample=png('下载样张',(1600,728),'sample')
            if test=='check':
                png('保存校对单',(1200,1550),'report')
                expect(dialog).to_contain_text('整条重做')
                with page.expect_download() as recut:
                    press(btn(dialog,'下载原谱切割图'))
                svg=ET.parse(recut.value.path()).getroot()
                assert [float(dot.attrib['cy']) for dot in svg.findall('.//{*}circle')]==[34.5,30.5,26.5,24.5,24.5,26.5,32.5,34.5]
                press(tabs.nth(4))
                expect(dialog.get_by_role('status')).to_contain_text('读数 C5')
                press(tabs.nth(6))
                expect(dialog.get_by_role('status')).to_contain_text('A4 + D4')
                press(btn(dialog,'听原谱'))
                page.wait_for_function('checkLog.tones.length===32')
                press(btn(dialog,'听孔位'))
                page.wait_for_function('checkLog.tones.length===64')
                originalnotes=page.evaluate('checkLog.tones.filter((_,i)=>i%4===0).map(t=>Math.round(t[1]))')
                assert originalnotes==[262,330,392,440,440,392,294,262,262,330,440,523,392,440,294,262],originalnotes
                press(btn(dialog,'调四角'))
                page.wait_for_function("checkLog.speakers.every(a=>a.state==='closed')")
                corner=btn(dialog,'进纸端高音角')
                initial=corner.get_attribute('style')
                corner.press('ArrowDown')
                assert corner.get_attribute('style')!=initial
                corner.press('ArrowUp')
                if touch:
                    box=corner.bounding_box()
                    x,y=box['x']+box['width']/2,box['y']+box['height']/2
                    cdp=ctx.new_cdp_session(page)
                    for phase,dy in [('touchStart',0),('touchMove',9),('touchMove',0),('touchEnd',0)]:
                        cdp.send('Input.dispatchTouchEvent',{'type':phase,'touchPoints':[] if phase=='touchEnd' else [{'x':x,'y':y+dy}]})
                        if dy>0:assert corner.get_attribute('style')!=initial
                press(btn(dialog,'掉头'))
                press(btn(dialog,'掉头'))
                press(btn(dialog,'翻面'))
                press(btn(dialog,'翻面'))
                capture('edges')
                press(btn(dialog,'确认方向'))
                assert values()==positions
                upload(sample)
                assert values()==positions
                expect(dialog.locator('header')).to_contain_text('模拟样张')
                if args.sample:
                    upload(args.sample.read_bytes())
                    assert values()==positions
                    expect(dialog.locator('header')).to_contain_text('模拟样张')
                    expect(dialog).to_contain_text('建议换带')
                report[str(w)+test]={'verdict':values(),'frequencies':originalnotes}
            else:
                encoded=base64.b64encode(sample).decode('ascii')
                def version(mode):
                    return base64.b64decode(page.evaluate(variants,[encoded,mode]))
                page.evaluate("""()=>{
                    checkLog.url=URL.createObjectURL;URL.createObjectURL=()=>{throw Error('full')};
                    checkLog.audio=AudioContext;window.AudioContext=class{constructor(){throw Error('audio denied')}};
                    checkLog.decode=createImageBitmap;window.createImageBitmap=undefined;
                }""")
                press(btn(dialog,'下载原谱切割图'))
                expect(dialog.get_by_role('alert')).to_contain_text('无法保存切割图')
                press(btn(dialog,'保存校对单'))
                expect(dialog.get_by_role('alert')).to_contain_text('暂时无法保存')
                press(btn(dialog,'听原谱'))
                expect(dialog.get_by_role('alert')).to_contain_text('声音暂不可用')
                assert values()==positions
                upload(sample)
                expect(dialog.get_by_role('alert')).to_contain_text('无法读取照片')
                page.evaluate("""()=>{
                    URL.createObjectURL=checkLog.url;window.AudioContext=checkLog.audio;
                    window.createImageBitmap=checkLog.decode;
                }""")
                for t in ['reverse','mirror','upright','jpeg','webp']:
                    upload(version(t),t if t in ['jpeg','webp'] else 'png')
                    observed=values()
                    assert observed==positions,(t,observed)
                    expect(dialog.locator('header')).to_contain_text('模拟样张')
                    if t=='upright':
                        press(btn(dialog,'调四角'))
                        size=dialog.locator('canvas').bounding_box()
                        assert size['width']>=2*size['height']
                        capture('upright')
                        press(btn(dialog,'取消调整'))
                upload(version('faint'))
                assert values()[0]=='unclear',values()
                expect(dialog).to_contain_text('请先复查')
                expect(btn(dialog,'下载原谱切割图')).to_have_count(0)
                press(btn(dialog,'听孔位'))
                page.wait_for_function('checkLog.tones.length===28')
                assert page.evaluate("checkLog.tones.filter((_,i)=>i%4===0).map(t=>Math.round(t[1]))")==[330,440,523,392,440,294,262]
                press(btn(dialog,'听孔位'))
                capture('faint')
                for t,result in [('aligned','八拍对齐'),('miss','可补打')]:
                    upload(version(t))
                    expect(btn(dialog,'确认方向')).to_be_visible()
                    expect(dialog).to_contain_text('本地图片')
                    press(btn(dialog,'确认方向'))
                    expected=['match']*8
                    if t=='miss':expected[3]='missing'
                    assert values()==expected
                    expect(dialog).to_contain_text(result)
                    expect(btn(dialog,'下载原谱切割图')).to_have_count(0)
                    capture(t)
                upload(version('unmarked'))
                expect(btn(dialog,'确认方向')).to_be_visible()
                press(btn(dialog,'确认方向'))
                assert values()==positions
                for t,message in [('crop','截断'),('blank','深色底板'),('wrong','旋律条')]:
                    upload(version(t))
                    expect(dialog.get_by_role('alert')).to_contain_text(message)
                    expect(tabs).to_have_count(0)
                upload(b'corrupt')
                expect(dialog.get_by_role('alert')).to_contain_text('静态')
                upload(b'<svg onload="alert(1)"/>','svg+xml')
                expect(dialog.get_by_role('alert')).to_contain_text('JPG')
                header=bytearray(sample[:60])
                header[16:20]=struct.pack('>I',9000)
                upload(bytes(header))
                expect(dialog.get_by_role('alert')).to_contain_text('尺寸过大')
                upload(b'x'*(12*1024**2+1))
                expect(dialog.get_by_role('alert')).to_contain_text('12 MB')
                capture('retry')
                page.evaluate("checkLog.delay=true")
                upload(sample)
                page.wait_for_function("!!checkLog.finish")
                press(btn(dialog,'关闭校对'))
                press(btn(proof,'校对孔位'))
                page.evaluate("()=>{checkLog.delay=false;checkLog.finish()}")
                expect(btn(dialog,'试模拟样张')).to_be_visible()
                upload(sample)
                assert values()==positions
                report[str(w)+test]=['download denied','audio denied','decode denied','reversed','mirror','upright','jpeg','webp',
                                      'weak mark muted','aligned','single miss','no arrow','crop','blank','wrong','corrupt','unsafe',
                                      'too wide','too large','stale decode','retry']
        page.keyboard.press('Escape')
        expect(dialog).to_have_count(0)
        expect(proof).to_be_visible()
        expect(btn(proof,'下载 A4 纸谱')).to_be_enabled()
        press(btn(proof,'关闭打样'))
        assert page.url==original
        assert not page.evaluate('checkLog.asks')
        assert page.evaluate('checkLog.writes.length')==before,page.evaluate('checkLog.writes')
        assert not issues,issues
        print(w,test,report[str(w)+test],flush=True)
    except Exception:
        print(issues,page.url,flush=True)
        print(page.locator('body').inner_text()[-500:],flush=True)
        page.screenshot(path=out/f'{w}-{test}-failed.png',scale='css')
        raise
    finally:ctx.close()


with sync_playwright() as p:
    browser=p.chromium.launch(channel=args.browser,args=['--use-fake-device-for-media-stream','--disable-webgl'])
    report['browser']=browser.version
    for case in ['check','negative','sizes']:
        if args.case not in ('all',case):continue
        devices=[(1366,850),(390,844)] if case!='sizes' else [(320,640),(812,375),(1024,768)]
        for w,h in devices:run(browser,w,h,case)
    browser.close()
(out/(args.case+'.json')).write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')
