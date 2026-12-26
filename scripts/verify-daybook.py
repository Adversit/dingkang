"""Local Chrome checks for the personal calendar. No hub API traffic leaves these contexts."""
import argparse
import json
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


BASE = 'http://127.0.0.1:5173'
OUT = Path('outputs/v8/tools/daybook')
THEMES = ['classic', 'night-harbor', 'kinetic', 'cozy']
SIZES = {320:680, 375:812, 390:844, 812:375, 1280:844}
LOCAL_DAY = datetime.now(timezone(timedelta(hours=8))).date()
DAY = LOCAL_DAY.isoformat()
STAMP = DAY+'T06:00:00Z'
TITLE = '把采访提纲发给编辑'
SPOKEN = '明天上午开会，下午写周报；后天跑步'
BATCH = '2026-12-31 确认版式；2027-01-01 下午校稿；2027-01-02 发给编辑'
STATE = '/api/hub/state/hub-workspace-calendar'


def button(root, name):
    return root.get_by_role('button', name=name, exact=True)


def initial():
    return {'id':'plan-fixture', 'date':DAY, 'title':TITLE, 'note':'带上上周的采访问题',
            'createdAt':STAMP, 'updatedAt':STAMP, 'status':'in_progress'}


class Calendar:
    """Exercise the browser against the owner-scoped calendar contract."""

    def __init__(self, browser, theme='classic', width=390, signed=True, empty=False,
                 faults=(), read_error=False, disconnected=False, login=None):
        self.login=login
        self.owner = 'reader-A' if signed else None
        self.items = [] if empty or not signed else [initial()]
        self.revision = 3
        self.errors = []
        self.calls = []
        self.patches = []
        self.faults = list(faults)
        self.read_error = read_error
        self.disconnected = disconnected
        self.deferred = None
        self.width = width
        self.label = ('member' if signed else 'guest')+'-'+theme+'-'+str(width)
        self.context = browser.new_context(viewport={'width':width,'height':SIZES[width]}, locale='zh-CN',
            has_touch=width<900, is_mobile=width<900, reduced_motion='reduce', service_workers='block', accept_downloads=True)
        self.context.route('**/*', self.request)
        self.page = self.context.new_page()
        self.page.on('pageerror', lambda error:self.errors.append(str(error)[:200]))
        self.page.set_default_timeout(9000)
        self.page.goto(BASE+'/?space=personal&style='+theme, wait_until='domcontentloaded')
        self.cal = self.page.locator('#workspace-calendar')
        self.entry = self.cal.locator('[data-calendar-quick-add]')
        expect(self.entry).to_be_enabled(timeout=20000)
        expect(self.entry).to_have_attribute('aria-label','快速新增标题' if signed else '试填日程')
        expect(self.page.locator('.hub-shell')).to_have_attribute('data-theme',theme)
        self.page.evaluate('document.fonts.ready')

    def state(self):
        by_month = {}
        for row in self.items:
            bucket = by_month.setdefault('month:'+row['date'][:7], {'plans':[], 'records':[]})
            bucket['plans' if 'status' in row else 'records'].append(row)
        values = {key:json.dumps(value, ensure_ascii=False) for key,value in by_month.items()}
        return {'revision':self.revision,'values':{'schemaVersion':'1', **values},'updatedAt':STAMP}

    def request(self, route):
        req = route.request
        url = urlsplit(req.url)
        path = url.path
        if url.netloc==urlsplit(BASE).netloc:
            if req.method=='GET' and not path.startswith('/api/'):
                route.continue_()
                return
            self.calls.append((req.method,path))
            if req.method=='GET':
                if path=='/api/hub/session':
                    headers={'X-Workspace-Login':self.login} if self.login else {}
                    route.fulfill(json={'authenticated':bool(self.owner),'userId':self.owner},headers=headers)
                    return
                if path=='/api/hub/health':
                    route.fulfill(json={'ok':not self.disconnected})
                    return
                if path=='/api/hub/recommend':
                    route.fulfill(json={'enabled':False})
                    return
                if path=='/api/hub/state/hub-preferences':
                    route.fulfill(json={'revision':0,'values':{},'updatedAt':None})
                    return
                if path==STATE and self.owner and req.headers.get('x-hub-user-id')==self.owner:
                    if self.read_error:
                        route.fulfill(status=503,json={'error':'暂时无法读取日历'})
                    else:
                        route.fulfill(json=self.state())
                    return
            if req.method=='PUT' and path=='/api/hub/state/hub-preferences' and self.owner:
                data = req.post_data_json
                assert not any(term in req.post_data for term in ['写周报','private-note','校稿'])
                route.fulfill(json={'values':data['values'],'revision':data['expectedRevision']+1})
                return
            if req.method=='PATCH' and path=='/api/hub/calendar' and self.owner and req.headers.get('x-hub-user-id')==self.owner:
                self.write(route)
                return
        self.errors.append((req.method,path))
        route.abort()

    def write(self, route):
        request = route.request.post_data_json
        self.patches.append(request)
        assert set(request)=={'expectedRevision','operation'}
        mode=self.faults.pop(0) if self.faults else 'ok'
        if mode=='conflict':
            self.revision+=2
        if request['expectedRevision']!=self.revision:
            route.fulfill(status=409,json={'current':self.state()})
            return
        if mode=='offline':
            route.fulfill(status=503,json={'error':'连接暂时中断'})
            return
        if mode=='switched':
            route.fulfill(status=401,json={'error':'登录状态已变更'})
            return
        if mode=='incomplete':
            route.fulfill(json={**self.state(),'revision':self.revision+1})
            return
        op=request['operation']
        if op['type']=='create-plans':
            entries=op['input']
            assert 2<=len(entries)<=12 and len({row['id'] for row in entries})==len(entries)
            assert all(set(row)=={'id','title','date'} and row['title'].strip() for row in entries)
            assert not ({it['id'] for it in self.items} & {row['id'] for row in entries})
            self.items.extend(dict(createdAt=STAMP,updatedAt=STAMP,status='todo',note='',**row) for row in entries)
            self.revision+=1
        elif op['type'].startswith('delete-'):
            self.items=[item for item in self.items if item['id']!=op['id']]
            self.revision+=1
        else:
            row=op['input']
            assert row.keys() <= {'date','title','note','status','id','sourceDate'}
            assert bool(row.get('status'))==(op['type']=='upsert-plan')
            assert row['id'] and row['title'].strip()
            row={k:v for k,v in row.items() if k!='sourceDate'}
            old=next((it for it in self.items if it['id']==row['id']),None)
            if not old or any(old.get(key)!=val for key,val in row.items()):
                self.items=[it for it in self.items if it['id']!=row['id']]
                self.items.append({'createdAt':STAMP,'updatedAt':STAMP,**row})
                self.revision+=1
        if mode=='lost':
            route.fulfill(status=503,json={'error':'保存回执未送达'})
        elif mode=='hold':
            self.deferred=(route,self.state())
        else:
            route.fulfill(json=self.state())

    def capture(self, suffix=''):
        width=self.page.evaluate('document.documentElement.scrollWidth')
        assert width<=self.width+1,(self.label,'overflow',width)
        tiny=self.cal.evaluate("""root=>[...root.querySelectorAll('*')].filter(e=>e.getClientRects().length &&
          parseFloat(getComputedStyle(e).fontSize)<14 && [...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim()))
          .map(e=>e.textContent.slice(0,25))""")
        assert not tiny,(self.label,tiny)
        self.page.screenshot(path=OUT/(self.label+suffix+'.png'),animations='disabled')

    def revisions(self):
        return [r['expectedRevision'] for r in self.patches]

    def guard(self):
        return self.page.evaluate("!window.dispatchEvent(new Event('beforeunload',{cancelable:true}))")

    def close(self):
        assert not self.errors,self.errors
        self.context.close()


