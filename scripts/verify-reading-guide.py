"""Read a locally crafted paper through the real 1124 iframe. All API traffic uses isolated fixtures."""
from argparse import ArgumentParser
from hashlib import sha256
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

spec=spec_from_file_location('excerpts',Path(__file__).with_name('verify-excerpts.py'))
x=module_from_spec(spec)
spec.loader.exec_module(x)
e=x.E
button=x.button
THEMES={'classic':'经典工作台','night-harbor':'夜航实验室','kinetic':'灵感轨道','cozy':'暖居小镇'}
e.SIZES.update({359:730,412:900,480:800,568:320,575:840,640:880,760:1024,768:1024,801:810,960:720,1024:768,1100:830,1440:900})
SOURCE=Path('public/assets/zhizheng-research/retrace-v1.pdf')
PICKS={
    '问题':(1,'文稿重新排版后，查原句能比翻旧页码多找回几次？'),
    '方法':(1,'在六份构造稿中，分别翻到第二页和搜索完整原句。'),
    '结果':(2,'按旧页码找回 2 次，搜索原句找回 5 次，各试 6 次。'),
    '局限':(2,'样本来自同一句话的六次模拟改稿，不能代表实际成功率。'),
}
NOTE='按同一原件核对，样本仅为教学用途。'


def hit(s,el):
    if s.width<900:
        el.tap()
    else:
        el.click()


def theme(s,key):
    root=s.f.locator('html')
    if root.get_attribute('data-hub-theme')==key:
        return
    hit(s,s.page.locator('.hub-module-launcher'))
    hit(s,button(s.page,'外观与账号'))
    dialog=s.page.get_by_role('dialog',name='外观与账号')
    hit(s,button(dialog,THEMES[key]))
    expect(root).to_have_attribute('data-hub-theme',key)
    hit(s,button(dialog,'关闭外观设置'))
    if s.page.locator('#hub-module-tools').is_visible():
        hit(s,button(s.page.locator('#hub-module-tools'),'收起工作台菜单'))


def sample(s):
    hit(s,button(s.f,'试读示例 PDF'))
    sheet=s.f.get_by_role('region',name='本机单份摘录')
    guide=sheet.get_by_role('region',name='论文速读')
    expect(guide).to_be_visible(timeout=25000)
    expect(guide).to_contain_text('未调用 AI')
    expect(sheet).to_contain_text('构造数据')
    expect(guide.locator('blockquote')).to_have_text(PICKS['结果'][1])
    expect(guide.get_by_role('heading')).to_be_focused()
    assert guide.locator('blockquote strong').all_inner_texts()==['2 次','5 次','6 次']
    expect(sheet.get_by_label('摘录单标题')).to_have_value('六次改稿，还能找到原句吗？')
    assert not s.leave_guard()
    return sheet,guide


def viewport(s,width):
    s.page.set_viewport_size({'width':width,'height':e.SIZES[width]})
    s.f.locator('body').evaluate("""async b=>{
      await b.ownerDocument.fonts.ready
      b.ownerDocument.defaultView.scrollTo(0,0)
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
    }""")


def controls(region):
    return region.evaluate("""el=>{
      const wrong=[],buttons=[...el.querySelectorAll('button,summary,a[download]')].filter(a=>a.checkVisibility());
      const rects=buttons.map(a=>a.getBoundingClientRect())
      buttons.forEach((a,i)=>{
        const r=rects[i], name=a.ariaLabel||a.innerText
        if(r.x<-.5||r.right>innerWidth+.5||r.width<43.9||r.height<43.9||
           a.scrollWidth>a.clientWidth+1||a.scrollHeight>a.clientHeight+1)
          wrong.push([name,r.x,r.width,r.height,a.scrollWidth-a.clientWidth,a.scrollHeight-a.clientHeight])
        for(const prev of rects.slice(0,i)){
          if(Math.min(prev.right,r.right)-Math.max(prev.x,r.x)>1&&Math.min(prev.bottom,r.bottom)-Math.max(prev.y,r.y)>1)
            wrong.push(['overlap',name])
        }
      })
      return wrong
    }""")


