"""Verify the exact ZIP, then use it from fresh local Chrome/Edge profiles, offline."""
import argparse
from base64 import b64decode, b64encode
from html.parser import HTMLParser
from io import BytesIO
import json
from pathlib import Path
import re
from tempfile import TemporaryDirectory
from urllib.parse import unquote, urlsplit
from xml.etree import ElementTree as ET
from zipfile import ZipFile

import av
import cv2
import fitz
import numpy as np
from playwright.sync_api import sync_playwright, expect

from build import BOOK, BOX, CLASS, RIDE, SAMPLES, TOWN, check, digest, documents, quiet_context, unpack, unpack_town


PAGES = {'index.html','read.html','about.html'}
FILES = PAGES | {'MusicBox.txt','MusicBox.mp4','day.html','night.html'} | {'show.css','ride.mp4','islands/index.html','一叶知秋.epub'} | {
    'images/'+n for n in ['road.webp','book.jpg','music.jpg','film.jpg','islands.png','ride-qr.png']
} | {'music/'+n for n in BOX|CLASS|{'工坊说明.txt','工坊许可.txt'}} | {'xingtang/'+n for n in TOWN}


class Links(HTMLParser):
    def __init__(self, text):
        super().__init__()
        self.ids = set()
        self.links = []
        self.feed(text)
        self.close()

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        check(tag not in ('script','iframe','form','object','embed','base') and
              not any(k.startswith('on') for k in a), 'Active content in gallery')
        if 'id' in a:
            check(a['id'] not in self.ids, 'Duplicate ID')
            self.ids.add(a['id'])
        for key in ('href','src','poster'):
            if key in a:
                self.links.append((tag,a[key],a))


def check_pages(data):
    pages = {}
    for path,body in data.items():
        if Path(path).suffix not in ('.html','.txt','.md','.json','.css','.svg','.kml'):
            continue
        text = body.decode('utf-8')
        check(not re.search(r'(?i)https?://(?:localhost|127\.0\.0\.1)|[A-Z]:[\\/]+(?:Users|AI_projects)'
                            r'|private-hum|/api/hub/|/outputs/v8/|Bearer [A-Za-z0-9_-]{24}',text), 'Inspect '+path)
        if path in PAGES:
            check("default-src 'none'" in text and 'autoplay' not in text, 'Page policy '+path)
            pages[path] = Links(text)
    check(not re.search(rb'@import|url\s*\(',data['show.css']), 'Unexpected CSS URL')
    online = []
    for page,parsed in pages.items():
        for tag,raw,a in parsed.links:
            if raw.startswith('data:'):
                key = a.get('download')
                path,mime = {'切割图.svg':('music/切割图.svg','image/svg+xml'),
                             'route.kml':('xingtang/data/route.kml','application/vnd.google-earth.kml+xml')}[key]
                check(tag=='a' and raw.startswith('data:'+mime+';base64,') and
                      b64decode(raw.split(',',1)[1],validate=True)==data[path],'Wrong embedded download')
                continue
            if raw==RIDE:
                check(tag=='a' and a.get('target')=='_blank' and
                      set(a.get('rel','').split())=={'noopener','noreferrer'}, 'Unsafe online shortcut')
                online.append(page)
                continue
            url = urlsplit(raw)
            target = unquote(url.path) or page
            check(not (url.scheme or url.netloc or url.query) and target in FILES, 'Unknown link '+raw)
            if url.fragment:
                check(target in pages and url.fragment in pages[target].ids, 'Missing anchor '+raw)
    check(online==['index.html'], 'Unexpected online shortcuts')
    return sum(len(v.links) for v in pages.values())


def qr(raw):
    image = cv2.imdecode(np.frombuffer(raw,np.uint8),cv2.IMREAD_GRAYSCALE)
    decoded = cv2.QRCodeDetector().detectAndDecode(image)[0]
    check(decoded==RIDE, 'QR does not decode to the public ride entry')
    return decoded


