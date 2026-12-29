"""Playwright regression for local owner-day scheduling, synthetic state only."""
from argparse import ArgumentParser
from copy import deepcopy
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

spec=spec_from_file_location('desk',Path(__file__).with_name('verify-desk.py'))
desk=module_from_spec(spec)
spec.loader.exec_module(desk)
daybook=desk.daybook
button=daybook.button
day=desk.NOW[:10]
old='2027-01-03'
state_path=daybook.STATE
assign=[
    dict(id='brief',start='10:30',end='11:15'),
    dict(id='reply',start='14:30',end='15:00'),
    dict(id='book',start='09:30',end='09:45'),
]


def row(key, title, date=day, status='todo'):
    return dict(daybook.initial(),id=key,title=title,date=date,status=status,
                note='仅自己可见-'+key,extension={'source':'fixture'})


def fixtures():
    return [
        row('brief','写开场45分钟'),row('reply','回访'),row('book','上午装订15分钟'),
        row('night','21:00–次日09:20 夜间值班',old),
        row('fixed','09:45–10:30 高优先级门诊'),
        row('active','11:15–12:00 演示',status='in_progress'),
        row('done','14:15–14:30 取件',status='done'),
        {k:v for k,v in row('record','下午散步').items() if k!='status'},
    ]


class Schedule(desk.Desk):
    def __init__(self,browser,theme='classic',width=390,faults=(),extra=None):
        self.initial=fixtures()+(extra or [])
        self.loaded=False
        self.checks=0
        self.rechecking=''
        super().__init__(browser,theme,width,signed=True,faults=faults)
        self.tools=self.cal.get_by_role('region',name='当天待办排时')
        self.slots=self.tools.get_by_role('list',name='建议时间')
        self.commit=button(self.tools,'确认排入 3 项')
        self.undo=button(self.cal,'撤销本次排时')
        expect(self.cal).to_contain_text('夜间值班')
        expect(self.cal).to_contain_text('写开场45分钟')

    def request(self,route):
        req=route.request
        url=urlsplit(req.url)
        for term in ('写开场','装订','高优先级','仅自己','回访','reader-A'):
            assert term not in unquote(req.url)
            assert term not in (req.post_data or '')
        if url.netloc==urlsplit(daybook.BASE).netloc and req.method=='GET':
            if url.path==state_path and not self.loaded:
                self.items=deepcopy(self.initial)
                self.loaded=True
            if url.path=='/api/hub/calendar':
                assert req.headers['x-hub-user-id']==self.owner
                known=int(req.headers['x-hub-calendar-revision'])
                self.checks+=1
                if self.rechecking=='failed':
                    self.rechecking=''
                    return route.fulfill(status=503,json={'error':'核对失败'})
                if known!=self.revision:
                    return route.fulfill(json=self.state())
        return super().request(route)

    def write(self,route):
        request=route.request.post_data_json
        self.patches.append(request)
        assert set(request)=={'expectedRevision','operation'}
        op=request['operation']
        assert set(op)=={'type','direction','date','duration','slots'}
        assert op['type']=='schedule-day' and op['duration']==30 and op['date']==day
        assert op['slots']==assign and op['direction'] in ('assign','undo')
        mode=self.faults.pop(0) if self.faults else 'ok'
        if mode=='switched':
            return route.fulfill(status=401,json={'error':'登录状态已变更'})
        if mode=='conflict':
            self.items[0]['title']+='已修改'
            self.revision+=1
        if self.revision!=request['expectedRevision']:
            return route.fulfill(status=409,json={'current':self.state()})
        if mode in ('offline','incomplete','invalid'):
            if mode=='offline':
                return route.fulfill(status=503,json={'error':'连接暂时中断'})
            if mode=='invalid':
                return route.fulfill(status=422,json={'error':'空档已经变化，请重新预览。'})
            return route.fulfill(json={**self.state(),'revision':self.revision+1})
        for slot in op['slots']:
            item=next(it for it in self.items if it['id']==slot['id'])
            prefix=slot['start']+'–'+slot['end']+' '
            if op['direction']=='assign':
                assert not item['title'].startswith(prefix)
                item['title']=prefix+item['title']
            else:
                assert item['title'].startswith(prefix)
                item['title']=item['title'][len(prefix):]
        self.revision+=1
        if mode=='lost':
            return route.fulfill(status=503,json={'error':'回执未送达'})
        if mode=='delay':
            self.deferred=(route,self.state())
            return
        return route.fulfill(json=self.state())

    def review(self):
        self.hit(button(self.tools,'排好当天'))
        expect(self.slots.locator('li strong')).to_have_text(['09:30–09:45','10:30–11:15','14:30–15:00'])

    def change(self):
        self.page.evaluate("""() => {
            const bus=new BroadcastChannel('hub:calendar')
            bus.postMessage('changed')
            bus.close()
        }""")

    def snapshot(self,phase,anchor=None):
        target=anchor or self.tools
        target.evaluate('el=>el.scrollIntoView({block:"center"})')
        self.capture('-'+phase)
        assert target.evaluate("""el=>[el,...el.querySelectorAll('ol,li,button,select')].every(
          x=>x.scrollWidth<=x.clientWidth+1 && (!x.matches('button,select')||
          (x.getBoundingClientRect().width>=44&&x.getBoundingClientRect().height>=44)))""")


