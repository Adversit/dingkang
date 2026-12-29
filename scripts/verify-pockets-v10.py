"""Play the two native atlases and Pocket Arcade with local anonymous Chrome."""
import argparse
import hashlib
import json
import re
import runpy
import struct
import time
import wave
from contextlib import contextmanager
from itertools import combinations
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ISLAND, SEA, ARCADE = 'starfall-creature-isles', 'mistbound-letters', 'pocket-arcade-ten'
GARDENS = ['lantern', 'frost', 'twins']
COVES = ['kelp', 'lanternfish', 'aurora']
KEY_ROUTES = [
    ['UUUURRRDRRRRRDDRRR', 'UUUUUULLLUUUUUUURR', 'DDDLLLLLLLULULLL'],
    ['DDDDDDDDLLDDLLLLLLDLLDDL', 'UUUURRURUUUUUURLUULL', 'DDDDDRRRDDDDDDRRRDRRDRRR'],
    ['UUUUUUUULLULLLLLLULLUUUL', 'URRRRRRRDDDRURRR', 'DLLDDDDDDDDDDLLLLLLDDLLL'],
]
ARROWS = dict(zip('UDLR', ['Up', 'Down', 'Left', 'Right']))
OBSERVE = runpy.run_path(str(Path(__file__).with_name('verify-voyage-replay.py')))['OBSERVE']
CLIPBOARD = """Object.defineProperty(navigator,'clipboard',{value:{async writeText(text){
  if(window.deny)throw new DOMException('declined','NotAllowedError');
  window.copied=text;
}}});"""


def snap(page, name):
    page.screenshot(path=args.out/(name+'.jpg'), quality=95)


def press(locator):
    if locator.page.viewport_size['width'] < 1000:
        locator.tap()
    else:
        locator.click()


def button(root, name):
    return root.get_by_role('button', name=name, exact=True)


@contextmanager
def opened(browser, name, app, w, h, theme, chart='', quiet=False, setup=''):
    mobile = w < 1000
    context = browser.new_context(viewport=dict(width=w, height=h), is_mobile=mobile, has_touch=mobile,
                                  reduced_motion='reduce' if quiet else 'no-preference', service_workers='block')
    context.set_default_timeout(10000)
    issues = []

    def guest(route):
        req = route.request
        url = urlsplit(req.url)
        if req.method == 'GET' and not req.post_data and url.netloc == urlsplit(args.base).netloc:
            if url.path == '/api/hub/session':
                return route.fulfill(json={'authenticated': False, 'userId': None})
            if not url.path.startswith('/api/'):
                return route.continue_()
        issues.append([req.method, url.path])
        route.abort()

    context.route('**/*', guest)
    context.add_init_script(OBSERVE + CLIPBOARD + setup)
    context.on('weberror', lambda e: issues.append(str(e.error)))
    page = context.new_page()
    summary = {'case': name, 'size': [w, h], 'style': theme, 'reduced': quiet}
    print('running', name, flush=True)
    try:
        page.goto(f'{args.base}/?space=play&app={app}&style={theme}'+('#chart='+chart if chart else ''),
                  wait_until='domcontentloaded')
        if app == ARCADE:
            root = page.frame_locator('iframe[data-module="pocket-arcade-ten"]').locator('body')
            root.locator('#relay-start').wait_for()
        else:
            root = page.locator('[data-short-game]')
            root.locator('header button:enabled').first.wait_for()
            if app == SEA:
                root.locator('canvas[data-model-ready]').wait_for(state='attached')
        yield page, root, summary
        assert not issues, issues
        checks.append(summary)
        print('OK', summary, flush=True)
    except Exception:
        snap(page, name+'-error')
        print(issues, flush=True)
        raise
    finally:
        context.close()


def bounds(root):
    report = root.evaluate("""e=>{
      const f=n=>n.getBoundingClientRect();
      const rect=f(e);
      const problems=[];
      for(const node of e.querySelectorAll('canvas,button')){
        const r=f(node);
        if(!r.width||!r.height)continue;
        const center=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
        if(r.left<-1||r.right>innerWidth+1||r.top<-1||r.bottom>innerHeight+1||
           Math.min(r.width,r.height)<43.95||(node.matches('button')&&!node.contains(center)))
          problems.push([node.outerHTML.slice(0,80),r.toJSON()]);
      }
      if(e.scrollWidth>rect.width+1||e.scrollHeight>rect.height+1)
        problems.push(['container',rect.toJSON(),e.scrollWidth,e.scrollHeight]);
      return problems;
    }""")
    assert not report, report


