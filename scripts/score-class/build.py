"""Build two self-contained A4 worksheets from the eight-beat exhibit."""
from argparse import ArgumentParser
from math import cos, pi, sin
from pathlib import Path
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
SOURCE = '02344310'
NOTES = 'C4 D4 E4 G4 A4 C5 D5 E5'.split()
SING = '哆 来 咪 唆 拉 高哆 高来 高咪'.split()
READINGS = ['C4', 'E4', '空', 'A4', 'C5', 'G4', 'D4 + A4', 'C4']
TITLES = {'student':'学生创作单', 'teacher':'教师带领单'}


def wheel(x, y, n, radius):
    points = []
    for i in range(n):
        for offset, depth in ((0,0),(.24,0),(.3,4),(.63,4),(.72,0)):
            a = (i+offset)*pi*2/n
            r = radius+depth
            points.append(f'{r*cos(a):.2f},{r*sin(a):.2f}')
    spokes = ''.join(f'<circle cx="{radius*.61}" r="{radius*.19}" transform="rotate({i*60})" fill="#0c4549"/>'
                     for i in range(6))
    return f'''<g transform="translate({x} {y})">
      <polygon points="{' '.join(points)}" fill="#eaa348" stroke="#754621" stroke-width="1.3"/>
      <circle r="{radius-3}" fill="none" stroke="#fff4cc" stroke-width="2"/>{spokes}
      <circle r="{radius*.23}" fill="#754621"/><circle r="{radius*.14}" fill="#ffe3a9"/></g>'''


def device():
    # Decorative mechanism. Its short unmarked scroll cannot be used as a pattern.
    blades = ''.join(f'<path d="M{31+i*2} {36+i*4}h{51-i*2}" stroke="#d1eee1" stroke-width="2.4"/>'
                     for i in range(9))
    return f'''<svg class="device" aria-hidden="true" viewBox="0 0 270 150">
      <circle cx="148" cy="80" r="66" fill="#fbeac6"/>
      <g transform="translate(38 0) rotate(-6 90 75)">
       <rect x="9" y="21" width="182" height="114" rx="13" fill="#0c4549" stroke="#093436" stroke-width="4"/>
       <rect x="14" y="26" width="172" height="103" rx="8" fill="none" stroke="#ffcc76" stroke-width="1.4"/>
       <path d="M73 35H202q12 0 16 14v42q-4-13-16-13H73" fill="#fff9eb" stroke="#ae7d46" stroke-width="1.8"/>
       <path d="M88 55q14-24 27 0t27 0t27 0t27 0" fill="none" stroke="#c5482b" stroke-width="2.5"/>
       <rect x="17" y="30" width="69" height="46" rx="6" fill="#0f4d50" stroke="#ecb96c" stroke-width="2"/>
       {blades}<path d="M25 30v47m141-49v54" stroke="#efb86b" stroke-width="7"/>
       {wheel(45,103,16,18)}{wheel(91,101,21,24)}{wheel(132,105,12,13)}{wheel(169,96,17,20)}
       <path d="M169 96l31-12" stroke="#613d23" stroke-width="10" stroke-linecap="round"/>
       <path d="M169 95l30-12" stroke="#fcd486" stroke-width="6" stroke-linecap="round"/>
       <circle cx="202" cy="83" r="11" fill="#c34627" stroke="#793225" stroke-width="2"/>
       <circle cx="205" cy="79" r="3" fill="#f8c599"/>
      </g>
      <g fill="#b4442c"><path d="M17 45l4 11 8 3-8 4-4 11-4-11-8-4 8-3z"/>
      <path d="M242 11l3 9 7 3-7 3-3 9-3-9-7-3 7-3z"/>
      <circle cx="213" cy="21" r="4"/><circle cx="252" cy="108" r="4"/></g></svg>'''


