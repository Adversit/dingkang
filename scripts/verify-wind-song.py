"""Play through the public controls. No account, save fixture or score injection."""
import argparse
import hashlib
import json
import re
import struct
import time
import traceback
import wave
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import expect,sync_playwright

APP='xilizhuang-koutou'
SIZES={320:568,375:812,390:844,430:900,568:320,768:1024,844:390,1280:720,1440:900}
AUDIO="""
window.renders=[];window.buffers=[];
const start=AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(...args){
 const b=this.buffer;
 if(b&&b.length===384000&&b.sampleRate===48000){
   const a=b.getChannelData(0);let high=0,energy=0;
   for(const x of a){high=Math.max(Math.abs(x),high);energy+=x*x}
   window.renders.push([+high.toFixed(3),+(energy/a.length).toFixed(5),this.context.state]);
   window.buffers.push(this.context);
 }
 return start.apply(this,args)
}
"""

def exercise(b,args,width):
    touch=width<1000
    h=SIZES[width]
    ctx=b.new_context(viewport={'width':width,'height':h},is_mobile=touch,has_touch=touch,
        locale='zh-CN',accept_downloads=True,service_workers='block',reduced_motion='no-preference' if args.motion or args.cruise else 'reduce')
    page=ctx.new_page()
    page.set_default_timeout(19000)
    report={'width':width,'height':h,'browser':b.version,'errors':[],'downloads':[],'passed':False}
    page.on('pageerror',lambda err:report['errors'].append(str(err)[:140]))
    page.on('download',lambda down:report['downloads'].append(down.suggested_filename))
    if args.flat:
        page.add_init_script("""const orig=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(kind,...rest){
            return kind.startsWith('webgl')?null:orig.call(this,kind,...rest)
          }""")
    if args.no_codec:
        page.add_init_script("Object.defineProperty(window,'VideoEncoder',{value:undefined})")
    page.add_init_script(AUDIO)
    hit=lambda el:el.tap() if touch else el.click()
    path=lambda filename:args.out/(str(width)+'-'+filename)
    def shot(name):
        page.screenshot(path=path(name+'.jpg'),quality=92,animations='disabled')
    def status(step):
        report['step']=step
        print(width,step,flush=True)
    try:
        status('open')
        if args.offline:
            ctx.set_offline(True)
            page.goto(args.offline.resolve().as_uri(),wait_until='domcontentloaded')
            hit(page.locator('[data-start=kite]'))
            root=page
        elif args.standalone:
            page.goto(args.base+'/apps/'+APP+'/index.html?map=kite',wait_until='domcontentloaded',timeout=47000)
            root=page
        else:
            page.goto(args.base+'/?app='+APP+'&map=kite',wait_until='domcontentloaded',timeout=49000)
            root=page.frame_locator('iframe[data-module="'+APP+'"]')
        table=root.locator('.cr-table')
        key=lambda name:table.locator('[data-cr="'+name+'"]').first
        ui=table.locator('dialog.cr-wind')
        btn=lambda name:ui.locator('[data-wind="'+name+'"]')
        note=lambda n:ui.locator('[data-note="'+str(n)+'"]')
        voice=lambda i:ui.locator('[data-voice="'+str(i)+'"]')
        sound=lambda:table.evaluate('e=>e.ownerDocument.defaultView.renders')
        expect(key('sample-song')).to_be_enabled(timeout=48000)
        expect(table.locator('.cr-busy[hidden]')).to_have_count(1,timeout=48000)
        def fit(part):
            result=part.evaluate("""el=>({x:el.scrollWidth-el.clientWidth,scroll:el.scrollHeight-el.clientHeight,
              overlap:[...el.querySelectorAll('button')].filter(b=>b.getClientRects().length&&b.scrollWidth>b.clientWidth+2).map(b=>b.textContent)})""")
            assert result['x']<=1 and not result['overlap'],result
            return result
        def save(name,file):
            with page.expect_download(timeout=90000) as ready: hit(btn(name))
            obj=ready.value
            assert obj.suggested_filename.endswith(Path(file).suffix),obj.suggested_filename
            obj.save_as(path(file))
            return path(file).read_bytes()
        def wav(file):
            data=save('wav',file)
            with wave.open(str(path(file)),'rb') as f:
                assert (f.getnchannels(),f.getsampwidth(),f.getframerate(),f.getnframes())==(1,2,48000,384000)
                samples=struct.unpack('<384000h',f.readframes(384000))
                assert 29400<max(map(abs,samples))<30100
            return hashlib.sha256(data).hexdigest()
        report['start']=fit(table.locator('.cr-choose'))
        shot('start')
        status('demo')
        hit(key('sample-song'))
        expect(ui).to_be_visible()
        expect(btn('play')).to_have_text('暂停')
        expect(btn('movie')).to_have_text('保存短片')
        expect(ui.locator('[data-note]')).to_have_count(20)
        report['layout']=fit(ui)
        shot('sample')
        hit(btn('play'))
        expect(btn('play')).to_have_text('继续')
        paused=ui.locator('progress').evaluate('el=>el.value')
        page.wait_for_timeout(150)
        assert ui.locator('progress').evaluate('el=>el.value')==paused
        hit(btn('play'))
        expect(btn('play')).to_have_text('暂停')
        if args.motion or args.cruise:
            progress=ui.locator('canvas')
            first=progress.evaluate('el=>el.toDataURL().slice(-2200)')
            page.wait_for_timeout(360)
            assert first!=progress.evaluate('el=>el.toDataURL().slice(-2200)')
            shot('moving')
        if args.no_codec:
            expect(btn('movie')).to_be_disabled()
            expect(ui.locator('.wind-message')).to_contain_text('配乐')
        report['sample']=wav('sample.wav')
        if touch:hit(btn('close'))
        else:page.keyboard.press('Escape')
        expect(ui).to_have_count(0)
        assert key('sample-song').evaluate('e=>e.ownerDocument.activeElement===e')
        assert table.evaluate('async el=>{const a=el.ownerDocument.defaultView.buffers;return a.length&&a.every(c=>c.state==="closed")}')
        if not args.motion:
            for players in ([1,2] if args.duo else [1]):
                status('fly-'+str(players))
                hit(key('solo' if players==1 else 'duo'))
                start=time.monotonic()
                for i in range(20):
                    cue=table.locator('.cr-live span')
                    arrows=re.findall(r'[蓝红] ([左中右])',cue.inner_text())
                    assert len(arrows)==players
                    for n,lane in enumerate(arrows):
                        direction='左中右'.index(lane)-1
                        act=table.locator(f'[data-pilot="{n}"] [data-lane="{direction}"]')
                        hit(act)
                        expect(act).to_have_attribute('aria-pressed','true')
                    if args.cruise:
                        if i in (2,13):shot('over-town-'+str(i))
                    else:hit(key('toggle'))
                    expect(table.locator('.cr-live b')).to_contain_text(f'· {i+1}/20',timeout=19000)
                if not args.cruise:hit(key('toggle'))
                score=table.locator('.cr-result')
                expect(score).to_be_visible(timeout=15000)
                if args.cruise:
                    report['flightSeconds']=round(time.monotonic()-start,3)
                    assert report['flightSeconds']>=55
                    print('Realtime',report['flightSeconds'],flush=True)
                expect(score.locator('strong')).to_have_text('3490 分')
                expect(score.locator('.cr-seals em')).to_have_count(4)
                report['result']=fit(score)
                shot('finish-'+str(players))
                hit(key('my-song'))
                expect(btn('play')).to_have_text('暂停')
                expect(ui.locator('header span')).to_have_text('独奏' if players==1 else '合奏')
                status('edit-'+str(players))
                if args.cruise:
                    expect(ui.locator('.wind-message')).to_contain_text('曲终',timeout=16000)
                    assert ui.locator('progress').evaluate('el=>el.value')==8
                else:hit(btn('play'))
                report['flown'+str(players)]=wav('flown'+str(players)+'.wav')
                assert report['sample']!=report['flown'+str(players)]
                if players==2:assert report['flown1']==report['flown2']
                hit(voice(1))
                expect(note(0)).to_have_attribute('data-tone','0')
                if touch:hit(note(0))
                else:note(0).press('Enter')
                expect(note(0)).to_have_attribute('data-tone','1')
                hit(voice(0))
                expect(note(0)).to_have_attribute('data-tone','0')
                hit(note(9))
                hit(voice(1))
                shot('red')
                report['edit']=wav('edit.wav')
                assert report['edit']!=report['flown'+str(players)]
                hit(btn('close'))
                expect(ui).to_have_count(0)
                expect(score.locator('strong')).to_have_text('3490 分')
                hit(key('my-song'))
                expect(btn('play')).to_have_text('暂停')
                hit(voice(1))
                expect(note(0)).to_have_attribute('data-tone','1')
                if args.video and players==1:
                    status('cancel')
                    expect(btn('movie')).to_be_enabled()
                    count=len(report['downloads'])
                    hit(btn('movie'))
                    expect(btn('movie')).to_have_text('取消生成')
                    expect(btn('wav')).to_be_disabled()
                    hit(btn('movie'))
                    expect(ui.locator('.wind-message')).to_contain_text('已取消')
                    assert len(report['downloads'])==count
                    status('movie')
                    data=save('movie','flight.mp4')
                    assert b'ftyp' in data[:28] and b'avc1' in data and b'mp4a' in data
                    report['bytes']=len(data)
                    shot('saved')
                hit(btn('restore'))
                expect(note(0)).to_have_attribute('data-tone','0')
                assert wav('restored.wav')==report['flown'+str(players)]
                hit(btn('close'))
                expect(ui).to_have_count(0)
                assert key('my-song').evaluate('el=>el.ownerDocument.activeElement===el')
                expect(score.locator('strong')).to_have_text('3490 分')
                if args.duo and players==1:hit(key('kite'))
            hit(key('challenge'))
            expect(table.locator('.cr-awards span')).to_have_text('1 / 8 枚印')
            hit(table.locator('.cr-games [data-cr=close]'))
        report['audio']=sound()
        assert all(abs(a-.91)<.005 and e>.006 and state=='running' for a,e,state in report['audio']),report['audio']
        hit(key('sandbox'))
        expect(table).to_have_attribute('data-mode','sandbox')
        assert not report['errors'],report['errors']
        report['passed']=True
        print('PASS',width,report['layout'],flush=True)
    except Exception as exc:
        report['failure']=str(exc)[:850]
        traceback.print_exc(limit=3)
        shot('failure')
    finally:
        path('record.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
        ctx.close()
    return report['passed']

if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('--base',default='http://127.0.0.1:49411')
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--widths',type=int,nargs='+',default=[390,1440])
    p.add_argument('--offline',type=Path)
    for k in ['video','duo','flat','no-codec','motion','cruise','standalone']:
        p.add_argument('--'+k,action='store_true')
    args=p.parse_args()
    assert urlsplit(args.base).hostname in ['127.0.0.1','localhost','dingkang.vercel.app']
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
        passed=[exercise(b,args,w) for w in args.widths]
        b.close()
    assert all(passed)
