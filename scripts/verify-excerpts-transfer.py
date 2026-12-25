"""Verify guest handoff with generated files, mocked sessions, offline HTML and a second reader."""
import argparse
from pathlib import Path
import runpy
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

fixtures = runpy.run_path(str(Path(__file__).with_name('verify-excerpts.py')))
E, T = fixtures['E'], fixtures['T']
button, item = T.button, fixtures['item']
TITLE = '编委会复核 · 续稿 A'
NOTE = '请查验第 2 次统计。\n</template><script>window.test=1</script>'
BODY = '\ufeff' + '重复句\r\n' * 8 + '\r\n同一句 🍐\n同一句 🍐\n内部资料 ZX-473 不外发。'
ORIGINAL = item('逐字稿.md', BODY)


def pick(s, label, files):
    with s.page.expect_file_chooser() as chosen:
        control = button(s.f, label)
        if s.width < 900:
            control.tap()
        else:
            control.press('Enter')
    chosen.value.set_files(files)


def save(s, kind):
    dest = E.OUT / f'{s.name}-{kind}.html'
    with s.page.expect_download() as result:
        button(s.f, '下载摘录单').click()
    result.value.save_as(dest)
    assert not s.leave_guard()
    raw = dest.read_text('utf8')
    assert 'ZX-473' not in raw and 'ZZA-317' not in raw and '重复句' not in raw
    assert '<script' not in raw and TITLE in raw and '重开摘录单' in raw
    print(kind, dest.stat().st_size, 'bytes', flush=True)
    return dest


def handoff_entry(browser, width, path):
    with E.desk(browser, width) as s:
        make = button(s.f, '制作摘录单')
        reopen = button(s.f, '重开摘录单')
        read_only = button(s.f, '只读报告')
        for entry in [make, reopen]:
            box = entry.bounding_box()
            assert box['y'] + box['height'] <= min(E.SIZES[width], read_only.bounding_box()['y'])
        field = s.f.locator('.zz-sheets textarea').first
        field.fill('请核对第二次统计的原文。')
        with s.page.expect_download() as result:
            read_only.click()
        report = result.value
        assert '对照报告' in report.suggested_filename
        file = E.OUT / f'{s.name}-readonly.html'
        report.save_as(file)
        raw = file.read_text('utf8')
        assert all(mark in raw for mark in ['只读', '请核对第二次统计的原文。', 'PDF 第 2 页'])
        assert 'id="zhizheng-excerpts"' not in raw
        s.ctx.set_offline(True)
        pick(s, '重开摘录单', file)
        alert = s.f.get_by_role('alert')
        expect(alert).to_contain_text('下载摘录单')
        expect(alert).to_contain_text('原件')
        expect(alert).not_to_contain_text('新版')
        expect(field).to_have_value('请核对第二次统计的原文。')
        s.capture('readonly')
        pick(s, '重开摘录单', ORIGINAL)
        expect(alert).to_contain_text('制作摘录单')
        expect(field).to_have_value('请核对第二次统计的原文。')
        pick(s, '重开摘录单', [ORIGINAL, item(path.name, path.read_bytes(), 'text/html')])
        expect(s.f.get_by_label('第 1 条摘录批注')).to_have_value(NOTE)
        expect(alert).to_have_count(0)
        s.capture('recovered')


def export(browser, width):
    with E.desk(browser, width) as s:
        s.capture('entry')
        pick(s, '制作摘录单', ORIGINAL)
        field = s.f.get_by_label('查找原文')
        field.fill('同一句')
        s.f.get_by_role('checkbox').last.check()
        s.f.get_by_label('摘录单标题').fill(TITLE)
        if width <= 800:
            button(s.f, '已选 1').tap()
        s.f.get_by_label('第 1 条摘录批注').fill(NOTE)
        return save(s, 'first')


def read_offline(browser, path, width):
    ctx = browser.new_context(offline=True, viewport={'width': width, 'height': E.SIZES[width]})
    try:
        page = ctx.new_page()
        urls = []
        page.on('request', lambda req: urls.append(req.url))
        page.goto(path.resolve().as_uri())
        expect(page.locator('article')).to_have_count(1)
        expect(page.locator('article h2')).to_have_text('第 11 行')
        expect(page.locator('blockquote')).to_contain_text('window.test=1')
        assert not page.locator('script,iframe,img,link').count()
        assert not page.evaluate('window.test')
        T.check_width(page)
        page.screenshot(path=path.with_suffix('.png'), full_page=True)
        page.emulate_media(media='print')
        expect(page.locator('article')).to_be_visible()
        assert urls == [path.resolve().as_uri()], urls
    finally:
        ctx.close()