def geometry(guide,key,width):
    data=guide.evaluate("""el=>{
      const q=el.querySelector('blockquote').getBoundingClientRect()
      const r=[...el.querySelectorAll('[aria-pressed]')].map(b=>b.getBoundingClientRect())
      const x=r.map(a=>a.x),y=r.map(a=>a.y)
      const action=[...el.querySelectorAll('button')].at(-1)
      const actual=getComputedStyle(el.querySelector('[aria-pressed=true]'))
      return [Math.max(...x)-Math.min(...x), Math.max(...y)-Math.min(...y), r[0].x-q.x, r[0].y-q.y,
              action.getBoundingClientRect().bottom, actual.color, actual.backgroundColor]
    }""")
    dx,dy,left,top,bottom,ink,paper=data
    assert ink!=paper,(key,width,data)
    if key=='kinetic':
        assert dx>90 and dy>62,(key,width,data)
    if key=='night-harbor':
        assert top>0 and dy<2,(key,width,data)
    if key=='cozy':
        assert left>90 and dy>70,(key,width,data)
    if key=='classic':
        assert top<0 and (dy<2 or dx<2),(key,width,data)
    if width in (320,390,1440):
        assert bottom<=e.SIZES[width],(key,width,bottom)


def layout(browser):
    widths=sorted(e.SIZES)
    with e.desk(browser,390) as s:
        for stage in ['home','demo']:
            if stage=='demo':
                viewport(s,390)
                sheet,guide=sample(s)
            for key in THEMES:
                viewport(s,390)
                theme(s,key)
                for width in widths:
                    viewport(s,width)
                    label=f'{stage}-{key}'
                    s.name=f'guest-{width}'
                    if width in (320,390,812,1440):
                        s.capture(label)
                    else:
                        x.T.check_width(s.f)
                    if stage=='demo':
                        geometry(guide,key,width)
                        issues=controls(guide)+controls(sheet.get_by_role('link',name='下载示例原件').locator('..'))
                        assert not guide.evaluate("el=>el.getAnimations({subtree:true}).length")
                        assert guide.locator('blockquote strong').evaluate_all(
                            "items=>items.length===3&&items.every(el=>el.getClientRects().length===1)"),(key,width)
                        assert not sheet.evaluate("el=>el.querySelector('input[aria-label=摘录单标题]').scrollWidth>el.querySelector('input[aria-label=摘录单标题]').clientWidth+2")
                    else:
                        issues=controls(s.f.locator('[data-study=true]'))
                    assert not issues,(stage,key,width,issues)
                print('PASS layout',stage,key,len(widths),'widths',flush=True)


def download(s,trigger):
    with s.page.expect_download() as result:
        hit(s,trigger)
    path=e.OUT/(s.name+'-'+result.value.suggested_filename)
    result.value.save_as(path)
    return path


def choice(guide,name):
    return guide.get_by_role('group').get_by_role('button',name=name,exact=True)


def excerpt(s,guide,name):
    expect(choice(guide,name)).to_have_attribute('aria-pressed','true')
    page,text=PICKS[name]
    expect(guide.locator('blockquote')).to_have_text(text)
    source=button(guide,f'核对{name}原文，PDF 第 {page} 页')
    hit(s,source)
    modal=s.f.get_by_role('dialog')
    expect(modal.locator('mark')).to_have_text(text)
    expect(modal).to_have_attribute('aria-label',f'核对原文 · PDF 第 {page} 页')
    if name=='结果':
        hit(s,button(modal,'查看 PDF 版面'))
        expect(modal.get_by_label('物理页码')).to_have_value('2')
        expect(modal.locator('canvas').first).to_be_visible(timeout=15000)
        hit(s,button(modal,'上一页'))
        expect(modal.get_by_label('物理页码')).to_have_value('1')
        hit(s,button(modal,'回到文字定位'))
        expect(modal.locator('mark')).to_have_text(text)
    if s.width<900:
        hit(s,button(modal,'关闭窗口'))
    else:
        s.page.keyboard.press('Escape')
    expect(modal).to_have_count(0)
    expect(source).to_be_focused()


