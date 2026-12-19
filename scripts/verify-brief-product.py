"""Offline-first engineering bundle checks. Only a local development origin and synthetic fixtures."""
import argparse
from contextlib import contextmanager
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import re
import runpy
from urllib.parse import urlsplit,unquote
from zipfile import ZipFile
from playwright.sync_api import expect,sync_playwright

BASE='http://127.0.0.1:5174'
OUT=Path('outputs/v7/brief')
TOOLS=runpy.run_path('scripts/verify-tools-v7.py')
button=TOOLS['button']
MODULE='evopm-workbench'
API='/api/m/'+MODULE+'/workbench'
SIZES={1440:900,1280:800,820:950,390:844,375:812,320:680,812:375}
TITLE='门店对账 · 月报交付'
MEETING='\r\n'.join([
    '目标：减少月底对账时间',
    '用户：门店会计',
    '',
    '09:10 林岚：功能：支持导出月报。验收：导出月报在 3 秒内完成。',
    '产品：功能：支持批量退款。',
    '验收：导出月报在 5 秒内完成。',
    '暂不做：批量退款。',
    '约束：保留既有账单编号与小数精度。',
])
PRIVATE='客户内部报价 INTERNAL-413'
SOURCE=MEETING+'\r\n约束：'+PRIVATE+'\r\n[略] 用户：另一个顾客 HIDDEN-536'
ADVICE='分别核对 0 条、1 条与 300 条订单的导出字段和金额。'
MANUAL='以 3 条已结算订单为输入，检查导出的订单号和应收总额。'
FILES=['spec.md','plan.md','tasks.md','checklists/requirements.md','sources.md','review.json','review.html']


