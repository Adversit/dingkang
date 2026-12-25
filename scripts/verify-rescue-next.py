"""Local-only Chrome acceptance for Rescue duets. No credentials, site writes or cloud saves."""
import argparse
import json
import struct
import wave
from pathlib import Path
from runpy import run_path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

AUDIO = run_path(str(Path(__file__).with_name('verify-rounds-b.py')))['AUDIO']
# Supply a known RNG only after a public restart, like the T60 fixture.
FIXTURE = """
const naturalRandom=Math.random;
let nextSeed;
Math.random=()=>nextSeed===undefined?naturalRandom():
  (nextSeed=(Math.imul(nextSeed,1664525)+1013904223)>>>0)/4294967296;
document.addEventListener('click',event=>{
  if(event.target.closest('button')?.textContent==='重新开始')nextSeed=window.testSeed;
},true);
const getContext=HTMLCanvasElement.prototype.getContext;
HTMLCanvasElement.prototype.getContext=function(type,...args){
  return type.includes('webgl')?null:getContext.call(this,type,...args);
};
"""
LEGACY = """
async () => {
  const {newGame,act,restoreSave}=await import('/apps/starfall-creature-isles/game.mjs');
  const save=newGame(1234);
  const name='OldIsland';
  if(act(save,{type:'starter',species:0,name})||restoreSave(save).name!==name)throw Error('fixture');
  const key='starfall-creature-isles-v1';
  const entries=[[key,JSON.stringify(save)],[key+'-backup',JSON.stringify(newGame(333))],
    [key+'-preferences',JSON.stringify({sound:false,reducedMotion:true})]];
  for(const [k,v] of entries)localStorage.setItem(k,v);
  window.hasOriginal=()=>entries.every(([k,v])=>localStorage.getItem(k)===v);
  window.originalReads=[];
  const get=Storage.prototype.getItem,set=Storage.prototype.setItem;
  for(const [method,fn] of [['getItem',get],['setItem',set]]){
    Storage.prototype[method]=function(k,...args){
      if(k.startsWith(key)) originalReads.push([method,k]);
      return fn.call(this,k,...args);
    };
  }
}
"""
# Read the actual tile colours, never the controller's board or private instance.
READ_BOARD = """
c=>{
  const {width:w,height:h}=c;
  const pixels=new Uint32Array(c.getContext('2d').getImageData(0,0,w,h).data.buffer);
  const colors=[0xffacefc7,0xffc2dbff,0xffffefb4,0xffffd8e3];
  return Array.from({length:36},(_,i)=>{
    const count=[0,0,0,0];
    for(let dy=0;dy<42;dy++)for(let dx=0;dx<42;dx++) {
      const row=Math.floor((87+54*Math.floor(i/6)+dy)*h/420);
      const col=Math.floor((24+54*(i%6)+dx)*w/360);
      const kind=colors.indexOf(pixels[row*w+col]);
      if(kind>=0)count[kind]++;
    }
    return Math.max(...count)?count.indexOf(Math.max(...count)):-1;
  })
}
"""
TURNS = [(7, 8, 105), (0, 17, 285), (3, 30, 465), (21, 35, 525), (24, 43, 630)]
LOSS = [(7, 7, 90), (12, 13, 165), (5, 18, 225), (10, 21, 255), (10, 26, 315),
        (15, 29, 345), (20, 32, 375), (27, 35, 405), (4, 38, 435)]


def check_layout(root, w, h):
    for e in root.locator('canvas,button:visible').all():
        box = e.bounding_box()
        assert box and 0 <= box['x'] and 0 <= box['y'] and box['x']+box['width'] <= w+1, box
        assert box['y'] + box['height'] <= h+1, (w, h, e.text_content(), box)
        assert min(box['width'], box['height']) >= 44, box
        if e.evaluate("e=>e.tagName==='BUTTON'"):
            assert e.evaluate("""e=>{
              const r=e.getBoundingClientRect();
              return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
            }"""), (w, h, e.text_content())
    assert root.evaluate('e=>e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1')


