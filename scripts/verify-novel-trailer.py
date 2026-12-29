"""Exercise the public film editor in clean Chrome contexts. Validate the downloaded media with FFmpeg."""
import argparse
import array
import hashlib
import html
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import zipfile
from urllib.parse import urlsplit

from PIL import Image
from playwright.sync_api import expect, sync_playwright
from trusted_tab import trusted_tab

ROUTE = '/apps/novel-studio/trailer.html'
TITLES = {'whale':'九楼的鲸', 'snow':'十七秒的雪', 'scale':'木头秤'}


def probe(path, project, tools, out):
    secs = project['seconds']
    args = ['-count_packets', '-show_entries',
            'stream=codec_name,width,height,r_frame_rate,duration,sample_rate,channels,nb_read_packets,start_time:format=duration',
            '-of', 'json', str(path)]
    result = json.loads(subprocess.check_output([tools.ffprobe, '-v', 'error', *args]))
    width, height = (1280, 720) if project['format'] == 'wide' else (720, 1280)
    video, *others = result['streams']
    assert video['codec_name'] == 'h264' and video['r_frame_rate'] == '30/1'
    assert (video['width'], video['height']) == (width, height)
    assert int(video['nb_read_packets']) == 30*secs
    assert float(result['format']['duration']) == secs
    for stream in result['streams']:
        assert float(stream['duration']) == secs and float(stream['start_time']) == 0
    assert len(others) == int(project['music'])
    command = [tools.ffmpeg, '-v', 'error', '-xerror', '-nostdin', '-i', str(path)]
    if others:
        audio, = others
        assert audio['codec_name'] == 'aac' and int(audio['sample_rate']) == 48000 and audio['channels'] == 1
        assert int(audio['nb_read_packets']) >= secs*48000//1024
        samples = array.array('f', subprocess.check_output([*command,'-vn','-f','f32le','-']))
        assert secs*48000 <= len(samples) <= secs*48000+1024
        peaks = [max(map(abs,samples[i*48000:(i+1)*48000])) for i in range(secs)]
        assert min(peaks) > .01 and max(peaks) <= 1
        result['peaks'] = [round(v, 4) for v in peaks]
    # Decode all pictures to an independent buffer. Require motion in each shot.
    raw = subprocess.check_output([*command,'-an','-filter:v','scale=64:64,format=gray','-f','rawvideo','-'])
    assert len(raw) == secs*30*4096
    frames = [raw[i:i+4096] for i in range(0,len(raw),4096)]
    motion = [len(set(frames[round(a*secs*30/16):round(b*secs*30/16)])) for a,b in ((0,5),(6,9.5),(10,13),(14,16))]
    assert min(motion) > 20, motion
    result.update(motion=motion, file=path.name, sha256=hashlib.sha256(path.read_bytes()).hexdigest())
    out.with_suffix('.probe.json').write_text(json.dumps(result,indent=2,ensure_ascii=False),encoding='utf8')
    print('decoded',path.name,width,height,secs,30*secs,project['music'],motion,flush=True)


def inspect_kit(path, tools):
    with zipfile.ZipFile(path) as archive:
        assert archive.testzip() is None
        assert len(archive.namelist()) == 4
        one, = [s for s in archive.namelist() if s.endswith('.json')]
        name = one[:-5]
        assert name and not re.search(r'[/\\]|\.\.',name)
        assert sorted(archive.namelist()) == [name+'.'+e for e in ('json','mp4','png','srt')]
        project = json.loads(archive.read(one))
        cover = Image.open(io.BytesIO(archive.read(name+'.png')))
        assert cover.size == ((1920,1080) if project['format']=='wide' else (1080,1920))
        cover.verify()
        subtitles = archive.read(name+'.srt').decode('utf8').strip().split('\n\n')
        assert len(subtitles) == 4
        previous = '00:00:00,000'
        for i,cue in enumerate(subtitles):
            n,clock,text = cue.split('\n',2)
            start,end = clock.split(' --> ')
            assert int(n) == i+1 and start == previous and start < end
            previous = end
            expected = project['lines'][i] if i < 3 else (project['title']+'\n'+project['author']).rstrip()
            assert html.unescape(text) == expected
        assert previous == '00:00:'+str(project['seconds'])+',000'
        for extension in ('mp4','png','json','srt'):
            target = path.with_suffix('.'+extension)
            content = archive.read(name+'.'+extension)
            if target.is_file():
                assert content == target.read_bytes()
            else:
                target.write_bytes(content)
        probe(path.with_suffix('.mp4'), project, tools, path)
        return project


