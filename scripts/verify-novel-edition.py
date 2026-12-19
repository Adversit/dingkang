"""Exercise 一稿成书 in Chrome against a local static server, using only synthetic manuscripts.

python -m http.server 5175 --directory public --bind 127.0.0.1
python scripts/verify-novel-edition.py [--reader] [--epubcheck /path/to/epubcheck.jar --java /path/to/java]
"""
import argparse
from io import BytesIO
from pathlib import Path
import re
import struct
import subprocess
from urllib.parse import urlsplit
from xml.etree import ElementTree as ET
import zipfile

from PIL import Image
from playwright.sync_api import expect, sync_playwright

OUT = Path("outputs/v7/novel-edition")
SCENES = [
    ("第一章 纸灯", ["他在天快黑时回到了渡口，衣襟里藏着一封沉默了十六年的信。", "江风摇碎了水里的月亮。老人弯下腰，将发黄的信纸一点点抚平。"]),
    ("第二章 归船", ["那晚的潮声，像有人在门外轻轻叩响。"]),
    ("第三章 对岸", ["河灯越过桥面，印出一座城的剪影。"]),
    ("尾声", ["从此再无归人。"]),
]
SAMPLE = "《渡月来信》\n作者：沈一舟\n" + "\n\n".join("\n".join([h, *p]) for h, p in SCENES)
NS = {"p": "http://www.idpf.org/2007/opf", "d": "http://purl.org/dc/elements/1.1/",
      "x": "http://www.w3.org/1999/xhtml", "epub": "http://www.idpf.org/2007/ops"}


def inspect_book(path, title, author, chapters, jpeg=None):
    head = path.read_bytes()[:58]
    assert head[:4] == b"PK\x03\x04" and head[30:] == b"mimetypeapplication/epub+zip"
    assert struct.unpack_from("<HH", head, 6) == (0, 0)  # neither encryption nor data descriptor
    assert struct.unpack_from("<HH", head, 26) == (8, 0)
    with zipfile.ZipFile(path) as book:
        assert book.testzip() is None and book.infolist()[0].compress_type == zipfile.ZIP_STORED
        rootfile = ET.fromstring(book.read("META-INF/container.xml")).find(".//{*}rootfile")
        assert rootfile.attrib["full-path"] == "EPUB/package.opf"
        opf = ET.fromstring(book.read("EPUB/package.opf"))
        assert opf.attrib["version"] == "3.0"
        assert opf.findtext(".//d:title", namespaces=NS) == title
        assert opf.findtext(".//d:creator", namespaces=NS) == author
        assert opf.findtext(".//d:language", namespaces=NS) == "zh-CN"
        assert re.fullmatch(r"urn:uuid:[a-f0-9-]{36}", opf.findtext(".//d:identifier", namespaces=NS))
        manifest = {item.attrib["id"]: item.attrib["href"] for item in opf.findall(".//p:item", NS)}
        assert set(book.namelist()) == {"mimetype", "META-INF/container.xml", "EPUB/package.opf",
                                       *("EPUB/" + href for href in manifest.values())}
        assert opf.find(".//p:item[@properties='cover-image']", NS).attrib["href"] == "cover.jpg"
        assert opf.find(".//p:item[@properties='nav']", NS).attrib["href"] == "nav.xhtml"
        spine = [manifest[item.attrib["idref"]] for item in opf.findall(".//p:itemref", NS)]
        expected = ["chapter-" + str(i + 1) + ".xhtml" for i in range(len(chapters))]
        assert spine == ["cover.xhtml", "nav.xhtml", *expected]
        assert set(manifest.values()) == {"book.css", "cover.jpg", *spine}
        docs = {name: ET.fromstring(book.read("EPUB/" + name)) for name in spine}
        nav = docs["nav.xhtml"].find(".//x:nav", NS)
        assert nav.attrib["{" + NS["epub"] + "}type"] == "toc"
        assert [(a.attrib["href"], a.text) for a in nav.findall(".//x:a", NS)] == list(zip(expected, [c[0] for c in chapters]))
        for name, (caption, body) in zip(expected, chapters):
            assert docs[name].findtext(".//x:h1", namespaces=NS) == caption
            assert [el.text for el in docs[name].findall(".//x:p", NS)] == body
        for doc in docs.values():
            for el in doc.iter():
                assert el.tag.split("}")[-1] in {"html", "head", "title", "link", "body", "section", "h1",
                                                  "p", "div", "img", "nav", "ol", "li", "a"}
                for attr, value in el.attrib.items():
                    assert not attr.startswith("on")
                    if attr in ("href", "src"):
                        assert value in manifest.values(), (attr, value)
        css = book.read("EPUB/book.css")
        assert b"url(" not in css and b"@import" not in css
        cover = book.read("EPUB/cover.jpg")
        if jpeg:
            assert cover == jpeg.read_bytes()
        with Image.open(BytesIO(cover)) as image:
            assert image.format == "JPEG" and image.size == (1200, 1800)
            assert not image.getexif()
            image.verify()
        for name in book.namelist():
            if name != "EPUB/cover.jpg":
                assert b"SECRET" not in book.read(name) and b"alice" not in book.read(name)
    print(f"{path.name}: {len(chapters)} chapters, {path.stat().st_size} bytes, ZIP/OPF/XHTML/cover OK")