class Desk:
    def __init__(self,browser,width,role):
        self.name=role+'-'+str(width)
        self.width=width
        self.role=role
        self.errors=[]
        self.calls=[]
        self.violations=[]
        self.local=False
        self.ctx=browser.new_context(viewport={'width':width,'height':SIZES[width]},
            locale='zh-CN',has_touch=width<=820,accept_downloads=True,reduced_motion='reduce')
        self.ctx.route('**/*',self.guard)
        self.page=self.ctx.new_page()
        self.page.set_default_timeout(12000)
        self.page.on('pageerror',lambda e:self.errors.append(str(e)[:300]))
        if role=='guest':
            self.page.goto(BASE+'/?app='+MODULE+'&style=classic',wait_until='domcontentloaded')
            self.f=self.page.frame_locator('.hub-frame-wrap iframe')
            expect(self.page.locator('.hub-frame-loading')).to_have_count(0,timeout=25000)
        else:
            self.page.goto(BASE+'/m/'+MODULE,wait_until='domcontentloaded')
            self.f=self.page
        self.field=self.f.locator('#brief-source')
        self.picker=self.f.get_by_label('选择原稿文件',exact=True)
        self.panel=self.f.get_by_role('main',name='需求工程包')
        if role in ['guest','member']:
            expect(self.field).to_be_visible(timeout=22000)
        if role=='member':
            expect(self.f.locator('header')).to_contain_text('项目同步仅对站主开放')
        if role=='owner':
            expect(self.f.locator('.sk-product-strip')).to_be_visible(timeout=22000)
        if role=='empty':
            expect(self.f.locator('.sk-empty-hero')).to_contain_text('开启第一个研发项目',timeout=22000)
        if role=='retry':
            expect(self.f.locator('.sk-banner[role=alert]')).to_contain_text('模拟读取失败')
        self.initial_stores=self.stores()
        self.local=role!='retry'

    def guard(self,route):
        req=route.request
        url=urlsplit(req.url)
        if url.scheme in ['blob','data']:
            route.continue_()
            return
        if url.netloc!=urlsplit(BASE).netloc or req.method!='GET':
            self.violations.append([req.method,url.path])
            route.abort()
            return
        if any(t in unquote(req.url) for t in ['INTERNAL-413','HIDDEN-536','门店会计','导出月报',MANUAL,ADVICE]):
            self.violations.append('exposed content in URL')
        if not url.path.startswith('/api/'):
            route.continue_()
            return
        self.calls.append(url.path)
        if url.path==API and not self.local:
            if self.role=='retry' and self.calls.count(API)==1:
                route.fulfill(status=503,json={'error':'模拟读取失败'})
            elif self.role in ['guest','member']:
                route.fulfill(status=401 if self.role=='guest' else 403,json={'error':'模拟权限'})
            else:
                data=TOOLS['project_data']()
                if self.role=='empty':
                    data['state']={name:[] for name in data['state']}
                route.fulfill(json=data)
            return
        if url.path in ['/api/hub/session','/api/hub/feedback/session']:
            route.fulfill(json={'authenticated':False})
            return
        self.violations.append([req.method,url.path])
        route.abort()

    def stores(self):
        return self.f.locator('body').evaluate("""async body=>{
          const w=body.ownerDocument.defaultView;
          return [(await w.indexedDB.databases()).map(d=>d.name).sort(),(await w.caches.keys()).sort()]
        }""")

    def guarded(self):
        return self.f.locator('body').evaluate("b=>!b.ownerDocument.defaultView.dispatchEvent(new Event('beforeunload',{cancelable:true}))")

    def tab(self,prefix):
        self.panel.get_by_role('navigation',name='工程包视图').get_by_role('button',name=re.compile('^'+prefix)).click()

    def file(self,name,text):
        payload=text if isinstance(text,bytes) else text.encode('utf8')
        self.picker.set_input_files(dict(name=name,mimeType='application/json' if name.endswith('.json') else 'text/plain',buffer=payload))

    def enter(self,text=MEETING):
        self.field.fill(text)
        self.f.get_by_label('项目简报标题').fill(TITLE)
        button(self.f,'生成工程包').click()
        expect(self.panel).to_be_visible()

    def verify(self):
        assert self.initial_stores==self.stores()
        assert not self.ctx.service_workers,self.ctx.service_workers
        assert not self.errors,self.errors
        assert not self.violations,self.violations
        for frame in self.page.frames:
            if frame.url.startswith(BASE):
                state=frame.evaluate('JSON.stringify([location.href,localStorage,sessionStorage])')
                assert all(t not in state for t in [PRIVATE,'HIDDEN-536','门店会计',MANUAL,ADVICE])
        print('PASS',self.name,self.calls,flush=True)

    def capture(self,suffix):
        TOOLS['check_width'](self.f)
        self.page.screenshot(path=OUT/(self.name+'-'+suffix+'.png'),animations='disabled')
        small=self.f.locator('body').evaluate("""body=>{
          const d=body.ownerDocument;
          const walker=d.createTreeWalker(body,NodeFilter.SHOW_TEXT);
          const small=[];
          for(let n=walker.nextNode();n;n=walker.nextNode()){
            if(!n.textContent.trim()||!n.parentElement.getClientRects().length)continue;
            const style=d.defaultView.getComputedStyle(n.parentElement);
            if(style.visibility==='visible'&&parseFloat(style.fontSize)<14)small.push(n.textContent.slice(0,24));
          }
          return small.slice(0,5)
        }""")
        assert not small,(self.name,small)


@contextmanager
def desk(browser,width=390,role='guest'):
    s=Desk(browser,width,role)
    try:
        yield s
        s.verify()
    except Exception:
        s.page.screenshot(path=OUT/(s.name+'-failure.png'),animations='disabled')
        print('FAIL',s.name,s.errors,s.violations,flush=True)
        raise
    finally:
        s.ctx.close()


def layout(browser,width):
    with desk(browser,width) as s:
        s.capture('entry')
        expect(button(s.f,'生成工程包')).to_be_disabled()
        expect(button(s.f,'导入文件')).to_be_enabled()
        s.enter()
        expect(s.panel).to_contain_text('1 / 2')
        expect(s.panel.get_by_role('article')).to_contain_text('支持导出月报')
        expect(s.panel.get_by_role('article')).to_contain_text('数值待核')
        expect(s.panel.get_by_role('article').locator('mark')).to_have_text(['3 秒','5 秒'])
        s.capture('review')
        if width<=760:
            button(s.panel,'下一项功能').click()
        else:
            s.panel.get_by_role('button',name=re.compile('FR-002')).click()
        expect(s.panel.get_by_role('article')).to_contain_text('范围冲突')
        s.capture('missing')
        button(s.panel,'查看 S005 第 5 行原文').click()
        expect(s.panel.locator('li[data-active="true"]')).to_contain_text('产品：功能：支持批量退款。')
        s.capture('sources')
        first=s.panel.get_by_role('navigation').get_by_role('button').first.bounding_box()
        assert first['y']>54 or first['x']>54,first
        s.tab('待澄清')
        expect(s.panel).to_contain_text('数值待核')
        expect(s.panel).to_contain_text('缺少验收')
        s.capture('issues')
        s.tab('交付文件')
        expect(s.panel.get_by_label('文件正文')).to_contain_text('Feature Specification')
        s.capture('documents')
        button(s.panel,'请 AI 复核').click()
        expect(s.f.get_by_label('给 ChatGPT 的复核稿')).to_have_value(re.compile('brief-review/1'))
        s.capture('ask')
        s.page.keyboard.press('Escape')
        expect(s.f.get_by_role('dialog')).to_have_count(0)
        assert s.guarded()