CHANNELS = ((390,844), (1440,900), (320,568), (844,390), (667,375), (768,1024), (981,710))
METER = """
window.buses=[];
const upstream=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dest,...args){
  const outbound=upstream.call(this,dest,...args),bus=this.context;
  if(dest===bus.destination && bus instanceof AudioContext){
    const meter=bus.createAnalyser();
    window.buses.push({bus,meter});
    upstream.call(this,meter);
  }
  return outbound;
};
window.peak=()=>Math.max(0,...buses.map(({bus,meter})=>{
  if(bus.state!=='running')return 0;
  const samples=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(samples);
  return Math.max(...samples.map(Math.abs));
}));
"""
PRIVATE='RUSH_7529'


class Cut:
    def __init__(self,browser,opts,size,tag,fault=None):
        self.browser,self.opts=browser,opts
        self.width,self.height=size
        self.touch=self.width<981
        self.tag=tag
        self.errors=[]
        self.requests=[]
        self.ctx=browser.new_context(viewport=dict(width=self.width,height=self.height),
            is_mobile=self.touch,has_touch=self.touch,accept_downloads=True,
            reduced_motion='reduce' if self.width in (390,667) else 'no-preference')
        self.ctx.set_default_timeout(30000)
        self.ctx.on('weberror',lambda e:self.errors.append(str(e.error)[:180]))
        self.ctx.add_init_script(METER)
        self.ctx.add_init_script('window.ran=false;'+(fault or ''))
        self.ctx.route('**/*',self.check)
        self.p=self.ctx.new_page()
        self.dialogs=[]
        self.p.on('dialog',self.dialog)

    def dialog(self,d):
        self.dialogs.append(d.type)
        d.dismiss()

    def check(self,route):
        req=route.request
        where=urlsplit(req.url)
        if where.scheme in ('file','blob','data'):
            return route.continue_()
        self.requests.append(where.path)
        if (req.method!='GET' or where.netloc!=urlsplit(self.opts.base).netloc or
            PRIVATE in req.url+str(req.headers) or req.post_data):
            self.errors.append('Request '+where.path)
            return route.abort()
        return route.continue_()

    def load(self,query=''):
        self.p.goto(self.opts.base+ROUTE+query,wait_until='domcontentloaded')
        expect(self.el('#export')).to_be_enabled(timeout=38000)
        expect(self.el('#loading')).to_be_hidden()
        assert self.p.evaluate('document.fonts.status') in ('loaded','loading')

    def el(self,selector):
        return self.p.locator(selector)

    def click(self,sel):
        target=self.el(sel)
        if self.touch:
            target.tap()
        else:
            target.click()

    def shot(self,label):
        self.p.screenshot(path=self.opts.out/(self.tag+'-'+label+'.jpg'),quality=94)

    def bounds(self):
        err=self.p.evaluate("""()=>{
          const target=document.querySelector('dialog[open]')||document.body;
          const fails=[];
          if(document.documentElement.scrollWidth>innerWidth+1)fails.push('document');
          if(target.scrollWidth>target.clientWidth+2)fails.push('scroll');
          for(const node of target.querySelectorAll('button,input:not([type=file]),a,h1,textarea,canvas#screen')){
            const b=node.getBoundingClientRect();
            if(!b.width||!b.height)continue;
            if(b.x<-.4||b.right>innerWidth+.5||node.matches('button,a')&&(b.height<43.9||
              node.scrollWidth>node.clientWidth+2)||node.matches('h1')&&b.height>34)
              fails.push([node.id||node.textContent.trim().slice(0,12),b.toJSON(),node.scrollWidth,node.clientWidth]);
          }
          return fails;
        }""")
        assert not err,err
        return True

    def save(self,ext,tag):
        with self.p.expect_download(timeout=135000) as wait:
            self.click('[data-file='+ext+']')
        dl=wait.value
        assert dl.suggested_filename.endswith('.'+ext) and not re.search(r'[/\\]|\.\.',dl.suggested_filename)
        path=self.opts.out/(tag+'.'+ext)
        dl.save_as(path)
        expect(self.el('#result')).to_be_visible()
        expect(self.el('#again')).to_have_attribute('download',dl.suggested_filename)
        return path

    def close(self):
        assert not self.errors,self.errors
        self.ctx.close()
        return dict(tag=self.tag,errors=self.errors,requests=self.requests,size=[self.width,self.height])

    def fail(self):
        self.shot('error')
        print(self.tag,self.errors,self.p.url,self.requests[-6:])
        print(self.el('body').inner_text()[-360:])
        self.ctx.close()


