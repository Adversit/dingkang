"""Browser checks for the six workbenches. Run with Python Playwright and Chrome.
Guest cases use the hub and real GET routes. Account tests use isolated local fixtures.
No live mutations, authentication or model calls are allowed.
"""
import argparse
import json
import re
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


MODULES = ['evopm-workbench', 'novel-studio', 'zhiliu-radar', 'zhizheng-research',
           'wandeng-evening', 'agent-architecture-journey']
ROUTES = ['/m/'+key for key in MODULES]
ROUTES[1] = '/apps/novel-studio/canvas.html'
ROUTES[5] = '/apps/agent-architecture-journey/index.html'
READY = ['#brief-source', '.nv-folio', '#zl-material', '.zz-spread', '#wd-diary', '#module-note-input:enabled']
SIZES = {1280: 810, 390: 844, 320: 680}
THEMES = ['classic', 'night-harbor', 'kinetic', 'cozy']
BASE = 'http://127.0.0.1:5174'
OUT = Path('outputs/v7/tools')


def button(root, name):
    return root.get_by_role('button', name=name, exact=True)


def check_width(root):
    widths = root.locator('body').evaluate('b=>[b.ownerDocument.documentElement.scrollWidth,b.clientWidth]')
    assert widths[0] <= widths[1]+1, ('overflow', widths)


def capture(page, root, label):
    check_width(root)
    page.screenshot(path=OUT / (label + '.png'), animations='disabled')


def download(page, control):
    with page.expect_download() as pending:
        control.click()
    return pending.value.path().read_text(encoding='utf-8')


def report(page, control, label, expected, omitted=()):
    path=OUT/(label+'-report.html')
    with page.expect_download() as download_event:
        control.click()
    file=download_event.value
    assert file.suggested_filename.endswith('.html')
    file.save_as(path)
    ctx=page.context.browser.new_context(offline=True,viewport=page.viewport_size)
    preview=ctx.new_page()
    requests=[]
    preview.on('request',lambda req:requests.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
    try:
        preview.goto(path.resolve().as_uri())
        expect(preview.locator('script,iframe,img,object,embed,form,[onclick],[onload],[onerror]')).to_have_count(0)
        links=preview.locator('a').evaluate_all('rows => rows.map(a=>a.href)')
        assert all(urlsplit(link).scheme in ('http','https') and not urlsplit(link).username for link in links)
        text=preview.locator('body').inner_text()
        for term in expected:
            assert term in text,(term,text[:700])
        for term in omitted:
            assert term not in text,(term,text[:700])
        check_width(preview)
        preview.screenshot(path=OUT/(label+'-report.png'),full_page=True)
        preview.emulate_media(media='print')
        check_width(preview)
        assert not requests,requests
    finally:
        ctx.close()


def new_page(browser, width):
    context = browser.new_context(viewport=dict(width=width, height=SIZES[width]),
                                  has_touch=width < 700, reduced_motion='reduce', accept_downloads=True,
                                  service_workers='block', locale='zh-CN')
    context.grant_permissions(['clipboard-read', 'clipboard-write'], origin=BASE)
    page = context.new_page()
    page.set_default_timeout(13000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:180]))
    return context, page, errors


def open_menu(page, frame, i):
    if i == 1:
        frame.locator('[data-studio-hub]').first.click()
    else:
        page.locator('.hub-module-launcher').click()
    expect(page.locator('.hub-module-return')).to_be_visible()


def change_appearance(page, frame, i, field):
    previous = field.input_value()
    open_menu(page, frame, i)
    page.locator('.hub-module-controls button').first.click()
    for index, theme in enumerate(THEMES):
        page.locator('.hub-theme-option button').nth(index).click()
        expect(page.locator('.hub-shell')).to_have_attribute('data-theme', theme)
        expect(field).to_have_value(previous)
    button(page, '关闭外观设置').click()
    if page.locator('.hub-module-return').is_visible():
        page.locator('#hub-module-tools .hub-module-tools-heading button').click()


