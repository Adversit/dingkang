"""T63. Chrome, isolated profiles, read-only local previews and intercepted owner fixtures."""
import argparse
import csv
from io import StringIO
from pathlib import Path
import re
import runpy
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright


ROUTE = '/m/zhiliu-radar'
API = '/api/m/zhiliu-radar/radar'
TITLE = '今夜星光 · 观测简报'
BODY = '''title,summary,url
新一代的夜航系统,截取暗光观测的数据。,https://observatory.example.org/page?utm_medium=b#h7
新一代的夜航系统,对照部署细节。,https://observatory.example.org/page#h7
轨道测绘的开放数据,第七章附有可复现表格及观测点。,https://archive.example.org/source.pdf#page=7
飞过湖面的镜头,从 1 分 37 秒继续播放。,https://lens.example.org/watch?t=97
星图与旧灯塔,航海日记第三页。,https://archive.example.org/source.pdf#page=3
明日观察,跟进观测台的天气记录。,
私有材料待核实,此行不应交给读者,https://never.example/secret'''
ATTACK = '</template><script>document.title="改写"</script><img src="https://never.example/probe" onerror="alert(1)">'


def button(frame, label):
    return frame.get_by_role('button', name=label, exact=True)


def click(locator, mobile):
    if mobile:
        locator.tap()
    else:
        locator.click()


def width(scope):
    actual = scope.locator('body').evaluate(
        'b=>[b.ownerDocument.documentElement.scrollWidth,b.ownerDocument.documentElement.clientWidth]')
    assert actual[0] <= actual[1] + 1, ('overflow', actual)


def upload(frame, name, payload):
    frame.locator('input[type=file]').set_input_files({
        'name': name, 'mimeType': 'text/plain',
        'buffer': payload if isinstance(payload, bytes) else payload.encode('utf-8'),
    })


def download(page, frame, action, path, mobile=False):
    with page.expect_download() as pending:
        click(button(frame, action), mobile)
    file = pending.value
    assert file.suggested_filename.endswith(path.suffix)
    file.save_as(path)
    return path.read_text(encoding='utf-8')


def offline(browser, dest, viewport):
    ctx = browser.new_context(viewport=viewport, offline=True)
    page = ctx.new_page()
    requests, errors = [], []
    page.on('request', lambda r: requests.append(r.url) if not r.url.startswith('file:') else None)
    page.on('pageerror', lambda error: errors.append(str(error)))
    try:
        page.goto(dest.resolve().as_uri())
        expect(page.locator('script,img,iframe,form,object,embed,[onerror],[onclick],[onload]')).to_have_count(0)
        expect(page.locator('h1')).to_have_text(TITLE)
        expect(page.locator('article')).to_have_count(5)
        expect(page.locator('#story-1 h2')).to_have_text('轨道测绘的开放数据')
        expect(page.locator('#story-2 p')).to_have_text('复核附录 B，已确认引文。')
        hrefs = page.locator('a').evaluate_all('as=>as.map(a=>a.href)')
        assert hrefs == [
            'https://archive.example.org/source.pdf#page=7',
            'https://observatory.example.org/page#h7',
            'https://lens.example.org/watch?t=97',
            'https://archive.example.org/source.pdf#page=3',
        ], hrefs
        width(page)
        page.screenshot(path=dest.with_suffix('.png'), full_page=True)
        scope = page.locator('#scope')
        scope.select_option(label='archive.example.org · 2 条')
        expect(page.locator('article:visible')).to_have_count(2)
        expect(page.locator('article:visible h2')).to_have_text(['轨道测绘的开放数据','星图与旧灯塔'])
        scope.select_option(label='未附链接 · 1 条')
        expect(page.locator('article:visible h2')).to_have_text('明日观察')
        scope.select_option('a2')
        expect(page.locator('article:visible h2')).to_have_text('飞过湖面的镜头')
        width(page)
        page.screenshot(path=dest.with_name(dest.stem+'-filter.png'))
        page.emulate_media(media='print')
        expect(page.locator('article:visible')).to_have_count(5)
        expect(scope).not_to_be_visible()
        width(page)
        assert not requests and not errors, (requests, errors)
    finally:
        ctx.close()