def run(browser, base, out, w, h, theme, missing=False):
    keyboard = w > 1000
    page = browser.new_page(viewport=dict(width=w, height=h), is_mobile=not keyboard,
                            has_touch=not keyboard, reduced_motion='reduce' if missing else 'no-preference',
                            service_workers='block')
    page.set_default_timeout(8500)
    errors, unauthorized = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))

    legacy = False

    def guest(route):
        req = route.request
        url = urlsplit(req.url)
        if req.method == 'GET' and url.netloc == urlsplit(base).netloc and not req.post_data:
            if url.path == '/api/hub/session':
                return route.fulfill(json={'authenticated': False, 'userId': None})
            if missing and url.path.endswith('creature-atlas.webp'):
                return route.abort()
            if not url.path.startswith('/api/') and 'OldIsland' not in req.url:
                return route.continue_()
        # The old iframe links a public font stylesheet. Keep the request local and blocked.
        if legacy and req.method == 'GET' and url.geturl() == (
            'https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;600;700'
            '&family=Noto+Serif+SC:wght@600;700;800&display=swap'
        ):
            return route.abort()
        unauthorized.append((req.method, url.path))
        route.abort()

    page.route('**/*', guest)
    page.add_init_script(AUDIO+FIXTURE+("window.AudioContext=undefined;" if missing else ""))
    page.goto(base+'/?space=play&app=starfall-creature-isles&style='+theme, wait_until='domcontentloaded')
    root = page.locator('[data-short-game=starfall-creature-isles]')
    canvas = root.locator('canvas[tabindex]')
    expect(canvas).to_be_visible(timeout=20000)
    expect(page.locator('.hub-game-back')).to_be_enabled(timeout=20000)
    expect(page.locator('.hub-shell')).to_have_attribute('data-theme', theme)
    page.evaluate(LEGACY)
    assert page.evaluate("!document.createElement('canvas').getContext('webgl2')")
    header = root.locator('header')
    score = header.locator('b')
    status = header.locator('strong')
    cdp = page.context.new_cdp_session(page)
    label = f'{theme}-{w}-{h}'
    original_url = page.url

    def snap(name):
        page.screenshot(path=out/f'{label}-{name}.jpg', quality=93, caret='initial')

    def button(name):
        return root.get_by_role('button', name=name, exact=True)

    def click(name):
        if keyboard:
            button(name).press('Enter')
        else:
            button(name).tap()

    def touch(event, cell=7):
        box = canvas.bounding_box()
        x = box['x']+(45+54*(cell % 6))*box['width']/360
        y = box['y']+(108+54*(cell // 6))*box['height']/420
        points = [] if event in {'End', 'Cancel'} else [dict(x=x, y=y)]
        cdp.send('Input.dispatchTouchEvent', dict(type='touch'+event, touchPoints=points))

    def restart(seed=3):
        page.evaluate('x=>window.testSeed=x', seed)
        click('暂停游戏')
        click('重新开始')
        expect(score).to_have_text('0 分')
        expect(status).to_contain_text('营救 0/40 · 剩 9 步')

    def arm(cell=7):
        touch('Start', cell)
        expect(header).to_contain_text('按住蓄力')
        expect(header).to_contain_text('移开取消')

    def board():
        page.wait_for_timeout(430)
        cells = canvas.evaluate(READ_BOARD)
        assert len(cells) == 36 and -1 not in cells, cells
        return cells

    def play(friend=False):
        boards = []
        for i, (cell, total, points) in enumerate(TURNS):
            if i == 1:
                if keyboard:
                    canvas.press('1')
                else:
                    root.locator('[data-resident="0"]').tap()
                expect(header).to_contain_text('点金圈里的任意一只')
            boards.append(board())
            if keyboard:
                canvas.press('Space' if i in {0, 2} else 'Enter')
            else:
                if i in {0, 2}:
                    arm(cell)
                    if i == 0 and not friend:
                        expect(header).to_contain_text('松手救 8 只')
                        snap('hold')
                else:
                    touch('Start', cell)
                touch('End')
            expect(score).to_have_text(f'{points} 分')
            expect(status).to_contain_text(f'营救 {total}/40')
            if i < 4:
                expect(status).to_contain_text(f'剩 {8-i} 步')
            if not friend and i == 0:
                expect(root.locator('[data-resident="0"]')).to_have_attribute('aria-label', '苔芽狸，4 只归家，盘上 9 只')
                if missing:
                    expect(header).to_contain_text('声音暂不可用')
                else:
                    page.wait_for_function('()=>inspectAudio()&&sound.backing&&sound.bass&&sound.accents')
        expect(root.locator('h2')).to_have_text('挑战成功')
        expect(button('好友同盘')).to_be_enabled()
        snap('friend' if friend else 'island')
        check_layout(root, w, h)
        return boards

    def files(tag):
        data = []
        for title, suffix in [('保存纪念卡', '.png'), ('保存岛歌', '.wav')]:
            with page.expect_download() as pending:
                click(title)
            name = pending.value.suggested_filename
            assert name.endswith(suffix) and 'OldIsland' not in name
            path = out / (label+'-'+tag+suffix)
            pending.value.save_as(path)
            raw = path.read_bytes()
            assert b'OldIsland' not in raw
            if suffix == '.png':
                assert struct.unpack('>II', raw[16:24]) == (1080, 1440)
            else:
                with wave.open(str(path), 'rb') as wav:
                    assert (wav.getframerate(), wav.getsampwidth(), wav.getnchannels()) == (24000, 2, 2)
                    peak = max(abs(p[0]) for p in struct.iter_unpack('<h', wav.readframes(wav.getnframes())))
                    assert 2000 < peak < 32767
                    print('  WAV', tag, round(wav.getnframes()/24000, 3), 's, peak', peak, flush=True)
            data.append(raw)
        return data

    expect(header).to_contain_text('先点金框')
    assert page.evaluate('sound.contexts.length===0')
    restart()
    snap('first')
    check_layout(root, w, h)
    if not keyboard:
        initial = board()
        before = canvas.bounding_box()
        arm()
        assert before == canvas.bounding_box(), (before, canvas.bounding_box())
        check_layout(root, w, h)
        touch('Move', 8)
        touch('End')
        expect(status).to_contain_text('已取消合救')
        assert initial == board()
        arm()
        touch('Cancel')
        expect(score).to_have_text('0 分')
        expect(header).to_contain_text('先点金框')
        arm()
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        expect(root.locator('h2')).to_have_text('已暂停')
        touch('End')
        page.evaluate("window.dispatchEvent(new Event('focus'))")
        root.locator('div[role=status]').get_by_role('button', name='继续游戏').tap()
        expect(score).to_have_text('0 分')
        assert initial == board()

    boards = play()
    if not missing:
        click('听岛歌')
        page.wait_for_timeout(825)
        level = page.wait_for_function('()=>inspectAudio()').json_value()
        print('  Web Audio', label, level, flush=True)
        snap('song')
        click('静音')
        page.wait_for_function('()=>!inspectAudio()')
        click('开启声音')
    first = files('first')
    click('好友同盘')
    expect(status).to_contain_text('好友 630 分')
    expect(score).to_have_text('0 分')
    assert board() == boards[0]
    if keyboard:
        canvas.press('Enter')
    else:
        touch('Start')
        touch('End')
    expect(score).to_have_text('45 分')
    restart(42)
    expect(status).to_contain_text('好友 630 分')
    assert play(friend=True) == boards
    expect(status).to_contain_text('同分')
    assert first == files('friend'), 'same actions should produce identical PNG and WAV'
    click('再玩一次')
    expect(status).to_have_text('营救 0/40 · 剩 9 步')
    assert board() != boards[0]
    if w == 390 or (w == 320 and h == 640):
        restart(1)
        for i, (cell, total, points) in enumerate(LOSS):
            touch('Start', cell)
            touch('End')
            expect(score).to_have_text(f'{points} 分')
            expect(status).to_contain_text(f'营救 {total}/40 · 剩 {8-i} 步')
        expect(root.locator('h2')).to_have_text('本局结束')
        snap('miss')
        click('好友同盘')
        expect(status).to_contain_text('好友 435 分')
        arm()
        touch('End')
        for index, cell in enumerate([3, 5, 1, 13, 13]):
            if index == 0:
                root.locator('[data-resident="0"]').tap()
            if index == 1:
                arm(cell)
            else:
                touch('Start', cell)
            touch('End')
        expect(status).to_contain_text('领先 135 分')
        expect(score).to_have_text('570 分')
        snap('lead')
        check_layout(root, w, h)
    assert original_url == page.url
    assert page.evaluate('originalReads.length===0 && hasOriginal()')
    assert not errors and not unauthorized, (errors, unauthorized)
    if w == 390:
        legacy = True
        click('原作与存档')
        frame = page.frame_locator('iframe[data-module=starfall-creature-isles]')
        expect(frame.locator('#app .brand')).to_contain_text('星屿同行')
        expect(root).to_have_count(0)
        assert page.evaluate('hasOriginal()')
        snap('legacy')
        assert not errors and not unauthorized, (errors, unauthorized)
    page.close()
    print(label, 'touch' if not keyboard else 'keyboard', 'missing audio + atlas' if missing else 'audio',
          'same 5 boards, PNG and WAV, no writes OK', flush=True)
    return dict(width=w, height=h, theme=theme, missing=missing, boards=boards)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49331')
    parser.add_argument('--out', type=Path, default=Path('outputs/v8/rescue'))
    parser.add_argument('--width', type=int, choices=(390, 320, 812, 1440))
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in {'localhost', '127.0.0.1', '::1'}:
        parser.error('only a loopback dev server is supported')
    args.out.mkdir(parents=True, exist_ok=True)
    result = []
    with sync_playwright() as pw:
        # Software 2D keeps antialiasing deterministic for exact cross-round PNG comparison.
        chrome = pw.chromium.launch(channel='chrome', args=['--no-proxy-server', '--disable-accelerated-2d-canvas'])
        print('Chrome', chrome.version, flush=True)
        for profile in [(390, 844, 'night-harbor'), (320, 568, 'classic', True),
                        (320, 640, 'classic'), (812, 375, 'cozy'), (1440, 900, 'kinetic')]:
            if args.width and args.width != profile[0]:
                continue
            result.append(run(chrome, args.base.rstrip('/'), args.out, *profile))
        chrome.close()
    assert all(x['boards'] == result[0]['boards'] for x in result)
    (args.out / f"boards-{args.width or 'all'}.json").write_text(json.dumps(result, indent=2), encoding='utf-8')
