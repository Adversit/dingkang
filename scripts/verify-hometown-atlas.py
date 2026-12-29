"""Check the public hometown map in fresh Chrome contexts. Never use real saves."""

import argparse
from datetime import datetime, timezone
from io import BytesIO
import json
from math import hypot, isfinite
from pathlib import Path
import re
import sys
import traceback
from xml.etree import ElementTree
from urllib.parse import parse_qsl, urlsplit

from PIL import Image, ImageStat
from hometown_checks import enter_fair
from playwright.sync_api import sync_playwright, expect

MODULE = 'xilizhuang-koutou'
DIRECT = f'/apps/{MODULE}/index.html'
HUB = f'/?app={MODULE}'
KEY = MODULE + '.v1'
DATA = Path(__file__).resolve().parents[1] / 'public/apps' / MODULE / 'data'
LAYERS = {'cover.png', 'terrain.bin', 'footprints.json', 'footprints-extra.json'}
THEMES = {'route': 'classic', 'village': 'cozy', 'town': 'kinetic', 'lake': 'night-harbor'}
MOBILE = {'narrow': (320, 568), 'phone': (390, 844), 'pick-phone': (390, 844),
          'wide': (812, 375), 'sizes': (390, 844)}
FIXTURES = {'old', 'saved', 'corrupt', 'legacy', 'progress'}
SCRUB = '#geo input[type=range][data-geo=scrub]'
LAUNCH = '[data-fair=geo]:visible'
ROAD = '.xk-toolbar [data-action=fair]'
READY = 35000
INSTRUMENT = """(() => {
  window.testCopy = '';
  Object.defineProperty(navigator, 'clipboard', {value:{writeText:async text => {
    if (window.testRefuse) throw new DOMException('Denied', 'NotAllowedError');
    window.testCopy = text;
  }}});
})();"""
NO_GL = """(() => {
  const get = HTMLCanvasElement.prototype.getContext;
  HTMLCanvasElement.prototype.getContext = function(kind, ...rest) {
    return /^(experimental-)?webgl2?$/.test(kind) ? null : get.call(this, kind, ...rest);
  };
})();"""


def sample_save(case):
    if case == 'corrupt':
        return '{broken'
    roads = json.loads((DATA / 'roads.json').read_text(encoding='utf-8'))
    start, end = roads['route'][38:40]
    x, y = next(node[1:] for node in roads['nodes'] if node[0] == start)
    doc = {'version': 1, 'map': roads['version'],
           'position': {'x': x, 'y': y, 'from': start, 'to': end, 'anchor': start},
           'pages': [{'id': 'village', 'choice': 'light'}], 'keepsakes': ['kite'],
           'facing': 'NE', 'sound': False}
    if case in ('saved', 'progress'):
        doc['fair'] = dict(place='orchard', night=True, print=0x96cc, picked=16,
                           verses=1, flight=0, encounters=1)
    return json.dumps(doc, separators=(',', ':'))


class Visit:
    def __init__(self, browser, args, case):
        self.case, self.base, self.out = case, args.base, args.out
        self.mobile = case in MOBILE
        self.direct = args.direct or case in FIXTURES
        w, h = MOBILE.get(case, (1366, 850))
        motion = 'reduce' if self.mobile or case == 'flat' else 'no-preference'
        self.context = browser.new_context(
            viewport={'width': w, 'height': h}, device_scale_factor=2 if self.mobile else 1,
            is_mobile=self.mobile, has_touch=self.mobile, reduced_motion=motion, service_workers='block')
        self.context.add_init_script(INSTRUMENT)
        if case == 'flat':
            self.context.add_init_script(NO_GL)
        self.page = self.context.new_page()
        self.page.set_default_timeout(8500)
        self.report = dict(case=case, utc=datetime.now(timezone.utc).isoformat(), base=self.base,
                           browser=browser.version, size=[w, h], motion=motion, direct=self.direct,
                           layers=[], issues=[], shots=[], measurements={})
        self.result = self.report['measurements']
        self.errors = self.report['issues']
        self.raw = sample_save(case) if case in FIXTURES else None
        self.page.on('pageerror', lambda exc: self.errors.append(str(exc)[:320]))
        self.page.on('console', lambda msg: self.errors.append(msg.text[:300])
                     if msg.type == 'error' and 'WebGLProgram' in msg.text else None)
        self.page.on('request', self.request)
        self.context.route('**/api/**', self.protect)

    def request(self, req):
        name = urlsplit(req.url).path.rsplit('/', 1)[-1]
        if name in LAYERS:
            self.report['layers'].append(name)

    def protect(self, route):
        req = route.request
        path = urlsplit(req.url).path
        if req.method != 'GET':
            self.errors.append(req.method + ' ' + path)
            route.abort()
        elif self.raw is None:
            route.continue_()
        elif path == '/api/hub/session':
            route.fulfill(json={'authenticated': True, 'userId': 'atlas-test'})
        elif path == '/api/hub/state/' + MODULE and req.headers.get('x-hub-user-id') == 'atlas-test':
            route.fulfill(json={'revision': 17, 'values': {KEY: self.raw}})
        else:
            self.errors.append('Unexpected fixture GET ' + path)
            route.abort()

    def open(self, place=None, style='classic', extra='', shared=None):
        home = DIRECT if self.direct else HUB + '&style=' + style
        if place:
            home += ('?' if self.direct else '&') + 'map=' + place
        self.page.goto(shared or self.base + home + extra, wait_until='domcontentloaded', timeout=READY)
        if self.direct:
            self.app = self.page.main_frame
        else:
            if not shared:
                expect(self.page.locator('html')).to_have_attribute('data-theme', style, timeout=READY)
            expect(self.page.locator('.hub-game-bar')).to_have_attribute('aria-busy', 'false', timeout=READY)
            frame = self.page.locator(f'iframe[src*="{MODULE}"]')
            self.app = frame.element_handle(timeout=READY).content_frame()
        expect(self.el('html')).to_have_attribute('data-game-ready', 'true', timeout=READY)
        self.geo = self.el('section#geo')
        if not shared and place in (None, 'unknown'):
            enter_fair(self.app)

    def el(self, selector):
        return self.app.locator(selector)

    def use(self, selector):
        button = self.el(selector)
        button.tap() if self.mobile else button.click()

    def shot(self, label):
        name = self.case + '-' + label + '.png'
        self.page.screenshot(path=self.out / name, caret='initial', scale='css')
        self.report['shots'].append(name)

    def village(self):
        expect(self.el('#hometown')).to_be_visible()
        expect(self.el('.fair-wait')).to_be_hidden(timeout=READY)
        expect(self.geo).to_be_hidden()

    def unchanged(self):
        saved = self.app.evaluate("""async key => {
          if (!HubBeforeLeave()) throw Error('Leave was blocked');
          await HubStorage.flush();
          return [HubStorage.status.revision, localStorage.getItem(key)];
        }""", KEY)
        assert saved == [17, self.raw], 'Save or revision changed during viewing'
        self.result['saveRevision'] = saved[0]


