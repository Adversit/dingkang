"""Local Chrome checks for evidence comparison. Only generated files are used.
Requires Python Playwright, Chrome and ReportLab. No remote writes or real logins.
The showcase saves its two synthetic PDFs beside the report for a repeatable local review.
Set EVIDENCE_TEST_FONT to a local TrueType CJK font or collection if needed.
"""
import argparse
from contextlib import contextmanager
from functools import lru_cache
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import re
import runpy
import tempfile
from urllib.parse import unquote, urlsplit

from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from playwright.sync_api import expect, sync_playwright

BASE='http://127.0.0.1:5174'
OUT=Path('outputs/v7/evidence')
SIZES={1280:840, 820:920, 390:844, 375:812, 320:680, 812:375}
MODULE='zhizheng-research'
API='/api/m/'+MODULE
FONT=Path(os.environ.get('EVIDENCE_TEST_FONT','C:/Windows/Fonts/msyh.ttc'))
OLD='线上订单的次日履约率从 76.4% 提高至 93.2%。'
NEW='线上订单的次日履约率从 76.4% 提高至 89.5%。'
LEFT='流量渠道以首次下单日期归类。'
RIGHT='混合信道按末次触达确认归属。'
UNCHANGED='结算数据统一采用自然月进行统计。'
PAGE_A=[['履约质量核查','样本范围与期间'],['季度指标',OLD,LEFT],['客户标识已在采样前脱敏。',UNCHANGED,'私有标记 ZZA-317。']]
PAGE_B=[['渠道认定',RIGHT],['新版附注','按照配送地划分业务区域。'],['本期观察',NEW],
        ['客户标识未在采样前脱敏。',UNCHANGED,'内部核验 ZZB-519。']]
NOTE='核对渠道口径，暂缓下结论。 <img src=x onerror=alert(1)> & <script>检测</script>'
PRIVATE='仅供审稿人的内部批注 ZX-473'
TITLE='履约质量 · 四季度复核'
TOOLS=runpy.run_path('scripts/verify-tools-v7.py')
button=TOOLS['button']


def document(name,pages,locked=False):
    if 'EvidenceBody' not in pdfmetrics.getRegisteredFontNames():
        pdfmetrics.registerFont(TTFont('EvidenceBody',str(FONT),subfontIndex=0))
    data=BytesIO()
    pdf=Canvas(data,pagesize=(530,710),invariant=1,encrypt='fixture' if locked else None)
    for lines in pages:
        if lines:
            pdf.setFont('EvidenceBody',14)
            for i,line in enumerate(lines):
                pdf.drawString(38,616-54*i,line)
        else:
            pdf.setFillColorRGB(.82,.9,.95)
            pdf.rect(40,62,414,540,fill=1)
        pdf.showPage()
    pdf.save()
    return dict(name=name,mimeType='application/pdf',buffer=data.getvalue())


@lru_cache(maxsize=1)
def material():
    return [document('履约质量初稿.pdf',PAGE_A),document('履约质量修订.pdf',PAGE_B)]


def button_named(root,text):
    return root.get_by_role('button',name=re.compile('^'+re.escape(text)))


