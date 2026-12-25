"""Local-only book acceptance, reusing the diary's private Chrome fixtures and ZIP/XML readback."""
from argparse import ArgumentParser
from pathlib import Path
from runpy import run_path
from urllib.parse import urlsplit
from zipfile import ZipFile
from xml.etree import ElementTree as ET
from io import BytesIO
import json
import re
import subprocess

import cv2
import fitz
import numpy as np
from playwright.sync_api import expect, sync_playwright

previous=run_path(str(Path(__file__).with_name('verify-letter-product.py')))
visit,button,diary,snapshot,save=(previous[name] for name in ('visit','button','diary','snapshot','save'))
SECRET=previous['SECRET']
WORK='wandeng-evening'
THEMES=('classic','night-harbor','kinetic','cozy')
OPAQUE='DO_NOT_EXPORT_35814'
NOTE='春末的信。雨还没停。\n\n<img src="https://invalid.example"> & <script>坏内容</script> 🥝'
XMLNS={'p':'http://www.idpf.org/2007/opf','d':'http://purl.org/dc/elements/1.1/',
       'h':'http://www.w3.org/1999/xhtml','e':'http://www.idpf.org/2007/ops',
       'c':'urn:oasis:names:tc:opendocument:xmlns:container'}


def blob(text,name='手账.md'):
    return {'name':name,'mimeType':'text/plain','buffer':text if isinstance(text,bytes) else text.encode('utf8')}


def draft(date,body,mood='未记录'):
    return blob(f'\ufeff# 晚灯 · {date}\r\n\r\n心情　{mood}\r\n\r\n'+body,OPAQUE+'.md')


def open_book(v):
    launch=v.btn('做成电子书')
    expect(launch).to_be_enabled()
    if v.mobile:
        v.use(launch)
    else:
        launch.press('Enter')
    root=v.frame.get_by_role('dialog',name='手账选集')
    expect(root).to_be_visible()
    expect(root.locator('footer button')).to_be_enabled()
    return root


def check_privacy(v):
    stored=json.dumps(v.ctx.storage_state(indexed_db=True),ensure_ascii=False)
    session=v.frame.evaluate("JSON.stringify(sessionStorage)")
    for marker in (SECRET,OPAQUE,'前半月的留页','山野 & 夏天'):
        assert marker not in stored and marker not in session
        assert marker not in v.frame.url and marker not in v.page.url


def check_panel(v,panel):
    assert panel.evaluate('e=>e.scrollWidth<=e.clientWidth+1'), 'overflow'
    for b in panel.locator('button:visible').all():
        stats=b.evaluate("""b=>{
          const r=b.getBoundingClientRect();
          return {w:r.width,h:r.height,font:parseFloat(getComputedStyle(b).fontSize),
            inside:r.left>=-1&&r.right<=innerWidth+1,
            fits:b.scrollWidth<=b.clientWidth+1&&b.scrollHeight<=b.clientHeight+1}
        }""")
        assert stats['inside'] and stats['fits'] and min(stats['w'],stats['h'])>=43.5 and stats['font']>=16,stats
    assert panel.evaluate('e=>!e.getAnimations({subtree:true}).length')
    assert panel.evaluate('e=>e.scrollHeight<=e.clientHeight+1'),panel.evaluate('e=>[e.scrollHeight,e.clientHeight]')
    assert panel.locator('header').evaluate('e=>e.offsetHeight<=70')
    assert panel.locator('footer button').evaluate("""e=>{
      const r=e.getBoundingClientRect();
      return r.bottom<=innerHeight&&e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));
    }""")


