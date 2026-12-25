"""Local Playwright acceptance for the crank, printed proof and sound.

Run with Python, Playwright, OpenCV (ArUco), NumPy and PyMuPDF. Needs a running
local workspace. Never writes to an account, requests a microphone or sends a page.
"""
from contextlib import contextmanager
from pathlib import Path
import argparse
import json
import math
import re
import xml.etree.ElementTree as ET
from urllib.parse import urlsplit

import cv2
import fitz
import numpy as np
from playwright.sync_api import expect, sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('base',nargs='?',default='http://127.0.0.1:5173')
parser.add_argument('--out',type=Path,default=Path('outputs/v8/exhibit'))
parser.add_argument('--case',choices=['all','play','print','failure','layout'],default='all')
parser.add_argument('--browser',choices=['chrome','msedge'],default='chrome')
args=parser.parse_args()
origin=args.base.rstrip('/')
assert urlsplit(origin).hostname in {'localhost','127.0.0.1','::1'}
out=args.out
out.mkdir(parents=True,exist_ok=True)
path=origin+'/?space=play&demo=music-box'
custom='1.2.15.21.144.01234567'
results={}

# Observe oscillator schedules and samples from a side branch of the output.
probe="""
window.logBox={ctx:null,tones:[],copies:[],peak:0,keys:[],frames:0};
Object.defineProperty(navigator,'clipboard',{configurable:true,value:{
  async writeText(value){if(logBox.refuse)throw Error('refused');logBox.copies.push(value)}
}});
const start=OscillatorNode.prototype.start;
OscillatorNode.prototype.start=function(t){
  logBox.tones.push([t,this.frequency.value]);
  return start.call(this,t);
};
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(to,...args) {
  if(to===this.context.destination) {
    if(logBox.ctx!==this.context) {
      logBox.ctx=this.context;
      const analyser=logBox.analyser=this.context.createAnalyser(), samples=new Float32Array(1024);
      const tick=setInterval(()=>{
        if(analyser.context.state==='closed'){clearInterval(tick);return;}
        analyser.getFloatTimeDomainData(samples);
        for(const x of samples)logBox.peak=Math.max(logBox.peak,Math.abs(x));
      },20);
    }
    connect.call(this,logBox.analyser);
  }
  return connect.call(this,to,...args);
};
const observer=new MutationObserver(()=>{
  const i=[...document.querySelectorAll('label[data-current]')].findIndex(n=>n.dataset.current==='true');
  if(i!==logBox.keys.at(-1)?.[0])logBox.keys.push([i,logBox.ctx?.currentTime||0]);
});
observer.observe(document,{subtree:true,attributes:true,attributeFilter:['data-current']});
if(window.WebGL2RenderingContext){
 const original=WebGL2RenderingContext.prototype.clear;
 WebGL2RenderingContext.prototype.clear=function(...args){
   if(this.canvas.dataset.light)logBox.frames++;
   return original.apply(this,args);
 };
}
"""


def button(room,title):
    return room.get_by_role('button',name=title,exact=True)


def snap(page,title):
    width=page.viewport_size['width']
    page.screenshot(path=out/f'{width}-{title}.png',scale='css',full_page=True)
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'),title


@contextmanager
def device(browser,w,h,params='&lens='+custom,*,reduced=False,hdr=True,extra=''):
    touch=w<900
    ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=2 if w<600 else 1,
        has_touch=touch,is_mobile=touch,reduced_motion='reduce' if reduced else 'no-preference',
        accept_downloads=True)
    errors=[]
    ctx.on('weberror',lambda event: errors.append(str(event.error)[:180]))
    def guest(route):
        req=route.request
        endpoint=urlsplit(req.url).path
        if endpoint=='/api/hub/session':
            return route.fulfill(json={'authenticated':False,'userId':None})
        if req.method!='GET':
            errors.append('write '+endpoint)
            return route.abort()
        if not hdr and endpoint.endswith('.hdr'):
            return route.abort()
        route.continue_()
    ctx.route('**/*',guest)
    p=ctx.new_page()
    p.set_default_timeout(15000)
    p.add_init_script(probe+extra)
    try:
        p.goto(path+params)
        room=p.get_by_role('region',name='手摇八音盒')
        expect(room.locator('canvas[data-light]')).to_be_visible(timeout=20000)
        expect(room.locator('canvas[data-light]')).to_have_attribute('data-light',re.compile('^(studio|paper|daylight)$'),timeout=20000)
        yield p,room
        assert not errors,errors
    except Exception:
        print(errors,p.url,flush=True)
        snap(p,'failure')
        raise
    finally:
        ctx.close()


