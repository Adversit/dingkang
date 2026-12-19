"""Local Chrome checks for production-facing porcelain UX, QR and physical exports.

python -X utf8 scripts/verify-porcelain.py http://127.0.0.1:5173 [routes input files fallback finish]
Uses Playwright, NumPy and OpenCV. Launch the local site separately.
"""
from contextlib import contextmanager
from itertools import combinations
import json
from pathlib import Path
import re
import struct
import sys
from urllib.parse import parse_qs, urlencode, urlsplit

import cv2
import numpy as np
from playwright.sync_api import sync_playwright, expect

BASE = sys.argv[1].rstrip('/') if len(sys.argv) > 1 else 'http://127.0.0.1:5173'
if urlsplit(BASE).hostname not in {'localhost', '127.0.0.1', '::1'}:
    raise SystemExit('This test expects an isolated local guest site.')
OUT = Path('outputs/v7/porcelain-browser')
OUT.mkdir(parents=True, exist_ok=True)
DIRECT = '/?space=play&demo=porcelain'
ORIGINAL = '1.0.57.43.92.02354213'
CUSTOM = '1.2.15.21.116.01234567'
MARK = 'PRIVATE_FIXTURE_ONLY_709'
SHAPES = {'plum': '梅瓶', 'pear': '玉壶春', 'bowl': '花口钵'}
GLAZES = {'midnight': '霁蓝描金', 'snow': '青花白瓷', 'jade': '青釉流霞'}
HEIGHT = {'plum': 180, 'pear': 160, 'bowl': 100}
FORMATS = {'png': '保存纪念卡', 'glb': '下载数字模型', 'stl': '下载打样文件'}
# Read the real output graph in a side branch, with no microphone or OS clipboard.
PROBE = """
window.probe={monitors:[],draws:0,clipboard:null,denied:false};
Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async text=>{
  if(probe.denied)throw new Error('clipboard disabled');
  probe.clipboard=text;
}}});
const connect=AudioNode.prototype.connect;
AudioNode.prototype.connect=function(dest,...args){
  const result=connect.call(this,dest,...args);
  if(dest===this.context.destination&&this instanceof GainNode){
    const monitor=this.context.createAnalyser();
    probe.monitors.push(monitor);
    connect.call(this,monitor);
  }
  return result;
};
window.peak=()=>{
  const m=probe.monitors.at(-1);
  if(!m||m.context.state!=='running')return 0;
  const values=new Float32Array(m.fftSize);
  m.getFloatTimeDomainData(values);
  return Math.max(...values.map(Math.abs));
};
if(window.WebGL2RenderingContext){
  const draw=WebGL2RenderingContext.prototype.drawElements;
  WebGL2RenderingContext.prototype.drawElements=function(...args){
    if(this.canvas.dataset.light)probe.draws++;
    return draw.apply(this,args);
  };
}
"""


