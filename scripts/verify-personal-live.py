"""Anonymous / synthetic member checks for finding a meeting and collecting files. Loopback only."""
from argparse import ArgumentParser
from datetime import datetime
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright

THEMES = ('classic', 'night-harbor', 'kinetic', 'cozy')
SIZES = {320:680, 375:812, 390:844, 1440:920}
STAMP = '2027-01-04T01:07:00+00:00'
NOTE = '今天 09:00–10:00 小组评审；今天 14:00–15:00 家庭体检；明天 09:00–11:00 复盘；后天 交件'
DATA = {'a': ('讲义.txt', '第一份'.encode()), 'b': ('讲义.txt', '第二份'.encode()),
        'c': ('照片.jpg', b'\xff\xd8\x01\x00\xff\xd9'), 'd': ('课堂记录.md', b'# outline\n'),
        'e': ('乙的资料.txt', b'no-access-to-previous-selection')}


def button(root, name):
    return root.get_by_role('button', name=name, exact=True)


def metadata(key):
    name, payload=DATA[key]
    return dict(id=key, name=name, size=len(payload), mimeType='application/octet-stream',
                createdAt=STAMP, moduleId='hub-preferences')


def calendar():
    events=['09:00–10:40 本人私事','14:00–15:30 文档复核','16:00 仅有起点']
    plans=[dict(id='p'+str(i), title=title, date='2027-01-0'+('7' if i==2 else '4'), createdAt=STAMP,
                updatedAt=STAMP, status='todo', note='不能分享的备注') for i,title in enumerate(events)]
    return {'month:2027-01':json.dumps({'plans':plans,'records':[]}), 'schemaVersion':'1'}


