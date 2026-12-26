"""Play village pool through the hub iframe. Import earn(page) for a shared trip."""
import argparse
import base64
import json
import re
import time
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright

APP = 'xilizhuang-koutou'
FRAME = f'iframe[data-module="{APP}"]'
# Visible centres on the original three-ball table, in units of a 20 x 10 cloth.
SHOTS = [(6, 3), (8.5, -2.5), (-6.4, 3.2)]


class Pool:
    def __init__(self, page: Page, out=None):
        self.page = page
        self.frame = page.frame_locator(FRAME)
        self.table = self.frame.locator('.cr-table')
        self.panel = self.frame.locator('.xt-pool')
        self.canvas = self.panel.locator('canvas')
        self.touch = page.evaluate('navigator.maxTouchPoints > 0')
        self.out = out

    def snap(self, name):
        if self.out:
            width = self.page.viewport_size['width']
            self.page.screenshot(path=self.out / f'{width}-{name}.png')

    def activate(self, target):
        if self.touch:
            target.tap()
        else:
            target.click()

    def address(self, mode):
        expect(self.page).to_have_url(re.compile(r'[?&]map=' + mode + r'(?:[&#]|$)'), timeout=20000)

    def sandbox(self):
        self.address('sandbox')
        expect(self.table).to_have_attribute('data-mode', 'sandbox', timeout=40000)
        expect(self.table.locator('.cr-busy[hidden]')).to_be_attached(timeout=40000)
        expect(self.table.locator('.cr-land')).to_be_visible()
        expect(self.table).to_have_attribute('data-houses', re.compile(r'[1-9]\d*'), timeout=40000)
        expect(self.table.locator('.cr-alert')).to_be_hidden()

    def menu(self):
        self.activate(self.table.locator('[data-cr=games]'))
        expect(self.table.locator('.cr-games')).to_be_visible()
        return self.table.locator('.cr-list [data-visit=pool]')

    def enter(self, stamped):
        entry = self.menu()
        expect(entry.locator('em')).to_have_count(int(stamped))
        self.activate(entry)

    def leave(self, name):
        self.activate(self.panel.locator('[data-exit]'))
        self.sandbox()
        entry = self.menu()
        expect(entry.locator('em')).to_have_text('已盖印')
        self.snap('stamp-' + name)
        self.activate(self.table.locator('.cr-games [data-cr=close]'))
        expect(self.table.locator('.cr-games')).to_be_hidden()
        self.sandbox()

    def ready(self):
        self.address('pool')
        expect(self.panel.locator('[data-shoot]')).to_be_enabled(timeout=30000)
        expect(self.panel.locator('strong')).to_have_text('进球 0 / 3')
        expect(self.panel.locator('span')).to_have_text('余 6 杆')
        view = self.panel.locator('[data-view]')
        if view.inner_text() == '俯视':
            self.activate(view)
            # The camera interpolates for 270 ms. The label changes immediately.
            self.page.wait_for_timeout(350)
        expect(view).to_have_text('斜视')

    def aim(self, x, y):
        box = self.canvas.bounding_box()
        w, h = box['width'], box['height']
        portrait = h > w
        scale = min(w / (13.75 if portrait else 24), h / (24 if portrait else 13.75))
        px = box['x'] + w/2 + scale * (-y if portrait else x)
        py = box['y'] + h/2 - scale * (x if portrait else y)
        if self.touch:
            self.page.touchscreen.tap(px, py)
        else:
            self.page.mouse.click(px, py)

    def adjust(self):
        self.aim(*SHOTS[0])
        self.canvas.press('ArrowLeft')
        angled = self.canvas.screenshot()
        self.canvas.press('ArrowRight')
        if self.canvas.screenshot() == angled:
            raise AssertionError('方向键未改变瞄准线')
        self.canvas.press('ArrowUp')
        expect(self.panel.locator('input')).to_have_value('66')
        expect(self.panel.locator('label')).to_contain_text('66%')
        self.snap('aim-' + ('solo' if self.panel.locator('select').is_visible() else 'duel'))

    def clear(self, pair=False):
        scores = []
        for i, target in enumerate(SHOTS):
            if i == 0 and not self.touch:
                self.adjust()
                self.canvas.press('Space')
            else:
                self.aim(*target)
                if i == 0:
                    expect(self.panel.locator('input')).to_have_value('64')
                    self.snap('aim-duel' if pair else 'aim-solo')
                self.activate(self.panel.locator('[data-shoot]'))
            expect(self.panel.locator('[data-shoot]')).to_be_disabled()
            score = ['一号 1 ∶ 0 二号', '一号 1 ∶ 1 二号', '一号 2 ∶ 1 二号'][i] if pair else f'进球 {i+1} / 3'
            turn = ['二号 · ', '一号 · ', ''][i] if pair else ''
            expect(self.panel.locator('strong')).to_have_text(score, timeout=15000)
            expect(self.panel.locator('span')).to_have_text(f'{turn}余 {5-i} 杆')
            expect(self.panel.locator('output')).to_contain_text('进 1 球')
            scores.append(self.panel.locator('aside').inner_text())
            if pair and i == 0:
                self.snap('second-player')
        dialog = self.panel.locator('article:not([data-guide])')
        expect(dialog.locator('h3')).to_have_text('一号胜' if pair else '清台成功')
        expect(dialog.locator('div')).to_have_text('3 杆 · 200 分' if pair else '3 杆 · 450 分')
        self.snap('duel' if pair else 'solo')
        return scores