def take(s,control):
    with s.page.expect_download() as pending:
        control.click()
    file=pending.value
    assert file.failure() is None
    return file.suggested_filename,file.path().read_bytes()


def inspect(contents,folder):
    prefix='specs/'+folder+'/'
    with ZipFile(BytesIO(contents)) as zip_file:
        assert zip_file.testzip() is None
        assert zip_file.namelist()==[prefix+name for name in FILES]
        assert len(set(zip_file.namelist()))==7
        assert all(not name.startswith('/') and '\\' not in name and '..' not in name for name in zip_file.namelist())
        files={name:zip_file.read(prefix+name).decode('utf-8',errors='strict') for name in FILES}
    for name,text in files.items():
        assert text.strip() and '\ufffd' not in text,name
        assert not any(t in text for t in [PRIVATE,'HIDDEN-536','S009','已批准','已部署','演示水印']),name
    spec=files['spec.md']
    assert 'Draft' in spec and 'NEEDS CLARIFICATION' in spec
    assert all(token in spec for token in ['FR-001','S003','AC-001','US1','S005','FR-002','AC-002'])
    assert all(t in files['plan.md'] for t in ['src/report.ts','tests/report.test.ts','TypeScript','还原旧版月报'])
    assert '第 4 行' in files['sources.md']
    assert '范围冲突' in files['checklists/requirements.md']
    tasks=files['tasks.md']
    numbers=re.findall(r'^- \[ \] T(\d{3}) ',tasks,re.M)
    assert len(numbers)>8 and [int(n) for n in numbers]==list(range(1,len(numbers)+1))
    assert '[US1]' in tasks and '[US2]' in tasks and '[x]' not in tasks and '实现 FR-' not in tasks
    doc=json.loads(files['review.json'])
    assert doc['format']=='brief-package/1' and doc['title']==TITLE
    assert doc['folder']==folder and len(doc['rows'])==8
    assert doc['rows'][2]['notes'][0]['text']==MANUAL
    for row in doc['rows']:
        line=SOURCE.splitlines()[row['line']-1]
        col=row['column']-1
        assert line[col:col+len(row['quote'])]==row['quote']
    return files


def offline(browser,s,html):
    path=OUT/(s.name+'-report.html')
    path.write_text(html,'utf-8')
    ctx=browser.new_context(viewport=s.page.viewport_size,offline=True,service_workers='block')
    opened=ctx.new_page()
    external=[]
    opened.on('request',lambda req:external.append(req.url) if req.url.startswith(('http:','https:')) else None)
    try:
        opened.goto(path.resolve().as_uri())
        expect(opened).to_have_title(TITLE)
        expect(opened.locator('body')).to_contain_text(MANUAL)
        expect(opened.locator('article')).to_have_count(2)
        expect(opened.locator('blockquote')).to_have_count(8)
        expect(opened.locator('script,a,link,iframe,form,img,object,embed,[onclick],[onerror]')).to_have_count(0)
        TOOLS['check_width'](opened)
        opened.screenshot(path=path.with_suffix('.png'),full_page=True)
        opened.emulate_media(media='print')
        TOOLS['check_width'](opened)
        assert not external
    finally:
        ctx.close()