def button(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def recipe(lens=ORIGINAL, shape='plum', glaze='midnight'):
    return DIRECT + '&' + urlencode({'lens': lens, 'shape': shape, 'glaze': glaze})


def shot(page, name):
    page.screenshot(path=OUT/(name+'.jpg'), quality=92, caret='initial')


def query(page):
    return parse_qs(urlsplit(page.url).query)


@contextmanager
def guest(browser, width=1280, height=860, *, moving=False, hdr=True, audio=True):
    context = browser.new_context(viewport={'width': width, 'height': height},
                                  is_mobile=width < 1000, has_touch=width < 1000,
                                  reduced_motion='no-preference' if moving else 'reduce')
    errors, writes, external = [], [], []
    context.set_default_timeout(18000)
    context.add_init_script(PROBE + ('' if audio else 'window.AudioContext=undefined;'))

    def requests(route):
        req = route.request
        url = urlsplit(req.url)
        if req.method not in ('GET', 'HEAD'):
            writes.append((req.method, url.path))
            return route.abort()
        if url.scheme in ('http', 'https') and url.netloc != urlsplit(BASE).netloc:
            external.append(url.hostname)
            return route.abort()
        if not hdr and url.path.endswith('.hdr'):
            return route.abort()
        return route.continue_()

    context.route('**/*', requests)
    context.on('weberror', lambda e: errors.append(str(e.error)[:350]))
    page = context.new_page()
    try:
        yield page
        assert not (errors or writes or external), (errors, writes, external)
    except Exception:
        if not page.is_closed():
            shot(page, 'last-failure')
            print('Failed on', page.url, errors, writes, external, flush=True)
        raise
    finally:
        context.close()


def stage(page, path=None, *, light='studio'):
    if path:
        page.goto(BASE+path, wait_until='domcontentloaded')
    root = page.get_by_role('region', name='音乐瓷', exact=True)
    expect(root).to_be_visible(timeout=30000)
    canvas = root.locator('canvas')
    expect(canvas).to_be_visible()
    expect(canvas).to_have_attribute('data-light', light, timeout=30000)
    if light != 'simple':
        page.wait_for_function('probe.draws>0')
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    return root


def notes(root):
    return root.locator('[data-note]').evaluate_all("keys=>keys.map(k=>k.dataset.note).join('')")


def same(root, lens=ORIGINAL, shape='plum', glaze='midnight'):
    expect(root).to_have_attribute('data-shape', shape)
    expect(root).to_have_attribute('data-glaze', glaze)
    assert notes(root) == lens.split('.')[-1]
    expect(root.get_by_label('每分钟拍数')).to_have_value(lens.split('.')[-2])
    for name in (SHAPES[shape], GLAZES[glaze]):
        expect(button(root, name)).to_have_attribute('aria-pressed', 'true')


def bounds(page, root):
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    assert root.evaluate('r=>r.scrollWidth<=r.clientWidth+1')
    box = root.locator('canvas').bounding_box()
    assert box and min(box['x'], box['y']) >= -1
    assert box['x'] + box['width'] <= page.viewport_size['width'] + 1
    assert box['y'] + box['height'] <= page.viewport_size['height'] + 1
    sizes = root.locator('button:visible').evaluate_all("""ns=>ns.map(n=>{
      const r=n.getBoundingClientRect();
      return [r.width,r.height,r.left,r.right,n.innerText];
    })""")
    for w, h, left, right, title in sizes:
        assert min(w, h) >= 43.98 and left >= -1 and right <= page.viewport_size['width']+1, (title, w, h, left, right)
    print('  dimensions', page.viewport_size, 'minimum control side', round(min(min(i[:2]) for i in sizes), 1), flush=True)


def capture(canvas, path=None):
    # Playwright screenshots see the presented WebGL frame even if its drawing
    # buffer was cleared after presentation. Never export these as user files.
    page = canvas.page
    page.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))')
    buf = canvas.screenshot(path=path, caret='initial')
    return cv2.imdecode(np.frombuffer(buf, dtype=np.uint8), cv2.IMREAD_COLOR)


def difference(first, second):
    assert first.shape == second.shape
    return float(np.mean(cv2.absdiff(first, second)))


def turn(page, root):
    control = root.get_by_role('group', name='转动瓷器，可用方向键')
    box = control.bounding_box()
    x = box['x']+box['width']*.41
    y = box['y']+box['height']*.38
    if page.viewport_size['width'] < 1000:
        session = page.context.new_cdp_session(page)
        for n in range(7):
            session.send('Input.dispatchTouchEvent', {
                'type': 'touchMove' if n else 'touchStart',
                'touchPoints': [{'id': 1, 'x': x+n*13, 'y': y+n*7}],
            })
        session.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        session.detach()
    else:
        page.mouse.move(x,y)
        page.mouse.down()
        page.mouse.move(x+89,y+44,steps=6)
        page.mouse.up()
    return control


def listen(page, root):
    button(root, '听旋律').click()
    expect(root).to_have_attribute('data-playing', 'true')
    return page.wait_for_function('()=>peak()>.0001&&peak()').json_value()


def quiet(page):
    page.wait_for_function('()=>probe.monitors.length&&probe.monitors.every(m=>m.context.state==="closed")')
    assert page.evaluate('peak()') == 0


