"""Build and check two offline A4 school sheets. Use the existing public map only."""
from argparse import ArgumentParser
from collections import defaultdict
from hashlib import sha256
import json
import math
from pathlib import Path
import re
import subprocess

import fitz
from playwright.sync_api import sync_playwright


ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / 'public/apps/xilizhuang-koutou/data'
ATLAS_SHA = 'cbd0a55f43d8f8b2895d66daf8fa4e1116a06428dc4d32f30fde3decced2917a'
SOURCES = [
    ('© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'),
    ('ODbL 1.0', 'https://opendatacommons.org/licenses/odbl/1-0/'),
    ('GeoNames', 'https://www.geonames.org/export/'),
    ('Che 等 · 3D-GloBFP v4', 'https://doi.org/10.6084/m9.figshare.28904453.v4'),
    ('Overture Maps Foundation', 'https://docs.overturemaps.org/attribution/'),
    ('Shi 等 · 东亚建筑轮廓', 'https://doi.org/10.5281/zenodo.8174931'),
    ('CC BY 4.0', 'https://creativecommons.org/licenses/by/4.0/'),
    ('数据与处理说明', 'https://github.com/Adversit/dingkang/tree/main/public/apps/xilizhuang-koutou/data'),
]


def inputs():
    atlas = DATA / 'atlas.kmz'
    if not atlas.is_file() or sha256(atlas.read_bytes()).hexdigest() != ATLAS_SHA:
        raise ValueError('请先按仓库流程恢复素材和生成行唐展台，并复核 KMZ 版本。')
    render = """
      import {readFileSync} from 'node:fs';
      import {routeBook} from './components/portfolio/route-book.mjs';
      const atlas=readFileSync(process.argv[1]);
      process.stdout.write(routeBook({atlas}).content);
    """
    book = subprocess.check_output(['node','--input-type=module','-e',render,str(atlas)],cwd=ROOT).decode('utf8')
    charts = re.findall(r'<svg [^>]*viewBox="-600 -600 1200 1200".*?</svg>',book,re.S)
    roads, main, extra = (json.loads((DATA/(s+'.json')).read_text('utf8'))
                          for s in ('roads','footprints','footprints-extra'))
    nodes = {i:(x,y) for i,x,y in roads['nodes']}
    neighbours = defaultdict(set)
    for a,b,_ in roads['edges']:
        neighbours[a].add(b)
        neighbours[b].add(a)
    route = roads['route']
    assert len(route)==127 and all(a in neighbours[b] for a,b in zip(route,route[1:]))
    stops = [nodes[n] for n in route]
    distance = sum(math.dist(a,b) for a,b in zip(stops,stops[1:]))
    direct = math.dist(stops[0],stops[-1])
    assert tuple(round(x/1000,2) for x in (distance,direct,distance-direct))==(5.32,4.04,1.28)
    assert stops[-1][0]>stops[0][0] and stops[-1][1]<stops[0][1]
    assert len(charts)==2
    counts=[]
    for chart,place in zip(charts,['village','town']):
        cx,cy=roads['places'][place]['xy']

        def inside(p):
            return max(abs(p[0]-cx),abs(p[1]-cy))<=600
        roofs=[b for b in main['buildings']+extra['buildings'] if all(map(inside,b['points']))]
        junctions=[nodes[i] for i,adjacent in neighbours.items() if len(adjacent)>=3 and inside(nodes[i])]
        dots=re.findall(r'class="fork" cx="([^"]+)" cy="([^"]+)"',chart)
        assert len(junctions)==len(dots)
        assert all(any(math.dist(p,(cx+float(x),cy+float(y)))<.1 for x,y in dots) for p in junctions)
        assert len(roofs)==re.search('class="roofs" d="([^"]+)"',chart)[1].count('Z')
        if place=='village':
            assert any(r['estimatedHeightM']==6.4 and r['heightM'] is None for r in roofs)
        counts.append((len(roofs),len(junctions)))
    assert counts==[(302,5),(789,9)]
    print('127 points. Local distances in metres',distance,direct,'Roofs and junctions',counts)
    return charts,stops