def road(v, progress):
    expect(v.el(ROAD)).to_be_visible()
    expect(v.geo).to_be_hidden()
    expect(v.el('[data-game=progress]')).to_have_text(re.compile(fr'^{progress}\s*/\s*3'))
    v.use('.xk-toolbar [data-action=pause]')
    expect(v.el('[data-panel=pause]')).to_be_visible()
    v.shot('pause')
    v.use('[data-panel=pause] [data-action=album]')
    expect(v.el('[data-panel=album]')).to_be_visible()
    if progress:
        expect(v.el('[data-game=album]')).to_contain_text('村口晨光')
        expect(v.el('[data-game=collection]')).to_contain_text('纸鸢')
    v.page.keyboard.press('Escape')
    expect(v.el('[data-panel=album]')).to_be_hidden()
    v.use(ROAD)
    v.village()


def baseline(v):
    v.open('unknown' if v.case == 'unknown' else None, 'cozy')
    v.village()
    v.shot('home')
    v.use('[data-fair=photo]:visible')
    expect(v.el('.fair-dialog[open] .fair-postcard canvas')).to_be_visible()
    v.use('.fair-dialog[open] [data-fair=close]')
    v.use('.fair-collection')
    expect(v.el('.fair-dialog[open] .fair-people')).to_be_visible()
    v.use('.fair-dialog[open] [data-fair=close]')
    v.use('.fair-dock [data-fair=road]')
    road(v, 0)
    assert not v.report['layers'], 'Map layers loaded before opening the map'


def storage(v):
    if v.case == 'corrupt':
        v.open('town')
        expect(v.geo).to_be_hidden()
        expect(v.el('[data-action=guest]')).to_be_visible()
        v.shot('preserved')
        v.use('[data-action=guest]')
        expect(v.el('#hometown')).to_be_visible(timeout=READY)
        v.unchanged()
        return
    v.open()
    v.village()
    active = v.case in ('progress', 'saved')
    scene = 'orchard' if active else 'village'
    expect(v.el('#hometown')).to_have_attribute('data-scene', scene)
    expect(v.el('.fair-collection')).to_contain_text('1/4' if active else '0/4')
    v.unchanged()
    if v.case in ('legacy', 'progress'):
        v.use(LAUNCH)
        ready(v, 'route')
        v.use('#geo button[data-stop=lake]')
        ready(v, 'lake')
        copy_link(v, 'lake')
        v.use('[data-geo=mode]')
        ready(v, 'lake', 'flat')
        v.el(SCRUB).press('End')
        v.unchanged()
        v.use('[data-geo=road]')
    else:
        v.use('.fair-dock [data-fair=road]')
    road(v, 1)
    expect(v.el('#hometown')).to_have_attribute('data-scene', scene)
    if active:
        expect(v.el('#hometown')).to_have_attribute('data-night', 'true')
        v.use('.fair-action')
        expect(v.el('.picking em')).to_have_text('1 / 5')
        expect(v.el('[data-fruit="4"]')).to_be_hidden()
        v.shot('partial-harvest')
    v.unchanged()
    v.result['retained'] = scene