def check_media(data):
    code = qr(data['images/ride-qr.png'])
    with av.open(BytesIO(data['ride.mp4'])) as film:
        video,audio = film.streams.video[0],film.streams.audio[0]
        check((video.width,video.height,video.codec_context.name,audio.codec_context.name)==(1080,1920,'h264','aac')
              and 18_000_000<film.duration<19_000_000,'Unexpected recording')
        sound = next(frame for frame in film.decode(audio=0) if np.max(np.abs(frame.to_ndarray()))>.001)
        film.seek(film.duration-1_200_000)
        tail = next(frame for frame in film.decode(video=0) if frame.time>17.7)
        decoded = cv2.QRCodeDetector().detectAndDecode(tail.to_ndarray(format='bgr24'))[0]
        check(decoded==code,'Film credits and public ride QR differ')
        return {'duration':film.duration/1e6,'video':'H264 1080x1920','audio':'AAC','rate':sound.sample_rate,
                'qrTime':round(tail.time,3),'qr':code}


def check_recital(data):
    with av.open(BytesIO(data['MusicBox.mp4'])) as film:
        video,audio = film.streams.video[0],film.streams.audio[0]
        check((video.width,video.height,video.codec_context.name,audio.codec_context.name)==(1080,1920,'h264','aac')
              and 8_000_000<film.duration<8_500_000,'Unexpected music box recording')
        check(any(np.max(np.abs(f.to_ndarray()))>.001 for f in film.decode(audio=0)), 'Silent film')
        film.seek(7_000_000)
        tail = next(f for f in film.decode(video=0) if f.time>=7.8)
        code = cv2.QRCodeDetector().detectAndDecode(tail.to_ndarray(format='bgr24'))[0]
        check(code.startswith('https://dingkang.vercel.app/?') and code in data['MusicBox.txt'].decode().splitlines(),
              'Changed score in the last shot')
        return {'duration':film.duration/1e6, 'qrTime':round(tail.time,3), 'qr':code}


def check_paper(data):
    for name in ('试制纸谱.pdf','工坊拼版-五条示范.pdf','03号-单条重印.pdf'):
        with fitz.open(stream=data['music/'+name],filetype='pdf') as pdf:
            page = pdf[0]
            check(len(pdf)==1 and abs(page.rect.width*25.4/72-210)<.2 and
                  abs(page.rect.height*25.4/72-297)<.2 and not page.get_links(), 'Not a single A4 page '+name)
    svg = ET.fromstring(data['music/切割图.svg'])
    holes = [tuple(float(c.get(k)) for k in ('cx','cy','r')) for c in svg.findall('.//{*}circle')]
    check(svg.get('width')=='180mm' and svg.get('height')=='41mm' and holes==[
        (48+i*12,y,1) for i,y in enumerate([34.5,30.5,26.5,24.5,24.5,26.5,32.5,34.5])],'Paper mismatch')
    midi = data['music/八音盒-97bpm.mid']
    check(midi.startswith(b'MThd') and midi[34:-4:8]==bytes([60,64,67,69,69,67,62,60]) and
          round(60_000_000/int.from_bytes(midi[26:29],'big'))==97,'MIDI mismatch')


def check_roofs(mark, elevated):
    bounds = []
    for shape in mark.findall('.//{*}Polygon'):
        ring = shape.findtext('.//{*}coordinates').split()
        check(len(ring)>=4 and ring[0]==ring[-1], 'Open roof polygon')
        expected = 'relativeToGround' if elevated else 'clampToGround'
        check(shape.findtext('{*}altitudeMode')==expected, 'Wrong height type')
        x,y = zip(*(map(float,p.split(',')[:2]) for p in ring))
        bounds.append((min(y),max(y),min(x),max(x)))
    # Sweep south to north within one MultiGeometry. Different marks may overlap.
    active = []
    for south,north,west,east in sorted(bounds):
        active = [box for box in active if box[0]>=south]
        check(all(x2<west or x1>east for _,x1,x2 in active),'Overlapping roofs in one Placemark')
        active.append((north,west,east))
    check(bounds,'Empty building group')
    return len(bounds)


