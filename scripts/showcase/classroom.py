"""Package the two stand-alone classes from the reviewed offline exhibition."""
import argparse
from hashlib import sha256
from html import escape
import json
from pathlib import Path
from shutil import copytree
from tempfile import TemporaryDirectory

import fitz

from build import BOX, CLASS, TOWN, bundle, check, unpack
from verify import FILES

EXHIBIT = '3e16def909baac041e0acd2bff8ac99471f97530a1afaca6d0428e8b469d8add'
BOOKS = {
    '日游':'b866f66b7e85a3bb5c9336e52419dd30e4726855e1f20c07289ca9fa96afaa58',
    '夜游':'767650644c1b94f95101a3e117f98b4d5bf7fc0ae5fc5fe255d2902563ac4336',
}
LESSONS = {
    'field': {
        'title':'从西李庄到口头镇', 'copies':'30 分钟。每人一张学生页，备好铅笔和直尺。', 'image':'images/road.webp', 'alt':'秋日乡道上的枣树、田野和三轮车',
        'action':('xingtang/index.html','骑车赶集'), 'play':('ride.mp4','看 19 秒实录'),
        'prompt':'从西李庄村出发，沿路收进十二件货。到了镇上，找一找哪张图上有更多岔路。',
        'groups':[
            ('在图上认路','两张图的比例相同。先数岔路，再点「圈出路口」。纸上只统计完全落进图内的建筑。',
             [('day.html','日游路书'),('night.html','夜游路书'),('xingtang/compare.html','并排看村镇')]),
            ('把地图带走','打印路书，沿线比对村口和镇中心。电脑上的 Google Earth Pro 可打开 KMZ，底图需要联网。',
             [('day.pdf','日游纸本'),('night.pdf','夜游纸本'),('xingtang/data/atlas.kmz','村镇导览 KMZ')]),
        ],
        'foot':'村景和人物为创作。路线由公开路网推算，不能用于导航。建筑含遥感估高。扫码或打开外部地图需联网。',
        'docs':[('xingtang/START.txt','展台说明'),('xingtang/data/SOURCES.txt','路网'),('xingtang/data/FOOTPRINTS.txt','建筑'),
                ('xingtang/data/TERRAIN.txt','高程'),('xingtang/data/COVER.txt','地表'),('xingtang/fair/models/SOURCES.txt','模型'),
                ('xingtang/credits/illustrations.md','插画'),('xingtang/credits/Three.txt','Three.js'),('xingtang/credits/QR.txt','二维码')],
    },
    'score': {
        'title':'八拍里的星光', 'copies':'15 分钟。每组 1 至 5 人，合用一张学生页。', 'image':'images/music.jpg', 'alt':'铜色簧片、齿轮和八拍纸带',
        'action':('music/index.html','打开八音盒'), 'play':('MusicBox.mp4','听 8 秒演奏'),
        'prompt':'两次演奏之间，只换一个音。和同桌轮流改谱，听听是哪一拍变了。',
        'groups':[
            ('跟着星光改谱','先按「自动演奏」，听听原曲。把第四拍从 A4 移到 C5，再拨一遍八音盒。',
             [('music/试制纸谱.pdf','单条试制'),('music/工坊拼版-五条示范.pdf','五条示范'),('music/工坊说明.txt','拼版与重印')]),
            ('替同桌校对','先观察两张模拟纸带，再打开校对单。实物试制按 100% 实际尺寸打印，纸型和机芯要先试配。',
             [('music/03号-模拟打孔正确.jpg','正确样张'),('music/03号-模拟打孔失误.png','找一找错孔'),('music/03号-模拟校对单.png','核对答案')]),
        ],
        'foot':'学生页供记谱和听辨。实物打孔请使用试制纸谱。声音和图片由本机处理，关闭前先保存作品。扫码续写需联网。',
        'docs':[('MusicBox.txt','样片与原谱'),('music/先读我.txt','调音说明'),('music/来源与许可.txt','八音盒许可'),('music/工坊许可.txt','工坊许可')],
    },
}


def anchor(pair):
    path, label = pair
    return f'<a href="{escape(path)}">{escape(label)}</a>'


def page(name):
    spec = LESSONS[name]
    cards = ''.join(
        f'<section><h2>{title}</h2><p>{intro}</p><div class="links">{"".join(map(anchor, links))}</div></section>'
        for title, intro, links in spec['groups'])
    credit = ''
    if name == 'field':
        credit = ('<p>游戏配乐《风过枣林》。OpenAI 水彩插画。道路与建筑 © OpenStreetMap contributors、Overture Maps Foundation，ODbL 1.0。</p>'
                  '<p lang="en">© ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium. '
                  'Produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 '
                  'provided under COPERNICUS by the European Union and ESA; all rights reserved.</p>')
    return f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