class Desk:
    def __init__(self,browser,width,role):
        self.role=role
        self.width=width
        self.name=role+'-'+str(width)
        self.errors=[]
        self.violations=[]
        self.requests=[]
        self.local=False
        self.ctx=browser.new_context(
            viewport={'width':width,'height':SIZES[width]},has_touch=width<900,locale='zh-CN',
            reduced_motion='reduce',accept_downloads=True,service_workers='block')
        self.ctx.add_init_script("""{
          const open=URL.createObjectURL.bind(URL),close=URL.revokeObjectURL.bind(URL);
          const files=new Set();
          URL.createObjectURL=blob=>{const id=open(blob);if(blob instanceof File||blob.type==='application/pdf')files.add(id);return id;};
          URL.revokeObjectURL=id=>{files.delete(id);return close(id);};
          window.activeSourceURLs=()=>files.size;
        }""")
        self.ctx.route('**/*',self.guard)
        self.page=self.ctx.new_page()
        self.page.set_default_timeout(12000)
        self.page.on('pageerror',lambda e:self.errors.append(str(e)[:300]))
        self.page.on('request',self.observe)
        if role=='guest':
            self.page.goto(BASE+'/?app='+MODULE+'&style=classic',wait_until='domcontentloaded')
            self.f=self.page.frame_locator('.hub-frame-wrap iframe')
            expect(self.page.locator('.hub-frame-loading')).to_have_count(0,timeout=25000)
        else:
            self.page.goto(BASE+'/m/'+MODULE,wait_until='domcontentloaded')
            self.f=self.page
        if role=='owner':
            self.f.get_by_role('tab',name='证据对照').click()
        self.picker=self.f.locator('[data-local-pdf]')
        self.region=self.f.get_by_role('region',name='本机 PDF 对读')
        expect(button(self.f,'对读两份 PDF')).to_be_visible(timeout=25000)
        if role=='member':
            expect(self.f.locator('.zz-alert.is-demo')).to_contain_text('云端课题仅对站主开放')
        self.local=True
        self.initial_stores=self.stores()

    def guard(self,route):
        req=route.request
        url=urlsplit(req.url)
        if url.scheme in ['data','blob']:
            route.continue_()
            return
        if url.netloc!=urlsplit(BASE).netloc or req.method!='GET':
            self.violations.append([req.method,url.path])
            route.abort()
            return
        if not url.path.startswith('/api/'):
            route.continue_()
            return
        self.requests.append((req.method,url.path))
        if url.path==API+'/workspace':
            if self.role=='empty':
                route.fulfill(json={'projects':[]})
            elif self.role=='owner':
                if url.query:
                    route.fulfill(json=TOOLS['research_data']())
                else:
                    route.fulfill(json={'projects':[{'id':'topic','title':'阅读与记忆','revision':3}]})
            else:
                route.fulfill(status=403 if self.role=='member' else 401,json={'error':'未授权'})
            return
        if url.path==API+'/ai' and self.role in ['owner','empty'] and not self.local:
            route.fulfill(json={'configured':False})
            return
        if url.path in ['/api/hub/session','/api/hub/feedback/session']:
            route.fulfill(json={'authenticated':False})
            return
        if url.path.startswith('/api/hub/') and url.path in ['/api/hub/feedback','/api/hub/recommend','/api/hub/health']:
            route.fulfill(json={'enabled':False})
            return
        self.violations.append((req.method,url.path))
        route.abort()

    def observe(self,req):
        if not self.local:
            return
        path=unquote(req.url)
        if any(token in path for token in ['ZZA-317','ZZB-519','ZX-473','履约质量',OLD,NEW]):
            self.violations.append('source data appeared in URL')
        if urlsplit(path).path.startswith(API+'/'):
            self.violations.append('module request during local comparison')

    def upload(self,files):
        self.picker.set_input_files(files)

    def choose(self,step=False):
        files=material()
        if step:
            self.upload(files[0])
            expect(button(self.f,'选择第二份 PDF')).to_be_visible()
            self.upload(files[1])
        else:
            self.upload(files)
        expect(self.region).to_be_visible(timeout=25000)
        expect(self.region).to_contain_text('数字不同')
        expect(self.region.locator('blockquote').first).to_have_text(OLD)
        expect(self.region.locator('blockquote').last).to_have_text(NEW)
        expect(self.region.locator('mark')).to_have_text(['93.2%','89.5%'])

    def capture(self,suffix):
        TOOLS['check_width'](self.f)
        self.page.screenshot(path=OUT/(self.name+'-'+suffix+'.png'),animations='disabled')
        sizes=self.f.locator('body').evaluate("""b=>{
          const root=b.ownerDocument;
          const it=root.createTreeWalker(b,NodeFilter.SHOW_TEXT);
          const small=[];
          for(let n=it.nextNode();n;n=it.nextNode()){
            if(!n.textContent.trim()||!n.parentElement.getClientRects().length)continue;
            const style=root.defaultView.getComputedStyle(n.parentElement);
            if(style.visibility==='visible'&&parseFloat(style.fontSize)<14)small.push(n.textContent.slice(0,24));
          }
          return small.slice(0,4)
        }""")
        assert not sizes,(self.name,sizes)

    def leave_guard(self):
        return self.f.locator('body').evaluate("b=>!b.ownerDocument.defaultView.dispatchEvent(new Event('beforeunload',{cancelable:true}))")

    def stores(self):
        return self.f.locator('body').evaluate("""async b=>{
          const w=b.ownerDocument.defaultView;
          return [(await w.indexedDB.databases()).map(d=>d.name).sort(),(await w.caches.keys()).sort()]
        }""")

    def verify(self):
        assert self.initial_stores==self.stores()
        assert not self.errors,self.errors
        assert not self.violations,self.violations
        for frame in self.page.frames:
            if frame.url.startswith(BASE):
                state=frame.evaluate('JSON.stringify([localStorage,sessionStorage,location.href])')
                assert all(s not in state for s in ['ZZA-317','ZZB-519','ZX-473','履约质量',OLD,NEW,NOTE])
        print('PASS',self.name,self.requests,flush=True)