def check_book(path,count,*,include=(),exclude=(),mood=False):
    raw=path.read_bytes()
    assert raw[:4]==b'PK\x03\x04' and raw[8:10]==b'\0\0' and raw[28:30]==b'\0\0'
    assert raw[30:58]==b'mimetypeapplication/epub+zip'
    with ZipFile(BytesIO(raw)) as zipdoc:
        assert zipdoc.testzip() is None
        assert zipdoc.namelist()[0]=='mimetype' and zipdoc.read('mimetype')==b'application/epub+zip'
        assert len(set(zipdoc.namelist()))==len(zipdoc.namelist())==count+7
        xml={name:ET.fromstring(zipdoc.read(name)) for name in zipdoc.namelist()
             if name.endswith(('.xml','.opf','.xhtml'))}
        text='\n'.join(zipdoc.read(name).decode('utf8') for name in xml)
        for mark in (*exclude,OPAQUE,previous['IDENTITY'],'<script','<iframe','javascript:'):
            assert mark not in text,(path,mark)
        for mark in include:
            assert mark in text,(path,mark)
        assert ('心情　' in text)==mood
        assert xml['META-INF/container.xml'].find('.//c:rootfile',XMLNS).get('full-path')=='EPUB/package.opf'
        package=xml['EPUB/package.opf']
        assert package.get('version')=='3.0'
        assert package.find('.//d:creator',XMLNS) is None
        assert package.find('.//d:language',XMLNS).text=='zh-CN'
        assert re.fullmatch(r'urn:uuid:[\w-]{36}',package.find('.//d:identifier',XMLNS).text)
        title=package.find('.//d:title',XMLNS).text
        files={item.get('id'):item.get('href') for item in package.findall('.//p:item',XMLNS)}
        assert {'EPUB/'+value for value in files.values()}==set(zipdoc.namelist())-{
            'mimetype','META-INF/container.xml','EPUB/package.opf'}
        spine=[files[obj.get('idref')] for obj in package.findall('.//p:itemref',XMLNS)]
        nav=xml['EPUB/nav.xhtml'].find('.//h:nav[@e:type="toc"]',XMLNS)
        links=nav.findall('.//h:a',XMLNS)
        assert len(links)==count and spine==['cover.xhtml','nav.xhtml']+[a.get('href') for a in links]
        headings=[a.text for a in links]
        assert [s[:10] for s in headings]==sorted(s[:10] for s in headings)
        for name,root in xml.items():
            if name.endswith('.xhtml'):
                for attr in ('src','href'):
                    assert all(el.get(attr) in files.values() for el in root.iter() if attr in el.attrib)
                if 'chapter-' in name:assert root.find('.//h:h1',XMLNS).text in headings
        picture=cv2.imdecode(np.frombuffer(zipdoc.read('EPUB/cover.jpg'),np.uint8),cv2.IMREAD_COLOR)
        assert picture.shape==(1400,1000,3) and np.std(picture)>22
        assert len(np.unique(picture[320:950:10,150:850:10,0]))>92
    with fitz.open(path) as doc:
        assert doc.is_reflowable and doc.metadata['title']==title
        assert [line[1] for line in doc.get_toc()]==headings
        base=doc.page_count
        content=''.join(page.get_text() for page in doc)
        assert '目录' in content
        doc.layout(width=330,height=520,fontsize=18)
        assert all(0<line[2]<=doc.page_count for line in doc.get_toc())
        assert doc.page_count>=count+2
        print('Read',path.name,'bytes',len(raw),'chapters',count,'pages',base,'->',doc.page_count,flush=True)
        return content


def layouts(browser,args):
    for width,height in [(1440,900),(390,844),(320,568),(812,375)]:
        for theme in THEMES:
            label=theme+'-'+str(width)
            with visit(browser,args,width,height) as v:
                v.open('&style='+theme)
                expect(v.page.locator('html')).to_have_attribute('data-theme',theme)
                snapshot(v,label+'-entry')
                panel=open_book(v)
                expect(panel.get_by_text('样书 · 3 篇')).to_be_visible()
                expect(panel.get_by_role('listitem')).to_have_count(3)
                check_panel(v,panel)
                snapshot(v,label+'-cover')
                if theme=='cozy' and width==390:
                    save(v,v.btn('下载样书 EPUB'),'sample.epub')
                    text=check_book(args.out/'sample.epub',3,include=['一叶知秋'])
                    assert '邮差把信放在花盆底下。' in text
                v.use(v.btn('翻开样书'))
                expect(panel.locator('article p')).to_contain_text('银杏叶')
                check_panel(v,panel)
                assert panel.locator('article p').bounding_box()['height']>=160
                snapshot(v,label+'-read')
                v.use(v.btn('下一篇'))
                expect(panel.locator('article p')).to_contain_text('捞月亮')
                v.use(v.btn('上一页'))
                expect(panel.locator('article p')).to_contain_text('银杏叶')
                v.use(v.btn('回到目录'))
                v.page.keyboard.press('Escape')
                expect(panel).to_have_count(0)
                expect(v.btn('做成电子书')).to_be_focused()
                expect(v.field).to_have_value('')
                assert v.frame.evaluate('typeof window.HubBeforeLeave!=="function"')
            print('PASS',label,flush=True)