def ready(v, place, mode='three'):
    expect(v.geo).to_be_visible(timeout=READY)
    expect(v.el('.geo-loading')).to_be_hidden(timeout=READY)
    expect(v.geo).to_have_attribute('data-view', mode, timeout=READY)
    expect(v.geo).to_have_attribute('data-place', place)
    expect(v.el(f'#geo button[data-stop={place}]')).to_have_attribute('aria-pressed', 'true')
    v.page.wait_for_function("p=>new URL(location.href).searchParams.get('map')===p", arg=place)
    expect(v.el('canvas[data-geo-land]' if mode == 'three' else 'canvas[data-geo-flat]')).to_be_visible()
    expect(v.el('[data-geo=play]')).to_have_attribute('aria-pressed', 'false')
    assert v.el(SCRUB).evaluate('s=>+s.min===0 && +s.max===5322 && +s.step===1')


def camera(v):
    # Let the fly-to transition finish before comparing metres or angles.
    state = v.geo.evaluate("""g => new Promise((resolve, reject) => {
      let prev, count = 0, start = performance.now();
      function sample() {
        const {x,z,mpp,yaw} = g.dataset;
        const key = [x,z,mpp,yaw].join('/');
        count = key === prev ? count + 1 : 0;
        if (count >= 3) return resolve([+x,+z,+mpp,+yaw,+g.querySelector('[data-geo=scrub]').value]);
        if (performance.now()-start>6500) return reject(Error('Camera did not settle'));
        prev = key;
        requestAnimationFrame(sample);
      }
      requestAnimationFrame(sample);
    })""")
    assert all(isinstance(n, (int, float)) and isfinite(n) for n in state) and state[2] > 0, state
    return state


def aligned(before, after):
    assert hypot(after[0]-before[0], after[1]-before[1]) < .5, (before, after)
    assert after[4] == before[4], (before, after)


def layout(v):
    checks = v.geo.evaluate("""g => {
      const problems = [], controls = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) problems.push('overflow');
      for (const b of g.querySelectorAll('button, input')) {
        const r = b.getBoundingClientRect();
        if (!r.width || !r.height || getComputedStyle(b).visibility === 'hidden') continue;
        const name = b.dataset.geo || b.dataset.stop || b.localName;
        controls.push(name);
        if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1)
          problems.push([name,'clipped',r.toJSON()]);
        const target = document.elementFromPoint(r.x+r.width/2, r.y+r.height/2);
        if (!b.disabled && !b.contains(target)) problems.push([name,'obscured',target?.className]);
        if (!b.innerText && !b.getAttribute('aria-label')) problems.push([name,'unlabelled']);
      }
      return {problems, controls};
    }""")
    assert not checks['problems'], checks
    required = {'exit', 'play', 'road', 'scrub', 'copy', 'info', 'zoom-in', 'zoom-out', *THEMES}
    assert required.issubset(checks['controls']), checks
    expect(v.el('.geo-meta')).to_contain_text('OpenStreetMap')
    assert v.page.evaluate('document.documentElement.scrollWidth <= innerWidth + 1')


def sizes(v):
    v.open('route')
    ready(v, 'route')
    # Exercise both sides of responsive breakpoints and the hub's landscape rail.
    screens = [(320, 568), (355, 680), (356, 680), (360, 640), (375, 667), (390, 844), (412, 915),
               (428, 926), (432, 930), (433, 915), (480, 800), (568, 1024), (600, 1024), (768, 1024),
               (840, 1180), (888, 1112), (889, 1112), (1024, 768), (1040, 740), (1041, 840), (1280, 720),
               (568, 320), (640, 360), (667, 375), (736, 414), (812, 375), (844, 390), (915, 412), (932, 430)]
    v.result['viewports'] = []
    for width, height in screens:
        v.page.set_viewport_size(dict(width=width, height=height))
        v.page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
        camera(v)
        v.result['viewports'].append([width, height])
        layout(v)
        if width == 568 and height == 320:
            expect(v.geo.get_by_role('button', name='沿路走')).to_be_visible()
            v.shot('compact')


def view_shot(v, label):
    layout(v)
    v.shot(label)
    rect = v.el('.geo-stage').bounding_box()
    center = dict(x=rect['x'] + rect['width']*.19, y=rect['y'] + rect['height']*.34,
                  width=rect['width']*.6, height=rect['height']*.3)
    image = Image.open(BytesIO(v.page.screenshot(clip=center, scale='css')))
    variation = max(ImageStat.Stat(image).stddev[:3])
    assert variation > 5, f'{label}: centre looks blank ({variation:.2f})'
    v.result.setdefault('centreStdDev', {})[label] = round(variation, 2)


def copy_link(v, place, denied=False):
    v.app.evaluate('flag=>{window.testCopy="";window.testRefuse=flag}', denied)
    v.use('[data-geo=copy]')
    if denied:
        field = v.el('.geo-share[open] input[readonly]')
        expect(field).to_be_visible()
        link = field.input_value()
        assert v.app.evaluate('window.testCopy') == ''
        v.shot('copy-denied')
        v.use('.geo-share[open] [data-geo=dismiss]')
        expect(field).to_be_hidden()
    else:
        v.app.wait_for_function('window.testCopy.length > 0')
        link = v.app.evaluate('window.testCopy')
    url = urlsplit(link)
    assert f'{url.scheme}://{url.netloc}' == v.base and url.path == '/' and not url.fragment, link
    assert sorted(parse_qsl(url.query, keep_blank_values=True)) == [('app', MODULE), ('map', place)], link
    v.result.setdefault('copied', []).append(link)
    return link