def flow(browser,theme,width):
    d=Schedule(browser,theme,width)
    try:
        d.snapshot('start')
        d.review()
        expect(d.tools).to_be_in_viewport(ratio=0.96)
        d.snapshot('preview')
        if width==1440 and theme!='night-harbor':
            current=d.cal.locator('button[data-date="'+day+'"]:visible')
            expect(current).to_be_in_viewport(ratio=0.98)
        pick=d.tools.get_by_label('待办默认时长')
        expect(pick).to_be_focused()
        pick.select_option('60')
        expect(d.slots.locator('li strong')).to_have_text(['09:30–09:45','10:30–11:15','14:30–15:30'])
        expect(d.slots.locator('li span')).to_have_text(['上午装订15分钟','写开场45分钟','回访'])
        d.hit(button(d.tools,'取消预览'))
        expect(button(d.tools,'排好当天')).to_be_focused()
        assert not d.patches and not d.guard() and d.initial==d.items
        d.review()
        assert not d.patches
        if width>=900:
            pick.press('Tab')
            expect(button(d.tools,'取消预览')).to_be_focused()
            d.page.keyboard.press('Tab')
            expect(d.commit).to_be_focused()
            d.page.keyboard.press('Enter')
        else:
            d.hit(d.commit)
        expect(d.undo).to_be_enabled()
        expect(d.undo).to_be_focused()
        expect(d.cal).to_contain_text('已排 3 项')
        expect(d.cal.locator('strong[data-done]')).to_have_text([
            '09:30–09:45 上午装订15分钟','09:45–10:30 高优先级门诊','10:30–11:15 写开场45分钟',
            '11:15–12:00 演示','14:15–14:30 取件','14:30–15:00 回访','下午散步'])
        assert d.revisions()==[3] and d.items[3:]==d.initial[3:] and not d.guard()
        d.snapshot('undo',d.cal.get_by_role('group',name='本次排时'))
        with d.page.expect_download() as result:
            d.hit(button(d.cal,'下载当天计划'))
        path=daybook.OUT/(d.label+'.ics')
        result.value.save_as(path)
        body=path.read_text(encoding='utf8').replace('\n ','')
        assert body.count('BEGIN:VEVENT')==6
        assert [s[8:] for s in body.splitlines() if s.startswith('SUMMARY:')]==[
            '上午装订15分钟','高优先级门诊','写开场45分钟','演示','取件','回访']
        assert all(term not in body for term in ['reader-A','仅自己','下午散步','夜间值班','fixture'])
        d.hit(d.undo)
        expect(button(d.tools,'排好当天')).to_be_enabled()
        expect(button(d.tools,'排好当天')).to_be_focused()
        expect(d.undo).to_have_count(0)
        assert d.revisions()==[3,4] and d.items==d.initial and not d.guard()
        assert [p['operation']['direction'] for p in d.patches]==['assign','undo']
        assert not d.errors
        print('PASS schedule',d.label,d.revisions(),flush=True)
    except Exception:
        d.page.screenshot(path=daybook.OUT/(d.label+'-failure.png'))
        print(d.label,d.errors,d.cal.inner_text()[:880],flush=True)
        raise
    finally:
        d.close()