def layout(browser, theme, width, signed):
    s=Calendar(browser,theme,width,signed)
    p,cal,entry=s.page,s.cal,s.entry
    if signed:
        expect(cal).to_contain_text(TITLE)
    box=entry.bounding_box()
    assert 0<=box['y'] and box['y']+box['height']<=SIZES[width],(s.label,box)
    s.capture()
    if signed:
        entry.fill(SPOKEN)
        entry.press('Enter')
    elif width<900:
        button(cal,'填入示例').tap()
    else:
        button(cal,'填入示例').click()
    expect(cal).to_contain_text('已选 3 / 3 项')
    assert s.guard()
    cal.evaluate('el=>el.scrollIntoView({block:"start"})')
    s.capture('-preview')
    button(cal,'修改第2项').click()
    button(cal,'查看原文').click()
    assert entry.evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)')==('下午写周报' if signed else '09:40–10:10 拍摄')
    button(cal,'收起').click()
    cal.get_by_label('选择第2项').uncheck()
    expect(cal).to_contain_text('已选 2 / 3 项')
    with p.expect_download() as download:
        button(cal,'下载日历').click()
    file=download.value
    text=file.path().read_bytes().decode('utf8')
    assert file.suggested_filename.endswith('.ics')
    assert text.count('BEGIN:VEVENT\r\n')==2 and '下午写周报' not in text and '拍摄' not in text
    if signed:
        assert '上午开会' in text and '跑步' in text
        assert 'DTSTART;VALUE=DATE:'+(LOCAL_DAY+timedelta(days=1)).strftime('%Y%m%d') in text
    else:
        assert '产品评审' in text and '交稿' in text
        assert 'DTSTART:'+(LOCAL_DAY+timedelta(days=1)).strftime('%Y%m%d')+'T010000Z' in text
    assert 'DTSTART;VALUE=DATE:'+(LOCAL_DAY+timedelta(days=2)).strftime('%Y%m%d') in text
    assert not any(sensitive in text for sensitive in ['reader-A',TITLE,'VALARM'])
    assert s.guard()==signed
    button(cal,'取消').click()
    expect(entry).to_have_value('')
    assert not s.guard()
    date=cal.locator('[aria-current=date]:visible').first
    date.press('ArrowRight')
    tomorrow=(LOCAL_DAY+timedelta(days=1)).isoformat()
    expect(cal.locator('[data-date="'+tomorrow+'"]:visible').first).to_have_attribute('aria-pressed','true')
    button(cal,'今天').click()
    if button(cal,'展开月历').is_visible():
        button(cal,'展开月历').click()
    days=cal.locator('#calendar-days button[data-date]')
    expect(days).to_have_count(42)
    button(cal,'下一月').click()
    button(cal,'上一月').click()
    expect(cal.locator('#calendar-days [aria-current=date]')).to_be_visible()
    assert not s.patches
    if not signed:
        assert ('GET',STATE) not in s.calls
        assert not any(method!='GET' for method,_ in s.calls)
    s.close()
    print('PASS',s.label,'input',round(box['y']),round(box['height']),flush=True)