def route_ink(v):
    return v.el('canvas[data-geo-overlay]').evaluate("""canvas => {
      if (!canvas.offsetWidth) return 0;
      const pixels = canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;
      let ink = 0;
      for (let i = 3; i < pixels.length; i += 4) ink += pixels[i] > 127;
      return ink;
    }""")


def info(v):
    v.use('.geo-meta [data-geo=info]')
    dialog = v.el('.geo-info[open]')
    expect(dialog).to_be_visible()
    for name in ('OpenStreetMap', 'Overture', 'WorldCover', 'Copernicus'):
        expect(dialog).to_contain_text(name)
    for name in ('SOURCES', 'FOOTPRINTS', 'TERRAIN', 'COVER'):
        expect(dialog.locator(f'a[href$="/{name}.txt"]')).to_have_count(1)
    expect(dialog.locator('a[href$="/roads.json"][download]')).to_have_count(1)
    assert dialog.evaluate('d=>d.scrollWidth<=d.clientWidth+1')
    v.shot('sources')
    layers = dialog.get_by_role('link', name='下载村镇图层 KMZ')
    expect(layers).to_have_attribute('href', './data/atlas.kmz')
    with v.page.expect_download(timeout=30000) as archive:
        layers.tap() if v.mobile else layers.click()
    assert archive.value.suggested_filename == '行唐-西李庄村到口头镇-村镇图层.kmz'
    assert archive.value.path().read_bytes() == (DATA / 'atlas.kmz').read_bytes()
    earth = dialog.get_by_role('link', name='下载路线 KML')
    expect(earth).to_have_attribute('href', './data/route.kml')
    with v.page.expect_download(timeout=30000) as ticket:
        earth.tap() if v.mobile else earth.click()
    file = ticket.value
    assert file.suggested_filename == '西李庄村到口头镇-行唐-20261201.kml'
    saved = v.out / (v.case + '-route.kml')
    file.save_as(saved)
    body = saved.read_bytes()
    assert body == (DATA / 'route.kml').read_bytes()
    root = ElementTree.fromstring(body)
    ns = {'k': 'http://www.opengis.net/kml/2.2'}
    line, = root.findall('.//k:Placemark[@id="route"]//k:LineString/k:coordinates', ns)
    assert len(line.text.split()) == 127
    v.result['earthBytes'] = len(body)
    expect(dialog).to_be_visible()
    v.shot('earth')
    v.page.keyboard.press('Escape')
    expect(dialog).to_be_hidden()
    expect(v.geo).to_be_visible()


def link(v):
    place = v.case
    v.open(place, THEMES[place], '&owner=synthetic&photo=sample&distance=4377#test')
    ready(v, place)
    assert parse_qsl(urlsplit(v.app.url).query) == [('map', place)], v.app.url
    v.result['initial'] = camera(v)
    view_shot(v, 'direct')
    shared = copy_link(v, place)
    if place == 'town':
        assert copy_link(v, place, denied=True) == shared
    v.open(shared=shared)
    ready(v, place)
    aligned(v.result['initial'], camera(v))
    v.use('[data-geo=exit]')
    v.village()
    v.page.locator('.hub-game-back').click()
    expect(v.page.locator('iframe[src*="xilizhuang-koutou"]')).to_have_count(0)
    assert not {'app', 'map'}.intersection(dict(parse_qsl(urlsplit(v.page.url).query))), v.page.url


def themes(v):
    page = v.page
    v.open('town', 'kinetic', '&photo=sample&distance=1634')
    ready(v, 'town')
    opened = v.app.evaluate('performance.timeOrigin')
    v.el(SCRUB).press('PageUp')
    ready(v, 'route')
    assert distance(v) > 0
    v.use('#geo button[data-stop=lake]')
    ready(v, 'lake')
    camera(v)
    v.use('[data-geo=zoom-in]')
    start = camera(v)
    assert start[4] > 0
    page.locator('.hub-game-bar [aria-controls=hub-module-tools]').click()
    page.locator('.hub-module-controls').get_by_role('button', name='外观与账号').click()
    for style in THEMES.values():
        page.locator(f'.hub-theme-option button:has(.preview-{style})').click()
        expect(page.locator('html')).to_have_attribute('data-theme', style)
        ready(v, 'lake')
        assert camera(v) == start, f'{style} reset the map'
    page.get_by_role('button', name='关闭外观设置').click()
    page.locator('.hub-module-tools-heading button').click()
    page.get_by_role('button', name='分享游戏', exact=True).click()
    page.wait_for_function('window.testCopy.length>0')
    shared = urlsplit(page.evaluate('window.testCopy'))
    expected = {'space': 'play', 'style': 'night-harbor', 'app': MODULE, 'map': 'lake'}
    assert f'{shared.scheme}://{shared.netloc}' == v.base and shared.path == '/' and not shared.fragment
    assert sorted(parse_qsl(shared.query, keep_blank_values=True)) == sorted(expected.items()), shared
    assert opened == v.app.evaluate('performance.timeOrigin')
    assert camera(v) == start and len(v.report['layers']) == len(LAYERS)
    v.shot('retained')
    v.result.update(metres=start[4], themes=list(THEMES.values()), shared=shared.geturl())


