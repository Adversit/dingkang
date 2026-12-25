"""Visit the real workspace with generated local documents and isolated HTTP fixtures only."""
import argparse
from hashlib import sha256
import importlib.util
import json
from pathlib import Path
import re
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

OUT = Path('outputs/v7/excerpts')
BASE = 'http://127.0.0.1:5173'
API = '/api/m/zhizheng-research/'


def script(name):
    spec = importlib.util.spec_from_file_location(name, Path(__file__).with_name(name + '.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    module.BASE, module.OUT = BASE, OUT
    return module


E = script('verify-evidence-product')
T = script('verify-tools-v7')
button = T.button
SAMPLE = ('# 秋季图书馆服务调查\r\n'
          '本轮覆盖 8 所学校，回收有效问卷 1,280 份。\r\n'
          '\r\n'
          '读者中，９３％ 使用过预约服务。\r\n'
          '预算表将在下次会议复核。\n'
          '跨馆借阅窗口由 2 个增至 5 个。\n'
          '🔖 下一轮访谈请补充非在校读者。\n'
          '内部资料 ZX-473 不外发。\n'
          '  会议补记 🍐  \n'
          '读者中，９３％ 使用过预约服务。\n'
          '<img src=x onerror=alert(1)> [链接](https://example.org/)')
NOTE = '调查仍需覆盖社区读者。<script>alert(1)</script>'
TITLE = '秋季图书馆服务 · 引用核对'


def app_alert(scope):
    # Next adds its own assertive route announcement outside the app.
    return scope.locator('[role=alert]:not(#__next-route-announcer__)')


def item(name, body, mime='text/plain'):
    return {'name': name, 'buffer': body.encode('utf8') if isinstance(body, str) else body, 'mimeType': mime}


def open_sheet(s, file):
    # Use the visible control so keyboard focus follows the same path as a person selecting a file.
    with s.page.expect_file_chooser() as picker:
        button(s.f, '制作摘录单').press('Enter')
    picker.value.set_files(file)
    region = s.f.get_by_role('region', name='本机单份摘录')
    expect(region).to_be_visible(timeout=25000)
    expect(region.get_by_label('查找原文')).to_be_focused()
    return region


def printout(s, region, expected, omitted, label):
    dest = OUT / (s.name + '-' + label + '.html')
    with s.page.expect_download() as result:
        button(region, '下载摘录单').click()
    result.value.save_as(dest)
    html = dest.read_text('utf8')
    assert all(t in html for t in expected), html[-1300:]
    assert not any(t in html for t in omitted), html[-1300:]
    assert not re.search(r'<script|<a href=|<img', html, re.I)
    ctx = s.ctx.browser.new_context(viewport=s.page.viewport_size, offline=True)
    try:
        page = ctx.new_page()
        requests = []
        page.on('request', lambda req: requests.append(req.url) if req.url.startswith('http') else None)
        page.goto(dest.resolve().as_uri())
        T.check_width(page)
        page.screenshot(path=dest.with_suffix('.png'), full_page=True)
        page.emulate_media(media='print')
        expect(page.locator('article').first).to_be_visible()
        assert not requests, requests
    finally:
        ctx.close()


def reader(browser, width, role='guest'):
    with E.desk(browser, width, role) as s:
        s.capture('home')
        file = item('读者调研.md', '\ufeff' + SAMPLE)
        sheet = open_sheet(s, file)
        s.capture('read')
        expect(button(sheet, '下载摘录单')).to_be_disabled()
        query = sheet.get_by_label('查找原文')
        query.fill('93%')
        expect(sheet.locator('mark')).to_have_text(['９３％', '９３％'])
        sheet.get_by_role('checkbox').nth(0).check()
        assert s.leave_guard()
        query.fill('窗口')
        sheet.get_by_role('checkbox').check()
        button(sheet, '查看第 6 行原文').click()
        modal = s.f.get_by_role('dialog')
        expect(modal.locator('mark')).to_have_text('跨馆借阅窗口由 2 个增至 5 个。')
        s.capture('dialog')
        s.page.keyboard.press('Escape')
        expect(modal).to_have_count(0)
        expect(button(sheet, '查看第 6 行原文')).to_be_focused()
        query.fill('没有这句话')
        button(sheet, '查看全部原文').click()
        button(sheet, '含数字').click()
        expect(sheet.get_by_role('checkbox')).to_have_count(6)
        button(sheet, '含数字').click()
        button(sheet, '下一组原文').click()
        expect(sheet.locator('ol').first).to_contain_text('img src=')
        button(sheet, '上一组原文').click()
        sheet.get_by_label('摘录单标题').fill(TITLE)
        if width <= 800:
            button(sheet, '已选 2').click()
        expect(sheet.locator('aside blockquote')).to_have_count(2)
        note = sheet.get_by_label('第 1 条摘录批注')
        note.fill(NOTE)
        s.capture('notes')
        if role=='guest' and width in (1280,390):
            T.change_appearance(s.page,s.f,3,note)
            T.open_menu(s.page,s.f,3)
            prevented=[]
            def cancel_leave(dialog):
                prevented.append(dialog.message)
                dialog.dismiss()
            s.page.once('dialog',cancel_leave)
            s.page.locator('.hub-module-return').click()
            expect(note).to_have_value(NOTE)
            assert len(prevented)==1, prevented
            if s.page.locator('.hub-module-return').is_visible():
                s.page.locator('#hub-module-tools .hub-module-tools-heading button').click()
        s.page.once('dialog', lambda d: d.dismiss())
        button(sheet, '移除第 1 条摘录').click()
        expect(note).to_have_value(NOTE)
        s.f.get_by_role('tab', name='文献库').click()
        assert s.leave_guard()
        if role == 'owner':
            button(s.f, '导出').click()
            backup = T.download(s.page, s.f.get_by_role('button', name=re.compile('导出课题完整 JSON')))
            assert all(marker not in backup for marker in (TITLE,NOTE,file['name'],sha256(file['buffer']).hexdigest()))
            button(s.f, '关闭弹窗').click()
        if role == 'empty':
            button(s.f, '回到本机摘录').click()
        else:
            s.f.get_by_role('tab', name='文献库').press('ArrowLeft')
            expect(s.f.get_by_role('tab', name='证据对照')).to_be_focused()
        if width <= 800:
            button(sheet, '已选 2').click()
        expect(note).to_have_value(NOTE)
        digest = sha256(file['buffer']).hexdigest()
        printout(s, sheet, [digest, TITLE, '第 4 行', '第 6 行', '９３％', '社区读者', '&lt;script&gt;'],
                 ['第 10 行', '不外发', 'ZX-473', '🍐', 'PDF 第', '原始资料'], 'quote')
        assert not s.leave_guard()
        note.fill('第二轮补充')
        s.page.once('dialog', lambda d: d.dismiss())
        button(sheet, '退出摘录').click()
        expect(note).to_have_value('第二轮补充')
        s.page.once('dialog', lambda d: d.accept())
        button(sheet, '退出摘录').click()
        expect(sheet).to_have_count(0)
        assert not s.leave_guard()
        for frame in s.page.frames:
            if frame.url.startswith(BASE):
                state = frame.evaluate('JSON.stringify([localStorage,sessionStorage,location.href])')
                assert all(t not in state for t in [TITLE, '读者调研', '预约服务', NOTE, digest]), state[:80]




def pdf_reader(browser, width, role='guest'):
    with E.desk(browser, width, role) as s:
        file = E.material()[0]
        s.upload(file)
        button(s.f,'摘录这一份').click()
        region = s.f.get_by_role('region', name='本机单份摘录')
        expect(region).to_be_visible(timeout=15000)
        field = region.get_by_label('查找原文')
        field.fill('履约率')
        expect(region.get_by_role('checkbox')).to_have_count(1)
        region.get_by_role('checkbox').press('Space')
        expect(region.get_by_role('checkbox')).to_be_checked()
        assert s.leave_guard()
        s.capture('pdf')
        opener = region.get_by_role('button',name=re.compile('查看.*第 2 页原文'))
        opener.press('Enter')
        modal = s.f.get_by_role('dialog')
        expect(modal.locator('mark')).to_have_text(E.OLD)
        button(modal,'查看 PDF 版面').click()
        expect(modal.get_by_label('物理页码')).to_have_value('2')
        expect(modal.locator('canvas')).to_be_visible()
        s.capture('layout')
        button(modal,'回到文字定位').click()
        expect(modal.locator('mark')).to_have_text(E.OLD)
        button(modal,'关闭窗口').click()
        expect(opener).to_be_focused()
        assert region.evaluate('e=>e.ownerDocument.defaultView.activeSourceURLs()')==0
        if width <= 800:
            button(region,'已选 1').click()
        note = region.get_by_label('第 1 条摘录批注')
        note.fill('保留原有统计范围')
        # No operating-system clipboard is touched. Resolve the simulated permission later.
        region.evaluate("""e=>{
          const w=e.ownerDocument.defaultView;
          Object.defineProperty(w.navigator,'clipboard',{configurable:true,value:{
            writeText:text=>new Promise((resolve,reject)=>{w.copied=text;w.resolveCopy=resolve;w.denyCopy=reject;})}});
        }""")
        button(region, '复制引用').click()
        note.fill('核实样本范围后再决定')
        copied = region.evaluate('e=>{const w=e.ownerDocument.defaultView;w.resolveCopy();return w.copied;}')
        digest = sha256(file['buffer']).hexdigest()
        assert all(t in copied for t in ['保留原有统计范围',E.OLD,digest,'PDF 第 2 页',file['name']])
        assert s.leave_guard()
        expect(note).to_have_value('核实样本范围后再决定')
        button(region, '复制引用').click()
        region.evaluate('e=>e.ownerDocument.defaultView.denyCopy()')
        expect(region).to_contain_text('无法使用剪贴板')
        assert s.leave_guard()
        button(region, '复制引用').click()
        region.evaluate('e=>e.ownerDocument.defaultView.resolveCopy()')
        expect(region).to_contain_text('已复制')
        assert not s.leave_guard()
        note.fill('再次核对范围')
        printout(s,region,[E.OLD,digest,'PDF 第 2 页','再次核对范围'],[E.LEFT,E.UNCHANGED,'ZZA-317'],'pdf-report')
        assert not s.leave_guard()
        note.fill('更换前保留')
        s.page.once('dialog',lambda d:d.dismiss())
        s.f.locator('[data-local-single]').set_input_files(item('外部.txt','新资料'))
        expect(note).to_have_value('更换前保留')
        s.page.once('dialog',lambda d:d.accept())
        s.f.locator('[data-local-single]').set_input_files(item('损坏.pdf',b'broken','application/pdf'))
        expect(region.get_by_role('alert')).to_contain_text('缺少 PDF 文件头')
        expect(note).to_have_value('更换前保留')
        assert s.leave_guard()
        s.page.once('dialog',lambda d:d.accept())
        s.f.locator('[data-local-single]').set_input_files(item('外部.txt','资料已更换'))
        expect(region).to_contain_text('资料已更换')
        expect(button(region,'下载摘录单')).to_be_disabled()
        assert not s.leave_guard()


def file_errors(browser):
    with E.desk(browser, 390) as s:
        picker=s.f.locator('[data-local-single]')
        for bad, reason in [
            (item('bad.txt',b'\xff\x00'),'UTF-8'),
            (item('blank.txt','  \n '),'正文'),
            (item('over.txt','a'*300001),'30 万'),
            (item('binary.md',b'Hello\0World'),'纯文本'),
            (item('oversize.txt',b'f'*(2*1024*1024+1)),'2 MiB'),
            (item('word.docx','invalid'),'请选择 PDF'),
            (E.document('扫描.pdf',[[]]),'OCR'),
            (E.document('受限.pdf',[['私有正文']],locked=True),'密码'),
        ]:
            picker.set_input_files(bad)
            expect(app_alert(s.f)).to_contain_text(reason,timeout=15000)
            assert not s.leave_guard()
        picker.set_input_files(E.document('慢读.pdf',[[E.OLD]]*120))
        button(s.f.get_by_role('status').filter(has_text='正在'),'取消').click()
        expect(button(s.f,'制作摘录单')).to_be_enabled()
        region = open_sheet(s,E.document('混合文件.pdf',[[],[E.OLD]]))
        expect(region).to_contain_text('有 1 页无文字层')
        expect(region.get_by_role('button',name=re.compile('查看.*第 2 页原文'))).to_be_visible()
        button(region,'退出摘录').click()
        s.f.locator('.zz-paste summary').click()
        s.f.get_by_label('出处或文献名').fill('现场访谈')
        s.f.get_by_label('摘录原文').fill('故障处理以现场记录为准。')
        button(s.f,'加入对照').click()
        button(s.f,'打开精读').click()
        expect(button(s.f,'上传 PDF')).to_have_count(0)
        expect(button(s.f,'制作摘录单')).to_be_visible()
        open_sheet(s,item('现场笔记.txt','本机材料')).get_by_role('checkbox').check()
        assert s.leave_guard()


class Projects:
    """A delayed first save and fully isolated, versioned simulated workspaces."""
    def __init__(self):
        a = T.research_data()['project']
        a['state']['readingCards'].append(dict(
            id='kept-card', paperId='paper1', status='reading', summary='旧笔记', problem='', method='',
            data='', findings='', limitations='', questions='', topics=[], methods=[], datasets=[],
            lastPage=4, updatedAt=a['updatedAt']))
        b = T.research_data()['project']
        b.update(id='71a2e170-c024-4557-996f-d4e08e9a3e74', revision=8)
        b['state']['title'] = '独立项目'
        self.first, self.other = a['id'], b['id']
        self.projects = {a['id']: a, b['id']: b}
        self.writes, self.violations = [], []
        self.mode = 'normal'
        self.held = None
        self.attachments = []
        self.uploads = 0

    def respond(self, route, data):
        project = self.projects[data['id']]
        if data['revision'] != project['revision'] or self.mode == 'conflict':
            route.fulfill(status=409, json={'error': '其他人已保存，请核对冲突。'})
        elif self.mode == 'broken':
            route.fulfill(status=200, body='{}', content_type='application/json')
        else:
            project.update(state=data['state'], revision=data['revision'] + 1)
            route.fulfill(json={'revision': project['revision'], 'updatedAt': project['updatedAt']})

    def guard(self, route):
        req = route.request
        url = urlsplit(req.url)
        if url.netloc == urlsplit(BASE).netloc:
            if req.method == 'GET':
                if not url.path.startswith('/api/'):
                    return route.continue_()
                if url.path == API + 'search' and url.query == 'q=library':
                    if self.mode=='invalid-search':
                        return route.fulfill(json={'papers':[{'id':'partial-paper'}]})
                    paper = dict(self.projects[self.first]['state']['papers'][1])
                    paper.update(id='copied-record', title='Synthetic library metadata', doi='10.0000/synthetic-test',
                                 source='合成书目测试', abstract='', readStatus='metadata')
                    return route.fulfill(json={'papers':[paper], 'provider':'模拟检索'})
                if url.path == API + 'files' and url.query == 'id=synthetic-file':
                    return route.fulfill(body=E.material()[0]['buffer'], content_type='application/pdf')
                if url.path == API + 'workspace':
                    if self.mode == 'malformed-index':
                        return route.fulfill(json={'projects': [{}]})
                    if url.query:
                        project = self.projects[url.query.split('=')[1]]
                        return route.fulfill(json={'project': project, 'files': [
                            f for f in self.attachments if f['project_id']==project['id']], 'versions': []})
                    return route.fulfill(json={'projects': [dict(id=p['id'], title=p['state']['title'],
                        revision=p['revision'], updated_at=p['updatedAt']) for p in self.projects.values()]})
                if url.path == API + 'ai':
                    return route.fulfill(json={'configured': True, 'model': '模拟模型'})
            if req.method == 'POST' and url.path == API + 'files':
                self.uploads += 1
                file = E.material()[0]
                attachment = dict(id='synthetic-file', project_id=self.other if self.mode=='misbound' else self.first,
                    name=file['name'], kind='pdf', size=len(file['buffer']), pages=len(E.PAGE_A), status='text',
                    hash=sha256(file['buffer']).hexdigest(), created_at=self.projects[self.first]['updatedAt'])
                if self.mode != 'misbound':
                    self.attachments.append(attachment)
                return route.fulfill(json={'file':attachment})
            if req.method == 'POST' and url.path == API + 'workspace':
                data = req.post_data_json
                self.writes.append(data)
                if data['action'] == 'create':
                    p = T.research_data()['project']
                    p.update(id=data['requestId'], revision=4)
                    p['state']['title'] = data['title']
                    p = self.projects.setdefault(p['id'],p)
                    if self.mode=='incomplete-create':
                        return route.fulfill(json={'project':{'id':p['id']}})
                    return route.fulfill(json={'project': p})
                if data['action'] == 'save' and data['id'] in self.projects:
                    if self.mode == 'hold':
                        self.held = (route, data)
                        return
                    return self.respond(route, data)
        self.violations.append([req.method,url.path])
        route.abort()


def native(browser):
    """Take the explicit cloud-upload path against an isolated simulated project."""
    state = Projects()
    state.projects[state.first]['state']['evidence'] = []
    ctx = browser.new_context(viewport={'width':1280,'height':860}, service_workers='block')
    ctx.route('**/*', state.guard)
    ctx.add_init_script("""{
        const send = window.fetch;
        window.fetch = async (url, options)=>{
          if (options?.body instanceof FormData) {
            const {file, ...fields} = Object.fromEntries(options.body.entries());
            const sum = await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
            window.upload = {...fields, size:file.size, name:file.name,
              hash:Array.from(new Uint8Array(sum)).map(n=>n.toString(16).padStart(2,'0')).join('')};
          }
          return send(url,options);
        };
    }""")
    p = ctx.new_page()
    p.set_default_timeout(8000)
    errors = []
    p.on('pageerror',lambda e: errors.append(str(e)))
    try:
        p.goto(BASE + '/m/zhizheng-research', wait_until='domcontentloaded')
        expect(p.get_by_label('切换研究课题')).to_have_value(state.first, timeout=15000)
        p.get_by_role('tab',name='精读').click()
        pick = p.locator('input[accept="application/pdf,.pdf"]')
        file = E.material()[0]
        state.mode = 'misbound'
        pick.set_input_files(file)
        expect(app_alert(p)).to_contain_text('不完整')
        assert not state.writes and not state.attachments
        state.mode = 'normal'
        pick.set_input_files(file)
        expect(p.locator('.zz-status-pill')).to_contain_text('已同步 · 版本 v4')
        expect(p.get_by_label('PDF 第 1 页')).to_be_visible()
        source = state.attachments[0]
        uploaded = p.evaluate('window.upload')
        assert state.uploads==2 and uploaded == dict(
            projectId=state.first,name=file['name'],size=source['size'],hash=source['hash'],
            kind='pdf',pages='3',checked='3',status='text'), uploaded
        assert state.writes[-1]['state']['papers'][0]['fileId']==source['id']
        page = p.get_by_label('物理页码')
        reading = p.get_by_label('选择要精读的文献')
        current = p.get_by_label('当前阅读页码')
        reading.select_option('paper2')
        reading.select_option('paper1')
        expect(page).to_have_value('3')
        expect(current).to_have_value('3')
        current.fill('99')
        expect(page).to_have_value('3')
        expect(current).to_have_value('3')
        button(p,'保存精读笔记卡').click()
        expect(p.locator('.zz-status-pill')).to_contain_text('已同步 · 版本 v5')
        assert state.writes[-1]['state']['readingCards'][0]['lastPage']==3
        page.fill('2')
        p.get_by_title('显示可选择文本').click()
        text = p.locator('.pdf-text p')
        expect(text).to_contain_text(E.OLD)
        text.evaluate("""(el,quote)=>{
          const start=el.innerText.indexOf(quote);
          const range = new Range();
          range.setStart(el.firstChild,start);
          range.setEnd(el.firstChild,start+quote.length);
          document.getSelection().removeAllRanges();
          document.getSelection().addRange(range);
          el.dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
        }""", E.OLD)
        expect(p.get_by_label('原文摘录 (Quote)')).to_have_value(E.OLD)
        button(p,'保存证据摘录').click()
        expect(p.locator('.zz-status-pill')).to_contain_text('已同步 · 版本 v6')
        ev = state.writes[-1]['state']['evidence'][0]
        assert (ev['page'],ev['fileId'],ev['fileHash'],ev['quote'])==(2,source['id'],source['hash'],E.OLD)
        page.fill('3')
        p.get_by_role('tab',name='证据对照').click()
        button(p,'查看原页').click()
        expect(page).to_have_value('2')
        expect(p.get_by_label('PDF 第 2 页')).to_be_visible()
        p.screenshot(path=OUT/'upload.png')
        p.get_by_role('tab',name='文献库').click()
        state.mode='invalid-search'
        p.locator('.zz-search-bar input').fill('library')
        button(p,'检索').click()
        expect(app_alert(p)).to_contain_text('不完整')
        expect(p.locator('.zz-search-item')).to_have_count(0)
        state.mode='normal'
        button(p,'检索').click()
        button(p,'加入课题').click()
        expect(p.locator('.zz-paper-card')).to_have_count(4)
        bib = p.locator('input[accept=".bib,.ris,.json"]')
        bibliography = item('资料目录.ris', 'TY  - JOUR\nTI  - Indexing library records\nAU  - Shi, Chen\nPY  - 2025\nER  - \n')
        bib.set_input_files(bibliography)
        expect(p.locator('.zz-paper-card')).to_have_count(5)
        expect(p.locator('.zz-status-pill')).to_contain_text('已同步 · 版本 v8')
        paper = state.writes[-1]['state']['papers'][-1]
        assert paper['title']=='Indexing library records' and not paper['verified']
        button(p,'导出').click()
        references = T.download(p,p.get_by_role('button',name=re.compile('导出 BibTeX')))
        assert 'Indexing library records' in references and '10.0000/synthetic-test' in references
        assert E.OLD not in references and source['hash'] not in references
        print('PASS synthetic search, invalid reply, RIS import, BibTeX export',flush=True)
        assert not errors and not state.violations, (errors,state.violations)
        print('PASS synthetic upload, rejected wrong owner project, page 2 quote and reopen',flush=True)
    except Exception:
        p.screenshot(path=OUT/'upload-failure.png')
        print(errors,state.violations,flush=True)
        raise
    finally:
        ctx.close()


def contracts(browser):
    state = Projects()
    ctx = browser.new_context(viewport={'width':1280,'height':860}, service_workers='block')
    ctx.route('**/*', state.guard)
    p = ctx.new_page()
    p.set_default_timeout(6000)
    errors = []
    p.on('pageerror',lambda e: errors.append(str(e)))
    topic = p.get_by_label('切换研究课题')
    reading = p.get_by_label('选择要精读的文献')
    notes = p.locator('.zz-notes-pane textarea').first
    status = p.locator('.zz-status-pill')
    try:
        p.goto(BASE + '/m/zhizheng-research', wait_until='domcontentloaded')
        expect(topic).to_have_value(state.first, timeout=15000)
        p.get_by_role('tab', name='文献库').focus()
        for key,name in [('ArrowRight','精读'),('End','综述'),('Home','证据对照'),
                         ('ArrowLeft','综述'),('ArrowLeft','精读')]:
            p.keyboard.press(key)
            expect(p.get_by_role('tab',name=name,selected=True)).to_be_focused()
            expect(p.get_by_role('tabpanel',name=name)).to_be_visible()
        expect(notes).to_have_value('旧笔记')
        expect(p.get_by_label('当前阅读页码')).to_have_value('4')
        state.mode = 'hold'
        notes.fill('初稿')
        button(p,'保存精读笔记卡').click()
        expect(status).to_contain_text('正在保存')
        notes.fill('定稿')
        p.get_by_label('当前阅读页码').fill('7')
        reading.select_option('paper2')
        expect(notes).to_have_value('')
        notes.fill('第二篇独立笔记')
        reading.select_option('paper1')
        expect(notes).to_have_value('定稿')
        expect(p.get_by_label('当前阅读页码')).to_have_value('7')
        assert state.held
        state.mode = 'normal'
        state.respond(*state.held)
        expect(status).to_contain_text('版本 v5', timeout=8000)
        expect(topic.locator('option:checked')).to_contain_text('v5')
        cards = state.projects[state.first]['state']['readingCards']
        assert {c['paperId']:c['summary'] for c in cards} == {'paper1':'定稿','paper2':'第二篇独立笔记'}, cards
        assert next(c for c in cards if c['paperId']=='paper1')['id'] == 'kept-card', cards
        assert [w['revision'] for w in state.writes] == [3,4]
        topic.select_option(state.other)
        expect(status).to_contain_text('版本 v8')
        expect(notes).to_have_value('')
        expect(p.get_by_label('当前阅读页码')).to_have_value('1')
        topic.select_option(state.first)
        expect(notes).to_have_value('定稿')
        state.mode = 'conflict'
        notes.fill('冲突时保留')
        button(p,'保存精读笔记卡').click()
        expect(app_alert(p)).to_contain_text('冲突')
        expect(status).not_to_contain_text('已同步')
        expect(notes).to_have_value('冲突时保留')
        assert not p.evaluate('window.HubBeforeLeave()')
        p.screenshot(path=OUT/'conflict.png')
        button(p, '导出').click()
        backup = T.download(p, p.get_by_role('button', name=re.compile('导出课题完整 JSON')))
        saved = json.loads(backup)['project']
        assert saved['revision']==5 and saved['id']==state.first
        assert next(c for c in saved['state']['readingCards'] if c['paperId']=='paper1')['summary']=='冲突时保留'
        button(p, '关闭弹窗').click()
        state.mode = 'broken'
        button(p,'保存精读笔记卡').click()
        expect(app_alert(p)).to_contain_text('不完整')
        expect(notes).to_have_value('冲突时保留')
        expect(topic.locator('option:checked')).to_contain_text('v5')
        state.mode = 'normal'
        button(p,'保存精读笔记卡').click()
        expect(status).to_contain_text('已同步 · 版本 v6')
        expect(app_alert(p)).to_have_count(0)
        assert p.evaluate('window.HubBeforeLeave()')
        p.get_by_role('tab', name='文献库').click()
        button(p,'编辑课题信息').click()
        p.get_by_label('课题名称').fill('访谈复核')
        p.locator('[role=dialog] button[type=submit]').click()
        expect(topic.locator('option:checked')).to_have_text('访谈复核 (v7)')
        p.locator('.zz-project-options summary').click()
        button(p,'新建课题').click()
        expect(p.get_by_label('课题名称')).to_have_value('')
        p.get_by_label('课题名称').fill('幂等回执')
        state.mode='incomplete-create'
        p.locator('[role=dialog] button[type=submit]').click()
        expect(p.get_by_role('dialog').get_by_role('alert')).to_contain_text('不完整')
        expect(p.get_by_label('课题名称')).to_have_value('幂等回执')
        expect(topic).to_have_value(state.first)
        state.mode='normal'
        p.locator('[role=dialog] button[type=submit]').click()
        expect(topic.locator('option:checked')).to_have_text('幂等回执 (v4)')
        assert state.writes[-2]['requestId']==state.writes[-1]['requestId']==topic.input_value()
        assert len(state.projects)==3
        p.get_by_role('tab',name='精读').click()
        notes.fill('第一篇的阅读印象')
        p.get_by_label('主要发现').fill('待存的第一篇')
        p.get_by_role('tab',name='综述').click()
        button(p,'按所选文献整理初稿').click()
        expect(p.locator('.zz-main textarea').first).to_have_value(re.compile('待存的第一篇'))
        cancels=[]
        def decline_model(dialog):
            cancels.append(dialog.message)
            dialog.dismiss()
        p.once('dialog',decline_model)
        button(p,'提交所选文献证据并提问').click()
        assert len(cancels)==1 and '费用' in cancels[0] and not state.violations
        p.get_by_role('tab',name='文献库').click()
        p.once('dialog', lambda d:d.accept())
        button(p,'移除该文献').first.click()
        expect(p.locator('.zz-paper-card')).to_have_count(2)
        p.get_by_role('tab',name='精读').click()
        expect(reading).to_have_value('paper2')
        expect(notes).to_have_value('')
        p.once('dialog', lambda d:d.accept())
        state.mode = 'malformed-index'
        p.reload(wait_until='domcontentloaded')
        expect(button(p, '重新连接')).to_be_visible()
        state.mode = 'normal'
        button(p,'重新连接').click()
        expect(topic).to_have_value(state.first)
        assert not errors and not state.violations, (errors,state.violations)
        print('PASS saved versions, delayed queue, retry, invalid replies, no real writes',flush=True)
    except Exception:
        p.screenshot(path=OUT/'contracts-failure.png')
        print(errors, state.violations, flush=True)
        raise
    finally:
        ctx.close()


def legacy(browser):
    """Run the existing T53 matrix unchanged, redirecting its generated files under this run."""
    E.OUT = OUT/'previous-pdf'
    E.OUT.mkdir(exist_ok=True)
    for scenario in (E.layout,E.source,E.delivery,E.handoff,E.showcase):
        widths=list(E.SIZES) if scenario is E.layout else [1280,390] if scenario is E.showcase else [1280,390,320]
        for width in widths:
            scenario(browser,width)
    E.errors(browser)
    E.interruption(browser)
    for role in ('guest','member','owner','empty'):
        E.identity(browser,role)


def workbench(browser):
    T.OUT = OUT/'previous-workbench'
    T.OUT.mkdir(exist_ok=True)
    for role in ('guest','owner','member','offline','empty'):
        for width in T.SIZES:
            if role == 'guest':
                T.guest(browser,3,width,synthetic_research=True)
            else:
                T.account(browser,3,width,role)


def main():
    global BASE
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url', nargs='?', default=BASE)
    parser.add_argument('--area', default='all',
                        choices=['all','reader','contracts','pdf','roles','errors','legacy','workbench','native'])
    parser.add_argument('--width', type=int, choices=list(E.SIZES))
    args = parser.parse_args()
    BASE = args.url.rstrip('/')
    if urlsplit(BASE).hostname not in ['127.0.0.1', 'localhost']:
        parser.error('local server required')
    E.BASE = T.BASE = BASE
    OUT.mkdir(parents=True, exist_ok=True)
    widths = [args.width] if args.width else [1280, 820, 390, 375, 320, 812]
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        print(browser.version, flush=True)
        try:
            if args.area in ('all','pdf'):
                for width in ([args.width] if args.width else [1280,390,320]):
                    pdf_reader(browser,width)
            if args.area in ('all','roles'):
                for role in ['member','owner','empty']:
                    pdf_reader(browser,390,role)
                    reader(browser,390,role)
            if args.area in ('all','errors'):
                file_errors(browser)
            if args.area in ('all', 'native'):
                native(browser)
            if args.area in ('all', 'contracts'):
                contracts(browser)
            if args.area in ('all', 'reader'):
                for width in widths:
                    reader(browser, width)
            if args.area in ('all','workbench'):
                workbench(browser)
            if args.area in ('all','legacy'):
                legacy(browser)
        finally:
            browser.close()


if __name__ == '__main__':
    main()
