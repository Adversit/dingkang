"""Build the offline exhibition from six approved public examples. No discovery or network."""
import argparse
from base64 import b64decode, b64encode
from hashlib import sha256
from html import escape
from io import BytesIO
import json
from pathlib import Path
import re
from shutil import copyfile, copytree
from tempfile import TemporaryDirectory
from xml.etree import ElementTree as ET
from zipfile import ZipFile, ZIP_DEFLATED, ZIP_STORED

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
RIDE = 'https://dingkang.vercel.app/?app=xilizhuang-koutou&map=ride'
SAMPLES = {
    'instrument': ('outputs/v8/exhibit/music-film/delivery/MusicBox/index.html',
                   'f29164c6c1d311424ebcf1e7a3f97e9f028976bf1339f3f76039efb6a318a726'),
    'license': ('outputs/v8/exhibit/music-film/delivery/MusicBox/来源与许可.txt',
                '647c1838c38a5d59154c6b59f91257cc695a387d7ae600fb0d56470d0c3dbf19'),
    'recital': ('outputs/v8/exhibit/music-film/delivery/MusicBox.mp4',
                '6454d89ce69433a666a2393ff051216fa5d979960e320a033edba09439299610'),
    'notes': ('outputs/v8/exhibit/music-film/delivery/MusicBox.txt',
              'b941c6d7d12a0768da22a53ea53b0907efe0047795b3f3ee6b4338f7d16969d4'),
    'day': ('outputs/v8/tools/route-book/交付/行唐路书-日游.html',
            '4c85e421d76f20d56891a98d188bc35619d2d180a7fa5af64bb6c14f836acc11'),
    'night': ('outputs/v8/tools/route-book/交付/行唐路书-夜游.html',
              'bbb2f7a42623ead28bba33333f8b35dda1e4378980b518bf947850baf46c87aa'),
    'box': ('outputs/v8/exhibit/MusicBox-Sound-to-Paper.zip',
            'a2d0a3edcf7c28fec4aedb674f3c1c35aae5f818b3ed80732d59121a3d405994'),
    'room': ('outputs/v8/exhibit/MusicBox-Workshop-Classroom.zip',
             'f90e592e1d2580a86374fd2f2515a5ee5b1f9290c79ddab65b80046461ecb5d3'),
    'islands': ('outputs/v8/rescue-mobile/index.html',
                'c6b938dd0c4034eed7a6565289a8b273573e4546b9216b709b0adf429c5e0f66'),
    'book': ('outputs/v8/tools/evening-book/delivery/sample.epub',
             '9501ed0c15cd566afe98c46fb7f6b155a2f74020dd5f115294861c2f7565f312'),
    'movie': ('outputs/v8/movieD/desktop.mp4',
              '3ef96bba42a03624f98eda53b17987684fe15a7ebbaa1c99056244ce3a8a86db'),
}

BOX = {'index.html','先读我.txt','八音盒-97bpm.mid','切割图.svg','来源与许可.txt','试制纸谱.pdf'}
CLASS = {'03号-单条重印.pdf','03号-模拟打孔失误.png','03号-模拟打孔正确.jpg',
         '03号-模拟校对单.png','工坊拼版-五条示范.pdf'}
ROOM = CLASS | (BOX-{'八音盒-97bpm.mid'})
TOWN = {'index.html','compare.html','data/SOURCES.txt','data/FOOTPRINTS.txt','data/TERRAIN.txt',
        'data/COVER.txt','data/route.kml','data/atlas.kmz','data/roads.json','data/footprints.json','data/footprints-extra.json',
        'fair/models/SOURCES.txt','START.txt','credits/Three.txt','credits/illustrations.md',
        'credits/QR.txt','SHA256SUMS.txt'}
BOOK = {'mimetype','META-INF/container.xml','EPUB/book.css','EPUB/cover.jpg','EPUB/cover.xhtml',
        'EPUB/chapter-1.xhtml','EPUB/chapter-2.xhtml','EPUB/chapter-3.xhtml','EPUB/nav.xhtml','EPUB/package.opf'}


def check(value, message):
    if not value:
        raise ValueError(message)


def digest(data):
    return sha256(data).hexdigest()


def unpack(data, allowed):
    with ZipFile(BytesIO(data)) as z:
        names = z.namelist()
        check(set(names)==allowed and len(names)==len(allowed), 'Unexpected or missing ZIP member')
        check(sum(entry.file_size for entry in z.infolist()) < 48*1024**2, 'Unpacked ZIP exceeds 48 MiB')
        check(all((entry.external_attr >> 28) != 10 for entry in z.infolist()), 'ZIP contains a symbolic link')
        # Every allowed name is a constant. Do not use extractall on input archives.
        return {name:z.read(name) for name in sorted(allowed)}


def collect(root, expected):
    result, sources = {}, []
    for key, (name, checksum) in {**SAMPLES, 'town':('public/downloads/xingtang.zip',expected)}.items():
        path = root/name
        check(path.resolve().is_relative_to(root) and path.stat().st_size < 36*1024**2, 'Invalid input '+name)
        data = path.read_bytes()
        got = digest(data)
        check(got==checksum.lower(), 'Input changed, check the approved source before rebuilding: '+name+' '+got)
        sources.append({'name':name,'sha256':got,'bytes':len(data)})
        result[key] = data
    return result, sources