def feed(p,xy,down):
    if p.viewport_size['width']<900:
        cdp=p.context.new_cdp_session(p)
        def move(kind,points):
            cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':points})
            p.wait_for_timeout(18)
        for i,(x,y) in enumerate(xy):
            move('touchStart' if i==0 else 'touchMove',[{'x':x,'y':y,'id':1}])
            if i==0:down()
        move('touchEnd',[])
        cdp.detach()
    else:
        p.mouse.move(*xy[0])
        p.mouse.down()
        down()
        for pt in xy[1:]:
            p.mouse.move(*pt)
        p.mouse.up()


def grip(stage):
    area=stage.bounding_box()
    rgb=cv2.imdecode(np.frombuffer(stage.screenshot(scale='css'),np.uint8),cv2.IMREAD_COLOR)
    b,g,r=cv2.split(rgb)
    red=np.uint8((r>125)&(g<r*.48)&(b<r*.47))
    red[:,:round(area['width']*.52)]=0
    blobs=cv2.connectedComponentsWithStats(red)
    best=1+np.argmax(blobs[2][1:,4])
    x,y=blobs[3][best]
    assert blobs[2][best,4]>18
    return x+area['x'],y+area['y']


def play(browser,w,h):
    with device(browser,w,h) as (p,room):
        stem='play'+str(w)
        press=lambda b: b.tap() if w<900 else b.click()
        stage=room.locator('[role=button][tabindex="0"]')
        keys=room.locator('label[data-current]')
        game=button(room,'自动演奏')
        reset=button(room,'回卷到第一拍')
        assert p.evaluate('logBox.ctx===null')
        press(game)
        expect(room).to_have_attribute('data-playing','false',timeout=8000)
        p.wait_for_timeout(120)
        report=p.evaluate('({tones:logBox.tones,keys:logBox.keys,peak:logBox.peak})')
        tones=report['tones'][::4]
        assert len(report['tones'])==32 and report['peak']>.01,report
        assert [round(t[1],2) for t in tones]==[261.63,293.66,329.63,392.0,440,523.25,587.33,659.26],tones
        intervals=[round((b[0]-a[0])*1000,3) for a,b in zip(tones,tones[1:])]
        assert max(abs(ms-60000/144) for ms in intervals)<.1
        keys_played=[t for t in report['keys'] if t[0]!=-1]
        assert [i for i,t in keys_played]==list(range(8)),keys_played
        latency=[round(1000*(t-tones[i][0])) for i,t in keys_played]
        assert max(map(abs,latency))<300,latency
        press(reset)
        stage.press('ArrowRight')
        expect(keys.nth(0)).to_have_attribute('data-current','true')
        stage.press('Enter')
        expect(keys.nth(1)).to_have_attribute('data-current','true')
        stage.press('ArrowLeft')
        expect(keys.nth(0)).to_have_attribute('data-current','true')
        stage.press('Home')
        expect(room.locator('label[data-current=true]')).to_have_count(0)
        p.wait_for_timeout(260)
        snap(p,'idle')
        area=stage.bounding_box()
        scale=min(area['width']/148,area['height']/110)
        gx,gy=grip(stage)
        cx,cy=gx-15.5*scale,gy+2.72*scale
        # Track the red grip in a full turn using its two tilted screen axes.
        orbit=[]
        for j in range(29):
            angle=j*math.tau/28
            x=cx+scale*(15.5*math.cos(angle)+.63*math.sin(angle))
            y=cy+scale*(12.95*math.sin(angle)-2.72*math.cos(angle))
            orbit.append((x,y))
        p.evaluate('logBox.tones=[]')
        feed(p,orbit,lambda:expect(stage).to_have_attribute('data-drag','turn'))
        expect(keys.nth(3)).to_have_attribute('data-current','true')
        assert p.evaluate('logBox.tones.length')==16
        snap(p,'turned')
        press(game)
        expect(button(room,'暂停')).to_be_visible()
        x=area['x']+area['width']*.54
        y=area['y']+area['height']*.32
        before=p.evaluate('logBox.tones.length')
        feed(p,[(x-i*scale*3,y) for i in range(9)],lambda:expect(stage).to_have_attribute('data-drag','slide'))
        expect(room).to_have_attribute('data-playing','false')
        assert p.evaluate('logBox.tones.length')>=before+8
        # Exercise an immediate tap after a fast drag, without delaying for gesture inertia.
        press(reset)
        expect(room.locator('label[data-current=true]')).to_have_count(0)
        press(button(room,'静音'))
        n=p.evaluate('logBox.tones.length')
        press(stage)
        expect(keys.nth(0)).to_have_attribute('data-current','true')
        assert p.evaluate('logBox.tones.length')==n
        press(button(room,'开启声音'))
        press(game)
        p.wait_for_timeout(180)
        p.evaluate("""() => {Object.defineProperty(document,'hidden',{value:true,configurable:true});document.dispatchEvent(new Event('visibilitychange'));}""")
        expect(room).to_have_attribute('data-playing','false')
        p.wait_for_timeout(140)
        assert p.evaluate("""()=>{const x=new Float32Array(2048);logBox.analyser.getFloatTimeDomainData(x);return Math.max(...x.map(Math.abs))<.001}""")
        p.evaluate("()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));}")
        press(reset)
        press(room.get_by_role('slider',name='第 1 拍'))
        assert room.get_by_role('slider',name='第 1 拍').input_value() in {'3','4'}
        press(button(room,'还原初始旋律'))
        expect(room.get_by_role('slider',name='第 1 拍')).to_have_value('0')
        press(button(room,'分享旋律'))
        assert p.evaluate('logBox.copies.at(-1)')==path+'&lens='+custom
        press(button(room,'关闭提示'))
        results[stem]={'peak':round(report['peak'],4),'intervals':intervals,'highlightMs':latency}
        print(stem,results[stem],flush=True)