@contextmanager
def desk(browser,width=390,role='guest'):
    session=Desk(browser,width,role)
    try:
        yield session
        session.verify()
    except Exception:
        session.page.screenshot(path=OUT/(session.name+'-failure.png'),animations='disabled')
        print('FAIL',session.name,session.errors,session.violations,flush=True)
        raise
    finally:
        session.ctx.close()


def layout(browser,width):
    with desk(browser,width) as s:
        s.capture('entry')
        s.choose(step=width in [320,375])
        s.capture('pair')
        expect(s.region).to_contain_text('1 组数字不同')
        expect(s.region).to_contain_text('3 / 4 页')
        expect(s.region.locator('input[aria-label="对读报告标题"]')).to_have_value('资料对读报告')
        if width<=800:
            button(s.region,'目录').click()
            expect(s.region.get_by_label('对照目录')).to_be_visible()
            s.capture('directory')
            button(s.region,'收起').click()
        button(s.region,'下一组').click()
        expect(s.region.locator('blockquote').first).to_have_text('客户标识已在采样前脱敏。')
        s.capture('changed-word')
        button(s.region,'下一组').click()
        expect(s.region.locator('blockquote').last).to_have_text(UNCHANGED)
        expect(button(s.region,'下一组')).to_be_disabled()
        button(s.region,'手动配对').click()
        s.capture('manual')
        s.page.keyboard.press('Escape')
        expect(s.f.get_by_role('dialog')).to_have_count(0)


def source(browser,width):
    with desk(browser,width) as s:
        s.choose()
        for code,number,quote in [('A',2,OLD),('B',3,NEW)]:
            button(s.region,'查看 '+code+' 第 '+str(number)+' 页原文').click()
            view=s.f.get_by_role('dialog')
            expect(view.locator('mark')).to_have_text(quote)
            s.capture('source-'+code)
            button(view,'查看 PDF 版面').click()
            expect(view.get_by_label('物理页码')).to_have_value(str(number))
            expect(view.locator('canvas[width]')).to_be_visible(timeout=22000)
            expect(view.locator('.pdf-loading')).to_have_count(0)
            link=view.get_by_title('打开原始 PDF')
            assert link.get_attribute('href').startswith('blob:')
            info=link.evaluate("""async e=>{
              const blob=await (await fetch(e.href)).blob()
              return {size:blob.size,type:blob.type}
            }""")
            assert info=={'size':len(material()[0 if code=='A' else 1]['buffer']),'type':'application/pdf'}
            assert view.get_by_title('打开原始 PDF').get_attribute('href').endswith('#page='+str(number))
            assert view.evaluate('e=>e.ownerDocument.defaultView.activeSourceURLs()')==1
            s.capture('layout-'+code)
            canvas=view.locator('.pdf-body canvas')
            initial=canvas.bounding_box()['width']
            for _ in range(3):
                button(view,'放大').click()
            expect(view.locator('.pdf-loading')).to_have_count(0)
            assert canvas.bounding_box()['width']>initial*1.5,'zoom must change visible size'
            body=view.locator('.pdf-body')
            assert body.evaluate('e=>{e.scrollLeft=e.scrollWidth;return e.scrollLeft>0}')
            s.capture('zoom-'+code)
            for _ in range(3):
                button(view,'缩小').click()
            expect(view.locator('.pdf-loading')).to_have_count(0)
            assert abs(canvas.bounding_box()['width']-initial)<=1
            button(view,'上一页').click()
            expect(view.get_by_label('物理页码')).to_have_value(str(number-1))
            expect(view.get_by_role('heading')).not_to_contain_text('第 '+str(number)+' 页')
            expect(view.locator('.pdf-loading')).to_have_count(0)
            button(view,'下一页').click()
            expect(view.get_by_label('物理页码')).to_have_value(str(number))
            if code=='A':
                button(view,'回到文字定位').click()
                expect(view.locator('mark')).to_have_text(quote)
            button(view,'关闭窗口').click()
            expect(view).to_have_count(0)
            assert s.region.evaluate('e=>e.ownerDocument.defaultView.activeSourceURLs()')==0


