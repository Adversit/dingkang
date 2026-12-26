"""Local Chrome only. Keep the real 12/20/60 second deadlines and intercept every API."""
import argparse
import importlib.util
import json
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

spec = importlib.util.spec_from_file_location('identity', Path(__file__).with_name('verify-identity-pass.py'))
fixture = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fixture)
LAB, A, B = fixture.LAB, fixture.A, fixture.B
FILES = 'space=personal&view=data&style='
EXPORT, IMPORT = '/api/hub/export', '/api/hub/import'
PAYLOAD = dict(format='dingkang-hub-state-backup', version=1, modules=[
    dict(moduleId=module, values={'save':'合成数据'}) for module in ['yunque-sanguo', LAB, 'hub-preferences']
])
LAB_STATE = '/api/hub/state/' + LAB


class Workspace(fixture.Workspace):
    def __init__(self, browser, width):
        super().__init__(browser,width)
        self.block = ''
        self.held, self.imports, self.downloads = [], [], []
        self.context.add_init_script("""
          const originalFetch = window.fetch;
          window.deadlines = [];
          window.fetch = (url, options) => {
            const started = performance.now();
            options?.signal?.addEventListener('abort', () =>
              deadlines.push([String(url), Math.round(performance.now() - started)]), {once:true});
            return originalFetch.call(window, url, options);
          };
        """)

    def route(self, route):
        req = route.request
        url = urlsplit(req.url)
        if url.netloc != urlsplit(fixture.BASE).netloc or url.scheme != 'http':
            return super().route(route)
        path, method = url.path, req.method
        if self.block=='session' and path==fixture.SESSION:
            self.held.append(route)
            return
        if path in (IMPORT,EXPORT,LAB_STATE):
            assert req.headers.get('x-hub-user-id') == self.owner
            if path==IMPORT:
                body=req.post_data_json
                self.imports.append((self.owner,body['moduleId'],body['expectedRevision']))
                state=self.states[self.owner,body['moduleId']]
                if self.block=='conflict' or state['revision']!=body['expectedRevision']:
                    return route.fulfill(status=409,json=dict(current=state))
                state.update(values=body['values'],revision=state['revision']+1)
                if self.block=='malformed':
                    return route.fulfill(json={})
                if self.block=='import' and len(self.imports)==2:
                    self.held.append(route)
                    return
                return route.fulfill(json=state)
            if path==EXPORT:
                if self.block=='export':
                    self.held.append(route)
                    return
                return route.fulfill(json=PAYLOAD)
            if self.block=='preview' and method=='GET':
                self.held.append(route)
                return
            if self.block=='bridge' and method=='PUT':
                body=req.post_data_json
                state=self.states[self.owner,LAB]
                assert body['expectedRevision']==state['revision']
                state.update(values=body['values'],revision=state['revision']+1)
                self.writes.append((self.owner,LAB,body['values']))
                self.held.append(route)
                return
        return super().route(route)

    def files(self,style):
        page=self.open(FILES+style)
        page.on('download',lambda event:self.downloads.append(event))
        expect(page.locator('.hub-backup')).to_be_visible(timeout=25000)
        return page

    def close(self):
        # Complete intercepted requests after browser-side cancellation to release the driver tasks.
        for route in self.held:
            route.abort()
        if self.pending:
            self.pending[0].abort()
        super().close()


def btn(root,name):
    return root.get_by_role('button',name=name,exact=True)


def opened(page):
    page.locator('.hub-backup input[type=file]').set_input_files(dict(
        name='sample.json',mimeType='application/json',buffer=json.dumps(PAYLOAD).encode()))


def measured(page, path, seconds, frame=False):
    read='() => window.deadlines'
    times=page.evaluate(read) if not frame else page.evaluate('(el) => window.deadlines')
    elapsed=next(ms for url,ms in times if url==path)
    assert seconds*1000-80 <= elapsed <= seconds*1000+4500,(path,elapsed)
    print('PASS deadline',path,elapsed,'ms',flush=True)


def capture(ws,page,name):
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth+1')
    ws.capture(page,name)