def faults(browser):
    for case in ('offline','lost','incomplete','conflict','switched','invalid','delay','reread','undo-lost','undo-conflict'):
        mode=('ok',case[5:]) if case.startswith('undo-') else ('lost',) if case=='reread' else (case,)
        d=Schedule(browser,faults=mode)
        try:
            d.review()
            d.hit(d.commit)
            if case.startswith('undo-'):
                d.hit(d.undo)
            if case.endswith('conflict'):
                accept=button(d.cal,'重新载入云端')
                expect(accept).to_be_enabled()
                expect(button(d.cal,'在最新版上重新应用本次修改')).to_have_count(0)
                expect(d.entry).to_be_disabled()
                assert d.guard()
                d.hit(accept)
                expect(d.cal).to_contain_text('写开场45分钟已修改')
                expect(d.undo).to_have_count(0)
                if case=='conflict':
                    d.hit(button(d.tools,'排好当天'))
                    expect(d.slots).to_contain_text('已修改')
                    expect(d.slots).to_contain_text('10:30–11:00')
                assert d.revisions()==([3] if case=='conflict' else [3,4])
            elif case=='switched':
                expect(d.cal).to_contain_text('登录状态已变更')
                expect(d.cal).not_to_contain_text('写开场')
                expect(d.undo).to_have_count(0)
                expect(d.tools).to_have_count(0)
            elif case=='invalid':
                expect(d.cal).to_contain_text('空档已经变化')
                expect(button(d.cal,'重试')).to_have_count(0)
                d.review()
                assert d.revisions()==[3] and d.initial==d.items
            elif case=='delay':
                expect(d.entry).to_be_disabled()
                expect(button(d.tools,'排好当天')).to_be_disabled()
                assert d.guard() and d.deferred
                route,state=d.deferred
                route.fulfill(json=state)
                expect(d.undo).to_be_enabled()
                assert d.revisions()==[3]
            elif case=='reread':
                d.hit(button(d.cal,'重新读取日历'))
                expect(d.cal).to_contain_text('10:30–11:15 写开场45分钟')
                expect(d.undo).to_have_count(0)
                assert d.revisions()==[3]
            else:
                retry=button(d.cal,'重试')
                expect(retry).to_be_enabled()
                expect(d.entry).to_be_disabled()
                expect(retry).to_be_in_viewport()
                assert d.guard()
                d.hit(retry)
                if case=='undo-lost':
                    expect(button(d.tools,'排好当天')).to_be_enabled()
                    assert d.revisions()==[3,4,4] and d.revision==5 and d.items==d.initial
                else:
                    expect(d.undo).to_be_enabled()
                    assert d.revisions()==[3,3] and d.revision==4
                assert d.patches[-2]==d.patches[-1]
            assert not d.guard() and not d.errors
            print('PASS recovery',case,d.revisions(),flush=True)
        except Exception:
            d.page.screenshot(path=daybook.OUT/(case+'-failure.png'))
            print(d.errors,d.cal.inner_text()[:500],d.patches,flush=True)
            raise
        finally:
            d.close()


