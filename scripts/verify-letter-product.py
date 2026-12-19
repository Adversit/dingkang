"""Private Chrome checks for the evening diary. No live accounts or model calls.

python -X utf8 scripts/verify-letter-product.py --base http://127.0.0.1:5176 --out outputs/v7/letter
Use the repo's local dev server. The browser contexts are new, and all API results
(including guest identity) are mocked before navigation.
"""

import argparse
from contextlib import contextmanager
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

import cv2
import fitz
import numpy as np
from playwright.sync_api import expect, sync_playwright

APP = 'wandeng-evening'
ROUTE = '/m/' + APP
API = '/api' + ROUTE
NOTE = '写给明早的自己：\n\n七点的风很轻，小猫回过头看了我一眼。\n路边的桂花开了。'
SECRET = 'ONLY_THIS_TAB_51980'
DAY = '2024-02-29'
MOODS = ['很不错', '还平静', '有点累', '不太好', '说不清']
IDENTITY = 'fictional-letter-test'
TRACE = """
(() => {
 const test = window.paperTest = {printed:[],released:[],images:[],failed:false};
 const show = CanvasRenderingContext2D.prototype.fillText;
 CanvasRenderingContext2D.prototype.fillText = function(s,x,y,...more){
   if(this.canvas.width===1500 && this.canvas.height===2000)test.printed.push([s,x,y]);
   return show.call(this,s,x,y,...more);
 };
 const create = URL.createObjectURL, release = URL.revokeObjectURL;
 URL.createObjectURL = function(blob){
   const u=create.call(this,blob);
   if(blob?.type==='image/png')test.images.push(u);
   return u;
 };
 URL.revokeObjectURL = function(u){test.released.push(u);return release.call(this,u)};
 const blob = HTMLCanvasElement.prototype.toBlob;
 HTMLCanvasElement.prototype.toBlob = function(done,...rest){
   if(test.failed&&this.width===1500&&this.height===2000) {
     test.failed=false;queueMicrotask(()=>done(null));return;
   }
   return blob.call(this,done,...rest);
 };
})();
"""


def button(f, name):
    return f.get_by_role('button', name=name, exact=True)


def checked_width(f):
    assert f.locator('body').evaluate('b=>b.ownerDocument.documentElement.scrollWidth<=b.clientWidth+1')


def snapshot(v, label):
    checked_width(v.frame)
    v.page.screenshot(path=v.out / (label + '.png'), scale='css', animations='disabled')


def text_file(control, body, name='以前的手账.md'):
    data = body if isinstance(body, bytes) else body.encode('utf-8')
    control.set_input_files({'name': name, 'mimeType': 'text/plain', 'buffer': data})


def save(v, control, name):
    with v.page.expect_download(timeout=20000) as download:
        v.use(control)
    item = download.value
    assert SECRET not in item.suggested_filename and IDENTITY not in item.suggested_filename
    assert name.endswith(Path(item.suggested_filename).suffix)
    item.save_as(v.out / name)
    return (v.out / name).read_bytes()


