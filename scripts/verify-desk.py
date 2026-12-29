"""Check calendar shortcuts and time allocation against isolated local guest and owner fixtures."""
from argparse import ArgumentParser
from datetime import datetime
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.parse import unquote, urlsplit

from playwright.sync_api import expect, sync_playwright

spec = spec_from_file_location('daybook', Path(__file__).with_name('verify-daybook.py'))
daybook = module_from_spec(spec)
spec.loader.exec_module(daybook)
button = daybook.button
daybook.SIZES.update({1440:900})
NOW = '2027-01-04T08:10:00+08:00'
NOTE = '明天 09:30–10:00 站会；校稿 45分钟；准备提纲；会议 ID 123456'
APPEND = '后天 下午回电 15分钟'
EXPECTED = ['09:00–09:30 准备提纲', '09:30–10:00 站会', '10:00–10:45 校稿', '14:00–14:15 下午回电']


class Desk(daybook.Calendar):
    def __init__(self, browser, theme='classic', width=390, signed=False, **kwargs):
        super().__init__(browser, theme, width, signed, empty=True, **kwargs)
        self.page.set_default_timeout(12000)
        self.page.clock.set_fixed_time(datetime.fromisoformat(NOW))
        self.hit(button(self.cal, '下一月') if button(self.cal, '下一月').is_visible() else button(self.cal, '下一周'))
        self.hit(button(self.cal, '今天'))
        expect(self.cal).to_contain_text('2027年1月4日 周一')

    def request(self, route):
        request = route.request
        url = urlsplit(request.url)
        assert not any(word in unquote(request.url) for word in ['站会','准备提纲','校稿','123456','专注'])
        if url.netloc == urlsplit(daybook.BASE).netloc and request.method == 'GET':
            if url.path == '/api/hub/calendar' and self.owner:
                assert request.headers.get('x-hub-user-id') == self.owner
                assert request.headers.get('x-hub-calendar-revision')
                return route.fulfill(status=204)
            if url.path == '/api/hub/recommend' and self.owner:
                # Show the optional recommendation control so a missing privacy gate is observable.
                return route.fulfill(json={'enabled':True})
        if request.method == 'PATCH':
            assert '123456' not in request.post_data and 'arrangement' not in request.post_data
        return super().request(route)

    def hit(self, item):
        if self.width < 900:
            item.tap()
        else:
            item.click()

    def write_command(self, value, label):
        page = self.page
        self.hit(button(page,'打开命令面板'))
        panel = page.get_by_role('dialog', name='工作空间命令面板')
        box = panel.get_by_role('combobox')
        box.fill(value)
        item = panel.locator('[data-value="calendar-capture"]')
        expect(item).to_have_text(label)
        if self.width < 900:
            self.hit(item)
        else:
            expect(item).to_have_attribute('data-selected','true')
            box.press('Enter')
        expect(panel).to_be_hidden()