def delivery(browser,width):
    with desk(browser,width) as s:
        s.file('门店纪要.md',b'\xef\xbb\xbf'+SOURCE.encode('utf8'))
        panel=s.panel
        expect(panel).to_be_visible()
        expect(panel.get_by_role('article')).to_contain_text('支持导出月报')
        panel.get_by_label('工程包标题').fill(TITLE)
        s.tab('原稿')
        panel.get_by_label('带入 S009').uncheck()
        expect(panel.get_by_label('带入 S009')).not_to_be_checked()
        expect(panel).not_to_contain_text('HIDDEN-536')
        s.tab('功能与验收')
        panel.get_by_label('我的验收建议').fill(MANUAL)
        assert s.guarded()
        button(panel,'加入本机建议').click()
        expect(panel).to_contain_text('本机建议 · 验收建议')
        button(panel,'移除第 1 条建议').click()
        expect(panel.get_by_label('我的验收建议')).to_have_value(MANUAL)
        panel.get_by_label('S003 建议优先级').select_option('P1')
        s.tab('交付文件')
        folder=panel.get_by_label('功能目录',exact=True)
        folder.fill('../run')
        expect(panel.get_by_role('alert')).to_contain_text('目录')
        button(panel,'下载 ZIP').click()
        expect(panel.get_by_role('alert')).to_contain_text('目录')
        folder.fill('023-monthly-report')
        panel.get_by_label('仓库相对路径').fill('src/../x')
        expect(panel.get_by_role('alert')).to_contain_text('仓库相对路径')
        panel.get_by_label('仓库相对路径').fill('src/report.ts\ntests/report.test.ts')
        panel.get_by_label('技术栈与约束').fill('沿用 TypeScript，不改账单表')
        panel.get_by_label('失败与回退').fill('还原旧版月报，核对既有编号')
        select=panel.get_by_label('预览文件')
        select.select_option('plan.md')
        expect(panel.get_by_label('文件正文')).to_contain_text('还原旧版月报')
        select.select_option('tasks.md')
        expect(panel.get_by_label('文件正文')).to_contain_text('T001')
        s.capture('preview-tasks')
        select.select_option('review.html')
        expect(panel.get_by_title('离线需求复核单')).to_be_visible()
        single,html=take(s,button(panel,'单独下载'))
        assert single=='review.html' and s.guarded()
        select.select_option('review.json')
        single,ledger=take(s,button(panel,'单独下载'))
        assert single=='review.json'
        name,contents=take(s,button(panel,'下载 ZIP'))
        assert name=='023-monthly-report.zip'
        files=inspect(contents,'023-monthly-report')
        assert files['review.html']==html.decode('utf8')
        assert files['review.json']==ledger.decode('utf8')
        assert not s.guarded()
        (OUT/(s.name+'-package.zip')).write_bytes(contents)
        (OUT/(s.name+'-review.json')).write_bytes(ledger)
        offline(browser,s,files['review.html'])
        print('bundle',width,'bytes',len(contents),'entries',len(files),'JSON',len(ledger),'HTML',len(html),flush=True)
    with desk(browser,width) as s:
        s.picker.set_input_files(str((OUT/('guest-'+str(width)+'-review.json')).resolve()))
        expect(s.panel).to_contain_text('清单内引文')
        expect(s.panel.get_by_label('工程包标题')).to_have_value(TITLE)
        expect(s.panel.get_by_label('我的验收建议')).to_have_value(MANUAL)
        s.tab('原稿')
        expect(s.panel.get_by_label('带入 S009')).to_have_count(0)
        _,second=take(s,button(s.panel,'下载 ZIP'))
        assert inspect(second,'023-monthly-report')==files
        assert not s.guarded()
        s.capture('restored')
        print('restored',width,'all seven documents byte-identical',flush=True)


