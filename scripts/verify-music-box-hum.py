"""Exercise the real UI against generated audio, with no physical microphone access."""
from io import BytesIO
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import argparse
import json
import math
import struct
import wave
import xml.etree.ElementTree as ET

from playwright.sync_api import expect, sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('base',nargs='?',default='http://127.0.0.1:5173')
parser.add_argument('--out',type=Path,default=Path('outputs/v8/exhibit/hum'))
parser.add_argument('--browser',choices=['chrome','msedge'],default='chrome')
parser.add_argument('--case',choices=['all','score','input','mic','sizes'],default='all')
args=parser.parse_args()
out=args.out
out.mkdir(exist_ok=True,parents=True)
base=args.base.rstrip('/')
assert urlsplit(base).hostname in {'localhost','127.0.0.1','::1'}
start='1.2.15.21.116.01234567'
evidence={}
path=base+'/?space=play&demo=music-box&lens='+start

# Replace the entire mediaDevices getter before the application loads. A second
# browser-level guard supplies a fake device even if a future UI bypasses this.
fixture="""
const log=window.takeLog={asks:[],active:[],posts:[],times:[],originals:[],devices:[],grant:'yes'};
Object.defineProperty(navigator,'clipboard',{value:{async writeText(path){log.shared=path;}}});
Object.defineProperty(navigator,'mediaDevices',{value:{
 async getUserMedia(options){
    log.asks.push(options);
    if(log.grant==='no')throw Error('No microphone');
    if(log.grant==='later')await new Promise(resolve=>{log.later=resolve});
    const audio=new AudioContext(), dest=audio.createMediaStreamDestination();
    log.devices.push(audio);
    const stream=dest.stream;
    log.active.push(stream);
    const source=audio.createBufferSource(), buffer=audio.createBuffer(1,16000*5,16000);
    const data=buffer.getChannelData(0);
    [130.81,146.83,164.81,196,220,261.63,293.66,329.63].forEach((hz,i)=>{
      for(let n=0;n<6640;n++)data[2400+i*8000+n]=.4*Math.sin(Math.PI*hz*n/8000);
    });
    source.buffer=buffer;
    source.connect(dest);
    source.start();
    return stream;
 }
}});
const trigger=OscillatorNode.prototype.start;
OscillatorNode.prototype.start=function(t){
  log.times.push([t,this.frequency.value]); return trigger.call(this,t);
};
const replay=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(t){
  log.originals.push(this.buffer.length);return replay.call(this,t);
};
const write=Storage.prototype.setItem;
Storage.prototype.setItem=function(key,value){
  if(/private-hum|base64,|recording|pcm/i.test(String(key)+String(value)))log.posts.push('storage');
  return write.call(this,key,value);
};
"""

def wav(notes,t=.5,channels=1,rate=24000):
    data=BytesIO()
    with wave.open(data,'wb') as f:
        f.setnchannels(channels)
        f.setsampwidth(2)
        f.setframerate(rate)
        for note in notes:
            pitch=[130.81,146.83,164.81,196,220,261.63,293.66,329.63][note or 0]
            samples=[]
            for i in range(round(rate*t)):
                amp=0 if note is None or i>=rate*(t-.08) else .33
                samples.extend([round(amp*32767*math.sin(i*2*math.pi*pitch/rate))]*channels)
            f.writeframes(struct.pack('<'+'h'*len(samples),*samples))
    return data.getvalue()


def button(node,name):
    return node.get_by_role('button',name=name,exact=True)