def guest(browser, i, width, *, synthetic_research=False):
    ctx, p, errors = new_page(browser, width)
    writes, dialogs = [], []
    accept = False

    def guard(route):
        req = route.request
        path = urlsplit(req.url).path
        if req.method not in ['GET', 'HEAD'] or '/models' in path or path.endswith('/ai'):
            writes.append([req.method, path])
            route.abort()
        elif synthetic_research and i == 3:
            if path == '/api/m/zhizheng-research/workspace':
                route.fulfill(status=401,json={'error':'未授权'})
            elif path in ('/api/hub/session','/api/hub/feedback/session'):
                route.fulfill(json={'authenticated':False})
            elif path in ('/api/hub/feedback','/api/hub/health','/api/hub/recommend'):
                route.fulfill(json={'enabled':False})
            else:
                writes.append([req.method,path])
                route.abort()
        else:
            route.continue_()

    def ask(d):
        dialogs.append(d.type)
        if accept:
            d.accept()
        else:
            d.dismiss()

    ctx.route('**/api/**', guard)
    p.on('dialog', ask)
    label = 'guest-' + MODULES[i] + '-' + str(width)
    try:
        p.goto(BASE+'/?app='+MODULES[i]+'&style=classic', wait_until='domcontentloaded')
        f = p.frame_locator('.hub-frame-wrap iframe')
        f.locator(READY[i]).first.wait_for(timeout=30000)
        expect(p.locator('.hub-frame-loading')).to_have_count(0, timeout=20000)
        capture(p, f, label)
        if i == 0:
            field = f.locator('#brief-source')
            expect(button(f, '下载简报')).to_be_disabled()
            expect(button(f, '交付报告')).to_be_disabled()
            field.fill('月末日历\n用户：编辑\n跨月移动日程\n验收：新月份显示移入的日程')
            f.get_by_label('第3行分类').select_option(label='验收')
            expect(field).to_have_value('月末日历\n用户：编辑\n验收：跨月移动日程\n验收：新月份显示移入的日程')
            f.get_by_label('项目简报标题').fill('编辑部 <script>alert(1)</script>')
            f.get_by_label('导出第2行').uncheck()
        elif i == 1:
            field = f.locator('#nv-draft-body')
            button(f, '换一句').click()
            button(f, '插入正文').click()
            assert '地图' in field.input_value()
            f.locator('#nv-draft-title').fill('渡口')
            field.fill('河🌿\n河🌿\n“灯【待补】')
            button(f,'本地校对').click()
            button(f,'第 2 段和第 1 段相同').click()
            assert field.evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)')=='河🌿'
            expect(f.locator('.nv-proof')).to_contain_text('尚未闭合')
            expect(f.locator('.nv-proof')).to_contain_text('待补标记')
            capture(p,f,label+'-proof')
            field.fill('山影将尽。\n水面亮了。')
            expect(f.locator('.nv-proof')).to_have_count(0)
            expect(f.locator('.nv-count')).to_have_text('10 字 · 2 段')
            button(f, '阅读预览').click()
            expect(f.locator('.nv-read')).to_contain_text('水面亮了')
            button(f, '继续写作').click()
        elif i == 2:
            field = f.locator('#zl-material')
            f.get_by_label('简报标题').fill('本周选读')
            field.fill('纸张 https://example.org/a\n研究 https://example.org/b\n研究 https://example.org/b\n杂项')
            expect(f.locator('.zl-proof li')).to_have_count(3)
            button(f, '上移第2条').click()
            f.locator('.zl-proof input[type=checkbox]').nth(2).uncheck()
            field.fill(field.input_value()+'\n新增资料')
            f.locator('.zl-proof input[type=checkbox]').nth(3).uncheck()
            expect(f.locator('.zl-press-actions')).to_contain_text('已选 2 条')
        elif i == 3:
            field = f.get_by_label('第1段批注')
            field.fill('复核物理页与版本')
            expect(f.locator('.zz-location').first).to_contain_text('PDF 第 2 页')
            expect(f.locator('.zz-location').last).to_contain_text('PDF 第 2 页')
            expect(f.locator('.zz-sheets')).not_to_contain_text('测试夹具')
            expect(f.locator('.zz-sheets')).not_to_contain_text('书目信息未核验')
        elif i == 4:
            field = f.locator('#wd-diary')
            expect(button(f, '下载手账')).to_be_disabled()
            button(f, '有点累').click()
            expect(f.locator('.wd-prompt')).to_contain_text('少做一件事')
            field.fill('今晚提前休息。')
            button(f, '调暗灯光').click()
            expect(button(f, '调亮灯光')).to_be_visible()
        else:
            field = f.locator('#module-note-input')
            f.locator('#scenario-select').select_option('research')
            field.fill('核对数字与原文')
            button(f, '移除一条证据').click()
            button(f, '运行一步').click()
            expect(f.locator('#flow-status')).to_have_text('已拦下')
            f.locator('#choices button').nth(1).click()
            expect(f.locator('#repair')).to_be_hidden()
            f.locator('#choices button').first.click()
            expect(f.locator('#repair')).to_be_visible()
            capture(p, f, label+'-exercise')
            button(f, '应用修复并复测').click()
            expect(f.locator('#flow-status')).to_have_text('已通过')
            button(f, '移除一条证据').click()
            button(f, '运行一步').click()
            expect(f.locator('#flow-status')).to_have_text('已拦下')
            button(f, '移除一条证据').click()
            button(f, '运行一步').click()
            expect(f.locator('#flow-status')).to_have_text('已通过')
            f.locator('[data-flow-node="0"]').focus()
            p.keyboard.press('Enter')
            expect(field).to_have_value('核对数字与原文')
            button(f, '自动播放').click()
            expect(f.locator('#flow-status')).to_have_text('第 2 / 5 步')
            button(f, '暂停播放').click()
            f.locator('[data-flow-node="0"]').click()

        capture(p, f, label+'-edited')
        if width == 390:
            change_appearance(p, f, i, field)
            open_menu(p, f, i)
            previous = field.input_value()
            p.locator('.hub-module-return').click()
            expect(field).to_have_value(previous)
            assert 'confirm' in dialogs, (MODULES[i],dialogs)
            if p.locator('.hub-module-return').is_visible():
                p.locator('#hub-module-tools .hub-module-tools-heading button').click()

        if i == 0:
            doc = download(p, button(f, '下载简报'))
            assert '- [ ] 跨月移动日程' in doc and '月末日历' in doc and '## 用户' not in doc
            report(p,button(f,'交付报告'),label,
                   ['<script>alert(1)</script>','月末日历','原稿第 3 行','验收 2 项'],['原稿第 2 行'])
            for line in [1,3,4]:
                f.get_by_label(f'导出第{line}行').uncheck()
            expect(button(f,'交付报告')).to_be_disabled()
            f.get_by_label('导出第4行').check()
            expect(button(f,'交付报告')).to_be_enabled()
        elif i == 1:
            doc = download(p, button(f, '下载 TXT'))
            assert doc == '渡口\n\n山影将尽。\n水面亮了。'
            assert download(p, button(f, '下载 MD')) == '# '+doc
        elif i == 2:
            button(f, '复制简报').click()
            expect(f.locator('.zl-press-actions')).to_contain_text('已复制')
            doc = download(p, button(f, '下载'))
            assert '## 1. 研究' in doc and '## 2. 纸张' in doc and '杂项' not in doc
            assert 'https://example.org/b' in doc and '本周选读' in doc
            assert doc.index('研究')<doc.index('纸张')
            report(p,button(f,'网页版'),label,['本周选读','https://example.org/b','2 条选读'],['杂项','新增资料'])
        elif i == 3:
            button(f, '复制引用').first.click()
            expect(f.locator('.zz-toast')).to_contain_text('已复制')
            doc = download(p, button(f, '下载摘录'))
            assert 'PDF 第 2 页' in doc and '复核物理页与版本' in doc and '多人编辑的冲突处理' in doc and 'v1.0' in doc
            report(p,button(f,'对照报告'),label,['知证原创设计说明','复核物理页与版本','PDF 第 2 页','原件 SHA-256'])
            for index,stem in enumerate(['offline','collaboration']):
                expected=f.locator('blockquote').nth(index).inner_text()
                button(f, '查看原页').nth(index).click()
                expect(f.locator('.zz-reading-workspace')).to_be_visible()
                expect(f.get_by_label('物理页码')).to_have_value('2')
                expect(f.get_by_title('打开原始 PDF')).to_have_attribute('href',f'/assets/zhizheng-research/notes-{stem}-v1.pdf#page=2')
                f.get_by_title('显示可选择文本').click()
                expect(f.locator('.pdf-text p')).to_contain_text('复核方法',timeout=20000)
                assert expected in re.sub(r'\s+', '', f.locator('.pdf-text p').inner_text())
                f.locator('.pdf-body canvas').scroll_into_view_if_needed()
                capture(p,f,label+'-source-'+stem)
                f.get_by_role('tab',name='证据对照').click()
            f.locator('.zz-paste summary').click()
            for name,text in [('手稿甲','第一段原始资料'),('手稿乙','第二段原始资料')]:
                f.get_by_label('出处或文献名').fill(name)
                f.get_by_label('摘录原文').fill(text)
                button(f,'加入对照').click()
            field.fill('待复核的 <img src=x onerror=alert(1)> 片段')
            report(p,button(f,'对照报告'),label+'-pasted',
                   ['第一段原始资料','第二段原始资料','手稿乙','<img src=x onerror=alert(1)>'],
                   ['示例工作区','PDF 第 2 页','复核物理页与版本'])
            assert f.locator('body').evaluate('body=>body.ownerDocument.defaultView.HubBeforeLeave()')
        elif i == 4:
            doc = download(p, button(f, '下载手账'))
            assert '今晚提前休息。' in doc and '有点累' in doc
        else:
            doc = download(p, button(f, '下载轨迹与笔记'))
            assert '核对数字与原文' in doc and '均为模拟数据' in doc and '跨论文研究综述.md' in doc
            report(p,button(f,'下载讲义'),label,['模拟案例','核对研究引用','移除一条证据','正常路径'],['核对数字与原文'])
            f.locator('#include-notes').check()
            report(p,button(f,'下载讲义'),label+'-personal',['核对数字与原文','我的笔记'])

        assert not writes, writes
        leaked = f.locator('body').evaluate("""b => {
          const w=b.ownerDocument.defaultView;
          return [w.sessionStorage,w.localStorage].some(storage=>
            Object.values(storage).some(value=>/月末日历|山影将尽|纸张 https|复核物理页与版本|今晚提前休息|核对数字与原文/.test(value)));
        }""")
        assert not leaked, 'temporary content persisted'
        accept = True
        open_menu(p, f, i)
        p.locator('.hub-module-return').click()
        expect(p.locator('.hub-frame-wrap iframe')).to_have_count(0)
        assert not errors and not writes, (errors,writes)
        print('PASS',label,'download / guest isolation / return',flush=True)
    except Exception:
        p.screenshot(path=OUT/(label+'-failure.png'))
        print('FAIL',label,errors,writes,dialogs,flush=True)
        raise
    finally:
        ctx.close()



