"""Guest game checks in Chrome, with a Web Audio level tap.

From the repository root, run the full P1 suite (including the hub scripts):
    python -X utf8 tests/arcade-browser.py http://127.0.0.1:5173 p1
Or supply one or more scene groups: hall short trilogy history practice webgl lifecycle.
"""
import itertools
from pathlib import Path
import re
import struct
import subprocess
import sys
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:5173'
OUT = Path('outputs/v7/arcade') / (urlsplit(BASE).hostname or 'local')
OUT.mkdir(parents=True, exist_ok=True)
NAMES = ['mistbound-letters', 'starfall-creature-isles', 'pocket-arcade-ten']
SHAPES = [
    [(225, 160), (704, 155), (730, 460), (244, 469)],
    [(142, 315), (420, 125), (822, 286), (488, 508)],
    [(732, 465), (482, 148), (231, 456), (482, 371)],
]
ROUTES = [
    [(60, 350), (120, 350), (120, 130), (300, 130), (300, 70)],
    [(300, 70), (300, 130), (60, 130), (60, 70)],
    [(60, 70), (120, 70), (120, 290), (300, 290), (300, 350)],
]

# Leave the actual destination and oscillator implementation in place. Fan out
# a second, silent connection to an analyser on each game's Web Audio output.
METER = """
(() => {
  const connect = AudioNode.prototype.connect;
  const probes = new Map();
  AudioNode.prototype.connect = function(target, ...rest) {
    const connected = connect.call(this, target, ...rest);
    if (target === this.context.destination) {
      if (!probes.has(this.context)) probes.set(this.context, this.context.createAnalyser());
      connect.call(this, probes.get(this.context));
    }
    return connected;
  };
  window.gameLevels = () => Array.from(probes, ([ctx, probe]) => {
    const samples = new Float32Array(probe.fftSize);
    probe.getFloatTimeDomainData(samples);
    return {state:ctx.state, peak:ctx.state==='running'?Math.max(...samples.map(Math.abs)):0};
  });
})();
"""


def page_at(browser, width, height, query, *, init='', reduce=False, block_ship=False):
    page = browser.new_page(viewport={'width':width, 'height':height}, has_touch=True,
                            reduced_motion='reduce' if reduce else 'no-preference')
    page.set_default_timeout(15000)
    page.errors, page.writes, page.hydration = [], [], []
    page.on('pageerror', lambda error:page.errors.append(str(error)[:500]))
    page.on('console', lambda msg:page.hydration.append(msg.text[:2400]) if 'hydrat' in msg.text.lower() else None)
    page.on('request', lambda r:page.writes.append(urlsplit(r.url).path)
            if r.method in ('PUT','POST','PATCH','DELETE') and '/api/' in r.url else None)
    page.add_init_script(METER)
    if init:
        page.add_init_script(init)
    if block_ship:
        page.route('**/assets/postboat/ship-medium.glb', lambda route:route.abort())
    page.goto(BASE+'/?'+query, wait_until='domcontentloaded')
    return page


def snap(page, filename):
    page.screenshot(path=OUT/(filename+'.jpg'), quality=89, full_page=False, caret='initial')


def finish(page):
    assert not page.errors, page.errors
    assert not page.writes, page.writes
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    if page.hydration:
        (OUT/'hydration.log').write_text('\n'.join(page.hydration), encoding='utf8')
    page.close()


def levels(locator):
    return locator.evaluate('e=>e.ownerDocument.defaultView.gameLevels()')


def audible(locator):
    for _ in range(16):
        probe = levels(locator)
        if any(p['peak'] > .0003 for p in probe):
            return round(max(p['peak'] for p in probe), 5)
        locator.page.wait_for_timeout(65)
    raise AssertionError(('no Web Audio output', probe))


def quiet(locator):
    locator.page.wait_for_timeout(330)
    samples = levels(locator)
    assert all(p['peak'] < .00001 for p in samples), samples


def screen(canvas, x, y, w=360, h=420):
    box = canvas.bounding_box()
    return box['x'] + box['width']*x/w, box['y'] + box['height']*y/h


def swipe(page, canvas, route):
    session = page.context.new_cdp_session(page)
    for index, pt in enumerate(route):
        x, y = screen(canvas, *pt)
        session.send('Input.dispatchTouchEvent', {
            'type':'touchMove' if index else 'touchStart',
            'touchPoints':[{'id':1,'x':x,'y':y}],
        })
    session.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    session.detach()