def fixture(browser, base, viewport, role):
    mobile = viewport['width'] <= 390
    ctx = browser.new_context(viewport=viewport, has_touch=mobile, is_mobile=mobile,
        service_workers='block', reduced_motion='reduce' if mobile else 'no-preference')
    p = ctx.new_page()
    p.set_default_timeout(9000)
    unexpected, posts, errors = [], [], []
    p.on('pageerror', lambda e:errors.append(str(e)))
    p.on('dialog', lambda d:d.dismiss())
    data = runpy.run_path(str(Path(__file__).with_name('verify-tools-v7.py')))['feed_data']()
    data.update(user={'name':'私有用户名'}, model={'connected':True}, sources=[{
        'id':'private-source', 'enabled':1, 'quality':27, 'official':1, 'kind':'rss',
        'name':'私有来源', 'category':'软件工程', 'url':'https://feeds.example.org/items',
    }])
    data['events'][0]['reason'] = '私有推荐原因'
    data['events'][0]['id'] = 'private-event'
    role_state = [role]

    def inspect(route):
        req = route.request
        path = urlsplit(req.url).path
        if not req.url.startswith(base+'/'):
            unexpected.append(('outside',req.url))
            return route.abort()
        if req.method not in ('GET','HEAD'):
            if role == 'owner' and path == API and req.method == 'POST':
                payload = req.post_data_json
                posts.append(payload)
                if payload['action'] == 'source-add':
                    return route.fulfill(status=400, json={'error':'测试反馈 · 来源尚未允许'})
                if payload['action'] == 'source-test':
                    return route.fulfill(json={'ok':True,'count':2})
                if payload['action'] == 'digest-save':
                    return route.fulfill(status=409,json={'error':'简报版本冲突'})
            unexpected.append((req.method,path))
            return route.abort()
        if path == API:
            if role_state[0] == 'owner':
                return route.fulfill(json=data)
            if role_state[0] == 'error':
                role_state[0] = 'guest'
                return route.fulfill(status=503,json={'error':'测试断网'})
            if role_state[0] == 'restricted':
                return route.fulfill(status=403,json={'error':'受限'})
        if 'private-' in req.url or 'example.org' in req.url or '/models' in path:
            unexpected.append((req.method,req.url))
            return route.abort()
        return route.continue_()

    ctx.route('**/*', inspect)
    p.goto(base+('/?app=zhiliu-radar&style=classic' if role=='guest' else ROUTE),
           wait_until='domcontentloaded', timeout=30000)
    frame = p.frame_locator('iframe.hub-frame, .hub-frame-wrap iframe').first if role=='guest' else p
    return ctx, p, frame, unexpected, posts, errors