def resume(browser, width, path):
    with E.desk(browser, width) as s:
        sheet = s.f.get_by_role('region', name='本机单份摘录')
        note = sheet.get_by_label('第 1 条摘录批注')
        s.ctx.set_offline(True)
        network = []
        s.page.on('request', lambda req: network.append(req.url) if req.url.startswith('http') else None)
        if width <= 800:
            pick(s, '重开摘录单', path)
            expect(s.f.locator('[role=status]').filter(has_text='逐字稿.md')).to_be_visible()
            expect(button(s.f, '选择原件')).to_be_focused()
            s.capture('original')
            pick(s, '选择原件', item('逐字稿.md', BODY + '改动'))
            expect(s.f.get_by_role('alert')).to_contain_text('原件内容与摘录单不一致')
            pick(s, '选择原件', item('改名.txt', BODY))
        else:
            pick(s, '重开摘录单', [item(path.name, path.read_bytes(), 'text/html'), ORIGINAL])
        expect(note).to_have_value(NOTE)
        expect(sheet.get_by_label('摘录单标题')).to_have_value(TITLE)
        assert not s.leave_guard()
        s.capture('restored')
        button(sheet, '第 11 行').click()
        expect(s.f.get_by_role('dialog').locator('mark')).to_have_text('同一句 🍐')
        s.page.keyboard.press('Escape')
        expect(button(sheet, '第 11 行')).to_be_focused()
        if width <= 800:
            button(sheet, '原文').tap()
        expect(sheet.locator('input[type=checkbox]:checked')).to_have_count(1)
        expect(sheet.locator('input[type=checkbox]:checked')).to_have_accessible_name('摘录第 10 段，第 11 行，同一句 🍐')
        if width <= 800:
            button(sheet, '已选 1').tap()
        note.fill('乙方已复核')
        revised = save(s, 'second')
        note.fill('未发送修改')
        pick(s, '重开摘录单', item('改过.html', path.read_text('utf8').replace(TITLE, '伪造标题'), 'text/html'))
        expect(sheet.get_by_role('alert')).to_contain_text('改动')
        expect(note).to_have_value('未发送修改')
        assert s.leave_guard()
        s.page.once('dialog', lambda d: d.dismiss())
        pick(s, '重开摘录单', path)
        expect(note).to_be_editable()
        expect(note).to_have_value('未发送修改')
        assert s.leave_guard()
        s.page.once('dialog', lambda d: d.accept())
        pick(s, '重开摘录单', revised)
        expect(note).to_have_value('乙方已复核')
        assert not s.leave_guard()
        button(sheet, '退出摘录').click()
        pick(s, '制作摘录单', [ORIGINAL, item(revised.name, revised.read_bytes(), 'text/html')])
        expect(note).to_have_value('乙方已复核')
        assert button(sheet, '重开摘录单').locator('span').evaluate(
            'b=>b.offsetHeight<1.6*parseFloat(getComputedStyle(b).lineHeight)')
        # A late read must never replace the next operation or remove the draft guard.
        sheet.evaluate("""el=>{
          const w=el.ownerDocument.defaultView, read=w.File.prototype.arrayBuffer;
          w.File.prototype.arrayBuffer=async function(){
            if (this.name==='late.html') await new Promise(r=>w.releaseRead=r);
            return read.call(this);
          };
        }""")
        pick(s, '重开摘录单', item('late.html', path.read_bytes(), 'text/html'))
        button(sheet, '取消').click()
        note.fill('取消读取后仍可编辑')
        sheet.evaluate("""async el=>{
          const w=el.ownerDocument.defaultView;
          w.releaseRead();
          const f=new w.File(['sync'],'ready');
          await f.arrayBuffer();
          await new Promise(w.requestAnimationFrame);
        }""")
        expect(note).to_have_value('取消读取后仍可编辑')
        assert s.leave_guard()
        assert not network, network
        for frame in s.page.frames:
            stored = frame.evaluate('JSON.stringify([localStorage,sessionStorage,location.href])')
            assert all(marker not in stored for marker in [TITLE, '逐字稿', '同一句', '乙方已复核'])


def pdf(browser, width):
    with E.desk(browser, width) as s:
        original = E.material()[0]
        pick(s, '制作摘录单', original)
        sheet = s.f.get_by_role('region', name='本机单份摘录')
        sheet.get_by_label('查找原文').fill('履约率')
        sheet.get_by_role('checkbox').check()
        sheet.get_by_label('摘录单标题').fill(TITLE)
        if width <= 800:
            button(s.f, '已选 1').click()
        note = sheet.get_by_label('第 1 条摘录批注')
        note.fill('以此页为准')
        path = save(s, 'pdf-roundtrip')
        button(sheet, '退出摘录').click()
        pick(s, '重开摘录单', [original, item(path.name, path.read_bytes(), 'text/html')])
        expect(note).to_have_value('以此页为准')
        s.ctx.set_offline(True)
        pick(s, '重开摘录单', path)
        expect(sheet.get_by_role('status').filter(has_text='已定位')).to_be_focused()
        button(sheet, 'PDF 第 2 页').click()
        expect(s.f.get_by_role('dialog').locator('mark')).to_have_text(E.OLD)
        s.capture('pdf-verified')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('url', nargs='?', default='http://127.0.0.1:49314')
    parser.add_argument('--width', type=int, choices=list(E.SIZES))
    parser.add_argument('--out', type=Path, default=Path('outputs/v8/tools'))
    args = parser.parse_args()
    if urlsplit(args.url).hostname not in ['127.0.0.1', 'localhost']:
        parser.error('local development server required')
    E.BASE = T.BASE = args.url.rstrip('/')
    E.OUT = T.OUT = args.out
    E.OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel='chrome', args=['--no-proxy-server'])
        print(chrome.version, flush=True)
        try:
            for w in ([args.width] if args.width else [1280, 390, 320]):
                result = export(chrome, w)
                handoff_entry(chrome, w, result)
                read_offline(chrome, result, w)
                resume(chrome, w, result)
                pdf(chrome, w)
        finally:
            chrome.close()