def check_atlas(town):
    raw = town['data/atlas.kmz']
    check(b64encode(raw) in town['index.html'], 'Offline kiosk and standalone guide differ')
    atlas = ET.fromstring(unpack(raw,{'doc.kml'})['doc.kml'])
    check(not any(e.tag.split('}')[-1] in ('href','NetworkLink','GroundOverlay') for e in atlas.iter()),
          'Unexpected linked resource or imagery in KMZ')
    credit = atlas.findtext('{*}Document/{*}description')
    check(all(n in credit for n in ('OpenStreetMap','ODbL','3D-GloBFP','Overture','CC BY')), 'Missing attribution')
    layers = {f.get('id'):f for f in atlas.findall('.//{*}Folder') if f.get('id')}
    edges = layers['streets'].findall('.//{*}LineString')
    check(len(edges)==891 and len({e.get('id') for e in edges})==891, 'Street layer mismatch')
    counts,groups = {},{}
    for key,size in [('estimated',2671),('missing',1120),('review',292)]:
        marks = layers[key].findall('{*}Placemark')
        groups[key] = [check_roofs(mark,key=='estimated') for mark in marks]
        counts[key] = sum(groups[key])
        check(counts[key]==size,'Wrong building count for '+key)

    # Compare all original route and reservoir positions, not just the two endpoints.
    original = ET.fromstring(town['data/route.kml'])
    def lines(doc):
        return [e.text.split() for e in doc.findall('.//{*}LineString/{*}coordinates')]
    route,shore = lines(original)
    check(len(route)==127 and [line for line in lines(atlas) if len(line)>2]==[route,shore],
          'Atlas does not match the original KML')
    tour = atlas.find('.//{*}Tour')
    check(tour.findtext('{*}name')=='随乡路到口头镇', 'Recheck instructions for the tour')
    targets = [p.findtext('.//{*}longitude')+','+p.findtext('.//{*}latitude') for p in tour.findall('.//{*}FlyTo')]
    nodes = [route.index(p) for p in targets]
    check(len(nodes)==12 and nodes[0]==0 and nodes[-1]==126 and nodes==sorted(nodes), 'Off-route camera')
    return {'sha256':digest(raw),'bytes':len(raw),'targets':nodes,'roads':len(edges),'buildings':counts,
            'groups':groups,'kmlPoints':len(route)}


def inspect_bundle(folder):
    manifest = json.loads((folder/'manifest.json').read_text(encoding='utf-8'))
    archive = folder/'Dingkang-Showcase.zip'
    site = folder/'Dingkang-Showcase'
    raw = archive.read_bytes()
    check(manifest['zip']=={'name':archive.name,'bytes':len(raw),'sha256':digest(raw)},'Wrong ZIP')
    data = unpack(raw,FILES)
    check({p.relative_to(site).as_posix() for p in site.rglob('*') if p.is_file()}==FILES,'Extra or missing files')
    entries = []
    for name,body in data.items():
        check((site/name).read_bytes()==body,'Disk copy differs from ZIP '+name)
        entries.append({'name':name,'bytes':len(body),'sha256':digest(body)})
    check(entries==manifest['files'],'Release list mismatch')
    actual = {s['name']:s['sha256'] for s in manifest['sources']}
    check(len(actual)==len(SAMPLES)+1 and all(actual[n]==h for n,h in SAMPLES.values()),'Unexpected original')
    for k,n in [('instrument','music/index.html'),('license','music/来源与许可.txt'),
                ('recital','MusicBox.mp4'),('day','day.html'),('night','night.html'),
                ('book','一叶知秋.epub'),('islands','islands/index.html'),('movie','ride.mp4')]:
        check(digest(data[n])==SAMPLES[k][1], 'Changed '+k)
    town = {name:data['xingtang/'+name] for name in TOWN}
    for guide in ('day.html','night.html'):
        for name in ('data/route.kml','data/atlas.kmz'):
            check(b64encode(town[name]) in data[guide], 'Stale '+name+' in '+guide)
    notes = data['MusicBox.txt'].decode().replace('music/index.html','MusicBox/index.html').replace('music 目录','MusicBox 目录')
    check(digest(notes.encode())==SAMPLES['notes'][1], 'Changed recital instructions')
    painting,route = unpack_town(town)
    check(painting==data['images/road.webp'] and route.encode() in data['index.html'],'Changed route')
    book = unpack(data['一叶知秋.epub'],BOOK)
    check(book['EPUB/cover.jpg']==data['images/book.jpg'] and
          all(s.encode() in data['read.html'] for s in documents(book).values()),'Reader differs from EPUB')
    check_paper(data)
    return {'files':len(data),'links':check_pages(data),'media':check_media(data),'zip':manifest['zip'],
            'town':actual['public/downloads/xingtang.zip'],'paper':'3 A4, 180x41 mm SVG, 8 notes, 97 bpm',
            'recital':check_recital(data),'book':'3 chapters','atlas':check_atlas(town)}


