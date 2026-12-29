"""Build the original, fictional two-page reading exercise. Offline editorial task only.

Python with PyMuPDF, fontTools and local Noto Sans SC Regular / Bold (SIL OFL).
Run from the repository root. Update the example fingerprint after replacing a published PDF.
"""
from argparse import ArgumentParser
from hashlib import sha256
from io import BytesIO
from pathlib import Path

import fitz
from fontTools import subset
from fontTools.ttLib import TTFont

# Each edit starts at the same manuscript. None means the sentence was rewritten.
edits = [('保留原稿', 2), ('前面插入一页图', 3), ('删掉一页前言', 1),
         ('微调段间距', 2), ('前面增补两页', 4), ('改写这句话', None)]
old = [page == 2 for _, page in edits]
exact = [page is not None for _, page in edits]
question = '文稿重新排版后，查原句能比翻旧页码多找回几次？'
method = '在六份构造稿中，分别翻到第二页和搜索完整原句。'
result = f'按旧页码找回 {sum(old)} 次，搜索原句找回 {sum(exact)} 次，各试 {len(edits)} 次。'
limit = '样本来自同一句话的六次模拟改稿，不能代表实际成功率。'
ink, teal, amber = '#123A3A', '#116B63', '#FED48F'
cream, paper, muted = '#FFF5D9', '#FFFDF6', '#49665F'
rule = '#B8CEC2'
width, height = 536, 720


def rgb(color):
    return tuple(bytes.fromhex(color[1:])[i]/255 for i in range(3))


def embed(doc, face, path, chars):
    font = TTFont(path, recalcTimestamp=False)
    missing = set(chars) - {chr(u) for u in font.getBestCmap()}
    if missing:
        raise ValueError(f'{path} missing {missing}')
    options = subset.Options()
    options.layout_features = []
    options.drop_tables += ['GPOS', 'GSUB', 'GDEF', 'VORG']
    picker = subset.Subsetter(options=options)
    picker.populate(text=chars)
    picker.subset(font)
    data = BytesIO()
    font.save(data)
    for page in doc:
        page.insert_font(fontname=face, fontbuffer=data.getvalue())
    return fitz.Font(fontbuffer=data.getvalue())