def layout(t):
    t.load('?book=scale&chapter=3&title=ambient')
    p=t.p
    assert urlsplit(p.url).query=='book=scale&chapter=3'
    assert t.el('#part0').input_value().startswith('她妈')
    assert 'ambient' not in p.locator('body').inner_text()
    assert t.el('#library').get_attribute('href')=='shelf.html?book=scale&chapter=3'
    assert t.el('#scrub').input_value()=='0'
    for i,mode in enumerate(('tall','wide')):
        if i:
            t.click('[data-format=wide]')
            p.evaluate('scrollTo(0,0)')
        t.bounds()
        t.shot(mode)
        for n,label in enumerate(('开场','特写','片尾')):
            item='#shots button:nth-child('+str(n+1)+')'
            t.click(item)
            expect(t.el(item)).to_have_attribute('aria-pressed','true')
            assert t.el(item).get_attribute('aria-label')=='跳至'+label
        t.click('#focus')
        t.bounds()
        expect(t.el('#editor')).to_be_hidden()
        expect(t.el('#screen')).to_be_in_viewport(ratio=.97)
        if t.touch:
            t.click('#focus')
        else:
            p.keyboard.press('Escape')
        expect(t.el('#editor')).to_be_visible()
        p.evaluate('window.scrollTo(0,document.body.scrollHeight)')
        p.wait_for_timeout(125)
        t.bounds()
        if t.touch and p.evaluate('scrollY > document.querySelector("#monitor").clientHeight*.57'):
            t.click('#to-preview')
        if i:t.shot('back')
    t.click('#open')
    t.bounds()
    t.click('#source form button')
    t.click('#export')
    t.bounds()
    t.shot('choices')
    t.click('#send form button')
    t.click('#how')
    t.bounds()


def controls(t):
    t.load('?book=snow&chapter=3')
    p=t.p
    assert t.el('#title').input_value()=='十七秒的雪'
    assert t.el('#part0').input_value()=='他每走一步，我这里的凳子就颤一下。'
    p.wait_for_timeout(195)
    assert not p.evaluate('buses.length')
    t.click('#toggle-picture')
    p.wait_for_function("peak()>.005")
    p.wait_for_function("+document.querySelector('#scrub').value>15")
    t.click('#audio')
    expect(t.el('#audio')).to_have_attribute('aria-pressed','false')
    p.wait_for_function("!peak()")
    t.click('#toggle')
    t.click('#shots button:nth-child(2)')
    t.shot('detail')
    assert t.el('#scrub').input_value()=='254'
    p.keyboard.press('ArrowRight')
    assert t.el('#scrub').input_value()=='255'
    t.click('#audio')
    t.click('#toggle')
    p.wait_for_function("peak()>.005")
    t.click('#shots button:nth-child(3)')
    p.wait_for_function("!peak()")
    t.click('[data-seconds="24"]')
    expect(t.el('#duration')).to_have_text('00:24')
    assert int(t.el('#scrub').input_value())==533
    t.el('#scrub').focus()
    p.keyboard.press('End')
    expect(t.el('#clock')).to_have_text('00:24')
    t.click('#toggle')
    p.wait_for_function("peak()>.005")
    assert int(t.el('#scrub').input_value())<150
    p.wait_for_function("peak()>.005 && +document.querySelector('#scrub').value>8 && +document.querySelector('#scrub').value<150")
    t.click('#toggle')
    t.click('button[data-book=whale]')
    expect(t.el('#title')).to_have_value('九楼的鲸')
    assert t.el('#scrub').input_value()=='0'
    t.el('#part0').fill('')
    t.click('#export')
    expect(t.el('#part0')).to_be_focused()
    expect(t.el('#send')).to_be_hidden()
    t.el('#part0').fill('字'*41)
    t.click('#export')
    expect(t.el('#why')).to_contain_text('40')
    t.el('#part0').fill('换画面，保留这行字。')
    t.click('button[data-book=scale]')
    expect(t.el('#part0')).to_have_value('换画面，保留这行字。')
    t.click('#reset')
    assert 'confirm' in t.dialogs
    expect(t.el('#part0')).to_have_value('换画面，保留这行字。')
    t.click('#open')
    t.el('#draft').fill('不同的三句话。第一句。第二句。')
    t.click('#apply')
    expect(t.el('#source')).to_be_visible()
    expect(t.el('#part0')).to_have_value('换画面，保留这行字。')



