"""Check the public account boundary and the private data center with ephemeral fixtures."""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
import json
import re
import subprocess

from playwright.sync_api import expect, sync_playwright

parser = ArgumentParser()
parser.add_argument('--base', default='http://127.0.0.1:5173')
parser.add_argument('--out', default='outputs/v7/access')
parser.add_argument('--cases', nargs='+', choices=['guest','files','public'], default=['guest','files'])
parser.add_argument('--widths', nargs='+', type=int, default=[320,1440])
parser.add_argument('--themes', nargs='+', default=['classic','night-harbor','kinetic','cozy'])
args = parser.parse_args()
base = args.base.rstrip('/')
out = Path(args.out)
out.mkdir(exist_ok=True, parents=True)
if urlsplit(base).hostname not in ('localhost','127.0.0.1') and set(args.cases) != {'public'}:
    raise SystemExit('Only --cases public is supported outside localhost')
expect.set_options(timeout=10000)
saved = []
owners = ['fixture-1','fixture-2']
search_term = '手册%_!'
fixture = {'format':'dingkang-hub-state-backup','version':1,'modules':[
    {'moduleId':'hub-preferences','values':{'favorites':'<img src=x onerror=window.localFileRan=true>'}}]}
legacy = subprocess.check_output(['node','--input-type=module','-e',
    "import {freshProfile} from './public/apps/pocket-arcade-ten/rogue/data.mjs'; console.log(JSON.stringify(freshProfile()))"])


def button(el, name):
    return el.get_by_role('button', name=name, exact=True)


def set_file(el, text, name='local.json'):
    el.set_input_files(dict(name=name, mimeType='application/json',
                            buffer=text if isinstance(text, bytes) else text.encode('utf8')))


def fits(p):
    assert p.evaluate('document.documentElement.scrollWidth <= innerWidth+1'), p.url
    assert p.locator('.hub-data-content').evaluate('el=>el.scrollWidth<=el.clientWidth+2'), p.url


def snapshot(p, name):
    p.screenshot(path=out/(name+'.jpg'), quality=86, caret='initial', full_page=True)


def account_controls(p, label):
    if p.locator('.hub-account-trigger').is_visible():
        p.locator('.hub-account-trigger').click()
    else:
        button(p, '导航与账号').click()
        button(p.locator('#hub-mobile-nav'), '外观与账号').click()
    dialog = p.locator('dialog.hub-settings')
    expect(button(dialog, label)).to_be_visible()
    assert dialog.evaluate('el=>el.scrollWidth<=el.clientWidth+1')
    button(dialog, '关闭外观设置').click()


def guest(p, env, name):
    panel = p.locator('.hub-data-content')
    label = {'owner':'站主登录','chatgpt':'使用 ChatGPT 登录',None:'登录工作空间'}[env['hint']]
    expect(button(panel,label)).to_be_visible()
    if env['hint'] == 'owner':
        expect(panel).to_contain_text('当前仅站主')
    assert not panel.locator('button:disabled').count()
    assert not panel.locator('.hub-files,.hub-backup').count()
    fits(p)
    account_controls(p, label)
    picker = panel.locator('input[type=file]')
    before = env['api'][:]
    for data, problem in [('', '没有存档内容'), ('<html>', 'JSON'), ('{}', '识别')]:
        set_file(picker, data)
        expect(panel.get_by_role('alert')).to_contain_text(problem)
    picker.evaluate("""el=>{
      const transfer=new DataTransfer();
      transfer.items.add(new File([new Uint8Array(34*1024*1024+1)], 'limit.json'));
      el.files=transfer.files;el.dispatchEvent(new Event('change',{bubbles:true}))
    }""")
    expect(panel.get_by_role('alert')).to_contain_text('34 MiB')
    set_file(picker, legacy)
    expect(panel.get_by_role('status')).to_contain_text('灰烬远征')
    set_file(picker, json.dumps(fixture))
    expect(panel.get_by_role('status')).to_contain_text('工作空间偏好')
    expect(panel.get_by_role('status')).to_contain_text('1 条记录')
    assert 'onerror' not in panel.inner_text() and not p.evaluate('window.localFileRan')
    fits(p)
    snapshot(p, name)
    button(panel, '清空').click()
    expect(panel.get_by_role('status')).to_have_count(0)
    assert env['api'] == before and not any('/files' in path for path in before)
    set_file(picker, json.dumps(fixture))
    expect(panel.get_by_role('status')).to_be_visible()
    button(panel, '本机排期').click()
    expect(p.locator('#hub-workspace-calendar')).to_be_visible()
    p.go_back()
    expect(button(panel, label)).to_be_visible()
    expect(panel.get_by_role('status')).to_have_count(0)
    p.route(re.compile(r'/(auth/workspace|signin-with-chatgpt)\?'), lambda r:r.fulfill(body='test landing'))
    button(panel, label).click()
    p.wait_for_url(re.compile(r'/(auth/workspace|signin-with-chatgpt)\?'))
    back = parse_qs(urlsplit(p.url).query)['return_to'][0]
    assert parse_qs(urlsplit(back).query).get('view') == ['data'] and back.startswith('/?'), back