def archive():
    return {"version": 2, "state": {"schema": 1, "projects": [{
        "id": "p", "name": "长江夜航", "description": "SECRET profile", "facts": [],
        "scenes": [
            {"id": "s", "title": "第一章", "draft": "SECRET 云端旧正文", "revisions": []},
            {"id": "t", "title": "第二章 归家", "revisions": [
                {"title": "上一稿", "body": "SECRET 未选修订版"}, {"title": "第二章 归家", "body": "只读最近修订。"}]},
            {"id": "u", "title": "第三章 潮声", "draft": "SECRET 未选第三章", "revisions": []},
            {"id": "e", "title": "第四章 空", "draft": "", "revisions": [{"body": "SECRET 已删除内容"}]},
        ], "records": [],
    }], "imports": []}}


def load(browser, base, role="guest", size=(1366, 850), touch=False, block=(), init="", hold_models=False):
    context = browser.new_context(
        viewport={"width": size[0], "height": size[1]}, has_touch=touch, is_mobile=touch,
        reduced_motion="reduce" if touch else "no-preference", accept_downloads=True,
    )
    page = context.new_page()
    page.set_default_timeout(6000)
    errors, calls, delayed = [], [], []
    page.on("pageerror", lambda e: errors.append(str(e)))

    def intercept(route):
        req = route.request
        path = urlsplit(req.url).path
        if not req.url.startswith(base + "/"):
            errors.append("Unexpected external request " + req.url)
            return route.abort()
        if any(path.endswith(name) for name in block):
            return route.abort()
        if not path.startswith("/api/"):
            return route.continue_()
        calls.append((req.method, path))
        if path == "/api/hub/session":
            user = None if role == "guest" else "alice"
            return route.fulfill(json={"authenticated": bool(user), "userId": user})
        if path == "/api/m/novel-studio/canon":
            if role == "member":
                return route.fulfill(status=403, json={"error": "Forbidden"})
            if role == "unavailable":
                return route.fulfill(status=503, json={"error": "档案暂时不可用"})
            if req.method == "POST" and role == "conflict":
                return route.fulfill(status=409, json={"error": "云端版本已变化"})
            if req.method == "GET" and role in ("owner", "conflict"):
                return route.fulfill(json=archive())
        if path == "/api/m/novel-studio/model-preference":
            return route.fulfill(json={"model": "test"})
        if path == "/api/m/novel-studio/models":
            if hold_models:
                return delayed.append(route)
            return route.fulfill(json={"models": []})
        errors.append("Unexpected API " + path)
        route.abort()

    context.route("**/*", intercept)
    page.add_init_script("""window.confirm = () => false;
        window.blobs = new Set();
        const create = URL.createObjectURL, release = URL.revokeObjectURL;
        URL.createObjectURL = blob => { const url=create(blob); blobs.add(url); return url; };
        URL.revokeObjectURL = url => { blobs.delete(url); release(url); };
    """)
    if init:
        page.add_init_script(init)
    page.goto(base + "/apps/novel-studio/canvas.html")
    if role != "unavailable":
        expect(page.locator("#nv-draft-body")).to_be_visible()
    if role in ("conflict", "owner"):
        if hold_models:
            page.wait_for_function("performance.getEntriesByType('resource').some(r=>r.name.endsWith('model-preference'))")
        else:
            page.wait_for_function("performance.getEntriesByType('resource').some(r=>r.name.endsWith('/models'))")
    return page, calls, errors, delayed