def save(s,control,extension):
    with s.page.expect_download() as event:
        control.click()
    file=event.value
    assert file.suggested_filename.endswith(extension) and file.suggested_filename.startswith(TITLE)
    content=file.path().read_bytes()
    assert content and len(content)>600
    return content


def validate_report(s,raw,ledger):
    text=raw.decode('utf-8')
    for value in [TITLE,OLD,NEW,LEFT,RIGHT,'第 2 页','第 3 页','口径不同','2 组原文']:
        assert value in text.replace('<mark>','').replace('</mark>',''),value
    for value in ['ZZA-317','ZZB-519',PRIVATE,UNCHANGED,'数据脱敏','演示','知证','<script>','<img','blob:']:
        assert value not in text,value
    assert '&lt;script&gt;检测&lt;/script&gt;' in text
    assert '<mark>93.2%</mark>' in text and '<mark>76.4%</mark>' not in text
    assert len(ledger['sources'])==2 and len(ledger['entries'])==2
    for i,source in enumerate(ledger['sources']):
        pdf=material()[i]
        assert source['bytes']==len(pdf['buffer'])
        assert source['name']==pdf['name'] and source['pages']==[3,4][i]
        assert source['sha256']==sha256(pdf['buffer']).hexdigest()
        assert source['sha256'] in text
        assert not source['pagesWithoutText']
    assert ledger['entries'][0]['note']==NOTE and ledger['entries'][0]['verdict']=='口径不同'
    assert ledger['entries'][1]['manual'] and ledger['entries'][1]['kind']=='手动配对'
    for entry in ledger['entries']:
        for key,original in [('a',PAGE_A),('b',PAGE_B)]:
            part=entry[key]
            page='\n'.join(original[part['page']-1])
            assert part['text']==page[part['start']:part['end']],(part,page)
    path=OUT/(s.name+'-report.html')
    path.write_bytes(raw)
    ctx=s.page.context.browser.new_context(offline=True,viewport=s.page.viewport_size)
    requests=[]
    p=ctx.new_page()
    p.on('request',lambda req:requests.append(req.url) if req.url.startswith(('http:','https:')) else None)
    try:
        p.goto(path.resolve().as_uri())
        expect(p.locator('script,iframe,img,object,embed,form,link,a,[onclick],[onerror],[onload]')).to_have_count(0)
        expect(p.locator('body')).to_contain_text(NOTE)
        expect(p.locator('article')).to_have_count(2)
        expect(p.locator('blockquote')).to_have_text([OLD,NEW,LEFT,RIGHT])
        TOOLS['check_width'](p)
        p.screenshot(path=OUT/(s.name+'-report.png'),full_page=True)
        p.emulate_media(media='print')
        TOOLS['check_width'](p)
        assert not requests,requests
    finally:
        ctx.close()


def manual(s):
    button(s.region,'手动配对').click()
    modal=s.f.get_by_role('dialog')
    modal.get_by_label('搜索 A 原文').fill('不存在的实验')
    expect(modal).to_contain_text('没有找到对应文字')
    expect(button(modal,'加入报告')).to_be_disabled()
    modal.get_by_label('A 页码').select_option('2')
    modal.get_by_label('搜索 A 原文').fill('首次下单')
    modal.get_by_role('radio',name=re.compile('首次下单')).check()
    modal.get_by_label('B 页码').select_option('1')
    modal.get_by_label('搜索 B 原文').fill('末次触达')
    modal.get_by_role('radio',name=re.compile('末次触达')).check()
    expect(modal).to_contain_text('已选 2 / 2 段')
    s.capture('manual-selected')
    button(modal,'加入报告').click()
    expect(s.region.locator('blockquote')).to_have_text([LEFT,RIGHT])