def routes(browser):
    with guest(browser) as page:
        page.goto(BASE+'/?space=play&style=classic', wait_until='domcontentloaded')
        page.locator('.porcelain-cover').click()
        root = stage(page)
        same(root)
        button(root, '青釉流霞').click()
        button(root, '花口钵').click()
        root.locator('[data-note]').first.press('ArrowUp')
        tune = '1.0.57.43.92.12354213'
        same(root, tune, 'bowl', 'jade')
        page.get_by_role('radio', name='切换为夜航实验室').click()
        expect(page.locator('.hub-shell')).to_have_attribute('data-theme', 'night-harbor')
        same(root, tune, 'bowl', 'jade')
        page.reload(wait_until='domcontentloaded')
        root = stage(page)
        same(root, tune, 'bowl', 'jade')
        button(root, '返回游戏与 Demo').click()
        expect(page.locator('.porcelain-cover')).to_be_visible()
        assert not {'lens', 'shape', 'glaze', 'demo'} & query(page).keys(), page.url
        page.go_back()
        same(stage(page), tune, 'bowl', 'jade')
        page.go_forward()
        expect(page.locator('.porcelain-cover')).to_be_visible()
        search = page.get_by_role('searchbox', name='搜索应用')
        search.fill('音乐瓷')
        button(page, '做一件音乐瓷').click()
        root = stage(page)
        same(root)
        button(root, '返回游戏与 Demo').click()
        expect(page.locator('.porcelain-cover')).to_be_visible()
        button(page, '打开命令面板').click()
        dialog = page.get_by_role('dialog', name='工作空间命令面板')
        dialog.locator('input').fill('音乐瓷')
        dialog.get_by_text('音乐瓷 · 八拍做瓷器', exact=True).click()
        expect(dialog).not_to_be_visible()
        same(stage(page))
        print('  hall, theme, reload, back, forward, search and command OK', flush=True)

        for path in ('/?space=portfolio&work=astra', '/?space=portfolio&view=show&work=astra',
                     '/?space=play&demo=astra&lens='+CUSTOM):
            page.goto(BASE+path, wait_until='domcontentloaded')
            if 'demo=astra' in path:
                button(page, '离线展演').click()
            link = page.locator('a[href*="demo=porcelain"]:visible').first
            expect(link).to_be_visible()
            assert 'noopener' in link.get_attribute('rel')
            href = link.get_attribute('href')
            lens = parse_qs(urlsplit(href).query)['lens'][0]
            if 'demo=astra' in path:
                assert lens == CUSTOM
            with page.expect_popup() as popup:
                link.click()
            child = popup.value
            same(stage(child), lens)
            assert child.evaluate('window.opener===null')
            child.close()
            print('  linked work', path, lens, flush=True)
        for suffix in ('&shape=bad', '&lens=not-a-song', '&glaze=jade&glaze=jade'):
            root = stage(page, DIRECT+suffix)
            same(root)
            expect(root.get_by_role('status').filter(has_text='分享参数有误')).to_be_visible()


def interaction(browser):
    cases = [(320,640), (390,844), (812,375), (1440,900)]
    for w,h in cases:
        with guest(browser, w, h, moving=w==390) as page:
            root = stage(page, DIRECT)
            same(root)
            expect(root).to_have_attribute('data-motion', 'on' if w==390 else 'off')
            assert page.evaluate('!probe.monitors.length')
            bounds(page, root)
            clear_targets(root)
            shot(page, 'arrival-'+str(w))
            canvas = root.locator('canvas')
            original = capture(canvas)
            control = turn(page, root)
            rotated = capture(canvas)
            assert difference(original, rotated) > 1
            control.press('ArrowRight')
            assert difference(rotated, capture(canvas)) > .25
            button(root,'查看细节').click()
            expect(button(root,'查看细节')).to_have_attribute('aria-pressed', 'true')
            assert difference(rotated, capture(canvas)) > 3
            control.press('Home')
            expect(button(root,'查看细节')).to_have_attribute('aria-pressed', 'false')
            if w != 390:
                draw_count = page.evaluate('probe.draws')
                page.wait_for_timeout(270)
                assert page.evaluate('probe.draws') == draw_count
            peak = listen(page, root)
            keys = root.locator('[data-note]')
            if w < 1000:
                keys.first.tap()
            else:
                keys.first.press('ArrowUp')
            changed = '1.0.57.43.92.12354213'
            same(root, changed)
            assert query(page)['lens'] == [changed]
            expect(root).to_have_attribute('data-playing','true')
            expect(root.locator('[data-note][data-current=true]')).to_have_count(1)
            if w == 390:
                # Headless Chrome keeps popup tabs visible. Dispatch the
                # visibility signal in the guest document and check real draws.
                page.evaluate("""()=>{
                  Object.defineProperty(document,'hidden',{configurable:true,value:true});
                  document.dispatchEvent(new Event('visibilitychange'));
                }""")
                quiet(page)
                expect(root).to_have_attribute('data-playing','false')
                draws = page.evaluate('probe.draws')
                page.wait_for_timeout(300)
                assert page.evaluate('probe.draws') == draws
                page.evaluate("""()=>{
                  delete document.hidden;
                  document.dispatchEvent(new Event('visibilitychange'));
                }""")
                page.wait_for_function('d=>probe.draws>d',arg=draws)
            else:
                button(root,'暂停').click()
                quiet(page)
            button(root,'还原').click()
            same(root)
            for i in range(8):
                if w < 1000:
                    keys.nth(i).tap()
                else:
                    keys.nth(i).press('ArrowUp')
            same(root, '1.0.57.43.92.13465324')
            tempo = root.get_by_label('每分钟拍数')
            tempo.press('End')
            expect(tempo).to_have_value('144')
            tempo.press('Home')
            expect(tempo).to_have_value('60')
            button(root,'换一曲').click()
            assert notes(root) != '13465324'
            button(root,'还原').click()
            same(root)
            if w == 1440:
                photos = {}
                for shape,name in SHAPES.items():
                    button(root,name).click()
                    for glaze,color in GLAZES.items():
                        button(root,color).click()
                        same(root,ORIGINAL,shape,glaze)
                        tag = shape+'-'+glaze
                        photos[tag] = capture(canvas,OUT/(tag+'.png'))
                gaps = [difference(photos[a],photos[b]) for a,b in combinations(photos,2)]
                assert min(gaps) > 1, min(gaps)
                print('  9 combinations, minimum mean absolute channel difference', round(min(gaps),2), flush=True)
            button(root,'带走作品').click()
            dlg = root.locator('dialog')
            expect(dlg).to_be_visible()
            assert dlg.evaluate('n=>n.scrollWidth<=n.clientWidth+1')
            shot(page,'package-'+str(w))
            page.keyboard.press('Escape')
            expect(dlg).not_to_be_visible()
            listen(page, root)
            button(root,'返回游戏与 Demo').click()
            expect(root).to_have_count(0)
            quiet(page)
            print('  rotation and notes',w,'signal',round(peak,5),flush=True)