def handoff(v):
    v.open('town', 'cozy')
    ready(v, 'town')
    for name in ('market', 'lake', 'village'):
        v.use('.geo-meta [data-geo=info]')
        v.use(f'.geo-info[open] [data-geo={name}]')
        v.village()
        v.page.wait_for_function("!new URL(location.href).searchParams.has('map')")
        expect(v.el('#hometown')).to_have_attribute('data-scene', name)
        expect(v.el('.fair-action')).to_be_visible()
        expect(v.el(LAUNCH)).to_be_focused()
        v.shot(name)
        v.use(LAUNCH)
        ready(v, 'route')
    v.page.keyboard.press('Escape')
    v.village()
    expect(v.el(LAUNCH)).to_be_focused()


def distance(v):
    return int(v.el(SCRUB).input_value())


def stopped(v):
    expect(v.el('[data-geo=play]')).to_have_attribute('aria-pressed', 'false')
    metres = distance(v)
    v.page.wait_for_timeout(330)
    assert distance(v) == metres
    return metres


def playing(v, previous):
    expect(v.el('[data-geo=play]')).to_have_attribute('aria-pressed', 'true')
    v.app.wait_for_function("m=>+document.querySelector('[data-geo=scrub]').value>m", arg=previous)


def playback(v):
    stage = v.el('.geo-stage')
    slider = v.el(SCRUB)
    slider.press('Home')
    assert distance(v) == 0
    slider.press('ArrowRight')
    assert distance(v) == 1
    stage.press('Space')
    playing(v, 1)
    v.use('[data-geo=play]')
    first = stopped(v)
    assert 1 < first < 5322
    v.use('[data-geo=play]')
    playing(v, first)
    v.app.evaluate("window.dispatchEvent(new Event('blur'))")
    second = stopped(v)
    assert second > first
    v.use('[data-geo=play]')
    playing(v, second)
    v.app.evaluate("""() => {
      Object.defineProperty(document, 'hidden', {configurable:true, value:true});
      document.dispatchEvent(new Event('visibilitychange'));
    }""")
    hidden = stopped(v)
    v.app.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
    assert stopped(v) == hidden
    slider.press('End')
    slider.press('ArrowLeft')
    assert distance(v) == 5321
    v.use('[data-geo=play]')
    expect(slider).to_have_value('5322')
    assert stopped(v) == 5322
    v.shot('finish')
    v.use('[data-geo=play]')
    playing(v, 0)
    v.use('[data-geo=play]')
    again = stopped(v)
    assert 0 < again < 5322
    v.result['metres'] = dict(pause=first, blur=second, hidden=hidden, finish=5322, replay=again)


def gesture(v, start, end, second=None):
    if not v.mobile:
        v.page.mouse.move(*start)
        v.page.mouse.down()
        v.page.mouse.move(*end, steps=7)
        v.page.mouse.up()
        return
    touch = v.context.new_cdp_session(v.page)
    fingers = [(start, end)] + ([second] if second else [])
    for step in range(8):
        points = [dict(x=x+(u-x)*step/7, y=y+(w-y)*step/7, id=i)
                  for i, ((x, y), (u, w)) in enumerate(fingers)]
        event = 'touchMove' if step else 'touchStart'
        touch.send('Input.dispatchTouchEvent', dict(type=event, touchPoints=points))
    touch.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
    touch.detach()


def move(v, flat=False):
    stage = v.el('.geo-stage')
    box = stage.bounding_box()
    x, y = box['x'] + box['width']*.46, box['y'] + box['height']*.50
    start = camera(v)
    gesture(v, (x-30, y), (x+33, y+8))
    drag = camera(v)
    assert hypot(start[0]-drag[0], start[1]-drag[1]) > drag[2]*24, (start, drag)
    if v.mobile:
        gesture(v, (x-28, y), (x-53, y-19), ((x+28, y), (x+53, y+19)))
    else:
        v.page.mouse.move(x, y)
        v.page.mouse.wheel(0, -210)
        if not flat:
            stage.press('e')
        stage.press('ArrowRight')
    zoom = camera(v)
    assert zoom[2] < drag[2], (drag, zoom)
    if not flat:
        assert abs(zoom[3]-drag[3]) > .02, (drag, zoom)
    v.result['flatMove' if flat else 'move'] = {'start': start, 'drag': drag, 'zoom': zoom}