def close(page, errors):
    assert not errors, errors
    page.context.close()


def shot(page, name):
    page.screenshot(path=OUT / (name + ".png"), animations="disabled")


def open_book(page):
    page.locator("[data-nv-act=edition]").click()
    ed = page.locator("dialog.nv-edition")
    expect(ed).to_be_visible()
    return ed


def check_layout(ed):
    # The viewport event arrives before Chrome recomputes dynamic viewport
    # heights. Measure the first rendered frame in the new orientation.
    ed.evaluate("() => new Promise(requestAnimationFrame)")
    assert ed.evaluate("""el => [el, ...el.querySelectorAll('.ed-body,.ed-tools,.ed-reader,.ed-contents')].every(
        node => node.scrollWidth <= node.clientWidth + 1)""")
    assert ed.locator("[data-ed=epub]").evaluate("""el=>el.getBoundingClientRect().bottom <= innerHeight+1""")


def download(page, ed, name):
    ext = "jpeg" if name.endswith(".jpg") else "epub"
    with page.expect_download() as request:
        ed.locator("[data-ed=" + ext + "]").click()
    file = request.value
    assert file.suggested_filename.endswith(Path(name).suffix)
    assert not re.search(r'[\\/:*?"<>|]', file.suggested_filename)
    file.save_as(OUT / name)
    return OUT / name