def embedded(glb):
    data = glb.read_bytes()
    magic, version, size, json_size, section = struct.unpack_from('<4sIII4s', data)
    assert magic == b'glTF' and version == 2 and size == len(data)
    assert section == b'JSON'
    doc = json.loads(data[20:20+json_size])
    binary_size, kind = struct.unpack_from('<I4s', data, 20+json_size)
    assert kind == b'BIN\x00' and 28+json_size+binary_size == len(data)
    assert doc['nodes'] == [{'mesh':0}] and len(doc['meshes']) == 1
    assert not any(k in doc for k in ('animations', 'cameras', 'lights', 'skins'))
    assert all(v not in json.dumps(doc) for v in ('"uri":', '"extras":', MARK, 'studio-small'))
    binary = memoryview(data)[28+json_size:]

    def raw(i):
        view = doc['bufferViews'][i]
        start = view.get('byteOffset', 0)
        assert view['buffer'] == 0 and start+view['byteLength'] <= len(binary)
        return binary[start:start+view['byteLength']]

    def accessor(i):
        spec = doc['accessors'][i]
        dtype = {5126:'<f4',5125:'<u4',5123:'<u2'}[spec['componentType']]
        width = {'SCALAR':1,'VEC3':3,'VEC2':2}[spec['type']]
        array = np.frombuffer(raw(spec['bufferView']), dtype=dtype,
                              count=spec['count']*width, offset=spec.get('byteOffset',0))
        return array.reshape(-1,width)

    def image(material, role):
        texture = doc['materials'][material]['pbrMetallicRoughness'][role]['index']
        item = doc['images'][doc['textures'][texture]['source']]
        assert item['mimeType'] == 'image/png'
        return cv2.imdecode(np.frombuffer(raw(item['bufferView']), np.uint8), cv2.IMREAD_COLOR)

    main = image(0, 'baseColorTexture')
    inner = image(1, 'baseColorTexture')
    metal = image(0, 'metallicRoughnessTexture')
    assert main.shape == (1024,2048,3) and inner.shape == metal.shape == (512,1024,3)
    assert main.std() > 8 and inner.std() > 5
    assert np.ptp(metal[:,:,0]) > 20 and np.ptp(metal[:,:,1]) > 5
    assert doc['materials'][0]['extensions']['KHR_materials_clearcoat']['clearcoatFactor'] > 0
    primitives = doc['meshes'][0]['primitives']
    assert [p['material'] for p in primitives] == [0,1]
    assert primitives[0]['attributes'] == primitives[1]['attributes']
    attrs = {key:accessor(i) for key,i in primitives[0]['attributes'].items()}
    points = attrs['POSITION']
    assert np.isfinite(points).all()
    assert np.max(np.abs(np.linalg.norm(attrs['NORMAL'],axis=1)-1)) < .001
    assert np.all((attrs['TEXCOORD_0']>=0) & (attrs['TEXCOORD_0']<=1))
    ids = np.concatenate([accessor(p['indices']) for p in primitives])
    return points[ids.reshape(-1,3)].astype('float64')