class Visit:
    def __init__(self, browser, theme, width, signed):
        self.touch = width<900
        self.name=f'{theme}-{width}-'+('member' if signed else 'guest')
        self.owner='synthetic-A' if signed else None
        self.errors, self.reads, self.api = [], [], []
        self.failure=''
        self.held=None
        self.ctx=browser.new_context(viewport={'width':width,'height':SIZES[width]}, locale='zh-CN',
            has_touch=self.touch, is_mobile=self.touch, service_workers='block', reduced_motion='reduce')
        self.ctx.route('**/*', self.guard)
        self.page=p=self.ctx.new_page()
        p.set_default_timeout(7000)
        p.on('pageerror', lambda error:self.errors.append(str(error)))
        p.add_init_script("""Object.defineProperty(navigator,'clipboard',{value:{writeText:async value=>{
          if (window.deny) throw new DOMException('denied','NotAllowedError');
          window.copied=value;
        }}})""")
        p.goto(BASE+'/?space=personal&style='+theme,wait_until='domcontentloaded',timeout=30000)
        self.cal=p.locator('#workspace-calendar')
        self.entry=self.cal.locator('[data-calendar-quick-add]')
        expect(self.entry).to_be_enabled(timeout=22000)
        expect(self.entry).to_have_attribute('aria-label','快速新增标题' if signed else '试填日程')
        expect(p.locator('.hub-shell')).to_have_attribute('data-theme',theme)
        p.evaluate('document.fonts.ready')
        # Hydrate with the server date before setting the clock for meeting calculations.
        p.clock.set_fixed_time(datetime.fromisoformat(STAMP))
        self.hit(button(self.cal,'今天'))

    def guard(self,route):
        r=route.request
        u=urlsplit(r.url)
        path=u.path
        if u.scheme in ('blob','data'):
            return route.continue_()
        if u.netloc!=urlsplit(BASE).netloc or u.scheme!='http':
            self.errors.append('external '+path)
            return route.abort()
        if not path.startswith('/api/') and r.method=='GET':
            return route.continue_()
        self.api.append((r.method,path))
        if r.method=='GET':
            if path=='/api/hub/session':
                return route.fulfill(headers={'X-Workspace-Login':'owner'},json=dict(
                    authenticated=bool(self.owner),userId=self.owner,displayName='测试成员' if self.owner else None))
            if path=='/api/hub/recommend':
                return route.fulfill(json={'enabled':False})
            if path=='/api/hub/health':
                return route.fulfill(json={'ok':True})
            if self.owner and path.startswith('/api/hub/state/'):
                values=calendar() if self.owner=='synthetic-A' and path.endswith('hub-workspace-calendar') else {}
                return route.fulfill(json={'values':values,'revision':3})
            if self.owner and path.startswith('/api/hub/files'):
                assert r.headers.get('x-hub-user-id')==self.owner
                if path=='/api/hub/files':
                    q=parse_qs(u.query)
                    keys='e' if self.owner=='synthetic-B' else 'd' if q.get('q') else 'c' if q.get('before') else 'ab'
                    return route.fulfill(json={'files':[metadata(k) for k in keys],
                        'nextBefore':'b' if keys=='ab' else None,'hasMore':keys=='ab'})
                key=path.split('/')[-1]
                self.reads.append(key)
                if self.failure=='hold':
                    self.held=route
                    return
                if self.failure in ('401','503'):
                    return route.fulfill(status=int(self.failure),body='unavailable')
                return route.fulfill(body=b'x' if self.failure=='short' else DATA[key][1],
                                     content_type='application/octet-stream')
        if self.owner and path=='/api/hub/state/hub-preferences' and r.method=='PUT':
            assert '讲义' not in r.post_data and '私事' not in r.post_data
            return route.fulfill(json={'values':r.post_data_json['values'],'revision':4})
        self.errors.append((r.method,path))
        route.abort()

    def hit(self,loc):
        loc.tap() if self.touch else loc.press('Enter')

    def capture(self,where,scope):
        p=self.page
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        assert scope.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
        small=scope.evaluate("""e=>[...e.querySelectorAll('*')].filter(el=>el.getClientRects().length &&
            parseFloat(getComputedStyle(el).fontSize)<14 && [...el.childNodes].some(n=>n.nodeType===3&&n.textContent.trim()))
            .map(el=>el.textContent.slice(0,20))""")
        assert not small, small
        p.screenshot(path=OUT/f'{self.name}-{where}.png',animations='disabled')

    def meeting(self, edge):
        p,cal=self.page,self.cal
        box=self.entry.bounding_box()
        assert box['y']+box['height']<=p.viewport_size['height']
        self.capture('start',cal)
        self.entry.fill(NOTE)
        expect(cal).to_contain_text('已选 4 / 4 项')
        cal.get_by_label('选择第4项').uncheck()
        launch=button(cal,'找空档')
        self.hit(launch)
        pane=p.get_by_role('dialog',name='找空档')
        expect(pane).to_be_visible()
        first='10:45–11:45' if self.owner else '10:00–11:00'
        use=button(pane,'1月4日 '+first)
        expect(use).to_have_attribute('aria-pressed','true')
        assert pane.get_by_role('button',name='1月6日 09:00–10:00').count()==1
        self.capture('times',pane)
        invite=pane.get_by_label('邀请文字')
        self.hit(button(pane,'复制邀请 · 3'))
        expect(pane.get_by_role('status')).to_contain_text('已复制')
        copied=p.evaluate('window.copied')
        assert copied==invite.input_value() and first in copied
        assert not any(part in copied for part in ('本人','小组','体检','复盘','交件','账号','synthetic','备注'))
        self.hit(button(pane,'清空选择'))
        expect(button(pane,'复制邀请')).to_be_disabled()
        self.hit(use)
        self.capture('single',pane)
        with p.expect_download() as saving:
            self.hit(button(pane,'下载 ICS'))
        d=saving.value
        path=OUT/(self.name+'.ics')
        d.save_as(path)
        body=path.read_bytes().decode()
        assert body.count('BEGIN:VEVENT')==1 and 'SUMMARY:待确认会面' in body
        assert 'DTSTART:20270104T02'+('45' if self.owner else '00')+'00Z' in body
        assert not any(part in body for part in ('本人','小组','体检','复盘','synthetic','备注'))
        if edge:
            p.evaluate('window.deny=true')
            self.hit(button(pane,'复制邀请 · 1'))
            expect(pane.get_by_role('status')).to_contain_text('手动复制')
            assert invite.evaluate('el=>el.selectionStart===0&&el.selectionEnd===el.value.length')
            pane.get_by_label('会面时长').select_option(value='30')
            pane.get_by_role('combobox',name='北京时间').select_option(value='pm')
            before=invite.input_value()
            assert ('15:30–16:00' if self.owner else '15:00–15:30') in before
            self.hit(button(pane,'换一组'))
            assert invite.input_value()!=before
            self.hit(button(pane,'后七天'))
            assert '1月11日' in invite.input_value()
            self.hit(button(pane,'前七天'))
            pane.get_by_label('含周末').check()
            assert '周日' in pane.inner_text()
        p.keyboard.press('Escape')
        expect(pane).to_have_count(0)
        expect(self.entry).to_have_value(NOTE)
        expect(cal).to_contain_text('已选 3 / 4 项')
        if edge:
            self.entry.fill('明天 25:00 议程')
            expect(launch).to_be_disabled()
            self.entry.fill('今天 09:00–12:00 评审')
        button(cal,'取消').click()
        assert not any(path.endswith('/calendar') or (not self.owner and 'state/' in path) for _,path in self.api)

    def to_files(self):
        self.hit(button(self.page.locator('.hub-footer'),'管理文件与存档'))
        panel=self.page.locator('.hub-data-content')
        if self.owner:
            expect(panel.locator('.hub-file-row')).to_have_count(2)
        else:
            expect(button(panel,'选择文件')).to_be_visible()
        self.capture('files',panel)
        return panel

    def save(self,panel,expected,title):
        with self.page.expect_download() as event:
            self.hit(button(panel,'下载 ZIP'))
        obj=event.value
        assert obj.suggested_filename==title+'.zip',obj.suggested_filename
        path=OUT/(self.name+'.zip')
        obj.save_as(path)
        with ZipFile(path) as z:
            assert z.testzip() is None and set(z.namelist())==set(expected),z.namelist()
            assert {k:z.read(k) for k in expected}==expected
        expect(panel.get_by_text('已生成',exact=False)).to_be_visible()
        assert b'synthetic-' not in path.read_bytes()

    def visitor(self,panel,edge):
        p=self.page
        with p.expect_file_chooser() as opening:
            self.hit(button(panel,'选择文件'))
        chooser=opening.value
        assert chooser.is_multiple()
        chooser.set_files([dict(name=DATA[k][0],mimeType='text/plain',buffer=DATA[k][1]) for k in 'ab'])
        expect(panel.get_by_text('讲义（2）.txt',exact=False).first).to_be_visible()
        drop=panel.locator('section[aria-labelledby=bundle-heading]')
        drop.evaluate("""el=>{const dt=new DataTransfer();dt.items.add(new File(['third'],'复盘.txt'));
            el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}))}""")
        self.hit(button(panel,'移除 复盘.txt'))
        panel.get_by_label('包名',exact=True).fill('教研材料')
        panel.get_by_label('按顺序编号').check()
        self.capture('bundle',panel)
        self.ctx.set_offline(True)
        self.save(panel,{'01 讲义.txt':DATA['a'][1],'02 讲义.txt':DATA['b'][1]},'教研材料')
        self.ctx.set_offline(False)
        self.hit(button(panel,'清空资料包'))
        if edge:
            drop.evaluate("""el=>{const dt=new DataTransfer();for(let i=0;i<51;++i)dt.items.add(new File(['a'],String(i)));
                el.dispatchEvent(new DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:dt}))}""")
            expect(panel.get_by_role('alert')).to_contain_text('50')
            expect(button(panel,'下载 ZIP')).to_have_count(0)
            with p.expect_file_chooser() as opening:
                self.hit(button(panel,'选择备份文件'))
            assert not opening.value.is_multiple()
            opening.value.set_files(dict(name='backup.json',mimeType='application/json',
                buffer=b'{"moduleId":"hub-preferences","values":{"favorites":"[]"}}'))
            expect(panel.get_by_role('status')).to_contain_text('工作空间偏好')
        assert not any('/files' in path for _,path in self.api)

    def member(self,panel,edge):
        p=self.page
        rows=panel.locator('.hub-file-row')
        self.hit(button(panel,'全选已显示'))
        expect(rows.locator('input:checked')).to_have_count(2)
        self.hit(button(panel,'加载更早的文件'))
        expect(rows).to_have_count(3)
        search=panel.get_by_label('按文件名搜索')
        search.fill('课堂')
        search.press('Enter')
        expect(rows).to_have_count(1)
        expect(rows).to_contain_text('课堂记录')
        rows.get_by_role('checkbox').check()
        expect(panel).to_contain_text('含其他结果 2 份')
        self.hit(button(panel,'清单 · 3 份'))
        expect(panel).to_contain_text('讲义（2）.txt')
        panel.get_by_label('包名',exact=True).fill('研讨会')
        assert not self.reads
        expect(button(panel,'下载 ZIP')).to_be_in_viewport(ratio=0.99)
        self.capture('bundle',panel)
        self.hit(button(panel,'清单 · 3 份'))
        if edge:
            self.hit(p.get_by_role('radio').nth(1))
            expect(p.locator('.hub-shell')).to_have_attribute('data-theme','night-harbor')
            expect(button(panel,'清单 · 3 份')).to_be_visible()
            for reason,text in [('short','大小'),('503','未能读取')]:
                self.failure=reason
                self.hit(button(panel,'下载 ZIP'))
                expect(panel.get_by_role('alert')).to_contain_text(text)
            self.failure='hold'
            self.hit(button(panel,'下载 ZIP'))
            expect(button(panel,'取消打包')).to_be_visible()
            self.hit(button(panel,'取消打包'))
            expect(panel).to_contain_text('打包已取消')
            self.held.fulfill(body=DATA['a'][1])
            self.failure=''
        self.save(panel,{'讲义.txt':DATA['a'][1],'讲义（2）.txt':DATA['b'][1],'课堂记录.md':DATA['d'][1]},'研讨会')
        assert self.reads[-3:]==['a','b','d']
        if edge:
            self.failure='hold'
            with p.expect_request('**/api/hub/files/a'):
                self.hit(button(panel,'下载 ZIP'))
            self.owner='synthetic-B'
            p.evaluate("window.dispatchEvent(new Event('focus'))")
            expect(rows).to_contain_text('乙的资料')
            self.held.fulfill(body=DATA['a'][1])
            expect(button(panel,'下载 ZIP')).to_have_count(0)
            assert '研讨会' not in panel.inner_text()
            self.failure='401'
            self.hit(button(panel,'全选已显示'))
            self.hit(button(panel,'下载 ZIP'))
            expect(panel.locator('#guest-files')).to_be_visible()
            assert '乙的资料' not in panel.inner_text()

    def run(self,edge):
        p=self.page
        downloads=[]
        p.on('download',lambda d:downloads.append(d.suggested_filename))
        try:
            self.meeting(edge)
            panel=self.to_files()
            if self.owner:
                self.member(panel,edge)
            else:
                self.visitor(panel,edge)
            assert len(downloads)==2 and not self.errors,(downloads,self.errors)
            assert p.evaluate("""!['家庭体检','小组评审','讲义.txt','研讨会','教研材料'].some(
                s=>(JSON.stringify([sessionStorage,localStorage])+decodeURIComponent(location.href)).includes(s))""")
            print('PASS',self.name,'edge' if edge else '',downloads,flush=True)
        except Exception:
            p.screenshot(path=OUT/(self.name+'-issue.png'))
            print(self.name,self.errors,self.api[-12:],self.reads,flush=True)
            raise
        finally:
            self.ctx.close()


if __name__=='__main__':
    args=ArgumentParser(description=__doc__)
    args.add_argument('--base',default='http://127.0.0.1:49421')
    args.add_argument('--out',type=Path,default=Path('outputs/v9/personal/browser'))
    args.add_argument('--themes',nargs='+',choices=THEMES,default=THEMES)
    args.add_argument('--widths',nargs='+',type=int,choices=SIZES,default=SIZES)
    args.add_argument('--who',choices=('member','guest','all'),default='all')
    options=args.parse_args()
    BASE=options.base.rstrip('/')
    assert urlsplit(BASE).hostname in ('127.0.0.1','localhost')
    OUT=options.out
    OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        print('Chrome',browser.version,flush=True)
        for theme in options.themes:
            for width in options.widths:
                for signed in ([False,True] if options.who=='all' else [options.who=='member']):
                    Visit(browser,theme,width,signed).run(theme=='classic' and width in (320,1440))
        browser.close()