def advice(browser,width):
    with desk(browser,width) as s:
        s.enter(SOURCE)
        s.tab('原稿')
        s.panel.get_by_label('带入 S009').uncheck()
        button(s.panel,'请 AI 复核').click()
        modal=s.f.get_by_role('dialog')
        question=modal.get_by_label('给 ChatGPT 的复核稿')
        expect(question).to_have_value(re.compile('brief-review/1'))
        prompt=question.input_value().splitlines()
        assert PRIVATE not in str(prompt) and 'HIDDEN-536' not in str(prompt)
        rows=json.loads(prompt[-1])
        key=sha256(prompt[-1].encode('utf8')).hexdigest()
        assert len(rows)==8 and json.loads(prompt[-3])['key']==key
        clipboard_blocked=question.evaluate("""field=>{
          const nav=field.ownerDocument.defaultView.navigator;
          Object.defineProperty(nav,'clipboard',{value:{writeText:async()=>{throw Error('denied')}}});
          return true
        }""")
        assert clipboard_blocked
        button(modal,'复制复核稿').click()
        expect(modal.get_by_role('status')).to_contain_text('系统复制')
        assert question.evaluate('e=>e.selectionEnd-e.selectionStart===e.value.length')
        raw=modal.get_by_label('粘贴返回的 JSON')
        request=dict(format='brief-review/1',key=key,suggestions=[
          dict(id='S003',quote=rows[2]['quote'],kind='验收建议',text=ADVICE),
          dict(id='S005',quote=rows[4]['quote'],kind='风险提示',text='另一个未勾选的建议 PRIVATE-NOTE-808'),
        ])
        def check(value):
            raw.fill(value)
            button(modal,'核对回复').click()

        for kind in ['format','stale','fake','command','repeated','size','missing']:
            obj=json.loads(json.dumps(request))
            if kind=='stale':
                obj['key']='a'*64
            if kind=='fake':
                obj['suggestions'][0]['quote']+='已批准'
            if kind=='command':
                obj['suggestions'][0]['command']='do-something'
            if kind=='repeated':
                obj['suggestions'].append(obj['suggestions'][0])
            if kind=='missing':
                obj['suggestions'][0]['id']='S009'
            check({'size':'X'*66000,'format':'{broken'}.get(kind,json.dumps(obj)))
            expect(modal.get_by_role('alert')).to_be_visible()
            expect(modal.get_by_role('checkbox')).to_have_count(0)
        check(json.dumps(request,ensure_ascii=False))
        expect(modal.get_by_role('checkbox')).to_have_count(2)
        expect(button(modal,'带入 0 条建议')).to_be_disabled()
        modal.get_by_label('采纳第 1 条建议').check()
        s.capture('advice')
        button(modal,'带入 1 条建议').click()
        expect(modal).to_have_count(0)
        expect(s.panel).to_contain_text('外部建议 · 验收建议')
        expect(s.panel).to_contain_text(ADVICE)
        expect(s.panel).to_contain_text('1 / 2')
        s.capture('adopted')
        _,payload=take(s,button(s.panel,'下载 ZIP'))
        with ZipFile(BytesIO(payload)) as z:
            texts={Path(n).name:z.read(n).decode('utf8') for n in z.namelist()}
        assert ADVICE in texts['spec.md'] and ADVICE in texts['review.html']
        assert '外部建议' in texts['spec.md'] and '待确认' in texts['spec.md']
        assert all('PRIVATE-NOTE-808' not in t and 'HIDDEN-536' not in t and PRIVATE not in t for t in texts.values())
        assert not s.guarded()
        button(s.panel,'移除第 1 条建议').click()
        assert s.guarded()
        print('external proposals',width,'7 invalid responses, 1/2 accepted; no inference called',flush=True)


def corrections(browser,width):
    with desk(browser,width) as s:
        s.enter()
        p=s.panel
        expect(p).to_contain_text('1 / 2')
        p.get_by_label('S006 关联功能').select_option('S005')
        expect(p).to_contain_text('2 / 2')
        s.tab('待澄清')
        expect(p).not_to_contain_text('数值待核')
        expect(p).to_contain_text('范围冲突')
        s.tab('原稿')
        p.get_by_label('带入 S007').uncheck()
        s.tab('待澄清')
        expect(p).to_contain_text('共 0 项')
        s.tab('原稿')
        p.get_by_label('S005 分类').select_option('目标')
        s.tab('待澄清')
        expect(p).to_contain_text('验收待关联')
        s.tab('原稿')
        p.get_by_label('带入 S003').uncheck()
        s.tab('功能与验收')
        expect(button(p,'下载 ZIP')).to_be_disabled()
        expect(button(p,'请 AI 复核')).to_be_disabled()
        button(p,'调整原稿分类').click()
        p.get_by_label('带入 S003').check()
        p.get_by_label('S005 分类').select_option('功能')
        s.tab('功能与验收')
        p.get_by_label('我的验收建议').fill(MANUAL)
        s.page.once('dialog',lambda d:d.dismiss())
        button(p,'返回原稿').click()
        expect(p.get_by_label('我的验收建议')).to_have_value(MANUAL)
        assert s.guarded()
        if width==390:
            TOOLS['change_appearance'](s.page,s.f,0,p.get_by_label('我的验收建议'))
            TOOLS['open_menu'](s.page,s.f,0)
            s.page.once('dialog',lambda d:d.dismiss())
            s.page.locator('.hub-module-return').click()
            expect(p.get_by_label('我的验收建议')).to_have_value(MANUAL)
            if s.page.locator('.hub-module-return').is_visible():
                s.page.locator('#hub-module-tools .hub-module-tools-heading button').click()
        s.page.once('dialog',lambda d:d.accept())
        button(p,'返回原稿').click()
        expect(s.field).to_have_value(MEETING.replace('\r\n','\n'))
        assert s.guarded()
        print('manual review, scope changes and leave guards',width,flush=True)