def flow(browser):
    s=Calendar(browser,'cozy',390,True)
    p,cal,entry=s.page,s.cal,s.entry
    expect(cal).to_contain_text(TITLE)
    entry.fill('明天或后天交稿')
    entry.press('Enter')
    expect(button(cal,'确认添加')).to_have_count(0)
    expect(cal).to_contain_text('请写一个明确的日期')
    entry.fill('明天送审，周末出差，后天寄出')
    expect(cal).to_contain_text('修改或取消勾选')
    cal.get_by_label('选择第2项').uncheck()
    expect(button(cal,'确认添加 2 项')).to_be_enabled()
    assert not s.patches
    entry.fill('今天'+TITLE+'；后天访谈；后天访谈')
    expect(cal).to_contain_text('已选 1 / 3 项')
    expect(cal).to_contain_text('当天已有')
    expect(cal).to_contain_text('清单中已出现')
    cal.get_by_label('选择第3项').check()
    expect(cal).to_contain_text('已选 2 / 3 项')
    entry.fill(BATCH)
    entry.press('Enter')
    expect(cal).to_contain_text('已选 3 / 3 项')
    assert not s.patches
    button(cal,'确认添加 3 项').click()
    expect(cal).to_contain_text('已保存 3 项计划')
    expect(entry).to_have_value('')
    assert s.revisions()==[3] and s.revision==4
    assert len(set(r['id'] for r in s.patches[0]['operation']['input']))==3
    assert [(r['date'],r['title']) for r in s.items[1:]]==[
        ('2026-12-31','确认版式'),('2027-01-01','下午校稿'),('2027-01-02','发给编辑')]
    assert not s.guard()
    button(cal,'今天').click()
    button(cal,'将 '+TITLE+' 标为已完成').click()
    expect(cal).to_contain_text('已完成 1 / 1')
    expect(button(cal,'将 '+TITLE+' 标为待办')).to_be_enabled()
    assert s.patches[-1]['operation']['input']['status']=='done'
    with p.expect_download() as download:
        button(cal,'下载当天计划').click()
    day=download.value.path().read_text('utf8')
    assert '采访提纲' in day and '上周的采访' not in day and '校稿' not in day
    button(cal,'历史总览').click()
    button(cal,'已完成').click()
    cal.get_by_label('搜索日历').fill('上周的采访')
    history=cal.locator('#calendar-history')
    expect(history.locator('li')).to_have_count(1)
    history.locator('li button').click()
    expect(history).to_have_count(0)
    button(cal,'改期或编辑 '+TITLE).click()
    cal.get_by_label('日期',exact=True).fill('2027-02-08')
    cal.get_by_role('combobox',name='状态',exact=True).select_option('in_progress')
    expect(cal.get_by_role('textbox',name='备注',exact=True)).to_have_value('带上上周的采访问题')
    button(cal,'保存').click()
    expect(cal.locator('h3 time[datetime="2027-02-08"]')).to_be_visible()
    updated=s.patches[-1]['operation']['input']
    assert updated['sourceDate']==DAY and updated['date']=='2027-02-08' and updated['id']=='plan-fixture'
    assert updated['note']=='带上上周的采访问题'
    p.once('dialog',lambda dialog:dialog.dismiss())
    button(cal,'删除 '+TITLE).click()
    assert len(s.patches)==3
    p.once('dialog',lambda dialog:dialog.accept())
    button(cal,'删除 '+TITLE).click()
    expect(button(cal,'删除 '+TITLE)).to_have_count(0)
    assert s.patches[-1]['operation']['type']=='delete-plan'
    button(cal,'记录').click()
    entry.fill('采访手记')
    button(cal,'日期与备注').click()
    cal.get_by_role('textbox',name='备注',exact=True).fill('private-note')
    button(cal,'添加').click()
    expect(cal).to_contain_text('工作记录')
    assert s.patches[-1]['operation']['type']=='upsert-record'
    assert s.patches[-1]['operation']['input']['note']=='private-note'
    entry.fill('明天下午三点交稿')
    button(cal,'手动填写').click()
    expect(entry).to_have_value('下午三点交稿')
    cal.get_by_label('日期',exact=True).fill('2027-03-02')
    cal.get_by_role('textbox',name='备注',exact=True).fill('补齐署名')
    cal.get_by_role('combobox',name='状态',exact=True).select_option('in_progress')
    button(cal,'收起选项').click()
    entry.press('Enter')
    expect(cal).to_contain_text('下午三点交稿')
    op=s.patches[-1]['operation']['input']
    assert (op['date'],op['note'],op['status'])==('2027-03-02','补齐署名','in_progress')
    entry.fill('开会')
    entry.evaluate("""e=>e.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,isComposing:true}))""")
    assert len(s.patches)==6
    entry.press('Enter')
    expect(entry).to_have_value('')
    assert s.revisions()==list(range(3,10)),s.revisions()
    button(cal,'历史总览').click()
    button(cal,'工作记录').click()
    cal.get_by_label('搜索日历').fill('private-note')
    cal.locator('#calendar-history li button').click()
    button(cal,'改期或编辑 采访手记').click()
    cal.get_by_label('日期',exact=True).fill('2027-09-15')
    cal.get_by_role('textbox',name='标题',exact=True).fill('口述采访')
    button(cal,'保存').click()
    expect(cal.locator('h3 time[datetime="2027-09-15"]')).to_be_visible()
    assert s.revisions()==list(range(3,11))
    assert s.patches[4]['operation']['input']['id']==s.patches[-1]['operation']['input']['id']
    assert s.patches[-1]['operation']['input']['note']=='private-note'
    assert len([x for x in s.items if 'status' not in x])==1
    s.close()
    print('PASS spoken/manual/records/review/edits',flush=True)