def walk(browser,width):
    with e.desk(browser,width,'guest') as s:
        sheet,guide=sample(s)
        original=download(s,sheet.get_by_role('link',name='下载示例原件'))
        assert original.read_bytes()==SOURCE.read_bytes()
        title=sheet.get_by_label('摘录单标题')
        title.fill('我的速读笔记')
        assert s.leave_guard()
        title.fill('六次改稿，还能找到原句吗？')
        assert not s.leave_guard()
        hit(s,button(guide,'摘这段'))
        hit(s,button(guide,'写批注'))
        hit(s,button(sheet,'移除第 1 条摘录'))
        assert not s.leave_guard()
        hit(s,button(guide,'收起速读'))
        expect(guide.locator('blockquote')).not_to_be_visible()
        hit(s,button(guide,'展开速读'))
        if width>=900:
            choice(guide,'结果').focus()
            for key,name in [('Home','问题'),('ArrowUp','局限'),('ArrowRight','问题'),('ArrowDown','方法'),
                             ('End','局限'),('ArrowLeft','结果')]:
                s.page.keyboard.press(key)
                expect(choice(guide,name)).to_be_focused()
                expect(choice(guide,name)).to_have_attribute('aria-pressed','true')
        for name in PICKS:
            hit(s,choice(guide,name))
            excerpt(s,guide,name)
        assert not s.leave_guard()
        expect(button(sheet,'下载摘录单')).to_be_disabled()
        if width>=900:
            button(guide,'摘录 4 段').press('Enter')
            expect(button(guide,'写批注')).to_be_focused()
        else:
            hit(s,button(guide,'摘录 4 段'))
        assert s.leave_guard()
        expect(sheet).to_contain_text('已选 4 段')
        if width>=900:
            s.page.keyboard.press('Tab')
            expect(button(guide,'撤销加入')).to_be_focused()
            s.page.keyboard.press('Enter')
            expect(button(guide,'摘这段')).to_be_focused()
        else:
            hit(s,button(guide,'撤销加入'))
        assert not s.leave_guard()
        hit(s,choice(guide,'方法'))
        hit(s,button(guide,'摘这段'))
        hit(s,button(guide,'写批注'))
        entry=sheet.get_by_label('第 1 条摘录批注')
        expect(entry).to_be_focused()
        entry.fill(NOTE)
        expect(button(guide,'撤销加入')).to_have_count(0)
        hit(s,button(guide,'再摘 3 段'))
        expect(sheet.get_by_label('第 2 条摘录批注')).to_have_value(NOTE)
        hit(s,button(guide,'撤销加入'))
        expect(entry).to_have_value(NOTE)
        assert s.leave_guard()
        hit(s,button(guide,'再摘 3 段'))
        for key in list(THEMES)[1:]+['classic']:
            theme(s,key)
            expect(choice(guide,'方法')).to_have_attribute('aria-pressed','true')
            expect(sheet.get_by_label('第 2 条摘录批注')).to_have_value(NOTE)
            assert s.leave_guard()
        s.capture('added')
        md=download(s,button(sheet,'下载 MD')).read_text('utf8')
        assert not s.leave_guard()
        expect(button(guide,'撤销加入')).to_have_count(0)
        assert all(q in md for _,q in PICKS.values()) and NOTE in md and '教学示例 · 构造数据' in md
        assert '风把渡船' not in md and '删掉一页前言' not in md
        assert SOURCE.name in md and sha256(SOURCE.read_bytes()).hexdigest() in md
        html=download(s,button(sheet,'下载摘录单'))
        data=html.read_text('utf8')
        assert all(q in data for _,q in PICKS.values()) and NOTE in data
        assert '教学示例 · 构造数据' in data.split('<template')[0]
        sheet.evaluate("""e=>{
          const w=e.ownerDocument.defaultView;
          Object.defineProperty(w.navigator,'clipboard',{configurable:true,value:{
            writeText:async text=>{w.copied=text;}}});
        }""")
        hit(s,button(sheet,'复制引用'))
        expect(sheet).to_contain_text('已复制 4 段')
        copied=sheet.evaluate('e=>e.ownerDocument.defaultView.copied')
        assert '教学示例 · 构造数据' in copied and NOTE in copied and all(q in copied for _,q in PICKS.values())
        assert '风把渡船' not in data and '<script' not in data
        hit(s,button(sheet,'退出摘录'))
        with s.page.expect_file_chooser() as chooser:
            hit(s,button(s.f,'重开摘录单'))
        chooser.value.set_files([original,html])
        expect(sheet.get_by_label('第 2 条摘录批注')).to_have_value(NOTE,timeout=20000)
        expect(guide.locator('blockquote')).not_to_be_visible()
        hit(s,button(guide,'展开速读'))
        expect(guide.get_by_role('button',name='摘录 4 段')).to_have_count(0)
        assert not s.leave_guard()
        hit(s,button(sheet,'退出摘录'))
        hit(s,button(s.f,'读设计说明'))
        expect(sheet).to_contain_text('notes-offline-v1.pdf')
        assert not s.leave_guard()
        print('PASS walk',width,'sample, source, batch, undo, edits, themes, download, reopen and old sample',flush=True)


