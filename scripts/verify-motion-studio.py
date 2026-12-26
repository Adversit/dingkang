"""Verify editing, export and interruption through the same public UI used by guests."""
from argparse import ArgumentParser
from pathlib import Path
import hashlib
import json
import time
from PIL import Image
from playwright.sync_api import sync_playwright, expect

parser = ArgumentParser()
parser.add_argument('base')
parser.add_argument('--out', type=Path, required=True)
parser.add_argument('--widths', nargs='+', type=int, default=[390,1440])
parser.add_argument('--format', nargs='*', default=['png','gif','video'])
parser.add_argument('--channel', default='chrome')
args = parser.parse_args()
out = args.out
out.mkdir(parents=True, exist_ok=True)
records = []


def check(browser, w):
    theme = {320:'classic',390:'night-harbor',375:'cozy',1440:'kinetic'}[w]
    ctx = browser.new_context(viewport={'width':w,'height':900 if w>600 else 844},
                              has_touch=w<600, is_mobile=w<600, accept_downloads=True)
    p = ctx.new_page()
    p.set_default_timeout(30000)
    errors = []
    p.on('pageerror', lambda err: errors.append(str(err)[:200]))
    p.on('console', lambda msg: print('console',msg.text[:180]) if msg.type=='error' else None)
    p.goto(args.base.rstrip('/')+'/?style='+theme+'&space=play#motion-studio',wait_until='domcontentloaded',timeout=90000)
    s = p.locator('#motion-studio')
    s.wait_for()
    canvas = s.locator('canvas')
    expect(canvas).to_be_visible(timeout=25000)
    s.scroll_into_view_if_needed()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert s.evaluate('node=>node.scrollWidth<=node.clientWidth+2')
    def btn(label):
        return s.get_by_role('button', name=label,exact=True)
    def click(label):
        control=btn(label)
        control.tap() if w<600 else control.click()
    def shot(label):
        s.screenshot(path=str(out/(str(w)+'-'+label+'.jpg')),quality=90)
    def download(label,stem):
        start=time.monotonic()
        with p.expect_download(timeout=140000) as dl:
            click(label)
        item=dl.value
        assert item.failure() is None
        dest=out/(str(w)+'-'+stem+Path(item.suggested_filename).suffix)
        item.save_as(dest)
        print(dest,dest.stat().st_size,'bytes',round(time.monotonic()-start,2),'s',flush=True)
        return dest
    shot('start')
    click('播放短片')
    expect(btn('暂停短片')).to_be_visible()
    p.wait_for_timeout(480)
    click('暂停短片')
    t=float(s.locator('input[type=range]').input_value())
    assert 0<t<8,t
    old=s.get_by_label('片名', exact=True)
    old.fill('山风正好')
    expect(s.locator('input[type=range]')).to_have_value('8')
    if w<600:
        click('一封信入港')
        expect(canvas).to_be_visible()
        click('竖屏 9∶16')
        expect(canvas).to_have_attribute('height','960')
        old.fill('等风来')
    s.get_by_label('落款', exact=True).fill('远山工作室')
    click('湖蓝')
    click('换细节')
    expect(s.locator('output')).to_have_text('8.0 / 8 秒')
    shot('custom')
    draft=download('保存草稿','draft')
    data=json.loads(draft.read_text('utf8'))['clip']
    assert data['title']==('等风来' if w<600 else '山风正好')
    assert data['accent']=='#47c7ea' and data['portrait']==(w<600)
    old.fill('留在这里')
    upload=s.locator('input[type=file]')
    upload.set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"clip":{}}'})
    expect(s.get_by_text('这份草稿的格式或版本不匹配。')).to_be_visible()
    expect(old).to_have_value('留在这里')
    upload.set_input_files(draft)
    expect(old).to_have_value(data['title'])
    click('撤销打开')
    expect(old).to_have_value('留在这里')
    upload.set_input_files(draft)
    expect(old).to_have_value(data['title'])
    s.locator('summary').click()
    prompt=s.locator('textarea').input_value()
    assert '远山工作室' in prompt and data['title'] in prompt
    assert s.locator('details a').count()>=1
    s.locator('summary').click()
    record={'width':w,'theme':theme,'playhead':t,'files':{}}
    if 'gif' in args.format:
        click('GIF')
        click('取消')
        expect(btn('GIF')).to_be_enabled()
    for name,label in [('png','静帧'),('gif','GIF'),('video','导出短片')]:
        if name not in args.format:continue
        f=download(label,name)
        meta={'bytes':f.stat().st_size,'sha256':hashlib.sha256(f.read_bytes()).hexdigest()}
        if name in ('png','gif'):
            with Image.open(f) as im:
                meta.update(size=im.size,frames=im.n_frames)
                if name=='png':assert im.size==((720,1280) if w<600 else (1280,720))
                else:
                    frames=[];duration=0
                    for n in range(im.n_frames):
                        im.seek(n)
                        frames.append(hashlib.sha256(im.convert('RGB').tobytes()).hexdigest())
                        duration+=im.info.get('duration',0)
                    assert duration==8000 and len(set(frames))>36,(duration,len(set(frames)))
                    meta.update(ms=duration,different=len(set(frames)))
        else:
            file_input=p.evaluate_handle("""()=>{const el=document.createElement('input');el.type='file';return el}""")
            file_input.as_element().set_input_files(f)
            info=file_input.evaluate("""async el=>{
              const v=document.createElement('video');
              const source=URL.createObjectURL(el.files[0]);
              v.muted=true;v.src=source;
              try{
                await new Promise((yes,no)=>{v.onloadeddata=yes;v.onerror=()=>no(Error('decode failed'))});
                const duration=v.duration;
                const c=document.createElement('canvas');c.width=32;c.height=18;
                const ctx=c.getContext('2d',{willReadFrequently:true});
                const frames=[];
                for(const t of [.01,3.9,7.8]){
                  await new Promise(r=>{v.onseeked=r;v.currentTime=t});
                  ctx.drawImage(v,0,0,32,18);
                  frames.push(ctx.getImageData(0,0,32,18).data.reduce((a,b)=>a+b,0));
                }
                return [v.videoWidth,v.videoHeight,duration,frames]
              } finally {URL.revokeObjectURL(source)}
            }""")
            assert info[:2]==([720,1280] if w<600 else [1280,720]),info
            assert len(set(info[3]))==3,info
            if info[2] is not None:assert abs(info[2]-8)<.4,info
            meta.update(decode=info)
        record['files'][name]=meta
    assert not errors,errors
    print(record,flush=True)
    records.append(record)
    (out/'checked.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),'utf8')
    ctx.close()


with sync_playwright() as pw:
    browser=pw.chromium.launch(channel=args.channel,args=['--enable-unsafe-swiftshader'])
    for width in args.widths:check(browser,width)
    browser.close()