def route_image(points,teacher):
    route='M'+'L'.join(f'{x},{y}' for x,y in points)
    a,b=points[0],points[-1]
    if teacher:
        direct=f'<path d="M{a[0]},{a[1]}L{b[0]},{b[1]}" stroke="#12665e" stroke-width="19" stroke-dasharray="55 40"/>'
    else:
        direct=''
    return f"""<svg viewBox="-220 -1610 4400 1910" role="img" aria-label="西李庄村至口头镇的候选路线，正北朝上">
    {direct}<path d="{route}" stroke="#943d22" stroke-width="29" fill="none" stroke-dasharray="37 52" stroke-linecap="round"/>
    <circle cx="{a[0]}" cy="{a[1]}" r="73" fill="white" stroke="#142e38" stroke-width="28"/>
    <circle cx="{b[0]}" cy="{b[1]}" r="83" fill="#142e38"/>
    <g font-size="202" font-weight="700" fill="#142e38"><text x="-70" y="-390">西李庄村</text>
    <text x="4150" y="-1360" text-anchor="end">口头镇</text><text x="-70" y="-1250">↑ 北</text></g></svg>"""


def credits():
    osm,odbl,names,che,over,shi,cc,repo = [f'<a href="{url}" rel="noreferrer">{text}</a>' for text,url in SOURCES]
    return f"""<footer>路网取自 {osm}，河北 2026-12-01 快照，{odbl}。地名核对 {names}。<br>
建筑约取自 2020 年，来自 {che} 与 {over} 收录的 {shi}。<br>
地名与建筑资料按 {cc} 署名。本站裁切图窗并重绘。{repo}　<b>候选路线仅供课堂读图，不可用于导航。</b></footer>"""


def page(charts,stops,teacher):
    role = '教师参考' if teacher else '学生练习'
    intro = '30 分钟 · 每人一支铅笔、一把直尺。发学生页，先独立描图，再两人交换核对。'
    if not teacher:
        intro = '用铅笔描线、圈路口，把判断依据写在横线上。图中上北下南、左西右东。'
    first = """<h2>01　两条线量的是什么？</h2>
<p>沿点线从空心圆描到实心圆，画出前进箭头。再用直尺连接两端。沿路约 5.32 千米，直距约 4.04 千米。</p>
<p class="fill">终点在起点的 <i></i> 方向，沿路多 <i></i> 千米。</p>"""
    if teacher:
        first="""<h2>01　方向与路程 <small>6 分钟</small></h2>
<p><b>终点在起点东偏北，多约 1.28 千米。</b>点线沿路，细虚线连接起终点。折线随道路转弯，比直线长。</p>
<p>用同一对路网端点计算。沿 127 个点累加相邻距离，再减两端的平面直距。5.32 − 4.04 = 1.28。</p>"""
    panels=''
    for chart,name,n,k in zip(charts,['西李庄村','口头镇'],[302,789],[5,9]):
        if not teacher:
            chart=re.sub(r'<circle class="fork"[^>]+/>','',chart)
        answer=f'{k} 处' if teacher else '<i></i> 处'
        panels+=f'<article><h3>{name}<span>{n} 个建筑轮廓</span></h3>{chart}<div class="bar"><span>200 米</span><b>路口 {answer}</b>↑ 北</div></article>'
    second = """<h2>02　同样大的地方，街巷有什么不同？</h2>
<p>每幅图以地名点为中心。圈出三条或更多道路相连的地方，靠得很近的岔口分开数，转弯不算。</p>"""
    compare="""<p class="fill">每格宽 200 米，每幅图边长 <i></i> 米。口头镇图比村图多 <i></i> 个建筑轮廓。</p>
<p class="line">能从轮廓数推算住了几户吗？写一条理由。</p>"""
    if teacher:
        second="""<h2>02　把两张图放在一起 <small>14 分钟</small></h2>
<p>图心为地名点，向四方各取 600 米。青点为三岔及以上路口，村图中心右上方有两个紧邻的路口。</p>"""
        compare="""<p><b>6 格 × 200 米 = 1,200 米。镇图多 4 处路口，多 487 个完整轮廓。</b>用 789 − 302 核对。</p>
<p>只数完全落入图内的建筑外轮廓。一个院子可能有多栋房屋，遥感也会合并或漏识。无法据此得出户数。空白处是否有小巷，还需核实。</p>"""
    third="""<h2>03　哪一条能算实测？</h2>
<p>把「估算」「实测」「故事」各填一次。乙是设想的调查方法，本资料没有现场量高记录。</p>
<div class="cases"><p>甲　图层中某建筑的遥感估高为 6.4 米。<i></i></p><p>乙　用测距仪在现场量高并记录读数。<i></i></p>
<p>丙　游戏里收齐四篮礼物，换一张赶集票。<i></i></p></div>
<p class="line">如果有人说“这栋房子实测高 6.4 米”，你会怎样改写？</p>"""
    if teacher:
        third="""<h2>03　把证据和故事分开 <small>10 分钟</small></h2>
<p><b>甲为估算。</b>可改写为“遥感模型估计该建筑高约 6.4 米”。原图层没有实测高度。</p>
<p><b>乙为实测方法。</b>设想中使用仪器并记录。追问还需记什么，例如测量日期、对象与误差。</p>
<p><b>丙为故事。</b>收集四篮、换票是游戏设定，不能据此断定当地有这种习俗。</p>
<p class="review"><b>离堂检查</b>　请学生用一句话解释“图上有标记”和“到现场测过”的差别。能指出数据来源和一项局限即可。</p>"""
    return f"""<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none';style-src 'unsafe-inline';base-uri 'none';form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="referrer" content="no-referrer">
<title>行唐乡土读图课 · {role}</title><style>{CSS}</style></head>
<body><main><header><h1>从西李庄村到口头镇</h1><b>行唐读图课 · {role}</b></header>
<p class="intro">{intro}</p>
<section class="route">{route_image(stops,teacher)}<div>{first}</div></section>
<section>{second}<div class="key"><span>候选线</span><span>其他道路</span><span>路线端点</span><span>建筑轮廓</span></div>
<div class="maps">{panels}</div>{compare}</section><section>{third}</section>{credits()}</main></body></html>"""