def deadlines(browser):
    # Independent local contexts keep long waits concurrent. Observe abort events, never replace timers.
    save=Workspace(browser,390)
    ep=save.files('cozy')
    save.block='export'
    export=btn(ep,'导出云端存档')
    export.click()
    expect(btn(ep,'正在导出')).to_be_disabled()

    bridge=Workspace(browser,1280)
    bp=bridge.open('space=portfolio&app='+LAB+'&style=classic')
    note=bp.frame_locator('iframe[data-module="'+LAB+'"]').locator('#module-note-input')
    expect(note).to_be_enabled(timeout=25000)
    bridge.block='bridge'
    with bp.expect_request(lambda r:r.method=='PUT' and r.url.endswith(LAB_STATE)):
        note.fill('只保存在甲的笔记')
    bp.locator('.hub-module-launcher').click()

    prefs=Workspace(browser,1280)
    pp=prefs.open('space=personal&style=classic')
    expect(pp.locator('#workspace-calendar')).to_contain_text(fixture.TITLES[A],timeout=25000)
    themes=pp.locator('.hub-topbar .hub-theme-pill button')
    prefs.mode='hold-preference'
    with pp.expect_request(lambda r:r.method=='PUT' and r.url.endswith('hub-preferences')):
        themes.nth(1).click()
    themes.nth(3).click()

    batch=Workspace(browser,390)
    ip=batch.files('night-harbor')
    batch.block='import'
    btn(ip,'选择备份文件').scroll_into_view_if_needed()
    opened(ip)
    btn(ip,'确认导入').click()
    expect(btn(ip,'正在导入')).to_be_disabled()

    guest=Workspace(browser,390)
    guest.block='session'
    gp=guest.open(FILES+'kinetic')
    expect(gp.locator('.hub-error')).to_contain_text('核实账号',timeout=30000)
    measured(gp,fixture.SESSION,12)
    expect(gp.locator('.hub-data-content input')).to_have_count(0)
    expect(gp.locator('.hub-data-content')).not_to_contain_text('访客')
    capture(guest,gp,'session')
    guest.block=''
    btn(gp,'重新连接').click()
    expect(gp.locator('.hub-backup')).to_be_visible()
    guest.close()

    retry=btn(bp,'重新连接存档')
    expect(retry).to_be_enabled(timeout=27000)
    measured(note,LAB_STATE,20,frame=True)
    capture(bridge,bp,'bridge')
    bridge.block=''
    note.evaluate("() => window.dispatchEvent(new Event('online'))")
    retry.click()
    expect(retry).to_have_count(0)
    assert note.evaluate("() => HubStorage.status.state")=='saved'
    assert len(bridge.writes)==1
    bridge.close()

    expect(pp.locator('.hub-error')).to_contain_text('保存回执超时',timeout=27000)
    measured(pp,'/api/hub/state/hub-preferences',20)
    assert len(prefs.writes)==1
    capture(prefs,pp,'preferences')
    with pp.expect_response(lambda r:r.url.endswith('hub-preferences') and r.request.method=='GET'):
        btn(pp,'重新连接').click()
    with pp.expect_request(lambda r:r.method=='PUT' and r.url.endswith('hub-preferences')) as saved:
        themes.nth(0).click()
    assert saved.value.post_data_json['expectedRevision']==1
    prefs.close()

    expect(ip.locator('.hub-backup .hub-error')).to_contain_text('已确认导入 1 项',timeout=27000)
    measured(ip,IMPORT,20)
    expect(ip.locator('#backup-title')).to_have_count(0)
    assert len(batch.imports)==2
    expect(btn(ip,'重新核对')).to_be_in_viewport()
    capture(batch,ip,'import')
    batch.block=''
    with ip.expect_download():
        btn(ip,'导出云端存档').click()
    expect(btn(ip,'重新核对')).to_be_enabled()
    btn(ip,'重新核对').click()
    expect(ip.locator('.hub-import-list > div')).to_have_count(1)
    expect(ip.locator('.hub-import-list')).to_contain_text('工作空间偏好')
    assert len(batch.imports)==2
    btn(ip,'确认导入').click()
    expect(ip.locator('.hub-toast')).to_contain_text('已导入 1 项')
    assert [entry[2] for entry in batch.imports]==[0,0,0]
    batch.close()

    expect(ep.locator('.hub-backup .hub-error')).to_contain_text('超时',timeout=68000)
    measured(ep,EXPORT,60)
    expect(btn(ep,'重试导出')).to_be_enabled()
    expect(btn(ep,'重试导出')).to_be_in_viewport()
    assert not save.downloads
    capture(save,ep,'export')
    save.block=''
    with ep.expect_download() as backup:
        btn(ep,'重试导出').click()
    assert json.loads(backup.value.path().read_text(encoding='utf8'))==PAYLOAD
    save.close()


