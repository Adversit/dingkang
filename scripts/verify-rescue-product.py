"""Play the short rescue game with Chrome touch and keyboard. No production accounts."""
from pathlib import Path
from runpy import run_path
from urllib.parse import urlsplit
import re
import struct
import sys
import wave

from playwright.sync_api import expect, sync_playwright

BASE = (sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:5173').rstrip('/')
if urlsplit(BASE).hostname not in {'localhost', '127.0.0.1', '::1'}:
    raise SystemExit('This fixture expects the local dev site.')
OUT = Path('work/v7/rescue')
OUT.mkdir(parents=True, exist_ok=True)
AUDIO = run_path(str(Path(__file__).with_name('verify-rounds-b.py')))['AUDIO']
# Keep the first board unmodified. A deliberate restart seeds the browser RNG
# for the recorded tap routes below. There is no test API inside the game.
FIXTURE = """
const initialRandom=Math.random;
let seed;
Math.random=()=>seed===undefined?initialRandom():((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
document.addEventListener('click',e=>{
  if(e.target.closest('button')?.textContent==='重新开始')seed=window.restartSeed;
},true);
"""
WIN = [(7, 4, 45), (0, 13, 225), (14, 20, 315), (2, 28, 420), (19, 35, 510), (2, 40, 570)]
LOSS = [(7, 7, 90), (12, 13, 165), (5, 18, 225), (10, 21, 255), (10, 26, 315),
        (15, 29, 345), (20, 32, 375), (27, 35, 405), (4, 38, 435)]
OFFLINE_SOUND = """
Object.defineProperty(window,'AudioContext',{configurable:true,value:undefined});
"""


def button(root, name):
    return root.get_by_role('button', name=name, exact=True)


def capture(page, name):
    page.screenshot(path=OUT / (name+'.jpg'), quality=92, caret='initial')


def geometry(page, root, canvas):
    w, h = page.viewport_size.values()
    box = canvas.bounding_box()
    assert 0 <= box['x'] and 0 <= box['y'] and box['x'] + box['width'] <= w+1, box
    assert box['y'] + box['height'] <= h + 1, (w, h, box)
    assert root.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    back = button(root, '原作与存档').bounding_box()
    assert back['y']+back['height'] <= h+1, (w,h,back)
    if root.locator('h2').count():
        assert root.locator('h2').evaluate('el=>el.offsetHeight<=parseFloat(getComputedStyle(el).lineHeight)+1')
    assert root.locator('[data-resident]').count() == 4
    for res in root.locator('[data-resident]').all():
        target = res.bounding_box()
        assert min(target['width'], target['height']) >= 44, target
        assert res.evaluate("""el=>{
          const b=el.getBoundingClientRect();
          return document.elementFromPoint(b.left+b.width/2,b.top+b.height/2)===el;
        }""")
    return [round(box['width']), round(box['height'])]


def tap_cell(page, canvas, cell):
    box = canvas.bounding_box()
    x, y = 45 + cell % 6 * 54, 108 + cell // 6 * 54
    page.touchscreen.tap(box['x'] + x * box['width'] / 360, box['y'] + y * box['height'] / 420)


def play(page, root, canvas, route, keyboard=False):
    page.evaluate('n=>window.restartSeed=n', 3 if route is WIN else 1)
    button(root, '暂停游戏').click()
    button(root, '重新开始').click()
    expect(root.locator('header strong')).to_have_text('营救 0/40 · 剩 9 步')
    for step, (cell, total, score) in enumerate(route):
        if step == 1 and route is WIN:
            if keyboard:
                canvas.press('1')
            else:
                root.locator('[data-resident="0"]').tap()
            expect(root.locator('header')).to_contain_text('点金圈里的任意一只')
            expect(root.locator('header b')).to_have_text('45 分')
            capture(page, 'ring-'+str(page.viewport_size['width']))
        if keyboard:
            canvas.press('Enter')
        else:
            tap_cell(page, canvas, cell)
        expect(root.locator('header b')).to_have_text(str(score)+' 分')
        expect(root.locator('header strong')).to_contain_text('营救 '+str(total)+'/40 · 剩 '+str(8-step)+' 步')
    expect(root.locator('h2')).to_have_text('挑战成功' if route is WIN else '本局结束')
    expect(button(root, '再玩一次')).to_be_visible()


def files(page, root, key):
    with page.expect_download() as pending:
        button(root, '保存纪念卡').click()
    assert pending.value.suggested_filename.endswith('.png')
    card = OUT / (key+'.png')
    pending.value.save_as(card)
    png = card.read_bytes()
    assert png[:8] == bytes.fromhex('89504E470D0A1A0A')
    assert struct.unpack('>II', png[16:24]) == (1080, 1440)
    with page.expect_download() as pending:
        button(root, '保存岛歌').click()
    assert pending.value.suggested_filename.endswith('.wav')
    song = OUT / (key+'.wav')
    pending.value.save_as(song)
    with wave.open(str(song), 'rb') as wav:
        assert (wav.getnchannels(), wav.getframerate(), wav.getsampwidth()) == (2, 24000, 2)
        duration = wav.getnframes() / wav.getframerate()
        frames = wav.readframes(wav.getnframes())
        peak = max(abs(a[0]) for a in struct.iter_unpack('<h', frames))
        assert duration > 6 and 2000 < peak < 32767
    print('  exports', key, len(png), 'PNG bytes, WAV', round(duration, 3), 's, peak', peak, flush=True)


def verify(browser, theme, w, h, *, reduce=False, missing=False):
    keyboard = w > 1000
    page = browser.new_page(viewport={'width': w, 'height': h},
                            is_mobile=not keyboard, has_touch=not keyboard,
                            reduced_motion='reduce' if reduce else 'no-preference')
    page.set_default_timeout(10000)
    errors, writes, states = [], [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: states.append(r.url) if re.search(r'/state/starfall|starfall-creature-isles/state', r.url) else None)

    def api(route):
        if route.request.method in ('GET', 'HEAD'):
            route.continue_()
        else:
            writes.append((route.request.method, urlsplit(route.request.url).path))
            route.abort()

    page.route('**/api/**', api)
    page.add_init_script(AUDIO + FIXTURE + (OFFLINE_SOUND if missing else ''))
    if missing:
        page.route('**/assets/creature-atlas.webp', lambda r: r.abort())
    page.goto(BASE+'/?space=play&app=starfall-creature-isles&style='+theme, wait_until='domcontentloaded')
    root = page.locator('[data-short-game="starfall-creature-isles"]')
    canvas = root.locator('canvas[tabindex]')
    expect(canvas).to_be_visible(timeout=25000)
    expect(page.locator('.hub-game-back')).to_be_enabled(timeout=25000)
    expect(page.locator('.hub-shell')).to_have_attribute('data-theme', theme)
    expect(root.locator('header strong')).to_have_text('营救 0/40 · 剩 9 步')
    expect(root.locator('header')).to_contain_text('先点金框')
    assert page.evaluate('sound.contexts.length===0')
    label = theme+'-'+str(w)
    start = geometry(page, root, canvas)
    capture(page, 'start-'+label)
    if keyboard:
        canvas.press('Enter')
    else:
        tap_cell(page, canvas, 7)
    expect(root.locator('header strong')).to_contain_text('剩 8 步')
    if missing:
        expect(root.locator('header')).to_contain_text('声音暂不可用')
    else:
        page.wait_for_function('() => inspectAudio() && sound.backing')
    play(page, root, canvas, WIN, keyboard)
    end = geometry(page, root, canvas)
    capture(page, 'home-'+label)
    if reduce:
        assert canvas.evaluate("""async c=>{
          const before=c.toDataURL();
          await new Promise(r=>setTimeout(r,250));
          return before===c.toDataURL();
        }""")
    for i, item in enumerate(['书签', '温石', '海螺', '果子']):
        if keyboard:
            canvas.press(str(i+1))
        else:
            root.locator(f'[data-resident="{i}"]').tap()
        expect(root.locator('header')).to_contain_text(item)
        expect(root.locator('header b')).to_have_text('570 分')
    capture(page, 'visit-'+label)
    if w == 390 or missing:
        files(page, root, 'island-'+label)
    if not missing:
        button(root, '听岛歌').click()
        expect(button(root, '停止播放')).to_be_visible()
        page.wait_for_timeout(850)
        level = page.wait_for_function('() => inspectAudio()').json_value()
        capture(page, 'song-'+label)
        print('  Web Audio peak', round(level['peak'], 5), flush=True)
        button(root, '静音').click()
        page.wait_for_function('() => !inspectAudio()')
        expect(button(root, '听岛歌')).to_be_visible()
        button(root, '听岛歌').click()
        page.wait_for_function('() => inspectAudio()')
        page.evaluate("window.dispatchEvent(new Event('blur'))")
        expect(button(root, '听岛歌')).to_be_visible()
        page.wait_for_function('() => !inspectAudio()')
        page.evaluate("window.dispatchEvent(new Event('focus'))")
    if w == 390:
        page.evaluate("""() => {
          const fn=HTMLCanvasElement.prototype.toBlob;
          HTMLCanvasElement.prototype.toBlob=function(cb){
            HTMLCanvasElement.prototype.toBlob=fn;
            cb(null);
          };
        }""")
        button(root, '保存纪念卡').tap()
        expect(root.locator('header')).to_contain_text('无法生成纪念卡')
        page.evaluate("""() => {
          const fn=URL.createObjectURL;
          URL.createObjectURL=()=>{URL.createObjectURL=fn;throw new Error('download blocked')};
        }""")
        button(root, '保存岛歌').tap()
        expect(root.locator('header')).to_contain_text('岛歌生成失败')
        files(page, root, 'retry')
        expect(root.locator('header')).not_to_contain_text('无法生成纪念卡')
    button(root, '再玩一次').click()
    expect(root.locator('header strong')).to_have_text('营救 0/40 · 剩 9 步')
    expect(root.locator('header b')).to_have_text('0 分')
    if w == 390:
        play(page, root, canvas, LOSS)
        capture(page, 'unfinished-'+label)
        files(page, root, 'unfinished')
        assert (OUT/'unfinished.wav').read_bytes() != (OUT/'retry.wav').read_bytes()
        button(root, '听岛歌').tap()
        page.wait_for_function('() => inspectAudio()')
        page.locator('.hub-game-back').tap()
        expect(root).to_have_count(0)
        page.wait_for_function('() => sound.contexts.every(c=>c.context.state==="closed")')
    assert not errors and not writes and not states, (errors, writes, states)
    print(label, 'board', start, 'island', end, 'keyboard' if keyboard else 'touch',
          'missing assets + audio' if missing else 'OK', flush=True)
    page.close()


with sync_playwright() as pw:
    chrome = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
    print('Chrome', chrome.version)
    verify(chrome, 'night-harbor', 390, 844)
    verify(chrome, 'classic', 320, 640, reduce=True)
    verify(chrome, 'cozy', 812, 375)
    verify(chrome, 'kinetic', 1440, 900, reduce=True)
    verify(chrome, 'classic', 375, 812, missing=True)
    chrome.close()