def delivery(browser,width):
    with desk(browser,width) as s:
        s.choose()
        region=s.region
        region.get_by_label('对读报告标题').fill(TITLE)
        region.get_by_label('复核意见', exact=True).select_option(label='口径不同')
        region.get_by_label('我的批注').fill(NOTE)
        assert s.leave_guard()
        s.capture('selected')
        region.get_by_label('纳入报告').uncheck()
        expect(button_named(region,'下载报告')).to_be_disabled()
        expect(button(region,'复核清单')).to_be_disabled()
        region.get_by_label('纳入报告').check()
        button(region,'下一组').click()
        region.get_by_label('我的批注').fill(PRIVATE)
        expect(region).to_contain_text('批注只留在本页')
        manual(s)
        manual(s)
        expect(region).to_contain_text('4 / 4')
        expect(button_named(region,'下载报告')).to_contain_text('2')
        ledger=save(s,button(region,'复核清单'),'.json')
        detail=ledger.decode('utf8')
        assert all(value not in detail for value in [PRIVATE,'ZZA-317','ZZB-519',UNCHANGED,'unsaved','passages'])
        data=json.loads(detail)
        raw=save(s,button_named(region,'下载报告'),'.html')
        validate_report(s,raw,data)
        print('delivery',width,'bytes',len(raw),len(ledger),'source bytes/pages',[(d['bytes'],d['pages']) for d in data['sources']],flush=True)
        assert s.leave_guard()
        s.page.once('dialog',lambda d:d.dismiss())
        button(region,'退出对读').click()
        expect(region).to_be_visible()
        if width<=800:
            button(region,'目录').click()
        button(region,'全选').click()
        expect(button_named(region,'下载报告')).to_contain_text('4')
        button(region,'取消全选').click()
        expect(button(region,'复核清单')).to_be_disabled()
        region.get_by_label('将第 2 组加入报告').check()
        if width<=800:
            button(region,'收起').click()
        other=save(s,button(region,'复核清单'),'.json')
        assert PRIVATE in other.decode('utf8') and OLD not in other.decode('utf8')
        assert not s.leave_guard()
        button(region,'退出对读').click()
        expect(button(s.f,'对读两份 PDF')).to_be_visible()
        expect(button(s.f,'对照报告')).to_be_enabled()


def errors(browser):
    with desk(browser,375) as s:
        a,b=material()
        cases=[
            ('数量',[a,b,a],'每次对读两份 PDF'),
            ('空文档',[dict(name='空文档.pdf',mimeType='application/pdf',buffer=b''),b],'文件为空'),
            ('错误类型',[dict(name='说明.txt',mimeType='text/plain',buffer=b'hello'),b],'请选择 PDF'),
            ('伪扩展名',[dict(name='fake.pdf',mimeType='application/pdf',buffer=b'hello'),b],'缺少 PDF 文件头'),
            ('损坏',[dict(name='broken.pdf',mimeType='application/pdf',buffer=b'%PDF-1.5\nbroken\n%%EOF'),b],'是否损坏'),
            ('密码',[document('上锁.pdf',PAGE_A,locked=True),b],'需要密码'),
            ('重复',[b,{**b,'name':'副本.pdf'}],'内容完全相同'),
            ('扫描',[a,document('扫描件.pdf',[[],[]])],'OCR'),
            ('页码',[a,document('页码.pdf',[['第 1 页'],['Page 2 of 3'],['– 3 –']])],'OCR'),
            ('页数',[document('长报告.pdf',[['独立的河道采样']] * 121),b],'121 页'),
        ]
        for label,files,message in cases:
            s.upload(files)
            alert=s.f.locator('[data-local-pdf] ~ [role=alert]')
            expect(alert).to_contain_text(message,timeout=15000)
            expect(s.region).to_have_count(0)
            expect(button(s.f,'对照报告')).to_be_enabled()
            if label in ['扫描','页数']:
                s.capture('limit-'+('image' if label=='扫描' else 'pages'))
            button(alert,'关闭').click()
            print('PASS',label,flush=True)
        with tempfile.TemporaryDirectory(dir=OUT) as directory:
            huge=Path(directory)/'large.pdf'
            with huge.open('wb') as file:
                file.truncate(20*1024*1024+1)
            s.upload(str(huge.resolve()))
            alert=s.f.locator('[data-local-pdf] ~ [role=alert]')
            expect(alert).to_contain_text('20 MiB、120 页、30 万字符')
            button(alert,'关闭').click()
        buf=BytesIO()
        dense=Canvas(buf,pagesize=(530,710),invariant=1)
        for page in range(40):
            dense.setFont('Courier',6)
            for row in range(100):
                dense.drawString(28,676-row*6,('row-'+str(row)+'-')*15)
            dense.showPage()
        dense.save()
        s.upload([dict(name='高密度.pdf',mimeType='application/pdf',buffer=buf.getvalue()),b])
        alert=s.f.locator('[data-local-pdf] ~ [role=alert]')
        expect(alert).to_contain_text('文字太多',timeout=20000)
        button(alert,'关闭').click()
        print('PASS bytes and text limits',flush=True)
        s.upload([document('混合页.pdf',[[],[OLD]]),b])
        expect(s.region).to_contain_text('A 有 1 页无文字层')
        expect(s.region.locator('blockquote').first).to_have_text(OLD)
        button(s.region,'退出对读').click()
        s.upload([document('无关联.pdf',[['雪山海拔记录']]),b])
        expect(s.region).to_contain_text('没有找到足够相近的段落')
        expect(button(s.region,'复核清单')).to_be_disabled()
        button(s.region,'手动配对').click()
        m=s.f.get_by_role('dialog')
        m.get_by_role('radio',name=re.compile('雪山海拔')).check()
        m.get_by_role('radio',name=re.compile('末次触达')).check()
        button(m,'加入报告').click()
        expect(s.region.locator('blockquote').first).to_have_text('雪山海拔记录')
        expect(s.region.locator('blockquote').last).to_have_text(RIGHT)
        assert s.leave_guard()
        s.page.once('dialog',lambda d:d.accept())
        button(s.region,'退出对读').click()
        s.choose()
        print('PASS mixed, no match, manual review and retry',flush=True)