def documents(book):
    check(book['mimetype']==b'application/epub+zip', 'Invalid EPUB')
    items = ET.fromstring(book['EPUB/nav.xhtml']).findall('.//{*}a')
    check([a.get('href') for a in items]==[f'chapter-{i}.xhtml' for i in range(1,4)], 'Unexpected table of contents')
    chapters, contents = [], []
    for i,a in enumerate(items,1):
        article = ET.fromstring(book['EPUB/'+a.get('href')])
        name = article.findtext('.//{*}h1')
        check(a.text==name, 'Chapter title mismatch')
        date, heading = name.split(' · ')
        lines = [escape(''.join(node.itertext())) for node in article.findall('.//{*}p')]
        check(any(lines), 'No text in chapter')
        contents.append(f'<a href="#part-{i}">{escape(heading)}</a>')
        paragraphs = ''.join('<p>'+s+'</p>' for s in lines if s)
        chapters.append(f'<section id="part-{i}"><time>{escape(date)}</time><h2>{escape(heading)}</h2>{paragraphs}</section>')
    return {'@CONTENTS@':'\n'.join(contents),'@CHAPTERS@':'\n'.join(chapters)}


def unpack_town(town):
    signed = {path:code for line in town['SHA256SUMS.txt'].decode('utf-8').splitlines()
              for code,path in [line.split('  ',1)]}
    check(signed=={n:digest(v) for n,v in town.items() if n!='SHA256SUMS.txt'}, 'Invalid town manifest')
    check(b'](../' not in town['credits/illustrations.md'], 'Town credits require missing repository documents')
    check(RIDE in town['START.txt'].decode('utf-8'), 'Online ride URL changed')
    html = town['index.html'].decode('utf-8')
    painting = re.search(r'data-road="data:image/webp;base64,([A-Za-z0-9+/=]+)"',html)
    check(painting, 'Missing original watercolor')
    route = json.loads(town['data/roads.json'])
    nodes = {n:(x,z) for n,x,z in route['nodes']}
    coordinates = [nodes[i] for i in route['route']]
    min_x = min(x for x,z in coordinates)
    max_x = max(x for x,z in coordinates)
    min_z = min(z for x,z in coordinates)
    max_z = max(z for x,z in coordinates)
    path = ' '.join(f'{6+164*(x-min_x)/(max_x-min_x):.2f},{5+41*(z-min_z)/(max_z-min_z):.2f}' for x,z in coordinates)
    check(route['routeMetres']==5322, 'Check route length, cover and captions')
    return b64decode(painting[1],validate=True),path


def quiet_context(browser, width, height, **kwargs):
    ctx = browser.new_context(viewport={'width':width,'height':height},offline=True,permissions=[],
                              locale='zh-CN',service_workers='block',**kwargs)
    issues = []
    ctx.on('console',lambda msg:issues.append(msg.text[:140]) if msg.type=='error' else None)
    ctx.on('request',lambda req:issues.append('external '+req.url[:70]) if req.url.startswith(('http:', 'https:')) else None)
    ctx.on('weberror',lambda err:issues.append(str(err.error)[:140]))
    ctx.add_init_script("""Object.defineProperty(navigator, 'mediaDevices', {
      get(){throw new Error('Unexpected media device request')}
    });""")
    return ctx, issues


def pictures(site, temp):
    # Capture only existing products, their QR and a decoded frame of the supplied recording.
    # No generated footage, private desktop, external media or page scripts are captured.
    film = temp/'still.html'
    film.write_text('<!doctype html><style>body{margin:0}video{width:540px;height:960px}</style>'
                    f'<video src="{(site/"ride.mp4").as_uri()}" muted playsinline></video>', encoding='utf-8')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome',args=['--enable-unsafe-swiftshader','--use-fake-device-for-media-stream'])
        ctx, errors = quiet_context(browser,1450,890,reduced_motion='reduce')
        page = ctx.new_page()
        page.set_default_timeout(16000)
        page.goto((site/'music/index.html').as_uri())
        player = page.locator('canvas[data-light=studio]')
        player.wait_for()
        player.screenshot(path=site/'images/music.jpg',type='jpeg',quality=94)
        page.set_viewport_size({'width':1380,'height':860})
        page.goto((site/'xingtang/index.html').as_uri())
        code = page.locator('.show-qr canvas')
        code.wait_for()
        data = code.evaluate("c=>c.toDataURL('image/png').split(',')[1]")
        (site/'images/ride-qr.png').write_bytes(b64decode(data,validate=True))
        page.set_viewport_size({'width':425,'height':780})
        page.goto((site/'islands/index.html').as_uri())
        board = page.locator('canvas')
        board.wait_for()
        page.evaluate("async()=>{await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))}")
        page.screenshot(path=site/'images/islands.png',clip={'x':10,'y':242,'width':405,'height':408})
        page.set_viewport_size({'width':540,'height':960})
        page.goto(film.as_uri())
        movie = page.locator('video')
        movie.evaluate("""v=>new Promise((resolve,reject)=>{
          v.onseeked=()=>resolve();v.onerror=()=>reject(new Error('No film'));v.currentTime=.65
        })""")
        movie.screenshot(path=site/'images/film.jpg',type='jpeg',quality=92)
        ctx.close()
        browser.close()
        check(not errors, errors)