def check_plan(browser, theme, width, signed):
    d = Desk(browser, theme, width, signed)
    page, cal = d.page, d.cal
    try:
        d.capture('-initial')
        box = d.entry.bounding_box()
        assert 0 <= box['y'] and box['y']+box['height'] <= daybook.SIZES[width], (d.label,box)
        d.hit(button(page,'丁康的工作空间，返回工作台'))
        expect(cal).to_be_hidden()
        d.write_command(NOTE, '带入日历预览')
        expect(d.entry).to_have_value(NOTE)
        expect(cal).to_contain_text('已选 3 / 4 项')
        expect(d.entry).to_be_focused()
        expect(button(page,'AI 推荐')).to_have_count(0)
        search = page.get_by_role('searchbox',name='搜索应用')
        search.fill(APPEND)
        expect(button(page,'AI 推荐')).to_have_count(0)
        expect(button(page,'追加到日历草稿')).to_be_enabled()
        search.dispatch_event('keydown', dict(key='Enter',code='Enter',isComposing=True))
        expect(search).to_have_value(APPEND)
        search.press('Enter')
        text = NOTE+'\n'+APPEND
        expect(d.entry).to_have_value(text)
        expect(cal).to_contain_text('已选 4 / 5 项')
        d.capture('-source')
        d.hit(button(cal,'排进空档'))
        expect(cal).to_contain_text('已排 3 项')
        expect(cal).to_contain_text('按北京时间导出 4 项定时日程')
        assert not d.patches
        d.hit(button(cal,'修改第1项'))
        d.hit(button(cal,'查看原文'))
        assert d.entry.evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)') == '准备提纲'
        d.hit(button(cal,'收起'))
        d.hit(button(cal,'撤回排时'))
        expect(d.entry).to_have_value(text)
        expect(cal).to_contain_text('按北京时间导出 1 项定时日程')
        expect(cal.get_by_label('选择第4项')).not_to_be_checked()
        d.hit(button(cal,'排进空档'))
        expect(cal).to_contain_text('已排 3 项')
        d.capture('-assigned')
        with page.expect_download() as result:
            d.hit(button(cal,'下载日历'))
        path = daybook.OUT/(d.label+'.ics')
        result.value.save_as(path)
        data = path.read_text(encoding='utf8').replace('\n ','')
        assert data.count('BEGIN:VEVENT') == 4
        assert [line[8:] for line in data.splitlines() if line.startswith('SUMMARY:')] == [
            '准备提纲','站会','校稿','下午回电']
        assert [line[8:] for line in data.splitlines() if line.startswith('DTSTART:')] == [
            '20270105T010000Z','20270105T013000Z','20270105T020000Z','20270106T060000Z']
        assert all(value not in data for value in ('会议 ID','123456','reader-A','安排','VALARM','ATTENDEE'))
        assert d.guard() == signed
        if signed:
            d.hit(button(cal,'确认添加 4 项'))
            expect(d.entry).to_have_value('')
            expect(cal).to_contain_text('准备提纲')
            assert d.revisions() == [3]
            assert [item['title'] for item in d.items] == EXPECTED
            assert [item['date'] for item in d.items] == ['2027-01-05']*3+['2027-01-06']
            d.hit(button(cal,'历史总览'))
            search = page.get_by_role('searchbox',name='搜索日历')
            search.fill('校稿')
            expect(cal.locator('#calendar-history')).to_contain_text('1 项')
            d.capture('-history')
        else:
            assert all(method=='GET' for method,path in d.calls)
            d.hit(button(cal,'取消'))
            expect(d.entry).to_have_value('')
        assert not d.errors,d.errors
        print('PASS',d.label,round(box['y']),d.revisions(),flush=True)
    except Exception:
        page.screenshot(path=daybook.OUT/(d.label+'-failure.png'))
        print(d.label,d.errors,cal.inner_text() if cal.count() else page.locator('body').inner_text()[:450],flush=True)
        raise
    finally:
        d.context.close()


def slots(browser,theme,width):
    d = Desk(browser, theme, width)
    page, cal = d.page, d.cal
    try:
        slot = cal.get_by_role('region',name='半小时空档')
        expect(slot).to_contain_text('09:00–09:30')
        for label in ['预留半小时','换个空档']:
            pos=button(cal,label).bounding_box()
            assert pos['height'] >= 44 and pos['width'] >= 44,(d.label,label,pos)
        d.hit(button(slot,'换个空档'))
        expect(slot).to_contain_text('14:00–14:30')
        d.hit(button(slot,'预留半小时'))
        expect(d.entry).to_have_value('14:00–14:30 专注')
        page.wait_for_function("""() => {
          const e=document.querySelector('[data-calendar-quick-add]');
          return e && e.value.slice(e.selectionStart,e.selectionEnd)==='专注';
        }""")
        page.keyboard.insert_text('走访')
        expect(d.entry).to_have_value('14:00–14:30 走访')
        with page.expect_download() as result:
            d.hit(button(cal,'下载日历'))
        text=result.value.path().read_text(encoding='utf8')
        assert 'DTSTART:20270104T060000Z\nDTEND:20270104T063000Z\nSUMMARY:走访' in text
        d.hit(button(cal,'取消'))
        expect(slot).to_contain_text('09:00–09:30')
        page.clock.set_fixed_time(datetime.fromisoformat('2027-01-04T09:00:00+08:00'))
        d.hit(button(cal,'预留半小时'))
        expect(slot).to_contain_text('请重新选择')
        expect(slot).to_contain_text('09:15–09:45')
        expect(d.entry).to_have_value('')
        d.capture('-slot-expired')

        page.clock.set_fixed_time(datetime.fromisoformat('2027-01-08T18:05:00+08:00'))
        d.entry.fill('2027-01-08 归档；整理旧纸箱')
        cal.get_by_label('默认时长').select_option('45')
        d.hit(button(cal,'排进空档'))
        expect(cal).to_contain_text('当天空档不够')
        d.capture('-no-slot')
        d.hit(button(cal,'允许顺延到工作日'))
        expect(cal).to_contain_text('已排 2 项')
        expect(cal).to_contain_text('1月11日 周一')
        expect(cal).to_contain_text('09:45–10:30')
        d.capture('-later')
        next_theme,label={
            'classic':('night-harbor','夜航实验室'), 'night-harbor':('kinetic','灵感轨道'),
            'kinetic':('cozy','暖居小镇'), 'cozy':('classic','经典工作台')
        }[theme]
        d.hit(page.get_by_role('radio',name='切换为'+label))
        expect(page.locator('.hub-shell')).to_have_attribute('data-theme',next_theme)
        expect(cal).to_contain_text('09:45–10:30')
        expect(d.entry).to_have_value('2027-01-08 归档；整理旧纸箱')
        d.hit(button(cal,'撤回排时'))
        expect(cal).not_to_contain_text('09:45–10:30')
        assert not d.patches and not d.errors,d.errors
        print('PASS slot / expiry / later / theme',d.label,flush=True)
    except Exception:
        page.screenshot(path=daybook.OUT/(d.label+'-slot-failure.png'))
        print(d.label,d.errors,cal.inner_text(),flush=True)
        raise
    finally:
        d.context.close()