class Visit:
    def __init__(self, browser, args, width, height, role):
        self.width = width
        self.mobile = width < 1000
        self.role = role
        self.out = args.out
        self.base = args.base
        self.ctx = browser.new_context(
            viewport={'width': width, 'height': height},
            device_scale_factor=2 if self.mobile else 1,
            is_mobile=self.mobile,
            has_touch=self.mobile,
            reduced_motion='reduce',
            service_workers='block',
        )
        self.ctx.add_init_script(TRACE)
        self.ctx.set_default_timeout(12000)
        self.ctx.route('**/*', self.route)
        self.page = self.ctx.new_page()
        self.events = []
        self.bad = []
        self.actions = []
        self.queries = []
        self.status = 200
        self.failure = 0
        self.pending = None
        self.hold = False
        self.accept = False
        self.ctx.on('weberror', lambda e: self.bad.append(str(e.error)[:200]))
        self.page.on('dialog', self.ask)
        self.page.on('console', lambda msg: self.bad.append('content logged') if SECRET in msg.text else None)
        self.state = {
            'preferences': {
                'owner': IDENTITY,
                'history': 1,
                'memory': 1,
                'consent': 0,
                'nickname': '',
                'tone': 'warm',
                'reply_length': 'normal',
            },
            'provider': {'configured': False, 'model': None, 'status': 'not_connected'},
            'messages': [],
            'pages': [],
            'runs': [],
            'memories': [],
            'conversations': [],
        }

    def ask(self, dialog):
        self.events.append(dialog.type)
        dialog.accept() if self.accept else dialog.dismiss()

    def use(self, control):
        control.tap() if self.mobile else control.click()

    def open(self, suffix=''):
        url = ('/?app=' + APP if self.role == 'guest' else ROUTE) + suffix
        self.page.goto(self.base + url, wait_until='domcontentloaded')
        if self.role == 'guest':
            frame = self.page.locator('iframe[src*="' + APP + '"]')
            self.frame = frame.element_handle(timeout=35000).content_frame()
            expect(self.page.locator('.hub-frame-loading')).to_have_count(0, timeout=35000)
        else:
            self.frame = self.page.main_frame
        self.field = self.frame.locator('#wd-diary')
        self.btn = lambda title: button(self.frame, title)
        if 'view=' not in suffix:
            expect(self.field).to_be_visible(timeout=25000)
            if not self.hold:
                expect(self.field).to_be_enabled(timeout=20000)

    def route(self, route):
        request = route.request
        url = urlsplit(request.url)
        path = url.path
        if url.scheme in ('file', 'blob', 'data'):
            return route.continue_()
        if url.netloc != urlsplit(self.base).netloc or SECRET in request.url:
            self.bad.append('unexpected destination or text in URL')
            return route.abort()
        if not path.startswith('/api/') and request.method in ('GET', 'HEAD'):
            return route.continue_()
        self.queries.append((request.method, path))
        if path == '/api/hub/feedback/session':
            return route.fulfill(json={'authenticated': self.role != 'guest', 'owner': False})
        if path == '/api/hub/session':
            return route.fulfill(
                json={'authenticated': self.role != 'guest', 'userId': None if self.role == 'guest' else IDENTITY}
            )
        if self.role != 'guest':
            if path == '/api/hub/state/' + APP and request.method == 'GET':
                return route.fulfill(json={'revision': 19, 'values': {}})
            if path == API + '/state' and request.method == 'GET':
                if self.hold:
                    self.pending = route
                    return
                if self.status != 200:
                    return route.fulfill(status=self.status, json={'error': 'STORAGE_UNAVAILABLE'})
                payload = dict(self.state)
                if url.query == 'export=1':
                    payload.update(exported_at='2026-12-20T01:00:00Z', version=1)
                return route.fulfill(json=payload)
            if path == API + '/action' and request.method == 'POST':
                data = request.post_data_json
                self.actions.append(data)
                if self.failure:
                    code, self.failure = self.failure, 0
                    return route.fulfill(status=code, json={'error': 'STORAGE_UNAVAILABLE'})
                if data.get('action') == 'page.save':
                    assert set(data) == {'action', 'id', 'date', 'content', 'mood', 'sources', 'title'}
                    entry = {**data, 'sources': json.dumps(data['sources'])}
                    self.state['pages'] = [entry] + [i for i in self.state['pages'] if i['id'] != entry['id']]
                    return route.fulfill(json={'ok': True, 'id': data['id']})
                if data.get('action') == 'settings':
                    assert data['nickname'] == '小夏' and not data['consent']
                    self.state['preferences']['nickname'] = data['nickname']
                    return route.fulfill(json={'ok': True})
            if path == API + '/chat' and self.role == 'restricted':
                assert request.post_data_json['text'] == '一条对话测试'
                return route.fulfill(status=403, json={'error': 'CHAT_RESTRICTED'})
        self.bad.append((request.method, path))
        return route.abort()


@contextmanager
def visit(browser, args, width=1280, height=820, role='guest'):
    v = Visit(browser, args, width, height, role)
    try:
        yield v
        assert not v.bad, v.bad
        assert SECRET not in json.dumps(v.ctx.storage_state(), ensure_ascii=False)
        if v.role == 'guest':
            assert not v.actions and not any(path.startswith(API) for _, path in v.queries)
        assert v.frame.evaluate("!JSON.stringify(sessionStorage).includes('" + SECRET + "')")
        assert v.frame.evaluate('paperTest.images.every(u=>paperTest.released.includes(u))')
    except Exception:
        if v.ctx.pages:
            v.ctx.pages[-1].screenshot(path=args.out / 'letter-failure.png', scale='css')
        print('Browser', role, width, v.bad, v.queries, flush=True)
        raise
    finally:
        v.ctx.close()