def write_site(site, original, work):
    archive = unpack(original['box'], BOX)
    check(set(archive['来源与许可.txt'].splitlines()) <= set(original['license'].splitlines()),
          'Incomplete instrument credits')
    archive.update({'index.html':original['instrument'],'来源与许可.txt':original['license']})
    notes = original['notes'].decode().replace('MusicBox/index.html','music/index.html').replace('MusicBox 目录','music 目录')
    sheets = unpack(original['room'], ROOM)
    for name in ('试制纸谱.pdf','切割图.svg'):
        check(archive[name]==sheets[name], 'Different editions of '+name)
    town = unpack(original['town'], TOWN)
    landscape, route = unpack_town(town)
    book = unpack(original['book'], BOOK)
    # file: opens SVG and KML as new pages even with download. Bind the two small
    # downloadable files by value, so browsers can save their names and bytes.
    fields = {**documents(book),'@ROUTE@':route,'@RIDE@':escape(RIDE,quote=True),
              '@SVGDATA@':'data:image/svg+xml;base64,'+b64encode(archive['切割图.svg']).decode('ascii'),
              '@KMLDATA@':'data:application/vnd.google-earth.kml+xml;base64,'+b64encode(town['data/route.kml']).decode('ascii')}
    contents = {
        'MusicBox.mp4':original['recital'], 'MusicBox.txt':notes.encode(),
        'day.html':original['day'], 'night.html':original['night'],
        **{'music/'+name:body for name,body in archive.items()},
        **{'music/'+name:sheets[name] for name in CLASS},
        'music/工坊说明.txt':sheets['先读我.txt'],
        'music/工坊许可.txt':sheets['来源与许可.txt'],
        **{'xingtang/'+name:body for name,body in town.items()},
        'images/road.webp':landscape,
        'images/book.jpg':book['EPUB/cover.jpg'],
        '一叶知秋.epub':original['book'],
        'ride.mp4':original['movie'],
        'islands/index.html':original['islands'],
    }
    for filename in ('index.html','about.html','read.html','show.css'):
        page = (HERE/filename).read_text(encoding='utf-8')
        for key,value in fields.items():
            page = page.replace(key,value)
        check(not re.search(r'@[A-Z]+@',page),'Unresolved template in '+filename)
        contents[filename] = page.encode('utf-8')
    for name,body in contents.items():
        path = site/name
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(body)
    pictures(site,work)
    return set(contents)|{'images/music.jpg','images/ride-qr.png','images/islands.png','images/film.jpg'}


def bundle(site, names, archive):
    files = []
    with ZipFile(archive,'x',compression=ZIP_DEFLATED,compresslevel=8) as z:
        for name in sorted(names):
            data = (site/name).read_bytes()
            method = ZIP_STORED if Path(name).suffix.lower() in ('.webp','.jpg','.png','.epub','.mp4','.kmz') else ZIP_DEFLATED
            z.writestr(name,data,compress_type=method)
            files.append({'name':name,'bytes':len(data),'sha256':digest(data)})
    return files


def build():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('--root',type=Path,default=HERE.parents[1])
    args.add_argument('--edition',required=True,help='New release identifier e.g. 20261226-a')
    args.add_argument('--xingtang-sha256',required=True,help='Approved hash of the offline town release')
    opt = args.parse_args()
    root = opt.root.resolve()
    check(re.fullmatch(r'[a-zA-Z0-9][a-zA-Z0-9_-]{0,35}',opt.edition),'Invalid release identifier')
    original, sources = collect(root,opt.xingtang_sha256)
    output = root/'outputs/v8/showcase'/opt.edition
    check(not output.exists(), 'Choose a new --edition. Output already exists')
    work = root/'work/v8/exhibit/showcase'
    work.mkdir(parents=True,exist_ok=True)
    with TemporaryDirectory(dir=work) as tmp:
        draft = Path(tmp)/'package'
        site = draft/'Dingkang-Showcase'
        names = write_site(site,original,Path(tmp))
        archive = draft/'Dingkang-Showcase.zip'
        entries = bundle(site,names,archive)
        manifest = {'edition':opt.edition,'sources':sources,'files':entries,
                    'zip':{'name':archive.name,'bytes':archive.stat().st_size,'sha256':digest(archive.read_bytes())}}
        (draft/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
        from verify import inspect_bundle
        inspect_bundle(draft)
        # Windows can keep decoded files open briefly and deny a whole-directory rename.
        # Publish the manifest last so incomplete copies cannot pass verification.
        output.mkdir(parents=True)
        copytree(site,output/site.name)
        copyfile(archive,output/archive.name)
        copyfile(draft/'manifest.json',output/'manifest.json')
        inspect_bundle(output)
        print(output,manifest['zip'])


if __name__=='__main__':
    build()