def accounts(browser):
    d=Desk(browser,'night-harbor',390,True,read_error=True)
    expect(button(d.cal,'预留半小时')).to_have_count(0)
    d.read_error=False
    d.hit(button(d.cal,'重新读取日历'))
    expect(button(d.cal,'预留半小时')).to_be_enabled()
    d.entry.fill('明天 会议纪要')
    d.hit(button(d.cal,'手动填写'))
    d.hit(button(d.page,'打开命令面板'))
    panel=d.page.get_by_role('dialog',name='工作空间命令面板')
    panel.get_by_role('combobox').fill('明天 9 点上课')
    expect(panel.locator('[data-value="calendar-capture"]')).to_have_attribute('data-disabled','true')
    d.hit(button(panel,'关闭命令面板'))
    expect(d.entry).to_have_value('会议纪要')
    d.owner='reader-B'
    d.page.evaluate("window.dispatchEvent(new Event('focus'))")
    expect(d.entry).to_have_value('')
    expect(d.cal).not_to_contain_text('会议纪要')
    assert not d.patches
    d.close()
    print('PASS failed read / manual draft / account switch',flush=True)

    for fault in ['offline','switched','conflict']:
        d=Desk(browser,'cozy',390,True,faults=[fault])
        d.entry.fill('明天 走访；寄样')
        d.hit(button(d.cal,'排进空档'))
        d.hit(button(d.cal,'确认添加 2 项'))
        if fault=='switched':
            expect(d.cal).to_contain_text('登录状态已变更')
            expect(d.entry).to_have_value('')
            expect(button(d.cal,'预留半小时')).to_have_count(0)
            assert not d.items
        elif fault=='offline':
            d.hit(button(d.cal,'重试'))
            expect(d.entry).to_have_value('')
            assert d.revisions()==[3,3] and len(d.items)==2
            assert d.patches[0] == d.patches[1]
        else:
            d.hit(button(d.cal,'载入云端，重新核对清单'))
            expect(d.entry).to_have_value('明天 走访；寄样')
            expect(d.cal).to_contain_text('已排 2 项')
            d.hit(button(d.cal,'确认添加 2 项'))
            expect(d.entry).to_have_value('')
            assert d.revisions()==[3,5] and len(d.items)==2
        d.close()
        print('PASS',fault,d.revisions(),flush=True)


def main():
    args=ArgumentParser(description=__doc__)
    args.add_argument('url')
    args.add_argument('--out',type=Path,default=Path('outputs/v10/desk/browser'))
    args.add_argument('--area',choices=['all','plan','slots','accounts'],default='all')
    args.add_argument('--theme',choices=daybook.THEMES)
    args.add_argument('--width',type=int,choices=daybook.SIZES)
    options=args.parse_args()
    if urlsplit(options.url).hostname not in ('localhost','127.0.0.1'):
        args.error('Use a local preview only.')
    daybook.BASE=options.url.rstrip('/')
    daybook.OUT=options.out
    daybook.OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--no-proxy-server'])
        print('Chrome',browser.version,flush=True)
        for theme in [options.theme] if options.theme else daybook.THEMES:
            for width in [options.width] if options.width else [390,1440]:
                if options.area in ('plan','all'):
                    for signed in [False,True]:
                        check_plan(browser,theme,width,signed)
                if options.area in ('slots','all'):
                    slots(browser,theme,width)
        if options.area in ('accounts','all'):
            accounts(browser)
        browser.close()


if __name__=='__main__':
    main()