def revisions(browser):
    d=Schedule(browser,'kinetic',1440)
    try:
        trigger=button(d.tools,'排好当天')
        d.entry.fill('明天 09:00–09:30 门诊')
        expect(trigger).to_be_disabled()
        d.entry.fill('')
        d.review()
        d.revision+=1
        d.items[0]['note']='仅自己可见-核对后'
        d.change()
        expect(d.tools).to_contain_text('日历已变化')
        expect(d.commit).to_have_count(0)
        assert not d.patches and d.checks==1
        d.review()
        d.rechecking='failed'
        d.change()
        expect(d.cal).to_contain_text('未能核对最新安排')
        expect(d.commit).to_be_disabled()
        d.hit(button(d.cal,'重新核对'))
        expect(d.commit).to_be_enabled()
        assert d.checks==3
        d.hit(d.commit)
        expect(d.undo).to_be_enabled()
        assert d.revisions()==[4] and d.items[0]['note']=='仅自己可见-核对后'
        d.change()
        expect(d.cal).to_contain_text('日历已是最新')
        expect(d.undo).to_be_enabled()
        d.revision+=1
        d.items[0]['note']='仅自己可见-其他设备'
        d.change()
        expect(d.undo).to_have_count(0)
        assert d.revisions()==[4] and d.checks==5 and not d.guard()
        print('PASS updates',d.checks,'same revision, invalidation and recheck',flush=True)
    finally:
        d.close()
    d=Schedule(browser,'night-harbor',320,extra=[row('keep','高优先级 全天培训')])
    try:
        d.hit(button(d.tools,'排好当天'))
        expect(d.tools).to_contain_text('全天安排')
        expect(d.commit).to_have_count(0)
        d.hit(button(d.tools,'取消预览'))
        assert not d.patches and d.initial==d.items
        print('PASS updates protected day',flush=True)
    finally:
        d.close()


def drafts(browser):
    for signed in (False,True):
        d=desk.Desk(browser,'cozy' if signed else 'classic',390 if signed else 1440,signed)
        try:
            source='明天 09:30–10:00 站会；校稿45分钟；准备提纲；会议号123456'
            append='明天 访谈半小时；入会码为987654'
            d.write_command(source,'带入日历预览')
            d.hit(button(d.cal,'排进空档'))
            expect(d.cal).to_contain_text('已排 2 项')
            d.hit(button(d.cal,'修改第1项'))
            d.cal.get_by_label('事项',exact=True).fill('整理调查提纲')
            d.hit(button(d.cal,'收起'))
            d.write_command(append,'追加到日历草稿')
            expect(d.entry).to_have_value(source+'\n'+append)
            expect(d.cal).to_contain_text('已选 4 / 6 项')
            d.hit(button(d.cal,'接着排'))
            expect(d.cal.locator('[data-line] b')).to_have_text(['09:00–09:30','09:30–10:00','10:00–10:45','10:45–11:15'])
            expect(d.cal.locator('[data-line] strong')).to_have_text([
                '整理调查提纲','站会','校稿','访谈','会议号123456','入会码为987654'])
            expect(d.cal.get_by_label('选择第5项')).not_to_be_checked()
            expect(d.cal.get_by_label('选择第6项')).not_to_be_checked()
            d.capture('-continue')
            d.hit(button(d.cal,'撤回排时'))
            expect(d.entry).to_have_value(source+'\n'+append)
            expect(d.cal.locator('[data-line] b')).to_have_text(['09:30–10:00','09:00–09:30'])
            expect(d.cal.locator('[data-line] strong')).to_have_text([
                '站会','校稿45分钟','整理调查提纲','会议号123456','访谈半小时','入会码为987654'])
            assert not d.patches and not d.errors
            print('PASS draft',d.label,'append, protect, undo',flush=True)
        except Exception:
            d.page.screenshot(path=daybook.OUT/(d.label+'-draft-failure.png'))
            print(d.label,d.errors,d.cal.inner_text()[:700],flush=True)
            raise
        finally:
            d.close()


def main():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('--out',type=Path,default=Path('outputs/v10/desk/schedule'))
    parser.add_argument('--area',choices=['all','flow','faults','updates','draft'],default='all')
    parser.add_argument('--theme',choices=daybook.THEMES)
    parser.add_argument('--width',type=int,choices=daybook.SIZES)
    args=parser.parse_args()
    if urlsplit(args.url).hostname not in ('127.0.0.1','localhost'):
        parser.error('Use a local preview only.')
    daybook.BASE=args.url.rstrip('/')
    daybook.OUT=args.out
    daybook.OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
        print('Chrome',browser.version,flush=True)
        if args.area in ('all','flow'):
            for theme in [args.theme] if args.theme else daybook.THEMES:
                for width in [args.width] if args.width else [390,1440,320]:
                    flow(browser,theme,width)
        if args.area in ('all','faults'):
            faults(browser)
        if args.area in ('all','updates'):
            revisions(browser)
        if args.area in ('all','draft'):
            drafts(browser)
        browser.close()


if __name__=='__main__':
    main()