def diary(v, body=NOTE, mood=1):
    v.frame.get_by_label('手账日期').fill(DAY)
    v.use(v.btn(MOODS[mood]))
    v.field.fill(body)


def preview(v, control=None):
    v.frame.evaluate('paperTest.printed=[]')
    v.use(control if control is not None else v.btn('做成信笺'))
    paper = v.frame.locator('dialog.wd-print[open]')
    expect(paper.locator('img')).to_be_visible(timeout=15000)
    return paper


def close(v, paper):
    src = paper.locator('img').get_attribute('src')
    v.use(button(paper, '关闭信笺'))
    expect(paper).to_have_count(0)
    v.frame.wait_for_function('u=>paperTest.released.includes(u)', arg=src)


def inspect(v, paper, label, body):
    view = paper.evaluate(
        """d=>{
      const i=d.querySelector('img'),box=d.getBoundingClientRect();
      return [d.clientWidth,d.scrollWidth,d.clientHeight,d.scrollHeight,
        i.naturalWidth,i.naturalHeight,Math.min(...[...d.querySelectorAll('button,a')].map(b=>b.getBoundingClientRect().height)),
        box.right<=innerWidth+1&&box.bottom<=innerHeight+1];
    }"""
    )
    assert view[0] + 1 >= view[1] and view[2] + 1 >= view[3] and view[-1], view
    assert view[4:6] == [1500, 2000] and view[6] >= 44, view
    marks = v.frame.evaluate('paperTest.printed')
    actual = ''.join(row[0] for row in marks if 690 < row[2] < 1800)
    assert actual == body.replace('\n', ''), actual
    if v.role == 'guest':
        # The parent site's floating menu occupies its top-left 54px above the iframe.
        for item in ['h2', 'img']:
            bounds = paper.locator(item).bounding_box()
            assert bounds['x'] >= 54 or bounds['y'] >= 54, (item, bounds)
    snapshot(v, label + '-preview')
    raw = save(v, paper.get_by_role('link', name='保存图片', exact=True), label + '-sheet.png')
    png = cv2.imdecode(np.frombuffer(raw, dtype=np.uint8), cv2.IMREAD_COLOR)
    assert png.shape == (2000, 1500, 3)
    assert png[:510].std() > 30 and png[710:1750].std() > 11
    assert IDENTITY.encode() not in raw and b'eXIf' not in raw
    return png


def layouts(browser, args):
    for w, h in [(1366, 850), (390, 844), (320, 568), (568, 320)]:
        with visit(browser, args, w, h) as v:
            v.open()
            assert v.frame.locator('a[target=_top]').count() == 1
            expect(v.btn('做成信笺')).to_be_disabled()
            diary(v)
            if w == 390:
                v.use(v.btn('调暗灯光'))
                expect(v.btn('调亮灯光')).to_have_attribute('aria-pressed', 'false')
                assert v.frame.locator('.wd-letter').evaluate(
                    """e=>matchMedia('(prefers-reduced-motion:reduce)').matches &&
                    getComputedStyle(e).transitionProperty==='none' && !e.getAnimations().length"""
                )
                snapshot(v, 'dim')
                v.use(v.btn('调亮灯光'))
                expect(v.field).to_have_value(NOTE)
            label = 'guest-' + str(w)
            snapshot(v, label)
            before = v.frame.evaluate('paperTest.images.length')
            assert before == 0 and v.frame.evaluate('typeof HubBeforeLeave==="function"')
            sheet = preview(v)
            inspect(v, sheet, label, NOTE)
            words = [w[0] for w in v.frame.evaluate('paperTest.printed')]
            assert '还平静' in words and any('2024年2月29日' in word for word in words)
            close(v, sheet)
            expect(v.field).to_have_value(NOTE)
            assert v.frame.evaluate('typeof HubBeforeLeave==="function"')
            doc = save(v, v.btn('下载手账'), label + '.md')
            assert doc.decode() == '# 晚灯 · 2024-02-29\n\n心情　还平静\n\n' + NOTE
            v.frame.wait_for_function('typeof window.HubBeforeLeave!=="function"')
            if w in (320, 568):
                v.field.fill('这一页写给明天的自己。' * 40)
                album_sheet = preview(v)
                expect(button(album_sheet, '下载整册')).to_be_visible()
                snapshot(v, label + '-album')
                assert album_sheet.evaluate('e=>e.scrollWidth<=e.clientWidth+1&&e.scrollHeight<=e.clientHeight+1')
                close(v, album_sheet)
            print('  layout, handoff and guard', w, h, flush=True)