def project_data():
    state = {name:[] for name in ['products','signals','clusters','requirements','plans',
        'approvals','runs','jobs','evaluations','releases','outcomes','audit']}
    state['products'] = [dict(id='book',name='随行便签',users='通勤者',goal='断网时随时记录灵感',
        metric='离线写入次数',mode='manual'), dict(id='other',name='私有项目乙',mode='manual')]
    state['signals'] = [dict(id='f'+str(i),productId='book',text=message,source='使用访谈',
        userKey='试用者',createdAt='2026-12-19T04:00:00Z') for i,message in enumerate([
        '过隧道断网时，能不能保留刚才输入的文字？','希望在信号恢复后自动同步最新内容。'])]
    state['signals'].append(dict(id='f2',productId='other',text='另一个项目的记录'))
    state['clusters'] = [dict(id='g1',productId='book',title='离线写作',signalIds=['f0'],status='active',
                              reason='在通勤途中也能写作。')]
    state['requirements']=[dict(id='r',productId='book',clusterId='g1',title='支持离线输入',
        story='通勤者希望断网期间保存输入内容。',scope='只在当前设备上保存笔记',acceptance='退出后重新打开，原有文字可见',
        critic='换设备时的同步不在当前范围',links=[dict(signalId='f0',relation='insufficient',note='还需访谈补充')],
        score=dict(impact=3,confidence=72,effort=2,priority=1.08),quality=dict(score=80,checks=[],missing=['标注支持证据']),
        version=1,decision='draft')]
    return dict(state=state,revision=4,connections=dict(model=False,engine=False))