def earn(page: Page, *, out=None):
    """Win the default rack and return to the 3D map. Touch devices use taps only."""
    pool = Pool(page, out)
    pool.ready()
    scores = pool.clear()
    pool.leave('solo')
    return scores


def run(browser, base, out, width):
    touch = width == 390
    context = browser.new_context(viewport={'width': width, 'height': 844 if touch else 900},
                                  is_mobile=touch, has_touch=touch,
                                  reduced_motion='reduce' if touch else 'no-preference')
    page = context.new_page()
    page.set_default_timeout(20000)
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    pool = Pool(page, out)
    try:
        page.goto(f'{base}/?app={APP}&map=sandbox', wait_until='domcontentloaded')
        pool.sandbox()
        pool.snap('start')
        pool.enter(False)
        solo = earn(page, out=out)
        pool.snap('returned')
        pool.enter(True)
        pool.ready()
        pool.activate(pool.panel.locator('[data-mode]'))
        expect(pool.panel.locator('span')).to_have_text('一号 · 余 6 杆')
        duel = pool.clear(pair=True)
        pool.activate(pool.panel.locator('[data-replay]'))
        expect(pool.panel.locator('strong')).to_have_text('一号 0 ∶ 0 二号')
        expect(pool.panel.locator('span')).to_have_text('一号 · 余 6 杆')
        expect(pool.panel.locator('input')).to_have_value('64')
        expect(pool.panel.locator('[data-shoot]')).to_be_enabled()
        pool.snap('replay')
        pool.leave('duel')
        if errors:
            raise AssertionError(errors)
        return dict(width=width, touch=touch, solo=solo, duel=duel, stamp='已盖印', url=page.url)
    except Exception:
        pool.snap('failure')
        raise
    finally:
        context.close()