def reader(browser, base, out, viewport):
    mobile = viewport['width'] < 600
    prefix = 'reader-'+str(viewport['width'])
    ctx, p, f, unexpected, posts, errors = fixture(browser, base, viewport, 'guest')
    try:
        t = f.locator('#zl-material')
        t.wait_for(timeout=30000)
        expect(f.locator('.zl-proof-title')).to_contain_text('示例素材')
        width(f)
        p.screenshot(path=out/(prefix+'-start.png'))
        with p.expect_file_chooser() as pending:
            click(button(f,'导入文件'), mobile)
        pending.value.set_files({'name':'private-local-filename.csv','mimeType':'text/csv',
                                 'buffer': ('\ufeff'+BODY).encode('utf-8')})
        expect(f.locator('.zl-proof li')).to_have_count(6)
        expect(f.locator('.zl-site-chart')).to_contain_text('合并 1 条重复稿')
        expect(f.locator('.zl-proof li').first).to_contain_text('对照部署细节')
        expect(f.locator('.zl-proof-title')).not_to_contain_text('示例素材')
        f.get_by_label('简报标题').fill(TITLE)
        f.locator('.zl-proof input[type=checkbox]').last.uncheck()
        expect(f.locator('.zl-press-actions')).to_contain_text('已选 5 条')
        width(f)
        p.screenshot(path=out/(prefix+'-edition.png'))
        if not mobile:
            box=button(f,'网页版').bounding_box()
            assert box['y']+box['height'] <= viewport['height'], box
        click(f.locator('.zl-sources summary').first, mobile)
        click(button(f,'原稿第 3 行'), mobile)
        assert t.evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)') == BODY.splitlines()[2]
        click(f.locator('.zl-site-chart button').filter(has_text='archive.example.org'), mobile)
        expect(f.locator('.zl-proof li')).to_have_count(2)
        click(button(f,'上移第4条'), mobile)
        expect(f.locator('.zl-proof li').first).to_contain_text('星图与旧灯塔')
        click(button(f,'下移第2条'), mobile)
        expect(f.locator('.zl-proof li').first).to_contain_text('轨道测绘的开放数据')
        click(button(f,'显示全部'), mobile)
        search=f.get_by_label('查找稿件')
        search.fill('t=97')
        expect(f.locator('.zl-proof li')).to_have_count(1)
        expect(f.locator('.zl-proof li')).to_contain_text('湖面')
        search.fill('不存在的文字')
        expect(f.locator('.zl-filter-note')).to_contain_text('当前显示 0 条')
        click(button(f,'显示全部'), mobile)
        edit = button(f,'编辑第1条摘要')
        if mobile:
            edit.tap()
        else:
            edit.focus()
            p.keyboard.press('Enter')
        f.get_by_label('第1条摘要', exact=True).fill('复核附录 B，已确认引文。')
        click(edit,mobile)
        click(button(f,'上移第2条'),mobile)
        search.fill('轨道')
        expect(f.locator('.zl-proof li')).to_have_count(1)
        md=download(p,f,'下载',out/(prefix+'.md'),mobile)
        assert '## 1. 轨道测绘' in md and '## 5. 明日观察' in md
        assert 'page=7' in md and 'page=3' in md and '待核实' not in md
        dest=out/(prefix+'.html')
        html=download(p,f,'网页版',dest,mobile)
        for excluded in ['private-', '待核实','never.example','截取暗光','utm_medium','示例素材']:
            assert excluded not in html,excluded
        offline(browser,dest,viewport)
        stored = t.evaluate("""t=>{const w=t.ownerDocument.defaultView;
            return [w.sessionStorage,w.localStorage].some(s=>Object.values(s).some(v=>/轨道测绘|今夜星光|archive.example/.test(v)))}""")
        assert not stored
        # Use a fresh page with no prior local state. Restoring must work with only the file.
        p.reload(wait_until='domcontentloaded')
        t.wait_for(timeout=15000)
        upload(f,'交接稿.html',html)
        expect(f.get_by_label('简报标题')).to_have_value(TITLE)
        expect(f.locator('.zl-proof li')).to_have_count(5)
        assert md==download(p,f,'下载',out/(prefix+'-again.md'),mobile)
        click(button(f,'上移第2条'),mobile)
        changed=download(p,f,'网页版',out/(prefix+'-again.html'),mobile)
        assert changed!=html and changed.index('新一代的夜航系统')<changed.index('轨道测绘')
        assert not unexpected and not posts and not errors, (unexpected,posts,errors)
        print('PASS',prefix,'guest • offline HTML • full print • round trip',flush=True)
    except Exception:
        p.screenshot(path=out/(prefix+'-failure.png'))
        raise
    finally:
        ctx.close()