def local(browser,args):
    for width,height in [(1440,900),(390,844)]:
        with visit(browser,args,width,height) as v:
            v.open()
            diary(v,'我的春天。\n'+SECRET)
            panel=open_book(v)
            source=panel.get_by_label('选择多篇手账')
            rows=panel.locator('ol li')
            expect(rows).to_have_count(1)
            v.ctx.set_offline(True)
            source.set_input_files([draft('2024-04-01',NOTE,'很不错'),draft('2024-04-01',NOTE,'很不错'),
                                    draft('2024-04-01','同一天的补记。'),draft('2023-02-29','无效日期。'),
                                    blob(b'\xff'),blob('空'*(64*1024)),blob('六月',OPAQUE+'.txt')])
            expect(panel.locator('[role=status]')).to_contain_text('已加入 3 篇，重复 1 篇')
            expect(panel.locator('[role=alert]')).to_contain_text('日期不正确')
            expect(panel.locator('[role=alert]')).to_contain_text('UTF-8')
            expect(panel.locator('[role=alert]')).to_contain_text('文件过大')
            expect(rows).to_have_count(4)
            v.use(v.btn('移除第 3 篇'))
            expect(rows).to_have_count(3)
            panel.get_by_label('书名').fill('山野 & 夏天')
            v.use(rows.last.locator('button').first)
            panel.get_by_label('本篇日期').fill('2023-01-01')
            panel.get_by_label('本篇标题').fill('改过的篇名')
            v.use(v.btn('回到目录'))
            expect(rows.first).to_contain_text('改过的篇名')
            snapshot(v,'personal-'+str(width))
            plain='private-'+str(width)+'.epub'
            save(v,v.btn('下载电子书 EPUB'),plain)
            content=check_book(args.out/plain,3,include=['山野 &amp; 夏天','改过的篇名',SECRET,'&lt;script&gt;'],
                               exclude=['外婆家','同一天的补记','很不错','还平静'])
            assert '我的春天。' in content and '春末的信。' in content
            panel.get_by_label('附上心情').check()
            save(v,v.btn('下载电子书 EPUB'),'mood-'+str(width)+'.epub')
            check_book(args.out/('mood-'+str(width)+'.epub'),3,include=['很不错','还平静'],mood=True)
            v.use(v.btn('关闭选集'))
            expect(v.field).to_have_value('我的春天。\n'+SECRET)
            assert v.frame.evaluate('typeof window.HubBeforeLeave==="function"')
            assert not v.frame.evaluate('HubBeforeLeave()') and v.events==['confirm']
            expect(open_book(v).locator('ol li')).to_have_count(1)
            check_privacy(v)
            print('PASS materials, offline, close and guard',width,flush=True)


def records(v):
    v.state['pages']=[
        dict(id=OPAQUE+str(i),date=date,content=content,title=caption,mood='很不错',sources='["'+OPAQUE+'"]')
        for i,(date,content,caption) in enumerate([
            ('2026-12-20',OPAQUE,'未选的手账'),
            ('2026-11-23','后半月的留页。','桥上的风'),
            ('2026-11-03','前半月的留页。','院里的树')])]
    v.state['memories']=[dict(id='memory',type='偏好',content=OPAQUE,topic='私人',sources='[]',
                              expires=None,updated='2026-11-23')]
    v.state['messages']=[dict(id='memory',role='user',content=OPAQUE)]
    v.state['pages'][2]['mood']='想起南边院子里的桂花'