def interruptions(browser):
    for fault in ['offline','conflict','lost','incomplete']:
        s=Calendar(browser,'classic',390,True,empty=True,faults=[fault])
        cal,entry=s.cal,s.entry
        entry.fill(BATCH)
        button(cal,'确认添加 3 项').click()
        expect(cal).to_contain_text('待核对 3 项计划')
        assert s.guard() and s.revisions()==[3]
        assert len(s.items)==(3 if fault=='lost' else 0)
        s.capture('-'+fault)
        if fault=='conflict':
            button(cal,'在最新版上重新应用本次修改').click()
        else:
            if fault=='incomplete':
                expect(cal).to_contain_text('回执与本次安排不一致')
            button(cal,'重试').click()
        expect(cal).to_contain_text('已保存 3 项计划')
        assert s.revisions()==([3,5] if fault=='conflict' else [3,3]),s.revisions()
        assert s.patches[0]['operation']==s.patches[1]['operation']
        assert s.revision==(6 if fault=='conflict' else 4)
        assert len(s.items)==3 and not s.guard()
        s.close()
        print('PASS whole-batch',fault,flush=True)

    s=Calendar(browser,'night-harbor',320,True,empty=True,faults=['conflict'])
    s.entry.fill(BATCH)
    button(s.cal,'修改第2项').click()
    s.cal.get_by_label('事项',exact=True).fill('校稿修订')
    button(s.cal,'确认添加 3 项').click()
    button(s.cal,'载入云端，重新核对清单').click()
    expect(s.cal).to_contain_text('已选 3 / 3 项')
    expect(s.cal).to_contain_text('校稿修订')
    assert BATCH==s.entry.input_value()
    s.cal.get_by_label('选择第1项').uncheck()
    button(s.cal,'确认添加 2 项').click()
    expect(s.entry).to_have_value('')
    assert len(s.items)==2 and s.revisions()==[3,5]
    assert s.items[0]['title']=='校稿修订'
    assert s.patches[0]['operation']['input'][0]['id']!=s.items[0]['id']
    s.close()
    print('PASS review conflict and change selection without losing edited rows',flush=True)

    s=Calendar(browser,'classic',390,True,empty=True,faults=['lost'])
    s.entry.fill(BATCH)
    button(s.cal,'确认添加 3 项').click()
    button(s.cal,'核对云端与清单').click()
    expect(s.cal).to_contain_text('已保存 3 项计划')
    expect(s.entry).to_have_value('')
    assert s.revisions()==[3] and not s.guard()
    assert [item['title'] for item in s.items]==['确认版式','下午校稿','发给编辑']
    s.close()
    print('PASS reconcile all committed IDs before editing a batch with a lost reply',flush=True)

    s=Calendar(browser,'kinetic',390,True,empty=True,faults=['lost'])
    s.entry.fill(BATCH)
    button(s.cal,'确认添加 3 项').click()
    expect(button(s.cal,'重试')).to_be_visible()
    assert len(s.items)==3
    s.items[1]['date']='2027-01-12'
    s.revision+=1
    button(s.cal,'重试').click()
    expect(s.cal).to_contain_text('部分计划已在别处改动')
    expect(button(s.cal,'在最新版上重新应用本次修改')).to_have_count(0)
    button(s.cal,'载入云端，重新核对清单').click()
    expect(s.cal).to_contain_text('已选 0 / 3 项')
    expect(s.entry).to_have_value(BATCH)
    assert s.guard() and s.revisions()==[3,3] and len(s.items)==3
    assert s.items[1]['date']=='2027-01-12'
    button(s.cal,'取消').click()
    s.close()
    print('PASS refuse to overwrite a plan moved after an unacknowledged batch',flush=True)

    s=Calendar(browser,'cozy',375,True,empty=True,faults=['offline'])
    s.entry.fill(BATCH)
    button(s.cal,'确认添加 3 项').click()
    expect(button(s.cal,'重试')).to_be_visible()
    s.read_error=True
    button(s.cal,'核对云端与清单').click()
    expect(s.cal).to_contain_text('暂时无法读取日历')
    assert s.revisions()==[3] and s.guard()
    s.read_error=False
    button(s.cal,'重新读取日历').click()
    expect(button(s.cal,'重试')).to_be_enabled()
    button(s.cal,'重试').click()
    expect(s.entry).to_have_value('')
    assert s.revisions()==[3,3] and len(s.items)==3
    assert s.patches[0]==s.patches[1]
    s.close()
    print('PASS resume original batch after both write and read fail',flush=True)

    s=Calendar(browser,'classic',320,True,empty=True,faults=['offline'])
    s.entry.fill(BATCH)
    button(s.cal,'确认添加 3 项').click()
    expect(button(s.cal,'重试')).to_be_visible()
    s.read_error=True
    button(s.cal,'核对云端与清单').click()
    expect(s.cal).to_contain_text('暂时无法读取日历')
    stop=button(s.cal,'停止排期')
    expect(stop).to_be_enabled()
    with s.page.expect_download() as download:
        button(s.cal,'下载本次清单').click()
    file=download.value.path().read_text('utf8')
    assert file.count('BEGIN:VEVENT')==3 and '确认版式' in file
    s.page.once('dialog',lambda dialog:dialog.dismiss())
    stop.click()
    assert s.guard() and s.revisions()==[3]
    s.page.once('dialog',lambda dialog:dialog.accept())
    stop.click()
    expect(s.entry).to_have_value('')
    assert not s.guard()
    s.entry.fill('后天拍摄')
    expect(button(s.cal,'确认添加')).to_be_disabled()
    expect(button(s.cal,'下载日历')).to_be_enabled()
    button(s.cal,'取消').click()
    s.read_error=False
    button(s.cal,'重新读取日历').click()
    expect(s.cal).to_contain_text('当天没有安排')
    assert s.revisions()==[3] and not s.items
    s.close()
    print('PASS export, decline or stop a failed batch without sending a delete',flush=True)

    s=Calendar(browser,'classic',390,True,faults=['switched'])
    s.entry.fill(BATCH)
    button(s.cal,'确认添加 3 项').click()
    expect(s.cal).to_contain_text('登录状态已变更')
    expect(s.entry).to_have_value('')
    assert all(term not in s.cal.inner_text() for term in [TITLE,'确认版式','下午校稿'])
    assert not s.guard() and s.revisions()==[3]
    s.close()
    print('PASS clear prior account data and draft after 401',flush=True)

    s=Calendar(browser,'kinetic',375,True,empty=True,faults=['offline','conflict'])
    s.entry.fill('备课')
    s.entry.press('Enter')
    expect(button(s.cal,'重试')).to_be_enabled()
    s.entry.fill('新备课内容')
    expect(button(s.cal,'重试')).to_have_count(0)
    s.entry.press('Enter')
    button(s.cal,'在最新版上重新应用本次修改').click()
    expect(s.entry).to_have_value('')
    assert s.revisions()==[3,3,5]
    assert s.items[0]['title']=='新备课内容'
    s.close()
    print('PASS stale retry guard',flush=True)

    s=Calendar(browser,'cozy',390,True,empty=True,faults=['incomplete'])
    s.entry.fill('试排回执校验')
    s.entry.press('Enter')
    expect(s.cal).to_contain_text('回执与本次安排不一致')
    expect(s.entry).to_have_value('试排回执校验')
    button(s.cal,'重试').click()
    expect(s.entry).to_have_value('')
    assert s.patches[0]==s.patches[1] and len(s.items)==1
    s.close()
    print('PASS invalid single-item receipt cannot silently discard a draft',flush=True)