def check_movie(t,path,project):
    # A second playback surface uses Chrome's native MP4 decoder and seeks the downloaded bytes.
    p=t.ctx.new_page()
    p.set_content('<video muted playsinline controls></video><input type=file>')
    p.locator('input').set_input_files(path)
    p.evaluate("""()=>{
      const video=document.querySelector('video');
      video.src=URL.createObjectURL(document.querySelector('input').files[0]);
      return video.play();
    }""")
    p.wait_for_function('document.querySelector("video").currentTime>.08')
    video=p.locator('video')
    meta=video.evaluate("""v=>{v.pause();return [v.videoWidth,v.videoHeight,v.duration]}""")
    assert meta==([720,1280] if project['format']=='tall' else [1280,720])+[project['seconds']]
    frames=[]
    for time in (.5,project['seconds']*.55,project['seconds']-.3):
        data=video.evaluate("""(v,time)=>new Promise(resolve=>{
          const timer=setTimeout(()=>resolve(['timed out',v.currentTime]),8000);
          function shown(_,frame){
            if(Math.abs(frame.mediaTime-time)>.04){
              v.requestVideoFrameCallback(shown);
              return;
            }
            clearTimeout(timer);
            const c=document.createElement('canvas');c.width=c.height=32;
            c.getContext('2d').drawImage(v,0,0,32,32);
            resolve([frame.mediaTime,c.toDataURL()]);
          }
          v.requestVideoFrameCallback(shown);
          v.currentTime=time;
        })""",time)
        assert isinstance(data[0],(int,float)) and abs(data[0]-time)<=.04,(time,data[0])
        frames.append(data[1])
    assert len(set(frames))==3,[len(f) for f in frames]
    p.close();t.p.bring_to_front()


def kit(t):
    name='snow' if not t.touch else 'whale' if t.width==390 else 'scale'
    t.load('?book='+name)
    if name=='snow':
        t.click('[data-format=wide]')
        t.click('[data-seconds="24"]')
    elif name=='scale':
        t.click('#audio')
    t.click('#export')
    expect(t.el('[data-file=zip]')).to_be_enabled()
    t.bounds()
    if name=='whale':
        t.click('[data-file=zip]')
        t.click('#cancel')
        expect(t.el('#send [role=alert]')).to_contain_text('已取消')
        t.shot('canceled')
    path=t.save('zip',t.tag)
    project=inspect_kit(path,t.opts)
    assert project['title']==TITLES[name]
    assert project['source']==dict(book=name,chapter=1)
    assert project['music']==(name!='scale')
    t.bounds()
    t.shot('ready')
    check_movie(t,path.with_suffix('.mp4'),project)
    t.click('#send form button')
    t.click('#open')
    t.el('#file').set_input_files(path.with_suffix('.json'))
    expect(t.el('#source')).to_be_hidden()
    expect(t.el('#title')).to_have_value(TITLES[name])
    assert [t.el('#part'+str(i)).input_value() for i in range(3)]==project['lines']
    assert urlsplit(t.p.url).query=='book='+name+'&chapter=1'


