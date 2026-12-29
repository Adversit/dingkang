"""Check the offline, foldable six-panel reward and the actual Chrome print layout."""
import argparse
import json
from pathlib import Path
import shutil
import subprocess

import fitz
from playwright.sync_api import sync_playwright, expect

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'public/apps/xilizhuang-koutou/adventure/lantern.html'
POINTS_MM = 72 / 25.4
PANEL_NAMES = ['染布', '引燕', '打枣', '搭桥', '赶集', '开戏']


def proof(file):
    with fitz.open(file) as doc:
        assert len(doc) == 1
        page = doc[0]
        assert abs(page.rect.width / POINTS_MM - 297) < 1
        assert abs(page.rect.height / POINTS_MM - 210) < 1
        text = ''.join(page.get_text().split())
        for item in ['一盏行唐', '粘边', '5厘米', *PANEL_NAMES]:
            assert item in text, (item, text)
        labels = [next(rect for rect in page.search_for(word) if 200 < rect.y0 < 340) for word in PANEL_NAMES]
        for a, b in zip(labels, labels[1:]):
            gap = (b.x0 - a.x0) / POINTS_MM
            assert abs(gap - 41) < .42, gap
        assert max(x.y1 for x in labels) < page.rect.height - 52
        print('A4 landscape; one page. Panel intervals, mm:',
              [round((b.x0-a.x0)/POINTS_MM, 2) for a, b in zip(labels, labels[1:])])
        if shutil.which('pdftoppm'):
            subprocess.run(['pdftoppm', '-png', '-r', '100', '-singlefile', str(file),
                            str(file.parent / 'proof')], check=True)
        else:
            page.get_pixmap(dpi=100).save(str(file.parent / 'proof.png'))


def check(browser, out, source, narrow):
    width, height = (320, 568) if narrow else (1050, 770)
    ctx = browser.new_context(viewport={'width': width, 'height': height}, offline=True, has_touch=narrow,
                              is_mobile=narrow, reduced_motion='reduce' if narrow else 'no-preference')
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda ex: errors.append(str(ex)))
    page.on('request', lambda req: errors.append(req.url) if req.url.startswith('http') else None)
    page.goto(source.as_uri())
    size = page.evaluate('({w:document.body.scrollWidth,h:document.body.scrollHeight})')
    assert size == {'w': width, 'h': height}, size
    assert page.locator('#print').evaluate("(b)=>b.scrollWidth===b.clientWidth&&b.clientHeight<=48")
    page.screenshot(path=out / ('narrow.png' if narrow else 'lit.png'))
    title = page.locator('.caption h2')
    for i in range(1, 7):
        if narrow:
            page.locator('#next').tap()
        else:
            page.keyboard.press('ArrowRight')
        expect(title).to_have_text(PANEL_NAMES[i % 6])
        if narrow:
            page.screenshot(path=out / f'lit-{i}.png')
    page.locator('#light').click()
    expect(page.locator('#light')).to_have_attribute('aria-pressed', 'false')
    page.locator('#prev').click()
    expect(title).to_have_text('开戏')
    page.wait_for_timeout(790)
    page.screenshot(path=out / ('paper-sm.png' if narrow else 'paper.png'))
    page.mouse.move(width / 2 - 35, height / 2 - 20)
    page.mouse.down()
    page.mouse.move(width / 2 + 47, height / 2)
    page.mouse.up()
    expect(title).to_have_text('赶集')
    assert not errors, errors
    if not narrow:
        page.emulate_media(media='print')
        rects = page.locator('#pattern svg, .tab').evaluate_all('items=>items.map(el=>el.getBoundingClientRect().toJSON())')
        assert len(rects) == 7
        for i, rect in enumerate(rects):
            mm = 25.4 / 96
            assert abs(rect['width'] * mm - (41 if i < 6 else 10)) < .1
            assert abs(rect['height'] * mm - 82) < .1
        assert page.locator('.fold').count() == 6
        (out / 'geometry.json').write_text(json.dumps(rects, indent=2), 'utf-8')
        file = out / '一盏行唐.pdf'
        page.pdf(path=file, prefer_css_page_size=True, print_background=True)
        proof(file)
    ctx.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--file', type=Path, default=SOURCE)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    assert args.file.read_bytes().replace(b'\r\n', b'\n') == SOURCE.read_bytes().replace(b'\r\n', b'\n')
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        for small in (True, False):
            check(chrome, args.out, args.file.resolve(), small)
        chrome.close()
    print('PASS offline, rotating faces, keyboard, touch, paper colours and fold sheet')