def file_data(n, title):
    return dict(id=f'10000000-0000-4000-8000-{n:012}',moduleId='hub-preferences',name=title,
                size=len(b'unique bytes') if n==1 else 12345678,createdAt='2026-12-19T00:00:00Z',mimeType='application/pdf')


def intercept(route, env):
    req = route.request
    parts = urlsplit(req.url)
    path, params = parts.path, parse_qs(parts.query)
    env['api'].append(req.method+' '+path)
    current = env['current']
    if path=='/api/hub/session':
        hint = {'X-Workspace-Login':env['hint']} if env['hint'] else {}
        return route.fulfill(headers=hint, json=dict(authenticated=bool(current),userId=current,displayName='演示成员' if current else None))
    if path=='/api/hub/health':
        return route.fulfill(json={'ok':True})
    if path.startswith('/api/hub/state/') or path=='/api/hub/calendar':
        return route.fulfill(json=dict(values={},revision=0,updatedAt=None))
    if path.startswith('/api/hub/files/'):
        assert req.headers.get('x-hub-user-id')==current
        if env.get('downloadFail', True):
            env['downloadFail']=False
            return route.fulfill(status=503,json={'error':'try later'})
        return route.fulfill(body='unique bytes',headers={'Content-Disposition':'attachment; filename="old.pdf"'},content_type='application/octet-stream')
    if path!='/api/hub/files':
        env['unexpected'].append(req.method+' '+path)
        return route.fulfill(status=404, json={'error':'unknown endpoint'})
    if req.headers.get('x-hub-user-id')!=current:
        return route.fulfill(status=401, json={'error':'session expired'})
    if req.method=='POST':
        env['uploaded'].append(req.post_data_buffer)
        if len(env['uploaded'])==1:
            return route.fulfill(status=413, body='too large')
        return route.fulfill(status=201, json={'file':file_data(3,'saved.pdf')})
    env['list'].append(params)
    before = params.get('before')
    q = params.get('q',[''])[0]
    if q=='迟到':
        env['late']=route
        return
    if before and env['fail']:
        code = env.pop('fail')
        env['fail']=0
        return route.fulfill(status=code, json={'error':'test failure'})
    rows = []
    if current==owners[1]:
        rows=[file_data(2,'第二个账号.pdf')]
    elif not q:
        rows=[file_data(5,'跨地区合作项目第一版简报及其附件草稿.pdf')]
        if len(env['uploaded'])>1:
            rows.insert(0,file_data(3,'saved.pdf'))
    elif q==search_term:
        rows=[file_data(4, q+'第二版.pdf')] if not before else [file_data(1, q+'初版.pdf')]
    more = bool(rows and q and not before)
    route.fulfill(json=dict(files=rows,hasMore=more,nextBefore=rows[0]['id'] if more else None))


