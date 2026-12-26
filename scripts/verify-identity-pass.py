"""Chrome, synthetic accounts and intercepted local requests only. No login tokens."""
import argparse
import json
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

DAY = datetime.now(timezone(timedelta(hours=8))).date().isoformat()
SESSION = '/api/hub/session'
LAB = 'agent-architecture-journey'
STORAGE = 'dk_agent_lab_v3_state'
CALENDAR = 'hub-workspace-calendar'
A, B = 'fixture-A', 'fixture-B'
NAMES = {A:'用户甲', B:'用户乙', None:None}
TITLES = {A:'甲的采访计划', B:'乙的读书会'}


def calendar(owner):
    timestamp = DAY+'T08:00:00Z'
    plan = dict(id='fixture', date=DAY, title=TITLES[owner], note='', status='in_progress',
                createdAt=timestamp, updatedAt=timestamp)
    return {'schemaVersion':'1','month:'+DAY[:7]:json.dumps(dict(plans=[plan], records=[]))}


class Workspace:
    def __init__(self, browser, width):
        self.width = width
        self.context = browser.new_context(viewport={'width':width,'height':844},
            is_mobile=width < 900, has_touch=width < 900, locale='zh-CN', timezone_id='Asia/Shanghai',
            service_workers='block', reduced_motion='reduce')
        self.context.route('**/*', self.route)
        self.owner, self.login = A, 'chatgpt'
        self.mode = self.pending = None
        self.states = {(who,CALENDAR):dict(values=calendar(who),revision=1) for who in (A,B)}
        self.errors, self.writes, self.probes = [], [], 0

    def route(self, route):
        request = route.request
        url = urlsplit(request.url)
        path = url.path
        owner = self.owner
        if url.netloc == urlsplit(BASE).netloc and url.scheme == 'http':
            if request.method == 'GET' and not path.startswith(('/api/', '/auth/', '/signin', '/signout')):
                return route.continue_()
            if path == SESSION and request.method == 'GET':
                self.probes += 1
                headers = {'X-Workspace-Login':self.login} if self.login else {}
                session = dict(authenticated=bool(owner), userId=owner, displayName=NAMES[owner])
                if self.mode == 'fault':
                    return route.fulfill(status=503, json=dict(error='暂时无法核实账号，请稍后重试。'))
                if self.mode == 'malformed':
                    return route.fulfill(json={'authenticated':True})
                if self.mode == 'hold':
                    self.pending = route, session
                    self.mode = None
                    return
                return route.fulfill(headers=headers, json=session)
            if path == '/api/hub/recommend':
                return route.fulfill(json={'enabled':False})
            if owner and request.headers.get('x-hub-user-id') == owner:
                if path == '/api/hub/health':
                    return route.fulfill(json={'ok':True})
                if path == '/api/hub/files' and request.method == 'GET':
                    return route.fulfill(json=dict(files=[],hasMore=False,nextBefore=None))
                if path.startswith('/api/hub/state/'):
                    module = path.split('/')[-1]
                    state = self.states.setdefault((owner,module),dict(values={},revision=0))
                    if request.method == 'GET':
                        return route.fulfill(json=state)
                    if request.method == 'PUT' and module in (LAB, 'hub-preferences'):
                        body = request.post_data_json
                        if body['expectedRevision'] != state['revision']:
                            return route.fulfill(status=409, json={'current':state})
                        self.writes.append((owner,module,body['values']))
                        state.update(revision=state['revision']+1,values=body['values'])
                        if self.mode == 'hold-preference' and module == 'hub-preferences':
                            self.pending = route, state
                            self.mode = None
                            return
                        return route.fulfill(json=state)
            if path.startswith('/api/hub/state/') and request.method == 'GET':
                self.errors.append(('wrong owner read',path))
                return route.fulfill(status=401, json={'error':'identity changed'})
        self.errors.append((request.method,path))
        route.abort()

    def open(self, query):
        page = self.context.new_page()
        page.on('pageerror',lambda error:self.errors.append(str(error)[:150]))
        page.set_default_timeout(9000)
        page.goto(BASE+'/?'+query, wait_until='domcontentloaded')
        return page

    def capture(self, page, name):
        page.screenshot(path=OUT/f'{name}-{self.width}.png')

    def close(self):
        self.context.close()
        assert not self.errors,self.errors