def check_background(browser, base, out):
    """Use native Chrome tabs. Playwright-managed pages emulate continuous focus."""
    session = browser.new_browser_cdp_session()
    context = session.send('Target.createBrowserContext')['browserContextId']

    def tab(url):
        return session.send('Target.createTarget', {'browserContextId': context, 'url': url})['targetId']

    try:
        other = tab('about:blank')
        target = tab(f'{base}/?app={APP}&map=pool')
        session_id = session.send('Target.attachToTarget', {'targetId': target})['sessionId']
        replies = {}

        def receive(event):
            if event['sessionId'] == session_id:
                message = json.loads(event['message'])
                if 'id' in message:
                    replies[message['id']] = message

        session.on('Target.receivedMessageFromTarget', receive)
        sequence = 0

        def send(method, **params):
            nonlocal sequence
            sequence += 1
            payload = json.dumps(dict(id=sequence, method=method, params=params))
            session.send('Target.sendMessageToTarget', {'sessionId': session_id, 'message': payload})
            deadline = time.monotonic() + 10
            while sequence not in replies:
                if time.monotonic() > deadline:
                    raise TimeoutError(method)
                time.sleep(.01)
                session.send('Browser.getVersion')
            reply = replies.pop(sequence)
            if 'error' in reply:
                raise RuntimeError(reply['error'])
            return reply['result']

        # Read DOM geometry and live text only. All interaction goes through Chrome input.
        observation = """(() => {
          const frame = document.querySelector('iframe[data-module="xilizhuang-koutou"]')
          const doc = frame?.contentDocument
          const board = doc?.querySelector('.xt-pool')
          if (!board) return null
          const button = board.querySelector('[data-shoot]')
          const rect = button.getBoundingClientRect(), host = frame.getBoundingClientRect()
          const x = rect.x+rect.width/2, y = rect.y+rect.height/2
          return {x:host.x+x, y:host.y+y,
            exposed:document.elementFromPoint(host.x+x,host.y+y)===frame && doc.elementFromPoint(x,y)===button,
            visible:document.visibilityState, game:doc.visibilityState, disabled:button.disabled,
            score:board.querySelector('strong').innerText, note:board.querySelector('output').innerText}
        })()"""

        def wait_for(predicate, timeout=12):
            end = time.monotonic() + timeout
            while True:
                result = send('Runtime.evaluate', expression=observation, returnByValue=True)
                state = result['result'].get('value')
                if state and predicate(state):
                    return state
                if time.monotonic() > end:
                    raise AssertionError(result)
                time.sleep(.06)

        ready = wait_for(lambda s: s['exposed'] and not s['disabled'] and s['game'] == 'visible', 40)
        (out / 'before-switch.png').write_bytes(base64.b64decode(send('Page.captureScreenshot')['data']))
        for action in ('mousePressed', 'mouseReleased'):
            send('Input.dispatchMouseEvent', type=action, button='left', clickCount=1,
                 x=ready['x'], y=ready['y'])
        started = wait_for(lambda s: s['note'] == '出杆中…')
        session.send('Target.activateTarget', {'targetId': other})
        hidden = wait_for(lambda s: s['game'] == s['visible'] == 'hidden')
        time.sleep(2.5)
        still = wait_for(lambda s: s['game'] == 'hidden')
        if still != hidden or not still['disabled'] or still['note'] != '出杆中…' or still['score'] != '进球 0 / 3':
            raise AssertionError((hidden, still))
        session.send('Target.activateTarget', {'targetId': target})
        resumed = wait_for(lambda s: s['game'] == 'visible' and not s['disabled'] and s['score'] == '进球 1 / 3')
        return dict(started=started, hidden=hidden, after_2500ms=still, resumed=resumed)
    finally:
        session.send('Target.disposeBrowserContext', {'browserContextId': context})
        session.detach()


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', default='http://127.0.0.1:49411')
    parser.add_argument('--out', type=Path, default=Path('outputs/v9/run-pool'))
    parser.add_argument('--width', type=int, choices=(390,1440))
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    base = args.base.rstrip('/')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader'])
        try:
            for width in ([args.width] if args.width else [390,1440]):
                result = run(browser, base, args.out, width)
                (args.out / f'{width}.json').write_text(json.dumps(result,ensure_ascii=False,indent=2),encoding='utf-8')
                print(width, 'solo 450, duel 200, replay and stamp OK', flush=True)
            visibility = check_background(browser, base, args.out)
            (args.out / 'visibility.json').write_text(json.dumps(visibility, ensure_ascii=False, indent=2), encoding='utf-8')
            print('background pause and resume OK', flush=True)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