def invalid_input(browser, base, out):
    ctx, p, f, unexpected, posts, errors = fixture(browser,base,{'width':1280,'height':810},'restricted')
    try:
        field=f.locator('#zl-material')
        field.wait_for()
        expect(f.locator('.zl-press>header')).to_contain_text('仅对站主开放')
        doc=StringIO()
        writer=csv.writer(doc)
        writer.writerow(['title','summary','url'])
        writer.writerow(['完整引用',ATTACK,'https://archive.example.org/?a=1&b=2#page=42'])
        upload(f,'attack.csv',doc.getvalue())
        expect(f.locator('.zl-proof li')).to_have_count(1)
        expect(f.locator('.zl-clip-summary')).to_have_text(ATTACK)
        expect(f.locator('.zl-proof script,.zl-proof img')).to_have_count(0)
        f.get_by_label('简报标题').fill('<script>标题</script>')
        exported=out/'inert.html'
        html=download(p,f,'网页版',exported)
        assert '<script' not in html and '<img' not in html
        assert html.count('</template>')==1
        preview=browser.new_context(offline=True)
        try:
            proof=preview.new_page()
            proof.on('request',lambda r:unexpected.append(r.url) if not r.url.startswith('file:') else None)
            proof.goto(exported.resolve().as_uri())
            expect(proof.locator('article p')).to_have_text(ATTACK)
            expect(proof.locator('h1')).to_have_text('<script>标题</script>')
            expect(proof.locator('script,iframe,img,object,embed,form,[onclick],[onload],[onerror]')).to_have_count(0)
        finally:
            preview.close()
        original=field.input_value()
        malformed=html.replace('"sources":["https://archive.example.org','"sources":["javascript:alert(1)')
        for filename,body,reason in [
            ('empty.txt','','没有'), ('bad.exe','x','格式'), ('bad.html',ATTACK,'知流'),
            ('fake.html',malformed,'知流'), ('latin.txt',b'\xff\x9a','UTF-8'),
            ('large.md',b'x'*(1024*1024+1),'1 MiB'),
            ('rows.tsv','标题\t链接\n'+'a\thttps://x.example\n'*301,'300'),
            ('quotes.csv','title,url\n"abc,https://x','第 2 行'),
            ('unsafe.csv','title,url\nabc,https://reader:secret@archive.example','第 2 行'),
        ]:
            upload(f,filename,body)
            expect(f.locator('.zl-press-error')).to_contain_text(reason)
            assert field.input_value()==original
            expect(f.locator('.zl-clip-summary')).to_have_text(ATTACK)
        upload(f,'replaced.txt','用户拒绝替换')
        expect(f.locator('.zl-press-error')).to_have_count(0)
        assert field.input_value()==original
        # Freeze only the file read, then exercise a real earlier read completing after an edit.
        p.evaluate("""() => {
            const read=File.prototype.arrayBuffer;
            File.prototype.arrayBuffer=function(){
                return new Promise(resolve=>{window.releaseFile=()=>resolve(read.call(this))})
            }
        }""")
        upload(f,'late.txt','不应替换')
        expect(button(f,'正在读取')).to_be_disabled()
        field.fill('稍后输入的稿件')
        p.evaluate('window.releaseFile()')
        expect(f.locator('.zl-press-error')).to_contain_text('新的输入')
        expect(field).to_have_value('稍后输入的稿件')
        field.fill('title,url\n错误,javascript:alert(1)')
        expect(button(f,'网页版')).to_be_disabled()
        field.fill('云端链接 https://reader:secret@private.example/path\n[原始资料](https://archive.example.org/#section)')
        expect(f.locator('.zl-sources a')).to_have_count(1)
        assert 'secret' not in download(p,f,'下载',out/'safe.md')
        long_text='\n'.join('长篇故事 · 第%d条 https://book.example.com/data?p=%d'%(i,i) for i in range(1,101))
        field.fill(long_text)
        for index in [12,90]:
            button(f,'原稿第 '+str(index)+' 行').click()
            start,span,height,selected=field.evaluate('e=>[e.scrollTop,e.scrollHeight,e.clientHeight,e.value.slice(e.selectionStart,e.selectionEnd)]')
            assert selected==long_text.splitlines()[index-1] and start <= index*span/100 <= start+height, (index,start,span,height)
            p.screenshot(path=out/f'long-line-{index}.png')
        multiline='第一篇,"前半句\n后半句",https://example.org/one'
        field.fill('title,summary,url\n'+multiline+'\n第二篇,末句,https://example.org/two')
        button(f,'原稿第 2 行').click()
        assert field.evaluate('e=>e.value.slice(e.selectionStart,e.selectionEnd)')==multiline
        field.fill('https://paper.example/2026/ice#one\nhttps://paper.example/2026/cloud#two')
        expect(f.locator('.zl-sources').first).to_contain_text('/2026/ice#one')
        button(f,'编辑第1条摘要').click()
        f.get_by_label('第1条标题', exact=True).fill('冰川观测')
        expect(field).to_have_value('https://paper.example/2026/ice#one\nhttps://paper.example/2026/cloud#two')
        f.get_by_label('第1条摘要', exact=True).fill('引用 https://alice:private@paper.example/path')
        p.evaluate("""Object.defineProperty(navigator, 'clipboard', {value:{
            writeText:()=>Promise.reject(new Error('fixture denied'))}})""")
        button(f,'复制简报').click()
        expect(f.locator('.zl-press-actions')).to_contain_text('无法访问剪贴板')
        assert p.evaluate("typeof window.HubBeforeLeave==='function'")
        retitled=download(p,f,'网页版',out/'retitled.html')
        assert '冰川观测' in retitled and 'alice:private' not in retitled
        assert not unexpected and not posts and not errors, (unexpected,posts,errors)
        print('PASS invalid formats • size • hostile data • replacement cancellation • race',flush=True)
    except Exception:
        p.screenshot(path=out/'invalid-failure.png')
        raise
    finally:
        ctx.close()