def point(canvas, xy, relay=False):
    x, y = xy
    rect = canvas.bounding_box()
    u, v = (x/960, (y+128)/876) if relay else (x/360, y/420)
    return dict(x=rect['x']+rect['width']*u, y=rect['y']+rect['height']*v)


def touch(cdp, kind, xy=None):
    cdp.send('Input.dispatchTouchEvent', dict(type='touch'+kind, touchPoints=[xy] if xy else []))


def select(root, name):
    press(root.locator('button[aria-haspopup=dialog]'))
    press(root.locator(f'button[data-chart="{name}"]'))
    expect(root).to_have_attribute('data-chapter', name)
    expect(root.locator('dialog')).to_have_count(0)


def save(root, label, name, suffix, link=False):
    with root.page.expect_download() as pending:
        press(root.get_by_role('link' if link else 'button', name=label, exact=True))
    assert pending.value.suggested_filename.endswith(suffix)
    path = args.out/(name+suffix)
    pending.value.save_as(path)
    data = path.read_bytes()
    if suffix == '.png':
        assert struct.unpack('>II', data[16:24]) == (1080, 1440)
    if suffix == '.wav':
        with wave.open(str(path), 'rb') as wav:
            assert wav.getsampwidth() == 2 and wav.getframerate() == 24000
            assert wav.getnchannels() == (1 if link else 2)
            assert wav.getnframes() > wav.getframerate()
            raw = wav.readframes(wav.getnframes())
            if not link:
                assert any(left != right for left, right in struct.iter_unpack('<hh', raw))
            peak = max(abs(n) for n, in struct.iter_unpack('<h', raw))
            assert 1400 < peak < 32767, peak
    if suffix == '.mid':
        assert data.startswith(b'MThd') and data.endswith(b'\xff\x2f\x00')
    return hashlib.sha256(data).hexdigest()


def paused(root):
    page = root.page
    status = root.locator('header strong').inner_text()
    press(button(root, '暂停游戏'))
    expect(root.locator('h2')).to_have_text('已暂停')
    page.wait_for_timeout(120)
    mark = page.evaluate('log.frames')
    page.wait_for_timeout(240)
    assert page.evaluate('log.frames') == mark
    assert page.evaluate('peak()') < .001
    expect(root.locator('header strong')).to_have_text(status)
    press(button(root, '继续游戏').last)
    expect(root.locator('h2')).to_have_count(0)


