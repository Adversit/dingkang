"""Drive Zao Bell with real Chrome inputs. Live hosts are anonymous and read-only."""
import argparse
import json
import math
from pathlib import Path
import re
import struct
import time
import zipfile
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright
from trusted_tab import trusted_tab

MODULE = 'xilizhuang-koutou'
KEY = MODULE + '.v1'
BELL = '#bell[data-view=three]'
FAIR = '#hometown[data-view]'
SAVED = "JSON.parse(localStorage.getItem('xilizhuang-koutou.v1'))"
# Read the game's current pose through the ordinary pre-leave save. No write to
# a game variable, teleport, frame-time override or separate simulation.
PROBE = """([axis,sign,limit])=>{
  window.HubBeforeLeave();
  const data=JSON.parse(localStorage.getItem('xilizhuang-koutou.v1'));
  return data && sign*data.expedition[axis]>=sign*limit;
}"""
METER = """(()=>{
  const NativeAudio = window.AudioContext;
  window.scoreMeter = [];
  if(NativeAudio)window.AudioContext=class extends NativeAudio {
    constructor(...args){
      super(...args);
      const entry={ctx:this,notes:0};
      window.scoreMeter.push(entry);
      const start=this.createOscillator.bind(this);
      this.createOscillator=()=>{
        const node=start();
        const play=node.start.bind(node);
        node.start=(...args)=>{entry.notes++;play(...args);};
        return node;
      };
    }
  };
})();"""


class StorageFixture:
    """Exercise the production bridge and version checks against in-memory HTTP."""
    def __init__(self, page):
        self.revision = 0
        self.values = {}
        self.puts = []
        self.clashes = 0
        self.fail = False
        self.reject = False
        page.route('**/api/hub/session', lambda r: r.fulfill(json={
            'authenticated': True, 'userId': 'test-adventure', 'displayName': '模拟玩家'}))
        page.route('**/api/hub/state/' + MODULE, self.request)

    def request(self, route):
        request = route.request
        assert request.headers['x-hub-user-id'] == 'test-adventure'
        if request.method == 'PUT':
            body = request.post_data_json
            assert sorted(body) == ['expectedRevision', 'values']
            assert set(body['values']) == {KEY}
            if self.fail:
                return route.fulfill(status=503, json={'error': 'offline'})
            if self.reject:
                self.revision += 1
                self.reject = False
            if body['expectedRevision'] != self.revision:
                self.clashes += 1
                return route.fulfill(status=409, json={'current': self.current()})
            self.revision += 1
            self.values = body['values']
            self.puts.append(body)
        route.fulfill(json=self.current())

    def current(self):
        return {'values': self.values, 'revision': self.revision}

    def import_raw(self, value):
        self.revision += 1
        self.values = {KEY: value}

    @property
    def data(self):
        return json.loads(self.values[KEY])


