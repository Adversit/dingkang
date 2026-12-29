"""Exercise the public Astra book launch, including downloaded HTML and print."""
from argparse import ArgumentParser
from pathlib import Path
from urllib.parse import urlsplit
import json
import re

import fitz
from playwright.sync_api import expect, sync_playwright


parser = ArgumentParser()
parser.add_argument('base')
parser.add_argument('--out', type=Path, default=Path('outputs/v10/astra'))
parser.add_argument('--widths', nargs='+', type=int, default=[1440, 390, 320, 667])
parser.add_argument('--skip-trailer', action='store_true',
                    help='Check the editor link only in a branch without the film editor.')
args = parser.parse_args()
base = args.base.rstrip('/')
out = args.out.resolve()
out.mkdir(parents=True, exist_ok=True)
samples = {
    1440: (900, 'whale', '九楼的鲸', 2, 'pine', '松鹤'),
    390: (844, 'snow', '十七秒的雪', 1, 'orbit', '星航'),
    320: (568, 'scale', '木头秤', 3, 'bloom', '花蝶'),
    667: (375, 'snow', '十七秒的雪', 3, 'orbit', '星航'),
}
chapters = ('第一章', '第二章', '第三章')
events = []


def record(**event):
    print(event, flush=True)
    events.append(event)
    (out/'launch.json').write_text(json.dumps(events, ensure_ascii=False, indent=2), encoding='utf8')


def button(scope, name):
    return scope.get_by_role('button', name=name, exact=True)


def act(item, width):
    if width < 1024:
        item.tap()
    else:
        item.click()


def clipboard(context, denied=False):
    # Never touch the system clipboard.
    mock = 'undefined' if denied else '{writeText: async value => { window.copied=value }}'
    context.add_init_script("Object.defineProperty(navigator,'clipboard',{configurable:true,value:" + mock + "})")


def open_show(browser, width, *, fail=False):
    height = samples[width][0]
    context = browser.new_context(viewport={'width':width, 'height':height},has_touch=width<1024,
                                  reduced_motion='reduce' if width==390 else 'no-preference')
    errors, requests = [], []

    def local(route):
        request = route.request
        target = urlsplit(request.url)
        if request.method != 'GET' or (target.scheme in ('http','https') and target.netloc != urlsplit(base).netloc):
            errors.append('unexpected '+target.path)
            return route.abort()
        requests.append(target.path)
        if target.path == '/api/hub/session':
            return route.fulfill(json={'authenticated':False,'userId':None})
        if fail and target.path.endswith('/plates.mjs') and requests.count(target.path)<=2:
            return route.abort()
        if fail and target.path == '/assets/foil/player.html' and requests.count(target.path)==1:
            return route.abort()
        return route.continue_()

    context.route('**/*',local)
    clipboard(context,fail)
    context.on('page',lambda p:p.on('pageerror',lambda error:errors.append(str(error)[:120])))
    page = context.new_page()
    page.set_default_timeout(15000)
    page.goto(base+'/?space=play&demo=astra&unrelated=ambient-marker',wait_until='domcontentloaded')
    entry = button(page,'案例精选')
    expect(entry).to_be_visible(timeout=25000)
    assert not any('/stories/' in item or '/assets/foil/' in item for item in requests)
    act(entry,width)
    dialog = page.get_by_role('dialog',name='GPT-6.3 Astra 案例精选')
    expect(button(dialog,'12 月 23–29 日')).to_have_attribute('aria-pressed','true')
    return page,dialog,errors,requests


def check_layout(dialog):
    assert dialog.evaluate("""d=>d.scrollWidth<=d.clientWidth+1 &&
      document.documentElement.scrollWidth<=innerWidth+1""")
    assert dialog.locator('button').evaluate_all("""buttons=>buttons.filter(b=>b.offsetWidth)
      .every(b=>b.getBoundingClientRect().height>=44 && b.scrollWidth<=b.clientWidth+1)""")


def link(dialog, text, address):
    target = dialog.get_by_role('link',name=text,exact=True)
    expect(target).to_have_attribute('href',address)
    expect(target).to_have_attribute('rel','noopener noreferrer')
    expect(target).to_have_attribute('target','_blank')
    return target


def follow(page,target,width):
    with page.context.expect_page() as opened:
        act(target,width)
    reader = opened.value
    reader.wait_for_load_state('domcontentloaded')
    assert reader.evaluate('!opener && !document.referrer')
    return reader