def examine(files, shape):
    tri = embedded(files['glb'])
    data = files['stl'].read_bytes()
    assert b'millimeters (mm)' in data[:80] and b'Z up' in data[:80]
    count = struct.unpack_from('<I', data, 80)[0]
    assert 84+50*count == len(data) and count==len(tri)
    fields = np.dtype([('normal','<f4',(3,)), ('face','<f4',(3,3)), ('color','<u2')])
    stl = np.frombuffer(data, dtype=fields, count=count, offset=84)
    faces = stl['face'].astype('float64')
    assert np.max(np.abs(faces-tri[:,:,[0,2,1]]*[1000,-1000,1000])) < .00003
    cross = np.cross(faces[:,1]-faces[:,0],faces[:,2]-faces[:,0])
    assert np.min(np.einsum('ij,ij->i',cross,stl['normal'])) > 0
    assert np.min(faces[:,:,2]) == 0
    assert abs(np.max(faces[:,:,2])-HEIGHT[shape]) < .01
    volume = np.einsum('ij,ij->',faces[:,0],cross)/6
    assert volume > 0
    _, vertex = np.unique(faces.reshape(-1,3),axis=0,return_inverse=True)
    idx = vertex.reshape(-1,3)
    ends = np.roll(idx, -1, axis=1)
    stride = int(np.max(vertex)) + 1
    directed = idx*stride+ends
    assert np.array_equal(np.sort(directed.ravel()), np.sort((ends*stride+idx).ravel()))
    assert np.unique(directed).size == count*3
    print('  sealed', shape, count, 'triangles, volume', round(volume), 'mm^3', flush=True)
    return faces


def decode(path, target, *, both=False):
    card = cv2.imread(str(path))
    assert card.shape == (1600,1200,3)
    assert card[200:980,280:920].std() > 15
    # Every decoded link must match in full, with no crop. The nine-print
    # matrix additionally requires both detectors on original and reduced PNGs.
    values = {kind:getattr(cv2,kind)().detectAndDecode(card)[0]
              for kind in ('QRCodeDetector','QRCodeDetectorAruco')}
    valid = {kind:value for kind,value in values.items() if value}
    assert valid and set(valid.values()) == {target} and MARK not in target, (values,target)
    if both:
        assert len(valid) == 2, (path,values)
        small = cv2.resize(card,(720,960),interpolation=cv2.INTER_AREA)
        for kind in values:
            link = getattr(cv2,kind)().detectAndDecode(small)[0]
            assert link == target, (path,kind,link)
    value = next(iter(valid.values()))
    print('  decoded', path.name, '+'.join(valid), value, flush=True)
    return value


def download(page, dialog, formats, prefix):
    files = {}
    for kind in formats:
        with page.expect_download(timeout=45000) as pending:
            dialog.get_by_role('button',name=FORMATS[kind]).click()
        dl = pending.value
        assert dl.suggested_filename.endswith('.'+kind) and MARK not in dl.suggested_filename
        files[kind] = OUT/(prefix+'.'+kind)
        dl.save_as(files[kind])
        expect(dialog.get_by_role('status').filter(has_text='已生成')).to_be_visible()
    return files


def package(page,root,shape):
    button(root, '带走作品').click()
    dialog = root.get_by_role('dialog', name='带走作品')
    expect(dialog).to_be_visible()
    expect(dialog).to_contain_text('高 '+str(HEIGHT[shape])+' 毫米')
    return dialog