def local(browser, args):
    with visit(browser, args, 390, 844) as v:
        v.open()
        f = v.frame
        choose = f.locator('input[type=file]')
        old = '\ufeff# 晚灯 · 2023-01-26\r\n\r\n心情　很不错\r\n\r\n' + NOTE
        with v.page.expect_file_chooser() as ready:
            v.use(v.btn('打开旧稿'))
        ready.value.set_files({'name': '晚灯.md', 'mimeType': 'text/markdown', 'buffer': old.encode()})
        expect(v.field).to_have_value(NOTE)
        expect(f.get_by_label('手账日期')).to_have_value('2023-01-26')
        expect(v.btn('很不错')).to_have_attribute('aria-pressed', 'true')
        for bad in ['  ', '# 晚灯 · 2022-02-29\n\n不存在', '晚' * 12001, b'\xff\xff', b'A' * 65537]:
            text_file(choose, bad)
            expect(f.locator('.wd-notice')).to_have_attribute('role', 'alert')
            expect(v.field).to_have_value(NOTE)
        incoming = SECRET + '<img src=x onerror=alert(1)>'
        text_file(choose, incoming, '明天.txt')
        expect(v.field).to_have_value(NOTE)
        v.accept = True
        text_file(choose, incoming, '明天.txt')
        expect(v.field).to_have_value(incoming)
        expect(f.locator('.wd-moods [aria-pressed=true]')).to_have_count(0)
        assert v.events == ['confirm', 'confirm'], v.events
        assert not f.locator('img[src=x]').count()
        clear = f.get_by_label('手账日期')
        clear.fill('')
        expect(v.btn('做成信笺')).to_be_disabled()
        clear.fill(DAY)
        v.use(v.btn('不太好'))
        f.evaluate('paperTest.failed=true')
        v.use(v.btn('做成信笺'))
        dialog = f.locator('dialog.wd-print[open]')
        expect(dialog.get_by_role('alert')).to_contain_text('原文')
        v.use(button(dialog, '重新制作'))
        expect(dialog.locator('img')).to_be_visible()
        expect(v.field).to_have_value(incoming)
        v.page.keyboard.press('Escape')
        expect(dialog).to_have_count(0)
        v.page.reload(wait_until='domcontentloaded')
        f2 = v.page.frame_locator('iframe[src*="' + APP + '"]')
        expect(f2.locator('#wd-diary')).to_have_value('', timeout=20000)
        v.frame = v.page.locator('iframe[src*="' + APP + '"]').element_handle().content_frame()
        print('  legacy open, protected replacement, bad files, export retry and fresh empty page', flush=True)