def read_sheet(pdf,expected,link):
    with fitz.open(pdf) as doc:
        assert len(doc)==1
        page=doc[0]
        assert not page.get_links()
        assert abs(page.rect.width*25.4/72-210)<.001
        assert abs(page.rect.height*25.4/72-297)<.001
        pix=page.get_pixmap(matrix=fitz.Matrix(25.4/6,25.4/6))
        pixels=np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width,3)
        assert pixels.shape==(3564,2520,3)
        # Inspect the physical marks themselves in the PDF at 12 pixels/mm.
        for top,rows in [(56,[0,0,7,7,14,14,7,0]),(117,expected)]:
            for i,row in enumerate(rows):
                x=round((63+12*i)*12)
                y=round((top+34.5-row*2)*12)
                cut=pixels[y-17:y+17,x-17:x+17]
                mask=(cut[:,:,0]>cut[:,:,1]*1.7)&(cut[:,:,1]<105)
                yy,xx=np.where(mask)
                assert len(xx)>260,(i,row,len(xx))
                assert abs(np.mean(xx)-16.5)<1 and abs(np.mean(yy)-16.5)<1
                assert 22<=np.ptp(xx)+1<=25 and 22<=np.ptp(yy)+1<=25
            for coord in (15,195):
                assert pixels[12*top:12*(top+41),coord*12-1:coord*12+1,0].mean()<130
            for coord in (top,top+41):
                assert pixels[coord*12-1:coord*12+1,15*12:195*12,0].mean()<130
        assert pixels[14*12-1:14*12+1,142*12:192*12,0].mean()<130
        assert pixels[14*12:34*12,192*12-1:192*12+1,0].mean()<130
        reads=[]
        for dpi in (144,300):
            pix=page.get_pixmap(dpi=dpi)
            rgb=np.frombuffer(pix.samples,np.uint8).reshape(pix.height,pix.width,3)
            card=rgb[round(214*dpi/25.4):round(268*dpi/25.4),round(15*dpi/25.4):round(105*dpi/25.4)]
            for name,area in [('A4',rgb),('card',card)]:
                ordinary=cv2.QRCodeDetector().detectAndDecode(area)[0]
                robust=cv2.QRCodeDetectorAruco().detectAndDecode(area)[0]
                assert robust==link,(dpi,name,robust)
                if ordinary:assert ordinary==link
                reads.append((dpi,name,bool(ordinary),bool(robust)))
        assert any(success for _,mode,success,_ in reads if mode=='card'),reads
        page.get_pixmap(dpi=100).save(pdf.with_suffix('.png'))
        return reads