def open_exhibition(browser, site, out, width, height):
    touch = width<700
    ctx,errors = quiet_context(browser,width,height,has_touch=touch,is_mobile=touch,
                               device_scale_factor=2 if touch else 1,reduced_motion='reduce')
    ctx.add_init_script("""(()=>{
      if(!location.pathname.endsWith('/islands/index.html'))return;
      const native=CanvasRenderingContext2D.prototype.fillText;
      CanvasRenderingContext2D.prototype.fillText=function(text,...args){
        if(String(text).startsWith('营救 '))window.scoreLabel=String(text);
        return native.call(this,text,...args)
      }
    })()""")
    page = ctx.new_page()
    page.set_default_timeout(13000)
    home = (site/'index.html').as_uri()
    result = {'width':width,'height':height,'downloads':[]}
    print(width,height,flush=True)

    def act(element):
        element.tap() if touch else element.click()

    def target(link):
        return page.locator('a[href="'+link+'"]').first

    def snapshot(name,full=False):
        check(page.evaluate('document.documentElement.scrollWidth<=innerWidth+1'),'Overflow '+name)
        page.screenshot(path=out/f'{width}-{name}.png',scale='css',full_page=full)

    def download(element, local):
        with page.expect_download() as d:
            act(element)
        check(d.value.suggested_filename==Path(local).name,'Name '+d.value.suggested_filename)
        check(d.value.path().read_bytes()==(site/local).read_bytes(),'Changed download '+local)
        result['downloads'].append(d.value.suggested_filename)

    def button(region,name):
        act(region.get_by_role('button',name=name,exact=True))

    try:
        page.goto(home)
        video = page.locator('video')
        expect(video).to_have_js_property('paused',True)
        check(video.evaluate("e=>e.controls&&!e.autoplay&&e.currentTime===0"),'Unexpected player state')
        check(page.evaluate('Array.from(document.images).every(i=>i.naturalWidth>0)'),'Broken image')
        expect(page.locator('.clip' if width<=560 else 'video')).to_be_visible()
        expect(page.locator('.collection a')).to_have_count(3)
        snapshot('home',True)
        act(target('#guide'))
        expect(page.locator('#guide:target')).to_be_visible()
        expect(page.locator('#guide')).to_contain_text('Google Earth Pro')
        snapshot('guide')
        if width in (812,320):
            check(not errors,errors)
            return result
        guide = 'day.html' if touch else 'night.html'
        act(target(guide))
        light = page.locator('#night')
        expect(light).to_be_checked(checked=not touch)
        snapshot('guidebook')
        act(page.locator('label[for=night]'))
        expect(light).to_be_checked(checked=touch)
        expect(page.locator('a[download]')).to_have_count(2)
        page.goto(home)
        act(target('MusicBox.mp4'))
        expect(video).to_have_js_property('videoWidth',1080,timeout=12000)
        expect(video).to_have_js_property('videoHeight',1920)
        page.goto(home)
        result['supplements'] = [guide,'MusicBox.mp4']
        download(target('xingtang/data/atlas.kmz'),'xingtang/data/atlas.kmz')
        download(page.locator('a[download="route.kml"]'),'xingtang/data/route.kml')
        page.goto(home)
        page.evaluate('window.scrollTo(0,0)')
        if touch:
            act(page.locator('.clip'))
            expect(page).to_have_url((site/'ride.mp4').as_uri())
            expect(page.locator('video')).to_be_visible()
        else:
            video.focus()
            video.press('Space')
        expect(page.locator('video')).to_have_js_property('paused',False)
        page.locator('video').evaluate("""v=>new Promise((resolve,reject)=>{
            const timer=setTimeout(()=>reject(new Error('Playback stalled')),5000)
            function progress(){ if(v.currentTime>.15){clearTimeout(timer);resolve()} }
            v.addEventListener('timeupdate',progress);progress()
        })""")
        result['playback'] = page.locator('video').evaluate('v=>{v.pause();return [v.videoWidth,v.videoHeight,v.duration]}')
        check(result['playback'][:2]==[1080,1920],'Wrong film')
        if touch:
            page.go_back()
            expect(page).to_have_url(home)
        expect(page.locator('.film figcaption a')).to_have_attribute('href','ride.mp4')
        if touch:
            act(page.locator('summary'))
        else:
            page.locator('summary').press('Enter')
        expect(page.locator('details')).to_have_attribute('open','')
        download(page.locator('a[download="切割图.svg"]'),'music/切割图.svg')
        download(target('music/八音盒-97bpm.mid'),'music/八音盒-97bpm.mid')
        for name in ['03号-模拟打孔正确.jpg','03号-模拟打孔失误.png','03号-模拟校对单.png']:
            if not page.locator('details').evaluate('e=>e.open'):
                act(page.locator('summary'))
            link = 'music/'+name
            act(target(link))
            expect(page).to_have_url((site/link).as_uri())
            check(page.locator('img').evaluate('e=>e.naturalWidth>0'),'Missing image '+name)
            page.go_back()
        if not page.locator('details').evaluate('e=>e.open'):
            act(page.locator('summary'))
        result['displayQr'] = qr(page.locator('.route img').screenshot())
        act(target('music/工坊说明.txt'))
        expect(page.locator('body')).to_contain_text('试排 5 条')
        page.goto(home)
        act(target('read.html'))
        expect(page.locator('article section')).to_have_count(3)
        snapshot('book')
        act(target('#part-2'))
        expect(page.locator('section:target h2')).to_have_text('去河边')
        download(page.locator('article a[download]'),'一叶知秋.epub')
        act(target('index.html#collection'))
        act(target('about.html'))
        expect(target('index.html#guide')).to_be_visible()
        snapshot('credits')
        act(target('xingtang/START.txt'))
        expect(page.locator('body')).to_contain_text('西李庄到口头集')
        page.goto(home)
        act(target('xingtang/index.html'))
        canvas = page.locator('.show-qr canvas')
        canvas.wait_for(state='attached')
        result['inGameQr'] = qr(b64decode(canvas.evaluate("c=>c.toDataURL().split(',')[1]"),validate=True))
        act(page.locator('[data-start=ride]'))
        ride = page.locator('#ride')
        expect(ride).to_have_attribute('data-state','choose')
        act(ride.locator('[data-ride=left]:visible'))
        expect(ride).to_have_attribute('data-collected','1')
        result['rideMetres'] = int(ride.get_attribute('data-metres'))
        check(result['rideMetres']>0,'Ride did not advance')
        snapshot('ride')
        page.goto(home)
        act(target('xingtang/compare.html'))
        expect(page.locator('body')).to_contain_text('302 个建筑轮廓')
        expect(page.locator('body')).to_contain_text('802 个建筑轮廓')
        button(page,'西李庄村')
        expect(page.locator('canvas')).to_be_visible()
        snapshot('compare')
        page.goto(home)
        act(target('islands/index.html'))
        expect(page.locator('canvas')).to_be_visible()
        def rescue_turn(start):
            return page.evaluate("""start=>new Promise((resolve,reject)=>{
                const until=performance.now()+5000
                function frame(){
                  const label=window.scoreLabel
                  if(label && label.startsWith('营救 0/40')===start)resolve(label)
                  else if(performance.now()>until)reject(new Error('No rescue update'))
                  else requestAnimationFrame(frame)
                }
                frame()
            })""",start)
        rescue_turn(True)
        if touch:
            unit = min(1.55,(width-10)/360,(height-14)/570)
            page.touchscreen.tap(width/2-81*unit,height/2-31*unit)
        else:
            page.keyboard.press('Enter')
        result['rescue'] = rescue_turn(False)
        snapshot('rescue')
        page.goto(home)
        act(target('music/index.html'))
        expect(page.locator('canvas[data-light=studio]')).to_be_visible(timeout=21000)
        expect(page.get_by_role('button',name='录成短片',exact=True)).to_be_visible()
        button(page,'哼成纸谱')
        sound = page.get_by_role('dialog',name='哼成纸谱')
        expect(sound.get_by_role('button',name='开始录音')).to_have_count(0)
        button(sound,'试试合成示例')
        fourth = sound.get_by_role('group',name='待确认八拍').locator('b').nth(3)
        expect(fourth).to_have_text('C5')
        button(sound,'降一音')
        expect(fourth).to_have_text('A4')
        download(sound.get_by_role('link',name='存 MIDI',exact=True),'music/八音盒-97bpm.mid')
        snapshot('music')
        button(sound,'装入纸谱')
        button(page,'做纸带')
        button(page.get_by_role('dialog',name='纸带打样'),'工坊拼版')
        shop = page.get_by_role('dialog',name='工坊拼版')
        button(shop,'试排 5 条')
        expect(shop.get_by_role('list',name='本页纸带').locator('li')).to_have_count(5)
        dialog = page.get_by_role('dialog',name='纸带校对')
        for example,filename,expected in [
            ('correct','03号-模拟打孔正确.jpg',['match']*8),
            ('faulty','03号-模拟打孔失误.png',['match','match','missing','match','off','match','extra','match'])
        ]:
            button(shop,'校对 03 号')
            dialog.locator('input[type=file]').set_input_files(site/'music'/filename)
            verdicts = dialog.locator('[data-verdict]')
            expect(verdicts).to_have_count(8)
            result[example] = verdicts.evaluate_all('v=>v.map(el=>el.dataset.verdict)')
            check(result[example]==expected,'Wrong classroom result '+example)
            snapshot(example)
            button(dialog,'关闭校对')
        check(not errors,errors)
        result['errors'] = errors
        return result
    except Exception:
        print('At',page.url.split('/')[-1],errors,flush=True)
        page.screenshot(path=out/f'{width}-failure.png',scale='css')
        raise
    finally:
        ctx.close()