def drafts(t):
    t.load('?book=scale&chapter=99&foo=ambient')
    assert urlsplit(t.p.url).query=='book=scale&chapter=1'
    t.click('#open')
    t.el('#draft').fill('  ')
    t.click('#apply')
    expect(t.el('#source [role=alert]')).to_contain_text('正文')
    def file(name,data):
        t.el('#file').set_input_files({'name':name,'mimeType':'text/plain','buffer':data})
    for name,data,issue in [
        ('bad.json',b'{"version":0}','工程'),('bad.txt',b'\xc0\xc1','UTF-8'),
        ('empty.txt',b'','空'),('big.md',b'a'*1048577,'1 MB')]:
        file(name,data)
        expect(t.el('#source [role=alert]')).to_contain_text(issue)
        expect(t.el('#title')).to_have_value('木头秤')
    raw='# 风里的潮声\n作者：'+PRIVATE+'\n海边的窗子。窗外有一棵树。谁把信藏了起来？'
    if t.touch:
        t.el('#draft').fill(raw)
        t.click('#apply')
    else:
        file('book.md',raw.encode('utf8'))
    expect(t.el('#source')).to_be_hidden()
    assert urlsplit(t.p.url).query==''
    expect(t.el('#title')).to_have_value('风里的潮声')
    expect(t.el('#author')).to_have_value(PRIVATE)
    expect(t.el('#part1')).to_have_value('窗外有一棵树。')
    assert t.el('#library').get_attribute('href')=='shelf.html'
    expect(t.el('#chapter')).to_be_hidden()
    t.click('button[data-book=whale]')
    expect(t.el('#part1')).to_have_value('窗外有一棵树。')
    assert not t.p.evaluate('window.ran')
    t.el('#part1').fill('树上的果实正在响。')
    t.el('#author').fill('海边放映室')
    assert not t.p.evaluate('Object.values({...localStorage,...sessionStorage}).join("").includes("RUSH_7529")')
    t.click('#export')
    if t.touch:
        project=inspect_kit(t.save('zip',t.tag),t.opts)
    else:
        project=json.loads(t.save('json',t.tag).read_text('utf8'))
        subs=t.save('srt',t.tag).read_text('utf8')
        assert '树上的果实正在响。' in subs and '海边放映室' in subs
    assert project['template']=='whale' and project['source'] is None
    assert project['title']=='风里的潮声' and project['lines'][1]=='树上的果实正在响。'



def unavailable(t):
    t.load('?book=whale&chapter=1')
    t.click('#export')
    video=t.tag.startswith('h264')
    alert=t.el('#send [role=alert]')
    expect(alert).to_contain_text('H.264' if video else 'AAC')
    expect(t.el('[data-file=mp4]')).to_be_disabled()
    expect(t.el('[data-file=zip]')).to_be_disabled()
    if not video:
        t.click('#silent')
        expect(t.el('#summary')).to_contain_text('静音')
        expect(t.el('[data-file=mp4]')).to_be_enabled()
        path=t.save('mp4',t.tag)
        probe(path,dict(format='tall',seconds=16,music=False),t.opts,path)
    else:
        png=t.save('png',t.tag)
        with Image.open(png) as cover:
            assert cover.size==(1080,1920)
        t.save('json',t.tag)
        assert '九楼的鲸' in t.save('srt',t.tag).read_text('utf8')
        assert not t.el('#silent').is_visible()
        expect(alert).to_contain_text('H.264')


def recovery(t):
    t.p.route('**/stories/whale.md',lambda r:r.fulfill(status=503),times=1)
    t.p.goto(t.opts.base+ROUTE)
    expect(t.el('#retry')).to_be_visible()
    expect(t.el('#export')).to_be_disabled()
    t.click('#retry')
    expect(t.el('#export')).to_be_enabled()
    expect(t.el('#title')).to_have_value('九楼的鲸')
    t.p.route('**/stories/snow.md',lambda r:r.fulfill(status=503),times=1)
    t.click('[data-book=snow]')
    expect(t.el('#notice')).to_contain_text('原内容已保留')
    expect(t.el('#title')).to_have_value('九楼的鲸')
    t.click('[data-book=snow]')
    expect(t.el('#title')).to_have_value('十七秒的雪')
    t.click('#open')
    t.el('#draft').fill('# 稿件\n一扇门。\n</textarea><img src=x onerror=ran=true>\n<script>ran=true</script>')
    t.click('#apply')
    expect(t.el('#source')).to_be_hidden()
    assert t.el('#part2').input_value()=='<script>ran=true</script>'
    assert not t.p.evaluate('window.ran')
    t.click('#export')
    sub=t.save('srt',t.tag).read_text('utf8')
    assert '&lt;script&gt;' in sub and '<img' not in sub