def check_calendar(ws):
    page = ws.open('space=personal&style='+('classic' if ws.width > 900 else 'night-harbor'))
    cal = page.locator('#workspace-calendar')
    entry = cal.locator('[data-calendar-quick-add]')
    expect(cal).to_contain_text(TITLES[A], timeout=25000)
    draft = '明天上午整理甲的访谈，下午做周报'
    entry.fill(draft)
    ws.capture(page,'a-draft')
    for mode in ('fault','malformed'):
        ws.mode = mode
        with page.expect_response('**'+SESSION):
            page.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(page.locator('.hub-error')).to_contain_text('核实')
        expect(entry).to_have_value(draft)
        expect(cal).to_contain_text(TITLES[A])
    ws.mode = None
    with page.expect_response('**'+SESSION):
        page.evaluate("window.dispatchEvent(new Event('online'))")
    expect(page.locator('.hub-error')).to_have_count(0)
    expect(entry).to_have_value(draft)
    # This earlier response must not win after the second tab verifies a new user.
    ws.mode = 'hold'
    with page.expect_request('**'+SESSION):
        page.evaluate("window.dispatchEvent(new Event('focus'))")
    ws.owner = B
    other = ws.open('space=personal&style=cozy')
    expect(other.locator('#workspace-calendar')).to_contain_text(TITLES[B])
    expect(cal).to_contain_text(TITLES[B])
    pending, old = ws.pending
    with page.expect_response('**'+SESSION):
        pending.fulfill(json=old)
    expect(cal).not_to_contain_text(TITLES[A])
    expect(entry).to_have_value('')
    expect(page.locator('.hub-account-label')).to_have_text(NAMES[B])
    ws.capture(page,'b-return')
    other.close()
    ws.owner = None
    page.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}))")
    expect(entry).to_have_attribute('aria-label','试填日程')
    expect(cal).not_to_contain_text(TITLES[B])
    for hint, label in [('chatgpt','使用 ChatGPT 登录'),('owner','站主登录'),(None,'登录工作空间')]:
        ws.login = hint
        with page.expect_response('**'+SESSION):
            page.evaluate("window.dispatchEvent(new Event('focus'))")
        expect(cal.get_by_role('button',name=label,exact=True)).to_be_visible()
    assert not ws.writes
    ws.close()
    print('PASS calendar',ws.width,flush=True)


def switch(ws, page, owner):
    ws.owner = owner
    with page.expect_response('**'+SESSION):
        page.evaluate("document.dispatchEvent(new Event('visibilitychange'))")


def edit_note(scope, text):
    note = scope.locator('#module-note-input')
    expect(note).to_be_enabled(timeout=25000)
    scope.locator('#tr-teach').click()
    expect(note).to_be_visible()
    note.fill(text)
    return note


