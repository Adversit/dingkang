"""Play the visible melody on the open touch page, then return to the 3D map."""
import argparse
import json
import re
from pathlib import Path

from playwright.sync_api import Page, expect, sync_playwright

APP = "xilizhuang-koutou"


def earn(page: Page, *, out: Path | None = None):
    """Keep this guest page open for the next stop."""
    frame = page.frame_locator(f'iframe[data-module="{APP}"]')
    game = frame.locator(".xt-echo")

    def snap(name):
        if out is not None:
            page.screenshot(path=out / f"{name}.png")

    expect(game.get_by_role("button", name="开始合奏")).to_be_visible(timeout=40000)
    expect(page).to_have_url(re.compile(r"[?&]map=echo(?:[&#]|$)"), timeout=15000)
    snap("start")
    game.locator("[data-start]").tap()
    for length in (3, 4, 5):
        expect(game.locator(".playing strong")).to_have_text("轮到你了", timeout=15000)
        notes = game.locator(".chain .token:visible")
        expect(notes).to_have_count(length)
        for note in notes.all_inner_texts():
            key = game.get_by_role("button", name=re.compile(f"· {re.escape(note)}，"))
            expect(key).to_have_attribute("data-cue", "")
            key.tap()

    expect(game.locator(".end strong:visible")).to_have_text("三句合鸣")
    line = game.locator(".title small").inner_text()
    score = re.search(r"(\d+)\s*分", line)
    if not score or int(score[1]) < 1200:
        raise AssertionError(line)
    snap("won")
    game.get_by_role("button", name="返回沙盘").tap()
    expect(game).to_have_count(0)
    expect(page).to_have_url(re.compile(r"[?&]map=sandbox(?:[&#]|$)"), timeout=15000)

    table = frame.locator('.cr-table[data-mode="sandbox"]')
    expect(table.locator(".cr-busy[hidden]")).to_be_attached(timeout=40000)
    expect(table).to_have_attribute("data-houses", re.compile(r"[1-9]\d*"))
    expect(table.locator(".cr-land")).to_be_visible()
    table.locator("[data-cr=games]").tap()
    menu = table.locator(".cr-games")
    row = menu.locator(".cr-list [data-visit=echo]")
    row.scroll_into_view_if_needed()
    expect(row.locator("b")).to_have_text("山谷合奏")
    stamp = row.locator("em")
    expect(stamp).to_be_in_viewport()
    expect(stamp).to_have_text("已盖印")
    result = {"echo": int(score[1]), "stamp": stamp.inner_text(), "map": "sandbox"}
    snap("stamp")
    menu.locator("[data-cr=close]").tap()
    expect(menu).to_be_hidden()
    expect(table.locator(".cr-land")).to_be_visible()
    snap("sandbox")
    return result


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:49411")
    parser.add_argument("--out", type=Path, default=Path("outputs/v9/run-echo"))
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
        page = browser.new_page(viewport={"width": 390, "height": 844}, is_mobile=True,
                                has_touch=True, reduced_motion="reduce", locale="zh-CN")
        errors = []
        page.on("pageerror", lambda exc: errors.append(str(exc)))
        try:
            page.goto(f'{args.base.rstrip("/")}/?app={APP}&map=echo', wait_until="domcontentloaded")
            result = earn(page, out=args.out)
            if errors:
                raise AssertionError(errors)
            report = json.dumps(result, ensure_ascii=False, indent=2)
            (args.out / "results.json").write_text(report + "\n", encoding="utf-8")
            print(report)
        except Exception:
            if not page.is_closed():
                page.screenshot(path=args.out / "failure.png")
            raise
        finally:
            browser.close()


if __name__ == "__main__":
    main()