def guest(browser, base):
    p, requests, errors, _ = load(browser, base)
    body = p.locator("#nv-draft-body")
    p.locator("[data-nv-act=edition]").click()
    expect(p.locator(".nv-toast")).to_contain_text("正文")
    expect(p.locator(".nv-edition")).to_have_count(0)
    body.fill(SAMPLE)
    before = p.evaluate("JSON.stringify(sessionStorage)")
    ed = open_book(p)
    expect(ed.locator("[name=title]")).to_have_value("渡月来信")
    expect(ed.locator("[name=author]")).to_have_value("沈一舟")
    expect(ed.locator(".ed-contents input:checked")).to_have_count(4)
    check_layout(ed)
    # Check actual first-paint ink inside the title plaque. A detached template
    # had produced a valid but blank jacket until the first title change.
    assert ed.locator("canvas").evaluate("""c=>{
        const rgba=c.getContext('2d').getImageData(830,195,155,685).data;
        let ink=0;
        for(let i=0;i<rgba.length;i+=4) if(rgba[i]<65 && rgba[i+1]<90 && rgba[i+2]<90) ink++;
        return ink>3000;
    }""")
    for style in ("ferry", "orbit", "swallows"):
        if style != "ferry":
            ed.locator("[data-style=" + style + "]").click()
        shot(p, "desktop-" + style)
        cover = download(p, ed, style + ".jpg")
        path = download(p, ed, style + ".epub")
        inspect_book(path, "渡月来信", "沈一舟", SCENES, cover)
    assert len({(OUT / (style + ".jpg")).read_bytes() for style in ("ferry", "orbit", "swallows")}) == 3

    ed.locator(".ed-contents input").nth(1).uncheck()
    ed.locator("[name=split]").uncheck()
    expect(ed.locator("[data-ed=epub]")).to_be_disabled()
    expect(ed.locator(".ed-contents input:checked")).to_have_count(0)
    ed.locator("[name=split]").check()
    expect(ed.locator(".ed-contents input:checked")).to_have_count(3)
    ed.locator("[data-chapter='0']").click()
    expect(ed.locator("article p")).to_have_text(SCENES[0][1])
    p.keyboard.press("ArrowRight")
    expect(ed.locator("#ed-chapter")).to_have_text("第三章 对岸")
    shot(p, "desktop-reader")
    p.keyboard.press("ArrowLeft")
    expect(ed.locator("#ed-chapter")).to_have_text("第一章 纸灯")
    ed.locator("[data-ed=back]").click()
    ed.locator("[name=author]").fill("")
    ed.locator("[name=title]").fill("摘录 · 渡月来信")
    partial = download(p, ed, "partial.epub")
    inspect_book(partial, "摘录 · 渡月来信", None, [SCENES[i] for i in (0, 2, 3)])
    ed.locator("[data-ed=select]").click()
    ed.locator("[data-ed=select]").click()
    expect(ed.locator("[data-ed=epub]")).to_be_disabled()
    expect(ed.locator(".ed-message")).to_contain_text("勾选")
    ed.locator("[data-ed=select]").click()
    ed.locator("[name=title]").fill("")
    expect(ed.locator("[data-ed=epub]")).to_be_disabled()
    ed.locator("[name=title]").fill("晨" * 101)
    expect(ed.locator(".ed-message")).to_contain_text("100")
    ed.locator("[name=title]").fill("天边云起月光照海舟归" * 10)
    ed.locator("[name=author]").fill("云" * 49)
    expect(ed.locator(".ed-message")).to_contain_text("48")
    ed.locator("[name=author]").fill("天边云起月光照海" * 6)
    expect(ed.locator("[data-ed=epub]")).to_be_enabled()
    shot(p, "desktop-long-title")
    p.keyboard.press("Escape")
    expect(ed).to_have_count(0)
    expect(p.locator("[data-nv-act=edition]")).to_be_focused()
    expect(body).to_have_value(SAMPLE)
    assert p.evaluate("JSON.stringify(sessionStorage)") == before
    assert p.evaluate("window.HubBeforeLeave()") is False
    assert requests == [("GET", "/api/hub/session")], requests

    # Existing proofread, read, text and Markdown paths remain usable.
    p.locator("[data-nv-act=proofread]").click()
    expect(p.locator(".nv-proof")).to_be_visible()
    p.locator("[data-nv-act=read-chapter]").click()
    ed = open_book(p)
    expect(ed.locator("[name=title]")).to_have_value("渡月来信")
    ed.locator("[data-ed=close]").click()
    expect(p.locator(".nv-read")).to_contain_text("江风")
    p.locator("[data-nv-act=read-chapter]").click()
    for name in ["md", "txt"]:
        with p.expect_download() as d:
            if name == "txt":
                body.press("Control+s")
            else:
                p.locator("[data-nv-act=download-md]").click()
        assert d.value.suggested_filename.endswith("." + name)
        assert Path(d.value.path()).read_text(encoding="utf-8") == SAMPLE
    assert p.evaluate("window.HubBeforeLeave()") is True
    p.wait_for_function("blobs.size===0")
    close(p, errors)
    print("Guest first-paint, keyboard, split/merge, deselection, size limits, dirty guard and TXT/MD OK")