def open_single(s,item):
    with s.page.expect_file_chooser() as chooser:
        hit(s,button(s.f,'制作摘录单'))
    chooser.value.set_files(item)
    sheet=s.f.get_by_role('region',name='本机单份摘录')
    expect(sheet).to_be_visible(timeout=25000)
    return sheet


def files(browser,width):
    with e.desk(browser,width,'guest') as s:
        private='内部资料 ZX-473 不得出现在已选摘录中。'
        question='Are page citations alone stable across revisions?'
        result='The results showed no increase from 91.2% after editing.'
        body='\r\n'.join(['# 试验','## Research Question',question,'','## 方法',
            '我们在六份教学样本中对照原始页码和完整引文。','## 结果',result,
            '## 局限','这是构造样本，无法代表其他文献的情况。','## 参考文献',private])
        sheet=open_single(s,x.item('ZX-473.md',body))
        guide=sheet.get_by_role('region',name='论文速读')
        expect(guide.locator('blockquote')).to_have_text(result)
        expect(guide.locator('blockquote strong')).to_have_text('91.2%')
        query=sheet.get_by_label('查找原文')
        query.fill('教学样本')
        expect(sheet.get_by_role('checkbox')).to_have_count(1)
        hit(s,button(guide,'核对结果原文，第 8 行'))
        modal=s.f.get_by_role('dialog')
        expect(modal.locator('mark')).to_have_text(result)
        hit(s,button(modal,'关闭窗口'))
        expect(query).to_have_value('教学样本')
        hit(s,button(guide,'摘这段'))
        hit(s,button(guide,'写批注'))
        field=sheet.get_by_label('第 1 条摘录批注')
        field.fill(NOTE)
        hit(s,button(guide,'再摘 3 段'))
        expect(sheet.get_by_label('第 3 条摘录批注')).to_have_value(NOTE)
        s.page.once('dialog',lambda d:d.dismiss())
        s.f.locator('[data-local-single]').set_input_files(x.item('保留当前内容.txt','备用文稿。'))
        expect(sheet.get_by_label('第 3 条摘录批注')).to_have_value(NOTE)
        assert s.leave_guard()
        md=download(s,button(sheet,'下载 MD')).read_text('utf8')
        assert all(c in md for c in (result,question,NOTE,'第 8 行')) and private not in md
        html=download(s,button(sheet,'下载摘录单'))
        assert all(t not in html.read_text('utf8') for t in [private,'教学示例 · 构造数据'])
        hit(s,button(sheet,'退出摘录'))
        with s.page.expect_file_chooser() as chooser:
            hit(s,button(s.f,'重开摘录单'))
        chooser.value.set_files([x.item('ZX-473.md',body+'Edited'),x.item('单据.html',html.read_bytes(),'text/html')])
        expect(x.app_alert(s.f)).to_contain_text('原件内容与摘录单不一致')
        expect(sheet).not_to_be_visible()
        assert not s.leave_guard()
        print('PASS files',width,'exact sentence, original index, notes, canceled replacement and mismatched handoff',flush=True)


