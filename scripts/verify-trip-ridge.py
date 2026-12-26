"""Play the ridge through the hub using real input and the browser's own clock."""

import argparse
import json
import re
from pathlib import Path
from time import monotonic

from playwright.sync_api import Page, expect, sync_playwright

APP = "xilizhuang-koutou"
HOST = f'iframe[data-module="{APP}"]'


class Ridge:
    def __init__(self, page, out=None):
        self.page = page
        self.touch = page.evaluate("navigator.maxTouchPoints > 0")
        self.frame = page.locator(HOST).content_frame
        self.game = self.frame.locator(".xt-ridge")
        self.table = self.frame.locator(".cr-table")
        self.out = out
        self.trace = []
        self.started = monotonic()

    def record(self, name):
        self.trace.append([name, round(monotonic() - self.started, 2)])

    def snap(self, name):
        if self.out:
            self.page.screenshot(path=self.out / (name + ".jpg"), quality=90)

    def click(self, element):
        if self.touch:
            element.tap(timeout=6000)
        else:
            element.click(timeout=6000)

    def menu(self, name):
        self.click(self.game.locator("." + name))

    def prepare(self):
        expect(self.game.locator('canvas[aria-label="山径闯关"]')).to_be_visible(timeout=40000)
        expect(self.game.locator(".points")).to_have_text("0 分")
        self.menu("pause")
        expect(self.game.locator(".resume")).to_be_focused()
        assist = self.game.locator(".assist")
        if assist.get_attribute("aria-pressed") != "true":
            self.click(assist)
        expect(assist).to_have_attribute("aria-pressed", "true")
        self.menu("resume")
        self.content = self.page.locator(HOST).element_handle().content_frame()
        self.controls = {}
        for action in ("right", "left", "jump", "attack"):
            box = self.game.locator(f'[data-key="{action}"]').bounding_box()
            self.controls[action] = (box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        self.record("ready")

    def act(self, action):
        if self.touch:
            self.page.touchscreen.tap(*self.controls[action])
        else:
            self.page.keyboard.press(
                {"left": "ArrowLeft", "right": "ArrowRight", "attack": "j", "jump": "Space"}[action]
            )
        self.record(action)

    def hint(self, message, timeout=5500):
        self.content.wait_for_function(
            "text=>document.querySelector('.xt-ridge .hint').textContent.includes(text)",
            arg=message,
            timeout=timeout,
        )
        self.record(message)

    def leap(self):
        self.act("jump")
        self.page.wait_for_timeout(465)
        self.act("jump")

    def ledge(self, distance):
        # The high banks have a continuous cream rim, 20 or 24 pixels above
        # the valley floor. Observe its end ahead of the travelling camera.
        self.content.wait_for_function(
            """distance=>{
              const canvas=document.querySelector('.xt-ridge canvas')
              const x=Math.round(canvas.width*.32)
              const y=Math.round(canvas.height*.67)
              const ctx=canvas.getContext('2d')
              for(const dy of [20,24]){
                const row=ctx.getImageData(x+14,y-dy,70,1).data
                let count=0,last=0
                for(let i=0;i<70;i++){
                  if(row[i*4]===255 && row[i*4+1]===247 && row[i*4+2]===188){
                    count++; last=i
                  }
                }
                if(count>=8 && last+14<=distance)return true
              }
              return false
        }""",
            arg=distance,
            timeout=5500,
        )
        self.record("bank")

    def cross(self):
        self.leap()
        self.ledge(67)
        # Stop on the raised bank while the nearby boar approaches. Jumping
        # during recoil consumes the air jump and leaves the next gap too wide.
        self.act("right")
        self.page.wait_for_timeout(2150)
        self.act("right")
        self.ledge(43)
        self.leap()

    def chime(self, number):
        # Each stone raises its glyph over the traveller when it can be struck.
        # Read the one, two or three nine-pixel gold lines in that glyph.
        self.content.wait_for_function(
            """number=>{
            const root=document.querySelector('.xt-ridge')
            if(root.querySelector('[data-key=attack]').textContent!=='敲')return false
            const canvas=root.querySelector('canvas')
            const x=Math.round(canvas.width*.32)
            const y=Math.round(canvas.height*.67)
            const px=canvas.getContext('2d').getImageData(x-25,y-71,51,18).data
            // Both dark borders distinguish a glyph from the traveller's gold hat.
            const ink=p=>px[p]===25 && px[p+1]===35 && px[p+2]===57
            for(let i=1;i<=41;i++){
              let lines=0
              for(let j=0;j<18;j++){
                const p=(j*51+i)*4
                if(!ink(p-4)||!ink(p+36))continue
                let k=p
                while(k<p+36 && px[k]===255 && px[k+1]===205 && px[k+2]===89)k+=4
                if(k===p+36)lines++
              }
              if(lines===number*2)return true
            }
            return false
        }""",
            arg=number,
            timeout=4500,
        )
        self.record("chime " + str(number))

    def summit(self, name="summit"):
        self.prepare()
        self.act("right")
        self.hint("跃过溪涧")
        self.cross()

        for number, direction, message in [
            (2, "right", "✓ → 一"),
            (1, "left", "✓ → ✓"),
            (3, "right", "山门已开"),
        ]:
            if number != 2:
                self.act(direction)
            self.chime(number)
            self.act(direction)
            self.act("attack")
            self.hint(message, 1300)
            self.page.wait_for_timeout(250)  # let the swing finish before the return trip

        self.act("right")
        self.hint("二段跳过溪")
        self.cross()
        self.hint("跳起躲开")
        self.page.wait_for_timeout(340)
        self.act("right")
        self.hint("守关兽已退", 9500)
        self.act("right")
        expect(self.game.locator("strong")).to_have_text("登上山亭", timeout=7000)
        expect(self.game.locator(".switch")).to_be_focused()
        score = int(self.game.locator(".points").inner_text().split()[0])
        assert score > 0
        self.record(name)
        self.snap(name)
        return score

    def back(self):
        self.menu("leave")
        expect(self.game).to_have_count(0)
        expect(self.page).to_have_url(re.compile(r"[?&]map=sandbox(?:[&#]|$)"), timeout=15000)
        expect(self.table).to_have_attribute("data-mode", "sandbox", timeout=40000)
        expect(self.table.locator(".cr-busy[hidden]")).to_be_attached(timeout=40000)
        expect(self.table.locator(".cr-land")).to_be_visible()
        expect(self.table).to_have_attribute("data-houses", re.compile("[1-9][0-9]*"))
        expect(self.table.locator(".cr-list [data-visit=ridge] em")).to_have_text("已盖印")
        self.record("sandbox")
        self.snap("sandbox")

    def reenter(self):
        self.click(self.table.locator('[data-cr="games"]').first)
        stamp = self.table.locator('.cr-list [data-visit="ridge"]')
        expect(stamp.locator("em")).to_have_text("已盖印")
        self.snap("stamp")
        self.click(stamp)
        expect(self.game).to_be_visible(timeout=20000)
        expect(self.page).to_have_url(re.compile(r"[?&]map=ridge(?:[&#]|$)"))
        expect(self.game.locator(".points")).to_have_text("0 分")
        self.record("reentry")

    def hold_and_restart(self):
        # Press a normal direction before enabling automatic travel. On desktop,
        # pause while the key is still held and verify that focus and input reset.
        right = self.game.locator("[data-key=right]")
        held = re.compile(r"\bheld\b")
        self.menu("pause")
        expect(self.game.locator(".resume")).to_be_focused()
        self.menu("resume")
        if self.touch:
            box = right.bounding_box()
            session = self.page.context.new_cdp_session(self.page)
            point = {"x": box["x"] + box["width"] / 2, "y": box["y"] + box["height"] / 2, "id": 1}
            session.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [point]})
        else:
            self.page.keyboard.down("ArrowRight")
        try:
            self.page.wait_for_timeout(650)
            expect(right).to_have_class(held, timeout=1000)
            if not self.touch:
                self.page.keyboard.press("p")
                expect(self.game.locator(".resume")).to_be_focused()
                expect(right).not_to_have_class(held)
        finally:
            if self.touch:
                session.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
                session.detach()
            else:
                self.page.keyboard.up("ArrowRight")
        expect(right).not_to_have_class(held)
        if self.touch:
            self.menu("pause")
        self.menu("retry")
        expect(self.game.locator(".veil")).to_be_hidden()
        expect(self.game.locator(".hearts")).to_have_attribute("aria-label", "生命 5")
        self.record("hold, focus, restart")

    def river(self, route):
        name = "急流追灯" if route else "月下行舟"
        label = f"rapid-{route}" if route else "river"
        self.menu("switch")
        expect(self.game.locator("canvas")).to_have_attribute("aria-label", name)
        steps = []
        for _ in range(10):
            key = self.content.wait_for_function(
                "document.querySelector('.xt-ridge .cue')?.dataset.key", timeout=4200
            ).json_value()
            # Read the highlighted control, then respond within its visible window.
            self.page.wait_for_timeout(100)
            if self.touch:
                box = self.game.locator(f"[data-key={key}]").bounding_box()
                self.page.touchscreen.tap(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
            else:
                self.page.keyboard.press("Space" if key == "jump" else "ArrowDown")
            steps.append(key)
            self.content.wait_for_function("!document.querySelector('.xt-ridge .cue')", timeout=2000)
        # The previous result stays in the hidden dialog until the raft docks.
        expect(self.game.locator(".veil")).to_be_visible(timeout=5000)
        expect(self.game.locator("strong")).to_have_text("平安靠岸")
        summary = self.game.locator(".panel p")
        expect(summary).to_have_text(f"{1750 if route else 1500} 分 · 收灯 10 / 10")
        self.snap(label)
        self.record(label)
        return dict(stage=name, route=route, actions=steps, result=summary.inner_text())


def earn(page: Page):
    """Return a score report and leave the caller's page at the loaded 3D sandbox."""
    run = Ridge(page)
    score = run.summit()
    run.back()
    return dict(score=score, stamps=run.table.locator(".cr-awards span").text_content())


def verify(browser, args, width):
    touch = width == 390
    out = args.out / str(width)
    out.mkdir(parents=True, exist_ok=True)
    page = browser.new_page(
        viewport={"width": width, "height": 844 if touch else 900},
        is_mobile=touch,
        has_touch=touch,
        reduced_motion="reduce",
    )
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)[:160]))
    page.goto(f"{args.base.rstrip('/')}/?app={APP}&map=ridge", wait_until="domcontentloaded")
    run = Ridge(page, out)
    try:
        if args.first_only:
            report = earn(page)
            run.snap("sandbox")
            assert not errors, errors
            return dict(width=width, **report)
        score = run.summit()
        run.back()
        stamps = run.table.locator(".cr-awards span").text_content()
        run.reenter()
        run.hold_and_restart()
        repeat = run.summit("repeat")
        variants = [run.river(route) for route in range(5)]
        assert len({tuple(stage["actions"]) for stage in variants[1:]}) == 4
        run.back()
        assert stamps == run.table.locator(".cr-awards span").text_content()
        assert not errors, errors
        report = dict(
            width=width,
            score=score,
            repeat=repeat,
            variants=variants,
            stamps=stamps,
            trace=run.trace,
            errors=errors,
            version=browser.version,
        )
        (out / "report.json").write_text(
            json.dumps(report, ensure_ascii=False, indent=2), encoding="utf8"
        )
        print(width, score, repeat, variants, stamps, flush=True)
        return report
    except Exception:
        print("failed", width, run.trace, errors, flush=True)
        run.snap("failed")
        raise
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--base", default="http://127.0.0.1:49411")
    parser.add_argument("--out", type=Path, default=Path("outputs/v9/run-ridge"))
    parser.add_argument("--widths", nargs="+", type=int, choices=(390, 1440), default=[390, 1440])
    parser.add_argument(
        "--first-only", action="store_true", help="Only exercise the shared earn(page) route"
    )
    args = parser.parse_args()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chrome", args=["--enable-unsafe-swiftshader"])
        results = [verify(browser, args, w) for w in args.widths]
        (args.out / "results.json").write_text(
            json.dumps(results, ensure_ascii=False, indent=2), encoding="utf8"
        )
        browser.close()


if __name__ == "__main__":
    main()