def main(browser,w,h,case):
    touch=w<900
    context=browser.new_context(viewport={'width':w,'height':h},is_mobile=touch,has_touch=touch,
      device_scale_factor=2 if w<600 else 1,reduced_motion='reduce' if case=='sizes' else 'no-preference',
      accept_downloads=True,permissions=[])
    errors=[]
    def route(req):
        url=urlsplit(req.request.url)
        if url.path=='/api/hub/session':
            return req.fulfill(json={'authenticated':False,'userId':None})
        if req.request.method!='GET' or 'private-hum' in req.request.url:
            errors.append('unexpected request '+url.path)
            return req.abort()
        req.continue_()
    context.route('**/*',route)
    page=context.new_page()
    page.add_init_script(fixture)
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.set_default_timeout(10000)
    def press(node):
        node.tap() if touch else node.click()
    def snap(name):
        page.screenshot(path=out/f'{w}-{case}-{name}.png',scale='css')
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1")
        if dialog.count(): assert dialog.evaluate('d=>d.scrollWidth<=d.clientWidth+1')
    def score():
        return parse_qs(urlsplit(page.url).query)['lens'][0]
    def upload(data):
        dialog.locator('input[type=file]').set_input_files({
            'name':'private-hum.wav','mimeType':'audio/wav','buffer':data})
    def inspect():
        return group.locator('b').all_text_contents()
    def released():
        page.wait_for_function("takeLog.active.every(s=>s.getTracks().every(t=>t.readyState==='ended'))")
    def open_dialog():
        press(button(room,'哼成纸谱'))
        expect(dialog).to_be_visible()
    try:
        page.goto(path)
        room=page.get_by_role('region',name='手摇八音盒')
        expect(room.locator('canvas')).to_be_visible(timeout=20000)
        expect(room).to_have_js_property('inert',False)
        dialog=page.get_by_role('dialog',name='哼成纸谱')
        group=dialog.get_by_role('group',name='待确认八拍')
        if case=='sizes':snap('start')
        open_dialog()
        assert page.evaluate("takeLog.asks.length===0")
        if case in ('sizes','score'):
            snap('intro')
            press(button(dialog,'试试合成示例'))
            expect(group).to_be_visible()
            assert inspect()==['C4','E4','G4','C5','A4','G4','D4','C4']
            assert score()==start
            snap('notes')
            if case=='score':
                # The sample performs a three-note A/B first, with four partials per note.
                page.wait_for_function("takeLog.times.length===24")
                page.evaluate("takeLog.times=[]")
                press(button(dialog,'原声'))
                page.wait_for_function("takeLog.originals.includes(80000)")
                press(button(dialog,'原速拨弦'))
                page.wait_for_function("takeLog.times.length===32")
                offsets=page.evaluate("takeLog.times.filter((_,i)=>i%4===0).map(v=>v[0])")
                intervals=[round((b-a)*1000,2) for a,b in zip(offsets,offsets[1:])]
                assert min(intervals)<500 and max(intervals)>800,intervals
                press(button(dialog,'纸带'))
                page.wait_for_function("takeLog.times.length===64")
                even=page.evaluate("takeLog.times.slice(32).filter((_,i)=>i%4===0).map(v=>v[0])")
                assert all(abs(b-a-60/97)<.0001 for a,b in zip(even,even[1:]))
                press(button(dialog,'降一音'))
                assert inspect()[3]=='A4'
                press(button(dialog,'关闭转谱'))
                assert score()==start
                open_dialog()
                press(button(dialog,'试试合成示例'))
                press(button(dialog,'降一音'))
                press(button(dialog,'装入纸谱'))
                assert score()=='1.2.15.21.97.02344310',page.url
                press(button(room,'分享旋律'))
                assert page.evaluate('takeLog.shared')==path.replace(start,'1.2.15.21.97.02344310')
                assert not page.evaluate('takeLog.asks')
                page.reload()
                expect(room.locator('canvas')).to_be_visible()
                expect(room.get_by_role('slider',name='第 4 拍')).to_have_value('4')
                press(button(room,'做纸带'))
                with page.expect_download() as offer:
                    press(button(room,'下载 SVG 切割图'))
                root=ET.parse(offer.value.path()).getroot()
                holes=[float(h.attrib['cy']) for h in root.findall('.//{*}circle')]
                assert holes==[34.5,30.5,26.5,24.5,24.5,26.5,32.5,34.5],holes
                evidence[str(w)+case]={'timingMs':intervals,'gridMs':round(60000/97,3),'cy':holes}
        elif case=='input':
            for bad,phrase in [(b'bad audio','时长'),(b'x'*(4*1024**2+1),'4 MB'),
                            (wav([1]*13,1),'12 秒'),(wav([None]*8),'没听清')]:
                upload(bad)
                expect(dialog.get_by_role('alert')).to_contain_text(phrase)
                assert score()==start
            upload(wav([0,1,2,None,4,5,6,7],channels=2))
            expect(group).to_be_visible()
            assert inspect()==['C4','D4','E4','缺','A4','C5','D5','E5'],inspect()
            expect(button(dialog,'装入纸谱')).to_be_disabled()
            snap('repair')
            press(button(dialog,'升一音'))
            assert inspect()[3]=='C4'
            press(button(dialog,'装入纸谱'))
            assert score()=='1.2.15.21.120.01204567',page.url
            press(button(room,'分享旋律'))
            assert page.evaluate('takeLog.shared')==path.replace(start,'1.2.15.21.120.01204567')
            assert not page.evaluate('takeLog.asks')
            evidence[str(w)+case]={'errors':['invalid','size','duration','silence'],'fixed':score()}
        else:
            page.evaluate("takeLog.grant='no'")
            press(button(dialog,'开始录音'))
            expect(dialog.get_by_role('alert')).to_contain_text('没有获得')
            page.evaluate("takeLog.grant='later'")
            press(button(dialog,'开始录音'))
            page.wait_for_function('!!takeLog.later')
            press(button(dialog,'关闭转谱'))
            page.evaluate('takeLog.later()')
            page.wait_for_function('takeLog.active.length===1')
            released()
            open_dialog()
            page.evaluate("takeLog.grant='yes'")
            press(button(dialog,'开始录音'))
            expect(button(dialog,'停止并转谱')).to_be_visible()
            page.evaluate("""()=>{
              Object.defineProperty(document,'hidden',{configurable:true,value:true});
              document.dispatchEvent(new Event('visibilitychange'));
              delete document.hidden;
            }""")
            released()
            expect(dialog.get_by_role('alert')).to_contain_text('离开页面')
            assert score()==start
            press(button(dialog,'开始录音'))
            expect(button(dialog,'停止并转谱')).to_be_visible()
            snap('record')
            if touch:
                page.wait_for_timeout(4590)
                press(button(dialog,'停止并转谱'))
            expect(group).to_be_visible(timeout=12000)
            released()
            assert inspect()==['C4','D4','E4','G4','A4','C5','D5','E5'],inspect()
            assert page.evaluate("takeLog.asks.every(t=>t.audio===true && t.video===false) && takeLog.asks.length===4")
            snap('finished')
            evidence[str(w)+case]={'grants':['rejected','late','hidden','manual' if touch else 'auto'],'notes':inspect()}
            press(button(dialog,'关闭转谱'))
            assert score()==start
        assert not page.evaluate('takeLog.posts')
        assert not errors,errors
        evidence.setdefault(str(w)+case,True)
        print(w,case,evidence[str(w)+case],flush=True)
    except Exception:
        print(errors,page.url,flush=True)
        print(page.locator('body').inner_text()[-480:],flush=True)
        snap('failure')
        raise
    finally:
        context.close()


with sync_playwright() as p:
    browser=p.chromium.launch(channel=args.browser,args=['--use-fake-device-for-media-stream','--enable-unsafe-swiftshader'])
    evidence['browser']=browser.version
    for case in ['score','input','mic','sizes']:
        if args.case not in ('all',case):continue
        sizes=[(1366,850),(390,844)] if case!='sizes' else [(320,640),(812,375),(1024,768)]
        for w,h in sizes:main(browser,w,h,case)
    browser.close()
(out/(args.case+'.json')).write_text(json.dumps(evidence,ensure_ascii=False,indent=2),encoding='utf-8')