def identity(browser,role):
    with desk(browser,390,role) as s:
        s.choose()
        note=s.region.get_by_label('我的批注')
        note.fill(PRIVATE)
        assert s.leave_guard()
        s.f.get_by_role('tab',name='文献库').click()
        expect(s.region).to_have_count(0)
        assert s.leave_guard()
        if role=='empty':
            expect(button(s.f,'导出')).to_be_disabled()
            expect(button(s.f,'新建研究课题')).to_be_visible()
            button(s.f,'回到本机对读').click()
            expect(note).to_have_value(PRIVATE)
            s.page.once('dialog',lambda d:d.dismiss())
            button(s.region,'退出对读').click()
            expect(note).to_have_value(PRIVATE)
            s.page.once('dialog',lambda d:d.accept())
            button(s.region,'退出对读').click()
            expect(button(s.f,'对读两份 PDF')).to_be_visible()
            expect(button(s.f,'载入示例研究课题')).to_be_visible()
            assert not s.leave_guard()
            s.capture('empty-return')
            return
        button(s.f,'导出').click()
        dialog=s.f.get_by_role('dialog')
        with s.page.expect_download() as export:
            dialog.get_by_role('button',name=re.compile('导出课题完整 JSON')).click()
        project=export.value.path().read_text('utf8')
        assert not any(raw in project for raw in [PRIVATE,OLD,NEW,'履约质量初稿.pdf','ZZB-519'])
        assert s.leave_guard()
        if dialog.is_visible():
            button(dialog,'关闭弹窗').click()
        s.f.get_by_role('tab',name='证据对照').click()
        expect(note).to_have_value(PRIVATE)
        if role=='guest':
            TOOLS['change_appearance'](s.page,s.f,3,note)
            TOOLS['open_menu'](s.page,s.f,3)
            s.page.once('dialog',lambda d:d.dismiss())
            s.page.locator('.hub-module-return').click()
            expect(note).to_have_value(PRIVATE)
            if s.page.locator('.hub-module-return').is_visible():
                s.page.locator('#hub-module-tools .hub-module-tools-heading button').click()
        if role=='owner':
            expect(s.f.locator('.zz-status-pill')).to_have_count(0)
        s.page.once('dialog',lambda d:d.accept())
        button(s.region,'退出对读').click()
        assert not s.leave_guard()
        expect(button(s.f,'对照报告')).to_be_visible()
        if role=='owner':
            expect(s.f.locator('.zz-status-pill')).to_contain_text('已同步')
        else:
            expect(s.f.locator('.zz-alert.is-demo')).to_contain_text('原创设计说明')


