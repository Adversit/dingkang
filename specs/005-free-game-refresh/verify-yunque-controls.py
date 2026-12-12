"""Click the battle speed control in the standalone game and the real workspace."""

import importlib.util
import json
from pathlib import Path
import sys
from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
sp = importlib.util.spec_from_file_location(
    "fixture", Path(__file__).with_name("verify-browser.py")
)
fx = importlib.util.module_from_spec(sp)
sp.loader.exec_module(fx)
fx.origin = "http://127.0.0.1:5195"


def run(b, width, embedded):
    ctx, p, _, _, errors = fx.open_game(b, "yunque-sanguo", width, True)
    try:
        if embedded:
            p.goto(
                fx.origin + "/?app=yunque-sanguo&style=classic",
                wait_until="domcontentloaded",
            )
            iframe = p.locator('iframe[src*="yunque-sanguo"]')
            iframe.wait_for()
            view = iframe.element_handle().content_frame()
            view.wait_for_selector("html[data-hub-embedded]")
            assert view.locator(".feedback-float").count() == 0
        else:
            view = p
            p.locator(".feedback-float").wait_for()
        view.locator("button").filter(has_text="出征第").click()
        view.locator(".battle-start").click()
        speed = view.locator(".control-row button").last
        speed.scroll_into_view_if_needed()
        before = speed.inner_text().strip()

        def locate():
            return speed.evaluate(
                """el=>{const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,hit:el.contains(document.elementFromPoint(x,y))}}"""
            )

        pt = locate()
        assert pt["hit"], (width, embedded, pt)
        box = speed.bounding_box()
        p.mouse.click(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        speed.wait_for()
        assert before == "×1" and speed.inner_text().strip() == "×2", (
            width,
            embedded,
            speed.inner_text(),
        )
        if not embedded:
            fab = p.locator(".feedback-float")
            assert fab.evaluate(
                """el=>{const r=el.getBoundingClientRect();return el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2))}"""
            )
            fab.click()
            p.locator(".feedback-dialog[open]").wait_for()
            p.keyboard.press("Escape")
        if width in (390, 960):
            entry = "workspace" if embedded else "standalone"
            p.screenshot(
                path=Path(".sites-runtime/005/motion") / f"speed-{entry}-{width}.png"
            )
        assert not errors, errors
        return {
            "width": width,
            "entry": "workspace" if embedded else "standalone",
            "center": pt,
            "click": "×1 → ×2",
            "feedback": "workspace" if embedded else "opened",
        }
    finally:
        ctx.close()


if __name__ == "__main__":
    output = Path(".sites-runtime/005/motion/controls.json")
    output.parent.mkdir(parents=True, exist_ok=True)
    rows = []
    with sync_playwright() as pw:
        b = fx.start(pw)
        for width, embedded in [
            (960, False),
            (390, False),
            (320, False),
            (1440, False),
            (960, True),
            (390, True),
        ]:
            try:
                row = run(b, width, embedded)
            except Exception as e:
                row = {"width": width, "embedded": embedded, "error": repr(e)}
            rows.append(row)
            print(row, flush=True)
            output.write_text(
                json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8"
            )
        b.close()
    raise SystemExit(any("error" in row for row in rows))