def staff(teacher):
    # A pitch contour with eight evenly spaced beats, deliberately staff-free.
    xy = [(48+96*i, 121-19*int(n)) for i,n in enumerate(SOURCE)]
    path = ' '.join(f'{x},{y}' for x,y in xy)
    parts = ['<svg class="melody" role="img" aria-label="原曲八拍的高低走向" viewBox="0 0 768 187">',
             '<rect x="1" y="1" width="766" height="185" rx="13" fill="#f1f6ef"/>',
             '<path d="M20 98Q90 32 190 80T390 74T620 70T748 74" fill="none" stroke="#dae6db" stroke-width="1.5"/>',
             f'<polygon points="{path} 720,136 48,136" fill="#d7e9de"/>',
             f'<polyline fill="none" stroke="#105557" stroke-linejoin="round" stroke-width="3" points="{path}"/>']
    for i, (x,y) in enumerate(xy):
        n = int(SOURCE[i])
        parts.append(f'''<g transform="translate({x} 0)">
          <path d="M0 {y+8}V134" stroke="#5c8884" stroke-dasharray="3 4" stroke-width="1.3"/>
          <circle cy="{y}" r="12" stroke="white" stroke-width="2" fill="#125556"/>
          <text y="{y+5}" font-size="15" fill="white" font-weight="bold">{i+1}</text>
          <text y="154" font-size="19" fill="#102f33" font-weight="bold">{NOTES[n]}</text>
          <text y="175" fill="#284e4e" font-size="15">{SING[n]}</text></g>''')
    if teacher:
        parts.append('''<path d="M336 32V28M332 31l4-4 4 4" stroke="#a53822" fill="none" stroke-width="2"/>
         <path d="M336 7l4 6 7 1-5 5 1 7-7-4-7 4 1-7-5-5 7-1Z" fill="#c34627"/>
         <text x="382" y="20" font-size="16" fill="#9d301d" font-weight="bold">改成 C5</text>''')
    parts.append('</svg>')
    sung = notes_row([f'{NOTES[int(n)]}<small>{SING[int(n)]}</small>' for n in SOURCE], 'spoken')
    return ''.join(parts)+sung


def notes_row(items, css):
    return f'<div class="row {css}">' + ''.join(f'<span>{v}</span>' for v in items) + '</div>'


def section(i, title, cue, content):
    return f'''<section><div class="heading"><b>{i:02}</b><h2>{title}</h2><em>{cue}</em></div>
    {content}</section>'''


def student():
    choices = notes_row([f'{n}<small>{SING[i]}</small>' for i,n in enumerate(NOTES)],'scale')
    empty = notes_row([f'<small>{i}</small>' for i in range(1,9)],'empty')
    return section(1,'沿着星光唱一遍','每拍一个音',staff(False)+'''
      <p>从左往右，手指点一下就唱一个音。第 <u></u> 拍和第 <u></u> 拍连着一样高。</p>''') + section(
      2,'接力改写，一人一拍','保留第 1 拍和第 8 拍',f'''
      <p>按 4、2、6、3、7 的顺序选拍，几个人就改几拍。每人选一个和原来不同的音。</p>
      {choices}
      <p><strong>我们的八拍</strong>　照上面的音名填满八格，没改的拍照抄原音。圈出自己改的那格。</p>
      {empty}''') + section(
      3,'换个耳朵听','两人交换，独奏就自己听', '''
      <p>先唱原曲，再唱新曲。请听的人指出一处变化，圈出听到的方向。</p>
      <p class="answer">第 <u></u> 拍变得　更高　／　更低　　我喜欢这一拍，因为 <u class="long"></u></p>''') + section(
      4,'三处小差错，你找到了吗','模拟读数',f'''
      <p>下面是原曲的模拟孔位读数。按顺序和第 1 题比一比，把三处不同圈出来。</p>
      {notes_row(READINGS,'reading')}
      <p class="answer">漏了一个音在第 <u></u> 拍　　打错音在第 <u></u> 拍　　多了一个音在第 <u></u> 拍</p>''')