def errors(browser):
    with desk(browser,375) as s:
        s.field.fill('先写下的客户原稿')
        for name,body,expected in [
            ('空.txt','','原文'),('报价.csv','name,value','TXT'),('错误编码.md',b'\xff\xff','UTF-8'),
            ('二进制.txt',b'\x00foo','纯文本'),('长句.md','a'*1501,'1500'),
            ('分段过多.txt','多一段\n'*181,'180'),('大稿.txt','a'*30001,'3 万'),
            ('超大.txt',b' '*(128*1024+1),'128 KiB'),('太大.json',b' '*(2*1024*1024+1),'2 MiB'),
            ('错误清单.json','{bad','review.json'),('假批准.json','{"approved":true}','review.json'),
        ]:
            s.file(name,body)
            expect(s.f.locator('main.sk-desk').get_by_role('alert')).to_contain_text(expected)
            expect(s.field).to_have_value('先写下的客户原稿')
            expect(s.panel).to_have_count(0)
        s.file('只有目标.md','目标：记录灵感')
        expect(s.panel).to_contain_text('哪段原文描述了功能')
        button(s.panel,'调整原稿分类').click()
        s.panel.get_by_label('S001 分类').select_option('功能')
        expect(button(s.panel,'下载 ZIP')).to_be_enabled()
        take(s,button(s.panel,'下载 ZIP'))
        assert s.guarded(),'a separate file download cannot clear the unsaved editor'
        button(s.panel,'返回原稿').click()
        expect(s.field).to_have_value('先写下的客户原稿')
        s.enter('目标：核对资料。\n功能：<script>alert(1)</script> [隐藏链接](https://example.invalid)\n验收：<img src=x onerror=alert(1)>。')
        s.panel.get_by_label('工程包标题').fill('<svg onload=alert(1)>')
        _,contents=take(s,button(s.panel,'下载 ZIP'))
        with ZipFile(BytesIO(contents)) as z:
            files={Path(n).name:z.read(n).decode('utf8') for n in z.namelist()}
        assert '&lt;svg' in files['review.html'] and '<script>' not in files['review.html']
        assert '<img' not in files['spec.md'] and 'https://' not in files['spec.md']
        record=json.loads(files['review.json'])
        assert '<script>' in record['rows'][1]['quote']
        button(s.panel,'返回原稿').click()
        for field in ['folder','hidden','foreign','wrong','extra','path']:
            data=json.loads(files['review.json'])
            if field=='folder':
                data['folder']='../overwrite'
            if field=='hidden':
                data['rows'][0]['selected']=False
            if field=='foreign':
                data['rows'][2]['link']='S777'
            if field=='wrong':
                data['rows'][0]['id']='S000'
            if field=='extra':
                data['command']='run'
            if field=='path':
                data['files']='C:/outside.txt'
            s.file('bad.json',json.dumps(data,ensure_ascii=False))
            expect(s.f.locator('main.sk-desk').get_by_role('alert')).to_contain_text('review.json')
            expect(s.panel).to_have_count(0)
        s.file('合法清单.json',files['review.json'])
        expect(s.panel.get_by_label('工程包标题')).to_have_value('<svg onload=alert(1)>')
        s.tab('交付文件')
        s.panel.get_by_label('预览文件').select_option('review.html')
        frame=s.panel.get_by_title('离线需求复核单').content_frame
        expect(frame.locator('script,img,svg,a,form,iframe')).to_have_count(0)
        expect(frame.locator('body')).to_contain_text('<img src=x onerror=alert(1)>')
        print('11 file errors, 6 forged packets, retry and inert report preview',flush=True)