def gardens(browser):
    wins = [[26, 4, 7], [7, 17, 7, 15, 24, 25], [11, 7, 2, 1, 20, 13, 12]]
    losses = [[26, 26, 33, 21, 20, 26], [3, 27, 24, 12, 24, 18, 14, 3], [0, 1, 7, 0, 'hold', 6, 0, 1]]
    with opened(browser, 'gardens-touch', ISLAND, 390, 844, 'night-harbor') as (page, root, report):
        cdp = page.context.new_cdp_session(page)
        canvas = root.locator('canvas[tabindex]')
        score, status = root.locator('header b'), root.locator('header strong')
        header, result = root.locator('header p').first, root.locator('h2')
        expect(root).to_have_attribute('data-chapter', 'isles')

        def cell(index):
            return point(canvas, (45+index % 6*54, 108+index//6*54))

        def move(slot):
            before = score.inner_text()
            if slot == 'hold':
                touch(cdp, 'Start', cell(0))
                expect(header).to_contain_text('松手营救')
                touch(cdp, 'End')
            else:
                page.touchscreen.tap(**cell(slot))
            expect(score).not_to_have_text(before)

        select(root, GARDENS[0])
        for i, name in enumerate(GARDENS):
            expect(root).to_have_attribute('data-chapter', name)
            expect(status).to_contain_text('开花 0/7')
            bounds(root)
            snap(page, name+'-start')
            touch(cdp, 'Start', cell(wins[i][0]))
            expect(header).to_contain_text('松手营救')
            snap(page, name+'-preview')
            touch(cdp, 'Cancel')
            expect(score).to_have_text('0 分')
            for slot in losses[i]:
                move(slot)
            expect(result).to_have_text('本局结束')
            snap(page, name+'-lost')
            press(button(root, '再玩一次'))
            expect(score).to_have_text('0 分')
            expect(status).to_contain_text('开花 0/7')
            for j, slot in enumerate(wins[i]):
                move(slot)
                if not j:
                    page.wait_for_function('peak()>.001')
                    paused(root)
                    before = status.inner_text()
                    press(root.locator('button[aria-haspopup=dialog]'))
                    expect(root.locator('dialog')).to_contain_text('切换将重新开局')
                    press(button(root, '返回本局'))
                    expect(status).to_have_text(before)
            expect(result).to_have_text('挑战成功')
            bounds(root)
            total = score.inner_text()
            recording = save(root, '保存岛歌', name, '.wav')
            card = save(root, '保存纪念卡', name, '.png')
            snap(page, name+'-won')
            press(button(root, '好友同盘'))
            for slot in wins[i]:
                move(slot)
            expect(status).to_contain_text('同分')
            expect(score).to_have_text(total)
            assert recording == save(root, '保存岛歌', name+'-friend', '.wav')
            press(root.locator('button[aria-haspopup=dialog]'))
            expect(root.locator('button[aria-current=step]')).to_contain_text('本页最高 '+total)
            snap(page, name+'-map')
            press(button(root, '返回本局'))
            if i < 2:
                press(root.get_by_role('button', name=re.compile('^下一岛')))
            report[name] = {'score': total, 'song': recording, 'card': card, 'retry': True, 'friend': True}

    with opened(browser, 'gardens-keys', ISLAND, 1440, 900, 'cozy', 'twins', True) as (page, root, report):
        canvas = root.locator('canvas[tabindex]')
        expect(root).to_have_attribute('data-chapter', 'twins')
        for name, steps in zip(GARDENS, [3, 7, 8]):
            select(root, name)
            for _ in range(steps):
                canvas.press('Space')
            expect(root.locator('h2')).to_have_text('挑战成功')
            bounds(root)
            report[name] = root.locator('header b').inner_text()
            snap(page, name+'-keys')


def whales(browser):
    # All points are in the published 360 x 420 board coordinate system.
    legs = [
        [[(120, 350), (120, 265), (300, 265), (300, 350)],
         [(240, 350), (240, 70), (300, 70)], [(300, 134), (60, 134), (60, 70)]],
        [[(300, 140), (160, 140), (160, 266), (60, 266), (60, 350)],
         [(60, 270), (140, 270), (140, 145), (60, 145), (60, 70)],
         [(60, 145), (145, 145), (145, 301), (230, 301), (230, 350), (300, 350)]],
        [[(300, 290), (135, 290), (135, 183), (60, 183), (60, 70)],
         [(60, 160), (223, 160), (223, 70), (300, 70)],
         [(226, 70), (226, 152), (254, 152), (254, 290), (135, 290), (135, 350), (60, 350)]],
    ]
    with opened(browser, 'whales-touch', SEA, 390, 844, 'kinetic', COVES[0]) as (page, root, report):
        canvas = root.locator('canvas[tabindex]')
        header, status = root.locator('header'), root.locator('header strong')
        score = root.locator('header b')
        expect(root.locator('canvas[aria-hidden]')).to_have_attribute('data-model-ready', 'true')
        expect(root).to_have_attribute('data-chapter', 'kelp')
        cdp = page.context.new_cdp_session(page)

        def sail(xy):
            page.touchscreen.tap(**point(canvas, xy))
            expect(header).not_to_contain_text('直航中')

        touch(cdp, 'Start', point(canvas, (179, 342)))
        expect(header).to_contain_text('红叉')
        snap(page, 'kelp-preview')
        touch(cdp, 'Cancel')
        expect(status).to_contain_text('船体 3/3')
        for xy in [(60, 395), (300, 395), (300, 350)]:
            sail(xy)
        expect(status).to_contain_text('先碰珍珠')
        expect(score).to_have_text('0 分')
        for hp in [2, 1, 0]:
            sail((179, 342))
            expect(status).to_contain_text(f'船体 {hp}/3')
        expect(root.locator('h2')).to_have_text('本局结束')
        snap(page, 'kelp-grounded')
        press(button(root, '再玩一次'))
        expect(status).to_contain_text('船体 3/3')
        for i, name in enumerate(COVES):
            expect(root).to_have_attribute('data-chapter', name)
            bounds(root)
            snap(page, name+'-start')
            for j, path in enumerate(legs[i]):
                for n, xy in enumerate(path):
                    if (i, j, n) == (0, 0, 2):
                        # The destination lies on the far side of the bay. Pause mid-flight,
                        # then redirect the moving ship back onto this crossing.
                        page.touchscreen.tap(**point(canvas, (330, 265)))
                        expect(header).to_contain_text('直航中')
                        paused(root)
                        expect(header).to_contain_text('直航中')
                    sail(xy)
                    if (i, j, n) in [(0, 0, 1), (1, 0, 2), (2, 0, 2)]:
                        expect(header).to_contain_text('亮岛')
                        snap(page, name+'-joining')
                        page.wait_for_timeout(675)
                        snap(page, name+'-escort')
                expect(status).to_contain_text(f'护鲸 {j+1}/3 · 船体 3/3')
                expect(score).to_have_text(f'{180*(j+1)} 分')
            expect(root.locator('h2')).to_have_text('挑战成功')
            expect(status).to_contain_text('金贝 3/3')
            page.wait_for_function('peak()>.001')
            snap(page, name+'-won')
            bounds(root)
            first = save(root, '保存纪念卡', name+'-card', '.png')
            press(button(root, '回放航线'))
            page.wait_for_function('peak()>.001')
            snap(page, name+'-replay')
            assert first == save(root, '保存纪念卡', name+'-replay', '.png')
            report[name] = {'score': score.inner_text(), 'card': first}
            press(root.get_by_role('button', name=re.compile('^下一航')))
            expect(score).to_have_text('0 分')
        expect(root).to_have_attribute('data-chapter', 'kelp')
        select(root, 'dawn')
        press(button(root, '点按航行'))
        expect(button(root, '点按航行')).to_have_attribute('aria-pressed', 'true')
        sail((117, 345))
        press(button(root, '点按航行'))
        expect(status).to_contain_text('船体 3/3')

    flat = """const originalContext=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args) {
        return type.startsWith('webgl') ? null : originalContext.call(this,type,...args);
      };"""
    with opened(browser, 'whales-keys', SEA, 1440, 900, 'classic', quiet=True, setup=flat) as (page, root, report):
        canvas = root.locator('canvas[tabindex]')
        expect(root.locator('canvas[aria-hidden]')).to_have_attribute('data-model-ready', 'false')
        for i, name in enumerate(COVES):
            select(root, name)
            canvas.focus()
            for j, path in enumerate(KEY_ROUTES[i]):
                for key in path:
                    page.keyboard.press('Arrow'+ARROWS[key])
                expect(root.locator('header strong')).to_contain_text(f'护鲸 {j+1}/3 · 船体 3/3')
            expect(root.locator('h2')).to_have_text('挑战成功')
            report[name] = root.locator('header b').inner_text()
            press(button(root, '重听船号'))
            page.wait_for_function('peak()>.001')
            snap(page, name+'-flat')



def relay(browser):
    old = {'records': {'night': {'best': 720, 'wins': 4}, 'garden': 211},
           'relay': {'best': 2410, 'attempts': 8, 'clears': 3}, 'music': 42, 'sfx': 67,
           'trilogy': {'best': 9999, 'attempts': 2, 'clears': 1, 'fastest': 2.5}}
    data = {'pocket-arcade-v1': json.dumps(old), 'pocket-puzzle-WaterSort': '{"1":{"stars":2}}'}
    fixture = """if(window===top&&location.pathname==='/'&&!sessionStorage.getItem('hub.guest.v1:pocket-arcade-ten')){
      sessionStorage.setItem('hub.guest.v1:pocket-arcade-ten', JSON.stringify("""+json.dumps(data)+"""));
    }"""

    def record(page):
        guest = page.evaluate("JSON.parse(sessionStorage.getItem('hub.guest.v1:pocket-arcade-ten'))")
        assert guest['pocket-puzzle-WaterSort'] == data['pocket-puzzle-WaterSort']
        return json.loads(guest['pocket-arcade-v1'])

    with opened(browser, 'relay-touch', ARCADE, 390, 844, 'classic', setup=fixture) as (page, root, report):
        cdp = page.context.new_cdp_session(page)
        stage, title = root.locator('#stage'), root.locator('#game-title')
        pause, goal = root.locator('#pause'), root.locator('#goal')
        panel, pulse = root.locator('#panel-title'), root.locator('[data-action=pulse]')
        expect(root.locator('#record')).to_contain_text('全通 1 次')
        press(root.locator('#relay-start'))
        expect(title).to_have_text('数字群岛')
        numbers = list(map(int, re.findall(r'\d+', stage.get_attribute('aria-label'))))
        target, values = numbers[0], numbers[-6:]
        positions = [(184, 128), (184, 490), (480, 128), (480, 490), (776, 128), (776, 490)]

        def choose(win):
            chosen = next(group for group in combinations(range(6), 3)
                          if (sum(values[i] for i in group) == target) == win)
            for idx in sorted(chosen, key=values.__getitem__):
                page.touchscreen.tap(**point(stage, positions[idx], True))

        choose(False)
        expect(panel).to_have_text('这一章还差一点')
        press(button(root, '重试本章'))
        choose(True)
        expect(title).to_have_text('追星海湾')
        charts = [[(225, 160), (704, 155), (730, 460), (244, 469)],
                  [(142, 315), (420, 125), (822, 286), (488, 508)],
                  [(732, 465), (482, 148), (231, 456), (482, 371)]]
        notes = []
        for i, order in enumerate([[0, 1, 2, 3], [1, 2, 3, 0], [3, 0, 1, 2]]):
            def station(kind, n):
                touch(cdp, kind, point(stage, charts[i][n], True))

            expect(goal).to_contain_text(f'{4*i} / 12')
            if not i:
                station('Start', 0)
                station('Move', 1)
                station('Move', 2)
                station('Move', 1)
                expect(stage).to_have_attribute('aria-label', re.compile('航线 1、2。'))
                touch(cdp, 'Cancel')
                expect(stage).not_to_have_attribute('aria-label', re.compile('航线'))
                expect(goal).to_contain_text('0 / 12')
                expect(root.locator('#countdown')).to_have_text('45 秒')
            station('Start', order[0])
            for n in order[1:]:
                station('Move', n)
            expect(stage).to_have_attribute('aria-label', re.compile('航线 '+'、'.join(str(n+1) for n in order)))
            snap(page, 'traced-'+str(i))
            touch(cdp, 'End')
            press(pulse)
            expect(pulse).to_be_disabled()
            if not i:
                press(pause)
                expect(panel).to_have_text('已暂停')
                left = root.locator('#countdown').inner_text()
                before = goal.inner_text()
                page.wait_for_timeout(1250)
                expect(root.locator('#countdown')).to_have_text(left)
                expect(goal).to_have_text(before)
                assert stage.evaluate('()=>peak()') < .001
                press(button(root, '继续游戏'))
            notes.extend((n+i+1) % 3 for n in order)
            if i < 2:
                expect(goal).to_contain_text(f'{4*i+4} / 12', timeout=12000)
                expect(stage).not_to_have_attribute('aria-label', re.compile('航线'))
                expect(pulse).to_be_enabled()
        expect(title).to_have_text('林间风铃', timeout=12000)
        for _ in range(3):
            press(root.locator('#controls [data-current=false]').first)
        expect(panel).to_have_text('这一章还差一点')
        press(button(root, '重试本章'))
        for note in notes:
            current = root.locator('#controls [data-current=true]')
            assert current.get_attribute('data-action') == str(note)
            press(current)
        expect(panel).to_have_text('星海三章 · 全通')
        assert root.locator('#song [data-note]').evaluate_all('s=>s.map(e=>+e.dataset.note)') == notes
        snap(page, 'relay-complete')
        song = save(root, '保存音乐 · WAV', 'relay', '.wav', True)
        save(root, '保存铃谱 · MIDI', 'relay', '.mid', True)
        assert list((args.out/'relay.mid').read_bytes()[34:130:8]) == [[69, 74, 78][n] for n in notes]
        press(button(root, '把铃谱变成对奏挑战'))
        duet = root.locator('#tide')
        snap(page, 'duet')
        press(root.locator('#tide-copy'))
        share_url = duet.evaluate('()=>window.copied')
        assert urlsplit(share_url).netloc == urlsplit(args.base).netloc
        assert 'tide' in urlsplit(share_url).fragment
        for _ in range(16):
            if root.locator('#tide-save').is_visible():
                break
            press(root.locator('#tide-hint'))
            press(root.locator('#tide-strings .suggested'))
        expect(root.locator('#tide-info')).to_contain_text('对奏完成')
        answer = save(duet, '保存合奏', 'duet', '.wav', True)
        assert song != answer
        snap(page, 'duet-won')
        press(button(duet, '离开对奏'))
        press(root.locator('#overlay').get_by_role('button', name='返回大厅'))
        expect(root.locator('#record')).to_contain_text('全通 2 次')
        expected = {**old, 'trilogy': {**old['trilogy'], 'attempts': 3, 'clears': 2}}
        assert record(page) == expected, record(page)
        report.update(notes=notes, score=expected['trilogy'], duet=answer, song=song)

    with opened(browser, 'relay-keys', ARCADE, 1440, 900, 'cozy', quiet=True, setup=fixture) as (page, root, report):
        press(root.locator('[data-run=night]'))
        stage, goal = root.locator('#stage'), root.locator('#goal')
        p = point(stage, (225, 160), True)
        page.mouse.move(**p)
        page.mouse.down()
        page.mouse.move(**point(stage, (704, 155), True))
        expect(stage).to_have_attribute('aria-label', re.compile('航线 1、2。'))
        page.mouse.move(**point(stage, (480, 320), True))
        page.mouse.up()
        expect(stage).not_to_have_attribute('aria-label', re.compile('航线'))
        for i in range(3):
            stage.focus()
            keyboard = page.keyboard
            keyboard.press('1')
            if not i:
                keyboard.press('3')
                keyboard.press('Backspace')
                expect(stage).to_have_attribute('aria-label', re.compile('航线 1。'))
            for key in ['2', '3', '4', 'Space']:
                keyboard.press(key)
            if i < 2:
                expect(goal).to_contain_text(f'{4*i+4} / 12', timeout=10000)
        expect(root.locator('#panel-title')).to_have_text('练习完成', timeout=10000)
        snap(page, 'practice-complete')
        press(root.locator('#overlay').get_by_role('button', name='返回大厅'))
        assert record(page) == old
        report['practice'] = 'no changes'



def visibility(browser):
    # A managed Playwright page keeps focus emulation on. Use an isolated target
    # as in verify-novel-shelf.py to obtain actual Chrome visibility events.
    session = browser.new_browser_cdp_session()
    send = session.send
    context = send('Target.createBrowserContext')['browserContextId']
    tab = {'url': 'about:blank', 'browserContextId': context}
    first = send('Target.createTarget', tab)['targetId']
    target = send('Target.attachToTarget', {'targetId': first})['sessionId']
    result = {}

    def receive(event):
        message = json.loads(event['message'])
        if 'id' in message:
            result[message['id']] = message

    session.on('Target.receivedMessageFromTarget', receive)

    def call(method, **params):
        command = json.dumps({'id': 1, 'method': method, 'params': params})
        send('Target.sendMessageToTarget', {'sessionId': target, 'message': command})
        until = time.monotonic() + 10
        while 1 not in result:
            assert time.monotonic() < until, method
            send('Browser.getVersion')
        response = result.pop(1)
        assert 'result' in response, response
        return response['result']

    def read(js):
        answer = call('Runtime.evaluate', expression=js, returnByValue=True)
        assert 'exceptionDetails' not in answer, answer
        return answer['result'].get('value')

    def wait(js):
        until = time.monotonic()+18
        while not read('Boolean('+js+')'):
            assert time.monotonic() < until, js
            time.sleep(.06)

    def click(selector, u=.5, v=.5):
        position = read(f"""(()=>{{
          const r=document.querySelector('{selector}').getBoundingClientRect();
          return {{x:r.left+r.width*{u},y:r.top+r.height*{v}}}
        }})()""")
        for kind in ['mousePressed', 'mouseReleased']:
            call('Input.dispatchMouseEvent', type=kind, button='left', clickCount=1, **position)

    observer = OBSERVE + """
      const originalFetch=window.fetch;
      window.denied=[];
      window.fetch=(input,init={})=>{
        const url=new URL(input.url||input,location.href);
        if((init.method||input.method||'GET')==='GET' && url.origin===location.origin){
          if (url.pathname==='/api/hub/session')return Promise.resolve(Response.json({authenticated:false,userId:null}));
          if (!url.pathname.startsWith('/api/'))return originalFetch(input,init);
        }
        denied.push(url.pathname);
        return Promise.reject(new Error('Unexpected fetch'));
      };
    """
    try:
        call('Page.enable')
        call('Page.addScriptToEvaluateOnNewDocument', source=observer)
        call('Network.enable')
        call('Network.setBlockedURLs', urls=['https://*', args.base+'/api/*'])
        for app, chart, x, y in [(SEA, 'kelp', 120, 265), (ISLAND, 'frost', 99, 162)]:
            call('Page.navigate', url=f'{args.base}/?space=play&app={app}#chart={chart}')
            wait(f"""document.querySelector('[data-chapter="{chart}"] header button:enabled')""")
            if app == SEA:
                wait("document.querySelector('canvas[data-model-ready]')")
            read('log.changes=[]')
            click('[data-short-game] canvas[tabindex]', x/360, y/420)
            wait('meters.size>0&&peak()>.001')
            second = send('Target.createTarget', tab)['targetId']
            send('Target.activateTarget', {'targetId': second})
            wait('document.hidden&&[...meters.keys()].every(c=>c.state==="suspended")')
            frames = read('log.frames')
            time.sleep(.25)
            assert read('log.frames') == frames
            send('Target.activateTarget', {'targetId': first})
            wait("""!document.hidden&&document.querySelector('[data-short-game] h2')?.textContent==='已暂停'""")
            events = read('log.changes.filter(e=>e[0]==="visibilitychange")')
            assert events == [['visibilitychange', True, True], ['visibilitychange', False, True]], events
            assert not read('denied.length')
            assert read('peak()') == 0
            click('[data-short-game] header [aria-label="继续游戏"]')
            wait(f'peak()>.001&&log.frames>{frames}')
            send('Target.closeTarget', {'targetId': second})
            checks.append({'case': 'visibility-'+chart, 'events': events, 'framesWhileHidden': 0})
            print(checks[-1], flush=True)
    finally:
        send('Target.disposeBrowserContext', {'browserContextId': context})
        session.detach()



def layout(browser):
    sizes = [(320, 568, 'night-harbor'), (390, 844, 'cozy'), (812, 375, 'kinetic'), (1440, 900, 'classic')]
    for app, start, routes in [(ISLAND, 'isles', GARDENS), (SEA, 'dawn', COVES+['dusk', 'mist', 'starlight'])]:
        for w, h, theme in sizes:
            name = f'{start}-{w}'
            with opened(browser, name, app, w, h, theme, 'missing') as (page, root, report):
                expect(root).to_have_attribute('data-chapter', start)
                bounds(root)
                snap(page, name+'-start')
                menu, dialog = root.locator('button[aria-haspopup=dialog]'), root.locator('dialog')
                press(menu)
                expect(dialog.locator('button[data-chart]')).to_have_count(len(routes)+1)
                expect(dialog.locator('button[aria-current]')).to_have_count(1)
                snap(page, name+'-map')
                for item in dialog.locator('button').all():
                    item.scroll_into_view_if_needed()
                    rect = item.bounding_box()
                    assert rect['width'] >= 44 and rect['height'] >= 44, rect
                    assert item.evaluate("""e=>{
                      const r=e.getBoundingClientRect();
                      return e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1&&
                             e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
                    }"""), (item.inner_text(), rect)
                page.keyboard.press('Escape')
                expect(dialog).to_have_count(0)
                for chart in reversed(routes):
                    select(root, chart)
                    bounds(root)
                snap(page, name+'-selected')
                press(menu)
                press(dialog.get_by_role('button', name=re.compile('^复制')))
                copied = f'{args.base}/?space=play&app={app}#chart={routes[0]}'
                expect(button(dialog, '已复制')).to_be_visible()
                assert page.evaluate('window.copied') == copied
                page.evaluate('window.deny=true')
                press(button(dialog, '已复制'))
                expect(dialog.locator('input')).to_have_value(copied)
                press(button(dialog, '选中下方链接，手动复制'))
                assert dialog.locator('input').evaluate('e=>e.selectionStart===0&&e.selectionEnd===e.value.length')
                snap(page, name+'-denied')
                press(button(dialog, '返回本局'))
                report.update(checked=[start, *routes], link=copied)
                if w == 390:
                    other = page.context.new_page()
                    other.goto(copied, wait_until='domcontentloaded')
                    target = other.locator('[data-short-game]')
                    expect(target).to_have_attribute('data-chapter', routes[0], timeout=12000)
                    other.reload(wait_until='domcontentloaded')
                    expect(target).to_have_attribute('data-chapter', routes[0], timeout=12000)
                    other.close()
                    page.bring_to_front()
                    snap(page, name+'-back')
                    board = root.locator('canvas[tabindex]')
                    xy = (120, 265) if app == SEA else (153, 324)
                    page.touchscreen.tap(**point(board, xy))
                    page.wait_for_function('peak()>.001')
                    expect(root.locator('header')).not_to_contain_text('直航中')
                    status = root.locator('header strong')
                    old = status.inner_text()
                    press(button(root, '静音'))
                    page.wait_for_function('peak()<.001')
                    press(button(root, '开启声音'))
                    page.wait_for_function('peak()>.001')
                    press(page.locator('button[aria-controls="hub-module-tools"]'))
                    expect(page.locator('#hub-module-tools')).to_be_visible()
                    page.wait_for_timeout(200)
                    frames = page.evaluate('log.frames')
                    page.wait_for_timeout(200)
                    assert page.evaluate('log.frames') == frames
                    press(page.locator('#hub-module-tools button[aria-label="收起工作台菜单"]'))
                    page.set_viewport_size({'width': 844, 'height': 390})
                    page.wait_for_timeout(180)
                    bounds(root)
                    expect(status).to_have_text(old)
                    snap(page, name+'-rotated')
                    page.set_viewport_size({'width': w, 'height': h})
                    expect(status).to_have_text(old)
                    report.update(rotate=True, reload=True)
                if w in [320, 812]:
                    board = root.locator('canvas[tabindex]')
                    if app == ISLAND:
                        for _ in range(3):
                            board.press('Space')
                    else:
                        board.focus()
                        for key in ''.join(KEY_ROUTES[0]):
                            page.keyboard.press('Arrow'+ARROWS[key])
                    expect(root.locator('h2')).to_have_text('挑战成功')
                    bounds(root)
                    snap(page, name+'-narrow-win')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5173')
    parser.add_argument('--out', type=Path, default=Path('outputs/v10/pockets'))
    parser.add_argument('--case', choices=['gardens', 'whales', 'relay', 'layout', 'visibility'])
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in ('127.0.0.1', 'localhost', '::1'):
        parser.error('Provide a local test server')
    args.out.mkdir(parents=True, exist_ok=True)
    checks = []
    with sync_playwright() as p:
        chrome = p.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader', '--no-proxy-server'])
        for scenario in [gardens, whales, relay, layout, visibility]:
            if not args.case or args.case == scenario.__name__:
                scenario(chrome)
        assert checks
        result = {'browser': chrome.version, 'checks': checks}
        (args.out/((args.case or 'results')+'.json')).write_text(
            json.dumps(result, indent=2, ensure_ascii=False), encoding='utf-8')
        chrome.close()
