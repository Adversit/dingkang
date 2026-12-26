"""Exercise the local hub with real app auth handlers and synthetic users only."""
import argparse
from html import escape
import json
from pathlib import Path
import runpy
import subprocess
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
identity = runpy.run_path(str(ROOT / 'scripts/verify-identity-pass.py'))
Workspace = identity['Workspace']
SESSION = identity['SESSION']
MAP_APP = 'xilizhuang-koutou'
PERSONAL = '/?space=personal&style=classic'


class BrowserLogin(Workspace):
    """Reuse 010's synthetic state API. Auth requests go through a single in-memory SSR jar."""

    def __init__(self, browser, width, base, out):
        # The 010 helper reads these two globals when launched as a CLI.
        Workspace.route.__globals__.update(BASE=base, OUT=out)
        super().__init__(browser, width)
        self.base = base
        self.worker = subprocess.Popen(
            ['node', 'tests/v9-separate-users.test.mjs', '--browser-fixture'], cwd=ROOT,
            stdin=subprocess.PIPE, stdout=subprocess.PIPE, encoding='utf-8', text=True)
        self.ids = self.call('members')
        self.owner = None
        self.actor = 0
        self.returns = []
        self.session_history = []
        self.states = {(user, identity['CALENDAR']): dict(values=identity['calendar'](alias), revision=1)
                       for user, alias in zip(self.ids, (identity['A'], identity['B']))}

    def call(self, op, **kwargs):
        print(json.dumps(dict(op=op, **kwargs)), file=self.worker.stdin, flush=True)
        response = self.worker.stdout.readline()
        if not response:
            raise RuntimeError('Offline login fixture failed at '+op)
        return json.loads(response)

    def route(self, route):
        request = route.request
        url = urlsplit(request.url)
        if (url.scheme, url.netloc) != ('http', urlsplit(self.base).netloc):
            self.errors.append('Unexpected origin')
            return route.abort()
        if url.path == SESSION and request.method == 'GET':
            reply = self.call('session')
            self.owner = reply['data']['userId']
            if not self.session_history or self.session_history[-1] != self.owner:
                self.session_history.append(self.owner)
            return route.fulfill(json=reply['data'], headers={
                'X-Workspace-Login': reply['hint'], 'Cache-Control': 'private, no-store'})
        if url.path not in ('/auth/workspace', '/signin-with-chatgpt', '/signout-with-chatgpt',
                             '/auth/workspace/callback'):
            return super().route(route)
        if url.path == '/auth/workspace/callback':
            assert request.method == 'GET' and url.query == 'code=synthetic-response'
            target = self.call('complete')
        elif request.method == 'GET':
            page = self.call('screen', path=url.path+'?'+url.query)
            return route.fulfill(content_type='text/html; charset=utf-8', body=page['html'],
                                 headers={'Content-Security-Policy': page['policy'], 'Cache-Control': 'no-store'})
        else:
            assert request.method == 'POST' and request.headers.get('origin') == self.base
            action = parse_qs(url.query)['action'][0]
            assert action in ('chatgpt', 'signout')
            fields = parse_qs(request.post_data)
            assert set(fields) <= {'consent', 'return_to'}
            form = {k: v[0] for k, v in fields.items()}
            if action == 'chatgpt':
                provider = self.call('consent', actor=self.actor, form=form)
                # The synthetic provider finishes locally. No real OAuth redirect or user token.
                return self.redirect(route, provider['callback']+'?code=synthetic-response')
            target = self.call('logout', form=form)
        assert target['status'] == 303
        self.returns.append(target['location'])
        return self.redirect(route, target['location'])

    @staticmethod
    def redirect(route, path):
        # New local document request so Playwright intercepts every redirect hop.
        assert path.startswith('/') and not path.startswith('//') and '\\' not in path
        route.fulfill(content_type='text/html; charset=utf-8', headers={'Cache-Control':'no-store'},
                      body='<meta http-equiv="refresh" content="0;url='+escape(path)+'">')

    def close(self):
        self.worker.stdin.close()
        code = self.worker.wait(timeout=10)
        super().close()
        assert code == 0