def album(browser, args):
    with visit(browser, args, 390, 844) as v:
        v.open()
        v.field.fill(NOTE)
        thumbs = []
        for i, mood in enumerate(MOODS):
            v.use(v.btn(mood))
            shot = v.frame.locator('.wd-panorama').screenshot(
                path=v.out / ('mood-' + str(i) + '.png'), scale='css'
            )
            image = cv2.imdecode(np.frombuffer(shot, np.uint8), cv2.IMREAD_COLOR)
            assert all(cv2.absdiff(image, other).mean() > 4 for other in thumbs)
            thumbs.append(image)
        line = '湖边第十七分钟，风从林间吹来，树梢在发亮。'
        active = '<script>bad()</script><img src="https://invalid.example/private">'
        content = active + '\n\n' + line * 55 + SECRET
        v.field.fill(content)
        paper = preview(v)
        total = int(paper.locator('output').inner_text().split('/')[-1])
        assert 2 < total < 10, total
        snapshot(v, 'paged')
        first = save(v, paper.get_by_role('link', name='保存本页'), 'page-01.png')
        for i in range(1, total):
            v.use(button(paper, '下一页'))
            expect(paper.locator('img')).to_be_visible()
            expect(paper.locator('output')).to_contain_text(str(i + 1) + ' /')
        expect(button(paper, '下一页')).to_be_disabled()
        last = save(v, paper.get_by_role('link', name='保存本页'), 'page-last.png')
        assert last != first
        actual = ''.join(s for s, x, y in v.frame.evaluate('paperTest.printed') if 690 < y < 1800)
        assert actual == content.replace('\n', '')
        v.use(button(paper, '上一页'))
        expect(paper.locator('img')).to_be_visible()
        raw = save(v, button(paper, '下载整册'), 'book.html')
        assert b'<script' not in raw and b'<img' not in raw and b'&lt;script&gt;' in raw
        offline = v.ctx.new_page()
        offline.goto((args.out / 'book.html').resolve().as_uri())
        checked_width(offline)
        offline.screenshot(path=v.out / 'offline-mobile.png', scale='css')
        offline.set_viewport_size({'width': 880, 'height': 1130})
        offline.emulate_media(media='print')
        assert offline.locator('section').count() == total
        assert ''.join(offline.locator('main div').all_text_contents()) == content.replace('\n', '')
        assert offline.locator('section').evaluate_all(
            """pages=>pages.every(s=>{
          const body=s.querySelector('main'),foot=s.querySelector('footer');
          return body.getBoundingClientRect().bottom<=foot.getBoundingClientRect().top &&
            body.scrollWidth<=body.clientWidth+1&&getComputedStyle(s.firstChild).backgroundImage.startsWith('url("data:image/png');
        })"""
        )
        offline.locator('section').first.screenshot(path=v.out / 'offline.png', scale='css')
        pdf = offline.pdf(path=v.out / 'album.pdf', prefer_css_page_size=True, print_background=True)
        with fitz.open(stream=pdf, filetype='pdf') as doc:
            assert len(doc) == total
            for sheet in doc:
                assert 593 < sheet.rect.width < 597 and 840 < sheet.rect.height < 844
                # Chrome embeds a CSS background inside a PDF pattern, outside the direct page resources.
                assert any((i['width'], i['height']) == (1500, 510) for i in sheet.get_image_info())
                assert sheet.get_text().strip()
            assert SECRET in doc[-1].get_text().replace(' ', '').replace('\n', '')
        offline.close()
        close(v, paper)
        v.field.fill('月' * 12000)
        expect(v.frame.locator('.wd-count')).to_contain_text('0 字')
        paper = preview(v)
        assert int(paper.locator('output').inner_text().split('/')[-1]) > 30
        close(v, paper)
        print('  five distinct moods,', total, 'pages, full offline text, 12000 characters', flush=True)