def exports(browser):
    with guest(browser) as page:
        target = BASE+recipe(CUSTOM, 'bowl', 'jade')
        root = stage(page, recipe(CUSTOM,'bowl','jade')+'&style=night-harbor&visitor='+MARK+'#'+MARK)
        same(root,CUSTOM,'bowl','jade')
        button(root,'复制作品链接').click()
        expect(root.get_by_role('status').filter(has_text='链接已复制')).to_be_visible()
        assert page.evaluate('probe.clipboard') == target
        page.evaluate('probe.denied=true')
        button(root,'复制作品链接').click()
        manual = root.locator('input[aria-label="音乐瓷分享链接"]:visible')
        expect(manual).to_have_value(target)
        manual.focus()
        assert manual.evaluate('n=>n.selectionEnd-n.selectionStart===n.value.length')
        first = package(page, root, 'bowl')
        button(first,'复制作品链接').click()
        expect(first.get_by_label('音乐瓷分享链接')).to_have_value(target)
        # Simulate lack of download support without changing product code or the model.
        page.evaluate("""()=>{
          const save=HTMLAnchorElement.prototype.click;
          HTMLAnchorElement.prototype.click=function(...args){
            if(this.download){
              HTMLAnchorElement.prototype.click=save;
              throw new Error('当前浏览器禁止下载');
            }
            return save.apply(this,args);
          };
        }""")
        first.get_by_role('button',name=FORMATS['glb']).click()
        expect(first.get_by_role('alert')).to_contain_text('禁止下载')
        expect(button(first,'关闭')).to_be_enabled()
        shot(page,'save-denied')
        before = download(page, first, ['png','stl','glb'], 'before-rotation')
        expect(first.get_by_role('alert')).to_have_count(0)
        button(first,'关闭').click()
        turn(page,root)
        shot(page,'rotated')
        second = package(page,root,'bowl')
        after = download(page,second, ['glb','stl','png'], 'after-rotation')
        assert before['stl'].read_bytes() == after['stl'].read_bytes()
        examine(after,'bowl')
        assert np.array_equal(embedded(after['glb']),embedded(before['glb']))
        first_card = cv2.imread(str(before['png']))
        second_card = cv2.imread(str(after['png']))
        assert difference(first_card[:1100],second_card[:1100]) > 2
        decoded = decode(after['png'],target)
        button(second,'关闭').click()
        for shape,glaze in [('plum','midnight'),('pear','snow')]:
            button(root,SHAPES[shape]).click()
            button(root,GLAZES[glaze]).click()
            button(root,'转动一面').click()
            dialog=package(page,root,shape)
            files=download(page,dialog,['glb','stl','png'],shape)
            examine(files,shape)
            decode(files['png'],BASE+recipe(CUSTOM,shape,glaze),both=True)
            button(dialog,'关闭').click()
    # Transfer the actual scanned value into a clean guest profile.
    with guest(browser,390,844) as page:
        page.goto(decoded,wait_until='domcontentloaded')
        root=stage(page)
        same(root,CUSTOM,'bowl','jade')
        listen(page,root)
        button(root,'暂停').click()
        quiet(page)
        root.locator('[data-note]').nth(7).tap()
        same(root,'1.2.15.21.116.01234560','bowl','jade')
        button(root,'还原').tap()
        same(root,CUSTOM,'bowl','jade')
        print('  scanned work reopened, played and remixed in a fresh mobile profile',flush=True)


# Inspect the transparent portrait used by the card before the opaque paper is
# composed. It must be independent of the displayed canvas, with ink-free edges.
PORTRAIT = """
probe.frames=[];
const drawImage=CanvasRenderingContext2D.prototype.drawImage;
CanvasRenderingContext2D.prototype.drawImage=function(image,...args){
  if(this.canvas.width===1200&&this.canvas.height===1200&&image?.dataset?.light&&probe.failNextPrint){
    probe.failNextPrint=false;
    throw new Error('镜头拷贝失败');
  }
  if(this.canvas.width===1200&&this.canvas.height===1600&&image instanceof HTMLCanvasElement){
    const w=image.width,h=image.height;
    const rgba=image.getContext('2d').getImageData(0,0,w,h).data;
    let x0=w,x1=0,y0=h,y1=0;
    for(let p=3;p<rgba.length;p+=4){
      if(rgba[p]===0)continue;
      const n=p>>2,x=n%w,y=Math.floor(n/w);
      x0=Math.min(x0,x);x1=Math.max(x1,x);
      y0=Math.min(y0,y);y1=Math.max(y1,y);
    }
    probe.frames.push({w,h,x0,y0,x1,y1,rect:args,live:image.isConnected});
  }
  return drawImage.call(this,image,...args);
};
"""


def framed(page):
    frame = page.evaluate('probe.frames.at(-1)')
    assert frame and (frame['w'],frame['h']) == (1200,1200) and not frame['live'], frame
    x0,y0,x1,y1 = (frame[k] for k in ('x0','y0','x1','y1'))
    margin = min(x0,y0,1199-x1,1199-y1)
    assert margin >= 48 and max(x1-x0,y1-y0) > 1020, frame
    x,y,w,h = frame['rect']
    assert w == h and x+x0*w/1200 > 65 and x+x1*w/1200 < 1135
    assert y+y0*h/1200 > 59 and y+y1*h/1200 < 1080
    return margin


def neck_detail(canvas):
    # Compare the neck's interior to its two horizontal neighbours. Single-pixel
    # spikes were frequent in the old nearest-neighbour glaze on this exact song.
    sample = canvas.evaluate("""el=>{
      const {width:w,height:h}=el;
      const px=el.getContext('2d').getImageData(0,0,w,h).data;
      let top=h,bot=0;
      for(let i=0;i<w*h;i++) if(px[i*4+3]>249) {
        top=Math.min(top,Math.floor(i/w));
        bot=Math.max(bot,Math.floor(i/w));
      }
      let spikes=0,edges=0,total=0;
      for(let y=Math.floor(top+(bot-top)*.084);y<Math.floor(top+(bot-top)*.215);y++){
        for(let x=2;x<w-2;x++){
          const p=(x+y*w)*4;
          if(px[p-1]<249||px[p+3]<249||px[p+7]<249)continue;
          const diff=Math.abs(px[p]-(px[p-4]+px[p+4])/2);
          if(diff>80)spikes++;
          if(diff>32)edges++;
          total++;
        }
      }
      return {w,h,spikes,edges,total};
    }""")
    assert sample['total'] > 1000 and sample['spikes']/sample['total'] < .02, sample
    assert sample['edges'] > 35, sample
    print('  lightweight neck details',sample,flush=True)