def phone(browser, base):
    p, calls, errors, _ = load(browser, base, "member", (390, 844), True)
    expect(p.locator(".nv-folio")).to_contain_text("仅对站主开放")
    p.locator("#nv-draft-body").fill(SAMPLE)
    shot(p, "mobile-editor")
    p.locator("[data-nv-act=edition]").tap()
    ed = p.locator(".nv-edition")
    expect(ed).to_be_visible()
    check_layout(ed)
    assert ed.locator(".ed-jacket").evaluate("el=>getComputedStyle(el).transitionDuration==='0s'")
    for style in ("ferry", "orbit", "swallows"):
        ed.locator("[data-style=" + style + "]").tap()
        shot(p, "mobile-" + style)
    ed.locator(".ed-turn").tap()
    expect(ed.locator("#ed-chapter")).to_have_text(SCENES[0][0])
    assert ed.locator("article").evaluate("el=>getComputedStyle(el).animationName==='none'")
    shot(p, "mobile-reader")
    ed.locator("[data-ed=next]").tap()
    expect(ed.locator("#ed-chapter")).to_have_text(SCENES[1][0])
    p.set_viewport_size({"width": 844, "height": 390})
    check_layout(ed)
    shot(p, "mobile-landscape-reader")
    ed.locator("[data-ed=prev]").tap()
    ed.locator("[data-ed=back]").tap()
    check_layout(ed)
    shot(p, "mobile-landscape")
    p.set_viewport_size({"width": 320, "height": 568})
    check_layout(ed)
    shot(p, "mobile-compact")
    ed.locator(".ed-contents input").last.tap()
    expect(ed.locator(".ed-contents input:checked")).to_have_count(3)
    path = download(p, ed, "member.epub")
    inspect_book(path, "渡月来信", "沈一舟", SCENES[:3])
    assert calls == [("GET", "/api/hub/session"), ("GET", "/api/m/novel-studio/canon")]
    close(p, errors)
    print("Member 403, touch, reduced motion and three viewports OK")


def owner(browser, base):
    recovery = """sessionStorage.setItem('novel-v4-editor:'+JSON.stringify(['alice','p','s']),JSON.stringify({
        draftTitle:'本地标题',draftBody:'本页修订。',dirty:true,baseVersion:1,aiCandidate:'SECRET 续写候选'
    }));"""
    p, calls, errors, delayed = load(browser, base, "owner", (1340, 800), init=recovery, hold_models=True)
    expect(p.locator("[data-nv-act=read-conflict]")).to_be_visible()
    before, count = p.evaluate("JSON.stringify(sessionStorage)"), len(calls)
    ed = open_book(p)
    expect(ed.locator(".ed-origin")).to_contain_text("保存待确认")
    expect(ed.locator(".ed-contents input")).to_have_count(3)
    expect(ed.locator(".ed-contents input:checked")).to_have_count(1)
    ed.locator("[name=author]").fill("渡舟")
    ed.locator(".ed-contents input").nth(1).check()
    # The async model-list response re-renders #root. The edition sits outside it.
    assert len(delayed) == 1
    delayed.pop().fulfill(json={"models": [{"id": "fixture-only"}]})
    expect(p.locator("#nv-models option")).to_have_count(1)
    expect(ed.locator("[name=author]")).to_have_value("渡舟")
    expect(ed.locator(".ed-contents input:checked")).to_have_count(2)
    shot(p, "owner-recovered")
    path = download(p, ed, "owner.epub")
    inspect_book(path, "长江夜航", "渡舟", [("本地标题", ["本页修订。"]), ("第二章 归家", ["只读最近修订。"])])
    ed.locator("[data-ed=close]").click()
    expect(p.locator("#nv-draft-body")).to_have_value("本页修订。")
    expect(p.locator("[data-nv-act=read-conflict]")).to_be_visible()
    assert p.evaluate("JSON.stringify(sessionStorage)") == before
    assert p.evaluate("window.HubBeforeLeave()") is False
    assert len(calls) == count and all(m == "GET" for m, _ in calls), calls
    close(p, errors)

    p, calls, errors, _ = load(browser, base, "conflict")
    p.locator("#nv-draft-body").fill("尚未保存的文字。")
    p.locator("[data-nv-act=save-draft]").click()
    expect(p.locator("[data-nv-act=read-conflict]")).to_be_visible()
    before = p.evaluate("JSON.stringify(sessionStorage)")
    assert "novel-v4-command" in before
    ed = open_book(p)
    path = download(p, ed, "conflict.epub")
    inspect_book(path, "长江夜航", None, [("第一章", ["尚未保存的文字。"])])
    ed.locator("[data-ed=close]").click()
    assert p.evaluate("JSON.stringify(sessionStorage)") == before
    assert len([m for m, _ in calls if m == "POST"]) == 1, calls
    expect(p.locator("[data-nv-act=read-conflict]")).to_be_visible()
    close(p, errors)
    print("Owner recovery, 409, pending command, unselected metadata and background model refresh OK")