def lab(ws):
    page = ws.open('space=portfolio&app='+LAB+'&style=classic')
    module = page.frame_locator('iframe[data-module="'+LAB+'"]')
    note = module.locator('#module-note-input')
    expect(note).to_be_enabled(timeout=25000)
    note.evaluate("() => window.initialDocument = true")
    launcher = page.locator('.hub-module-launcher')
    launcher.click()
    page.locator('#hub-module-tools').get_by_role('button', name='外观与账号', exact=True).click()
    page.locator('.hub-theme-option > button').nth(1).click()
    page.keyboard.press('Escape')
    page.locator('#hub-module-tools').get_by_role('button', name='收起工作台菜单', exact=True).click()
    assert note.evaluate("() => window.initialDocument")
    assert 'style=classic' not in page.url
    # A real form edit enters the bridge's user-scoped pending cache before network failure.
    ws.mode = 'fault'
    edit_note(module,'甲的离线笔记')
    assert note.evaluate("() => HubStorage.flush().then(() => 'saved', () => HubStorage.status.state)") == 'offline'
    expect(note).to_have_value('甲的离线笔记')
    assert not any(module == LAB for _,module,_ in ws.writes)
    ws.mode = None
    switch(ws,page,B)
    expect(note).to_have_value('')
    expect(note).to_be_enabled()
    assert note.evaluate("() => !window.initialDocument && HubStorage.userId") == B
    edit_note(module,'乙的学习笔记')
    note.evaluate("() => HubStorage.flush()")
    assert '乙的学习笔记' in ws.states[B,LAB]['values'][STORAGE]
    assert '甲' not in ws.states[B,LAB]['values'][STORAGE]
    switch(ws,page,A)
    expect(note).to_have_value('甲的离线笔记')
    note.evaluate("() => HubStorage.flush()")
    assert '甲的离线笔记' in ws.states[A,LAB]['values'][STORAGE]
    assert '乙' not in ws.states[A,LAB]['values'][STORAGE]
    # Edit offline again. This time a newer cloud copy prevents automatic replay.
    ws.mode = 'fault'
    edit_note(module,'甲的冲突版本')
    assert note.evaluate("() => HubStorage.flush().then(() => 'saved', () => HubStorage.status.state)") == 'offline'
    ws.mode = None
    switch(ws,page,B)
    expect(note).to_have_value('乙的学习笔记')
    ws.states[A,LAB].update(values={STORAGE:'{"notes":{}}'},revision=3)
    switch(ws,page,A)
    expect(note).to_have_value('甲的冲突版本')
    assert note.evaluate("() => HubStorage.status.state") == 'conflict'
    launcher.click()
    keep = page.get_by_role('button',name='保留本机并同步',exact=True)
    expect(keep).to_be_enabled()
    ws.capture(page,'conflict')
    assert ws.states[A,LAB]['revision'] == 3
    keep.click()
    page.wait_for_function("document.querySelector('iframe').contentWindow.HubStorage.status.state === 'saved'")
    assert ws.states[A,LAB]['revision'] == 4 and '甲的冲突版本' in ws.states[A,LAB]['values'][STORAGE]
    switch(ws,page,None)
    expect(note).to_have_value('')
    expect(note).to_be_enabled()
    assert note.evaluate("() => HubStorage.guest")
    edit_note(module,'访客笔记')
    switch(ws,page,B)
    expect(note).to_have_value('乙的学习笔记')
    assert not any('访客' in values.get(STORAGE,'') for _,_,values in ws.writes)
    ws.close()
    print('PASS lab',ws.width,flush=True)


def preferences(ws):
    page = ws.open('space=personal&style=classic')
    cal = page.locator('#workspace-calendar')
    expect(cal).to_contain_text(TITLES[A], timeout=25000)
    themes = page.locator('.hub-topbar .hub-theme-pill button')
    def is_save(request):
        return request.method == 'PUT' and request.url.endswith('/state/hub-preferences')
    ws.mode = 'hold-preference'
    with page.expect_request(is_save):
        themes.nth(1).click()
    switch(ws,page,B)
    expect(cal).to_contain_text(TITLES[B])
    with page.expect_response(lambda response:is_save(response.request),timeout=3000):
        themes.nth(3).click()
    assert ws.writes[-1][0] == B
    held, state = ws.pending
    with page.expect_response(lambda response:is_save(response.request)):
        held.fulfill(json=state)
    with page.expect_response(lambda response:is_save(response.request)) as update:
        themes.nth(0).click()
    assert update.value.request.post_data_json['expectedRevision'] == 1
    assert ws.states[B,'hub-preferences']['revision'] == 2
    assert [who for who,_,_ in ws.writes] == [A,B,B]
    expect(page.locator('.hub-error')).to_have_count(0)
    ws.close()
    print('PASS independent save queues', ws.width,flush=True)