def proof(browser,w,h,code):
    name='sheet-'+str(w)
    with device(browser,w,h,'&lens='+code) as (p,room):
        press=lambda b:b.tap() if w<900 else b.click()
        press(button(room,'做纸带'))
        sheet=room.get_by_role('dialog',name='纸带打样')
        expect(button(sheet,'下载 A4 纸谱')).to_be_enabled()
        snap(p,'print')
        for title,extension in [('下载 A4 纸谱','pdf'),('下载 SVG 切割图','svg')]:
            with p.expect_download() as got:press(button(sheet,title))
            assert got.value.suggested_filename.endswith('.'+extension)
            got.value.save_as(out/(name+'.'+extension))
        press(button(sheet,'关闭打样'))
        expect(sheet).to_have_count(0)
        svg=ET.parse(out/(name+'.svg')).getroot()
        assert [svg.attrib[k] for k in ['width','height','viewBox']]==['180mm','41mm','0 0 180 41']
        marks=svg.findall('.//{*}circle')
        assert len(marks)==8
        expected=[[0,1,2,4,5,7,8,9][int(n)] for n in code.split('.')[-1]]
        for i,row in enumerate(expected):
            assert [float(marks[i].get(k)) for k in ['cx','cy','r']]==[48+i*12,34.5-row*2,1]
        links=read_sheet(out/(name+'.pdf'),expected,path+'&lens='+code)
        results[name]={'bytes':(out/(name+'.pdf')).stat().st_size,'readbacks':links}
        print(name,results[name],flush=True)


def layouts(browser):
    for w,h in [(320,640),(390,844),(812,375),(1024,768),(1440,900)]:
        with device(browser,w,h,'') as (p,room):
            for title in ('自动演奏','做纸带','回卷到第一拍','静音','换一曲'):
                b=button(room,title)
                expect(b).to_be_visible()
                rect=b.bounding_box()
                assert rect['width']>=44 and rect['height']>=44,(w,title,rect)
            for key in room.get_by_role('slider').all():
                rect=key.bounding_box()
                assert rect['width']>=34 and rect['height']>=44,(w,rect)
            before=room.locator('canvas').screenshot()
            button(room,'换一曲').click()
            expect(room.get_by_role('slider',name='第 1 拍')).to_have_value('2')
            after=room.locator('canvas').screenshot()
            assert before!=after
            snap(p,'layout')
            results[str(w)]={'changed':True}
    with device(browser,390,844,reduced=True) as (p,room):
        p.evaluate('logBox.frames=0')
        button(room,'自动演奏').tap()
        expect(room).to_have_attribute('data-playing','false',timeout=8000)
        frames=p.evaluate('logBox.frames')
        assert 0<frames<22,frames
        p.wait_for_timeout(120)
        idle=p.evaluate('logBox.frames')
        p.wait_for_timeout(320)
        assert p.evaluate('logBox.frames')==idle
        results['reduced']={'frames':frames}
        print('Reduced graphics calls',frames,flush=True)