def files(p, env, name):
    panel=p.locator('.hub-files')
    find=panel.get_by_role('textbox', name='按文件名搜索')
    rows=panel.locator('.hub-file-row')
    expect(rows).to_have_count(1)
    expect(rows).to_contain_text('跨地区')
    fits(p)
    initial=len(env['list'])
    find.fill('  '+search_term+' ')
    assert len(env['list'])==initial
    find.press('Enter')
    more=button(panel,'加载更早的文件')
    expect(more).to_be_visible()
    assert env['list'][initial:]==[dict(q=[search_term])]
    env['fail']=503
    more.click()
    expect(button(panel,'重试')).to_be_visible()
    expect(rows).to_have_count(1)
    button(panel,'重试').click()
    expect(rows).to_have_count(2)
    expect(rows.last).to_contain_text('初版')
    assert env['list'][-1]==env['list'][-2]==dict(q=[search_term],before=[file_data(4,'')['id']])
    download=button(rows.last, '下载'+search_term+'初版.pdf')
    download.click()
    expect(rows.last.get_by_role('alert')).to_be_visible()
    with p.expect_download() as saving:
        download.click()
    assert saving.value.suggested_filename==search_term+'初版.pdf'
    assert saving.value.path().read_bytes()==b'unique bytes'
    expect(rows.last.get_by_role('alert')).to_have_count(0)
    p.evaluate('window.scrollTo(0,0)')
    fits(p)
    snapshot(p, name)
    find.press('Enter')
    env['fail']=400
    more.click()
    button(panel,'重新读取').click()
    expect(more).to_be_visible()
    assert 'before' not in env['list'][-1]
    find.fill('迟到')
    with p.expect_request(lambda req:parse_qs(urlsplit(req.url).query).get('q')==['迟到']):
        find.press('Enter')
    find.fill('没有匹配')
    button(panel,'查找').click()
    expect(button(panel,'查看全部')).to_be_visible()
    env['late'].fulfill(json=dict(files=[file_data(9,'过期结果.pdf')],hasMore=False,nextBefore=None))
    button(panel,'查看全部').click()
    expect(rows).to_contain_text('跨地区')
    find.fill(search_term)
    find.press('Enter')
    expect(more).to_be_visible()
    picker = panel.locator('input[type=file]')
    set_file(picker, '')
    expect(panel.get_by_role('alert')).to_contain_text('空的')
    limit=4 if env['hint'] else 25
    picker.evaluate("""(el,max)=>{
        const transfer=new DataTransfer();transfer.items.add(new File([new Uint8Array(max+1)],'limit.bin'));
        el.files=transfer.files;el.dispatchEvent(new Event('change',{bubbles:true}))
    }""",limit*1024*1024)
    expect(panel.get_by_role('alert')).to_contain_text(str(limit)+' MiB')
    assert not env['uploaded']
    set_file(picker,'payload','saved.pdf')
    expect(panel.get_by_role('alert')).to_contain_text('超出服务限制')
    set_file(picker,'payload','saved.pdf')
    expect(rows.first).to_contain_text('saved.pdf')
    expect(find).to_have_value('')
    assert b'hub-preferences' in env['uploaded'][1] and b'payload' in env['uploaded'][1]
    assert 'saved.pdf' not in p.url and 'before' not in p.url
    env['current']=owners[1]
    button(p,'刷新').click()
    expect(p.locator('.hub-error')).to_contain_text('登录状态已变更')
    expect(rows).to_have_count(0)
    expect(p.locator('.hub-backup')).to_have_count(0)
    button(p,'重新连接').click()
    expect(rows).to_have_count(1)
    expect(rows.first).to_contain_text('第二个账号')
    assert 'saved.pdf' not in p.locator('body').inner_text()


def public(p, env, name):
    panel=p.locator('.hub-data-content')
    expect(button(panel,'站主登录')).to_be_visible()
    assert not panel.locator('.hub-files,.hub-backup').count()
    fits(p)
    snapshot(p,name)
    button(panel,'站主登录').click()
    p.wait_for_url(re.compile(r'/auth/workspace\?'))
    expect(p.get_by_role('heading',name='站主登录')).to_be_visible()
    assert not p.locator('[data-oai-siwc-button]').count()
    assert p.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    snapshot(p,name+'-login')


with sync_playwright() as pw:
    b=pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
    for kind in args.cases:
        for i,theme in enumerate(args.themes):
            for width in args.widths:
                name=f'{kind}-{theme}-{width}'
                env=dict(api=[],current=owners[0] if kind=='files' else None,hint=['owner','chatgpt',None,'owner'][i%4],
                         uploaded=[],list=[],fail=0,unexpected=[])
                page=b.new_page(viewport={'width':width,'height':720 if width<370 else 900},has_touch=width<560,is_mobile=width<560,
                                accept_downloads=True,reduced_motion='reduce',service_workers='block')
                page.set_default_timeout(10000)
                errors=[]
                page.on('pageerror',lambda err:errors.append(str(err)))
                if kind!='public':
                    page.route('**/api/**',lambda route:intercept(route,env))
                try:
                    page.goto(f'{base}/?space=personal&view=data&style={theme}',wait_until='domcontentloaded')
                    {'guest':guest,'files':files,'public':public}[kind](page,env,name)
                    assert not errors and not env['unexpected'],(errors,env['unexpected'])
                    saved.append(name)
                    print('OK',name,flush=True)
                except Exception as failure:
                    print(name,env['api'][-10:],errors,flush=True)
                    try:
                        snapshot(page,name+'-fail')
                    except Exception as evidence_failure:
                        failure.add_note('Snapshot also failed: '+str(evidence_failure))
                    raise
                finally:
                    page.close()
    b.close()
(out/'results.json').write_text(json.dumps(saved,indent=2),encoding='utf8')
print('Passed',len(saved))