class Trial:
    def __init__(self, browser, options, case, width, height, *, account=False, reduced=False):
        local = urlsplit(options.base).hostname in ('localhost', '127.0.0.1')
        assert local or not (account or options.static), 'Account fixtures require a local preview'
        self.name = case
        self.out = Path(options.out) / case
        self.out.mkdir(parents=True, exist_ok=True)
        self.steps = []
        self.errors = []
        self.touch = width < 1000
        self.context = browser.new_context(
            viewport={'width': width, 'height': height}, has_touch=self.touch,
            is_mobile=self.touch, reduced_motion='reduce' if reduced else 'no-preference',
        )
        self.context.add_init_script(METER)
        self.page = page = self.context.new_page()
        page.set_default_timeout(16000)
        self.cloud = StorageFixture(page) if account else None
        if not account and options.static:
            page.route('**/api/hub/session', lambda r: r.fulfill(json={
                'authenticated': False, 'userId': None, 'displayName': None}))
        page.on('pageerror', lambda error: self.errors.append(str(error)))

        def watch(request):
            if request.method not in ('GET', 'HEAD', 'OPTIONS'):
                if not account or urlsplit(request.url).path != '/api/hub/state/' + MODULE:
                    self.errors.append('unexpected write to ' + urlsplit(request.url).path)
        page.on('request', watch)
        self.kiosk = case == 'kiosk'
        self.direct = self.kiosk or options.static or account or case in ('narrow', 'landscape', 'lost', 'flat', 'background')
        self.url = options.base.rstrip('/') + ('/apps/' + MODULE + '/index.html' if self.direct else '/?app=' + MODULE)

    def start(self, *, wait=True):
        if self.kiosk:
            with zipfile.ZipFile('public/downloads/xingtang.zip') as package:
                fragment = package.read('index.html')
            file = self.out / 'index.html'
            file.write_bytes(fragment)
            self.context.set_offline(True)
            self.url = file.resolve().as_uri()
            self.page.on('request', lambda r: self.errors.append('external request') if r.url.startswith('http') else None)
        self.page.goto(self.url, wait_until='domcontentloaded')
        if self.direct:
            self.game = self.page.main_frame
        else:
            handle = self.page.locator('iframe[data-module=' + MODULE + ']').element_handle()
            self.game = handle.content_frame()
        if self.kiosk:
            self.act_kiosk()
        if wait:
            self.ready()

    def act_kiosk(self):
        self.click(self.el('[data-start=village]'))
        self.click(self.el('.fair-name'))

    def ready(self):
        self.el(BELL).wait_for(timeout=56000)
        expect(self.el('.bell-do')).not_to_be_empty()
        self.game.wait_for_function("document.querySelector('.bell-world').width > 0")
        self.el('.bell-world').focus()

    def el(self, selector):
        return self.game.locator(selector)

    def btn(self, key):
        return self.el('.bell-x' if key == 'close' else '[data-bell="' + key + '"]:visible')

    def click(self, control):
        if self.touch:
            control.tap()
        else:
            control.click()

    def act(self, key):
        self.click(self.btn(key))

    def shot(self, label, ms=210):
        self.page.wait_for_timeout(ms)
        self.page.screenshot(path=self.out / (label + '.jpg'), quality=93)
        self.steps.append(label)
        print(self.name, label, self.el('body').inner_text()[:64].replace('\n', ' '), flush=True)

    def inspect(self):
        assert self.cloud
        return self.game.evaluate('()=>{HubBeforeLeave();return ' + SAVED + ';}')

    def saved(self):
        assert self.cloud
        self.game.evaluate('async()=>{HubBeforeLeave();await HubStorage.flush()}')
        assert self.game.evaluate('HubStorage.status.state') == 'saved'
        return self.cloud.data

    def close(self):
        receipt = {'case': self.name, 'steps': self.steps, 'errors': self.errors}
        if self.cloud:
            receipt.update(writes=len(self.cloud.puts), conflicts=self.cloud.clashes)
        assert not self.errors, self.errors
        self.context.close()
        return receipt

def photograph(t, filename, title):
    expect(t.el('.bell-dialog[open] h2')).to_have_text(title, timeout=40000)
    t.shot(filename)
    with t.page.expect_download() as dl:
        t.act('save-photo')
    assert title in dl.value.suggested_filename or title == '行唐旅照'
    dest = t.out / (filename + '.png')
    dl.value.save_as(dest)
    with dest.open('rb') as f:
        head = f.read(24)
    assert head[:8] == b'\x89PNG\r\n\x1a\n'
    w, h = struct.unpack('>II', head[16:])
    assert max(w, h) >= 1450 and dest.stat().st_size > 90000, (w, h, dest.stat().st_size)
    t.steps.append(f'{w}x{h} PNG')