def background(t):
    observation=METER+"""
      window.switches=[];
      document.addEventListener('visibilitychange',e=>switches.push([e.isTrusted,document.hidden]));
      window.pos=()=>Number(document.querySelector('#scrub').value);
    """
    with trusted_tab(t.browser,t.p) as (call,read,wait,switch):
        call('Page.addScriptToEvaluateOnNewDocument',source=observation)
        call('Page.navigate',url=t.opts.base+ROUTE)
        wait("document.querySelector('#toggle')?.disabled===false")
        def tap():
            where=read("""(()=>{
              const button=document.querySelector('#toggle');button.scrollIntoView({block:'center'});
              const box=button.getBoundingClientRect();
              return {x:box.left+box.width/2,y:box.top+box.height/2};
            })()""")
            for event in ('mousePressed','mouseReleased'):
                call('Input.dispatchMouseEvent',type=event,button='left',clickCount=1,**where)
        tap()
        wait("pos()>20 && peak()>.01")
        switch(True)
        wait("document.hidden && buses[0].bus.state==='suspended'")
        before=read('pos()')
        t.p.wait_for_timeout(1110)
        assert before==read('pos()') and read('peak()')==0
        switch(False)
        wait('!document.hidden')
        t.p.wait_for_timeout(490)
        assert read('pos()')==before and read('peak()')==0
        assert read('switches')==[[True,True],[True,False]]
        tap()
        wait('pos()>'+str(before+10)+' && peak()>.005')
        print('trusted switch',read('switches'),before,read('pos()'),flush=True)



def chapter(t):
    name='snow' if t.touch else 'scale'
    chapter=5 if t.touch else 7
    t.p.goto(t.opts.base+'/apps/novel-studio/shelf.html?book='+name+'&chapter='+str(chapter)+'&extra=skip')
    expect(t.el('#trailer')).to_be_visible()
    t.shot('shelf')
    box=t.el('.bar').evaluate('b=>[b.scrollWidth-b.clientWidth, b.querySelector("h1").clientHeight, b.clientHeight]')
    assert box[0]<2 and box[1]<31,box
    for n in ('#trailer','.write','.home'):
        expect(t.el(n)).to_be_in_viewport(ratio=.96)
    text=t.el('#chapter p').first.inner_text()
    t.click('#trailer')
    expect(t.el('#export')).to_be_enabled(timeout=30000)
    assert urlsplit(t.p.url).query=='book='+name+'&chapter='+str(chapter)
    assert text.startswith(t.el('#part0').input_value().rstrip('…'))
    t.shot('from-chapter')
    t.click('#library')
    expect(t.el('#chapter p').first).to_have_text(text)
    t.click('#previous')
    expect(t.el('#trailer')).to_have_attribute('href','trailer.html?book='+name+'&chapter='+str(chapter-1))


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--base',required=True)
    cli.add_argument('--out',required=True,type=Path)
    cli.add_argument('--cases',nargs='+',default=['layout','controls'])
    cli.add_argument('--widths',type=int,nargs='+')
    cli.add_argument('--channel',default='chrome')
    cli.add_argument('--ffmpeg',default=os.getenv('FFMPEG') or shutil.which('ffmpeg'))
    cli.add_argument('--ffprobe',default=os.getenv('FFPROBE') or shutil.which('ffprobe'))
    opts=cli.parse_args()
    opts.base=opts.base.rstrip('/')
    assert re.fullmatch(r'http://127\.0\.0\.1:\d+|https://dingkang\.vercel\.app',opts.base)
    opts.out.mkdir(parents=True,exist_ok=True)
    receipts=[]
    cases={
        'chapter':(chapter,CHANNELS+((660,400),(810,600)),None),
        'h264':(unavailable,CHANNELS[:1],'window.VideoEncoder=undefined;'),
        'aac':(unavailable,CHANNELS[1:2],'window.AudioEncoder=undefined;'),
        'recovery':(recovery,CHANNELS[:1],None),
        'background':(background,CHANNELS[1:2],None),
        'kit':(kit,CHANNELS[:3],None),
        'drafts':(drafts,CHANNELS[:2],None),
        'layout':(layout,CHANNELS,None),
        'controls':(controls,CHANNELS[:2],None),
    }
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=opts.channel,args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        print(opts.base,opts.channel,browser.version,flush=True)
        for case in opts.cases:
            action,sizes,fault=cases[case]
            for size in sizes:
                if opts.widths and size[0] not in opts.widths:continue
                t=Cut(browser,opts,size,case+'-'+str(size[0]),fault)
                try:
                    action(t);result=t.close()
                except Exception:
                    t.fail()
                    raise
                receipts.append(result)
                (opts.out/'results.json').write_text(json.dumps(receipts,ensure_ascii=False,indent=2),encoding='utf8')
                print('PASS',result['tag'],flush=True)
        assert receipts
        browser.close()


if __name__=='__main__':
    main()