def unsafe_text(browser, base):
    p, calls, errors, _ = load(browser, base)
    title, author = '归舟 <> & "晨"', '<b>李</b>'
    caption = '终章 <script>&'
    text = '</p><img onerror="window.injected=1" src="https://example.org"/><script>window.injected=1</script>'
    p.locator("#nv-draft-body").fill("## " + caption + "\n" + text + "\n雨落 🪶")
    ed = open_book(p)
    ed.locator("[name=title]").fill(title)
    ed.locator("[name=author]").fill(author)
    ed.locator(".ed-turn").click()
    expect(ed.locator("article p")).to_have_text([text, "雨落 🪶"])
    expect(ed.locator("article script,article img")).to_have_count(0)
    assert not p.evaluate("window.injected")
    path = download(p, ed, "text.epub")
    inspect_book(path, title, author, [(caption, [text, "雨落 🪶"])])
    assert len(calls) == 1
    close(p, errors)
    print("Literal tags, links, Unicode, safe Windows filename and no external requests OK")


def failures(browser, base):
    p, _, errors, _ = load(browser, base, "unavailable")
    expect(p.locator("[data-nv-act=reload]")).to_be_visible()
    expect(p.locator("[data-nv-act=edition]")).to_have_count(0)
    close(p, errors)

    p, _, errors, _ = load(browser, base, block=("river.svg",))
    p.locator("#nv-draft-body").fill("落日。")
    ed = open_book(p)
    expect(ed.locator("[data-style=ferry]")).to_be_disabled()
    expect(ed.locator("[data-style=swallows]")).to_have_attribute("aria-pressed", "true")
    expect(ed.locator(".ed-message")).to_contain_text("插画未能加载")
    inspect_book(download(p, ed, "no-river.epub"), "未命名作品", None, [("正文", ["落日。"])])
    close(p, errors)

    p, _, errors, _ = load(browser, base, block=("fflate-0.8.3.js",))
    p.locator("#nv-draft-body").fill(SAMPLE)
    ed = open_book(p)
    ed.locator("[data-ed=epub]").click()
    expect(ed.locator(".ed-message")).to_contain_text("制书工具")
    download(p, ed, "no-zip.jpg")
    ed.locator("[data-ed=close]").click()
    expect(p.locator("#nv-draft-body")).to_have_value(SAMPLE)
    close(p, errors)

    p, _, errors, _ = load(browser, base, block=("edition.mjs",))
    p.locator("#nv-draft-body").fill(SAMPLE)
    p.locator("[data-nv-act=edition]").click()
    expect(p.locator(".nv-toast")).to_contain_text("未能打开制书工具")
    expect(p.locator("[data-nv-act=edition]")).to_be_enabled()
    expect(p.locator("#nv-draft-body")).to_have_value(SAMPLE)
    close(p, errors)

    p, calls, errors, _ = load(browser, base)
    p.locator("#nv-draft-body").fill(SAMPLE)
    ed = open_book(p)
    p.evaluate("""() => { window.orig=HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob=cb=>cb(null); }""")
    ed.locator("[data-ed=epub]").click()
    expect(ed.locator(".ed-message")).to_contain_text("请切换装帧后重试")
    expect(ed.locator("[data-ed=epub]")).to_be_enabled()
    p.evaluate("() => { HTMLCanvasElement.prototype.toBlob=window.orig; }")
    p.context.set_offline(True)
    inspect_book(download(p, ed, "retry.epub"), "渡月来信", "沈一舟", SCENES)
    downloads = []
    p.on("download", lambda d: downloads.append(d))
    p.evaluate("""() => { window.encoding=0;
        HTMLCanvasElement.prototype.toBlob=function(cb,...args) {
            encoding++;
            window.finish=()=>orig.call(this,cb,...args);
        }; }""")
    ed.locator("[data-ed=epub]").evaluate("btn=>{btn.click();btn.click()}")
    expect(ed.locator("[data-ed=epub]")).to_be_disabled()
    assert p.evaluate("encoding") == 1
    ed.locator("[data-ed=close]").click()
    expect(ed).to_have_count(0)
    p.evaluate("finish()")
    p.wait_for_function("blobs.size===0")
    assert not downloads and len(calls) == 1
    close(p, errors)
    print("503, missing artwork/packager/module, encoding retry, offline export, double click and cancellation OK")