def boundaries(browser):
    for login,name in [(None,'登录工作空间'),('owner','站主登录'),('chatgpt','使用 ChatGPT 登录')]:
        s=Calendar(browser,'cozy',320,False,login=login)
        label=button(s.cal,name)
        expect(label).to_be_visible()
        assert label.evaluate('e=>e.scrollWidth<=e.clientWidth')
        s.capture('-login-'+(login or 'default'))
        assert ('GET',STATE) not in s.calls and not s.patches
        s.close()
        print('PASS login label',name,flush=True)

    s=Calendar(browser,'classic',390,True,read_error=True)
    expect(s.cal).to_contain_text('暂时无法读取日历')
    s.entry.fill('明天开会')
    expect(button(s.cal,'确认添加')).to_be_disabled()
    s.entry.press('Enter')
    assert not s.patches
    s.read_error=False
    button(s.cal,'重新读取日历').click()
    expect(button(s.cal,'确认添加')).to_be_enabled()
    expect(s.cal).to_contain_text(TITLE)
    assert '明天开会' in s.entry.input_value()
    s.close()
    print('PASS unavailable/reload',flush=True)

    for signed in [False,True]:
        s=Calendar(browser,'classic',390,signed,empty=True)
        s.entry.fill(SPOKEN)
        s.cal.get_by_label('选择第2项').uncheck()
        for i,theme in enumerate(THEMES):
            s.page.get_by_role('radio').nth(i).click()
            expect(s.page.locator('.hub-shell')).to_have_attribute('data-theme',theme)
            expect(s.entry).to_have_value(SPOKEN)
            expect(s.cal).to_contain_text('已选 2 / 3 项')
        search=s.page.get_by_role('searchbox')
        search.fill('晚灯')
        expect(s.cal).to_have_count(0)
        search.fill('')
        expect(s.entry).to_have_value(SPOKEN)
        expect(s.cal).to_contain_text('已选 2 / 3 项')
        s.page.locator('.hub-topnav [data-space=portfolio]').click()
        expect(s.cal).to_have_count(0)
        assert s.guard()
        s.page.go_back(wait_until='domcontentloaded')
        expect(s.entry).to_have_value(SPOKEN)
        expect(s.cal).to_contain_text('已选 2 / 3 项')
        assert s.guard()
        assert not s.patches
        assert '写周报' not in s.page.url
        assert not s.page.evaluate('JSON.stringify([localStorage,sessionStorage]).includes("写周报")')
        button(s.cal,'取消').click()
        assert not s.guard()
        s.close()
        print('PASS navigation and draft isolation',signed,flush=True)

    s=Calendar(browser,'classic',390,True,empty=True,disconnected=True,faults=['conflict'])
    s.entry.fill(BATCH)
    button(s.cal,'确认添加 3 项').click()
    reapply=button(s.cal,'在最新版上重新应用本次修改')
    expect(reapply).to_be_enabled()
    s.revision=9
    s.disconnected=False
    with s.page.expect_response('**'+STATE):
        button(s.page,'重新连接').click()
    expect(reapply).to_be_enabled()
    reapply.click()
    expect(s.entry).to_have_value('')
    assert s.revisions()==[3,9] and len(s.items)==3
    assert not s.guard()
    s.close()
    print('PASS preserve conflict choice on reconnect and update its revision',flush=True)

    s=Calendar(browser,'night-harbor',390,True,disconnected=True,faults=['hold'])
    s.entry.fill(SPOKEN)
    with s.page.expect_request('**/api/hub/calendar'):
        button(s.cal,'确认添加 3 项').click()
    expect(s.cal).to_contain_text('正在保存')
    assert s.deferred and len(s.patches)==1
    s.owner='reader-B'
    s.disconnected=False
    s.items=[]
    s.revision=7
    with s.page.expect_request('**'+STATE):
        button(s.page,'重新连接').click()
    expect(s.entry).to_have_value('')
    expect(s.entry).to_be_enabled()
    route,body=s.deferred
    route.fulfill(json=body)
    s.entry.fill('新账号内容')
    s.entry.press('Enter')
    expect(s.entry).to_have_value('')
    expect(s.cal).to_contain_text('新账号内容')
    assert s.revisions()==[3,7],s.revisions()
    assert all(x not in s.cal.inner_text() for x in [TITLE,'写周报','上午开会'])
    assert not s.guard()
    s.close()
    print('PASS account switch while a write is outstanding',flush=True)