def owner(browser, base, out, viewport):
    ctx, p, f, unexpected, posts, errors = fixture(browser,base,viewport,'owner')
    prefix='owner-'+str(viewport['width'])
    try:
        button(f,'加入选编').first.click()
        f.locator('.zl-local-upload>summary').click()
        material='通勤笔记｜补充引文 https://example.org/article/0?utm_source=x\n会议记录｜会后资料 https://archive.example.org/note#ref'
        f.locator('#zl-material').fill(material)
        expect(f.locator('.zl-press-actions')).to_contain_text('已选 2 条')
        f.locator('.zl-edition summary').click()
        expect(f.get_by_label('第1条摘要', exact=True)).to_have_value(re.compile('补充引文'))
        button(f,'移除第2条').click()
        expect(f.locator('.zl-press-actions')).to_contain_text('已选 1 条')
        button(f,'恢复移除的本地稿件').click()
        button(f,'上移第2条').click()
        f.get_by_label('第1条摘要', exact=True).fill('编辑稿专用 · 归档页')
        width(f)
        p.screenshot(path=out/(prefix+'.png'))
        html=download(p,f,'网页版',out/(prefix+'.html'))
        assert html.index('会议记录') < html.index('通勤中的离线阅读体验')
        assert '编辑稿专用 · 归档页' in html and 'note#ref' in html and '补充引文' in html
        for blocked in ['私有来源','私有用户名','私有推荐原因','private-event','会后资料','电子书的排版选择']:
            assert blocked not in html,blocked
        button(f,'每日简报').click()
        button(f,'编辑内容').click()
        f.locator('.zl-digest-editor').fill('编辑部草稿')
        button(f,'今日精选').click()
        f.locator('.zl-local-upload>summary').click()
        expect(f.locator('#zl-material')).to_have_value(material)
        f.locator('.zl-edition summary').click()
        expect(f.get_by_label('第1条摘要',exact=True)).to_have_value('编辑稿专用 · 归档页')
        assert not posts, posts
        button(f,'移除第2条').click()
        button(f,'加入选编').first.click()
        reselected=download(p,f,'下载',out/(prefix+'-reselected.md'))
        assert '通勤中的离线阅读体验' in reselected
        assert '补充引文' not in reselected, 'a removed local duplicate re-entered the native selection'
        button(f,'每日简报').click()
        expect(f.locator('.zl-digest-editor')).to_have_value('编辑部草稿')
        button(f,'保存简报').click()
        expect(f.locator('.zl-alert')).to_contain_text('简报版本冲突')
        expect(f.locator('.zl-digest-editor')).to_have_value('编辑部草稿')
        button(f,'信源管理').click()
        f.locator('.zl-source-custom summary').click()
        f.get_by_placeholder('信源名称',exact=False).fill('测试投稿')
        f.get_by_placeholder('订阅地址',exact=False).fill('https://feeds.example.org/new')
        button(f,'添加信源').click()
        expect(f.locator('.zl-alert')).to_contain_text('来源尚未允许')
        expect(f.get_by_placeholder('信源名称',exact=False)).to_have_value('测试投稿')
        expect(f.get_by_placeholder('订阅地址',exact=False)).to_have_value('https://feeds.example.org/new')
        button(f,'测试连通').click()
        expect(f.locator('.zl-toast')).to_contain_text('测试连接完成')
        assert [row['action'] for row in posts]==['digest-save','source-add','source-test']
        assert all(re.fullmatch('[0-9a-f]{24}',row['requestId']) for row in posts)
        assert posts[0]['content']=='编辑部草稿' and posts[0]['id']=='edition'
        assert posts[1]['source']==dict(name='测试投稿',url='https://feeds.example.org/new',
            kind='rss',category='AI 产品',official=False,quality=20)
        assert posts[2]['source']==dict(name='私有来源',url='https://feeds.example.org/items',
            kind='rss',category='软件工程',official=True,quality=27)
        assert all('会议记录' not in str(r) and '补充引文' not in str(r) for r in posts)
        assert not unexpected and not errors,(unexpected,errors)
        print('PASS',prefix,'mixed edition • draft conflict • intercepted source actions',flush=True)
    except Exception:
        p.screenshot(path=out/(prefix+'-failure.png'))
        raise
    finally:
        ctx.close()