def failures(browser,flat):
    if flat:
        extra="""
window.audioNative=AudioContext;
window.AudioContext=undefined;
logBox.refuse=true;
const saveBlob=HTMLCanvasElement.prototype.toBlob;
HTMLCanvasElement.prototype.toBlob=function(cb,...rest) {
  HTMLCanvasElement.prototype.toBlob=saveBlob;
  cb(null);
};
"""
        with device(browser,390,844,'&lens=&lens='+custom,extra=extra) as (p,room):
            expect(room.locator('canvas')).to_have_attribute('data-light','paper')
            expect(room.locator('aside[role=status]')).to_contain_text('旋律链接有误')
            button(room,'关闭提示').tap()
            button(room,'分享旋律').tap()
            expect(room.get_by_role('textbox',name='旋律链接')).to_have_value(path+'&lens=1.0.57.43.92.02354213')
            button(room,'关闭提示').tap()
            stage=room.locator('[role=button][tabindex="0"]')
            stage.tap()
            expect(room.locator('p[role=status]')).to_contain_text('声音暂不可用')
            snap(p,'fallback')
            p.evaluate('()=>{window.AudioContext=window.audioNative}')
            button(room,'重试声音').tap()
            p.wait_for_function('logBox.peak>.005')
            stage.tap()
            expect(room.locator('label[data-current=true]')).to_have_count(1)
            button(room,'做纸带').tap()
            sheet=room.get_by_role('dialog',name='纸带打样')
            expect(sheet.get_by_role('alert')).to_contain_text('生成失败')
            button(sheet,'重试').tap()
            expect(button(sheet,'下载 A4 纸谱')).to_be_enabled()
            with p.expect_download() as got:button(sheet,'下载 A4 纸谱').tap()
            assert got.value.path().read_bytes().startswith(b'%PDF')
            p.keyboard.press('Escape')
            expect(sheet).to_have_count(0)
            results['flat']=['bad lens','no WebGL','clipboard denied','audio retry','pdf retry']
    else:
        with device(browser,900,700,hdr=False) as (p,room):
            canvas=room.locator('canvas')
            expect(canvas).to_have_attribute('data-light','daylight')
            stage=room.locator('[role=button][tabindex="0"]')
            stage.press('Enter')
            snap(p,'daylight')
            canvas.evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
            expect(canvas).to_have_attribute('data-light','paper')
            stage.press('Enter')
            expect(room.locator('label[data-current]').nth(1)).to_have_attribute('data-current','true')
            snap(p,'lost')
            results['3d']=['lighting failure','context lost','next beat']
    print('Fallback',flat,flush=True)


def run():
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=args.browser,args=['--enable-unsafe-swiftshader'])
        results['browser']=browser.version
        if args.case in ('play','all'):
            play(browser,1366,850)
            play(browser,390,844)
        if args.case in ('print','all'):
            proof(browser,1366,850,custom)
            proof(browser,390,844,'1.0.0.0.60.00000000')
        if args.case in ('layout','all'):
            layouts(browser)
        if args.case in ('failure','all'):
            failures(browser,False)
        browser.close()
        if args.case in ('failure','all'):
            flat=pw.chromium.launch(channel=args.browser,args=['--disable-webgl'])
            failures(flat,True)
            flat.close()
    (out/f'{args.case}.json').write_text(json.dumps(results,indent=2,ensure_ascii=False),encoding='utf-8')


if __name__=='__main__':
    run()