def notice(browser,theme,width,signed):
    raw=('【会议通知】2027年1月4日（周一）议程：\n1、09:00–10:00 评审\n'
         '小林：09:40–10:10 拍摄\n地点：南门\n2027年1月5日下午三点半 交稿')
    s=Calendar(browser,theme,width,signed)
    cal,entry=s.cal,s.entry
    entry.fill(raw)
    lines=cal.locator('[data-line]')
    expect(lines).to_have_count(4)
    expect(cal).to_contain_text('已选 3 / 4 项')
    expect(cal).to_contain_text('2 项时间重叠')
    expect(lines.nth(2).get_by_role('checkbox')).not_to_be_checked()
    expect(lines.nth(3)).to_contain_text('15:30')
    second=lines.nth(1)
    touch=lambda el:el.tap() if width<900 else el.click()
    second.scroll_into_view_if_needed()
    s.capture('-conflict')
    touch(button(second,'顺延至 10:00–10:30'))
    expect(cal).not_to_contain_text('重叠')
    expect(second).to_contain_text('10:00–10:30')
    touch(button(second,'修改第2项'))
    touch(button(second,'查看原文'))
    assert entry.evaluate('el=>el.value.slice(el.selectionStart,el.selectionEnd)')=='小林：09:40–10:10 拍摄'
    second.get_by_label('事项',exact=True).fill('现场拍摄')
    second.get_by_label('结束',exact=True).fill('09:30')
    expect(second).to_contain_text('请核对时间')
    expect(button(cal,'下载日历')).to_have_count(0)
    second.get_by_label('结束',exact=True).fill('10:40')
    second.get_by_label('开始',exact=True).fill('10:10')
    second.get_by_label('日期',exact=True).fill('2027-01-05')
    expect(second).to_contain_text('10:10–10:40')
    expect(second).to_contain_text('现场拍摄')
    expect(entry).to_have_value(raw)
    second.locator('fieldset').evaluate('el=>el.scrollIntoView({block:"center"})')
    assert second.locator('fieldset').evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    s.capture('-edit')
    touch(button(second,'收起'))
    assert not s.patches and s.guard()
    assert not s.page.evaluate('JSON.stringify([localStorage,sessionStorage]).includes("现场拍摄")')
    with s.page.expect_download() as download:
        touch(button(cal,'下载日历'))
    data=download.value.path().read_bytes()
    assert data.count(b'BEGIN:VEVENT\r\n')==3 and data.count(b'DTEND:')==2
    text=data.decode('utf8')
    assert 'DTSTART:20270104T010000Z\r\nDTEND:20270104T020000Z\r\nSUMMARY:评审' in text
    assert 'DTSTART:20270105T021000Z\r\nDTEND:20270105T024000Z\r\nSUMMARY:现场拍摄' in text
    assert 'DTSTART:20270105T073000Z\r\nSUMMARY:交稿' in text
    assert not any(item in text for item in ['会议通知','小林','南门','reader-A','VALARM','采访问题'])
    download.value.save_as(OUT/(s.label+'.ics'))
    assert not s.patches
    cal.locator('#calendar-preview').evaluate('el=>el.scrollIntoView({block:"start"})')
    s.capture('-result')
    if signed:
        touch(button(cal,'确认添加 3 项'))
        expect(cal).to_contain_text('已保存 3 项计划')
        assert s.revisions()==[3] and s.revision==4
        assert s.patches[0]['operation']['type']=='create-plans'
        assert [r['title'] for r in s.patches[0]['operation']['input']]==['09:00–10:00 评审','10:10–10:40 现场拍摄','下午三点半 交稿']
        assert '小林' not in json.dumps(s.patches,ensure_ascii=False)
        with s.page.expect_download() as download:
            touch(button(cal,'下载当天计划'))
        day=download.value.path().read_bytes()
        assert b'DTSTART:20270104T010000Z' in day and day.count(b'BEGIN:VEVENT')==1
        entry.fill('2027-01-04 09:10–09:40 复核；2027-01-05 15:30 交稿')
        expect(cal).to_contain_text('当天已有此计划')
        expect(cal).to_contain_text('已选 1 / 2 项')
        expect(lines.first).to_contain_text('与已有「09:00–10:00 评审」重叠')
        touch(button(lines.first,'顺延至 10:00–10:30'))
        expect(cal).not_to_contain_text('重叠')
        assert len(s.patches)==1
        button(cal,'取消').click()
    else:
        assert ('GET',STATE) not in s.calls and all(m=='GET' for m,_ in s.calls)
        expect(button(cal,'确认添加 3 项')).to_have_count(0)
        button(cal,'取消').click()
    entry.fill('会议主题：跨组评审\n会议时间：2027年1月4日（周一）上午9:30–14:00\n入会密码：样本不可外发\n会议 ID：888')
    expect(cal).to_contain_text('已选 1 / 3 项')
    with s.page.expect_download() as download:
        touch(button(cal,'下载日历'))
    split=download.value.path().read_bytes().decode('utf8')
    assert 'DTSTART:20270104T013000Z\r\nDTEND:20270104T060000Z\r\nSUMMARY:跨组评审' in split
    assert '密码' not in split and '不可外发' not in split and '会议 ID' not in split
    button(cal,'取消').click()
    assert not s.guard()
    s.close()
    print('PASS notice',s.label,len(data),'bytes',flush=True)