def ownership(browser,width):
    ws=Workspace(browser,width)
    ws.mode='fault'
    personal=ws.open('space=personal&style=classic')
    expect(personal.locator('.hub-error')).to_contain_text('核实账号',timeout=25000)
    expect(personal.locator('#workspace-calendar')).to_have_count(0)
    ws.mode=None
    btn(personal,'重新连接').click()
    expect(personal.locator('#workspace-calendar')).to_contain_text(fixture.TITLES[A])
    personal.close()
    print('PASS unknown personal identity',width,flush=True)
    page=ws.files('classic')
    for kind in ('preview','export','import'):
        ws.block=kind
        ws.held.clear()
        ws.imports.clear()
        if kind=='export':
            with page.expect_request('**'+EXPORT):
                btn(page,'导出云端存档').click()
        else:
            opened(page)
            if kind=='import':
                btn(page,'确认导入').click()
                expect(btn(page,'正在导入')).to_be_disabled()
            else:
                expect(btn(page,'正在读取')).to_be_disabled()
        ws.owner=B
        ws.block=''
        other=ws.open('space=personal&style=cozy')
        expect(other.locator('#workspace-calendar')).to_contain_text(fixture.TITLES[B])
        expect(page.locator('.hub-account-label')).to_have_text(fixture.NAMES[B])
        expect(btn(page,'导出云端存档')).to_be_enabled()
        expect(btn(page,'选择备份文件')).to_be_enabled()
        other.close()
        fixture.switch(ws,page,A)
        expect(page.locator('.hub-account-label')).to_have_text(fixture.NAMES[A])
        expect(btn(page,'选择备份文件')).to_be_enabled()
        assert len(ws.held)==1
        reply=PAYLOAD if kind=='export' else ws.states.get((A,LAB),{'values':{},'revision':0})
        with page.expect_response(lambda r:r.url.endswith({'preview':LAB_STATE,'export':EXPORT,'import':IMPORT}[kind])):
            ws.held.pop().fulfill(json=reply)
        page.evaluate("() => new Promise(resolve => requestAnimationFrame(()=>requestAnimationFrame(resolve)))")
        assert not ws.downloads
        assert len(ws.imports)==(2 if kind=='import' else 0)
        expect(page.locator('#backup-title,.hub-error')).to_have_count(0)
        print('PASS A-B-A',kind,width,flush=True)
    for kind,message in [('malformed','存档回执不完整'),('conflict','另一处更新')]:
        ws.block=kind
        before=len(ws.imports)
        opened(page)
        btn(page,'确认导入').click()
        expect(page.locator('.hub-error')).to_contain_text(message)
        expect(page.locator('#backup-title')).to_have_count(0)
        assert len(ws.imports)==before+1
        expect(btn(page,'重新核对')).to_be_in_viewport()
        if kind=='malformed':
            ws.states[A,'hub-preferences'].update(values={'save':'合成数据'},revision=1)
            btn(page,'重新核对').click()
            expect(page.locator('.hub-toast')).to_contain_text('无需再次导入')
            assert len(ws.imports)==before+1
        else:
            fixture.switch(ws,page,B)
            expect(page.locator('.hub-account-label')).to_have_text(fixture.NAMES[B])
            expect(btn(page,'重新核对')).to_have_count(0)
        print('PASS',kind,width,flush=True)
    ws.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('base')
    parser.add_argument('--out',type=Path,default=Path('outputs/v9/personal/transport'))
    parser.add_argument('--case',choices=['deadlines','ownership'])
    args=parser.parse_args()
    fixture.BASE,fixture.OUT=args.base.rstrip('/'),args.out
    assert urlsplit(fixture.BASE).hostname in ('127.0.0.1','localhost')
    fixture.OUT.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        chrome=pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        print('Chrome',chrome.version,flush=True)
        if args.case!='ownership':
            deadlines(chrome)
        if args.case!='deadlines':
            for width in (1280,390,320):
                ownership(chrome,width)
        chrome.close()