def build(output, regular, bold):
    doc = fitz.open()
    doc.set_metadata({'title': '六次改稿，还能找到原句吗？', 'author': '知证',
                      'subject': '原创教学短文，全部为构造样本'})
    for _ in range(2):
        doc.new_page(width=width, height=height)
    lines = []

    def box(x, y, w, h, fill, border=None):
        page.draw_rect((x, y, x+w, y+h), color=rgb(border) if border else None, fill=rgb(fill))

    def line(x, y, x2, y2, color, weight=1):
        page.draw_line((x, y), (x2, y2), color=rgb(color), width=weight, lineCap=1)

    def dot(x, y, size, fill):
        page.draw_circle((x, y), size, color=None, fill=rgb(fill))

    def text(x, y, value, size=16, color=ink, heavy=False, right=494):
        lines.append((page.number, x, y, value, size, 'ZZB' if heavy else 'ZZR', color, right))

    def footer(n):
        line(42, 668, 494, 668, rule)
        text(42, 696, '知证原创教学短文   /   构造样本', 13, muted)
        text(451, 696, f'{n}   /   2', 13, muted, True)

    def tag(top, name):
        box(42, top-17, 4, 20, teal)
        text(56, top, name, 17, teal, True)

    page = doc[0]
    box(0, 0, width, height, paper)
    box(0, 0, width, 238, ink)
    text(42, 46, '知证    /    方法练习', 14, amber, True)
    text(42, 109, '六次改稿，', 37, cream, True, 340)
    text(42, 160, '还能找到原句吗？', 37, cream, True, 340)
    text(42, 207, '两种定位方法的纸上对照', 16, '#B0DFCC')
    for i, color in enumerate(('#417870', '#85B39A', '#FCE8B2')):
        x, y = 387-16*i, 40+16*i
        box(x, y, 100, 126, color, ink)
        if i == 2:
            for j in range(6):
                if j == 2:
                    box(x+9, y+47, 79, 12, '#F59A50')
                line(x+12, y+21+16*j, x+81-(j%3)*8, y+21+16*j, '#607160', 2)
    line(456, 161, 491, 196, amber, 12)
    dot(442, 145, 35, ink)
    dot(442, 145, 30, amber)
    dot(442, 145, 23, cream)
    line(430, 138, 455, 138, teal, 3)
    line(430, 149, 447, 149, teal, 3)
    tag(291, '研究问题')
    text(42, 331, question, 18)
    tag(391, '方法')
    text(42, 431, method, 18)
    box(42, 460, 452, 96, '#E2F0E7')
    text(60, 492, '原稿第 2 页', 14, muted)
    text(60, 532, '风把渡船推向了北岸。', 22, teal, True)
    text(42, 600, '每次都从同一份原稿出发。只改动一次，得到一份新稿。', 16)
    text(42, 630, '在指定位置读到一模一样的文字，才算找回一次。', 16)
    footer(1)

    page = doc[1]
    box(0, 0, width, height, paper)
    tag(55, '结果')
    text(42, 94, result, 18, ink, True)
    for i, (title, hits) in enumerate((('翻旧页码', old), ('搜索原句', exact))):
        y = 128 + i*60
        box(42, y, 452, 56, ink)
        text(60, y+35, title, 16, cream, True)
        for j, found in enumerate(hits):
            x = 192+36*j
            dot(x, y+28, 10, amber if found else '#436665')
            if found:
                line(x-5, y+28, x-1, y+32, ink, 2)
                line(x-1, y+32, x+5, y+24, ink, 2)
            else:
                line(x-4, y+28, x+4, y+28, '#E6EEE5', 2)
        text(430, y+34, f'{sum(hits)} / {len(edits)}', 16, amber, True)
    for x, title in zip([42, 226, 335, 430], ['每次改动', '原句新位置', '翻旧页码', '查原句']):
        text(x, 294, title, 14, teal, True)
    for i, (name, location) in enumerate(edits):
        y = 328 + i*33
        line(42, y-20, 494, y-20, rule)
        text(42, y, name, 15)
        text(226, y, f'第 {location} 页' if location else '已改写', 15)
        for x, found in ((335, old[i]), (430, exact[i])):
            text(x, y, '找到' if found else '未找到', 15, teal if found else muted)
    line(42, 510, 494, 510, rule)
    tag(553, '局限')
    text(42, 593, limit, 17)
    text(42, 628, '句子被改写时，完整原句也不再匹配。仍需核对原件。', 16)
    footer(2)

    fonts = {face: embed(doc, face, path, ''.join(row[3] for row in lines if row[5] == face))
             for face, path in [('ZZR', regular), ('ZZB', bold)]}
    for no, x, y, value, size, face, color, right in lines:
        if x+fonts[face].text_length(value, size) > right:
            raise ValueError('Line too wide: '+value)
        doc[no].insert_text((x, y), value, fontname=face, fontsize=size, color=rgb(color))
    data = doc.tobytes(garbage=4, deflate=True, no_new_id=True)
    doc.close()
    with fitz.open(stream=data, filetype='pdf') as check:
        for no, sentence in enumerate([question, method, result, limit]):
            assert sentence in check[no//2].get_text(), sentence
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(data)
    print(output, len(data), sha256(data).hexdigest())


if __name__ == '__main__':
    cli = ArgumentParser(description=__doc__)
    cli.add_argument('output', type=Path)
    cli.add_argument('--regular', type=Path, default=Path('C:/Windows/Fonts/Noto Sans SC (TrueType).otf'))
    cli.add_argument('--bold', type=Path, default=Path('C:/Windows/Fonts/Noto Sans SC Bold (TrueType).otf'))
    args = cli.parse_args()
    build(args.output, args.regular, args.bold)