CSS = """
*{box-sizing:border-box}
body{margin:0;color:#173239;background:#dfe9e5;font:16px/1.55 "Microsoft YaHei",sans-serif}
main{width:min(100%,850px);margin:16px auto;padding:30px;background:white}
h1,h2,h3,p{margin:0}
header,h3,.bar,.key{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
header{border-top:5px solid #0b5f5b;padding-top:8px}
h1{font:700 30px/1.3 SimSun,serif;letter-spacing:.035em}
h2{font-size:19px;color:#933c21;line-height:1.4;margin-bottom:4px}
h2 small{font:600 14px/1.4 sans-serif;color:#0b5f5b;margin-left:10px}
.intro{margin-top:4px;color:#405961}
section,footer{border-top:1px solid #a9bfbc;margin-top:10px;padding-top:9px}
.route,.maps{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:20px}
.route{align-items:center;grid-template-columns:40% minmax(0,1fr)}
.route svg{background:#f6efdc;border-radius:7px}
svg{display:block;width:100%;overflow:hidden}
article svg{background:#faf7ec;outline:1px solid #a8b4ae}
article path{stroke-linejoin:round;stroke-linecap:round;fill:none}
.grid{stroke:#c0c9c2;stroke-width:2.5}
.roofs{fill:#ab916b}
.streets{stroke:#273f44;stroke-width:6}
.trail{stroke:#ab4021;stroke-width:11}
.stop{fill:#ab4021;stroke:#fff;stroke-width:5}
.fork{fill:#006d69;stroke:#fff;stroke-width:4}
h3{font-size:17px;margin:4px 0}
h3 span,.bar,.key{font-weight:400;font-size:14px}
.key{margin-top:4px;justify-content:flex-start;gap:24px}
.key span:before{display:inline-block;content:"";width:20px;vertical-align:middle;border-top:4px solid #ab4021;margin-right:6px}
.key span:nth-child(2):before{border-top:2px solid #273f44}
.key span:nth-child(3):before{border-top:9px solid #ab4021;width:9px;border-radius:50%}
.key span:last-child:before{border-top:10px solid #ab916b}
.bar{margin-top:7px;font-weight:700;color:#0b5552}
.bar span{width:16.666667%;white-space:nowrap;text-align:center;position:relative;margin-top:4px}
.bar span:before{position:absolute;top:-6px;left:0;content:"";width:100%;border:1.5px solid;border-top:0;height:4px;box-sizing:border-box}
.fill,p+p,.maps+p{margin-top:4px}
i{display:inline-block;vertical-align:baseline;width:4em;height:1.45em;border-bottom:1px solid #506668}
.line{border-bottom:1px solid #9fb2b0;padding-bottom:23px}
.cases{margin:4px 0 5px}
.cases p{display:flex;align-items:center;justify-content:space-between;gap:4px}
.cases i{width:7em;flex:none;margin-right:2mm}
.review{background:#ebf5f2;padding:6px 9px}
footer{font-size:14px;color:#425c5c;line-height:1.45}
a{color:inherit;text-decoration:underline;text-underline-offset:2px}
@media screen and (max-width:650px){
  main{padding:15px;margin:0}
  .maps,.route{grid-template-columns:minmax(0,1fr);gap:10px}
  h1{font-size:25px}
  .cases i{width:4em}
}
@page{size:A4 portrait;margin:11mm 13mm}
@media print{
  html,body{background:white}
  body{font-size:10.5pt;line-height:1.44;print-color-adjust:exact;-webkit-print-color-adjust:exact}
  main{padding:0;margin:0}
  h1{font-size:22pt}
  h2{font-size:13pt}
  h3{font-size:12pt}
  .key,h3 span,.bar,h2 small{font-size:10pt}
  header{padding-top:5px}
  section,footer{margin-top:6px;padding-top:5px}
  .key{margin-top:1px}
  .maps{gap:24px}
  footer{font-size:9pt;line-height:1.35}
}
"""