def feed_data():
    events=[]
    for i, (title, summary) in enumerate([
        ('通勤中的离线阅读体验','把收藏的文章保存在本地，在地铁里也可以继续。'),
        ('如何做好可访问的键盘操作','使用键盘依次访问页面上的筛选、切换与保存按钮。'),
        ('电子书的排版选择','根据内容密度和目标设备调整字号和行距。'),
        ('研究笔记的来源标记','保留关键引文、数字和证据所在的位置。')]):
        item=dict(id='item'+str(i),canonical_url='https://example.org/article/'+str(i),
                  sources=[dict(name='开发笔记',id='blog')])
        events.append(dict(id='event'+str(i),displayTitle=title,summary=summary,category='软件工程',
                           feedback=[],items=[item],latest='2026-12-19T01:00:00Z',score=95-i))
    digest=dict(id='edition',content='# 周末技术笔记\n\n选读草稿',event_ids='["event0","event1"]',date='2026-12-19')
    return dict(events=events,digests=[digest],sources=[],today='2026-12-19')


def research_summary():
    return dict(id='3236b674-ad28-4b9f-a5ad-2c27b0940707', title='阅读与记忆', revision=3,
                updated_at='2026-12-19T00:12:00.000Z')


def research_data():
    row = research_summary()
    state = {k:[] for k in ['questions','protocols','runs','claims','readingCards','syntheses',
                             'replications','relations','directions']}
    state.update(title=row['title'],topic='读者如何定位引用？',researchType='文献研究',papers=[],evidence=[],
                 scope='', materials='', unresolved='', school='', degree='', schoolRules='', isDemo=False, chapter='')
    for i in range(1,4):
        paper=dict(id='paper'+str(i),title=['阅读笔记的检索','文献中的证据定位','读者批注的回溯'][i-1],
            authors='测试作者',year='2026',abstract='访谈结果只来自小样本，应保留调查条件和范围。',
            readStatus='abstract',fileId='',doi='',verified=False,source='合成验证',updatedAt=row['updated_at'])
        state['papers'].append(paper)
        state['evidence'].append(dict(id='e'+str(i),paperId=paper['id'],fileId='',fileHash='',
            page=1,quote=paper['abstract'],note='批注'+str(i),section='摘要',selector='小样本',
            kind='fact',dimension='limitation',version=1,updatedAt=row['updated_at'],printedPage='',publishedAt='',
            cutoff='',period='',currency='',unit=''))
    project=dict(id=row['id'],revision=row['revision'],state=state,updatedAt=row['updated_at'])
    return dict(project=project,files=[],versions=[])


