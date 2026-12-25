"""Exercise the released files on a local, offline Chrome profile without an app account."""
import io
import json
import struct
import sys
import wave
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'outputs/v8/rescue-mobile'
QA = OUT/'evidence'
QA.mkdir(exist_ok=True)
WIN = [(7,8,105),(0,17,285),(3,30,465),(21,35,525),(24,43,630)]
LOSS = [(7,7,90),(12,13,165),(5,18,225),(10,21,255),(10,26,315),
        (15,29,345),(20,32,375),(27,35,405),(4,38,435)]

def check_packages():
    results = {}
    with zipfile.ZipFile(OUT/'Starfall-Mobile.zip') as archive:
        assert set(archive.namelist()) == {'README.md','index.html','douyin.zip','kuaishou.zip'}
        for name in archive.namelist():
            original = (OUT/name).read_bytes()
            assert archive.read(name) == original
            if not name.endswith('.zip'):
                continue
            platform = name.split('.')[0]
            with zipfile.ZipFile(io.BytesIO(original)) as package:
                total = sum(f.file_size for f in package.infolist())
                assert total<6000000
                assert set(package.namelist()) == {p.relative_to(OUT/platform).as_posix()
                                                   for p in (OUT/platform).rglob('*') if p.is_file()}
                sounds = 0
                for item in package.namelist():
                    data = package.read(item)
                    assert data == (OUT/platform/item).read_bytes()
                    if item.endswith('.wav'):
                        with wave.open(io.BytesIO(data),'rb') as audio:
                            assert (audio.getframerate(),audio.getnchannels(),audio.getsampwidth())==(24000,1,2)
                            samples = memoryview(audio.readframes(audio.getnframes())).cast('h')
                            assert 1700<max(samples)<32767 and min(samples)<-1700
                            sounds += 1
                assert sounds == 35
                results[platform]=dict(bytes=total,files=len(package.namelist()),wav=sounds)
    return results