def manual(t):
    t.start()
    key = t.page.keyboard
    def walk(axis, limit, code):
        sign = 1 if code in ('s', 'd') else -1
        key.down(code)
        try:
            t.game.wait_for_function(PROBE, arg=[axis, sign, limit], timeout=33000)
        finally:
            key.up(code)
        t.page.wait_for_timeout(310)
        pos = t.inspect()['expedition']
        print(code, {k: round(pos[k], 2) for k in ('x', 'z', 'yaw')})
        assert abs(pos[axis] - limit) < 1.24, (axis, pos, limit)
        assert '停下' not in t.el('.bell-do').inner_text()

    t.shot('begin', 1900)
    key.press('Space')
    t.shot('jump', 310)
    walk('z', -.31, 'w')
    expect(t.el('.bell-do')).to_have_text('对话')
    key.press('f')
    expect(t.btn('take')).to_be_focused()
    key.press('Enter')
    assert t.saved()['expedition']['phase'] == 1
    walk('z', -16.29, 'w')
    walk('x', -9.71, 'a')
    walk('z', -21.86, 'w')
    t.shot('tree')
    key.press('f')
    expect(t.el('.bell-crop')).to_be_visible()
    key.press('2')
    expect(t.el('.bell-dialog [role=status]')).to_contain_text('青枣')
    for note in '1134':
        key.press(note)
    assert t.saved()['expedition']['phase'] == 2
    walk('x', 3.10, 'd')
    walk('z', -34.21, 'w')
    t.shot('bank', 1090)
    key.press('f')
    expect(t.el('.bell-planks')).to_be_visible()
    key.press('2')
    expect(t.el('.bell-dialog [role=status]')).to_contain_text('换个音')
    for note in '132':
        key.press(note)
    assert t.saved()['expedition']['phase'] == 3
    t.shot('bridge', 2800)
    walk('z', -62, 'w')
    walk('x', .16, 'a')
    expect(t.el('.bell-do')).to_have_text('伴奏')
    t.shot('stage')
    key.press('f')
    expect(t.btn('sing-0')).to_be_focused()
    key.press('Tab')
    expect(t.btn('sing-1')).to_be_focused()
    key.press('Enter')
    expect(t.el('.bell-encore')).to_be_visible()
    t.shot('drum', 3200)
    photograph(t, 'drum-card', '开场的第四拍')
    t.act('close')
    state = t.saved()['expedition']
    assert (state['phase'], state['endings']) == (4, 2)
    t.page.reload(wait_until='domcontentloaded')
    t.ready()
    expect(t.el('.bell-task')).to_have_text('再看一次演出')
    assert t.inspect()['expedition'] == state
    t.shot('resume')
    t.steps.append('manual complete, reload correct')

def storage(t):
    t.start()
    t.act('sound')
    expect(t.btn('sound')).to_have_attribute('aria-pressed', 'true')
    original = t.saved()
    assert original['expedition']['phase'] == 0
    old = {key: value for key, value in original.items() if key != 'expedition'}
    old['fair']['picked'] = 7
    t.cloud.import_raw(json.dumps(old))
    count = len(t.cloud.puts)
    t.page.reload(wait_until='domcontentloaded')
    t.ready()
    assert t.inspect() == old and len(t.cloud.puts) == count
    t.cloud.reject = True
    t.act('sound')
    expect(t.el('.bell-warning')).to_contain_text('冲突')
    t.click(t.el('.bell-warning'))
    t.shot('conflict')
    assert t.cloud.data == old
    t.act('keep-local')
    expect(t.el('.bell-status')).to_contain_text('已存到账号')
    assert len(t.cloud.puts) == count + 1
    local = t.cloud.data
    assert not local['sound'] and local['fair']['picked'] == 7
    assert local['expedition']['phase'] == 0 and t.cloud.clashes == 1
    t.act('close')
    expect(t.el(BELL)).to_be_visible()
    t.cloud.reject = True
    t.act('sound')
    expect(t.el('.bell-warning')).to_contain_text('冲突')
    t.act('menu')
    t.act('sync')
    before = t.inspect()
    with t.page.expect_event('domcontentloaded'):
        t.act('use-cloud')
    t.ready()
    assert t.inspect() == local and t.cloud.clashes == 2
    recovery = t.game.evaluate('HubStorage.exportRecoveryData()')
    assert json.loads(recovery['values'][KEY]) == before
    t.cloud.fail = True
    t.act('sound')
    expect(t.el('.bell-warning')).to_contain_text('离线')
    t.click(t.el('.bell-warning'))
    t.shot('offline')
    t.cloud.fail = False
    t.act('retry')
    expect(t.el('.bell-status')).to_contain_text('已存到账号')
    assert t.cloud.data['sound'] and len(t.cloud.puts) == count + 2
    t.act('close')
    t.cloud.import_raw('broken')
    t.page.reload(wait_until='domcontentloaded')
    expect(t.el('[data-action=guest]')).to_be_visible()
    t.shot('damaged')
    t.click(t.el('[data-action=guest]'))
    t.ready()
    expect(t.el('.bell-prompt')).to_contain_text('原存档已保留')
    t.act('sound')
    t.act('menu')
    t.act('sync')
    expect(t.el('.bell-status')).to_contain_text('访客')
    expect(t.el('.bell-dialog button:not([data-bell=close])')).to_have_count(0)
    t.act('close')
    t.page.wait_for_timeout(1050)
    assert t.game.evaluate('HubBeforeLeave()')
    assert len(t.cloud.puts) == count + 2 and t.cloud.values[KEY] == 'broken'
    t.shot('temporary')
    t.steps.extend(['legacy unchanged', 'kept local', 'adopted cloud with backup',
                    'retried offline', 'damaged untouched'])