class Fixture:
    """Mock the service surface; never pass simulated credentials to a real server."""
    def __init__(self, role):
        self.role=role
        self.calls=[]
        self.unknown=[]
        self.writes=[]
        self.pages=[]
        self.state_revision=7
        self.values={'dk_agent_lab_v3_state':json.dumps(dict(
            scenario='research', traceIndex=1, mastered=['memory-rag'],
            activeModuleId='memory-rag', notes={'memory-rag':'先前的笔记'}))}

    def __call__(self,route):
        req=route.request
        url=urlsplit(req.url)
        path=url.path
        self.calls.append(path)
        if self.role=='offline':
            return route.fulfill(status=503,json={'error':'暂时无法连接'})
        if path=='/api/hub/feedback/session':
            return route.fulfill(json={'authenticated':True,'owner':False})
        if path=='/api/hub/session':
            return route.fulfill(json={'authenticated':True,'userId':'fictional-reader','displayName':'测试读者'})
        if path.startswith('/api/hub/state/'):
            if req.method=='PUT':
                payload=req.post_data_json
                self.writes.append((path,payload))
                if payload['expectedRevision']!=self.state_revision:
                    return route.fulfill(status=409,json={'revision':self.state_revision,'values':self.values})
                self.values=payload['values']
                self.state_revision+=1
            return route.fulfill(json={'revision':self.state_revision,'values':self.values})
        if self.role=='member' and not path.startswith('/api/m/wandeng-evening/'):
            return route.fulfill(status=403,json={'error':'此功能仅向站主开放。'})
        if req.method not in ['GET','HEAD']:
            payload=req.post_data_json
            self.writes.append((path,payload))
            if path.endswith('/wandeng-evening/action') and payload.get('action')=='page.save':
                if self.role=='retry' and len(self.writes)==1:
                    return route.fulfill(status=503,json={'error':'STORAGE_UNAVAILABLE'})
                self.pages.append({**payload, 'sources':json.dumps(payload['sources'])})
                return route.fulfill(json={'ok':True,'id':payload['id']})
            if path.endswith('/zhiliu-radar/radar') and payload.get('action')=='digest-save':
                return route.fulfill(status=409,json={'error':'简报版本冲突'})
            if path.endswith('/evopm-workbench/workbench'):
                return route.fulfill(status=409,json={'error':'项目版本冲突'})
            if path.endswith('/zhizheng-research/workspace'):
                return route.fulfill(status=409,json={'error':'研究版本冲突'})
            if path.endswith('/novel-studio/canon'):
                return route.fulfill(status=409,json={'error':'小说版本冲突'})
            self.unknown.append([req.method,path])
            return route.abort()
        if path.endswith('/evopm-workbench/workbench'):
            data=project_data()
            if self.role=='empty':
                data['state']={k:[] for k in data['state']}
            return route.fulfill(json=data)
        if path.endswith('/novel-studio/canon'):
            scene={'id':'chapter','title':'第一章 归航','draft':'一只纸船离开渡口，顺着河流向城南漂去。','revisions':[]}
            projects=[dict(id='book',name='暮色的航线',facts=[],scenes=[scene])]
            return route.fulfill(json={'version':2,'state':{'schema':1,'projects':[] if self.role=='empty' else projects}})
        if path.endswith('/novel-studio/models'):
            return route.fulfill(json={'models':[]})
        if path.endswith('/novel-studio/model-preference'):
            return route.fulfill(json={'model':''})
        if path.endswith('/zhiliu-radar/radar'):
            return route.fulfill(json=feed_data() if self.role!='empty' else {'events':[],'digests':[],'sources':[]})
        if path.endswith('/zhizheng-research/workspace'):
            if url.query:
                return route.fulfill(json=research_data())
            projects=[research_summary()]
            return route.fulfill(json={'projects':[] if self.role=='empty' else projects})
        if path.endswith('/zhizheng-research/ai'):
            return route.fulfill(json={'configured':False})
        if path.endswith('/wandeng-evening/state'):
            return route.fulfill(json=dict(provider={'configured':False},pages=self.pages,
                preferences=dict(history=int(self.role!='paused'),memory=1,consent=0,
                                 nickname='',tone='warm',reply_length='normal'),
                messages=[],runs=[],conversations=[],memories=[]))
        self.unknown.append([req.method,path])
        return route.abort()