def long_copy(browser, base):
    p, calls, errors, _ = load(browser, base)
    chapters = [("第" + str(i) + "章 远行", ["渡口有一盏纸灯。" * 1024, "这里是第" + str(i) + "章。"])
                for i in range(1, 61)]
    body = "\n".join("\n".join([head, *paragraphs]) for head, paragraphs in chapters)
    assert 490000 < len(body) < 500000
    p.locator("#nv-draft-title").fill("灯与船")
    p.locator("#nv-draft-body").fill(body)
    ed = open_book(p)
    expect(ed.locator(".ed-contents input:checked")).to_have_count(60)
    ed.locator("[data-chapter='59']").click()
    expect(ed.locator("article p").last).to_have_text(chapters[-1][1][-1])
    ed.locator("article").evaluate("el=>el.scrollTop=610")
    previous = ed.locator(".ed-contents input").nth(58)
    previous.uncheck()
    previous.check()
    assert ed.locator("article").evaluate("el=>el.scrollTop") >= 600
    inspect_book(download(p, ed, "long.epub"), "灯与船", None, chapters)
    assert len(calls) == 1
    print(f"Long text {len(body)} characters, last chapter and full contents OK")
    close(p, errors)


def read_independently():
    import pymupdf
    with pymupdf.open(OUT / "ferry.epub") as book:
        assert book.metadata["title"] == "渡月来信" and book.metadata["author"] == "沈一舟"
        toc = book.get_toc()
        assert [name for _, name, _ in toc] == [name for name, _ in SCENES]
        for (_, _, page), (_, paragraphs) in zip(toc, SCENES):
            text = "".join(book[page - 1].get_text().split())
            for line in paragraphs:
                assert line in text
        print(f"PyMuPDF {pymupdf.version[0]}: {book.page_count} pages, metadata, TOC targets and paragraphs OK")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:5175")
    parser.add_argument("--reader", action="store_true", help="open the EPUB with PyMuPDF")
    parser.add_argument("--epubcheck", type=Path, help="path to an installed EPUBCheck executable JAR")
    parser.add_argument("--java", default="java")
    args = parser.parse_args()
    if urlsplit(args.base).hostname not in ("localhost", "127.0.0.1", "::1"):
        parser.error("Run against an isolated local server")
    OUT.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as engine:
        browser = engine.chromium.launch(channel="chrome")
        print("Chrome", browser.version)
        for scenario in (guest, phone, owner, unsafe_text, failures, long_copy):
            scenario(browser, args.base.rstrip("/"))
        browser.close()
    if args.reader:
        read_independently()
    if args.epubcheck:
        for book in ("ferry", "orbit", "swallows", "partial", "owner", "text", "long"):
            print(f"EPUBCheck {book}.epub", flush=True)
            subprocess.run([args.java, "-Dfile.encoding=UTF-8", "-jar", args.epubcheck,
                            OUT / (book + ".epub"), "--failonwarnings"], check=True)


if __name__ == "__main__":
    main()