def errors(browser):
    with e.desk(browser,390,'guest') as s:
        pattern='**/assets/zhizheng-research/retrace-v1.pdf'
        s.ctx.route(pattern,lambda route:route.fulfill(body=e.material()[0]['buffer'],content_type='application/pdf'))
        hit(s,button(s.f,'试读示例 PDF'))
        expect(x.app_alert(s.f)).to_contain_text('暂时无法验证或读取')
        expect(s.f.get_by_role('region',name='论文速读')).to_have_count(0)
        expect(button(s.f,'制作摘录单')).to_be_enabled()
        s.ctx.unroute(pattern)
        sheet,guide=sample(s)
        hit(s,button(sheet,'退出摘录'))
        sheet=open_single(s,x.item('随笔.txt','这是格式自由的一张便签。\n随手写下 50% 这个数字。'))
        expect(guide).to_have_count(0)
        expect(sheet.get_by_label('查找原文')).to_be_focused()
        hit(s,button(sheet,'退出摘录'))
        body='\n'.join(['请核对这份附录 '+str(i) for i in range(1,100)]+[
            '研究目的：比较原文变动后的定位情况。','研究方法：我们比较每一份稿件的原始位置。',
            '结果：六次改稿中的第五次找不到原文。','局限：全部数据为小规模演示用例。'])
        sheet=open_single(s,x.item('边界.txt',body))
        expect(guide).to_be_visible()
        for page in range(13):
            count=8 if page<12 else 3
            sheet.get_by_role('checkbox').evaluate_all(
                "([ ...all ],n)=>all.slice(0,n).forEach(box=>box.click())",count)
            if page<12:
                hit(s,button(sheet,'下一组原文'))
        expect(sheet).to_contain_text('已选 99 段')
        expect(button(guide,'摘录 4 段')).to_be_disabled()
        expect(guide).to_contain_text('还可选 1 段')
        hit(s,button(guide,'摘这段'))
        expect(sheet).to_contain_text('已选 100 段')
        hit(s,button(guide,'撤销加入'))
        expect(sheet).to_contain_text('已选 99 段')
        print('PASS errors','altered demo, retry, sparse notes, limits 99/100, undo',flush=True)


def roles(browser,role):
    with e.desk(browser,390,role) as s:
        sheet,guide=sample(s)
        hit(s,button(guide,'摘录 4 段'))
        assert s.leave_guard()
        hit(s,button(guide,'撤销加入'))
        assert not s.leave_guard()
        hit(s,button(sheet,'退出摘录'))
        expect(button(s.f,'试读示例 PDF')).to_be_visible()
        print('PASS role',role,'local-only sample',flush=True)


def coverage(browser):
    result='结果：两组偏差相差 ３．８％，记录的时间差为 −1.5 毫秒。'
    rows=[result,'研究问题：修改后的材料能直接定位原句吗？','方法：使用四份人工构造样本分别核对。']
    for n in (1,2,3):
        with e.desk(browser,320,'guest') as s:
            sheet=open_single(s,x.item('长材料.md','甲\n'*100000+'\n'.join(rows[:n])))
            guide=sheet.get_by_role('region',name='论文速读')
            expect(guide.get_by_role('group').get_by_role('button')).to_have_count(n)
            expect(guide.locator('blockquote')).to_have_text(result)
            assert guide.locator('blockquote strong').all_inner_texts()==['３．８％','−1.5 毫秒']
            for key in THEMES:
                theme(s,key)
                for width in (320,390,760,812,1440):
                    viewport(s,width)
                    x.T.check_width(s.f)
                    issues=controls(guide)
                    assert not issues,(key,n,width,issues)
                    if key=='kinetic' and width==320:
                        s.capture('partial-'+str(n))
                viewport(s,320)
            target=button(guide,'核对结果原文，第 100001 行')
            hit(s,target)
            modal=s.f.get_by_role('dialog')
            expect(modal.locator('mark')).to_have_text(result)
            expect(modal.locator('mark')).to_be_in_viewport(ratio=0.6)
            hit(s,button(modal,'关闭窗口'))
            expect(target).to_be_focused()
            hit(s,button(guide,'摘这段'))
            if n==2:
                expect(button(guide,'再摘 1 段')).to_be_visible()
                hit(s,choice(guide,'问题'))
                expect(button(guide,'再摘 1 段')).to_have_count(0)
                hit(s,button(guide,'摘这段'))
                expect(sheet).to_contain_text('已选 2 段')
                hit(s,button(guide,'撤销加入'))
                expect(sheet).to_contain_text('已选 1 段')
            else:
                hit(s,button(guide,'撤销加入'))
                assert not s.leave_guard()
            print('PASS partial',n,'roles at line 100001, exact units, locate original, one action per choice',flush=True)