def interruption(browser):
    with desk(browser,390) as s:
        a,b=material()
        s.upload(a)
        expect(button(s.f,'选择第二份 PDF')).to_be_visible()
        button(s.f.get_by_role('status').filter(has_text='已选'),'取消').click()
        expect(button(s.f,'对读两份 PDF')).to_be_visible()
        long_pdf=document('多页测试.pdf',[[OLD,LEFT,UNCHANGED]]*120)
        s.upload([long_pdf,b])
        button(s.f.get_by_role('status').filter(has_text='正在'),'取消').click()
        expect(button(s.f,'对读两份 PDF')).to_be_enabled()
        s.choose()
        note=s.region.get_by_label('我的批注')
        note.fill(PRIVATE)
        s.page.once('dialog',lambda d:d.dismiss())
        s.upload([b,a])
        expect(note).to_have_value(PRIVATE)
        s.page.once('dialog',lambda d:d.accept())
        s.upload([a,a])
        expect(s.f.locator('[data-local-pdf] ~ [role=alert]')).to_contain_text('完全相同')
        expect(note).to_have_value(PRIVATE)
        button(s.f.locator('[data-local-pdf] ~ [role=alert]'),'关闭').click()
        s.page.once('dialog',lambda d:d.accept())
        s.upload([b,a])
        expect(s.region.locator('blockquote').first).to_have_text(NEW)
        expect(note).to_have_value('')
        assert not s.leave_guard()
        print('PASS cancel, replace and failed replacement isolation',flush=True)
        s.upload([{**a,'mimeType':'application/octet-stream'},b])
        expect(s.region.locator('blockquote').first).to_have_text(OLD)
        for _ in range(2):
            button(s.region,'查看 A 第 2 页原文').click()
            modal=s.f.get_by_role('dialog')
            button(modal,'查看 PDF 版面').click()
            anchor=modal.get_by_title('打开原始 PDF')
            assert anchor.evaluate("async e=>(await (await fetch(e.href)).blob()).type")=='application/pdf'
            button(modal,'关闭窗口').click()
            assert s.region.evaluate('e=>e.ownerDocument.defaultView.activeSourceURLs()')==0
        print('PASS browser file type and transient URL cleanup',flush=True)


def handoff(browser,width):
    with desk(browser,width) as s:
        s.choose()
        region=s.region
        region.get_by_label('对读报告标题').fill(TITLE)
        region.get_by_label('复核意见', exact=True).select_option('口径不同')
        region.get_by_label('我的批注').fill('复核人甲记录 · 口径发生变化。')
        manual(s)
        region.get_by_label('我的批注').fill('由渠道审核组跟进。')
        raw=save(s,button(region,'复核清单'),'.json')
        assert not s.leave_guard()
    with desk(browser,width) as s:
        region=s.region
        a,b=material()
        s.upload([b,{**a,'name':'原始资料更名.pdf'}])
        expect(region.locator('blockquote').first).to_have_text(NEW)
        note=region.get_by_label('我的批注')
        note.fill(PRIVATE)
        source=s.f.locator('[data-local-manifest]')

        def restore(content):
            source.set_input_files(dict(name='交接清单.json',mimeType='application/json',buffer=content))

        for field in ['sha256','page','text','invalid','size']:
            data=json.loads(raw)
            if field=='sha256':
                data['sources'][0]['sha256']='0'*64
            if field=='page':
                data['entries'][0]['b']['page']=2
            if field=='text':
                data['entries'][1]['a']['text']='外来伪造的原文'
            invalid={'invalid':b'[invalid]','size':b' '*(2*1024*1024+1)}
            restore(invalid.get(field,json.dumps(data).encode('utf8')))
            message={'sha256':'文件版本不一致','page':'原文与 PDF 不符','text':'原文与 PDF 不符',
                     'invalid':'完整 JSON','size':'超过 2 MiB'}[field]
            expect(region.get_by_role('alert')).to_contain_text(message)
            expect(note).to_have_value(PRIVATE)
            assert s.leave_guard()
        s.page.once('dialog',lambda d:d.dismiss())
        restore(raw)
        expect(note).to_have_value(PRIVATE)
        expect(region.get_by_role('alert')).to_have_count(0)
        assert s.leave_guard()
        s.page.once('dialog',lambda d:d.accept())
        restore(raw)
        expect(region).to_contain_text('载入 2 组')
        expect(region.get_by_label('对读报告标题')).to_have_value(TITLE)
        expect(note).to_have_value('复核人甲记录 · 口径发生变化。')
        expect(region.get_by_label('复核意见', exact=True)).to_have_value('口径不同')
        expect(region.locator('blockquote')).to_have_text([OLD,NEW])
        expect(region.locator('[data-source=A]')).to_contain_text('原始资料更名.pdf')
        expect(region.locator('mark')).to_have_text(['93.2%','89.5%'])
        assert not s.leave_guard()
        s.capture('handoff')
        button(region,'下一组').click()
        expect(note).to_have_value('由渠道审核组跟进。')
        expect(region.locator('blockquote')).to_have_text([LEFT,RIGHT])
        second=json.loads(save(s,button(region,'复核清单'),'.json'))
        assert second['entries']==json.loads(raw)['entries']
        assert second['sources'][0]['name']=='原始资料更名.pdf'
        assert '外来伪造' not in json.dumps(second,ensure_ascii=False)
        print('PASS fresh-session reordered files and checked handoff',width,flush=True)


