"""Run from the repository root against the local dev server on port 5195."""

from pathlib import Path
import argparse
import importlib.util
import sys
import json
from playwright.sync_api import sync_playwright

sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location(
    "fixtures", Path(__file__).with_name("verify-browser.py")
)
fx = importlib.util.module_from_spec(spec)
spec.loader.exec_module(fx)
fx.origin = "http://127.0.0.1:5195"
games = [
    "jlu-campus",
    "cloudrush-runner",
    "starfall-creature-isles",
    "pocket-arcade-ten",
    "yourwar-battle-forge",
    "mistbound-letters",
    "moonlit-immortal-chronicle",
    "yunque-sanguo",
]


def play(browser, game, mode):
    animated = mode == "full"
    values = fx.fixtures().get(game, {})
    if game == "yunque-sanguo":
        state = json.loads(values["yunque-sanguo-v2"])
        state["effects"] = "full"
        values["yunque-sanguo-v2"] = json.dumps(state)
    ctx, p, _, _, errors = fx.open_game(browser, game, 960, mode == "system", values)
    try:
        if game == "moonlit-immortal-chronicle":
            p.goto(fx.origin + "/m/" + game, wait_until="domcontentloaded")
            p.locator("iframe").wait_for()
        motion = "off" if mode == "hub" else "on"
        p.evaluate("(m)=>document.documentElement.dataset.hubMotion=m", motion)
        view = p
        if game == "moonlit-immortal-chronicle":
            p.wait_for_function(
                "m=>document.querySelector('iframe')?.contentDocument?.documentElement.dataset.hubMotion===m",
                arg=motion,
            )
            view = p.locator("iframe").element_handle().content_frame()
        if game in (
            "mistbound-letters",
            "starfall-creature-isles",
            "moonlit-immortal-chronicle",
        ):
            view.evaluate(
                """window.seenMotion=[];const orig=Element.prototype.animate;Element.prototype.animate=function(...args){if(this.matches('.location-pill,.capture-feedback img'))window.seenMotion.push(this.className||'capture');return orig.apply(this,args)};document.addEventListener('animationstart',e=>{if(e.animationName==='moonlit-break-reveal')window.seenMotion.push(e.animationName)},true)"""
            )
            if game == "mistbound-letters":
                view.locator("button[data-view=map]:visible").first.click()
                view.locator("[data-travel=forest]").click()
                result = view.locator(".location-pill").inner_text()
                assert "听风林" in result
            elif game == "starfall-creature-isles":
                view.locator("[data-action=battle-menu]").filter(
                    has_text="捕捉"
                ).first.click()
                view.locator("[data-action=capture]").first.click()
                result = view.locator(".capture-feedback").inner_text()
                assert result
            else:
                view.locator('[data-action="tab:practice"]:visible').first.click()
                view.evaluate("Math.random=()=>0")
                view.locator('[data-action="break:pill"]').click()
                result = view.locator(".break-result").inner_text()
                assert "筑基" in result
            view.wait_for_timeout(360)
            effects = len(view.evaluate("seenMotion"))
        elif game == "cloudrush-runner":
            p.evaluate(
                """window.draws=0;const old=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.drawImage=function(img,...a){if(img?.src?.endsWith('/feedback/landing.png'))draws++;return old.call(this,img,...a)};void 0"""
            )
            p.locator("#start-button").click()
            p.wait_for_function(
                "document.querySelector('#jump-help').textContent.startsWith('可跳 2')"
            )
            p.locator("#game").focus()
            p.keyboard.down("ArrowUp")
            p.wait_for_function(
                "document.querySelector('#jump-help').textContent.startsWith('可跳 1')"
            )
            p.keyboard.up("ArrowUp")
            p.wait_for_function(
                "document.querySelector('#jump-help').textContent.startsWith('可跳 2')"
            )
            p.wait_for_timeout(160)
            effects = p.evaluate("draws")
            result = p.locator("#jump-help").inner_text()
        elif game == "yourwar-battle-forge":
            p.locator("#sandbox-tab").click(timeout=30000)
            p.evaluate(
                """async()=>{const T=await import('three');window.poseCount=0;const play=T.AnimationAction.prototype.play;T.AnimationAction.prototype.play=function(){if(this.getClip().name==='Cheer')poseCount++;return play.call(this)}}"""
            )
            canvas = p.locator("#viewport canvas").first
            box = canvas.bounding_box()
            placed = False
            before = p.evaluate("window.__YOURWAR__.getState().placements.length")
            for yy in (0.52, 0.6, 0.45, 0.68):
                for xx in (0.28, 0.38, 0.46, 0.52, 0.6):
                    x = box["x"] + box["width"] * xx
                    y = box["y"] + box["height"] * yy
                    p.mouse.move(x, y)
                    mark = p.locator("#placement-preview")
                    if mark.is_visible() and mark.inner_text().startswith("可部署"):
                        p.mouse.click(x, y)
                        placed = True
                        break
                if placed:
                    break
            assert (
                placed
                and p.evaluate("window.__YOURWAR__.getState().placements.length")
                == before + 1
            )
            effects = p.evaluate("poseCount")
            result = "部署一人"
        elif game == "yunque-sanguo":
            p.locator("button").filter(has_text="出征第").click()
            p.locator("button").filter(has_text="雷君降世").first.click()
            p.evaluate(
                """window.hitStyles=[];window.hitText='';new MutationObserver(()=>{const el=document.querySelector('.impact-mark');if(el){hitStyles.push(getComputedStyle(el).animationName);hitText=document.querySelector('.impact-summary')?.textContent||''}}).observe(document.body,{subtree:true,childList:true})"""
            )
            p.locator(".battle-start").click()
            speed = p.locator(".control-row button").last
            speed.click()
            speed.click()
            p.wait_for_function("hitStyles.length>0", timeout=60000)
            result = p.evaluate("hitText")
            assert result
            effects = int("impact-mark-in" in p.evaluate("hitStyles"))
        elif game == "jlu-campus":
            p.wait_for_selector("#nearby:not([hidden])")
            glyph = p.locator("#inputHint")
            p.wait_for_function("document.querySelector('#inputHint')?.naturalWidth>0")
            effects = glyph.evaluate("el=>el.getAnimations().length")
            result = p.locator("#nearbyName").inner_text()
            assert "日新楼" in result
            p.locator("#campus").focus()
            p.keyboard.press("e")
            p.wait_for_function(
                "document.querySelector('#location').textContent.includes('室内')"
            )
            result += " → " + p.locator("#location").inner_text()
        else:
            p.locator("[data-game=watersort]").click()
            p.locator("[data-start]").click()
            c = p.locator("#stage")
            box = c.bounding_box()
            rw, rh = c.evaluate("c=>[c.width,c.height]")
            p.mouse.click(
                box["x"] + 320 * box["width"] / rw, box["y"] + 195 * box["height"] / rh
            )
            p.wait_for_function("capturedLabels.some(t=>t.includes('可倒入'))")
            effects = c.evaluate("el=>el.getAnimations().length")
            result = "目标瓶可倒入"
        assert not errors, errors
        assert bool(effects) == (
            animated and game not in ("jlu-campus", "pocket-arcade-ten")
        ), (game, mode, result, effects)
        return {"result": result, "effectCount": effects}
    finally:
        ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("mode", choices=["full", "hub", "system"])
    parser.add_argument("--game", nargs="+", choices=games)
    args = parser.parse_args()
    folder = Path(".sites-runtime/005/motion")
    folder.mkdir(parents=True, exist_ok=True)
    path = folder / (args.mode + ".json")
    rows = {}
    if args.game and path.exists():
        rows = json.loads(path.read_text(encoding="utf-8"))
    with sync_playwright() as pw:
        browser = fx.start(pw)
        for game in args.game or games:
            try:
                rows[game] = play(browser, game, args.mode)
            except Exception as exc:
                rows[game] = {"error": repr(exc)}
            print(args.mode, game, rows[game], flush=True)
            path.write_text(
                json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8"
            )
        browser.close()
    raise SystemExit(any("error" in value for value in rows.values()))