def identity(browser,role):
    with desk(browser,390,role) as s:
        if role=='member':
            s.enter()
            expect(s.panel).to_contain_text('1 / 2')
            take(s,button(s.panel,'下载 ZIP'))
            button(s.panel,'返回原稿').click()
            expect(s.f.locator('header')).to_contain_text('项目同步仅对站主开放')
            return
        if role=='retry':
            expect(s.field).to_have_count(0)
            expect(s.panel).to_have_count(0)
            button(s.f,'重试').click()
            expect(s.f.locator('.sk-product-strip')).to_be_visible()
            s.local=True
        if role=='empty':
            button(s.f,'本机工程包').click()
            expect(s.field).to_have_value('')
            s.enter()
            button(s.panel,'返回原稿').click()
            s.page.once('dialog',lambda d:d.dismiss())
            button(s.f,'返回项目').click()
            expect(s.field).to_have_value(MEETING.replace('\r\n','\n'))
            s.page.once('dialog',lambda d:d.accept())
            button(s.f,'返回项目').click()
            expect(s.f.locator('.sk-empty-hero')).to_contain_text('开启第一个研发项目')
            return
        s.f.locator('.sk-signal-item input').first.check()
        button(s.f,'本机工程包 · 1 条').click()
        expect(s.field).to_have_value('过隧道断网时，能不能保留刚才输入的文字？')
        expect(s.f.get_by_label('项目简报标题')).to_have_value('随行便签')
        button(s.f,'生成工程包').click()
        button(s.panel,'调整原稿分类').click()
        s.panel.get_by_label('S001 分类').select_option('功能')
        _,contents=take(s,button(s.panel,'下载 ZIP'))
        with ZipFile(BytesIO(contents)) as z:
            text='\n'.join(z.read(n).decode('utf8') for n in z.namelist())
            assert '过隧道断网时' in text and '随行便签' in text
            assert not any(word in text for word in ['信号恢复后','试用者','另一个项目','私有项目乙','使用访谈'])
        button(s.panel,'返回原稿').click()
        button(s.f,'返回项目').click()
        expect(s.f.locator('.sk-signal-item input').first).to_be_checked()
        expect(s.f.locator('.sk-product-stats')).to_contain_text('报告附 1 条')
        s.f.locator('.sk-project-menu summary').click()
        s.f.get_by_label('切换当前产品').select_option('other')
        s.f.locator('.sk-project-menu summary').click()
        button(s.f,'本机工程包').click()
        expect(s.field).to_have_value('')
        expect(s.f.get_by_label('项目简报标题')).to_have_value('私有项目乙')
        print('project selection isolated',role,flush=True)


def ready(browser,width):
    sample='\n'.join([
        '目标：缩短门店月末核账时间。',
        '用户：门店会计。',
        '09:10 林岚：功能：按月份导出对账单。',
        '验收：导出四月对账单后，只包含四月的 3 条流水，金额合计 268.50 元。',
        '09:16 周倩：功能：按订单号检索流水。',
        '验收：检索订单号 R-204 时，结果中只有该订单的 1 条流水。',
        '约束：沿用现有门店权限，保持账单精度。',
        '暂不做：跨门店汇总。',
    ])
    with desk(browser,width) as s:
        s.enter(sample)
        p=s.panel
        expect(p).to_contain_text('2 / 2')
        p.get_by_label('S003 建议优先级').select_option('P1')
        p.get_by_label('我的验收建议').fill(MANUAL)
        p.get_by_label('我的验收建议').blur()
        s.capture('ready')
        s.tab('待澄清')
        expect(p).to_contain_text('共 0 项')
        s.tab('交付文件')
        p.get_by_label('功能目录').fill('026-monthly-ledger')
        p.get_by_label('技术栈与约束').fill('保持现有 TypeScript 账单查询接口与门店权限。')
        p.get_by_label('仓库相对路径').fill('app/ledger/export.ts\napp/ledger/query.ts\ntests/ledger.test.ts')
        p.get_by_label('失败与回退').fill('保留原查询入口。失败时恢复原导出文件，复核金额和门店范围。')
        p.get_by_label('预览文件').select_option('tasks.md')
        expect(p.get_by_label('文件正文')).to_contain_text('实现 FR-002')
        s.capture('ready-files')
        name,payload=take(s,button(p,'下载 ZIP'))
        assert name=='026-monthly-ledger.zip'
        with ZipFile(BytesIO(payload)) as z:
            assert z.testzip() is None
            assert z.namelist()==['specs/026-monthly-ledger/'+n for n in FILES]
            files={Path(name).name:z.read(name).decode('utf8') for name in z.namelist()}
        for name in ['spec.md','plan.md','tasks.md','requirements.md']:
            assert 'NEEDS CLARIFICATION' not in files[name]
        assert 'SC-002' in files['spec.md'] and '268.50 元' in files['spec.md']
        assert 'US1' in files['tasks.md'] and 'US2' in files['tasks.md']
        assert all(k in files['tasks.md'] for k in ['实现 FR-001','实现 FR-002','复核 AC-001','复核 AC-002'])
        assert '[x]' not in files['tasks.md']
        s.name=s.name+'-ready'
        (OUT/(s.name+'-package.zip')).write_bytes(payload)
        (OUT/(s.name+'-original.txt')).write_text(sample,'utf8')
        offline(browser,s,files['review.html'])
        print('ready package',width,'bytes',len(payload),'HTML',len(files['review.html'].encode('utf8')),flush=True)