def targets(v):
    # Project a known distance using the public snapshot. Read the visible pixels
    # independently of the hit-test code, including labels on high-DPI screens.
    return v.geo.evaluate("""async root => {
      const [{createWorld},{journey,decodeTerrain},{preset,project},roads,raw]=await Promise.all([
        import('./world.mjs'), import('./fair/geo-data.mjs'), import('./fair/geo-camera.mjs'),
        fetch('./data/roads.json').then(r=>r.json()), fetch('./data/terrain.bin').then(r=>r.arrayBuffer())
      ]);
      const path=journey(createWorld(roads)), {groundAt}=decodeTerrain(raw,roads.origin);
      const overlay=root.querySelector('[data-geo-overlay]');
      const flat=root.dataset.view==='flat';
      const w=overlay.clientWidth, h=overlay.clientHeight, scale=overlay.width/w;
      const view=preset('route',path.stops,w,h,flat);
      for (const key of ['x','z','mpp','yaw']) view[key]=+root.dataset[key];
      const at=m=>project(view,path.locate(m),groundAt,flat);
      const route=at(2500), end=at(path.length);
      const road=flat?root.querySelector('[data-geo-flat]'):overlay;
      const [r,g,b]=road.getContext('2d').getImageData(route.x*scale,route.y*scale,1,1).data;
      if (!(r>215 && g<150 && b<110)) throw Error('Expected visible route at 2500 m');
      const {width,height}=overlay;
      const data=overlay.getContext('2d').getImageData(0,0,width,height).data;
      const colors=new Map([[0x9f361d,'town'],[0x185045,'village']]);
      const bounds={};
      for (let i=0;i<data.length;i+=4) {
        if(data[i+3]!==255) continue;
        const id=colors.get(data[i]<<16 | data[i+1]<<8 | data[i+2]);
        if(!id) continue;
        const x=(i/4%width)/scale, y=Math.floor(i/4/width)/scale;
        const box=bounds[id]??={left:x,right:x,top:y,bottom:y};
        box.left=Math.min(box.left,x);box.right=Math.max(box.right,x);
        box.top=Math.min(box.top,y);box.bottom=Math.max(box.bottom,y);
      }
      const points={route,end,empty:{x:w*.24,y:h*.42}};
      for (const id of ['village','town']) {
        const box=bounds[id];
        if(!box||box.right-box.left<40) throw Error('Missing '+id+' label');
        points[id]={x:(box.left+box.right)/2,y:(box.top+box.bottom)/2};
      }
      const stage=root.querySelector('.geo-stage');
      for(const [id,p] of Object.entries(points))
        if(!stage.contains(document.elementFromPoint(p.x,p.y))) throw Error('Obscured '+id+' point');
      return points;
    }""")


def pick(v):
    v.open('route')
    ready(v, 'route')
    start = camera(v)
    stage = v.el('.geo-stage')

    def tap(point):
        stage.tap(position=point) if v.mobile else stage.click(position=point)

    pos = targets(v)
    tap(pos['empty'])
    assert camera(v) == start
    box = stage.bounding_box()
    x, y = box['x'] + pos['route']['x'], box['y'] + pos['route']['y']
    if v.mobile:
        touch = v.context.new_cdp_session(v.page)
        touch.send('Input.dispatchTouchEvent', dict(type='touchStart', touchPoints=[dict(x=x, y=y)]))
        v.page.wait_for_timeout(650)
        touch.send('Input.dispatchTouchEvent', dict(type='touchEnd', touchPoints=[]))
        touch.detach()
    else:
        stage.click(position=pos['route'], delay=650)
    assert camera(v) == start, 'Hold selected a route'
    v.use('[data-geo=clean]')
    assert camera(v) == start and not route_ink(v)
    tap(pos['town'])
    tap(pos['route'])
    assert camera(v) == start and not route_ink(v), 'Hidden routes were selectable'
    v.use('[data-geo=clean]')
    assert camera(v) == start and route_ink(v)
    gesture(v, (x, y), (x+42, y+17))
    dragged = camera(v)
    assert dragged[:2] != start[:2] and dragged[4] == stopped(v) == 0
    v.use('[data-geo=reset]')
    aligned(start, camera(v))
    if v.mobile:
        gesture(v, (x, y), (x-35, y-12), ((x+38, y), (x+54, y+15)))
        zoomed = camera(v)
        assert zoomed[2] < start[2] and zoomed[4] == stopped(v) == 0
        v.use('[data-geo=reset]')
        aligned(start, camera(v))
    for point in ('town', 'end'):
        tap(pos[point])
        ready(v, 'town')
        assert camera(v)[2] < start[2]
        v.use('#geo button[data-stop=route]')
        aligned(start, camera(v))

    def select_segment(mode, point):
        tap(point)
        here = camera(v)
        assert abs(here[4]-2500) <= 20, (mode, here, point)
        assert stopped(v) == here[4]
        v.result[mode+'Metres'] = here[4]
        v.shot('pick-'+mode)
        v.use('[data-geo=mode]')
        ready(v, 'route', 'flat' if mode == 'three' else 'three')
        aligned(here, camera(v))

    select_segment('three', pos['route'])
    v.use('[data-geo=road]')
    expect(v.el(ROAD)).to_be_visible()
    before = v.el('[data-game=distance]').inner_text()
    v.use('.xk-toolbar [data-action=map]')
    expect(v.el('[data-panel=map]')).to_be_visible()
    v.shot('old-map')
    v.use('[data-panel=map] [data-action=geography]')
    ready(v, 'route')
    expect(v.el('[data-panel=map]')).to_be_hidden()
    v.use('[data-geo=mode]')
    ready(v, 'route', 'flat')
    initial = camera(v)
    tap(targets(v)['village'])
    ready(v, 'village', 'flat')
    assert camera(v)[2] < initial[2]
    v.use('#geo button[data-stop=route]')
    camera(v)
    select_segment('flat', targets(v)['route'])
    v.use('[data-geo=road]')
    expect(v.el('[data-game=distance]')).to_have_text(before)
    road(v, 0)