def button(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def save_card(page,root,name):
    with page.expect_download(timeout=11000) as pending:
        button(root,'保存纪念卡').tap()
    path=OUT/(name+'.png')
    pending.value.save_as(path)
    png=path.read_bytes()
    assert png[:8]==bytes.fromhex('89504E470D0A1A0A')
    assert struct.unpack('>II',png[16:24])==(1080,1440)
    print(name,'card',len(png),'bytes',flush=True)


def voyage(browser, width, height, *, fallback=False, reduce=False):
    page = page_at(browser, width, height, 'space=play&app='+NAMES[0], block_ship=fallback and width!=375, reduce=reduce)
    root = page.locator('[data-short-game]')
    canvas = root.locator('canvas[tabindex]')
    canvas.wait_for()
    expect(root.locator('header strong')).to_contain_text('船体 3/3')
    layer = root.locator('canvas[aria-hidden]')
    if fallback and width==375:
        assert not page.evaluate("!!document.createElement('canvas').getContext('webgl2')")
    if not fallback:
        expect(layer).to_have_attribute('data-model-ready','true',timeout=25000)
    else:
        expect(layer).to_have_attribute('data-model-ready','false',timeout=25000)
        expect(layer).to_be_hidden()
    assert not levels(canvas)
    assert root.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
    snap(page, f'boat-{width}'+('-fallback' if fallback else ''))
    if width == 390:
        swipe(page, canvas, [(60,350), (180,210), (300,70)])
        expect(root.locator('header strong')).to_contain_text('船体 2/3')
        sound = audible(canvas)
        button(root,'静音').tap()
        quiet(canvas)
        button(root,'开启声音').tap()
        audible(canvas)
        snap(page, 'boat-reef')
        for _ in range(2):
            swipe(page,canvas,[(60,350),(180,210)])
        expect(root.get_by_role('heading',name='本局结束')).to_be_visible()
        button(root,'再玩一次').tap()
        expect(root.locator('header strong')).to_contain_text('船体 3/3')
        button(root,'暂停游戏').tap()
        expect(root.get_by_role('heading',name='已暂停')).to_be_visible()
        button(root,'重新开始').tap()
    else:
        sound = None
    for index, route in enumerate(ROUTES):
        swipe(page,canvas,route)
        expect(root.locator('header strong')).to_contain_text(f'送信 {index+1}/3')
    expect(root.locator('header b')).to_have_text('390 分')
    expect(root.get_by_role('heading',name='挑战成功')).to_be_visible()
    if width==390:
        # Simulate an encoder that returns null once, then let Chrome handle the retry.
        page.evaluate("""()=>{
          const encode=HTMLCanvasElement.prototype.toBlob;
          HTMLCanvasElement.prototype.toBlob=function(cb){
            HTMLCanvasElement.prototype.toBlob=encode;
            cb(null);
          };
        }""")
        button(root,'保存纪念卡').tap()
        expect(root.get_by_text('无法生成纪念卡，请重试。')).to_be_visible()
    if width in (390,360):
        save_card(page,root,'boat-card-'+str(width))
        expect(root.get_by_text('无法生成纪念卡，请重试。')).to_have_count(0)
    button(root,'再玩一次').tap()
    expect(root.locator('header b')).to_have_text('0 分')
    finish(page)
    print('voyage',width,'model' if not fallback else ('no WebGL' if width==375 else 'no GLB'),'sound peak',sound,flush=True)


def rescue(browser,width,height):
    page=page_at(browser,width,height,'space=play&app='+NAMES[1])
    root=page.locator('[data-short-game]')
    canvas=root.locator('canvas[tabindex]')
    canvas.wait_for()
    expect(root.locator('header strong')).to_contain_text('剩 9 步')
    snap(page,f'rescue-{width}')
    swipe(page,canvas,[(99,162),(153,162),(153,216),(99,216),(99,162)])
    expect(root.locator('header strong')).to_contain_text('剩 8 步')
    assert int(root.locator('header b').inner_text().split()[0]) >= 105
    peak=audible(canvas)
    page.evaluate("window.dispatchEvent(new Event('blur'))")
    expect(root.get_by_role('heading',name='已暂停')).to_be_visible()
    quiet(canvas)
    button(root.locator('[role=status]'),'继续游戏').tap()
    expect(root.locator('header strong')).to_contain_text('剩 8 步')
    if width==390:
        for i in range(144):
            if button(root,'再玩一次').is_visible():
                break
            page.touchscreen.tap(*screen(canvas,45+(i%6)*54,108+((i//6)%6)*54))
        expect(button(root,'再玩一次')).to_be_visible()
        save_card(page,root,'rescue-card')
    finish(page)
    print('rescue',width,'sound peak',peak,flush=True)


def select_islands(page,canvas,wrong=False):
    target,*values=map(int,re.findall(r'\d+',canvas.get_attribute('aria-label')))
    values=values[-6:]
    positions=[(184,128),(184,490),(480,128),(480,490),(776,128),(776,490)]
    triple=next(combo for combo in itertools.combinations(sorted(values),3) if (sum(combo)==target)!=wrong)
    for value in triple:
        x,y=positions[values.index(value)]
        page.touchscreen.tap(*screen(canvas,x,y+128,960,876))


def load_arcade(browser,width,height,init=''):
    page=page_at(browser,width,height,'space=play&app='+NAMES[2],init=init)
    arcade=page.frame_locator('.hub-frame-wrap iframe')
    arcade.locator('#relay-start').wait_for(timeout=25000)
    return page,arcade


def trilogy(browser,width,height):
    page,a=load_arcade(browser,width,height)
    canvas=a.locator('#stage')
    page.wait_for_timeout(260)
    snap(page,f'sea-{width}')
    assert not levels(canvas)
    assert a.locator('#games [data-run]').count()==3
    a.locator('#relay-start').tap()
    expect(a.locator('#game-title')).to_have_text('数字群岛')
    assert a.locator('body').evaluate('n=>n.scrollWidth<=innerWidth+1 && n.scrollHeight<=innerHeight+1')
    sound=audible(canvas)
    snap(page,f'islands-{width}')
    if width==390:
        a.locator('#pause').tap()
        expect(a.locator('#panel-title')).to_have_text('已暂停')
        quiet(canvas)
        button(a,'继续游戏').tap()
        a.locator('#game-sound').tap()
        a.locator('#mute').tap()
        button(a,'完成').tap()
        quiet(canvas)
        a.locator('#game-sound').tap()
        a.locator('#mute').tap()
        button(a,'完成').tap()
        audible(canvas)
        select_islands(page,canvas,wrong=True)
        expect(a.locator('#panel-title')).to_have_text('这一章还差一点')
        button(a,'重试本章').tap()
        expect(a.locator('#countdown')).to_have_text('20 秒')
    select_islands(page,canvas)
    expect(a.locator('#game-title')).to_have_text('追星海湾')
    snap(page,f'bay-{width}')
    for i,points in enumerate(SHAPES):
        for j,(x,y) in enumerate(points):
            page.touchscreen.tap(*screen(canvas,x,y+128,960,876))
            if not j:
                a.locator('[data-action=pulse]').tap(timeout=2800)
            count=i*4+j+1
            if count<12:
                goal=a.locator('#goal')
                goal.evaluate("""(e,n)=>new Promise((ok,fail)=>{
                  const win=e.ownerDocument.defaultView, start=win.performance.now();
                  const check=()=>{
                    if(e.textContent.startsWith(n+' / '))return ok();
                    if(win.performance.now()-start>3200)return fail(new Error(e.textContent+' expected '+n));
                    win.requestAnimationFrame(check);
                  };
                  check();
                })""",count)
    try:
        expect(a.locator('#game-title')).to_have_text('林间风铃',timeout=3300)
    except AssertionError:
        snap(page,f'bay-problem-{width}')
        print(a.locator('body').inner_text(),flush=True)
        raise
    snap(page,f'bells-{width}')
    for i in range(12):
        a.locator('#controls [data-current=true]').tap(timeout=1800)
    expect(a.locator('#panel-title')).to_contain_text('全通')
    expect(a.locator('#song span')).to_have_count(12)
    snap(page,f'won-{width}')
    if width==390:
        with page.expect_download(timeout=11000) as pending:
            a.get_by_role('link',name='保存铃谱 · MIDI').tap()
        midi_path=OUT/'bell-score.mid'
        pending.value.save_as(midi_path)
        score=midi_path.read_bytes()
        notes=a.locator('#song span').evaluate_all('nodes=>nodes.map(n=>Number(n.dataset.note))')
        assert score[:4]==b'MThd' and score[14:18]==b'MTrk'
        assert score[34:130:8]==bytes([69,74,78][n] for n in notes)
        print('downloaded MIDI',len(score),'bytes, verified notes',notes,flush=True)
    page.wait_for_timeout(920)
    button(a,'听我的铃谱').tap()
    peak=audible(canvas)
    button(a,'返回大厅').tap()
    expect(a.locator('#record')).to_contain_text('全通 1 次')
    quiet(canvas)
    book=canvas.evaluate("n=>JSON.parse(n.ownerDocument.defaultView.localStorage.getItem('pocket-arcade-v1'))")
    assert book['trilogy']['clears']==book['trilogy']['attempts']==1
    assert 'relay' not in book
    finish(page)
    print('trilogy',width,book['trilogy'],'music peak',sound,'replay peak',peak,flush=True)


def check_picture(page):
    widths=page.evaluate("""()=>new Promise(ok=>{
      const frames=[];
      let start=performance.now();
      function read(){
        const image=document.querySelector('.cozy-picture');
        frames.push([document.documentElement.scrollWidth-innerWidth,
                     image ? image.getBoundingClientRect().right-innerWidth : 0]);
        if(performance.now()-start<1000)requestAnimationFrame(read);
        else ok(frames);
      }
      read();
    })""")
    maximum=max(x[0] for x in widths)
    print('cozy layout',len(widths),'frames, max overflow',maximum,'px',flush=True)
    assert maximum<=1, widths


def hall(browser, theme, width, height):
    page=page_at(browser,width,height,'space=play&style='+theme,init="""
      Object.defineProperty(navigator,'clipboard',{
        value:{writeText:async url=>{window.sharedURL=url;}},
      });
    """)
    block=page.locator('section[aria-label="游戏大厅"]')
    block.wait_for()
    expect(block.locator('article')).to_have_count(5)
    actual=block.locator('article[data-game]').evaluate_all("nodes=>nodes.map(n=>n.dataset.game)")
    assert set(actual)==set(NAMES+['jlu-campus','xilizhuang-koutou'])
    expect(page.locator('.theme-'+theme).first).to_be_visible()
    expect(button(block,'只看收藏')).to_be_enabled()
    if theme=='cozy':
        check_picture(page)
    block.evaluate("el=>{el.scrollIntoView({block:'start'});window.scrollBy(0,-126)}")
    page.wait_for_timeout(320)
    snap(page,f'hall-{theme}-{width}')
    hitboxes=block.locator('article').evaluate_all("""nodes=>nodes.map(node=>{
      const b=node.querySelector('b'), guide=node.querySelector('span[id]');
      const tools=node.querySelector('div').getBoundingClientRect();
      const words=guide.getBoundingClientRect();
      const intersects=words.right>tools.left&&words.left<tools.right&&words.bottom>tools.top&&words.top<tools.bottom;
      const lum=rgb=>{
        let [r,g,b]=rgb.match(/[0-9.]+/g).map(item=>{
          const c=Number(item)/255;
          return c<=.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
        });
        return .2126*r+.7152*g+.0722*b;
      };
      const css=getComputedStyle(b),background=getComputedStyle(node).backgroundColor;
      const bg=lum(css.backgroundColor.includes('rgba')?background:css.backgroundColor),fg=lum(css.color);
      return [node.dataset.game,intersects,(Math.max(bg,fg)+.05)/(Math.min(bg,fg)+.05)];
    })""")
    for key, overlap, contrast in hitboxes:
        assert not overlap and contrast>=4.5, (theme,width,key,overlap,contrast)
    if width>=1000:
        button(block,'只看收藏').press('Enter')
    else:
        button(block,'只看收藏').tap()
    expect(block.locator('article')).to_have_count(0)
    button(block,'查看全部游戏').tap()
    button(block,'收藏灯塔邮航').tap()
    button(block,'只看收藏').tap()
    expect(block.locator('article')).to_have_count(1)
    button(block,'分享灯塔邮航').tap()
    page.wait_for_function('Boolean(window.sharedURL)')
    link=urlsplit(page.evaluate('window.sharedURL'))
    query=parse_qs(link.query)
    assert query.get('app')==['mistbound-letters'] and query.get('space')==['play'], link
    assert link.netloc==urlsplit(BASE).netloc
    button(block,'显示全部').tap()
    button(block,'开始 灯塔邮航').tap()
    expect(page.locator('[data-short-game] header strong')).to_contain_text('船体 3/3')
    back=page.locator('.hub-game-back')
    back_box=back.bounding_box()
    board=page.locator('[data-short-game] canvas[tabindex]').bounding_box()
    assert min(back_box['height'],back_box['width'])>=44,back_box
    assert back_box['y']+back_box['height']<=board['y'], (theme,back_box,board)
    expect(page.locator('.hub-shell')).to_have_attribute('data-theme',theme)
    expect(page.locator('[data-short-game] canvas[aria-hidden]')).to_have_attribute('data-model-ready','true',timeout=25000)
    snap(page,f'frame-{theme}-{width}')
    back.tap()
    expect(block.get_by_text('最近玩过')).to_be_visible()
    if theme=='cozy':
        check_picture(page)
    assert not page.hydration, page.hydration
    finish(page)
    print('hall',theme,width,'favorite + preview URL + recent OK',flush=True)


def archive(browser):
    page,a=load_arcade(browser,390,844)
    expect(a.locator('#history-open')).to_be_hidden()
    await_setup="""async (canvas)=>{
      const w=canvas.ownerDocument.defaultView;
      const {freshProfile,SAVE_KEY}=await import('/apps/pocket-arcade-ten/rogue/data.mjs');
      const {Expedition}=await import('/apps/pocket-arcade-ten/rogue/engine.mjs');
      const profile=freshProfile();
      const game=new Expedition(profile,{seed:2054});
      game.wave=4;
      profile.run=game.snapshot();
      const keys={
        'pocket-arcade-v1':JSON.stringify({records:{garden:870,night:{best:425,wins:2}},relay:{attempts:9,clears:2,best:9876},music:0,sfx:0}),
        'pocket-puzzle-WaterSort':JSON.stringify({0:{stars:2},1:{stars:3}}),
        'pocket-puzzle-Parking':JSON.stringify({0:{stars:1}}),
        'pocket-puzzle-Arrows':JSON.stringify({0:{stars:2}}),
        [SAVE_KEY]:JSON.stringify(profile),
      };
      w.sessionStorage.setItem('hub.guest.v1:pocket-arcade-ten',JSON.stringify(keys));
    }"""
    a.locator('#stage').evaluate(await_setup)
    page.reload(wait_until='domcontentloaded')
    a.locator('#history-open').tap()
    for value in ['2 次全通 · 9876 分','1 次 · 870 分','2 / 6 关 · 5 星','1 / 6 关 · 1 星','1 / 6 关 · 2 星']:
        expect(a.locator('#history')).to_contain_text(value)
    expect(a.locator('#expedition')).to_contain_text('第 4 波')
    snap(page,'archive')
    button(a,'返回大厅').tap()
    expect(a.locator('#record')).to_be_hidden()
    a.locator('#relay-start').tap()
    old=a.locator('#stage').evaluate("n=>JSON.parse(n.ownerDocument.defaultView.localStorage.getItem('pocket-arcade-v1'))")
    assert old['trilogy']['best']==0 and old['relay']['best']==9876 and old['records']['garden']==870
    a.locator('#back').tap()
    button(a,'返回大厅').tap()
    a.locator('#history-open').tap()
    a.locator('#expedition').tap()
    expect(a.locator('#wave-value')).to_contain_text('4/12')
    a.locator('[data-action="exit"]').tap()
    a.locator('[data-action="save-exit"]').tap()
    a.locator('a.wordmark').tap()
    a.locator('#history-open').tap()
    expect(a.locator('#expedition')).to_contain_text('第 4 波')
    finish(page)
    print('guest fixture: old stars, legacy best score and active expedition OK',flush=True)


def invalid_book(browser):
    page=page_at(browser,390,844,'space=play&app=pocket-arcade-ten',init="""
      if(window===top)sessionStorage.setItem('hub.guest.v1:pocket-arcade-ten',JSON.stringify({'pocket-arcade-v1':'broken'}));
    """)
    a=page.frame_locator('.hub-frame-wrap iframe')
    expect(a.locator('#loading')).to_contain_text('未能进入星海三章')
    assert page.evaluate("JSON.parse(sessionStorage.getItem('hub.guest.v1:pocket-arcade-ten'))['pocket-arcade-v1']")== 'broken'
    expect(button(a,'重新载入')).to_be_visible()
    finish(page)
    print('corrupt main save: retry available + no overwrite OK',flush=True)


def partial_history(browser):
    page,a=load_arcade(browser,390,844,init="""
      if(window===top)sessionStorage.setItem('hub.guest.v1:pocket-arcade-ten',JSON.stringify({
        'pocket-arcade-v1':JSON.stringify({records:{garden:865}}),
        'pocket-ash-expedition-v1':'null',
        'pocket-puzzle-Parking':JSON.stringify({0:{stars:2}}),
        'pocket-puzzle-Arrows':'oops'
      }));
    """)
    a.locator('#history-open').tap()
    expect(a.locator('#history')).to_contain_text('865 分')
    expect(a.locator('#history')).to_contain_text('1 / 6 关 · 2 星')
    expect(a.locator('#history li').filter(has_text='读取失败')).to_have_count(2)
    expect(a.locator('#expedition')).to_be_hidden()
    finish(page)
    print('two broken archives isolated without losing unrelated scores',flush=True)


def lifecycle(browser):
    page=page_at(browser,390,844,'space=play&app='+NAMES[0])
    root=page.locator('[data-short-game]')
    canvas=root.locator('canvas[tabindex]')
    layer=root.locator('canvas[aria-hidden]')
    expect(layer).to_have_attribute('data-model-ready','true',timeout=25000)
    swipe(page,canvas,ROUTES[0])
    expect(root.locator('header strong')).to_contain_text('送信 1/3')
    audible(canvas)
    layer.evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    expect(layer).to_have_attribute('data-model-ready','false')
    expect(layer).to_be_hidden()
    snap(page,'boat-gpu-lost')
    # Ask the isolated Chrome target to minimize. A headless target loses focus
    # but some versions do not mark visibilityState as hidden.
    session=page.context.new_cdp_session(page)
    session.send('Emulation.setFocusEmulationEnabled',{'enabled':False})
    page.bring_to_front()
    page.evaluate("""()=>{
      window.focusLost=false;
      window.addEventListener('blur',event=>window.focusLost=event.isTrusted);
    }""")
    win=session.send('Browser.getWindowForTarget')['windowId']
    session.send('Browser.setWindowBounds',dict(windowId=win,bounds={'windowState':'minimized'}))
    page.wait_for_function('window.focusLost===true',polling=50)
    hidden=page.evaluate('document.visibilityState')
    session.send('Browser.setWindowBounds',dict(windowId=win,bounds={'windowState':'normal'}))
    page.bring_to_front()
    session.detach()
    expect(root.get_by_role('heading',name='已暂停')).to_be_visible()
    quiet(canvas)
    button(root.locator('[role=status]'),'继续游戏').tap()
    swipe(page,canvas,ROUTES[1])
    swipe(page,canvas,ROUTES[2])
    expect(root.locator('header b')).to_have_text('390 分')
    finish(page)
    print('real GPU-context loss + Chrome blur, visibility:',hidden,'; playable fallback OK',flush=True)

    page,a=load_arcade(browser,320,568,init="""
      const play=HTMLMediaElement.prototype.play;
      window.tracks=new Set();
      HTMLMediaElement.prototype.play=function(){
        window.tracks.add(this);
        return play.call(this);
      };
    """)
    canvas=a.locator('#stage')
    a.locator('#sound-open').tap()
    a.locator('#score').select_option('classic')
    button(a,'完成').tap()
    a.locator('[data-run=archery]').tap()
    tracks=canvas.evaluate_handle('c=>c.ownerDocument.defaultView.tracks')
    for _ in range(30):
        if tracks.evaluate('ns=>Array.from(ns).some(el=>el.currentTime>0&&!el.paused&&el.loop)'):
            break
        page.wait_for_timeout(75)
    assert tracks.evaluate('ns=>Array.from(ns).some(el=>el.currentTime>0&&!el.paused&&el.loop)')
    for _ in range(12):
        n=a.locator('[data-current=true]').get_attribute('data-action')
        canvas.press(str(int(n)+1))
    expect(a.locator('#panel-title')).to_have_text('练习完成')
    snap(page,'small-win')
    button(a,'听我的铃谱').tap()
    audible(canvas)
    expect(a.locator('#song .playing')).to_have_count(1)
    # Trigger the visibility handler separately from native minimize/blur.
    canvas.evaluate("""c=>{
      const doc=c.ownerDocument;
      Object.defineProperty(doc,'hidden',{value:true,configurable:true});
      doc.dispatchEvent(new Event('visibilitychange'));
      delete doc.hidden;
    }""")
    expect(a.locator('#song .playing')).to_have_count(0)
    quiet(canvas)
    assert tracks.evaluate('ns=>Array.from(ns).every(el=>el.paused)')
    button(a,'再练一次').tap()
    expect(a.locator('#goal')).to_contain_text('0 / 12')
    a.locator('#pause').tap()
    button(a,'返回大厅').tap()
    finish(page)
    print('320px classic HTML audio + replay, visibility handler + practice retry OK',flush=True)


def practice(browser):
    page,a=load_arcade(browser,390,844)
    for name in ['conquest','night','archery']:
        a.locator('[data-run='+name+']').tap()
        canvas=a.locator('#stage')
        canvas.focus()
        if name=='conquest':
            canvas.press('Escape')
            expect(a.locator('#overlay')).to_be_visible()
            page.keyboard.press('Escape')
            expect(a.locator('#overlay')).to_be_hidden()
            target,*values=map(int,re.findall(r'\d+',canvas.get_attribute('aria-label')))
            values=values[-6:]
            triple=next(combo for combo in itertools.combinations(values,3) if sum(combo)==target)
            for n in triple:
                canvas.press(str(values.index(n)+1))
        elif name=='archery':
            for _ in range(12):
                n=a.locator('[data-current=true]').get_attribute('data-action')
                canvas.press(str(int(n)+1))
        else:
            page.touchscreen.tap(*screen(canvas,225,160+128,960,876))
            page.set_viewport_size({'width':812,'height':375})
            expect(a.locator('#goal')).to_have_text(re.compile('^1 / '))
            a.locator('#pause').tap()
            expect(a.locator('#panel-title')).to_have_text('已暂停')
            quiet(canvas)
            button(a,'返回大厅').tap()
            page.set_viewport_size({'width':390,'height':844})
            continue
        expect(a.locator('#panel-title')).to_have_text('练习完成')
        button(a,'返回大厅').tap()
    assert a.locator('#stage').evaluate("n=>n.ownerDocument.defaultView.localStorage.getItem('pocket-arcade-v1')") is None
    finish(page)
    print('three practice entrances, keyboard, rotation and score isolation OK',flush=True)


cases = ['short','trilogy','hall','history','practice','webgl','lifecycle']
groups = sys.argv[2:] or cases
if groups == ['p1']:
    for script, options in [
        ('verify-spaces.py', [BASE,'--games']),
        ('verify-short-rounds.py', [BASE]),
        ('verify-rounds-a.py', [BASE]),
        ('verify-rounds-a.py', ['--desktop',BASE]),
        ('verify-rounds-b.py', ['--base',BASE]),
        ('verify-rounds-b.py', ['--base',BASE,'--desktop']),
    ]:
        print('P1',script,*options,flush=True)
        subprocess.run([sys.executable,'-X','utf8',str(Path('scripts')/script),*options],check=True)
    groups = cases
if not set(groups).issubset(cases):
    raise SystemExit('Choose p1 or name one or more groups: '+', '.join(cases))

with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader'])
    print('Chrome', browser.version, *groups, flush=True)
    if 'hall' in groups:
        for theme in ['classic','night-harbor','kinetic','cozy']:
            for w,h in [(390,844),(1440,900)]:
                hall(browser,theme,w,h)
    if 'history' in groups:
        archive(browser)
        invalid_book(browser)
        partial_history(browser)
    if 'lifecycle' in groups:
        lifecycle(browser)
    if 'practice' in groups:
        practice(browser)
    if 'webgl' in groups:
        no_gpu=p.chromium.launch(channel='chrome',args=['--disable-webgl'])
        voyage(no_gpu,375,820,fallback=True,reduce=True)
        no_gpu.close()
    if 'short' in groups:
        for w,h in [(390,844),(812,375),(1440,900)]:
            voyage(browser,w,h)
            rescue(browser,w,h)
        voyage(browser,360,740,fallback=True,reduce=True)
    if 'trilogy' in groups:
        for w,h in [(390,844),(812,375),(1440,900)]:
            trilogy(browser,w,h)
    browser.close()
print('Game checks complete:', ' '.join(sys.argv[2:] or groups),flush=True)
