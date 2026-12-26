"""Check fast directory input, IME, studio deep links and first paint in an isolated anonymous browser."""
import argparse
import json
from pathlib import Path
import runpy
import time
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

suite = runpy.run_path(str(Path(__file__).with_name("verify-workspace-visitors.py")))
THEMES, SIZES = suite["THEMES"], suite["SIZES"]
MARKER = suite["MARKER"]
button, require = suite["button"], suite["require"]


class Catalog(suite["Visits"]):
    def first_paint(self, page, result):
        studio = page.locator("#motion-studio")
        canvas = studio.locator("canvas")
        expect(studio).to_be_focused()
        expect(canvas).to_be_in_viewport(ratio=.5)
        page.wait_for_function("""() => {
          const c=document.querySelector('#motion-studio canvas');
          if (!c || c.hidden) return false;
          const rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
          const colors=new Set();
          for (let i=0;i<rgba.length;i+=1664) colors.add(rgba[i]);
          return colors.size>25;
        }""")
        result["paint_ms"] = round(1000*(time.monotonic()-self.start))
        require(urlsplit(page.url).fragment == "motion-studio", "studio-fragment")
        require(urlsplit(page.url).query.find("space=play") >= 0, "play-section")
        return studio

    def exercise(self, size, theme, offline):
        self.size = size
        self.case = f"{size[0]}-{theme}-{'offline' if offline else 'enter'}"
        self.step, self.reads = "session", {}
        result = {"case": self.case, "ok": False}
        try:
            with self.isolated() as page:
                self.home(page, theme)
                try:
                    if not offline:
                        self.nav(page, "portfolio")
                        self.step = "typing"
                        field = page.get_by_role("searchbox", name="搜索应用")
                        field.press_sequentially("SpecKit")
                        expect(field).to_have_value("SpecKit")
                        field.dispatch_event("keydown", {"key": "Enter", "isComposing": True})
                        expect(page.locator(".hub-launch-action")).to_have_count(1)
                        expect(page.locator("iframe[data-module]")).to_have_count(0)
                        field.fill("动画")
                        field.press("Enter")
                        expect(button(page, "打开光蝶星云")).to_be_visible()
                        expect(button(page, "打开潮汐剧场")).to_be_visible()
                        self.click(button(page, "清除搜索"))
                        expect(field).to_have_value("")
                        field.press("Enter")
                        expect(page.locator(".hub-launch-action")).to_have_count(5)
                        self.step = "open-studio"
                        self.start = time.monotonic()
                        field.fill("做个 GIF")
                        if size[0] < 600:
                            self.click(button(page, "打开动态工坊"))
                        else:
                            field.press("Enter")
                    else:
                        self.step = "first-paint-offline"
                        page.context.set_offline(True)
                        self.start = time.monotonic()
                        self.click(page.locator(".hub-command-trigger"))
                        palette = page.locator(".hub-command-dialog[open]")
                        palette.locator("input").fill("导出 MP4")
                        self.click(palette.locator("[cmdk-item]").filter(has_text="动态工坊"))
                    studio = self.first_paint(page, result)
                    title = studio.get_by_label("片名", exact=True)
                    title.fill(MARKER)
                    title.blur()
                    expect(title).to_have_value(MARKER)
                    self.shot(page, "editor")
                    self.layout(page)
                    if not offline:
                        self.step = "recall-studio"
                        field = page.get_by_role("searchbox", name="搜索应用")
                        field.fill("动态工坊")
                        expect(studio).to_be_hidden()
                        field.press("Enter")
                        self.first_paint(page, {})
                        expect(title).to_have_value(MARKER)
                        self.step = "switch-theme"
                        index = (THEMES.index(theme) + 1) % len(THEMES)
                        self.click(page.locator('.hub-top-actions button[aria-label^="切换为"]').nth(index))
                        expect(page.locator(".hub-shell")).to_have_attribute("data-theme", THEMES[index])
                        expect(title).to_have_value(MARKER)
                        require(urlsplit(page.url).fragment == "motion-studio", "lost-anchor")
                        self.step = "reopen-filtered"
                        self.click(button(page, "只看收藏"))
                        expect(studio).to_be_hidden()
                        self.click(page.locator(".hub-command-trigger"))
                        palette = page.locator(".hub-command-dialog[open]")
                        palette.locator("input").fill("做一支宣传片")
                        self.click(palette.locator("[cmdk-item]").filter(has_text="动态工坊"))
                        self.first_paint(page, {})
                        expect(title).to_have_value(MARKER)
                        require(self.copied(page, button(studio, "分享工坊")) == self.base + "/?space=play#motion-studio",
                                "link-fields")
                        self.step = "back"
                        self.nav(page, "portfolio")
                        require(not urlsplit(page.url).fragment, "stale-anchor")
                        page.go_back()
                        self.first_paint(page, {})
                        page.go_forward()
                        expect(page.locator('.hub-topnav [data-space="portfolio"]')).to_have_attribute("aria-current", "page")
                        require(not urlsplit(page.url).fragment, "forward-anchor")
                    require(not any(e["case"] == self.case for e in self.faults), "page-error")
                    result["ok"] = True
                except Exception:
                    self.shot(page, "failure")
                    raise
        except Exception as exc:
            result.update(step=self.step, issue=type(exc).__name__)
            print(self.case, self.step, type(exc).__name__, str(exc).splitlines()[0][:95])
        self.results.append(result)
        print(json.dumps(result, ensure_ascii=False), flush=True)
        report = {"browser": self.browser.version, "cases": self.results,
                  "blocked": self.blocked, "errors": self.faults}
        (self.out / "results.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", type=suite["address"], required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--themes", nargs="+", choices=THEMES, default=THEMES)
    parser.add_argument("--offline", action="store_true", help="Disconnect only after initial shell is usable")
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome")
        audit = Catalog(browser, args.base, args.out)
        for size in SIZES:
            for theme in args.themes:
                audit.exercise(size, theme, args.offline)
        browser.close()
        if audit.blocked or audit.faults or not all(r["ok"] for r in audit.results):
            raise SystemExit(1)


if __name__ == "__main__":
    main()