def account(browser,args):
    for width,height in [(1440,900),(390,844)]:
        with visit(browser,args,width,height,'account') as v:
            records(v)
            v.open()
            count=len(v.queries)
            panel=open_book(v)
            expect(panel).not_to_contain_text('桥上的风')
            save(v,v.btn('下载样书 EPUB'),'empty-account-'+str(width)+'.epub')
            check_book(args.out/('empty-account-'+str(width)+'.epub'),3,
                       include=['一叶知秋'],exclude=['桥上的风','前半月'])
            panel.get_by_label('书名').fill('过去的十一月')
            v.use(v.btn('选账户留页'))
            expect(panel.get_by_label('留页月份')).to_have_value('2026-12')
            panel.get_by_label('留页月份').select_option('2026-11')
            check_panel(v,panel)
            snapshot(v,'saved-'+str(width))
            v.use(panel.locator('ul button').first)
            expect(panel.locator('ul button').first).to_be_disabled()
            v.use(v.btn('回目录'))
            expect(panel.locator('ol li')).to_have_count(1)
            v.use(v.btn('选账户留页'))
            v.use(v.btn('整月加入 2 篇'))
            expect(panel.locator('ol li')).to_have_count(2)
            expect(panel.get_by_label('书名')).to_have_value('过去的十一月')
            expect(panel.locator('ol li').first).to_contain_text('院里的树')
            expect(panel.locator('footer')).to_contain_text('重复 1 篇')
            save(v,v.btn('下载电子书 EPUB'),'chosen-account-'+str(width)+'.epub')
            check_book(args.out/('chosen-account-'+str(width)+'.epub'),2,
                       include=['后半月的留页。','前半月的留页。','过去的十一月'],
                       exclude=['未选的手账','很不错','一叶知秋','想起南边院子里的桂花'])
            panel.get_by_label('附上心情').check()
            v.use(panel.locator('ol li').first.locator('button').first)
            expect(panel.locator('article')).to_contain_text('想起南边院子里的桂花')
            check_panel(v,panel)
            save(v,v.btn('下载电子书 EPUB'),'chosen-mood-'+str(width)+'.epub')
            check_book(args.out/('chosen-mood-'+str(width)+'.epub'),2,
                       include=['很不错','想起南边院子里的桂花'],mood=True)
            assert v.queries[count:]==[] and not v.actions,v.queries
            v.use(v.btn('关闭选集'))
            expect(v.field).to_have_value('')
            second=open_book(v)
            expect(second.locator('ol li')).to_have_count(3)
            expect(second).not_to_contain_text('桥上的风')
            check_privacy(v)
            print('PASS private month and individual selection',width,flush=True)
    with visit(browser,args,390,844,'account') as v:
        records(v)
        v.state['preferences']['history']=0
        v.open()
        expect(open_book(v).get_by_text('选账户留页')).to_have_count(0)
        print('PASS history disabled',flush=True)


def isolation(browser,args):
    # The host confirms session changes; the subframe cannot override ownership.
    with visit(browser,args,390,844,'account') as v:
        records(v)
        current={'id':previous['IDENTITY']}
        def fixtures(route):
            path=urlsplit(route.request.url).path
            if route.request.method=='GET':
                if path=='/api/hub/session':
                    return route.fulfill(json={'authenticated':bool(current['id']),'userId':current['id']})
                if path=='/api/hub/health':return route.fulfill(json={'ok':True})
                if path=='/api/hub/recommend':return route.fulfill(json={'enabled':False})
                if path in ('/api/hub/state/hub-preferences','/api/hub/state/hub-workspace-calendar'):
                    return route.fulfill(json={'revision':1,'values':{}})
            return route.fallback()
        v.ctx.route('**/api/hub/**',fixtures)
        v.page.goto(args.base+'/?app='+WORK,wait_until='domcontentloaded')
        frame=v.page.frame_locator('iframe[data-module='+WORK+']')
        v.use(button(frame,'做成电子书'))
        v.use(button(frame,'选账户留页'))
        v.use(button(frame,'整月加入 1 篇'))
        expect(frame.get_by_role('dialog')).to_contain_text('未选的手账')
        for owner in ('other-synthetic-account',None):
            current['id']=owner
            v.state['preferences']['owner']=owner
            v.state['pages']=[]
            v.page.evaluate("window.dispatchEvent(new Event('focus'))")
            expect(frame.get_by_role('dialog')).to_have_count(0,timeout=18000)
            v.use(button(frame,'做成电子书'))
            expect(frame.get_by_role('dialog')).to_contain_text('样书 · 3 篇')
            expect(button(frame,'选账户留页')).to_have_count(0)
            expect(frame.get_by_role('dialog')).not_to_contain_text('未选的手账')
        v.frame=v.page.locator('iframe[data-module='+WORK+']').element_handle().content_frame()
        assert not v.actions
        check_privacy(v)
        print('PASS account A to B to guest',flush=True)