<title>{spec['title']} · 丁康体验课</title>
<link rel="stylesheet" href="lesson.css">
</head>
<body class="{name}">
<main>
<header>
<img src="{spec['image']}" alt="{spec['alt']}">
<div class="intro">
<h1>{spec['title']}</h1>
<p>{spec['prompt']}</p>
<nav aria-label="开始体验">{anchor(spec['action'])}{anchor(spec['play'])}</nav>
</div>
</header>
<aside aria-label="备课">
<h2>上课用纸</h2>
<p>{spec['copies']}教师另留一张参考页。请用 A4 纸单面打印。</p>
<nav aria-label="打印材料"><a href="student.pdf">学生页 PDF</a><a href="teacher.pdf">教师页 PDF</a></nav>
</aside>
<div class="pair">{cards}</div>
<footer>
<p>{spec['foot']}</p>
<details><summary>使用说明与作品来源</summary>
<div class="links"><a href="student.html">学生电子页</a><a href="teacher.html">教师电子页</a>{''.join(map(anchor,spec['docs']))}</div>{credit}
</details>
</footer>
</main>
</body>
</html>
""".encode('utf8')


def selected(name):
    if name == 'field':
        return {'xingtang/'+part for part in TOWN} | {'day.html','night.html','ride.mp4','images/road.webp'}
    return {'music/'+part for part in BOX | CLASS | {'工坊说明.txt','工坊许可.txt'}} | {
        'MusicBox.mp4','MusicBox.txt','images/music.jpg'}


def checked_pdf(raw):
    with fitz.open(stream=raw,filetype='pdf') as doc:
        check(len(doc)==1 and not doc.embfile_count(), 'Unexpected PDF contents')
        for sheet in doc:
            check(abs(sheet.rect.width-595.28)<3 and abs(sheet.rect.height-841.89)<3, 'Expected A4 portrait')


def compile_lesson(base, target, name, exhibit, hashes):
    site = target/name
    inputs = {k:exhibit[k] for k in selected(name)}
    inputs['index.html'] = page(name)
    inputs['lesson.css'] = Path(__file__).with_name('lesson.css').read_bytes()
    for role in ('student','teacher'):
        for suffix in ('.pdf','.html'):
            path = f'{name}-class/{role}{suffix}'
            raw = (base/path).read_bytes()
            check(sha256(raw).hexdigest()==hashes[path], 'Paper changed: '+path)
            if suffix=='.pdf':
                checked_pdf(raw)
            inputs[role+suffix] = raw
    check(inputs['student.pdf']!=inputs['teacher.pdf'], 'Duplicate sheets')
    if name=='field':
        for variant,tag in [('日游','day'),('夜游','night')]:
            raw = (base/'tools/route-book/交付'/f'行唐路书-{variant}.pdf').read_bytes()
            check(sha256(raw).hexdigest()==BOOKS[variant], 'Route book changed')
            checked_pdf(raw)
            inputs[tag+'.pdf'] = raw
    for path,data in inputs.items():
        file = site/path
        file.parent.mkdir(exist_ok=True,parents=True)
        file.write_bytes(data)
    archive = target/(name+'.zip')
    files = bundle(site,inputs,archive)
    raw = archive.read_bytes()
    check(unpack(raw,set(inputs))==inputs,'Round trip failed')
    return {'zip':archive.name,'bytes':len(raw),'sha256':sha256(raw).hexdigest(),'files':files}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base',default=Path('outputs/v8'),type=Path)
    parser.add_argument('--out',default=Path('outputs/v8/lessons'),type=Path)
    parser.add_argument('--approved',default=Path(__file__).with_name('sheets.json'),type=Path)
    args = parser.parse_args()
    check(not args.out.exists(), 'Choose an unused output folder')
    raw = (args.base/'showcase/20261226-q/Dingkang-Showcase.zip').read_bytes()
    check(sha256(raw).hexdigest()==EXHIBIT, 'Unrecognized exhibition')
    exhibit = unpack(raw,FILES)
    hashes = json.loads(args.approved.read_text('utf8'))
    args.out.parent.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=args.out.parent) as tmp:
        dest = Path(tmp)/'draft'
        manifest = {name:compile_lesson(args.base,dest,name,exhibit,hashes) for name in LESSONS}
        # A recently inspected video can keep the whole directory open on Windows.
        # Copy to a fresh folder, then mark the pair complete with its manifest.
        copytree(dest,args.out)
        (args.out/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False),encoding='utf8')
        for k,m in manifest.items():
            print(k, m['bytes'], m['sha256'], len(m['files']))


if __name__=='__main__':
    main()
