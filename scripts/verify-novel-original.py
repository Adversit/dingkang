"""Local regression for the guest writer. Never open a user's account or project."""
import argparse
from importlib.util import module_from_spec, spec_from_file_location
from pathlib import Path
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

ref = spec_from_file_location("edition", Path(__file__).with_name('verify-novel-edition.py'))
edition = module_from_spec(ref)
ref.loader.exec_module(edition)

STORY = Path(__file__).resolve().parents[1] / 'public/apps/novel-studio/stories/snow.md'


def shot(page, path):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    page.screenshot(path=path, animations="disabled", quality=95)


def writing(browser, base, out, width, height, role):
    touch = width < 800
    page, calls, errors, _ = edition.load(browser, base, role=role, size=(width, height), touch=touch)
    book = page.locator('#nv-draft-body')
    button = lambda action: page.locator(f'[data-nv-act="{action}"]')
    title = page.locator('#nv-draft-title')
    act = lambda item: item.tap() if touch else item.click()
    label = f'{role}-{width}'
    shot(page, out / f'{label}-empty.jpg')
    if role == 'owner':
        expect(button('open-file')).to_have_count(0)
        expect(book).to_have_value('SECRET 云端旧正文')
        expect(page.locator('.nv-shelf')).to_be_visible()
        assert all(verb == "GET" for verb, _ in calls)
        edition.close(page, errors)
        return
    text = STORY.read_text(encoding="utf-8").split('\n\n', 1)[1]
    original = '雨点滴在檐上。'
    title.fill('屋檐')
    book.fill(original)

    def choose(file):
        with page.expect_file_chooser() as chooser:
            act(button('open-file'))
        chooser.value.set_files(file)

    choose(STORY)
    dialog = page.locator('dialog.nv-folder[open]')
    accept = dialog.locator('[value=read]')
    expect(accept).to_be_disabled()
    shot(page, out / f'{label}-backup.jpg')
    act(dialog.locator('[value=cancel]'))
    expect(book).to_have_value(original)
    assert not page.evaluate('HubBeforeLeave()')
    choose(STORY)
    with page.expect_download() as copy:
        act(dialog.get_by_role("button", name="下载当前稿"))
    assert copy.value.path().read_text(encoding='utf-8-sig') == '# 屋檐\n\n' + original
    expect(accept).to_be_enabled()
    act(accept)
    expect(title).to_have_value("十七秒的雪")
    assert book.input_value() == text
    assert page.evaluate('HubBeforeLeave()')
    page.evaluate('HubCancelLeave()')
    act(button('directory'))
    expect(dialog.locator('nav button')).to_have_count(5)
    shot(page, out / f'{label}-directory.jpg')
    act(dialog.get_by_role('button', name='第四章 八分四十秒'))
    assert book.evaluate("el=>el.value.slice(el.selectionStart,el.selectionEnd)") == "第四章　八分四十秒"
    assert book.evaluate('el=>el.scrollTop>el.clientHeight')
    shot(page, out / f'{label}-jump.jpg')
    act(button('directory'))
    dialog.locator('input[name=chapter]').fill('浪声')
    act(dialog.get_by_role('button', name='在末尾新建一章'))
    assert book.evaluate("el=>el===document.activeElement")
    page.keyboard.insert_text('海水湿了鞋。')
    added = text + '\n第6章　浪声\n\n海水湿了鞋。'
    assert book.input_value() == added, (repr(book.input_value()[-55:]),repr(added[-55:]))
    assert not page.evaluate('HubBeforeLeave()')
    act(button('trial'))
    dialog2 = page.locator('#nv-trial[open]')
    dialog2.locator('#nv-trial-draft').fill('新鞋也湿了。')
    act(dialog2.locator('[value=apply]'))
    expect(book).to_have_value(added.replace('海水湿了鞋。', '新鞋也湿了。'))
    act(button('undo-trial'))
    expect(book).to_have_value(added)
    with page.expect_download() as d:
        act(button('download-txt'))
    assert d.value.path().read_text(encoding='utf-8-sig') == '十七秒的雪\n\n' + added
    act(button('read-chapter'))
    choose({"name": "普通.txt", "mimeType": "text/plain", "buffer": '文字。\n\n<img src=x onerror=alert(1)>'.encode()})
    expect(dialog.locator('[name=useTitle]')).not_to_be_checked()
    expect(dialog.locator('img')).to_have_count(0)
    act(accept)
    assert book.input_value() == '文字。\n\n<img src=x onerror=alert(1)>'
    expect(title).to_have_value('')
    choose({"name": "bad.txt", "mimeType": "text/plain", "buffer": b"\x80bad"})
    expect(page.locator('.nv-toast')).to_contain_text('UTF-8')
    assert book.input_value().startswith('文字。')
    choose(STORY)
    book.evaluate("""el=>{ el.value="更新后的原稿";el.dispatchEvent(new Event('input',{bubbles:true})) }""")
    act(accept)
    expect(page.locator('.nv-toast')).to_contain_text('有改动')
    expect(book).to_have_value("更新后的原稿")
    assert not page.evaluate("HubBeforeLeave()")
    assert all(verb == 'GET' for verb, _ in calls)
    assert not page.evaluate("JSON.stringify({localStorage,sessionStorage}).includes('更新后的原稿')")
    edition.close(page, errors)
    print(label, 'backup, chapter selection, insert, trial, reversal, exports, stale import and leave guard OK')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', default='http://127.0.0.1:5175')
    parser.add_argument('--out', default='outputs/v10/original', type=Path)
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in ("localhost", "127.0.0.1", "::1"):
        parser.error("local fixtures only")
    args.out.mkdir(exist_ok=True, parents=True)
    with sync_playwright() as pw:
        chrome = pw.chromium.launch(channel="chrome")
        for w, h, mode in [(390,844,'guest'),(1440,920,'guest'),(320,680,'member'),(390,844,'owner'),(810,1080,'guest')]:
            writing(chrome, args.base.rstrip('/'), args.out, w, h, mode)
        chrome.close()
