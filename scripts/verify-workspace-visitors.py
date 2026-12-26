"""Read-only visitor journeys against a running workspace. Requires Playwright and Chrome."""
import argparse
from contextlib import contextmanager
import json
from pathlib import Path
import re
from urllib.parse import parse_qs, unquote, urlsplit

from playwright.sync_api import Error, expect, sync_playwright

THEMES = ("classic", "night-harbor", "kinetic", "cozy")
SIZES = ((1440, 900), (390, 844))
MODULES = {
    "evopm-workbench": ("SpecKit", "#brief-source", "原稿不上传"),
    "novel-studio": ("小说工坊", "#nv-draft-body", "草稿只留在此页"),
    "zhizheng-research": ("知证", '[aria-label="第1段批注"]', "只留在本页"),
    "zhiliu-radar": ("知流", "#zl-material", "本机编排"),
    "wandeng-evening": ("晚灯", "#wd-diary", "正文仅在本页"),
}
LAB = "agent-architecture-journey"
MARKER = "访客自测037"
# No browser profile, storage state, external clipboard, or share destination.
ISOLATE = """
Object.defineProperty(navigator, 'clipboard', {value: {
  writeText: async text => { window.visitorCopy = text; }
}});
Object.defineProperty(navigator, 'share', {value: undefined});
"""


def require(ok, reason):
    if not ok:
        raise AssertionError(reason)


def address(value):
    url = urlsplit(value)
    if (url.username or url.password or url.path not in ("", "/") or url.query or url.fragment
            or not url.hostname or not (url.scheme == "https" or
                url.scheme == "http" and url.hostname in ("localhost", "127.0.0.1", "::1"))):
        raise argparse.ArgumentTypeError("Use an HTTPS origin or local HTTP origin without credentials.")
    return f"{url.scheme}://{url.netloc}"


def button(scope, label):
    return scope.get_by_role("button", name=label, exact=True)