def overnight_flow(page, theme, width, signed, out):
    cal=page.locator('#workspace-calendar')
    entry=cal.locator('[data-calendar-quick-add]')
    touch=lambda el:el.tap() if width<900 else el.click()
    label=('member' if signed else 'guest')+'-'+theme+'-'+str(width)
    expect(entry).to_have_attribute('aria-label','快速新增标题' if signed else '试填日程',timeout=30000)
    expect(page.locator('.hub-shell')).to_have_attribute('data-theme',theme)
    expect(entry).to_be_enabled()
    def shot(suffix,element):
        element.evaluate('e=>e.scrollIntoView({block:"center"})')
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),label
        assert cal.evaluate('e=>e.scrollWidth<=e.clientWidth+1'),label
        assert not cal.evaluate("""root=>[...root.querySelectorAll('*')].some(e=>e.getClientRects().length &&
          parseFloat(getComputedStyle(e).fontSize)<14 && [...e.childNodes].some(c=>c.nodeType===3&&c.textContent.trim()))""")
        page.screenshot(path=out/(label+'-'+suffix+'.png'),animations='disabled')
    line=cal.locator('[data-line="1"]')
    entry.fill('今晚十一点半到明早八点交接')
    expect(line).to_contain_text('23:30–次日08:00')
    expect(line).to_contain_text('交接')
    entry.fill('今天 23:30-00:30 值班')
    expect(button(cal,'下载日历')).to_have_count(0)
    expect(button(cal,'找空档')).to_be_disabled()
    shot('confirm',line)
    touch(button(line,'确认到次日 00:30'))
    expect(line).to_contain_text('23:30–次日00:30')
    touch(button(line,'修改第1项'))
    flag=line.get_by_label('次日结束')
    expect(flag).to_be_checked()
    touch(flag)
    expect(button(cal,'下载日历')).to_have_count(0)
    touch(flag)
    line.get_by_label('结束',exact=True).fill('')
    expect(line).not_to_contain_text('次日结束')
    line.get_by_label('结束',exact=True).fill('10:30')
    expect(flag).not_to_be_checked()
    touch(flag)
    editor=line.locator('fieldset')
    assert editor.evaluate('e=>e.scrollWidth<=e.clientWidth+1')
    shot('edit',editor)
    touch(button(line,'收起'))
    expect(line).to_contain_text('23:30–次日10:30')
    entry.fill('今天 23:30–次日10:30 值班；明天 09:00-10:00 开会')
    expect(cal).to_contain_text('2 项时间重叠')
    shot('overlap',cal.locator('#calendar-preview'))
    touch(button(cal,'顺延至 10:30–11:30'))
    expect(cal).not_to_contain_text('重叠')
    touch(cal.get_by_label('选择第2项'))
    expect(cal).to_contain_text('已选 1 / 2 项')
    with page.expect_download(timeout=30000) as download:
        touch(button(cal,'下载日历'))
    data=download.value.path().read_bytes()
    download.value.save_as(out/(label+'-overnight.ics'))
    tomorrow=LOCAL_DAY+timedelta(days=1)
    assert data.count(b'BEGIN:VEVENT\r\n')==1 and data.count(b'DTEND:')==1
    dt='DTSTART:'+LOCAL_DAY.strftime('%Y%m%d')+'T153000Z\r\nDTEND:'+tomorrow.strftime('%Y%m%d')+'T023000Z\r\nSUMMARY:值班'
    assert dt in data.decode('utf8') and '开会' not in data.decode('utf8')
    if signed:
        touch(button(cal,'确认添加 1 项'))
        expect(button(cal,'下载当天计划')).to_be_enabled()
        page.reload(wait_until='domcontentloaded')
        expect(entry).to_be_enabled(timeout=18000)
        expect(button(cal,'改期或编辑 23:30–次日10:30 值班')).to_be_visible()
        entry.fill('明天 10:05–11:05 复核')
        expect(cal).to_contain_text('与已有「23:30–次日10:30 值班」重叠')
        touch(button(cal,'取消'))
    selector=cal.locator('button[data-date="'+DAY+'"][aria-pressed=true]:visible')
    expect(selector).to_have_count(1)
    selector.press('ArrowRight')
    selected=cal.locator('button[data-date="'+tomorrow.isoformat()+'"][aria-pressed=true]:visible')
    expect(selected).to_have_count(1)
    if signed:
        expect(selected).to_have_accessible_name(re.compile('前日延续1项'))
        carry=cal.get_by_role('region',name='前日延续')
        expect(carry).to_contain_text('10:30')
        expect(carry).to_contain_text('值班')
        expect(cal.get_by_role('complementary',name='其他日期的待办')).to_have_count(0)
        expect(button(cal,'下载当天计划')).to_have_count(0)
        shot('carry',carry)
    touch(button(cal,'找空档'))
    dialog=cal.get_by_role('dialog',name='找空档')
    expect(dialog).to_be_visible()
    invitation=dialog.get_by_label('邀请文字')
    expect(invitation).to_be_visible()
    text=invitation.input_value()
    assert tomorrow.strftime('%Y')+'年'+str(tomorrow.month)+'月'+str(tomorrow.day)+'日' in text,text
    assert '10:30–11:30' in text.splitlines()[1] and not any(item in text for item in ('值班','开会','23:30','reader-A')),text
    shot('invite',dialog)
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    if signed:
        touch(carry.get_by_role('button'))
        expect(button(cal,'改期或编辑 23:30–次日10:30 值班')).to_be_visible()
        touch(button(cal,'历史总览'))
        expect(cal.locator('#calendar-history li')).to_have_count(1)
        touch(button(cal,'历史总览'))
    else:
        touch(button(cal,'取消'))