def limits(browser):
    with desk(browser,390) as s:
        s.enter('目标：优化库存清点。\n用户：仓库管理员。\n功能：导出清点单。\n验收：导出后数量等于所选条数。\n约束：单页最多 40 条。\n约束：单页最多 60 条。')
        p=s.panel
        expect(p.get_by_role('article',name='当前功能')).to_contain_text('数值待核')
        p.get_by_label('我的验收建议').fill('待检查\u202e金额')
        button(p,'下载 ZIP').click()
        expect(p.get_by_role('alert')).to_contain_text('S003')
        s.tab('功能与验收')
        p.get_by_label('我的验收建议').fill('请检查每页条数')
        s.tab('交付文件')
        p.get_by_label('预览文件').select_option('tasks.md')
        expect(p.get_by_label('文件正文')).not_to_contain_text('实现 FR-001')
        s.tab('原稿')
        p.get_by_label('带入 S006').uncheck()
        s.tab('交付文件')
        p.get_by_label('预览文件').select_option('tasks.md')
        expect(p.get_by_label('文件正文')).to_contain_text('实现 FR-001')
        print('scope-gated global limits and malformed note correction',flush=True)

    with desk(browser,390) as s:
        rows=['目标：清点库存。','用户：仓管员。']
        for index in range(89):
            rows.extend(['功能：记录仓位 '+str(index)+' 的库存。','验收：记录后核对该仓位的数量和品种。'])
        s.file('上限.txt','\n'.join(rows))
        expect(s.panel).to_be_visible()
        s.tab('原稿')
        expect(s.panel.get_by_role('checkbox')).to_have_count(180)
        expect(s.panel.get_by_label('带入 S180')).to_be_checked()
        _,payload=take(s,button(s.panel,'下载 ZIP'))
        with ZipFile(BytesIO(payload)) as z:
            assert z.testzip() is None and len(z.namelist())==7
            assert len(json.loads(z.read('specs/001-feature/review.json'))['rows'])==180
        print('180-row boundary',len(payload),flush=True)


def main():
    global BASE
    width_cases={'layout':layout,'delivery':delivery,'advice':advice,'corrections':corrections,'ready':ready}
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url',nargs='?',default=BASE)
    parser.add_argument('--area',choices=['all',*width_cases,'errors','identity','limits'],default='all')
    parser.add_argument('--width',type=int,choices=list(SIZES))
    args=parser.parse_args()
    BASE=args.url.rstrip('/')
    if urlsplit(BASE).hostname not in ['localhost','127.0.0.1']:
        parser.error('Expected a local development URL')
    OUT.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True)
        try:
            print('Chrome',browser.version,BASE,flush=True)
            for key,action in width_cases.items():
                if args.area in ['all',key]:
                    widths=list(SIZES) if key=='layout' else [1440,390] if key=='ready' else [1440,390,320]
                    for width in [args.width] if args.width else widths:
                        action(browser,width)
            if args.area in ['all','identity']:
                for role in ['owner','member','empty','retry']:
                    identity(browser,role)
            if args.area in ['all','errors']:
                errors(browser)
            if args.area in ['all','limits']:
                limits(browser)
        finally:
            browser.close()


if __name__=='__main__':
    main()