class Visits:
    def __init__(self, browser, base, out):
        self.browser, self.base, self.out = browser, base, out
        self.results, self.blocked, self.faults = [], [], []
        self.step = "start"
        self.out.mkdir(parents=True, exist_ok=True)

    def gate(self, route):
        req = route.request
        url = urlsplit(req.url)
        if MARKER in unquote(req.url):
            self.faults.append({"case": self.case, "step": self.step, "type": "draft-in-request"})
            route.abort()
            return
        if not req.url.startswith(self.base + "/"):
            route.abort()
            return
        if req.method not in ("GET", "HEAD") or re.match(r"/(api/)?(auth|signin|signout|logout|login)(/|-|$)", url.path):
            self.blocked.append({"case": self.case, "method": req.method,
                                 "api": url.path.startswith("/api/")})
            route.abort()
            return
        route.continue_()

    @contextmanager
    def isolated(self):
        w, h = self.size
        ctx = self.browser.new_context(viewport={"width": w, "height": h},
            locale="zh-CN", has_touch=w < 600, is_mobile=w < 600,
            service_workers="block", accept_downloads=False)
        ctx.route("**/*", self.gate)
        # An unconnected socket absorbs messages without triggering Vite's reload loop.
        ctx.route_web_socket("**/*", lambda ws: None)
        ctx.add_init_script(ISOLATE)
        try:
            session = ctx.request.get(self.base + "/api/hub/session", max_redirects=0, timeout=12000)
            require(session.status == 200, "session-status")
            data = session.json()
            session.dispose()
            require(data.get("authenticated") is False and data.get("userId") is None, "not-anonymous")
            page = ctx.new_page()
            page.set_default_timeout(10000)
            page.on("pageerror", lambda error: self.faults.append(
                {"case": self.case, "step": self.step, "type": error.name}))
            yield page
        finally:
            ctx.close()

    def click(self, locator):
        if self.size[0] < 600:
            locator.tap()
        else:
            locator.click()

    def shot(self, page, name):
        page.screenshot(path=self.out / f"{self.case}-{name}.png", animations="disabled", timeout=8000)

    def layout(self, scope):
        require(scope.locator("body").evaluate("""body => {
          const doc=body.ownerDocument;
          return doc.documentElement.scrollWidth <= doc.defaultView.innerWidth + 1;
        }"""), "horizontal-overflow")
        expect(scope.locator("vite-error-overlay")).to_have_count(0)
        require(len(scope.locator("body").inner_text().strip()) > 12, "empty-page")

    def home(self, page, theme):
        self.step = "home"
        page.goto(self.base + "/?style=" + theme + "&source=visitor-test", wait_until="domcontentloaded")
        expect(page.locator(".hub-shell")).to_have_attribute("data-theme", theme)
        expect(page.locator(".hub-account-trigger")).to_be_enabled(timeout=18000)
        expect(page.locator(".hub-account-trigger")).to_have_attribute("aria-label", re.compile("尚未登录"))
        self.layout(page)

    def nav(self, page, space):
        self.step = "nav-" + space
        control = page.locator(f'.hub-topnav [data-space="{space}"]')
        self.click(control)
        expect(control).to_have_attribute("aria-current", "page")
        require(parse_qs(urlsplit(page.url).query).get("space") == [space], "space-route")

    def search(self, page, query, value):
        self.step = "search-" + value
        self.click(page.locator(".hub-command-trigger"))
        palette = page.locator(".hub-command-dialog[open]")
        field = palette.locator("input")
        field.fill("zz-no-such-tool-037")
        expect(palette).to_contain_text("没有匹配")
        field.fill(query)
        self.click(palette.locator(f'[cmdk-item][data-value="{value}"]'))
        expect(palette).to_be_hidden()

    def copied(self, page, target):
        page.evaluate("window.visitorCopy = null")
        self.click(target)
        page.wait_for_function("typeof window.visitorCopy === 'string'")
        href = page.evaluate("window.visitorCopy")
        require(href.startswith(self.base + "/"), "share-origin")
        return href

    def spaces(self, page, theme):
        self.shot(page, "home")
        self.nav(page, "personal")
        calendar = page.locator("#hub-workspace-calendar")
        expect(calendar).to_contain_text("本机排期")
        self.click(button(calendar, "填入示例"))
        expect(calendar).to_contain_text("本机识别")
        self.layout(page)
        self.shot(page, "calendar")
        self.nav(page, "play")
        self.step = "motion"
        self.click(page.get_by_text("AI 创作", exact=True).first)
        studio = page.locator("#motion-studio")
        self.click(button(studio, "竖屏 9∶16"))
        canvas = studio.locator("canvas")
        expect(canvas).to_be_visible(timeout=16000)
        require(canvas.evaluate("c=>c.height>c.width"), "portrait-size")
        title = studio.get_by_label("片名", exact=True)
        title.fill(MARKER)
        title.blur()
        self.layout(page)
        self.shot(page, "motion")
        self.step = "motion-link"
        require(self.copied(page, button(studio, "分享工坊")) == self.base + "/?space=play#motion-studio",
                "motion-private-fields")
        self.nav(page, "portfolio")
        self.step = "portfolio"
        self.click(page.locator('[data-work="agent"]'))
        expect(page.locator('[data-work="agent"]')).to_have_attribute("aria-pressed", "true")
        self.layout(page)
        self.shot(page, "portfolio")
        self.step = "portfolio-link"
        shared = self.copied(page, button(page, "分享作品集"))
        link = urlsplit(shared)
        require(not link.fragment and link.path == "/" and parse_qs(link.query, keep_blank_values=True) ==
                {"space": ["portfolio"], "view": ["show"], "work": ["agent"], "style": [theme]},
                "portfolio-private-fields")
        # Check the transition before waiting for the receiving tab to load.
        expect(page.locator(".hub-toast")).to_contain_text("作品集链接已复制")
        self.step = "portfolio-to-lab"
        self.open_trace(page, "teach")
        self.return_to_hub(page)
        expect(page.locator('[data-work="agent"]')).to_have_attribute("aria-pressed", "true")
        self.click(page.locator(".hub-wordmark:visible").first)
        expect(page.locator(".hub-works-link")).to_be_attached()
        require("space" not in parse_qs(urlsplit(page.url).query), "home-route")
        self.step = "shared-portfolio-to-lab"
        with self.isolated() as other:
            other.goto(shared, wait_until="domcontentloaded")
            expect(other.locator('[data-work="agent"]')).to_have_attribute("aria-pressed", "true")
            expect(other.locator(".hub-shell")).to_have_attribute("data-theme", theme)
            expect(button(other, "开始推演")).to_be_visible()
            self.layout(other)
            self.open_trace(other, "shared-teach")

    def open_trace(self, page, shot):
        self.click(button(page, "开始推演"))
        iframe = page.locator(f'iframe[data-module="{LAB}"]')
        expect(iframe).to_be_attached()
        require(not page.locator(".hub-toast").is_visible(), "previous-page-toast")
        expect(iframe).to_have_attribute("src", re.compile(r"#teach$"))
        lab = iframe.content_frame
        expect(lab.locator("#tr-teach")).to_have_attribute("aria-pressed", "true", timeout=15000)
        expect(lab.locator("#scenario-select")).to_have_value("bugfix")
        expect(lab.locator("#scenario-select option:checked")).to_have_text("修复跨月日程")
        expect(lab.locator("#step-title")).to_be_visible()
        expect(lab.locator("#step-title")).to_have_text("为什么下个月看不到计划？")
        expect(lab.locator("#meeting")).to_be_hidden()
        require(not page.locator(".hub-toast").is_visible(), "delayed-previous-page-toast")
        self.layout(lab)
        self.shot(page, shot)
        self.click(lab.locator("#next-step-btn"))
        expect(lab.locator("#step-title")).to_have_text("定位核心状态转换函数")

    def return_to_hub(self, page):
        self.click(page.locator(".hub-module-launcher"))
        self.click(page.locator(".hub-module-return"))
        expect(page.locator("iframe[data-module]")).to_have_count(0)
        expect(page.locator(".hub-command-trigger")).to_be_visible()

    def files(self, page, theme):
        self.search(page, "数据中心", "数据中心")
        self.step = "guest-files"
        area = page.locator(".hub-data-content")
        expect(area).to_contain_text(re.compile("登录后|站主"))
        expect(area.get_by_text("确认导入", exact=True)).to_have_count(0)
        self.layout(page)
        self.shot(page, "files")
        self.step = "guest-calendar"
        self.click(button(area, "本机排期"))
        expect(page.locator("#hub-workspace-calendar")).to_contain_text("本机排期")
        self.step = "guest-account"
        if page.locator(".hub-account-trigger").is_visible():
            self.click(page.locator(".hub-account-trigger"))
        else:
            self.click(page.locator(".hub-mobile-menu-trigger"))
            self.click(button(page.locator("#hub-mobile-nav"), "外观与账号"))
        settings = page.locator(".hub-settings[open]")
        expect(settings.locator(".hub-settings-account")).to_contain_text("登录")
        expect(settings).not_to_contain_text("退出")
        self.shot(page, "account")
        self.click(button(settings, "关闭外观设置"))
        self.step = "guest-private-reads"
        for path in ("files", "state/hub-workspace-calendar", "export"):
            response = page.request.get(self.base + "/api/hub/" + path, max_redirects=0, timeout=10000)
            status = response.status
            response.dispose()
            self.reads[path] = status
            require(status == 401, f"guest-{path.split('/')[0]}-status-{status}")

    def handoff(self, page, theme):
        self.step = "home-shortcut"
        if theme == "classic":
            self.click(button(page, "晚灯").first)
        else:
            self.search(page, "晚灯", "wandeng-evening")
        frame = page.frame_locator('iframe[data-module="wandeng-evening"]')
        expect(frame.locator("#wd-diary")).to_be_editable(timeout=20000)
        self.step = "module-menu"
        self.click(page.locator(".hub-module-launcher"))
        back = page.locator(".hub-module-return")
        expect(back).to_be_in_viewport(ratio=.95)
        expect(back).to_have_text("返回基地" if theme == "cozy" else "返回工作台")
        connection = page.locator(".hub-module-preferences .hub-connection span")
        expect(connection).to_have_text("尚未登录")
        expect(connection).to_be_in_viewport(ratio=.95)
        login = page.locator(".hub-module-storage").get_by_role("link", name=re.compile("登录"))
        expect(login).to_be_in_viewport(ratio=.95)
        self.shot(page, "menu")
        self.step = "module-guest-settings"
        self.click(button(page.locator("#hub-module-tools"), "外观与账号"))
        account = page.locator(".hub-settings[open] .hub-settings-account")
        expect(account.get_by_role("button", name=re.compile("登录"))).to_be_in_viewport(ratio=.95)
        self.shot(page, "settings")
        self.click(button(page, "关闭外观设置"))
        self.step = "home-return"
        self.click(back)
        expect(page.locator("iframe[data-module]")).to_have_count(0)
        expect(page.locator(".hub-works-link")).to_be_attached()
        self.shot(page, "returned")
        require("space" not in parse_qs(urlsplit(page.url).query), "did-not-return-home")
        if theme == "classic":
            self.click(button(page, "打开Agent 架构实验室"))
        else:
            self.search(page, "架构实验室", LAB)
        self.step = "home-lab-default"
        iframe = page.locator(f'iframe[data-module="{LAB}"]')
        lab = iframe.content_frame
        expect(lab.locator("#mt-hour")).to_have_text("16:00", timeout=15000)
        require(not urlsplit(iframe.get_attribute("src")).fragment, "unexpected-lab-fragment")
        expect(lab.locator("#tr-meeting")).to_have_attribute("aria-pressed", "true")
        expect(lab.locator("#meeting")).to_be_visible()
        expect(lab.locator("#step-title")).to_be_hidden()
        self.shot(page, "meeting")
        self.click(lab.locator("#mt-tool"))
        expect(lab.locator("#mt-hour")).to_have_text("15:00")
        expect(lab.locator("#mt-ics")).to_be_disabled()
        self.layout(lab)
        self.return_to_hub(page)

    def motion_link(self, page):
        self.nav(page, "play")
        self.step = "public-studio"
        self.click(button(page, "AI 创作"))
        expect(page.locator("#play-creation")).to_be_focused()
        studio = page.locator("#motion-studio")
        expect(studio.locator("canvas")).to_be_visible(timeout=16000)
        title = studio.get_by_label("片名", exact=True)
        title.fill(MARKER)
        title.blur()
        href = self.copied(page, button(studio, "分享工坊"))
        require(href == self.base + "/?space=play#motion-studio", "unexpected-studio-link")
        self.step = "reopen-studio"
        with self.isolated() as other:
            other.goto(href, wait_until="domcontentloaded")
            reopened = other.locator("#motion-studio")
            canvas = reopened.locator("canvas")
            expect(canvas).to_be_visible(timeout=16000)
            expect(reopened.get_by_label("片名", exact=True)).not_to_have_value(MARKER)
            self.shot(other, "reopened")
            expect(canvas).to_be_in_viewport(ratio=.5)
            self.layout(other)

    def module(self, page, theme, key):
        query, selector, disclosure = MODULES[key]
        catalog = key in ("zhizheng-research", "evopm-workbench")
        if catalog:
            self.nav(page, "portfolio")
            self.step = "directory-search"
            search = page.get_by_role("searchbox", name="搜索应用")
            search.fill(query)
            result = page.locator(".hub-launch-action").filter(has_text=query)
            expect(result).to_have_count(1)
            if self.size[0] < 600:
                self.click(result)
            else:
                search.press("Enter")
        else:
            self.search(page, query, key)
        self.step = "guest-editor"
        iframe = page.locator(f'iframe[data-module="{key}"]')
        expect(iframe).to_be_visible()
        frame = iframe.content_frame
        field = frame.locator(selector)
        expect(field).to_be_editable(timeout=20000)
        expect(frame.locator("body")).to_contain_text(disclosure)
        field.fill(MARKER)
        field.blur()
        expect(field).to_have_value(MARKER)
        self.layout(frame)
        self.shot(page, "editor")
        self.step = "switch-in-editor"
        original = iframe.element_handle().content_frame()
        if key == "novel-studio":
            self.click(frame.locator("[data-studio-hub]:visible").first)
        else:
            self.click(page.locator(".hub-module-launcher"))
        tools = page.locator("#hub-module-tools")
        self.click(button(tools, "外观与账号"))
        settings = page.locator(".hub-settings[open]")
        index = (THEMES.index(theme) + 1) % len(THEMES)
        self.click(settings.locator(".hub-theme-option button").nth(index))
        expect(page.locator(".hub-shell")).to_have_attribute("data-theme", THEMES[index])
        self.click(button(settings, "关闭外观设置"))
        require(not original.is_detached() and original == iframe.element_handle().content_frame(), "frame-replaced")
        expect(field).to_have_value(MARKER)
        require(MARKER not in unquote(page.url), "draft-in-url")
        self.step = "return-from-editor"
        def leave(dialog):
            if dialog.type == "confirm" and "离开" in dialog.message and not re.search("费用|上传|提交", dialog.message):
                dialog.accept()
            else:
                dialog.dismiss()
        if key == "novel-studio":
            page.once("dialog", lambda dialog: dialog.dismiss())
            with page.expect_event("dialog", timeout=4000) as dialog:
                self.click(tools.locator(".hub-module-return"))
            require(dialog.value.type == "confirm", "missing-draft-confirmation")
            expect(field).to_have_value(MARKER)
        page.on("dialog", leave)
        self.click(tools.locator(".hub-module-return"))
        expect(iframe).to_have_count(0)
        expect(page.locator(".hub-command-trigger")).to_be_visible()
        expect(page.locator(".hub-shell")).to_have_attribute("data-theme", THEMES[index])
        require("app" not in parse_qs(urlsplit(page.url).query), "stale-route")
        if catalog:
            expect(search).to_have_value(query)
            expect(result).to_be_visible()
        self.layout(page)

    def run(self, size, theme, label):
        self.size = size
        self.case = f"{size[0]}-{theme}-{label}"
        self.step = "session"
        self.reads = {}
        row = {"case": self.case, "ok": False}
        try:
            with self.isolated() as page:
                try:
                    self.home(page, theme)
                    if label == "spaces":
                        self.spaces(page, theme)
                    elif label == "files":
                        self.files(page, theme)
                    elif label == "handoff":
                        self.handoff(page, theme)
                    elif label == "motion":
                        self.motion_link(page)
                    else:
                        self.module(page, theme, label)
                    require(not any(f["case"] == self.case for f in self.faults), "page-error")
                    row["ok"] = True
                except (AssertionError, Error, ValueError):
                    try:
                        self.shot(page, "failed")
                    except Error:
                        pass
                    raise
        except (AssertionError, Error, ValueError) as exc:
            row["step"] = self.step
            # Do not persist raw HTML, browser diagnostics, request data or account values.
            first = str(exc).splitlines()[0] if str(exc) else ""
            row["issue"] = first if re.fullmatch(r"[a-z0-9-]+", first) else type(exc).__name__
        if self.reads:
            row["anonymous_get"] = self.reads
        self.results.append(row)
        print(json.dumps(row, ensure_ascii=False), flush=True)
        summary = {"browser": self.browser.version, "cases": self.results,
                   "blocked": self.blocked, "errors": self.faults}
        (self.out / "results.json").write_text(json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf8")
        if row.get("step") == "session":
            raise SystemExit("Anonymous session unavailable. Stopped before using the workspace.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", required=True, type=address)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--cases", nargs="+", choices=("spaces", "files", "handoff", "motion", *MODULES))
    parser.add_argument("--widths", nargs="+", type=int, choices=(1440, 390))
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        audit = Visits(browser, args.base, args.out)
        for size in SIZES:
            if args.widths and size[0] not in args.widths:
                continue
            for label in ("handoff", "spaces"):
                if not args.cases or label in args.cases:
                    for theme in THEMES:
                        audit.run(size, theme, label)
            for i, label in enumerate(("files", *MODULES)):
                if not args.cases or label in args.cases:
                    audit.run(size, THEMES[(i + (size[0] == 390)) % 4], label)
            if not args.cases or "motion" in args.cases:
                audit.run(size, "classic", "motion")
        browser.close()
        if audit.blocked or not all(r["ok"] for r in audit.results):
            raise SystemExit(1)


if __name__ == "__main__":
    main()
