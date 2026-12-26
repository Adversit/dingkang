"""Verify synthetic account rechecks, deadlines and many-item workflows in local Chrome."""
from argparse import ArgumentParser
from datetime import datetime, timedelta
import json
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from zipfile import ZipFile

from playwright.sync_api import expect, sync_playwright

THEMES = ('classic', 'night-harbor', 'kinetic', 'cozy')
DAY = '2027-01-04'
STAMP = DAY+'T00:00:00+00:00'
STATE = '/api/hub/state/hub-workspace-calendar'
CAL = '/api/hub/calendar'
FILES = '/api/hub/files'
A, B = 'synthetic-a', 'synthetic-b'
OLD = '09:00–10:00 会议甲'


def button(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def plan(n, title, date=DAY):
    return dict(id='id'+str(n), status='todo', date=date, title=title, note='',
                createdAt=STAMP, updatedAt=STAMP)


def file(n):
    return dict(id='f'+str(n), moduleId='hub-preferences', name=f'文稿{n:03}.txt',
                size=4, mimeType='text/plain', createdAt=STAMP)


class Desk:
    def __init__(self, browser, theme, width, slow=False):
        self.name=theme+'-'+str(width)
        self.theme=theme
        self.owner=A
        self.revision=7
        self.rows=[plan(0,OLD)]
        self.checks=[]
        self.writes=[]
        self.reads=[]
        self.uploads=0
        self.disconnected=False
        self.errors=[]
        self.downloads=[]
        self.faults={}
        self.held={}
        mobile=width<920
        self.ctx=browser.new_context(viewport={'width':width,'height':{320:680,375:812,390:844,1440:920}[width]},
            has_touch=mobile,is_mobile=mobile,reduced_motion='reduce',locale='zh-CN',service_workers='block')
        self.ctx.route('**/*',self.guard)
        self.ctx.add_init_script("""
        window.pulses=[];
        const send=BroadcastChannel.prototype.postMessage;
        BroadcastChannel.prototype.postMessage=function(value){
            if(this.name==='hub:calendar') window.pulses.push(value);
            send.call(this,value);
        };
        window.timers=[];
        const timeout=AbortSignal.timeout.bind(AbortSignal);
        AbortSignal.timeout=function(ms){
            window.timers.push(ms);
            return timeout(window.testSlow && ms>=20000 ? 480 : ms);
        };
        window.dateFormats=0;
        const format=Date.prototype.toLocaleDateString;
        Date.prototype.toLocaleDateString=function(...args){window.dateFormats++;return format.apply(this,args)};
        """+('window.testSlow=true;' if slow and not opts.native else ''))

    def state(self):
        by_month={}
        for row in self.rows:
            bucket=by_month.setdefault('month:'+row['date'][:7],{'records':[],'plans':[]})
            bucket['plans'].append(row)
        values={k:json.dumps(v,ensure_ascii=False) for k,v in by_month.items()}
        return dict(values={**values,'schemaVersion':'1'},revision=self.revision,updatedAt=STAMP)

    def fail(self, op, route):
        fault=self.faults.pop(op,None)
        if fault=='hold':
            self.held[op]=route
        elif fault=='short':
            route.fulfill(content_type='application/octet-stream',body=b'x')
        elif fault=='old':
            route.fulfill(json=dict(values={},revision=1))
        elif fault=='html':
            route.fulfill(content_type='text/html',body='<!doctype html>')
        elif fault:
            route.fulfill(status=fault,json=dict(error='合成失败响应'))
        return bool(fault)

    def guard(self, route):
        req=route.request
        u=urlsplit(req.url)
        path=u.path
        if u.scheme in ('blob','data'):
            return route.continue_()
        if u.scheme!='http' or u.netloc!=urlsplit(opts.base).netloc:
            self.errors.append('non-loopback')
            return route.abort()
        if req.method=='GET' and not path.startswith('/api/'):
            return route.continue_()
        if path=='/api/hub/session':
            return route.fulfill(headers={'X-Workspace-Login':'chatgpt'},json=dict(
                authenticated=bool(self.owner),userId=self.owner,displayName=self.owner))
        if path=='/api/hub/recommend':
            return route.fulfill(json=dict(enabled=False))
        assert self.owner and req.headers.get('x-hub-user-id')==self.owner,(path,self.owner)
        if path=='/api/hub/health':
            return route.fulfill(json={'ok':not self.disconnected})
        if path=='/api/hub/state/hub-preferences':
            assert not req.post_data or '文稿' not in req.post_data
            return route.fulfill(json={'values':{},'revision':1})
        if path==STATE and req.method=='GET':
            if not self.fail('read',route):
                route.fulfill(json=self.state())
            return
        if path==CAL and req.method=='GET':
            assert not u.query
            known=int(req.headers['x-hub-calendar-revision'])
            self.checks.append((self.owner,known))
            if self.fail('check',route):
                return
            assert known<=self.revision
            if known==self.revision:
                return route.fulfill(status=204)
            return route.fulfill(json=self.state())
        if path==CAL and req.method=='PATCH':
            body=req.post_data_json
            self.writes.append(body)
            if body['expectedRevision']!=self.revision:
                return route.fulfill(status=409,json={'current':self.state()})
            op=body['operation']
            assert op['type']=='upsert-plan',op
            row=op['input']
            self.rows=[r for r in self.rows if r['id']!=row['id']]
            self.rows.append(dict(createdAt=STAMP,updatedAt=STAMP,**row))
            self.revision+=1
            if not self.fail('ack',route):
                route.fulfill(json=self.state())
            return
        if path==FILES and req.method=='GET':
            if self.fail('list',route):
                return
            query=parse_qs(u.query)
            results=[file(200)] if query.get('q') else [file(i) for i in range(200)]
            return route.fulfill(json={'files':results,'hasMore':False,'nextBefore':None})
        if path.startswith(FILES+'/') and req.method=='GET':
            n=int(path.split('/')[-1][1:])
            self.reads.append(n)
            if not self.fail('piece',route):
                route.fulfill(body=n.to_bytes(4,'big'),content_type='application/octet-stream')
            return
        if path==FILES and req.method=='POST':
            self.uploads+=1
            assert self.fail('upload',route)
            return
        self.errors.append(req.method+' '+path)
        route.abort()

    def open(self, loading=False, set_day=True):
        p=self.ctx.new_page()
        p.expose_function('serverIsHolding',lambda op:op in self.held)
        p.on('pageerror',lambda exc:self.errors.append(str(exc)))
        p.on('download',lambda d:self.downloads.append(d.suggested_filename))
        p.set_default_timeout(10000)
        p.goto(opts.base+'/?space=personal&style='+self.theme,wait_until='domcontentloaded',timeout=35000)
        c=p.locator('#workspace-calendar')
        if not loading:
            expect(c.locator('[data-calendar-quick-add]')).to_be_enabled(timeout=25000)
            if set_day:
                p.clock.set_fixed_time(datetime.fromisoformat(STAMP))
                c.get_by_label('快速新增标题').focus()
                button(c,'今天').click()
                expect(c.locator('h3 time')).to_have_attribute('datetime',DAY)
            expect(c).to_contain_text(OLD)
        return p,c

    def capture(self,p,suffix):
        assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
        p.screenshot(path=opts.out/(self.name+'-'+suffix+'.png'),animations='disabled')

    def close(self):
        for p in self.ctx.pages:
            assert all(x=='changed' for x in p.evaluate('window.pulses'))
        self.ctx.close()
        assert not self.errors,self.errors


def announce(page):
    page.evaluate("""()=>{const c=new BroadcastChannel('hub:calendar');c.postMessage('changed');c.close()}""")


def switch_user(ws,p):
    ws.owner=B
    ws.revision=1
    ws.rows=[plan(100,'乙的日程')]
    p.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(p.locator('.hub-account-label')).to_have_text(B)


def two_tabs(ws):
    # Playwright's clock is context-wide. Fix it after both server-rendered pages hydrate.
    p,a=ws.open(set_day=False)
    q,b=ws.open()
    new=a.get_by_label('快速新增标题')
    new.focus()
    button(a,'今天').click()
    draft=b.get_by_label('快速新增标题')
    draft.fill('明天 14:00–15:00 还没提交的草稿')
    button(b,'找空档').click()
    dlg=q.get_by_role('dialog',name='找空档')
    expect(button(dlg,'1月4日 10:00–11:00')).to_be_visible()
    new.fill('今天 10:00–11:00 第二场')
    button(a,'确认添加').click()
    expect(button(dlg,'1月4日 11:00–12:00')).to_be_visible()
    expect(button(dlg,'1月4日 10:00–11:00')).to_have_count(0)
    assert p.evaluate('window.pulses')==['changed']
    assert ws.checks==[(A,7)]
    ws.capture(q,'other-tab')
    q.keyboard.press('Escape')
    expect(draft).to_have_value('明天 14:00–15:00 还没提交的草稿')
    button(b,'取消').click()
    button(b,'改期或编辑 '+OLD).click()
    editing=b.locator('[data-calendar-quick-add]')
    editing.fill('原标签在编')
    button(a,'改期或编辑 '+OLD).click()
    a.locator('[data-calendar-quick-add]').fill('先保存的版本')
    a.get_by_label('备注').fill('另一标签里的备注')
    button(a,'保存').click()
    expect(b).to_contain_text('结束编辑后将核对日历')
    expect(editing).to_have_value('原标签在编')
    assert len(ws.checks)==1
    button(b,'保存').click()
    expect(button(b,'重新载入云端')).to_be_enabled()
    expect(b.get_by_role('alert')).to_be_focused()
    assert b.get_by_role('alert').bounding_box()['y']>=93
    versions=b.locator('dl[aria-label="冲突内容"]')
    expect(versions).to_contain_text('先保存的版本')
    expect(versions).to_contain_text('原标签在编')
    note=versions.get_by_text('另一标签里的备注')
    expect(note).to_be_hidden()
    versions.locator('summary').click()
    expect(note).to_be_visible()
    versions.scroll_into_view_if_needed()
    ws.capture(q,'conflict')
    assert ws.writes[-1]['expectedRevision']==8
    button(b,'重新载入云端').click()
    expect(b).to_contain_text('先保存的版本')
    expect(b).to_contain_text('日历已是最新')
    assert ws.checks==[(A,7),(A,9)] and ws.revision==9
    button(b,'历史总览').click()
    button(b,'核对云端').click()
    expect(button(b,'核对云端')).to_be_enabled()
    assert ws.checks[-1]==(A,9) and len(ws.checks)==3
    ws.close()


def reconnect(ws):
    ws.disconnected=True
    p,c=ws.open()
    button(c,'改期或编辑 '+OLD).click()
    entry=c.locator('[data-calendar-quick-add]')
    entry.fill('保留我的编辑')
    ws.disconnected=False
    ws.rows=[]
    ws.revision+=1
    with p.expect_response('**'+STATE):
        button(p,'重新连接').click()
    expect(c).to_contain_text('原条目已改期或删除')
    expect(entry).to_have_value('保留我的编辑')
    button(c,'保存').click()
    expect(c.locator('dl')).to_contain_text('重新应用会恢复它')
    assert ws.writes[-1]['expectedRevision']==7
    ws.capture(p,'missing')
    button(c,'重新载入云端').click()
    expect(entry).to_have_value('')
    assert not ws.rows
    ws.close()


def many(ws):
    for n in range(1,1201):
        day=(datetime.fromisoformat(DAY)+timedelta(days=n)).date().isoformat()
        row=plan(n,f'条目 {n:04}',day)
        if n==1200:
            row['note']='尾部关键字'
        ws.rows.append(row)
    p,c=ws.open()
    button(c,'历史总览').click()
    history=p.locator('#calendar-history')
    rows=history.locator('ul li')
    expect(rows).to_have_count(40)
    expect(history).to_contain_text('1–40 / 1201 项')
    button(history,'历史下一页').click()
    expect(history).to_contain_text('41–80 / 1201 项')
    assert abs(button(history,'核对云端').bounding_box()['y']-button(history,'历史下一页').bounding_box()['y'])<5
    expect(rows.first).to_contain_text('条目 0040')
    history.scroll_into_view_if_needed()
    ws.capture(p,'history')
    history.get_by_label('搜索日历').fill('尾部关键字')
    expect(rows).to_have_count(1)
    expect(rows.first).to_contain_text('条目 1200')
    rows.first.get_by_role('button').click()
    expect(c).to_contain_text('条目 1200')
    button(p.locator('.hub-footer'),'管理文件与存档').click()
    panel=p.locator('.hub-data-content')
    files=panel.locator('.hub-file-row')
    expect(files).to_have_count(200)
    search=panel.get_by_role('textbox',name='按文件名搜索')
    p.evaluate('window.dateFormats=0')
    search.press_sequentially('200')
    assert p.evaluate('window.dateFormats')==0
    search.fill('')
    button(panel,'选前 50 份').click()
    expect(files.locator('input:checked')).to_have_count(50)
    assert not ws.reads
    ws.capture(p,'batch')
    files.first.get_by_role('checkbox').uncheck()
    search.fill('200')
    search.press('Enter')
    expect(files).to_have_count(1)
    button(panel,'全选已显示').click()
    expect(panel).to_contain_text('含其他结果 49 份')
    with p.expect_download() as archive:
        button(panel,'下载 ZIP').click()
    with ZipFile(archive.value.path()) as z:
        assert z.testzip() is None
        ids=[*range(1,50),200]
        assert ws.reads==ids
        assert z.namelist()==[file(i)['name'] for i in ids]
        assert [int.from_bytes(z.read(n),'big') for n in z.namelist()]==ids
    ws.close()

def failure_paths(ws):
    ws.faults['read']='hold'
    p,c=ws.open(loading=True)
    expect(c).to_contain_text('读取日历超时',timeout=30000)
    assert 20000 in p.evaluate('window.timers')
    ws.held.pop('read').abort()
    button(c,'重新读取日历').click()
    entry=c.get_by_label('快速新增标题')
    expect(entry).to_be_enabled()
    expect(c).to_contain_text(OLD)
    ws.faults['ack']='hold'
    entry.fill('核对丢失回执')
    entry.press('Enter')
    expect(c).to_contain_text('等待保存回执超时',timeout=30000)
    expect(entry).to_have_value('核对丢失回执')
    assert len(ws.writes)==1 and ws.revision==8
    ws.held.pop('ack').abort()
    button(c,'重试').click()
    expect(entry).to_have_value('')
    expect(c).to_contain_text('已核对云端记录')
    assert ws.writes[0]==ws.writes[1] and ws.revision==8 and len(ws.rows)==2
    ws.faults['ack']=503
    entry.fill('此项会在外部修改')
    entry.press('Enter')
    expect(button(c,'重试')).to_be_enabled()
    ws.rows[-1]['title']='来自另一页的编辑'
    ws.revision+=1
    button(c,'重试').click()
    expect(button(c,'重新载入云端')).to_be_enabled()
    expect(entry).to_have_value('此项会在外部修改')
    button(c,'重新载入云端').click()
    expect(c).to_contain_text('来自另一页的编辑')
    assert ws.writes[-1]==ws.writes[-2]
    entry.fill('明天 10:00–11:00 临时草稿')
    button(c,'找空档').click()
    dlg=p.get_by_role('dialog',name='找空档')
    ws.faults['check']=503
    announce(p)
    expect(dlg).to_contain_text('未能核对最新安排')
    expect(dlg.locator('textarea')).to_have_count(0)
    assert not dlg.get_by_role('button',name='复制邀请').count()
    ws.capture(p,'verify-unavailable')
    button(dlg,'重新核对').click()
    expect(dlg.get_by_label('邀请文字')).to_be_visible()
    p.keyboard.press('Escape')
    for fault,label in [('old','未能核对'),('hold','核对超时')]:
        ws.faults['check']=fault
        announce(p)
        expect(c).to_contain_text(label,timeout=30000)
        expect(entry).to_have_value('明天 10:00–11:00 临时草稿')
        if fault=='hold':
            ws.held.pop('check').abort()
        button(c,'重新核对').click()
        expect(c).to_contain_text('日历已是最新')
        expect(button(c,'重新核对')).to_have_count(0)
    ws.faults['check']='hold'
    with p.expect_request('**'+CAL):
        announce(p)
    p.wait_for_function("window.serverIsHolding('check')")
    stale=ws.state()
    switch_user(ws,p)
    expect(c).to_contain_text('乙的日程')
    ws.held.pop('check').fulfill(json=stale)
    expect(entry).to_have_value('')
    expect(c).not_to_contain_text(OLD)
    entry.fill('乙的草稿')
    ws.faults['check']=401
    announce(p)
    expect(c).to_contain_text('登录状态已变更')
    expect(c).not_to_contain_text('乙的日程')
    expect(entry).to_have_value('')
    assert ws.checks[-1]==(B,1) and len(ws.writes)==4
    ws.close()


def file_interruptions(ws):
    p,_=ws.open()
    ws.faults['list']='hold'
    button(p.locator('.hub-footer'),'管理文件与存档').click()
    panel=p.locator('.hub-data-content')
    rows=panel.locator('.hub-file-row')
    expect(panel).to_contain_text('读取文件列表超时',timeout=30000)
    ws.held.pop('list').abort()
    button(panel,'重试').click()
    expect(rows).to_have_count(200)
    get=button(rows.first,'下载文稿000.txt')
    ws.faults['piece']='short'
    get.click()
    expect(rows.first).to_contain_text('大小与清单不符')
    ws.faults['piece']='hold'
    get.click()
    expect(rows.first).to_contain_text('读取文件超时',timeout=100000)
    assert 90000 in p.evaluate('window.timers')
    ws.held.pop('piece').abort()
    assert not ws.downloads
    with p.expect_download() as ok:
        get.click()
    assert ok.value.path().read_bytes()==b'\0'*4
    rows.first.get_by_role('checkbox').check()
    ws.faults['piece']='hold'
    button(panel,'下载 ZIP').click()
    expect(panel).to_contain_text('读取文件超时',timeout=100000)
    ws.held.pop('piece').abort()
    expect(rows.first.get_by_role('checkbox')).to_be_checked()
    assert len(ws.downloads)==1
    with p.expect_download() as done:
        button(panel,'下载 ZIP').click()
    with ZipFile(done.value.path()) as z:
        assert z.read('文稿000.txt')==b'\0'*4
    for fault,notice in [('hold','等待上传回执超时'),('html','未能确认文件已保存')]:
        ws.faults['upload']=fault
        with p.expect_file_chooser() as field:
            button(panel,'上传文件').click()
        field.value.set_files(dict(name='合成文件.txt',mimeType='text/plain',buffer=b'test'))
        expect(panel).to_contain_text(notice,timeout=100000)
        if fault=='hold':
            ws.held.pop('upload').abort()
    assert ws.uploads==2
    ws.capture(p,'upload')
    ws.faults['piece']='hold'
    with p.expect_request('**/api/hub/files/f0'):
        get.click()
    p.wait_for_function("window.serverIsHolding('piece')")
    switch_user(ws,p)
    ws.held.pop('piece').fulfill(content_type='application/octet-stream',body=b'0000')
    expect(panel.get_by_role('button',name='下载 ZIP')).to_have_count(0)
    expect(rows).to_have_count(200)
    assert len(ws.downloads)==2
    ws.close()


if __name__=='__main__':
    parser=ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:49421')
    parser.add_argument('--out',type=Path,default=Path('outputs/v9/personal/api/browser'))
    parser.add_argument('--native',action='store_true',help='Use actual request time limits for timeout scenarios')
    parser.add_argument('--themes',nargs='+',default=THEMES,choices=THEMES)
    parser.add_argument('--widths',nargs='+',type=int,default=(320,1440),choices=(320,375,390,1440))
    cases={'tabs':two_tabs,'reconnect':reconnect,'many':many,'fault':failure_paths,'files':file_interruptions}
    parser.add_argument('--cases',nargs='+',default=cases,choices=cases)
    opts=parser.parse_args()
    assert urlsplit(opts.base).hostname in ('localhost','127.0.0.1')
    opts.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        chrome=pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        for theme in opts.themes:
            for width in opts.widths:
                for name in opts.cases:
                    desk=Desk(chrome,theme,width,name in ('fault','files'))
                    cases[name](desk)
                    print('PASS',theme,width,name,flush=True)
        chrome.close()