def landscape(browser,width):
    with e.desk(browser,width,'guest') as s:
        for key in THEMES:
            theme(s,key)
            sheet,guide=sample(s)
            s.capture('opening-'+key)
            menu=s.page.locator('.hub-module-launcher').bounding_box()
            label=sheet.get_by_text('教学示例 · 构造数据')
            first=label.locator('..').evaluate("""el=>[...el.children].filter(c=>c.checkVisibility())[0].getBoundingClientRect().left""")
            assert first>=menu['x']+menu['width'],(key,first,menu)
            expect(guide.locator('blockquote')).to_be_in_viewport(ratio=1)
            expect(button(guide,'摘录 4 段')).to_be_in_viewport(ratio=1)
            expect(button(guide,'核对结果原文，PDF 第 2 页')).to_be_in_viewport(ratio=1)
            excerpt(s,guide,'结果')
            hit(s,button(sheet,'退出摘录'))
            print('PASS landscape',width,key,'open directly at evidence and read',flush=True)


def motion(browser):
    with e.desk(browser,390,'guest') as s:
        s.page.emulate_media(reduced_motion='no-preference')
        theme(s,'kinetic')
        _,guide=sample(s)
        root=s.f.locator('html')
        expect(root).to_have_attribute('data-hub-motion','on')
        hit(s,choice(guide,'方法'))
        name,duration=guide.locator('blockquote > span').evaluate("""el=>{
          const cc=getComputedStyle(el)
          return [cc.animationName,parseFloat(cc.animationDuration)]
        }""")
        assert name!='none' and 0<duration<0.5,(name,duration)
        s.page.emulate_media(reduced_motion='reduce')
        expect(root).to_have_attribute('data-hub-motion','off')
        hit(s,choice(guide,'结果'))
        expect(guide.locator('blockquote > span')).to_have_css('animation-name','none')
        print('PASS motion',name,duration,'reduced motion follows OS',flush=True)


def main():
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('url')
    parser.add_argument('--out',type=Path,default=Path('outputs/v10/desk/reading'))
    parser.add_argument('--area',choices=['all','layout','walk','files','errors','roles','coverage','landscape','motion'],default='all')
    parser.add_argument('--width',type=int,nargs='+',choices=sorted(e.SIZES),default=[320,390,1440])
    args=parser.parse_args()
    if urlsplit(args.url).hostname not in ('localhost','127.0.0.1'):
        parser.error('Use a local preview only.')
    for module in (x,x.T,e):
        module.BASE=args.url.rstrip('/')
        module.OUT=args.out
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as p:
        browser=p.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        print('Chrome',browser.version,flush=True)
        if args.area in ('all','layout'):
            layout(browser)
        if args.area in ('all','walk'):
            for width in args.width:
                walk(browser,width)
        if args.area in ('all','files'):
            for width in args.width:
                files(browser,width)
        if args.area in ('all','motion'):
            motion(browser)
        if args.area in ('all','landscape'):
            for width in (568,812):
                landscape(browser,width)
        if args.area in ('all','coverage'):
            coverage(browser)
        if args.area in ('all','errors'):
            errors(browser)
        if args.area in ('all','roles'):
            for role in ('owner','member','empty'):
                roles(browser,role)
        browser.close()


if __name__=='__main__':
    main()