def verify():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('edition',type=Path,help='The version directory with manifest.json and Dingkang-Showcase.zip')
    args.add_argument('--browser',choices=['chrome','msedge'],default='chrome')
    opt = args.parse_args()
    folder = opt.edition.resolve()
    report = inspect_bundle(folder)
    out = folder/'evidence'/opt.browser
    out.mkdir(parents=True,exist_ok=True)
    base = folder.parents[3]/'work/v8/exhibit/showcase'
    base.mkdir(parents=True,exist_ok=True)
    report['scenes'] = []
    with sync_playwright() as pw, TemporaryDirectory(dir=base) as tmp:
        browser = pw.chromium.launch(channel=opt.browser,args=['--enable-unsafe-swiftshader',
                                                              '--use-fake-device-for-media-stream'])
        report['browser'] = browser.version
        for path,sizes in [('ASCII Demo',[(1440,900),(812,375)]),('丁康作品 · Étude',[(390,844),(320,640)])]:
            site = Path(tmp)/path
            with ZipFile(folder/'Dingkang-Showcase.zip') as z:
                for name in FILES:
                    destination = site/name
                    destination.parent.mkdir(parents=True,exist_ok=True)
                    destination.write_bytes(z.read(name))
            for width,height in sizes:
                run = open_exhibition(browser,site,out,width,height)
                report['scenes'].append({'directory':path,**run})
        browser.close()
    (out/'check.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8')
    print(report['zip'],opt.browser,report['browser'],'OK')


if __name__=='__main__':
    verify()
