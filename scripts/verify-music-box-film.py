"""Exercise real, user-triggered player exports. Requires Playwright, PyAV, NumPy and OpenCV.

The optional production-shaped origin is completely intercepted. All site files come
from the local development server. The native share sheet and microphone are blocked.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path
from urllib.parse import urlsplit
import av
import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('base',nargs='?',default='http://127.0.0.1:49325')
parser.add_argument('--out',type=Path,default=Path('outputs/v8/exhibit/music-film'))
parser.add_argument('--case',choices=['all','desktop','mobile','webm','failure','offline','gap'],default='all')
parser.add_argument('--offline',type=Path,help='Separate file-only build of MusicBoxStudio')
parser.add_argument('--browser',choices=['chrome','msedge'],default='chrome')
parser.add_argument('--public-qr',action='store_true',help='Map the public QR origin to the local test fixture')
args=parser.parse_args()
local=args.base.rstrip('/')
assert urlsplit(local).hostname in ('127.0.0.1','localhost','::1')
origin='https://dingkang.vercel.app' if args.public_qr else local
music='/?space=play&demo=music-box&lens='
assert args.case!='offline' or args.offline
args.out.mkdir(parents=True,exist_ok=True)

# Observe lifetimes and call sites. Leave the real Web Audio, encoder and score intact.
probe=r"""
const stats=window.filmTrace={devices:0,recorders:[],audio:[],tracks:[],shared:[],urls:new Set(),started:0};
Object.defineProperty(navigator,'mediaDevices',{get(){stats.devices++;throw Error('No media devices')}});
Object.defineProperty(navigator,'canShare',{value:d=>d.files.length===1});
Object.defineProperty(navigator,'share',{value:async d=>{
 stats.shared.push([Object.keys(d),d.files[0].name,d.files[0].size]);throw new DOMException('Closed','AbortError')
}});
const create=URL.createObjectURL,revoke=URL.revokeObjectURL;
URL.createObjectURL=function(file){
 const bad=file.type==='video/mp4'&&window.mode==='broken-preview';
 const url=create.call(this,bad?new Blob(['broken'],{type:file.type}):file);
 stats.urls.add(url);return url;
};
URL.revokeObjectURL=function(url){stats.urls.delete(url);revoke.call(this,url)};
const openAudio=window.AudioContext;
window.AudioContext=class extends openAudio {
 constructor(...a){super(...a);stats.audio.push(this)}
 resume(){
  if(window.mode==='no-audio')return Promise.reject(Error('Denied'));
  if(window.mode==='loading')return new Promise(()=>{});
  return super.resume();
 }
};
const record=MediaRecorder.prototype.start;
// Repeat the missing animation frames observed at 0.47–1.05s on the hub.
// Keep the audio clock, stream capture, UI and actual encoder running.
if(window.mode==='gap'){
 const schedule=requestAnimationFrame.bind(window);
 window.requestAnimationFrame=callback=>schedule(function deliver(now){
  const seconds=(performance.now()-stats.epoch)/1000;
  if(seconds>.46&&seconds<1.05)schedule(deliver);
  else callback(now);
 });
}
MediaRecorder.prototype.start=function(...a){
 stats.epoch=performance.now();
 stats.tracks.push(...this.stream.getTracks());stats.recorders.push(this);stats.started++;
 const value=record.call(this,...a);
 if(window.mode==='interrupted')setTimeout(()=>this.stop(),120);
 return value;
};
const supports=MediaRecorder.isTypeSupported.bind(MediaRecorder);
MediaRecorder.isTypeSupported=type=>(window.mode!=='webm'||type.includes('webm'))&&supports(type);
const ctx=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(type,...args){
 if(type==='webgl2'&&window.flat)return null;
 return ctx.call(this,type,...args)
};
window.resources=()=>({
 devices:stats.devices,openAudio:stats.audio.filter(a=>a.state!=='closed').length,
 activeStreams:stats.tracks.filter(t=>t.readyState!=='ended').length,
 recording:stats.recorders.filter(rec=>rec.state!=='inactive').length,
 urls:stats.urls.size,starts:stats.started,
});
"""


def check_movie(path,lens,qr,width,reduced):
    """Read encoded samples and pixels, independent of the UI's own clock."""
    fields=lens.split('.')
    tempo=int(fields[4])
    notes=[int(n) for n in fields[-1]]
    period=60/tempo
    lead=1.2
    coda=lead+period*8
    expected_duration=coda+2.65
    samples,stamps,cues,pictures,gear,codes=[],[],[],[],[],[]
    moments=[coda+.6,coda+1.5,coda+2.35]
    with av.open(str(path)) as m:
        a,v=m.streams.audio[0],m.streams.video[0]
        codecs=(v.codec_context.name,a.codec_context.name)
        assert codecs in [('h264','aac'),('vp8','opus'),('vp9','opus')],codecs
        assert (v.width,v.height)==(width,width*16//9)
        rate=a.rate
        scale=width/720
        for frame in m.decode():
            if isinstance(frame,av.AudioFrame):
                stamps.append(frame.time)
                samples.append(frame.to_ndarray()[0])
                continue
            t=frame.time
            y=frame.to_ndarray(format='yuv420p')[:frame.height]
            if not pictures:
                assert t<.27 and y.std()>30,'Blank or late first frame'
            pictures.append(t)
            if t<coda-.05:
                # Read the eight actual enamel indicators in the encoded film.
                values=[y[int(1116*scale):int(1124*scale),int(x*scale):int((x+8)*scale)].mean()
                        for x in range(76,700,80)]
                if max(values)>205:
                    index=int(np.argmax(values))
                    if not cues or cues[-1][0]!=index:
                        cues.append((index,t))
                if .8<t<2.9:
                    gear.append(y[int(812*scale):int(934*scale):5,int(481*scale):int(657*scale):5].astype(float))
            if moments and t>=moments[0]:
                moments.pop(0)
                if qr:
                    decoded=cv2.QRCodeDetector().detectAndDecode(frame.to_ndarray(format='bgr24'))[0]
                    assert decoded==qr,(path.name,decoded,t)
                    codes.append(round(t,3))
                else:
                    # The standalone build carries tempo and notes instead of a QR tile.
                    assert y[int(776*scale):int(1000*scale),int(250*scale):int(463*scale)].mean()<160
    sound=np.concatenate(samples)
    assert not moments and abs(pictures[-1]-expected_duration)<.35,pictures[-1]
    assert len(pictures)/pictures[-1]>14,(len(pictures),pictures[-1])
    if path.stem=='gap':
        assert any(a<.6 and b>.95 and b-a>.45 for a,b in zip(pictures,pictures[1:])), 'Startup gap not reproduced'
    delta=float(np.mean(np.abs(gear-np.mean(gear,axis=0))))
    assert (delta<2.6 if reduced else delta>5),delta
    assert np.max(np.abs(sound[:rate//4]))<.012 and np.max(np.abs(sound[-rate//4:]))<.012
    assert [b for b,t in cues]==list(range(8)),cues
    freqs,attacks,delay=[],[],[]
    for i,note in enumerate(notes):
        expected=lead+i*period
        start=int((expected-stamps[0]-.135)*rate)
        chunk=sound[start:start+int(rate*.3)]
        rises=np.flatnonzero(np.abs(chunk)>.078)
        assert len(rises),('Missing attack',i)
        at=(start+int(rises[0]))/rate+stamps[0]
        attacks.append(at)
        assert abs(at-expected)<.1,(at,expected)
        window=sound[start+int(.161*rate):start+int(.282*rate)]
        pitch=int(np.argmax(np.abs(np.fft.rfft(window*np.hanning(len(window)),n=rate))))
        target=440*2**(([60,62,64,67,69,72,74,76][note]-69)/12)
        assert abs(pitch-target)<3,(i,pitch,target)
        freqs.append(pitch)
        latency=round(1000*(cues[i][1]-at))
        assert abs(latency)<=130,(i,latency)
        delay.append(latency)
    assert max(abs(np.diff(attacks)-period))<.025
    return {'file':path.name,'sha256':sha256(path.read_bytes()).hexdigest(),'bytes':path.stat().st_size,
            'lens':lens,'codecs':codecs,'rate':rate,'resolution':[width,width*16//9],
            'lastFrame':round(pictures[-1],4),'frames':len(pictures),'fps':round((len(pictures)-1)/pictures[-1],2),
            'pitchHz':freqs,'attacks':[round(t,4) for t in attacks],'lampDelayMs':delay,
            'gearChange':round(delta,2),'tailQR':qr,'qrFrames':codes}


def button(page,name):
    return page.get_by_role('button',name=name,exact=True)


def assert_score(page,lens):
    for i,pitch in enumerate(lens.split('.')[-1]):
        expect(page.get_by_role('slider',name=f'第 {i+1} 拍')).to_have_value(pitch)
    expect(page.get_by_role('slider',name='每分钟拍数')).to_have_value(lens.split('.')[4])


def verify(browser,case):
    touch=case not in ('desktop','offline','gap')
    offline=case=='offline'
    reduced=case=='webm'
    w,h=(320,640) if case=='failure' else (390,844) if touch else (1366,850)
    ctx=browser.new_context(viewport={'width':w,'height':h},is_mobile=touch,has_touch=touch,
        device_scale_factor=2 if touch else 1,service_workers='block',offline=offline,
        reduced_motion='reduce' if reduced else 'no-preference',permissions=[])
    unexpected=[]
    def route(r):
        u=r.request.url
        if u.startswith(('blob:','file:','data:')):
            r.continue_()
            return
        if offline or not u.startswith(origin+'/') or r.request.method!='GET':
            unexpected.append((r.request.method,u))
            r.abort()
            return
        # No access to the public site. Map all files to the local test page.
        path=u[len(origin):]
        if path=='/api/hub/session':
            r.fulfill(json={'authenticated':False,'userId':None})
            return
        if path.startswith('/api/'):
            unexpected.append(('api',path))
            r.abort()
            return
        response=r.fetch(url=local+path,headers={'Referer':local+'/','Origin':local},max_redirects=0)
        if response.status>=400:
            unexpected.append((response.status,u))
        r.fulfill(response=response)
    ctx.route_web_socket('**/*',lambda ws:None)
    ctx.route('**/*',route)
    ctx.add_init_script(f'window.mode={json.dumps(case)};window.flat={json.dumps(reduced)};\n'+probe)
    page=ctx.new_page()
    page.set_default_timeout(16000)
    page.on('pageerror',lambda e:unexpected.append(str(e)))
    page.on('console',lambda m:unexpected.append(m.text) if 'Content Security Policy' in m.text else None)
    dialog=page.locator('dialog[aria-label="八音盒短片"]')
    def phase(value):
        expect(dialog).to_have_attribute('data-phase',value,timeout=16000)
    def use(target):
        target.tap() if touch else target.press('Enter')
    def open_film():
        use(button(page,'录成短片'))
        expect(dialog).to_be_visible()
    def snap(label):
        page.screenshot(path=args.out/f'{case}-{label}.png',scale='css')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        if dialog.is_visible():
            assert dialog.evaluate('d=>d.scrollWidth<=d.clientWidth+1'),label
    def save(name,stem):
        with page.expect_download() as offer:
            use(dialog.get_by_role('link',name=name,exact=True))
        suggested=offer.value.suggested_filename
        assert suggested.startswith('八音盒-'+lens.split('.')[4]+'bpm.'),suggested
        dest=args.out/(stem+Path(suggested).suffix)
        offer.value.save_as(dest)
        return dest
    def released():
        expect(dialog).to_be_hidden()
        page.wait_for_timeout(140)
        after=page.evaluate('resources()')
        assert not after['devices'] and not after['activeStreams'] and not after['recording'],after
        assert after['openAudio']==baseline['openAudio'] and after['urls']==baseline['urls'],(baseline,after)
        assert_score(page,lens)
        assert page.url==address
        return after
    try:
        lens={'desktop':'1.0.57.43.92.02354213','mobile':'1.2.31.72.126.03276530','webm':'1.1.56.34.144.01234567',
              'gap':'1.2.31.72.60.53204132',
              'offline':'1.0.57.43.97.02344310','failure':'1.2.100.100.144.65430210'}[case]
        page.goto(args.offline.resolve().as_uri() if offline else origin+music+lens+'&style=cozy&indigo=502&dummy=test')
        expect(page.locator('canvas[data-light]')).to_have_attribute('data-light','paper' if reduced else 'studio',timeout=24000)
        assert_score(page,lens)
        if case=='desktop':
            use(button(page,'哼成纸谱'))
            hum=page.get_by_role('dialog',name='哼成纸谱')
            use(button(hum,'试试合成示例'))
            group=hum.get_by_role('group',name='待确认八拍')
            expect(group.get_by_role('button')).to_have_count(8)
            use(button(hum,'降一音'))
            expect(group.locator('b').nth(3)).to_have_text('A4')
            use(button(hum,'装入纸谱'))
            lens='1.0.57.43.97.02344310'
            assert_score(page,lens)
        if case=='mobile':
            use(button(page,'静音'))
            expect(button(page,'开启声音')).to_be_visible()
        snap('stage')
        baseline=page.evaluate('resources()')
        assert not baseline['starts'] and not baseline['devices'],baseline
        address=page.url
        qr='' if offline else origin+music+lens
        if case=='failure':
            result=failures(page,dialog,open_film,phase,use,save,released,snap,qr)
        else:
            open_film()
            phase('recording')
            if case=='mobile':
                expect(dialog).to_contain_text('现场静音')
            page.wait_for_timeout(1810)
            assert 0<dialog.locator('progress').evaluate('p=>p.value')<1
            snap('turn')
            phase('ready')
            video=dialog.locator('video')
            expect(video).to_have_js_property('paused',True)
            expect(video).to_have_js_property('controls',True)
            expect(video).to_have_js_property('readyState',4)
            snap('done')
            video.evaluate('v=>v.play()')
            page.wait_for_timeout(360)
            assert video.evaluate('v=>!v.paused && v.currentTime>.05')
            page.evaluate("""()=>{
                Object.defineProperty(document,'hidden',{value:true,configurable:true});
                document.dispatchEvent(new Event('visibilitychange'));
                delete document.hidden;
            }""")
            expect(video).to_have_js_property('paused',True)
            file=save('保存视频',case)
            assert file.suffix==('.webm' if reduced else '.mp4')
            use(button(dialog,'转发'))
            shared=page.evaluate('filmTrace.shared')
            assert len(shared)==1 and shared[0][0]==['files'] and shared[0][2]==file.stat().st_size,shared
            expect(dialog.get_by_role('alert')).to_have_count(0)
            if case=='mobile':
                use(button(dialog,'再录一次'))
                phase('recording')
                assert page.evaluate('resources().urls')==baseline['urls']
                use(button(dialog,'取消录制'))
            else:
                use(button(dialog,'关闭短片'))
            after=released()
            assert after['starts']==(2 if case=='mobile' else 1)
            if case=='desktop':
                expect(button(page,'录成短片')).to_be_focused()
            if case=='mobile':
                expect(button(page,'开启声音')).to_be_visible()
            result=check_movie(file,lens,qr,720 if touch else 1080,reduced)
            result.update(released=after,shareCapture=shared)
            if qr:
                page.goto(result['tailQR'])
                assert_score(page,lens)
                expect(page.locator('canvas[data-light]')).to_have_attribute('data-light','paper' if reduced else 'studio',timeout=24000)
                page.wait_for_load_state('networkidle')
        assert not unexpected,unexpected[:4]
        result.update(browser=browser.version,viewport=[w,h],source='file' if offline else 'loopback')
        (args.out/f'{case}.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
        print(case,result,flush=True)
    except Exception:
        page.screenshot(path=args.out/f'{case}-failed.png',scale='css')
        print('unexpected',unexpected[:5],flush=True)
        raise
    finally:
        ctx.close()


def failures(page,dialog,open_film,phase,use,save,released,snap,qr):
    samples={}
    for action in ('loading','cancel','hidden','exit','timeout','no-audio','interrupted','unavailable','broken-preview'):
        page.evaluate('m=>window.mode=m','loading' if action=='timeout' else action)
        if action=='unavailable':
            page.evaluate('window.savedRecorder=window.MediaRecorder;window.MediaRecorder=undefined')
        open_film()
        if action=='loading':
            phase('starting')
            page.keyboard.press('Escape')
        elif action in ('cancel','hidden','exit'):
            phase('recording')
            if action=='cancel':
                snap('small')
                use(button(dialog,'取消录制'))
            elif action=='hidden':
                page.evaluate("""()=>{
                    Object.defineProperty(document,'hidden',{value:true,configurable:true});
                    document.dispatchEvent(new Event('visibilitychange'));
                    delete document.hidden;
                }""")
            else:
                page.evaluate("dispatchEvent(new Event('pagehide'))")
        elif action=='broken-preview':
            phase('failed')
            snap('decode')
            midi=save('保存 MIDI','fallback')
            assert midi.read_bytes().startswith(b'MThd')
            page.evaluate("window.mode='retry'")
            use(button(dialog,'重新录制'))
            phase('recording')
            page.evaluate("()=>{if(!filmTrace.recorders.at(-1).mimeType.includes('webm'))throw Error('retry format')}")
            page.keyboard.press('Escape')
        else:
            phase('ready')
            expect(dialog.get_by_role('link',name='保存视频')).to_have_count(0)
            expect(dialog.locator('video')).to_have_count(0)
            card=save('保存旋律卡','fallback-'+action)
            pixels=cv2.imdecode(np.frombuffer(card.read_bytes(),np.uint8),cv2.IMREAD_COLOR)
            assert pixels.shape==(1280,720,3)
            assert cv2.QRCodeDetector().detectAndDecode(pixels)[0]==qr
            if action=='unavailable':
                expect(button(dialog,'重新录制')).to_have_count(0)
                snap('card')
                page.set_viewport_size({'width':812,'height':375})
                snap('landscape')
                page.evaluate('()=>{window.MediaRecorder=window.savedRecorder}')
            if action=='no-audio':
                page.evaluate("window.mode='retry'")
                use(button(dialog,'重新录制'))
                phase('recording')
                use(button(dialog,'取消录制'))
            else:
                use(button(dialog,'关闭短片'))
        samples[action]=released()
    return samples


if __name__=='__main__':
    cases=['desktop','mobile','webm','failure','gap']+(['offline'] if args.offline else [])
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=args.browser,args=['--use-fake-device-for-media-stream','--enable-unsafe-swiftshader'])
        for name in cases if args.case=='all' else [args.case]:
            verify(browser,name)
        browser.close()