def clear_targets(root):
    # The keyboard, transport and save actions must have separate hit regions.
    errors = root.evaluate("""r=>{
      const items=[...r.querySelectorAll('button,input[type="range"]')].filter(n=>n.offsetWidth);
      const faults=[];
      for(const a of items){
        const box=a.getBoundingClientRect();
        const name=a.getAttribute('aria-label')||a.innerText;
        if(Math.min(box.width,box.height)<43.98||box.left<-.5||box.right>innerWidth+.5)
          faults.push([name,box.width,box.height]);
        for(const b of items){
          if(a===b)continue;
          const other=b.getBoundingClientRect();
          if(Math.min(box.right,other.right)-Math.max(box.left,other.left)>.5
             &&Math.min(box.bottom,other.bottom)-Math.max(box.top,other.top)>.5)
            faults.push([name,b.getAttribute('aria-label')||b.innerText]);
        }
      }
      return faults;
    }""")
    assert not errors, errors


def compact(browser):
    for w,h in [(280,565),(320,568),(480,320),(568,320),(667,375),(768,560),(812,375),(1024,600)]:
        with guest(browser,w,h) as page:
            root = stage(page,recipe(CUSTOM,'pear','midnight'))
            bounds(page,root)
            clear_targets(root)
            assert root.locator('h1').evaluate('n=>n.offsetHeight<parseFloat(getComputedStyle(n).lineHeight)*1.5')
            shot(page,'compact-'+str(w))
            for i in range(8):
                key = root.locator('[data-note]').nth(i)
                if w < 1000:
                    key.tap()
                else:
                    key.click()
            changed='1.2.15.21.116.12345670'
            same(root,changed,'pear','midnight')
            button(root,'转动一面').click()
            button(root,'查看细节').click()
            dialog=package(page,root,'pear')
            clear_targets(dialog)
            assert dialog.evaluate('d=>d.clientWidth+1>=d.scrollWidth&&d.clientHeight+1>=d.scrollHeight')
            titles = dialog.locator('button > span:has(small)')
            assert titles.count() == 3 and titles.evaluate_all("""labels=>labels.every(label=>{
              const text=document.createRange()
              text.selectNodeContents(label.firstChild)
              return text.getClientRects().length===1
            })""")
            shot(page,'compact-sheet-'+str(w))
            copy = button(dialog,'复制作品链接')
            if w < 1000:
                copy.tap()
            else:
                copy.click()
            assert page.evaluate('probe.clipboard') == BASE+recipe(changed,'pear','midnight')
            if w in (280,568):
                files=download(page,dialog,['png'],'compact-print-'+str(w))
                decode(files['png'],BASE+recipe(changed,'pear','midnight'))
            button(dialog,'关闭').click()
            expect(dialog).not_to_be_visible()
            same(root,changed,'pear','midnight')
            print('  compact controls and dialog',w,h,flush=True)


def finish(browser):
    compact(browser)
    with guest(browser) as page:
        root=stage(page,recipe(CUSTOM,'bowl','jade')+'&visitor='+MARK+'#'+MARK)
        page.evaluate('()=>{'+PORTRAIT+'}')
        canvas=root.locator('canvas')
        control=root.get_by_role('group',name='转动瓷器，可用方向键')
        margins=[]
        for shape,name in SHAPES.items():
            button(root,name).click()
            control.press('Home')
            for _ in range(6):
                control.press('ArrowDown')
            control.press('ArrowRight')
            button(root,'查看细节').click()
            for glaze,color in GLAZES.items():
                button(root,color).click()
                same(root,CUSTOM,shape,glaze)
                page.mouse.move(2,2)
                before=capture(canvas)
                size=canvas.evaluate('n=>[n.width,n.height]')
                if (shape,glaze) == ('plum','midnight'):
                    failed=package(page,root,shape)
                    page.evaluate('probe.failNextPrint=true')
                    failed.get_by_role('button',name=FORMATS['png']).click()
                    expect(failed.get_by_role('alert')).to_contain_text('镜头拷贝失败')
                    button(failed,'关闭').click()
                    assert canvas.evaluate('n=>[n.width,n.height]') == size
                    assert difference(before,capture(canvas)) < .35
                    expect(button(root,'查看细节')).to_have_attribute('aria-pressed','true')
                dialog=package(page,root,shape)
                path=download(page,dialog,['png'],'print-'+shape+'-'+glaze)['png']
                margins.append(framed(page))
                button(dialog,'关闭').click()
                assert canvas.evaluate('n=>[n.width,n.height]') == size
                expect(button(root,'查看细节')).to_have_attribute('aria-pressed','true')
                assert difference(before,capture(canvas)) < .35
                same(root,CUSTOM,shape,glaze)
                decode(path,BASE+recipe(CUSTOM,shape,glaze),both=True)
        assert page.evaluate('probe.frames.length') == 9
        print('  9 focused portraits; restored success and failure, minimum source margin',min(margins),flush=True)