def run(browser, kind, w,h, path='win', keyboard=False):
    broken = path=='broken'
    offline = kind=='offline'
    seed = 1 if path=='loss' else 3
    tag = f'{kind}-{w}-{path}'
    print('Running',tag,flush=True)
    context = browser.new_context(offline=True, has_touch=True, is_mobile=not keyboard,
        viewport={'width':w,'height':h},device_scale_factor=2 if w<500 else 1,
        reduced_motion='reduce' if broken or keyboard else 'no-preference')
    p=context.new_page()
    p.set_default_timeout(3500)
    p.set_default_navigation_timeout(6000)
    errors=[]
    def error(msg):
        print(tag,str(msg)[:200],flush=True)
        errors.append(str(msg)[:200])
    p.on('pageerror',error)
    p.on('request',lambda r: error(r.url) if r.url.startswith(('http:', 'https:')) else None)
    p.add_init_script('window.checkSeed='+str(seed)+';window.checkKind='+json.dumps(kind)+
                      ';window.checkBroken='+json.dumps(broken)+';'+(HERE/'observe.js').read_text('utf8'))
    if offline:
        page=OUT/'index.html'
    else:
        page=QA/(kind+'.html')
        page.write_text('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
            f'<base href="../{kind}/"><style>body{{margin:0}}canvas{{width:100vw;height:100vh;display:block;touch-action:none}}</style>'+
            '<canvas></canvas><script>'+(HERE/'harness.js').read_text('utf8')+'</script><script src="game.js"></script>',encoding='utf8')
    p.goto(page.as_uri())
    cdp=context.new_cdp_session(p)
    def snap(s):
        p.screenshot(path=QA/f'{tag}-{s}.png',scale='css')
    def get(expr):
        return p.evaluate('()=>('+expr+')')
    def wait(expr,timeout=3500):
        p.wait_for_function('()=>('+expr+')',timeout=timeout)
    def titles():
        return ''.join(get('report.labels.map(b=>b.text)'))
    def expect(text):
        try:
            wait('report.labels.map(b=>b.text).join("").includes('+json.dumps(text)+')')
        except Exception:
            snap('failed')
            print('Expected', text, titles())
            raise
    def pos(x,y):
        b=get('report.board')
        return (b['x']+x*b['unit'],b['y']+y*b['unit'])
    def cell(i):
        return pos(45+(i%6)*54,108+(i//6)*54)
    def touch(kind,*points):
        cdp.send('Input.dispatchTouchEvent',{'type':'touch'+kind,
          'touchPoints':[{'id':i+1,'x':x,'y':y} for i,(x,y) in enumerate(points)]})
    def tap(pt):
        touch('Start',pt);touch('End')
    def button(text):
        expect(text)
        point=get('report.labels.find(b=>b.text==='+json.dumps(text)+')')
        assert 0<point['x']<w and 0<point['y']<h,point
        tap((point['x'],point['y']))
    def hold(i):
        touch('Start',cell(i))
        expect('移开取消')
    def race(friend=False):
        cards=[]
        for j,(i,n,score) in enumerate(WIN):
            if j==1:
                if keyboard: p.keyboard.press('1')
                else: tap(pos(54,34))
                expect('点金圈')
            if not broken:
                wait('report.cards.length>=40')
                cards.append(get('report.cards.slice(4,40)'))
            if keyboard:
                p.keyboard.press('Space' if j in [0,2] else 'Enter')
            elif j in [0,2]:
                hold(i)
                if not j and not friend:
                    expect('松手救 8 只')
                    snap('armed')
                touch('End')
            else:
                tap(cell(i))
            expect(f'{score} 分')
            expect(f'营救 {n}/40')
            if j<4:expect(f'剩 {8-j} 步')
        expect('挑战成功')
        return cards
    def background():
        if offline: p.evaluate("dispatchEvent(new Event('blur'))")
        else: p.evaluate('hooks.hide()')
        frames=get('report.frames')
        p.wait_for_timeout(150)
        assert get('report.frames')==frames
        if offline: p.evaluate("dispatchEvent(new Event('focus'))")
        else:
            assert get('live()')==0
            p.evaluate('hooks.show()')
    try:
        expect('营救 0/40')
        if not broken:wait('report.cards.length===40')
        snap('start')
        if path=='loss':
            for i,n,s in LOSS:
                tap(cell(i))
                expect(f'营救 {n}/40');expect(f'{s} 分')
            expect('本局结束')
            button('好友同盘')
            expect('好友 435 分')
            snap('after-loss')
        elif path=='drag':
            hold(7);touch('Move',cell(8));touch('End');expect('营救 0/40')
            touch('Start',cell(7));touch('Cancel');expect('剩 9 步')
            touch('Start',cell(7));touch('Start',cell(7),cell(8));touch('End');expect('剩 9 步')
            hold(7);background();touch('End')
            expect('暂停中')
            button('继续游戏')
            expect('剩 9 步')
            button('静音')
            expect('开声音')
            if not offline:assert get('live()')==0
            touch('Start',cell(7))
            for i in (8,14,13,7):touch('Move',cell(i))
            expect('围圈成功')
            snap('circle')
            touch('End')
            expect('营救 11/40');expect('210 分');expect('剩 8 步')
            button('开声音')
            if not offline:
                wait("live()>0")
            button('暂停')
            button('重新开始')
            expect('营救 0/40')
            tap(cell(7))
            expect('45 分')
        else:
            cards=race()
            snap('island')
            for x,y,word in [(261,172,'温石'),(104,284,'海螺'),(254,280,'果子'),(82,161,'书签')]:
                tap(pos(x,y))
                expect(word)
            if broken:
                expect('无音频')
                assert not get('report.cards')
            else:
                if offline:
                    wait('report.notes>0')
                    button('保存')
                    p.locator('dialog[open]').wait_for()
                    wait("document.querySelector('dialog img').naturalWidth===1080")
                    snap('card')
                    for name,ext in [('picture','png'),('music','wav')]:
                        with p.expect_download() as transfer:p.locator('#'+name).click()
                        file=QA/f'{tag}.{ext}'
                        transfer.value.save_as(file)
                        if ext=='png':
                            assert struct.unpack('>II',file.read_bytes()[16:24])==(1080,1440)
                        else:
                            with wave.open(str(file),'rb') as track:
                                assert track.getnchannels()==2 and track.getframerate()==24000
                                assert 7<track.getnframes()/track.getframerate()<9
                    p.locator('dialog button').click()
                button('听岛歌')
                expect('停止岛歌')
                if offline: wait('report.mixes.some(b=>b[0]>7 && b[1]===2 && b[2]===24000)')
                else:
                    wait("report.sounds.some(s=>s.file==='isles.wav') && report.sounds.some(s=>s.file==='p03.wav')")
                snap('song')
                if (kind=='douyin' and w==390) or keyboard:
                    wait('report.labels.some(v=>v.text==="听岛歌")',11000)
                    if not offline:
                        files=get('report.sounds.map(s=>s.file)')
                        assert 'end.wav' in files and 'p0r.wav' in files
                else:
                    background()
                    expect('听岛歌')
            if not broken:
                button('好友同盘')
                expect('好友 630 分')
                assert race(True)==cards
                expect('同分')
                snap('same')
            button('换一局')
            expect('营救 0/40')
            assert '好友' not in titles()
        assert not errors, errors
        assert get('report.events')==[]
        assert get('localStorage.length + sessionStorage.length')==0
        out=get('({frames:report.frames,notes:report.notes,tracks:report.sounds.map(s=>s.file),mixed:report.mixes,head:report.labels.slice(0,5).map(s=>s.text)})')
        return {tag:out}
    finally:
        context.close()

if __name__=='__main__':
    cases=[(kind,390,844,'win') for kind in ('offline','douyin','kuaishou')]
    cases+=[(kind,320,568,'drag') for kind in ('douyin','kuaishou','offline')]
    cases+=[(kind,320,640,'broken') for kind in ('douyin','kuaishou','offline')]
    cases+=[(kind,390,720,'loss') for kind in ('douyin','kuaishou','offline')]
    cases+=[('offline',844,390,'drag'),('offline',1440,900,'win',True)]
    result={'packages':check_packages()}
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True)
        result['chrome']=browser.version
        for case in cases:
            if len(sys.argv)>1 and case[0]+'-'+str(case[1]) not in sys.argv[1:]:continue
            result.update(run(browser,*case))
        browser.close()
    name='report' if len(sys.argv)==1 else 'partial'
    (QA/(name+'.json')).write_text(json.dumps(result,indent=2,ensure_ascii=False),encoding='utf8')
    print('Pass',list(result))