def retry(browser, base):
    ctx,p,f,unexpected,posts,errors=fixture(browser,base,{'width':390,'height':844},'error')
    try:
        expect(f.locator('.zl-access')).to_contain_text('暂时无法读取')
        button(p,'重新连接').tap()
        expect(p.locator('#zl-material')).to_be_visible()
        assert not unexpected and not posts and not errors,(unexpected,posts,errors)
        print('PASS 503 + reconnect to guest',flush=True)
    finally:
        ctx.close()


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('base',nargs='?',default='http://127.0.0.1:5175')
    parser.add_argument('--out',type=Path,default=Path('outputs/v7/press'))
    parser.add_argument('--only',choices=['reader','owner','invalid','retry'])
    args=parser.parse_args()
    args.base=args.base.rstrip('/')
    if urlsplit(args.base).hostname not in {'localhost','127.0.0.1'}:
        parser.error('Use local fixtures only')
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as engine:
        browser=engine.chromium.launch(channel='chrome')
        print('Chrome',browser.version,flush=True)
        try:
            for w,h in [(1280,800),(390,844),(320,680)]:
                viewport={'width':w,'height':h}
                if args.only in [None,'reader']:
                    reader(browser,args.base,args.out,viewport)
                if args.only in [None,'owner']:
                    owner(browser,args.base,args.out,viewport)
            if args.only in [None,'invalid']:
                invalid_input(browser,args.base,args.out)
            if args.only in [None,'retry']:
                retry(browser,args.base)
        finally:
            browser.close()


if __name__=='__main__':
    main()