def fallback(browser):
    with guest(browser,390,844,hdr=False,audio=False) as page:
        root=stage(page,DIRECT,light='daylight')
        expect(root).to_contain_text('自然光预览')
        root.locator('[data-note]').first.tap()
        same(root,'1.0.57.43.92.12354213')
        expect(root.get_by_role('status').filter(has_text='暂时无法发声')).to_be_visible()
        button(root,'玉壶春').tap()
        shot(page,'no-audio-hdr')
        dialog=package(page,root,'pear')
        download(page,dialog,['png'],'daylight')
    with guest(browser,1180,800) as page:
        root=stage(page,recipe(CUSTOM,'pear','snow'))
        button(root,'青釉流霞').click()
        old=root.locator('canvas').element_handle()
        old.evaluate("""canvas=>{
          const ext=canvas.getContext('webgl2').getExtension('WEBGL_lose_context');
          if(!ext)throw Error('WEBGL_lose_context unavailable');
          ext.loseContext();
        }""")
        expect(root.locator('canvas')).to_have_attribute('data-light','simple')
        assert not old.evaluate('n=>n.isConnected')
        same(root,CUSTOM,'pear','jade')
        root.locator('[data-note]').first.click()
        modified='1.2.15.21.116.11234567'
        shot(page,'lost-context')
        button(root,'重试三维').click()
        same(stage(page),modified,'pear','jade')
        expect(root.locator('canvas')).to_have_count(1)
        print('  disabled audio, daylight, WebGL context loss and recovery OK',flush=True)


def simple(browser):
    with guest(browser,375,812) as page:
        root=stage(page,recipe(CUSTOM,'bowl','snow'),light='simple')
        assert page.evaluate("!document.createElement('canvas').getContext('webgl2')")
        expect(root).to_contain_text('轻量预览')
        canvas=root.locator('canvas')
        initial=capture(canvas)
        turn(page,root)
        assert difference(initial,capture(canvas)) > 1
        # A rapid drag followed by a tap must not be mistaken for a fling.
        root.locator('[data-note]').nth(7).tap()
        expect(root.locator('[data-note]').nth(7)).to_have_attribute('data-note','0')
        button(root,'玉壶春').tap()
        button(root,'霁蓝描金').tap()
        tune='1.2.15.21.116.01234560'
        same(root,tune,'pear','midnight')
        prior=canvas.element_handle()
        button(root,'重试三维').tap()
        prior.wait_for_element_state('hidden')
        same(stage(page,light='simple'),tune,'pear','midnight')
        neck_detail(canvas)
        page.evaluate('()=>{'+PORTRAIT+'}')
        listen(page,root)
        dialog=package(page,root,'pear')
        quiet(page)
        files=download(page,dialog,['png','stl','glb'],'no-webgl')
        examine(files,'pear')
        framed(page)
        decode(files['png'],BASE+recipe(tune,'pear','midnight'),both=True)
        button(dialog,'关闭').click()
        shot(page,'no-webgl')
        print('  hardware-independent preview and exports available',flush=True)


if __name__ == '__main__':
    groups={'routes': routes, 'input': interaction, 'files': exports, 'fallback':fallback, 'finish':finish}
    selected=sys.argv[2:] or list(groups)
    if not set(selected).issubset(groups):
        raise SystemExit('Use routes, input, files, fallback, finish or omit group names to test all.')
    with sync_playwright() as pw:
        args=['--no-proxy-server','--enable-unsafe-swiftshader']
        chrome=pw.chromium.launch(channel='chrome',args=args)
        print('Chrome',chrome.version,'OpenCV',cv2.__version__,flush=True)
        for group in selected:
            print(group,flush=True)
            groups[group](chrome)
        chrome.close()
        if 'fallback' in selected:
            no_gl=pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--disable-webgl'])
            simple(no_gl)
            no_gl.close()
    print('Porcelain checks complete:', ' '.join(selected))