def menus(ws):
    for theme in ('classic','night-harbor','kinetic','cozy'):
        ws.owner = A
        page = ws.open('space=portfolio&app='+LAB+'&style='+theme)
        module = page.frame_locator('iframe[data-module="'+LAB+'"]')
        note = edit_note(module,'用户甲专属观察')
        note.evaluate("() => HubStorage.flush()")
        launcher = page.locator('.hub-module-launcher')
        launcher.click()
        tools = page.locator('#hub-module-tools')
        export = tools.get_by_role('button', name='导出本机存档', exact=True)
        expect(export).to_be_enabled()
        assert tools.evaluate("el => getComputedStyle(el).backgroundColor.startsWith('rgb(')")
        ws.capture(page,'tools-'+theme)
        export.click()
        textarea = tools.locator('textarea[aria-label="存档 JSON"]')
        expect(textarea).to_be_visible()
        assert '用户甲专属观察' in textarea.input_value()
        switch(ws,page,B)
        expect(textarea).to_have_count(0)
        expect(tools).not_to_be_visible()
        expect(note).to_have_value('')
        launcher.click()
        export.click()
        expect(textarea).to_be_visible()
        assert '用户甲' not in textarea.input_value()
        tools.get_by_role('button', name='关闭存档导出').click()
        tools.get_by_role('button', name='收起工作台菜单').click()
        expect(tools).not_to_be_visible()
        page.close()
    ws.close()
    print('PASS four export menus',ws.width,flush=True)


def direct(ws):
    page = ws.context.new_page()
    page.on('pageerror',lambda error:ws.errors.append(str(error)[:150]))
    page.set_default_timeout(5000)
    page.goto(BASE+'/apps/'+LAB+'/index.html', wait_until='domcontentloaded')
    note = page.locator('#module-note-input')
    expect(note).to_be_enabled()
    edit_note(page,'甲的直达笔记')
    note.evaluate("() => HubStorage.flush()")
    ws.mode = 'fault'
    with page.expect_response('**'+SESSION):
        page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(note).to_have_value('甲的直达笔记')
    ws.mode = None
    ws.owner = B
    with page.expect_navigation(wait_until='domcontentloaded'):
        page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(note).to_be_enabled()
    expect(note).to_have_value('')
    assert page.evaluate('HubStorage.userId') == B
    ws.close()
    print('PASS standalone',ws.width,flush=True)


def backup(ws):
    page = ws.open('space=personal&view=data&style=kinetic')
    picker = page.locator('.hub-backup input[type=file]')
    expect(picker).to_be_attached(timeout=25000)
    page.evaluate("""() => {
      const read=File.prototype.text;
      File.prototype.text=async function () {
        const text=await read.call(this);
        return new Promise(resolve=>window.releaseFile=()=>resolve(text));
      }
    }""")
    payload = json.dumps(dict(moduleId=LAB,values={STORAGE:'{"notes":{}}'})).encode()
    picker.set_input_files(dict(name='fixture.json',mimeType='application/json',buffer=payload))
    page.wait_for_function("typeof window.releaseFile === 'function'")
    switch(ws,page,B)
    expect(page.locator('.hub-account-label')).to_have_text(NAMES[B])
    expect(picker).to_be_attached()
    page.evaluate("() => window.releaseFile()")
    page.evaluate("() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
    assert (B,LAB) not in ws.states
    expect(page.locator('#backup-title')).to_have_count(0)
    assert not ws.writes
    ws.close()
    print('PASS backup',ws.width,flush=True)


def exhibition(ws):
    page = ws.open('space=portfolio&view=show&style=cozy')
    expect(page.locator('.hub-shell[data-exhibition]')).to_be_visible(timeout=25000)
    page.evaluate("for (const name of ['focus','online']) window.dispatchEvent(new Event(name))")
    other = ws.open('space=personal&style=classic')
    expect(other.locator('#workspace-calendar')).to_contain_text(TITLES[A])
    assert ws.probes == 1,ws.probes
    ws.close()
    print('PASS public exhibition',ws.width,flush=True)


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('base')
    parser.add_argument('--out',type=Path,default=Path('outputs/v8/tools/identity'))
    actions = dict(calendar=check_calendar,lab=lab,backup=backup,exhibition=exhibition,direct=direct,menus=menus,preferences=preferences)
    parser.add_argument('--area',choices=actions)
    options = parser.parse_args()
    BASE, OUT = options.base.rstrip('/'), options.out
    assert urlsplit(BASE).hostname in ('localhost','127.0.0.1')
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        for case, action in actions.items():
            if not options.area or options.area == case:
                for size in (1280,390):
                    action(Workspace(chrome,size))
        chrome.close()