def snapshot(canvas):
    return canvas.evaluate("""e => {
      const pixels=e.getContext('2d').getImageData(0,0,e.width,e.height).data;
      let sum=0;
      for(let i=0;i<pixels.length;i+=116)sum=(Math.imul(sum,33)+pixels[i])|0;
      return sum;
    }""")


def verify_lifecycle(page,dialog,width):
    canvas = dialog.get_by_role('img')
    expect(canvas).to_be_visible()
    canvas.scroll_into_view_if_needed()
    page.wait_for_function("c=>c.getContext('2d').getImageData(10,10,1,1).data[0]>0",arg=canvas.element_handle())
    if width==390:
        expect(button(dialog,'播放插画')).to_be_visible()
        old=snapshot(canvas)
        page.wait_for_timeout(300)
        assert snapshot(canvas)==old
    else:
        old=snapshot(canvas)
        page.wait_for_timeout(330)
        assert snapshot(canvas)!=old
        act(button(dialog,'暂停插画'),width)
        expect(button(dialog,'播放插画')).to_be_visible()
        page.wait_for_timeout(160)
        old=snapshot(canvas)
        page.wait_for_timeout(300)
        assert snapshot(canvas)==old
    act(button(dialog,'播放插画'),width)
    expect(button(dialog,'暂停插画')).to_be_visible()
    page.wait_for_timeout(330)
    assert snapshot(canvas)!=old
    page.evaluate("""Object.defineProperty(document,'hidden',{configurable:true,value:true});
      document.dispatchEvent(new Event('visibilitychange'))""")
    old=snapshot(canvas)
    page.wait_for_timeout(220)
    assert snapshot(canvas)==old
    page.evaluate("delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))")
    page.wait_for_timeout(300)
    assert snapshot(canvas)!=old
    if width==320:
        dialog.evaluate("d=>d.scrollTop=d.scrollHeight")
        expect(canvas).not_to_be_in_viewport()
        page.wait_for_timeout(100)
        old=snapshot(canvas)
        page.wait_for_timeout(300)
        assert snapshot(canvas)==old
        dialog.evaluate("d=>d.scrollTop=0")
        page.wait_for_timeout(360)
        assert snapshot(canvas)!=old


def save_plan(page, dialog, width, name):
    with page.expect_download() as saved:
        act(button(dialog,'下载首发方案'),width)
    path = out/(name+'.html')
    saved.value.save_as(path)
    assert saved.value.suggested_filename.endswith('-首发方案.html')
    assert 'ambient-marker' not in path.read_text(encoding='utf8')
    return path