def touches(t):
    t.start()
    t.shot('entrance', 2310)
    stick = t.el('.bell-stick')
    glass = t.el('.bell-world')
    space = glass.bounding_box()
    target = t.el('.bell-where')
    def meters():
        return int(re.search(r'(\d+) 米', target.inner_text()).group(1))
    before = meters()
    assert before > 10
    orientation = lambda: t.el('.bell-course').evaluate('(el)=>el.style.transform')
    initial = orientation()
    session = t.context.new_cdp_session(t.page)

    def event(mode, *points):
        session.send('Input.dispatchTouchEvent', {'type': 'touch' + mode,
                     'touchPoints': [{'x': x, 'y': y, 'id': i} for i, (x, y) in enumerate(points)]})
    pad = stick.bounding_box()
    base = (pad['x'] + .5 * pad['width'], pad['y'] + .5 * pad['height'])
    north = (base[0], base[1] - pad['height'] * .42)
    gaze = (space['x'] + space['width'] * .6, space['y'] + space['height'] * .51)
    event('Start', base)
    event('Move', north)
    expect(stick).to_have_attribute('data-hold', '')
    t.page.wait_for_timeout(620)
    event('Start', north, gaze)
    for i in range(1, 6):
        event('Move', north, (gaze[0] - i * 11, gaze[1] + i * 3))
    t.shot('two-fingers')
    event('End')
    expect(stick).not_to_have_attribute('data-hold', '')
    t.page.wait_for_timeout(420)
    assert orientation() != initial
    stopped = meters()
    assert stopped < before - 1, (stopped, before)
    t.page.wait_for_timeout(700)
    assert meters() == stopped
    c = (gaze[0] - 103, gaze[1] - 95)
    event('Start', c)
    event('Start', c, gaze)
    event('Move', (c[0] - 29, c[1]), (gaze[0] + 19, gaze[1]))
    event('End')
    t.shot('zoom')
    t.act('menu')
    t.act('reset-view')
    t.act('jump')
    t.shot('jump', 260)
    t.act('lead')
    expect(t.el('.bell-do')).to_have_text('停下')
    event('Start', base)
    event('Move', (base[0] - 47, base[1]))
    t.page.wait_for_timeout(340)
    event('Cancel')
    expect(stick).not_to_have_attribute('data-hold', '')
    expect(t.el('.bell-do')).not_to_have_text('停下')
    t.shot('cancel')
    t.act('menu')
    expect(t.btn('photo')).to_be_visible()
    t.act('photo')
    photograph(t, 'walk-photo', '行唐旅照')
    t.act('close')
    t.act('sound')
    t.game.wait_for_function("scoreMeter.some(e=>e.ctx.state==='running'&&e.notes>1)")
    t.act('menu')
    t.act('to-fair')
    expect(t.el(FAIR)).to_be_visible(timeout=35000)
    expect(t.el('.fair-name')).to_contain_text('回到探险')
    t.game.wait_for_function("scoreMeter[0].ctx.state==='suspended'")
    t.shot('fair')
    t.click(t.el('.fair-name'))
    t.ready()
    t.game.wait_for_function("scoreMeter[0].ctx.state==='running'")
    t.act('sound')
    t.game.wait_for_function("scoreMeter[0].ctx.state==='suspended'")
    t.shot('returned')
    t.steps.append('stick + orbit, pinch, release and cancel, audio suspend on fair')