def faults(browser,args):
    with visit(browser,args,390,844) as v:
        v.open()
        panel=open_book(v)
        source=panel.get_by_label('选择多篇手账')
        source.set_input_files([blob(' '),blob(b'\x01x')])
        expect(panel.get_by_role('alert')).to_contain_text('字符')
        expect(panel.locator('ol li')).to_have_count(3)
        source.set_input_files([blob('a',str(i)+'.txt') for i in range(32)])
        expect(panel.get_by_role('alert')).to_contain_text('31')
        many=[draft('2025-01-'+str(i).zfill(2),'小寒前的手账'+str(i)) for i in range(1,31)]
        source.set_input_files(many+[draft('2025-01-31','月'*12000)])
        expect(panel.locator('ol li')).to_have_count(31)
        source.set_input_files(blob('今天'))
        expect(panel.get_by_role('alert')).to_contain_text('31')
        expect(panel.locator('ol li')).to_have_count(31)
        panel.get_by_label('书名').fill('')
        expect(panel.get_by_role('alert')).to_contain_text('书名')
        expect(v.btn('下载电子书 EPUB')).to_be_disabled()
        panel.get_by_label('书名').fill('过冬')
        save(v,v.btn('下载电子书 EPUB'),'month.epub')
        check_book(args.out/'month.epub',31,include=['小寒前的手账30','月'*12000])
        v.use(v.btn('关闭选集'))
        diary(v,SECRET)
        panel=open_book(v)
        v.frame.evaluate("""()=>{
            const toBlob=HTMLCanvasElement.prototype.toBlob;
            HTMLCanvasElement.prototype.toBlob=function(done,...args){
              HTMLCanvasElement.prototype.toBlob=toBlob;
              done(null);
            };
        }""")
        v.use(v.btn('下载电子书 EPUB'))
        expect(panel.get_by_role('alert')).to_contain_text('封面未能生成')
        save(v,v.btn('下载电子书 EPUB'),'recovered.epub')
        check_book(args.out/'recovered.epub',1,include=[SECRET])
        downloads=[]
        v.page.on('download',lambda d:downloads.append(d))
        v.frame.evaluate("""()=>{
            const toBlob=HTMLCanvasElement.prototype.toBlob;
            HTMLCanvasElement.prototype.toBlob=function(done,...args){
              HTMLCanvasElement.prototype.toBlob=toBlob;
              window.resumeCover=()=>toBlob.call(this,done,...args)
            };
        }""")
        v.use(v.btn('下载电子书 EPUB'))
        v.frame.wait_for_function("typeof resumeCover==='function'")
        v.use(v.btn('关闭选集'))
        v.frame.evaluate("resumeCover()")
        expect(open_book(v).locator('ol li')).to_have_count(1)
        v.frame.evaluate("""()=>{
            const get=File.prototype.arrayBuffer;
            File.prototype.arrayBuffer=function(){
              File.prototype.arrayBuffer=get;
              return new Promise(resolve=>window.resumeFile=async()=>resolve(await get.call(this)));
            };
        }""")
        source.set_input_files(blob('迟到的旧稿。'))
        v.frame.wait_for_function("typeof resumeFile==='function'")
        v.use(v.btn('关闭选集'))
        reopened=open_book(v)
        v.frame.evaluate("resumeFile()")
        expect(reopened.locator('ol li')).to_have_count(1)
        expect(reopened).not_to_contain_text('迟到的旧稿')
        expect(v.field).to_have_value(SECRET)
        assert not downloads
        check_privacy(v)
        print('PASS cap, maximum page, retry and dismissal',flush=True)


if __name__=='__main__':
    parser=ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:49316')
    parser.add_argument('--out',type=Path,default=Path('outputs/v8/tools/evening-book'))
    groups={'layouts':layouts,'local':local,'account':account,'isolation':isolation,'faults':faults}
    parser.add_argument('--groups',choices=list(groups),nargs='+',default=list(groups))
    parser.add_argument('--epubcheck',type=Path)
    parser.add_argument('--java',type=Path)
    args=parser.parse_args()
    args.base=args.base.rstrip('/')
    assert urlsplit(args.base).hostname in ('localhost','127.0.0.1')
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        print('Chrome',browser.version,flush=True)
        for group in args.groups:
            groups[group](browser,args)
        browser.close()
    if args.epubcheck:
        for path in sorted(args.out.glob('*.epub')):
            result=subprocess.run([str(args.java or 'java'),'-jar',str(args.epubcheck),str(path)],
                check=True,capture_output=True,timeout=90)
            log=(result.stdout+result.stderr).decode('utf8','replace')
            assert '0 fatals / 0 errors / 0 warnings' in log,(path.name,log)
            print('EPUBCheck OK',path.name,flush=True)