def showcase(browser,width):
    numeric_note='履约率的记录相差 3.7 个百分点。请核对两版样本量、分母和观察期，再采用修订值。'
    source_note='首次下单和末次触达对应不同的归属规则。建议分开列示两种口径。'
    with desk(browser,width) as s:
        s.choose()
        region=s.region
        region.get_by_label('对读报告标题').fill(TITLE)
        region.get_by_label('复核意见', exact=True).select_option('需要补证')
        region.get_by_label('我的批注').fill(numeric_note)
        region.get_by_label('我的批注').blur()
        s.capture('client')
        manual(s)
        region.get_by_label('复核意见', exact=True).select_option('口径不同')
        region.get_by_label('我的批注').fill(source_note)
        data=save(s,button(region,'复核清单'),'.json')
        html=save(s,button_named(region,'下载报告'),'.html')
        report=OUT/(s.name+'-client-report.html')
        report.write_bytes(html)
        report.with_suffix('.json').write_bytes(data)
        for source,fixture in zip(json.loads(data)['sources'],material(),strict=True):
            original=OUT/fixture['name']
            original.write_bytes(fixture['buffer'])
            assert sha256(original.read_bytes()).hexdigest()==source['sha256']
        assert not s.leave_guard()
        assert all(part not in html.decode('utf8') for part in ['知证','演示','ZZA-317','ZZB-519',UNCHANGED])
        assert [entry['note'] for entry in json.loads(data)['entries']]==[numeric_note,source_note]
        ctx=browser.new_context(offline=True,viewport=s.page.viewport_size)
        try:
            p=ctx.new_page()
            p.goto(report.resolve().as_uri())
            expect(p.locator('article')).to_have_count(2)
            expect(p.locator('blockquote')).to_have_text([OLD,NEW,LEFT,RIGHT])
            expect(p.locator('aside')).to_have_text(['批注　'+numeric_note,'批注　'+source_note])
            TOOLS['check_width'](p)
            p.screenshot(path=report.with_suffix('.png'),full_page=True)
            p.emulate_media(media='print')
            TOOLS['check_width'](p)
            if width==1280:
                p.screenshot(path=OUT/(s.name+'-print.png'),full_page=True)
        finally:
            ctx.close()
        print('client',width,'bytes',len(html),len(data),flush=True)


def main():
    global BASE
    parser=argparse.ArgumentParser(description=__doc__)
    scenarios={'layout':layout,'source':source,'delivery':delivery,'handoff':handoff,'showcase':showcase}
    parser.add_argument('url',nargs='?',default=BASE)
    parser.add_argument('--area',choices=['all',*scenarios,'errors','interruption','identity'],default='all')
    parser.add_argument('--width',type=int,choices=list(SIZES))
    args=parser.parse_args()
    BASE=args.url.rstrip('/')
    if urlsplit(BASE).hostname not in ['127.0.0.1','localhost']:
        parser.error('Local development server required')
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True)
        try:
            print('Chrome',browser.version,BASE,flush=True)
            for name,action in scenarios.items():
                if args.area in ['all',name]:
                    widths=list(SIZES) if name=='layout' else [1280,390] if name=='showcase' else [1280,390,320]
                    for width in [args.width] if args.width else widths:
                        action(browser,width)
            if args.area in ['all','errors']:
                errors(browser)
            if args.area in ['all','interruption']:
                interruption(browser)
            if args.area in ['all','identity']:
                for role in ['guest','member','owner','empty']:
                    identity(browser,role)
        finally:
            browser.close()


if __name__=='__main__':
    main()