def switch(v):
    place = v.geo.get_attribute('data-place')
    before = camera(v)
    v.use('[data-geo=mode]')
    ready(v, place, 'flat')
    aligned(before, camera(v))
    view_shot(v, 'flat')
    v.use('[data-geo=mode]')
    ready(v, place)
    after = camera(v)
    aligned(before, after)
    v.result['modeSwitch'] = [before, after]


def explore(v):
    v.open(style='kinetic')
    v.village()
    assert not v.report['layers']
    expect(v.el(LAUNCH)).to_be_in_viewport()
    v.shot('entry')
    v.use(LAUNCH)
    ready(v, 'route')
    assert set(v.report['layers']) == LAYERS, v.report['layers']
    start = camera(v)
    assert start[4] == stopped(v) == 0
    view_shot(v, 'start')
    assert route_ink(v) > 500
    v.use('[data-geo=clean]')
    aligned(start, camera(v))
    assert route_ink(v) == 0
    v.use('[data-geo=clean]')
    aligned(start, camera(v))
    assert route_ink(v) > 500
    info(v)
    for place in ('lake', 'village', 'town'):
        v.use(f'#geo button[data-stop={place}]')
        ready(v, place)
        state = camera(v)
        assert hypot(start[0]-state[0], start[1]-state[1]) > 1000, state
        view_shot(v, place)
    move(v)
    v.use('[data-geo=reset]')
    reset = camera(v)
    v.use('[data-geo=zoom-in]')
    assert camera(v)[2] < reset[2]
    v.use('[data-geo=zoom-out]')
    v.use('[data-geo=left]')
    turn = camera(v)
    assert abs(turn[3]-reset[3]) > .02
    v.use('[data-geo=right]')
    assert abs(camera(v)[3]-turn[3]) > .02
    copy_link(v, 'town')
    v.use('#geo button[data-stop=route]')
    ready(v, 'route')
    aligned(start, camera(v))
    slider = v.el(SCRUB).bounding_box()
    y = slider['y'] + slider['height']*.5
    gesture(v, (slider['x']+8, y), (slider['x'] + slider['width']*.62, y))
    assert 2450 < stopped(v) < 4200
    switch(v)
    if v.mobile:
        v.use('[data-geo=play]')
        playing(v, distance(v))
        v.use('[data-geo=play]')
        stopped(v)
    else:
        playback(v)
    v.use('[data-geo=exit]')
    v.village()
    expect(v.el(LAUNCH)).to_be_focused()
    v.use('[data-fair=more]:visible')
    v.use('.fair-dialog[open] [data-fair=atlas]')
    expect(v.el('#hometown')).to_have_attribute('data-mode', 'atlas')
    v.page.keyboard.press('Escape')
    expect(v.el('#hometown')).to_have_attribute('data-mode', 'look')


def fallback(v):
    lost = v.case == 'lost'
    v.open('route')
    if lost:
        ready(v, 'route')
        v.el(SCRUB).press('PageUp')
        current = camera(v)
        v.el('canvas[data-geo-land]').evaluate("""canvas => {
          canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
        }""")
    ready(v, 'route', 'flat')
    if lost:
        aligned(current, camera(v))
    warning(v)
    view_shot(v, 'paper')
    v.use('#geo button[data-stop=town]')
    ready(v, 'town', 'flat')
    move(v, flat=True)
    if lost:
        v.use('[data-geo=retry]')
        ready(v, 'town')
        view_shot(v, 'restored')
    copy_link(v, 'town')
    v.use('[data-geo=road]')
    road(v, 0)


def hidden_loss(v):
    v.open('village')
    ready(v, 'village')
    v.use('[data-geo=mode]')
    ready(v, 'village', 'flat')
    before = camera(v)
    land = v.el('canvas[data-geo-land]')
    land.evaluate("""canvas => {
      canvas.addEventListener('webglcontextlost', () => window.lost = true, {once:true});
      canvas.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext();
    }""")
    v.app.wait_for_function('window.lost === true')
    aligned(before, camera(v))
    v.use('[data-geo=mode]')
    ready(v, 'village')
    aligned(before, camera(v))
    assert not land.evaluate("c => c.getContext('webgl2').isContextLost()"), 'Reopened a lost WebGL context'
    view_shot(v, 'restored')


def warning(v):
    message = v.el('.geo-status')
    expect(message).to_be_visible()
    v.result['warning'] = message.inner_text()
    assert v.result['warning'].strip()