def layout(t):
    t.start()
    t.shot('fresh', 1000)
    def inspect():
        bounds = t.el(BELL).evaluate("""root=>{
          const w=innerWidth,h=innerHeight,shown=el=>el.checkVisibility()&&el.offsetWidth&&el.offsetHeight;
          const problems=[];
          if (document.body.scrollWidth>w) problems.push('body overflow');
          const buttons=[...root.querySelectorAll('button')].filter(shown);
          for(const [i,el] of buttons.entries()){
            const r=el.getBoundingClientRect();
            if(r.left<-.2 || r.right>w+.2 || r.width<38 || r.height<38)problems.push([el.textContent,r.toJSON()]);
            const inside=el.closest('dialog');
            if(!inside&&(r.top<0||r.bottom>h+.2))problems.push('clipped '+el.textContent);
            for(const other of buttons.slice(i+1)){
              const b=other.getBoundingClientRect();
              if(Math.min(r.right,b.right)>Math.max(r.left,b.left)+2&&
                 Math.min(r.bottom,b.bottom)>Math.max(r.top,b.top)+2)problems.push('overlap '+el.textContent+' / '+other.textContent);
            }
          }
          return problems;
        }""")
        assert bounds == [], bounds
    inspect()
    t.act('menu')
    t.shot('bag')
    inspect()
    t.click(t.el('summary').filter(has_text='沿途小游戏'))
    expect(t.btn('to-indigo')).to_be_attached()
    inspect()
    t.click(t.el('summary').filter(has_text='怎么玩'))
    t.el('.bell-status').scroll_into_view_if_needed()
    t.shot('bottom')
    t.act('close')
    t.act('lead')
    expect(t.el('.bell-do')).to_have_text('对话', timeout=24000)
    t.act('act')
    t.shot('talk')
    inspect()
    t.act('take')
    t.act('act')
    expect(t.el('.bell-do')).to_have_text('摘枣', timeout=28000)
    t.act('act')
    t.shot('fruit')
    inspect()
    for i in (2, 3, 0):
        t.act('pick-' + str(i))
    expect(t.el('.bell-task')).to_have_text('把小驴带过河')