def check_plan(browser,path,width,paths,prompts,*,plain=False):
    context=browser.new_context(viewport={'width':width,'height':samples[width][0]},offline=True,has_touch=width<1024)
    denied=width<1024 or plain
    clipboard(context,denied)
    requests=[]
    errors=[]
    page=context.new_page()
    page.on('request',lambda req: requests.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
    page.on('pageerror',lambda error:errors.append(str(error)))
    page.goto(path.as_uri())
    expect(page.locator('section')).to_have_count(2)
    expect(page.locator('img')).to_have_count(0 if plain else 4)
    assert page.locator('img').evaluate_all("list=>list.every(i=>i.complete && i.naturalWidth===640)")
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1')
    if plain:
        expect(page.locator('h2').first).to_contain_text('文字版')
    else:
        assert page.locator('a').evaluate_all('list=>list.map(a=>a.href)') == [base+v for v in paths]
        assert page.locator('pre').all_text_contents()==prompts
        assert len(set(page.locator('figure img').evaluate_all('list=>list.map(i=>i.src)')))==3
    page.screenshot(path=path.with_suffix('.png'), full_page=True)
    checks=page.get_by_role('checkbox')
    expect(checks).to_have_count(4)
    act(checks.first,width)
    expect(checks.first).to_be_checked()
    for article in page.locator('article').all():
        text=article.locator('pre').text_content()
        act(button(article,'复制提示词'),width)
        if denied:
            expect(article.get_by_role('status')).to_contain_text('手动复制')
            assert page.evaluate("getSelection().toString()")==text
        else:
            expect(article.get_by_role('status')).to_contain_text('已复制')
            assert page.evaluate('window.copied')==text
    pdf=path.with_suffix('.pdf')
    page.pdf(path=pdf,prefer_css_page_size=True,print_background=True)
    with fitz.open(pdf) as pages:
        assert len(pages)==2,(width,len(pages))
        for index,sheet in enumerate(pages):
            assert round(sheet.rect.width)==595 and round(sheet.rect.height)==842, sheet.rect
            assert len(sheet.get_text())>190
            assert 'AI' in sheet.get_text() if index==0 else 'HTML' in sheet.get_text()
            sheet.get_pixmap().save(out/f'{path.stem}-p{index+1}.png')
    page.reload()
    expect(checks.first).not_to_be_checked()
    assert not requests and not errors,(requests,errors)
    record(width=width,html=path.name,bytes=path.stat().st_size,offline=True,images=0 if plain else 4,
           pages=2,copy='manual' if denied else 'clipboard fixture')
    context.close()


def check_player(preview):
    metrics=preview.locator('.tools > button:not([hidden])').evaluate_all("""buttons=>buttons.map(button=>{
      const box=button.getBoundingClientRect();
      return {id:button.id, width:box.width, height:box.height,
        visible:box.x>=0 && box.right<=innerWidth && box.y>=0 && box.bottom<=innerHeight};
    })""")
    assert any(item['id']=='flip' for item in metrics),metrics
    assert all(item['visible'] and min(item['width'],item['height'])>=44 for item in metrics),metrics


def try_stage(browser,width):
    height,identifier,title,number,default_design,pattern=samples[width]
    page,dialog,errors,requests=open_show(browser,width)
    chooser=dialog.get_by_role('combobox',name='选择作品')
    chooser.select_option(identifier)
    assert not any('/assets/foil/' in item for item in requests)
    expect(dialog.locator('a[href*="1yskilz"]')).to_be_visible()
    expect(dialog.locator('a[href*="/showcase/the-plot-thickens"]')).to_be_visible()
    verify_lifecycle(page,dialog,width)
    chapter=chapters[number-1]
    act(button(dialog,chapter),width)
    expect(button(dialog,chapter)).to_have_attribute('aria-pressed','true')
    query=f'?book={identifier}&chapter={number}'
    paths=['/apps/novel-studio/shelf.html'+query,'/apps/novel-studio/trailer.html'+query,
           '/studio/foil?book='+identifier+'&design=pine']
    prompts=[]

    def prompt():
        act(button(dialog,'复制提示词'),width)
        area=dialog.locator('textarea')
        text=area.input_value()
        assert title in text
        expect(button(dialog,'复制提示词')).to_contain_text('已复制')
        assert page.evaluate('window.copied')==text
        prompts.append(text)

    excerpt=dialog.locator('p[aria-live=polite]').text_content()
    shelf=link(dialog,'打开短篇书架',paths[0])
    check_layout(dialog)
    if width!=667:
        expect(shelf).to_be_in_viewport(ratio=1)
    page.screenshot(path=out/f'{width}-read.png')
    prompt()
    assert excerpt in prompts[0]
    reader=follow(page,shelf,width)
    expect(reader.locator('#chapter')).to_contain_text(excerpt)
    expect(reader.locator('#chapter')).to_have_attribute('aria-label',re.compile('^'+chapter))
    reader.close()
    page.bring_to_front()
    act(button(dialog,'剪预告片'),width)
    expect(dialog.locator('a[href*="1yrkdb6"]')).to_be_visible()
    expect(dialog).to_contain_text(excerpt)
    act(button(dialog,'片尾'),width)
    page.wait_for_timeout(250)
    page.screenshot(path=out/f'{width}-end.png')
    act(button(dialog,'特写'),width)
    expect(dialog).to_contain_text('反常细节')
    check_layout(dialog)
    page.screenshot(path=out/f'{width}-scene.png')
    trailer=link(dialog,'打开预告片剪辑台',paths[1])
    prompt()
    assert excerpt in prompts[1] and '重点打磨特写' in prompts[1]
    if not args.skip_trailer:
        editor=follow(page,trailer,width)
        expect(editor.locator('body')).to_contain_text(title)
        editor.close()
        page.bring_to_front()

    act(button(dialog,'做请柬'),width)
    expect(dialog.locator('a[href*="1yv535o"]')).to_be_visible()
    expect(button(dialog,pattern)).to_have_attribute('aria-pressed','true')
    preview=dialog.frame_locator('iframe')
    expect(preview.locator('html')).to_have_attribute('data-design',default_design)
    expect(preview.locator('#reading')).to_contain_text(title+'·首发')
    check_player(preview)
    check_layout(dialog)
    if width in (390,1440):
        expect(dialog.get_by_role('link',name='编辑流金请柬')).to_be_in_viewport(ratio=1)
    page.screenshot(path=out/f'{width}-invite.png')
    if width==320:
        card=preview.locator('#card')
        dialog.locator('summary').click()
        dialog.evaluate("d=>d.scrollTop=d.scrollHeight")
        expect(dialog.locator('iframe')).not_to_be_in_viewport()
        page.wait_for_timeout(160)
        old=card.get_attribute('style')
        page.wait_for_timeout(350)
        assert card.get_attribute('style')==old
        dialog.evaluate("d=>d.scrollTop=0")
        page.wait_for_timeout(400)
        assert card.get_attribute('style')!=old
        dialog.locator('summary').click()
    act(preview.locator('#card'),width)
    expect(preview.locator('html')).to_have_attribute('data-side','back')
    note=dialog.locator('p[aria-live=polite]').text_content()
    expect(preview.locator('#reading')).to_contain_text(note)
    act(button(dialog,'花蝶'),width)
    act(button(dialog,'松鹤'),width)
    expect(preview.locator('html')).to_have_attribute('data-design','pine')
    invitation=link(dialog,'编辑流金请柬',paths[2])
    prompt()
    assert note in prompts[2] and '松鹤' in prompts[2]
    editor=follow(page,invitation,width)
    expect(editor.locator('#foil-title')).to_have_value(title+'·首发')
    expect(button(editor,'松鹤')).to_have_attribute('aria-pressed','true')
    editor.locator('#foil-title').fill('改过的标题')
    act(button(editor,'背面 · 寄语'),width)
    expect(editor.locator('#foil-note')).to_have_value(note)
    act(button(editor,'花蝶'),width)
    act(button(editor,'正面 · 活动'),width)
    expect(editor.locator('#foil-title')).to_have_value('改过的标题')
    assert '改过的标题' not in editor.url
    editor.close()
    page.bring_to_front()
    act(button(dialog,'试读原文'),width)
    expect(dialog.locator('iframe')).to_have_count(0)
    expect(button(dialog,chapter)).to_have_attribute('aria-pressed','true')
    act(button(dialog,'剪预告片'),width)
    expect(button(dialog,'特写')).to_have_attribute('aria-pressed','true')
    path=save_plan(page,dialog,width,identifier+'-'+str(width))
    expect(dialog.get_by_role('status')).to_contain_text('两页方案')
    check_plan(browser,path,width,paths,prompts)
    chooser.select_option('whale' if identifier!='whale' else 'snow')
    expect(button(dialog,'开场')).to_have_attribute('aria-pressed','true')
    act(button(dialog,'试读原文'),width)
    expect(button(dialog,'第一章')).to_have_attribute('aria-pressed','true')
    act(button(dialog,'12 月 19–23 日'),width)
    expect(button(dialog,'试编排')).to_be_visible()
    act(button(dialog,'12 月 13–17 日'),width)
    expect(button(dialog,'试听云纹')).to_be_visible()
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    assert not errors,errors
    record(width=width,height=height,id=identifier,chapter=number,foil=default_design,
           trailer='URL only' if args.skip_trailer else 'opened',prompts=3)
    page.context.close()


def direct_entry(browser):
    page,dialog,errors,_=open_show(browser,1440)
    button(dialog,'关闭案例精选').click()
    path=base+'/?space=play&demo=astra&style=classic&lens=1.0.57.43.92.02354213'
    page.goto(path+'#issue=launch',wait_until='domcontentloaded')
    expect(button(dialog,'试读原文')).to_be_visible()
    assert page.url==path
    button(dialog,'关闭案例精选').click()
    page.reload()
    expect(button(page,'案例精选')).to_be_visible()
    expect(dialog).to_have_count(0)
    switcher=page.get_by_role('radiogroup',name='界面风格')
    switcher.get_by_role('radio',name='切换为暖居小镇').click()
    expect(dialog).to_have_count(0)
    assert not urlsplit(page.url).fragment
    motion=button(page,'场景动效开关')
    if motion.get_attribute('aria-pressed')=='true':
        motion.click()
    expect(motion).to_have_attribute('aria-pressed','false')
    button(page,'案例精选').click()
    expect(button(dialog,'播放插画')).to_be_visible()
    button(dialog,'做请柬').click()
    preview=dialog.frame_locator('iframe')
    expect(preview.locator('#light')).to_have_attribute('aria-pressed','false')
    card=preview.locator('#card')
    page.wait_for_timeout(250)
    old=card.get_attribute('style')
    page.wait_for_timeout(300)
    assert old==card.get_attribute('style')
    card.focus()
    page.keyboard.press('Escape')
    expect(dialog).to_have_count(0)
    page.goto(path+'#unrelated',wait_until='domcontentloaded')
    expect(button(page,'案例精选')).to_be_visible()
    expect(dialog).to_have_count(0)
    assert page.url==path+'#unrelated'
    # The mobile sidebar is narrower than a phone. The no-WebGL label is longer.
    page.set_viewport_size({'width':390,'height':844})
    page.goto(path.replace('style=classic','style=kinetic')+'#issue=launch',wait_until='domcontentloaded')
    button(dialog,'做请柬').click()
    expect(preview.locator('html')).to_have_attribute('data-side','front')
    light=preview.locator('#light')
    expect(light).to_be_visible()
    check_player(preview)
    initial=light.get_attribute('aria-pressed')
    light.click()
    expect(light).to_have_attribute('aria-pressed','false' if initial=='true' else 'true')
    light.click()
    expect(light).to_have_attribute('aria-pressed',initial)
    assert not errors,errors
    record(entry='one-shot',refresh='closed',motion='off',unknownFragment='preserved')
    page.context.close()


def sandbox(page):
    # A fresh copy of the same empty preview has not received a port from its owner yet.
    page.locator('iframe[title="请柬预览"]').evaluate("""source=>{
      const probe=source.cloneNode();probe.id='blank-proof';document.body.appendChild(probe);
    }""")
    frame=page.frame_locator('#blank-proof')
    frame.locator('#card').evaluate("""()=>{
      const origin=new URL(document.baseURI).origin;
      window.ignored=[];
      for(const [name,from,sender] of [['wrong tab',origin,window],['wrong site','https://example.org',parent]]) {
        const channel=new MessageChannel();
        channel.port1.onmessage=()=>window.ignored.push(name);
        dispatchEvent(new MessageEvent('message',{data:'foil:connect-v1',source:sender,
          origin:from,ports:[channel.port2]}));
      }
    }""")
    page.evaluate("""()=>{
      const channel=new MessageChannel();
      channel.port1.onmessage=e=>{window.proofResult=e.data.type};
      document.getElementById('blank-proof').contentWindow.postMessage('foil:connect-v1','*',[channel.port2]);
    }""")
    page.wait_for_function("window.proofResult==='ready'")
    assert frame.locator('#card').evaluate('()=>window.ignored')==[]
    page.locator('#blank-proof').evaluate('f=>f.remove()')


def recovery(browser):
    page,dialog,errors,requests=open_show(browser,1440,fail=True)
    expect(dialog.get_by_role('alert')).to_contain_text('插图未能载入')
    path=save_plan(page,dialog,1440,'plain')
    expect(dialog).to_contain_text('文字版')
    check_plan(browser,path,1440,[],[],plain=True)
    act(button(dialog,'重新载入插图'),1440)
    expect(dialog.get_by_role('img')).to_be_visible()
    act(button(dialog,'复制提示词'),1440)
    expect(dialog).to_contain_text('手动复制')
    selected=dialog.locator('textarea')
    expect(selected).to_be_focused()
    assert selected.evaluate('a=>a.selectionStart===0&&a.selectionEnd===a.value.length')
    act(button(dialog,'做请柬'),1440)
    expect(dialog.get_by_role('alert')).to_contain_text('请柬未能载入')
    act(button(dialog,'花蝶'),1440)
    act(button(dialog,'重新载入'),1440)
    expect(dialog.frame_locator('iframe').locator('html')).to_have_attribute('data-design','bloom')
    for name in ['剪预告片','做请柬','试读原文','做请柬','试读原文']:
        button(dialog,name).click()
    expect(dialog.get_by_role('img')).to_be_visible()
    expect(dialog.locator('iframe')).to_have_count(0)
    page.keyboard.press('Escape')
    page.goto(base+'/studio/foil?book=snow&book=scale&design=bad&guest=secret&title=ambient')
    expect(page.locator('#foil-title')).to_have_value('山海诗会')
    expect(page.locator('section[aria-label="互动预览"]')).to_have_attribute('aria-busy','false')
    sandbox(page)
    expect(button(page,'松鹤')).to_have_attribute('aria-pressed','true')
    button(page,'背面 · 寄语').click()
    expect(page.locator('#foil-guest')).to_have_value('致远方的朋友')
    assert not errors,errors
    assert requests.count('/apps/novel-studio/stories/plates.mjs')>=3
    record(recovered=['reader','foil','text-only download','manual selection','rapid switches','URL allow-list',
                      'source and origin gate'])
    page.context.close()


with sync_playwright() as pw, pw.chromium.launch(channel='chrome',args=['--disable-webgl']) as browser:
    record(browser=browser.version,webgl=False)
    for width in args.widths:
        try_stage(browser,width)
    recovery(browser)
    direct_entry(browser)