def account(browser, args):
    with visit(browser, args, 1280, 840, 'account') as v:
        v.open()
        diary(v, SECRET)
        v.use(v.btn('相伴'))
        v.use(v.btn('看看对话示例'))
        expect(v.frame.locator('.sample-banner')).to_contain_text('固定脚本')
        v.use(v.btn('写一页'))
        expect(v.field).to_have_value(SECRET)
        sheet = preview(v)
        close(v, sheet)
        assert not v.actions
        v.failure = 503
        v.use(v.btn('保存手账'))
        expect(v.frame.locator('.alert')).to_be_visible()
        expect(v.field).to_have_value(SECRET)
        v.use(v.btn('保存手账'))
        expect(v.field).to_have_value('')
        assert len(v.actions) == 2 and v.actions[0] == v.actions[1]
        page = v.actions[1]
        assert (
            page['content'] == SECRET
            and page['mood'] == '还平静'
            and page['date'] == DAY
            and page['sources'] == []
        )
        v.use(v.btn('记忆手账'))
        card = v.frame.locator('.journal-card').first
        expect(card).to_contain_text(SECRET)
        sheet = preview(v, card.get_by_role('button', name='做成信笺 ' + SECRET))
        inspect(v, sheet, 'journal', SECRET)
        close(v, sheet)
        assert len(v.actions) == 2
        v.use(v.btn('设置'))
        v.frame.get_by_placeholder('留空也可以').fill('小夏')
        v.use(v.btn('保存偏好'))
        expect(v.frame.get_by_placeholder('留空也可以')).to_have_value('小夏')
        assert SECRET not in json.dumps(v.actions[-1]) and v.actions[-1]['action'] == 'settings'
        raw = save(v, v.btn('导出 JSON'), 'fixture.json')
        assert json.loads(raw)['pages'][0]['content'] == SECRET
        assert not any(path.endswith('/chat') for _, path in v.queries)
        print('  explicit account save, retry ID, existing page print, settings, account export', flush=True)

    with visit(browser, args, 390, 844, 'account') as v:
        v.state['preferences']['history'] = 0
        v.open()
        diary(v)
        expect(v.btn('保存手账')).to_have_count(0)
        sheet = preview(v)
        close(v, sheet)
        assert not v.actions
        print('  history paused retains local print', flush=True)

    with visit(browser, args, 320, 680, 'account') as v:
        stamp = '2026-01-01T00:00:00Z'
        title = '一晚的星星'
        excerpt = '请记住，楼下的老木树正在开花。'
        v.state.update(
            pages=[
                {
                    'id': 'page-003',
                    'date': DAY,
                    'title': title,
                    'content': NOTE,
                    'mood': None,
                    'sources': '["answer-1"]',
                }
            ],
            memories=[
                {
                    'id': 'memory-1',
                    'topic': '一株树',
                    'type': '近况',
                    'content': '住处有树。',
                    'updated': stamp,
                    'expires': None,
                    'sources': '["message1"]',
                }
            ],
            messages=[
                {'id': 'message1', 'role': 'user', 'content': excerpt, 'created': stamp},
                {'id': 'answer-1', 'role': 'assistant', 'content': NOTE, 'created': stamp},
            ],
        )
        v.open('?view=journal')
        card = v.frame.locator('.journal-card')
        expect(card).to_contain_text('我保存的 AI 摘录')
        card.locator('.entry-tools').scroll_into_view_if_needed()
        snapshot(v, 'original-sources')
        assert card.locator('.entry-tools button').evaluate_all(
            'items=>items.every(el=>el.offsetWidth>=44&&el.offsetHeight>=44)'
        )
        sheet = preview(v, button(card, '做成信笺 ' + title))
        inspect(v, sheet, 'old-diary', NOTE)
        assert not any(
            text in MOODS or text in (excerpt, title, IDENTITY)
            for text, _, _ in v.frame.evaluate('paperTest.printed')
        )
        close(v, sheet)
        assert not v.actions
        v.use(button(card, '编辑留页 ' + title))
        expect(v.frame.get_by_label('自评心情')).to_have_value('')
        v.frame.get_by_label('今天想留下的').fill('重新写的一行。')
        v.use(v.btn('保存这一页'))
        expect(card).to_contain_text('重新写的一行。')
        assert len(v.actions) == 1 and v.actions[0]['sources'] == ['answer-1']
        assert v.actions[0]['id'] == 'page-003' and v.actions[0]['mood'] == ''
        v.use(v.frame.get_by_role('button', name=re.compile('确认的记忆')))
        v.use(v.btn('查看来源'))
        expect(v.frame.locator('blockquote')).to_contain_text(excerpt)
        assert len(v.actions) == 1
        print('  existing entries retain sources, memory details and no-mood preference', flush=True)

    with visit(browser, args, 1280, 840, 'restricted') as v:
        v.state.update(
            provider={'configured': True, 'model': 'fixture'},
            conversations=[
                {
                    'id': 'convo_01',
                    'title': '周末',
                    'mood': '有点累',
                    'mode': 'listen',
                    'created': '2026-01-01T00:00:00Z',
                }
            ],
            messages=[{'id': 'record_01', 'conversation': 'convo_01', 'role': 'user', 'content': '以前的谈话'}],
        )
        v.state['preferences']['consent'] = 1
        v.open('?view=chat&chat=convo_01')
        expect(v.frame.locator('.chat-messages')).to_contain_text('以前的谈话')
        v.frame.get_by_label('对话内容').fill('一条对话测试')
        v.use(v.btn('发送消息'))
        expect(v.frame.locator('.alert')).to_contain_text('站主')
        expect(v.frame.get_by_label('对话内容')).to_have_value('一条对话测试')
        v.use(v.btn('写一页'))
        expect(v.btn('保存手账')).to_be_visible()
        expect(v.field).to_have_value('')
        assert not v.actions
        print('  chat deep link, simulated 403 preserves diary permissions', flush=True)