def overnight(browser,theme,width,signed):
    session=Calendar(browser,theme,width,signed,empty=True)
    overnight_flow(session.page,theme,width,signed,OUT)
    if signed:
        assert session.revisions()==[3] and session.revision==4 and len(session.items)==1
        assert session.items[0]['title']=='23:30–次日10:30 值班' and session.items[0]['date']==DAY
        assert 'nextDay' not in json.dumps(session.patches)
    else:
        assert not session.patches and ('GET',STATE) not in session.calls and all(m=='GET' for m,_ in session.calls)
    session.close()
    print('PASS overnight',session.label,flush=True)


def main():
    global BASE, OUT
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url',nargs='?',default=BASE)
    parser.add_argument('--out',type=Path,default=OUT)
    parser.add_argument('--area',choices=['all','layout','flow','interruptions','boundaries','notice','overnight'],default='all')
    parser.add_argument('--width',type=int,choices=list(SIZES))
    parser.add_argument('--theme',choices=THEMES)
    args=parser.parse_args()
    BASE=args.url.rstrip('/')
    OUT=args.out
    if urlsplit(BASE).hostname not in ['localhost','127.0.0.1']:
        parser.error('Run only against a local development site.')
    OUT.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',headless=True)
        if args.area in ['all','layout']:
            for theme in [args.theme] if args.theme else THEMES:
                for width in [args.width] if args.width else SIZES:
                    for signed in [False,True]:
                        layout(browser,theme,width,signed)
        if args.area in ['all','flow']:
            flow(browser)
        if args.area in ['all','interruptions']:
            interruptions(browser)
        if args.area in ['all','boundaries']:
            boundaries(browser)
        if args.area in ['all','notice']:
            for theme in [args.theme] if args.theme else THEMES:
                for width in [args.width] if args.width else [320,390,1280]:
                    for signed in [False,True]:
                        notice(browser,theme,width,signed)
        if args.area in ['all','overnight']:
            for theme in [args.theme] if args.theme else THEMES:
                for width in [args.width] if args.width else [320,390,812,1280]:
                    for signed in [False,True]:
                        overnight(browser,theme,width,signed)
        browser.close()


if __name__=='__main__':
    main()