OWNER=['.sk-product-strip','#nv-draft-body','.zl-event-card','.zz-paper-card','.wd-native #wd-diary','#module-note-input:enabled']
EMPTY=['.sk-empty-hero .sk-btn','.nv-empty-editor','.zl-empty-actions','.zz-empty-stage .zz-btn']
OFFLINE=['.sk-banner.is-error','.nv-onboarding','.zl-access','.zz-access','[data-hub-storage-gate] [role=alert]','#save-status']


def account(browser,i,width,role):
    ctx,p,errors=new_page(browser,width)
    fixture=Fixture(role)
    ctx.route('**/api/**',fixture)
    label=role+'-'+MODULES[i]+'-'+str(width)
    p.on('dialog',lambda dialog:dialog.dismiss())
    try:
        p.goto(BASE+ROUTES[i],wait_until='domcontentloaded')
        selectors=OFFLINE if role=='offline' else EMPTY if role=='empty' else READY if role=='member' and i<4 else OWNER
        p.locator(selectors[i]).first.wait_for(timeout=25000)
        if role=='offline' and i==5:
            expect(p.locator('#save-status')).to_contain_text('读取失败')
        capture(p,p,label)
        if role=='offline':
            assert not fixture.writes
        elif role=='member' and i<4:
            expect(p.locator('body')).to_contain_text('仅对站主开放')
            assert not fixture.writes
        elif role=='empty':
            assert not fixture.writes
        elif i==0:
            doc=download(p,button(p,'下载项目文档'))
            assert '隧道' in doc and '另一个项目' not in doc
            p.locator('.sk-signal-item input').first.check()
            report(p,button(p,'评审报告'),label,['随行便签','过隧道断网时','使用访谈','1 条选中反馈'],
                   ['私有项目乙','另一个项目','信号恢复后','试用者'])
            p.locator('.sk-project-menu summary').click()
            p.get_by_label('切换当前产品').select_option('other')
            expect(p.locator('.sk-product-stats')).to_contain_text('报告附 0 条')
            p.get_by_label('切换当前产品').select_option('book')
            p.locator('.sk-project-menu summary').click()
            expect(p.locator('.sk-signal-item input').first).not_to_be_checked()
            p.locator('.sk-stage-tab').nth(3).click()
            expect(p.locator('.sk-canvas-card')).not_to_contain_text('82 单测')
            expect(p.locator('.sk-canvas-card')).not_to_contain_text('方案已批准')
            button(p,'切换至节点列表').click()
            expect(p.locator('.sk-node-list li')).to_have_count(2)
            capture(p,p,label+'-canvas')
            button(p,'文档预览').click()
            expect(p.locator('.sk-markdown-preview')).to_contain_text('随行便签')
            capture(p,p,label+'-docs')
            p.locator('.sk-stage-tab').nth(0).click()
            button(p,'编辑需求').first.click()
            confidence=p.locator('input[name=confidence]')
            expect(confidence).to_have_value('72')
            assert confidence.evaluate('field => field.validity.valid')
            expect(p.locator('.sk-evidence-links select').first).to_have_value('insufficient')
            capture(p,p,label+'-evidence')
            confidence.fill('0')
            button(p,'保存需求').click()
            expect(p.locator('.sk-toast')).to_contain_text('版本冲突')
            expect(confidence).to_have_value('0')
            action=fixture.writes[-1][1]
            assert action['revision']==4 and action['action']['confidence']==0
            assert action['action']['links']==[dict(signalId='f0',relation='insufficient',note='还需访谈补充')]
        elif i==1:
            field=p.locator('#nv-draft-body')
            field.fill('河面浮着两盏灯。\n岸上落了雪。')
            expect(p.locator('.nv-top-status')).to_contain_text('14 字')
            expect(p.locator('.nv-count')).to_contain_text('14 字')
            button(p,'阅读预览').click()
            expect(p.locator('.nv-read')).to_contain_text('岸上落了雪')
            button(p,'继续写作').click()
            button(p,'专注写作').click()
            expect(field).to_have_value('河面浮着两盏灯。\n岸上落了雪。')
            assert '岸上落了雪' in download(p,button(p,'下载 TXT'))
            capture(p,p,label+'-focus')
        elif i==2:
            button(p,'加入选编').first.click()
            button(p,'加入选编').first.click()
            doc=download(p,button(p,'下载'))
            assert '离线阅读' in doc and '键盘操作' in doc and 'example.org/article/1' in doc
            p.locator('.zl-edition summary').click()
            p.get_by_label('简报标题').fill('编辑部选刊')
            p.get_by_label('第1条摘要').fill('仅在此次导出中修改')
            button(p,'上移第2条').click()
            report(p,button(p,'网页版'),label,['编辑部选刊','仅在此次导出中修改','example.org/article/1'],['地铁里也可以','排版选择'])
            assert '地铁里也可以' in p.locator('.zl-event-card').first.inner_text()
            button(p,'每日简报').click()
            expect(p.locator('.zl-digest-list')).to_contain_text('2026-12-19 · 2 条精选')
            button(p,'编辑内容').click()
            p.locator('.zl-digest-editor').fill('不要丢失的修改')
            button(p,'预览简报').click()
            expect(p.locator('.zl-digest-preview')).to_have_text('不要丢失的修改')
            button(p,'编辑内容').click()
            button(p,'保存简报').click()
            expect(p.locator('.zl-alert')).to_contain_text('版本冲突')
            expect(p.locator('.zl-digest-editor')).to_have_value('不要丢失的修改')
            capture(p,p,label+'-digest')
        elif i==3:
            p.get_by_role('tab',name='证据对照').click()
            p.get_by_label('选择第1段证据').select_option('e3')
            doc=download(p,button(p,'下载摘录'))
            assert '批注3' in doc and '批注2' in doc and '批注1' not in doc
            report(p,button(p,'对照报告'),label,['批注3','批注2','摘要','阅读与记忆'],['批注1','PDF 第 1 页'])
            capture(p,p,label+'-compare')
            button(p,'查看摘要').first.click()
            expect(p.locator('.zz-reading-workspace')).to_be_visible()
            capture(p,p,label+'-reading')
            assert p.get_by_label('选择要精读的文献').bounding_box()['width'] >= 120
            expect(button(p,'AI 解读此文')).to_have_count(0)
            p.get_by_role('tab',name='综述').click()
            expect(button(p,'提交所选文献证据并提问')).to_be_disabled()
            for checkbox in p.locator('.zz-paper-selector-chips input').all():
                checkbox.uncheck()
            expect(button(p,'按所选文献整理初稿')).to_be_disabled()
            p.locator('.zz-paper-selector-chips input').first.check()
            button(p,'按所选文献整理初稿').click()
            expect(p.locator('.zz-main textarea').first).to_have_value(re.compile('阅读笔记的检索'))
            assert '证据定位' not in p.locator('.zz-main textarea').first.input_value()
            assert not fixture.writes
            capture(p,p,label+'-synthesis')
        elif i==4:
            field=p.locator('#wd-diary')
            field.fill('聊了一次很长的天。')
            button(p,'还平静').click()
            if role=='paused':
                expect(button(p,'保存手账')).to_have_count(0)
                assert '还平静' in download(p,button(p,'下载手账'))
                assert not fixture.writes
            else:
                button(p,'相伴').click()
                expect(p.locator('.conversation-panel')).to_be_visible()
                capture(p,p,label+'-chat')
                button(p,'写一页').click()
                expect(field).to_have_value('聊了一次很长的天。')
                button(p,'保存手账').click()
                if role=='retry':
                    expect(p.locator('.alert')).to_be_visible()
                    expect(field).to_have_value('聊了一次很长的天。')
                    button(p,'保存手账').click()
                    assert fixture.writes[0][1]['id']==fixture.writes[1][1]['id']
                expect(field).to_have_value('')
                button(p,'记忆手账').click()
                expect(p.locator('.journal-card').first).to_contain_text('聊了一次很长的天。')
                capture(p,p,label+'-journal')
                item=fixture.pages[0]
                assert item['mood']=='还平静' and len(fixture.pages)==1
                assert not any('/chat' in path for path in fixture.calls)
        else:
            field=p.locator('#module-note-input')
            expect(field).to_have_value('先前的笔记')
            report(p,button(p,'下载讲义'),label,['核对研究引用','故障路径'],['先前的笔记'])
            field.fill('带回之前的笔记')
            button(p,'保存笔记').click()
            expect(p.locator('#toast')).to_contain_text('已同步')
            assert fixture.writes and fixture.writes[0][1]['expectedRevision']==7
            assert json.loads(fixture.values['dk_agent_lab_v3_state'])['notes']['memory-rag']=='带回之前的笔记'
        assert not fixture.unknown and not errors,(fixture.unknown,errors)
        print('PASS',label,flush=True)
    except Exception:
        p.screenshot(path=OUT/(label+'-failure.png'))
        print('FAIL',label,errors,fixture.unknown,flush=True)
        raise
    finally:
        ctx.close()


def main():
    global BASE
    parser = argparse.ArgumentParser()
    parser.add_argument('url',nargs='?',default=BASE)
    parser.add_argument('--width',type=int,choices=list(SIZES))
    parser.add_argument('--module',type=int,choices=list(range(6)))
    parser.add_argument('--role',choices=['guest','owner','member','offline','empty','paused','retry','all'],default='guest')
    args=parser.parse_args()
    BASE=args.url.rstrip('/')
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(channel='chrome',headless=True)
        roles = ['guest','owner','member','offline','empty','paused','retry'] if args.role == 'all' else [args.role]
        for role in roles:
            modules = {'empty':range(4),'paused':[4],'retry':[4]}.get(role,range(6))
            for i in modules:
                if args.module is not None and i != args.module: continue
                for width in SIZES if args.width is None else [args.width]:
                    if role=='guest': guest(browser,i,width)
                    else: account(browser,i,width,role)
        browser.close()


if __name__=='__main__':
    main()