def slow(v):
    # Hold the actual response until after Exit. An old load must not steal focus.
    v.page.add_init_script("""(() => {
      const send = window.fetch.bind(window);
      window.fetch = async (url, ...args) => {
        const response = await send(url, ...args);
        if (response.url.endsWith('/terrain.bin') && !window.holdMap) {
          window.holdMap = true;
          await new Promise(resolve => window.releaseMap = resolve);
        }
        return response;
      };
    })()""")
    v.open()
    v.village()
    v.use(LAUNCH)
    v.app.wait_for_function('window.holdMap === true')
    expect(v.el('.geo-loading')).to_be_visible()
    v.shot('loading')
    v.use('[data-geo=exit]')
    v.village()
    v.app.evaluate('window.releaseMap()')
    v.use('.fair-collection')
    expect(v.el('.fair-dialog[open]')).to_be_visible()
    expect(v.geo).to_be_hidden()
    v.use('.fair-dialog[open] [data-fair=close]')
    v.use(LAUNCH)
    ready(v, 'route')
    expect(v.el('canvas[data-geo-land]')).to_have_count(1)
    view_shot(v, 'reopen')


def summary(v, count):
    v.use('.geo-meta [data-geo=info]')
    item = v.el('.geo-info[open] [data-geo-summary]')
    expect(item).to_contain_text('127')
    assert str(count) in item.text_content().replace(',', ''), item.text_content()
    v.use('.geo-info[open] [data-geo=dismiss]')
    v.result.setdefault('buildings', []).append(count)


def fault(v):
    name = {'terrain': 'terrain.bin', 'cover': 'cover.png', 'origin': 'footprints.json',
            'extra': 'footprints-extra.json'}[v.case]

    def damage(route):
        if v.case == 'terrain':
            route.fulfill(body=b'XKT0' + (DATA / name).read_bytes()[4:], content_type='application/octet-stream')
        elif v.case == 'origin':
            shape = json.loads((DATA / name).read_text(encoding='utf-8'))
            shape['origin'][0] += .04
            route.fulfill(json=shape)
        else:
            route.fulfill(status=503, body='Test layer unavailable')

    pattern = '**/' + name
    v.page.route(pattern, damage)
    v.open('village')
    expect(v.geo).to_be_visible(timeout=READY)
    expect(v.el('.geo-loading')).to_be_hidden(timeout=READY)
    assert name in v.report['layers']
    warning(v)
    mode = 'three' if v.case in ('extra', 'origin') else 'flat'
    ready(v, 'village', mode)
    v.result['view'] = mode
    view_shot(v, 'missing')
    summary(v, {'origin': 1120, 'extra': 2963}.get(v.case, 4083))
    v.page.unroute(pattern, damage)
    v.use('[data-geo=retry]')
    ready(v, 'village')
    expect(v.el('.geo-status')).to_be_hidden()
    assert v.report['layers'].count(name) >= 2
    summary(v, 4083)
    view_shot(v, 'recovered')
    v.use('[data-geo=exit]')
    v.village()


CASES = {'baseline': baseline, 'unknown': baseline, 'desktop': explore,
         **dict.fromkeys(('phone', 'narrow', 'wide'), explore), **dict.fromkeys(THEMES, link),
         'pick': pick, 'pick-phone': pick, 'sizes': sizes,
         'themes': themes, 'handoff': handoff,
         'flat': fallback, 'lost': fallback, 'hidden-loss': hidden_loss, 'slow': slow,
         **dict.fromkeys(('terrain', 'cover', 'origin', 'extra'), fault),
         **dict.fromkeys(sorted(FIXTURES), storage)}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5173')
    parser.add_argument('--out', type=Path, default=Path('outputs/v7/hometown-atlas'))
    parser.add_argument('--direct', action='store_true', help='Check the raw app without the hub or share replay')
    parser.add_argument('--cases', nargs='+', choices=CASES)
    args = parser.parse_args()
    args.base = args.base.rstrip('/')
    origin = urlsplit(args.base)
    if (origin.scheme not in ('http', 'https') or not origin.hostname or origin.username is not None
            or origin.path or origin.query or origin.fragment):
        parser.error('Use an HTTP(S) origin without credentials, path, query or fragment')
    local = origin.hostname in ('127.0.0.1', 'localhost', '::1')
    hub_only = {*THEMES, 'themes'}
    cases = args.cases or [case for case in CASES
                           if (local or case not in FIXTURES) and not (args.direct and case in hub_only)]
    if args.direct and hub_only.intersection(cases):
        parser.error('The four share replay cases and themes require the hub')
    if not local and FIXTURES.intersection(cases):
        parser.error('Storage fixtures require a local server')
    if not __debug__:
        parser.error('This script requires Python assertions')
    args.out.mkdir(parents=True, exist_ok=True)
    failed = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--enable-unsafe-swiftshader', '--no-proxy-server'])
        for case in cases:
            visit = Visit(browser, args, case)
            try:
                CASES[case](visit)
            except Exception:
                visit.errors.append(traceback.format_exc(limit=5))
                if not visit.page.is_closed():
                    try:
                        visit.shot('failed')
                    except Exception as exc:
                        visit.errors.append('Screenshot failed: ' + str(exc))
            finally:
                visit.context.close()
            visit.report['passed'] = not visit.errors
            (args.out / (case + '.json')).write_text(
                json.dumps(visit.report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
            if visit.errors:
                failed.append(case)
                print('FAIL', case, *visit.errors, flush=True)
            else:
                print('PASS', case, visit.result, flush=True)
        browser.close()
    if failed:
        sys.exit('Failed: ' + ', '.join(failed))


if __name__ == '__main__':
    main()