def graphics(t):
    t.start(wait=t.name == 'lost')
    if t.name == 'lost':
        t.el('.bell-world').evaluate("c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
    t.el(FAIR).wait_for(timeout=29000)
    expect(t.el('.fair-name')).to_contain_text('回到探险')
    if t.name == 'flat':
        expect(t.el('#hometown[data-view=flat]')).to_be_visible(timeout=8000)
        expect(t.el('.fair-view[data-flat]')).to_be_visible()
        t.click(t.el('[data-fair=activity]'))
        expect(t.el('#hometown [data-motif]').first).to_be_visible()
        t.shot('flat-activity')
        t.click(t.el('[data-fair=leave]'))
    t.click(t.el('.fair-name'))
    if t.name == 'lost':
        t.ready()
        t.act('lead')
        expect(t.el('.bell-do')).to_have_text('对话', timeout=31000)
        t.shot('retry')
    else:
        t.el(FAIR).wait_for()
        expect(t.el('#hometown[data-view=flat]')).to_be_visible()
        t.shot('retry-flat')


def walk_story(t):
    t.start()
    t.shot('start', 1850)
    def arrive(action, tag):
        t.act('lead')
        expect(t.el('.bell-do')).to_have_text(action, timeout=65000)
        t.shot(tag, 1070)
        t.act('act')

    t.act('menu')
    expect(t.el('[data-bell=lamp]')).to_have_count(0)
    t.click(t.el('summary').filter(has_text='沿途拾珍'))
    expect(t.el('[data-bell=find-2]')).to_have_count(0)
    t.act('find-0')
    expect(t.el('.bell-task')).to_contain_text('泥哨')
    t.act('menu')
    t.act('story')
    expect(t.el('.bell-task')).to_contain_text('兰姨')
    t.act('sound')
    arrive('对话', 'dyer')
    t.act('take')
    arrive('摘枣', 'orchard')
    t.act('pick-1')
    expect(t.el('.bell-dialog [role=status]')).to_contain_text('0 / 3')
    t.shot('harvest')
    for i in (0, 2, 3):
        t.act('pick-' + str(i))
    arrive('搭桥', 'crossing')
    t.act('note-1')
    expect(t.el('.bell-dialog [role=status]')).to_contain_text('先敲')
    for i in (0, 2, 1):
        t.act('note-' + str(i))
    t.shot('bridge', 2630)
    arrive('伴奏', 'stage')
    t.act('sing-0')
    expect(t.el('.bell-encore p')).to_be_visible()
    t.shot('song', 3270)
    photograph(t, 'song-card', '山谷有回声')
    t.act('again')
    expect(t.btn('sing-0')).to_contain_text('✓')
    t.act('sing-1')
    t.shot('beat', 3070)
    t.act('finish')
    photograph(t, 'beat-card', '开场的第四拍')
    assert t.game.evaluate("scoreMeter.reduce((sum,x)=>sum+x.notes,0)") > 48
    found = []
    for i in range(3):
        t.act('seek')
        expect(t.el('.bell-task')).to_contain_text('寻找')
        arrive('拾取', f'found-{i}')
        found.append(t.el('#bell-title').inner_text())
        t.shot(f'item-{i}')
        if i != 2:
            expect(t.el('[data-bell=lamp]')).to_have_count(0)
    assert set(found) == {'走马灯', '燕子泥哨', '枣木花版'}, found
    t.act('lamp')
    frame = t.el('iframe[title*="转灯"]').element_handle().content_frame()
    frame.locator('#next').tap()
    expect(frame.locator('.caption h2')).to_have_text('引燕')
    t.shot('unlocked', 870)
    with t.page.expect_download() as downloaded:
        t.click(t.el('[download="一盏行唐.html"]'))
    path = t.out / 'lamp.html'
    downloaded.value.save_as(path)
    assert '一盏行唐' in path.read_text('utf-8')
    t.act('close')
    t.shot('lantern-on-bag', 920)
    t.act('menu')
    expect(t.el('summary').filter(has_text='沿途拾珍')).to_contain_text('3 / 3')
    expect(t.btn('lamp')).to_be_visible()
    t.act('close')
    if t.cloud:
        assert t.saved()['expedition']['finds'] == 7
        assert t.cloud.data['expedition']['endings'] == 3
        t.page.reload(wait_until='domcontentloaded')
        t.ready()
        t.act('menu')
        expect(t.btn('lamp')).to_be_visible()
    t.steps.extend(found)



def routes(t):
    if urlsplit(t.url).hostname in ('127.0.0.1', 'localhost'):
        t.page.route('**/api/hub/session', lambda r: r.fulfill(json={
            'authenticated': False, 'userId': None, 'displayName': None}))
    t.start()
    assert not t.direct, 'requires hub'
    # Walk to the first character and accept the bell before switching scenes.
    t.act('lead')
    expect(t.el('.bell-do')).to_have_text('对话', timeout=45000)
    t.act('act')
    t.act('take')
    expect(t.el('.bell-task')).to_contain_text('小驴')
    label = t.el('.bell-where').inner_text()
    birth = t.game.evaluate('performance.timeOrigin')
    t.shot('carrying')

    def url(where):
        t.page.wait_for_function("place=>new URL(location.href).searchParams.get('map')===place", arg=where)

    def table(where):
        url(where)
        expect(t.el('.cr-table')).to_have_attribute('data-mode', where, timeout=30000)
        expect(t.el('.cr-table .cr-busy[hidden]')).to_be_attached(timeout=40000)
        expect(t.el('.cr-table')).to_have_attribute('data-houses', '2846')

    for place in ('sandbox', 'flight', 'kite', 'ride', 'route', 'pool', 'indigo', 'fair'):
        t.act('menu')
        if place in ('pool', 'indigo'):
            t.click(t.el('summary').filter(has_text='沿途小游戏'))
        t.act('to-' + place)
        expect(t.el(BELL)).to_be_hidden()
        if place == 'fair':
            expect(t.el('#hometown[data-view=three]')).to_be_visible(timeout=40000)
            expect(t.el('.fair-wait')).to_be_hidden()
            leave = '.fair-name'
        elif place in ('ride', 'route'):
            url(place)
            leave = '[data-ride=exit]:visible' if place == 'ride' else '[data-geo=exit]:visible'
            t.el(leave).wait_for(timeout=30000)
        else:
            if place in ('pool', 'indigo'):
                url(place)
                key = '#corridor [data-exit]' if place == 'pool' else '.xt-indigo [data-action=exit]'
                t.el(key).wait_for(timeout=30000)
                t.shot(place + '-stop')
                t.click(t.el(key))
                table('sandbox')
            else:
                table(place)
            leave = '.cr-table [data-cr=exit]'
        t.shot(place)
        t.click(t.el(leave).first)
        url(None)
        t.ready()
        expect(t.el('.bell-task')).to_contain_text('小驴')
        expect(t.el('.bell-where')).to_have_text(label)
        assert birth == t.game.evaluate('performance.timeOrigin')
        assert t.el('.bell-world:visible').count() == 1
        assert not t.el('#corridor canvas, #ride canvas, #geo canvas').count()
    t.shot('returned')
    t.act('lead')
    expect(t.el('.bell-do')).to_have_text('摘枣', timeout=60000)
    t.shot('continuation')


def taps(t):
    t.start()
    glass = t.el('.bell-world')
    rect = glass.bounding_box()
    label = t.el('.bell-where')
    before = label.inner_text()
    t.shot('before')
    glass.tap(position={'x': rect['width'] * .52, 'y': rect['height'] * .601})
    expect(label).not_to_have_text(before)
    expect(t.el('.bell-task')).to_have_text('去染坊找兰姨')
    after = label.inner_text()
    assert '米' in after and int(re.search(r'\d+', after)[0]) < int(re.search(r'\d+', before)[0])
    t.shot('tap-ground')
    t.act('lead')
    expect(t.el('.bell-do')).to_have_text('对话', timeout=45000)
    t.shot('beside')
    glass.tap(position={'x': rect['width'] * .288, 'y': rect['height'] * .529})
    expect(t.btn('take')).to_be_visible()
    t.act('take')
    expect(t.el('.bell-task')).to_contain_text('小驴')
    t.shot('talked')
    t.act('lead')
    expect(t.el('.bell-do')).to_have_text('摘枣', timeout=45000)
    t.shot('beside-mule', 1050)
    glass.tap(position={'x': rect['width'] * .252, 'y': rect['height'] * .551})
    expect(t.btn('pick-0')).to_be_visible()
    t.shot('start-crop')
    expect(t.el('.bell-dialog [role=status]')).to_contain_text('0 / 3')
    for n in (0, 2, 3):
        t.act('pick-' + str(n))
    expect(t.el('.bell-task')).to_contain_text('过河')
    t.shot('picked')


def background(t):
    source = METER + """
      window.switches=[];
      document.addEventListener('visibilitychange',e=>switches.push([e.isTrusted,document.hidden]));
      window.renderCount=0;
      const gl = WebGL2RenderingContext.prototype, clear = gl.clear;
      gl.clear = function(...args){
        if(this.canvas.matches?.('.bell-world'))renderCount++;
        return clear.apply(this,args);
      };
      const position=()=>document.querySelector('.bell-where').textContent;
      const sound=()=>scoreMeter.find(entry=>entry.notes)?.ctx.state;
    """
    if urlsplit(t.url).hostname in ('127.0.0.1', 'localhost'):
        source += """
        const original=window.fetch;
        window.fetch=(url,options)=>url==='/api/hub/session'?
          Promise.resolve(Response.json({authenticated:false,userId:null})):original(url,options);
        """
    with trusted_tab(t.context.browser, t.page) as (call, read, wait, switch):
        call('Page.addScriptToEvaluateOnNewDocument', source=source)
        call('Page.navigate', url=t.url)
        wait("document.querySelector('.bell-do')?.innerText && renderCount>2")

        def click(key):
            point = read("""(()=>{const box=document.querySelector('[data-bell=%s]').getBoundingClientRect();
                 return {x:box.left+box.width/2,y:box.top+box.height/2}})()""" % key)
            for event in ('mousePressed', 'mouseReleased'):
                call('Input.dispatchMouseEvent', type=event, button='left', clickCount=1, **point)

        click('sound')
        wait("sound()==='running'")
        origin = read('position()')
        click('lead')
        wait('position()!==' + json.dumps(origin))
        switch(True)
        wait("document.hidden && sound()==='suspended'")
        snapshot = read('[position(),renderCount,scoreMeter[0].notes]')
        t.page.wait_for_timeout(1230)
        assert snapshot == read('[position(),renderCount,scoreMeter[0].notes]')
        switch(False)
        wait("!document.hidden && sound()==='running' && renderCount>" + str(snapshot[1]))
        t.page.wait_for_timeout(760)
        assert read('position()') == snapshot[0]
        assert read('switches') == [[True, True], [True, False]]
        assert read("document.querySelector('.bell-do').innerText") == '带路'
        click('lead')
        wait("document.querySelector('.bell-do').innerText==='对话'")
        t.steps.extend(['walking', 'suspended', 'awake', 'continued'])
        print('real switch', origin, snapshot, read('[position(),renderCount,scoreMeter[0].notes]'))


def keys(t):
    """Control the character from the actual embedded game with no account."""
    t.start()
    assert not t.direct
    key = t.page.keyboard
    compass = t.el('.bell-course')
    heading = compass.get_attribute('style')
    assert heading and 'rotate' in heading
    key.down('q')
    try:
        expect(compass).not_to_have_attribute('style', heading)
    finally:
        key.up('q')
    key.press('r')
    t.shot('center', 720)
    key.press('Space')
    t.shot('jump', 260)
    key.down('w')
    try:
        expect(t.el('.bell-do')).to_have_text('对话', timeout=33000)
    finally:
        key.up('w')
    t.shot('walked')
    key.press('f')
    expect(t.btn('take')).to_be_focused()
    key.press('Enter')
    expect(t.el('.bell-task')).to_contain_text('小驴')
    key.press('m')
    expect(t.btn('to-sandbox')).to_be_visible()
    t.shot('bag')
    key.press('Escape')
    expect(t.el('.bell-dialog[open]')).to_have_count(0)
    expect(t.el('.bell-world')).to_be_focused()
    t.shot('return')



def run():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', required=True)
    parser.add_argument('--out', required=True)
    parser.add_argument('--static', action='store_true', help='local static-only public/ server')
    parser.add_argument('--cases', nargs='+', default=['manual'])
    opt = parser.parse_args()
    cases = {
        'keys': (keys, 1440, 900, {}),
        'background': (background, 1440, 900, {}),
        'taps': (taps, 390, 844, {}),
        'routes': (routes, 390, 844, {}),
        'kiosk': (walk_story, 390, 844, {}),
        'journey': (walk_story, 390, 844, {}),
        'rewards': (walk_story, 390, 844, {'account': True, 'reduced': True}),
        'narrow': (layout, 320, 568, {'reduced': True}),
        'landscape': (layout, 844, 390, {}),
        'lost': (graphics, 390, 844, {}),
        'flat': (graphics, 390, 844, {}),
        'touch': (touches, 390, 844, {}),
        'storage': (storage, 390, 844, {'account': True}),
        'manual': (manual, 1440, 900, {'account': True}),
    }
    results = []
    with sync_playwright() as pw:
        for case in opt.cases:
            fn, width, height, params = cases[case]
            flags = ['--no-proxy-server', '--enable-unsafe-swiftshader']
            if case == 'flat':
                flags.append('--disable-webgl')
            browser = pw.chromium.launch(channel='chrome', args=flags)
            t = Trial(browser, opt, case, width, height, **params)
            try:
                fn(t)
                results.append(t.close())
            except Exception:
                t.page.screenshot(path=t.out / 'failure.jpg')
                print('errors', t.errors)
                raise
            finally:
                browser.close()
            Path(opt.out, 'report.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), 'utf-8')
    print('PASS', ', '.join(opt.cases))


if __name__ == '__main__':
    run()