def check(page, output, teacher):
    issues=[]
    page.on('request',lambda r:issues.append(r.url) if r.url.startswith('http') else None)
    page.on('pageerror',lambda err:issues.append(str(err)))
    page.goto(output.as_uri())
    assert not page.locator('script,iframe,form,img').count()
    assert page.locator('.fork').count()==(14 if teacher else 0)
    assert page.locator('i').count()==(0 if teacher else 9)
    assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
    page.emulate_media(media='print')
    for chart in page.locator('article').all():
        assert abs(chart.locator('svg').bounding_box()['width']-chart.locator('.bar span').bounding_box()['width']*6)<.2
    pdf=output.with_suffix('.pdf')
    page.pdf(path=pdf,prefer_css_page_size=True,format='A4',print_background=True)
    with fitz.open(pdf) as doc:
        print(pdf.name,len(doc),'pages')
        assert len(doc)==1
        paper=doc[0]
        paper.get_pixmap(matrix=fitz.Matrix(1.5,1.5)).save(output.with_suffix('.png'))
        words=''.join(paper.get_text().split())
        for text in ['行唐读图课','西李庄村','口头镇','不可用于导航','OpenStreetMap','ODbL','6.4米','CCBY4.0']:
            assert text in words,text
        assert len(paper.get_images())==0
        assert abs(paper.rect.width-595)<2 and abs(paper.rect.height-842)<2
        margin=fitz.Rect(29,21,566,820)
        assert all(fitz.Rect(b[:4]) in margin for b in paper.get_text('blocks'))
        assert all(url in {l.get('uri') for l in paper.get_links()} for _,url in SOURCES)
        print('Text, margins, vectors, credits checked. SHA256',sha256(pdf.read_bytes()).hexdigest())
    assert not issues


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,default=ROOT/'outputs/v8/field-class')
    out=parser.parse_args().out.resolve()
    out.mkdir(parents=True,exist_ok=True)
    charts,stops=inputs()
    with sync_playwright() as api:
        browser=api.chromium.launch(channel='chrome',args=['--no-proxy-server'])
        print('Chrome',browser.version)
        for teacher in [False,True]:
            name='teacher' if teacher else 'student'
            target=out/(name+'.html')
            markup=page(charts,stops,teacher)
            target.write_text(markup,encoding='utf8',newline='\n')
            assert target.read_text('utf8')==markup and '?'*3 not in markup
            print(name,'HTML',len(target.read_bytes()),sha256(target.read_bytes()).hexdigest())
            context=browser.new_context(offline=True,viewport={'width':390,'height':844})
            check(context.new_page(),target,teacher)
            context.close()
        browser.close()