def teacher():
    return section(1,'听一听，哪两拍一样高？','0–3 分钟',staff(True)+'''
      <p>每组发一张学生单。打开随包的「手摇八音盒」，点「自动演奏」。先遮住谱听一遍，<br>
      再带大家一拍一拍唱。<strong>第 4、5 拍都是 A4</strong>，要唱两次“拉”。星标留到下一步。</p>''') + section(
      2,'用一个音，让旋律多走一级','3–8 分钟','''
      <p>把第 4 拍的圆孔从 A4 上移到 C5，其他七拍不动。再点「自动演奏」，问大家<br>
      “最高音现在落在哪一拍？”<strong>第 4 拍升到 C5，第 5 拍回到 A4。</strong></p>
      <div class="demo"><b>示范新曲</b> C4　E4　G4　<strong>C5</strong>　A4　G4　D4　C4</div>
      <p>按 4、2、6、3、7 的顺序分拍，几个人就取前几拍。每人改一次，其他音照抄。<br>
      让每组把八格填满。没有设备时，一人匀速敲桌，全组按音名下的唱名接唱。</p>''') + section(
      3,'请同伴听出改动','8–11 分钟','''
      <p>点「还原初始旋律」试听原曲，再照学生单改好新曲，演奏给同伴听。请听众说出<br>
      拍号、变化方向和喜欢的理由。可先「录成短片」保存，再点「还原初始旋律」。</p>''') + section(
      4,'听原谱，再听模拟孔位','11–15 分钟','''
      <p>确认恢复上图原曲。点「做纸带」→「校对孔位」→「试模拟样张」，先点「听原谱」，<br>
      听完再点「听孔位」。请学生对照第 4 题。无设备时，漏音拍手停唱，多音两人同唱。</p>
      <div class="key"><div><b>第 3 拍 · 漏孔</b>G4 没响</div><div><b>第 5 拍 · 错轨</b>A4 变成 C5</div>
      <div><b>第 7 拍 · 多孔</b>D4 旁多了 A4</div></div>
      <p>这条样张同时有错孔和多孔，应换条重做。单独漏孔时，核对位置后再补打。</p>''')


def render(role):
    teacher_copy = role=='teacher'
    style = (HERE/'paper.css').read_text(encoding='utf8')
    footer = ('实物请另用「做纸带」输出，按 100% 打印，量准 50 × 20 毫米校准尺。'
              if teacher_copy else '想听新曲，打开随包的手摇八音盒，上下移动圆孔，点「自动演奏」。')
    return f'''<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<title>八拍里的星光 · {TITLES[role]}</title><style>{style}</style></head>
<body><main class="{role}"><header><div>
<div class="meta"><b>{TITLES[role]}</b>手摇八音盒共创课</div>
<h1>八拍里的星光</h1>
<div class="brief">每组 1–5 人　 /　 15 分钟　 /　 原曲每分钟 97 拍</div>
</div>{device()}</header>
{teacher() if teacher_copy else student()}
<footer><p>{footer}</p><div><span>A4 课堂示意图，请勿打孔。15 音机芯须先试送 41 毫米宽的纸带。</span><b>Dingkang · 手摇八音盒</b></div></footer>
</main></body></html>'''


def build(root):
    root.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        page=browser.new_page(offline=True,service_workers='block')
        page.emulate_media(media='print')
        for role in TITLES:
            html=root/(role+'.html')
            html.write_text(render(role),encoding='utf8')
            page.goto(html.resolve().as_uri())
            page.evaluate('document.fonts.ready')
            page.pdf(path=root/(role+'.pdf'),format='A4',print_background=True,prefer_css_page_size=True,
                     tagged=True,display_header_footer=False)
        browser.close()


if __name__=='__main__':
    parser=ArgumentParser(description=__doc__)
    parser.add_argument('--out',type=Path,required=True)
    build(parser.parse_args().out)