def verify(browser, width, base, out, mode):
    ws = BrowserLogin(browser, width, base, out)
    page = ws.context.new_page()
    page.set_default_timeout(20000)
    page.set_default_navigation_timeout(45000)
    page.on('pageerror', lambda e: ws.errors.append(str(e)[:140]))
    calendar = page.locator('#workspace-calendar')
    titles = list(identity['TITLES'].values())
    sign_in = '使用 ChatGPT 登录'

    def press(control):
        if width < 900:
            control.tap()
        else:
            control.click()

    def button(root, name):
        return root.get_by_role('button', name=name, exact=True)

    def settings():
        if page.locator('.hub-account-trigger').is_visible():
            press(page.locator('.hub-account-trigger'))
        else:
            press(button(page, '导航与账号'))
            press(button(page.locator('#hub-mobile-nav'), '外观与账号'))

    def auth(control, entering):
        before = page.url.removeprefix(base)
        completed = len(ws.returns)
        press(control)
        heading = '登录工作空间' if entering else '退出工作空间'
        expect(page.get_by_role('heading', name=heading, exact=True)).to_be_visible()
        expect(page.locator('input[name=return_to]').first).to_have_value(before)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        if not completed:
            ws.capture(page, 'signin')
        elif completed == 1:
            ws.capture(page, 'signout')
        if entering:
            expect(page.locator('[data-oai-siwc-button]')).to_have_count(1)
        press(button(page, '使用 ChatGPT 继续' if entering else '确认退出'))
        expect(page).to_have_url(base+before, timeout=45000)
        assert ws.returns[completed:] == [before]

    def check(day):
        if day is None:
            expect(button(calendar, sign_in)).to_be_visible(timeout=35000)
            for title in titles:
                expect(calendar).not_to_contain_text(title)
            assert ws.owner is None
        else:
            expect(calendar).to_contain_text(titles[day], timeout=35000)
            expect(calendar).not_to_contain_text(titles[1-day])
            assert ws.owner == ws.ids[day]
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')
        assert not ws.errors, ws.errors

    try:
        if mode:
            page.goto(base+'/?app='+MAP_APP+'&map='+mode, wait_until='domcontentloaded')
            frame = page.locator('iframe[data-module="'+MAP_APP+'"]').content_frame
            # This game handles access denial with its own transient journey (game.mjs).
            def check_map(user):
                table = frame.locator('.cr-table')
                expect(table).to_have_attribute('data-mode', mode, timeout=40000)
                expect(table.locator('.cr-busy[hidden]')).to_be_attached(timeout=40000)
                expect(page.locator('.hub-game-bar')).to_have_attribute('aria-busy', 'false', timeout=40000)
                expect(page.locator('.hub-frame-loading')).to_have_count(0)
                status = frame.locator('body').evaluate("""async () => {
                  const store = window.HubStorage;
                  const failure = await store.ready.then(() => null, error => error.name);
                  return [failure, store.userId];
                }""")
                assert status == ['SecurityError' if user is None else None, user]
                assert ws.owner == user
                assert parse_qs(urlsplit(page.url).query)['map'] == [mode]
                ws.capture(page, mode+('-guest' if user is None else '-return'))

            check_map(None)
            press(page.locator('.hub-module-launcher'))
            press(button(page.locator('#hub-module-tools'), '外观与账号'))
            auth(button(page.locator('dialog.hub-settings'), sign_in), True)
            check_map(ws.ids[0])
        page.goto(base+PERSONAL, wait_until='domcontentloaded')
        if not mode:
            check(None)
        for step, actor in enumerate((0,1,0)):
            ws.actor = actor
            if step or not mode:
                auth(button(calendar, sign_in), True)
            check(actor)
            ws.capture(page, ('first-a','second-b','return-a')[step])
            settings()
            auth(button(page.locator('dialog.hub-settings'), '退出'), False)
            check(None)
        ws.capture(page, 'signed-out')
        a,b = ws.ids
        assert ws.session_history == [None,a,None,b,None,a,None]
        assert not ws.writes, 'Viewing calendars and switching accounts must not change saved data'
        print('PASS', width, mode or 'calendar', 'guest > A > guest > B > guest > A > guest',
              'returns', len(ws.returns), 'writes', len(ws.writes), flush=True)
    except Exception:
        ws.capture(page, 'failure')
        print('FAIL', width, ws.errors, flush=True)
        raise
    finally:
        ws.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:49411')
    parser.add_argument('--out', type=Path, default=Path('outputs/v9/authcheck'))
    parser.add_argument('--widths', nargs='+', type=int, choices=[390,1440], default=[390,1440])
    parser.add_argument('--map', choices=['sandbox','flight'], help='Start the first sign-in in the hometown map')
    args = parser.parse_args()
    address = urlsplit(args.base)
    if (address.scheme != 'http' or address.hostname not in ('localhost','127.0.0.1') or
            address.username or address.password or address.path.strip('/') or address.query or address.fragment):
        parser.error('Expected a loopback preview origin')
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', headless=True, args=['--no-proxy-server'])
        print('Chrome',chrome.version, flush=True)
        for width in args.widths:
            verify(chrome,width,args.base.rstrip('/'),args.out,args.map)
        chrome.close()