def faults(browser, args):
    with visit(browser, args, 1280, 850, 'account') as v:
        v.hold = True
        v.open()
        expect(v.field).to_be_disabled()
        v.use(v.btn('记忆手账'))
        assert v.pending
        v.hold = False
        v.pending.fulfill(json=v.state)
        expect(v.btn('记忆手账')).to_have_attribute('aria-current', 'page')
        v.use(v.frame.get_by_label('主要导航').get_by_role('button', name='写一页'))
        expect(v.field).to_be_enabled()
        print('  delayed initialization respects tab change', flush=True)

    with visit(browser, args, 320, 568, 'account') as v:
        v.open()
        f = v.frame
        f.evaluate(
            """() => {
            const arrayBuffer=File.prototype.arrayBuffer;
            File.prototype.arrayBuffer=async function() {
                const bytes=await arrayBuffer.call(this);
                return new Promise(resolve=>window.releaseRead=()=>resolve(bytes));
            };
        }"""
        )
        text_file(f.locator('input[type=file]'), '被切换页面中断的旧稿')
        f.wait_for_function('typeof releaseRead === "function"')
        expect(v.field).to_be_disabled()
        v.use(v.btn('记忆手账'))
        expect(f.locator('.week-review')).to_be_visible()
        snapshot(v, 'account-week')
        days = f.locator('.week-review>div')
        assert days.count() == 7
        assert days.evaluate_all("days=>new Set(days.map(d=>d.offsetTop)).size===1")
        v.use(f.get_by_label('主要导航').get_by_role('button', name='写一页'))
        v.field.fill(SECRET)
        f.evaluate(
            '''async () => {
            releaseRead();
            await new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done)));
        }'''
        )
        expect(v.field).to_have_value(SECRET)
        assert not v.events and not v.actions
        print('  one-week row and stale file read discarded after switching tabs', flush=True)

    with visit(browser, args, 390, 844, 'account') as v:
        v.status = 503
        v.open()
        expect(v.frame.locator('.alert')).to_contain_text('连不上')
        diary(v, SECRET)
        v.status = 200
        v.use(v.btn('重试'))
        expect(v.btn('保存手账')).to_be_enabled()
        expect(v.field).to_have_value(SECRET)
        assert not v.actions
        print('  temporary service outage and manual retry preserve local entry', flush=True)

    for status in (401, 403):
        with visit(browser, args, 390, 844, 'account') as v:
            v.state['pages'] = [
                {
                    'id': 'older_01',
                    'title': '旧记录',
                    'date': DAY,
                    'mood': None,
                    'sources': '[]',
                    'content': '先前的一页',
                }
            ]
            v.open()
            diary(v, SECRET)
            v.failure = status
            v.use(v.btn('保存手账'))
            expect(v.frame.locator('.alert')).to_be_visible()
            expect(v.btn('保存手账')).to_have_count(0)
            expect(v.field).to_have_value(SECRET)
            sheet = preview(v)
            close(v, sheet)
            v.use(v.btn('记忆手账'))
            expect(v.frame.locator('.journal-card')).to_have_count(0)
            assert len(v.actions) == 1
            print('  access revoked', status, 'clears records while retaining unsaved text', flush=True)


def main():
    groups = {'layouts': layouts, 'local': local, 'album': album, 'account': account, 'faults': faults}
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5176')
    parser.add_argument('--out', type=Path, default=Path('outputs/v7/letter'))
    parser.add_argument('--groups', nargs='+', choices=list(groups), default=list(groups))
    args = parser.parse_args()
    args.base = args.base.rstrip('/')
    if urlsplit(args.base).hostname not in ('127.0.0.1', 'localhost', '::1'):
        parser.error('An isolated local development or preview origin is required.')
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        print('Chrome', browser.version, flush=True)
        try:
            for key in args.groups:
                print(key, flush=True)
                groups[key](browser, args)
        finally:
            browser.close()
    print('Letter checks complete', *args.groups)


if __name__ == '__main__':
    main()
