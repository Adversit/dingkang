"""Check print bounds, offline pages and the exact eight readings in an offline MusicBox."""
from argparse import ArgumentParser
from hashlib import sha256
import json
from pathlib import Path
import re

import fitz
from playwright.sync_api import expect, sync_playwright
from build import TITLES, SOURCE, NOTES, READINGS, render

parser=ArgumentParser(description=__doc__)
parser.add_argument('--out',type=Path,required=True)
parser.add_argument('--evidence',type=Path,required=True)
parser.add_argument('--workshop',type=Path,required=True)
args=parser.parse_args()
evidence=args.evidence
evidence.mkdir(parents=True,exist_ok=True)
score=[NOTES[int(n)] for n in SOURCE]
assert score==['C4','E4','G4','A4','A4','G4','D4','C4']
assert [i+1 for i,notes in enumerate(zip(score,READINGS)) if notes[0]!=notes[1]]==[3,5,7]


def inspect(role):
    src=args.out/(role+'.html')
    text=src.read_text(encoding='utf-8')
    assert text==render(role)
    assert not re.search(r'http:|https:|src=|<script|file:|\?{4}|\ufffd',text)
    pdf=args.out/(role+'.pdf')
    with fitz.open(pdf) as doc:
        assert len(doc)==1
        page=doc[0]
        width,height=[n*25.4/72 for n in (page.rect.width,page.rect.height)]
        assert abs(width-210)<.5 and abs(height-297)<.5
        assert not page.get_links() and not doc.embfile_count()
        for ref,ext,kind,*_ in page.get_fonts():
            if kind=='Type3':
                assert doc.xref_get_key(ref,'CharProcs')[0] in ('xref','dict')
            else:
                assert doc.extract_font(ref)[3],(kind,ext)
        items=[s for block in page.get_text('dict')['blocks'] for line in block.get('lines',[])
               for s in line['spans'] if s['text'].strip()]
        smallest=min(s['size'] for s in items)
        assert smallest>=9.9
        edges=min(min(a,b,page.rect.width-c,page.rect.height-d)
                  for a,b,c,d in (s['bbox'] for s in items))*25.4/72
        assert edges>8
        content=''.join(page.get_text().split())
        expected=['八拍里的星光',TITLES[role],'每组1–5人','每分钟97拍','请勿打孔','15音机芯','41毫米','Dingkang']
        if role=='student':
            expected+=['不同的音','我们的八拍','更高','更低','模拟读数',''.join(READINGS)]
        else:
            expected+=['第4、5拍都是A4','C4E4G4C5A4G4D4C4','试模拟样张','第3拍·漏孔','第5拍·错轨',
                       '第7拍·多孔','A4变成C5','D4旁多了A4','50×20毫米']
        for phrase in expected:
            assert phrase.replace(' ','') in content,phrase
        assert not re.search(r'\?{4}|\ufffd|file:|Users\\|https?://',content)
        page.get_pixmap(dpi=110).save(str(evidence/(role+'.png')))
        page.get_pixmap(dpi=100,colorspace=fitz.csGRAY).save(str(evidence/(role+'-gray.png')))
        return {'mm':[round(width,2),round(height,2)],'smallestPt':round(smallest,2),
                'minTextInsetMm':round(edges,2),'pdfBytes':pdf.stat().st_size,'sha256':sha256(pdf.read_bytes()).hexdigest()}


def check_workshop(page):
    page.goto(args.workshop.resolve().as_uri())
    room=page.get_by_role('region',name='手摇八音盒')
    def button(title):
        return page.get_by_role('button',name=title,exact=True)
    def verify_score(values):
        for i,n in enumerate(values):
            expect(room.get_by_role('slider',name=f'第 {i+1} 拍')).to_have_value(n)
    verify_score(SOURCE)
    expect(room.get_by_role('slider',name='每分钟拍数')).to_have_value('97')
    button('自动演奏').click()
    button('暂停').click()
    room.get_by_role('slider',name='第 4 拍').press('ArrowUp')
    verify_score('02354310')
    expect(room.get_by_role('slider',name='第 4 拍')).to_have_attribute('aria-valuetext',re.compile('C5'))
    expect(button('录成短片')).to_be_visible()
    button('还原初始旋律').click()
    verify_score(SOURCE)
    for title in ('做纸带','校对孔位','试模拟样张'):
        button(title).click()
    dialog=page.get_by_role('dialog',name='纸带校对')
    tabs=dialog.locator('button[data-verdict]')
    expect(tabs).to_have_count(8)
    kinds=tabs.evaluate_all('nodes=>nodes.map(n=>n.dataset.verdict)')
    assert kinds==['match','match','missing','match','off','match','extra','match'],kinds
    readings=[]
    for i in range(8):
        tabs.nth(i).click()
        status=dialog.get_by_role('status').inner_text()
        values=re.findall('[A-G][45]',status.split('读数')[-1])
        assert sorted(values)==sorted(re.findall('[A-G][45]',READINGS[i])),status
        readings.append(status)
    for title in ('听原谱','听孔位'):
        button(title).click()
        expect(button(title)).to_have_attribute('aria-pressed','true')
        button(title).click()
        expect(button(title)).to_have_attribute('aria-pressed','false')
    page.screenshot(path=evidence/'proof.png')
    return readings


stats={role:inspect(role) for role in TITLES}
with sync_playwright() as pw:
    browser=pw.chromium.launch(channel='chrome',args=['--disable-webgl','--use-fake-device-for-media-stream'])
    context=browser.new_context(offline=True,service_workers='block')
    page=context.new_page()
    issues=[]
    page.on('pageerror',lambda error:issues.append(str(error)))
    page.on('request',lambda r:issues.append(r.url) if r.url.startswith(('http:','https:')) else None)
    page.add_init_script("Object.defineProperty(navigator,'mediaDevices',{get(){throw Error('Denied')}})")
    stats['chrome']=browser.version
    for role in TITLES:
        page.goto((args.out/(role+'.html')).resolve().as_uri())
        assert page.locator('.melody g text[y="154"]').all_text_contents()==score
        if role=='student':
            assert page.locator('.reading span').all_text_contents()==READINGS
            expect(page.locator('.empty span')).to_have_count(8)
        for width in (320,390,1366):
            page.set_viewport_size({'width':width,'height':850})
            page.screenshot(path=evidence/f'{role}-{width}.png',full_page=True)
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),(role,width)
            if width<800:
                assert page.evaluate("""()=>document.querySelector('.device').getBoundingClientRect().bottom
                 <= document.querySelector('.brief').getBoundingClientRect().top"""),(role,width)
        page.emulate_media(media='print')
        assert page.locator('main').evaluate('m=>m.scrollHeight<=m.clientHeight+1')
        if role=='student':
            height=page.locator('.empty span').first.bounding_box()['height']*25.4/96
            assert height>=16
            stats[role]['writeHeightMm']=round(height,2)
        page.emulate_media(media='screen')
    stats['workshop']=check_workshop(page)
    stats['workshopSHA256']=sha256(args.workshop.read_bytes()).hexdigest()
    browser.close()
    assert not issues,issues
stats['externalRequestsAndErrors']=issues
(evidence/'check.json').write_text(json.dumps(stats,indent=2,ensure_ascii=False),encoding='utf-8')
print(json.dumps(stats,ensure_ascii=False))
