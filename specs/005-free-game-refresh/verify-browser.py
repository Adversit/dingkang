"""Run the eight games against a local dev server using synthetic storage.
From the repository root: python specs/005-free-game-refresh/verify-browser.py
Requires Python Playwright, desktop Chrome and Node.js.
"""

import argparse
from pathlib import Path
import re
import traceback
from playwright.sync_api import sync_playwright
from urllib.parse import urlsplit
import subprocess, json


def run_node(js):
    r = subprocess.run(
        ["node", "--input-type=module", "-e", js],
        capture_output=True,
        encoding="utf8",
        check=True,
    )
    return json.loads(r.stdout)


star = run_node(
    """import * as g from './public/apps/starfall-creature-isles/game.mjs';
 for(let i=1;i<10000;i++){const s=g.newGame(i);g.act(s,{type:'starter',species:0});g.act(s,{type:'travel',region:'forest'});g.act(s,{type:'explore'});if(s.battle){s.bag.focusCapsule=10;s.bag.capsule=10;console.log(JSON.stringify(s));break;}}"""
)
mist = run_node(
    """import {initialState} from './public/apps/mistbound-letters/game.js';const s=initialState();s.completed=['harbor'];s.letters=['first'];s.energy=2;console.log(JSON.stringify(s));"""
)
moon = {
    "name": "测试玩家",
    "origin": "山野散修",
    "talent": "sword",
    "realm": 0,
    "layer": 1,
    "xp": 100,
    "pill": 1,
    "energy": 3,
    "flags": [],
    "seen": [],
    "log": [],
    "event": None,
    "year": 1,
    "season": 0,
    "heart": 60,
    "karma": 0,
    "maxEnergy": 5,
    "garden": 0,
}


def fixtures():
    return {
        "starfall-creature-isles": {
            "starfall-creature-isles-v1": json.dumps(star, ensure_ascii=False)
        },
        "mistbound-letters": {
            "mistbound-letters-v1": json.dumps(mist, ensure_ascii=False)
        },
        "moonlit-immortal-chronicle": {
            "moonlit-immortal-chronicle-v1": json.dumps(moon, ensure_ascii=False)
        },
        "yunque-sanguo": {
            "yunque-sanguo-v2": json.dumps(
                {
                    "version": 2,
                    "started": True,
                    "sound": False,
                    "effects": "reduced",
                    "cleared": {"0": 3, "1": 3, "2": 3, "3": 3, "4": 3},
                    "formation": [2, 1, 5, 0, 4, 13],
                    "roster": {
                        str(x): {
                            "id": x,
                            "level": 8,
                            "stars": 3,
                            "ascend": 0,
                            "shards": 0,
                        }
                        for x in [0, 1, 2, 4, 5, 13]
                    },
                }
            )
        },
    }


def open_game(
    browser,
    game,
    width=960,
    reduced=False,
    values=None,
    broken=False,
    disable_webgl=False,
):
    ctx = browser.new_context(
        viewport={"width": width, "height": 800},
        has_touch=width < 500,
        reduced_motion="reduce" if reduced else "no-preference",
    )
    st = fixtures().get(game, {}) if values is None else values
    writes = []
    errors = []
    page = ctx.new_page()
    page.set_default_timeout(8500)
    page.on("pageerror", lambda e: errors.append(str(e)))

    def api(route):
        url = urlsplit(route.request.url)
        if url.path == "/api/hub/session":
            route.fulfill(
                json={
                    "authenticated": True,
                    "userId": "game-qa",
                    "displayName": "合成测试",
                }
            )
        elif url.path.startswith("/api/hub/state/"):
            if route.request.method == "PUT":
                put = route.request.post_data_json
                st.update(put["values"])
                writes.append(put)
            route.fulfill(
                json={"values": st, "revision": len(writes) + 1, "updatedAt": None}
            )
        else:
            route.continue_()

    page.route("**/api/hub/**", api)
    if broken:
        page.route("**/assets/feedback/**", lambda r: r.abort())
        page.route("**/art/impact.png", lambda r: r.abort())
        page.route("**/lotus.svg", lambda r: r.abort())
    if disable_webgl:
        page.add_init_script(
            """const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...rest){return type.includes('webgl')?null:get.call(this,type,...rest)}"""
        )

    page.add_init_script(
        """globalThis.capturedLabels=[];const fill=CanvasRenderingContext2D.prototype.fillText;CanvasRenderingContext2D.prototype.fillText=function(t,...args){if(/可跳|目标|可倒入/.test(t)&&!capturedLabels.includes(t))capturedLabels.push(t);return fill.call(this,t,...args)}"""
    )
    path = "/m/" + game if game == "yunque-sanguo" else "/apps/" + game + "/index.html"
    page.goto(origin + path, wait_until="domcontentloaded", timeout=30000)
    return ctx, page, st, writes, errors


def start(pw):
    return pw.chromium.launch(
        channel="chrome",
        headless=True,
        args=[
            "--enable-webgl",
            "--use-angle=swiftshader",
            "--enable-unsafe-swiftshader",
        ],
    )


rows = []


def report(title, **fields):
    rows.append({"case": title, **fields})
    (base / "results.json").write_text(
        json.dumps(rows, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(title, fields, flush=True)


def snap(p, g):
    p.screenshot(path=base / (g + ".png"), timeout=12000)


def txt(p, s):
    return p.locator(s).first.inner_text()


def play(g, b, w=960):
    ctx, p, store, writes, errors = open_game(b, g, w, w == 320)
    p.set_default_timeout(8500)

    def canvasXY(x, y, id="canvas"):
        c = p.locator(id).first
        box = c.bounding_box()
        rw, rh = c.evaluate("c=>[c.width,c.height]")
        return box["x"] + x * box["width"] / rw, box["y"] + y * box["height"] / rh

    try:
        if g == "jlu-campus":
            p.wait_for_selector("#nearby:not([hidden])")
            p.wait_for_function("document.querySelector('#inputHint').naturalWidth>0")
            target = txt(p, "#nearbyName")
            assert "日新楼" in target
            assert p.locator("#inputHint").evaluate("e=>e.naturalWidth>0")
            if w < 500:
                p.locator("#touchInteract").tap()
                p.wait_for_function(
                    "()=>document.querySelector('#location').textContent.includes('室内')"
                )
            else:
                p.locator("#messageInput").fill("E")
                p.locator("#messageInput").press("e")
                assert "室内" not in txt(p, "#location")
                p.locator("#campus").focus()
                p.keyboard.press("e")
                p.wait_for_function(
                    "()=>document.querySelector('#location').textContent.includes('室内')"
                )
            report(g, width=w, target=target, inside=txt(p, "#location"))
            snap(p, g + str(w))
        elif g == "cloudrush-runner":
            p.locator("#start-button").click()
            p.wait_for_function(
                "document.querySelector('#jump-help')?.textContent.startsWith('可跳')", timeout=16000
            )
            p.locator("#game").focus()
            p.evaluate("""window.jumpStates=[document.querySelector('#jump-help').textContent];new MutationObserver(()=>{const t=document.querySelector('#jump-help').textContent;if(!jumpStates.includes(t))jumpStates.push(t)}).observe(document.querySelector('#jump-help'),{subtree:true,childList:true,characterData:true});""")
            p.keyboard.down("ArrowUp")
            p.wait_for_timeout(240)
            p.keyboard.up("ArrowUp")
            p.locator("#pause-button").click()
            p.locator("#pause-dialog").wait_for()
            p.wait_for_timeout(220)
            before = p.evaluate("document.querySelector('#hud-distance').textContent")
            p.wait_for_timeout(300)
            assert before == p.evaluate(
                "document.querySelector('#hud-distance').textContent"
            )
            p.locator("#resume-button").click()
            p.wait_for_timeout(180)
            assert len(p.evaluate("jumpStates")) >= 2
            report(g, width=w, jumps=p.evaluate("jumpStates"), paused=before)
            snap(p, g + str(w))
        elif g == "starfall-creature-isles":
            cap = p.locator('[data-action="battle-menu"]').filter(has_text="捕捉")
            cap.first.click()
            assert p.locator("[data-action=capture]").count() == 2
            assert p.locator(".capture-change").count() == 0
            p.locator("[data-action=capture]").first.click()
            p.locator(".capture-feedback").wait_for()
            fb = txt(p, ".capture-feedback")
            deltas = []
            if "尚未捕获" in fb and p.locator("[data-action=capture]").count():
                deltas = p.locator(".capture-change").all_text_contents()
                assert len(deltas) == 2
            report(g, width=w, result=fb, deltas=deltas)
            snap(p, g + str(w))
        elif g == "pocket-arcade-ten":
            p.locator("[data-game=watersort]").click()
            p.locator("[data-start]").click()
            board = p.evaluate(
                "async()=>{const g=await import('/apps/pocket-arcade-ten/puzzles.mjs');const t=g.waterLevel(0);for(let a=0;a<t.length;a++)for(let b=0;b<t.length;b++)if(g.pour(t,a,b))return [a,b]}"
            )

            def point(i):
                return canvasXY(
                    480 + ((i % 3) - 1) * 160, 195 if i < 3 else 395, "#stage"
                )

            p.mouse.click(*point(board[0]))
            p.wait_for_function("capturedLabels.some(t=>t.includes('可倒入'))")
            snap(p, g + str(w))
            p.mouse.click(*point(board[1]))
            p.wait_for_timeout(100)
            after = txt(p, "#hud")
            p.locator("button").filter(has_text="撤销一步").first.click()
            undo = txt(p, "#hud")
            assert after != undo
            report(g, width=w, from_to=board, moved=after, undo=undo)
        elif g == "yourwar-battle-forge":
            p.locator("#sandbox-tab").click(timeout=24000)
            canvas = p.locator("#viewport canvas").first
            box = canvas.bounding_box()
            pts = {}
            for yy in [0.48, 0.55, 0.61, 0.66, 0.72, 0.44, 0.39]:
                for xx in [0.25, 0.36, 0.46, 0.54, 0.63, 0.73]:
                    x = box["x"] + box["width"] * xx
                    y = box["y"] + box["height"] * yy
                    if not p.evaluate(
                        '([x,y])=>document.elementFromPoint(x,y)?.tagName==="CANVAS"',
                        [x, y],
                    ):
                        continue
                    p.mouse.move(x, y)
                    mark = p.locator("#placement-preview")
                    if mark.is_visible():
                        msg = mark.inner_text()
                        pts.setdefault(
                            "ok" if msg.startswith("可部署") else "no", (x, y, msg)
                        )
                    if len(pts) > 1:
                        break
                if len(pts) > 1:
                    break
            assert len(pts) == 2, pts
            before = p.evaluate("window.__YOURWAR__.getState().placements.length")
            p.mouse.click(*pts["no"][:2])
            assert (
                p.evaluate("window.__YOURWAR__.getState().placements.length") == before
            )
            p.mouse.move(*pts["ok"][:2])
            snap(p, g + str(w))
            p.mouse.click(*pts["ok"][:2])
            assert (
                p.evaluate("window.__YOURWAR__.getState().placements.length")
                == before + 1
            )
            p.locator("#undo-btn").click()
            assert (
                p.evaluate("window.__YOURWAR__.getState().placements.length") == before
            )
            report(g, width=w, valid=pts["ok"][2], invalid=pts["no"][2], undo=before)
        elif g == "mistbound-letters":
            p.locator("button[data-view=map]:visible").first.click()
            forest = p.locator("[data-travel=forest]")
            label = forest.inner_text()
            assert "2 → 1" in label, label
            snap(p, g + str(w))
            forest.click()
            assert "听风林" in txt(p, ".location-pill")
            p.locator("button[data-view=map]:visible").first.click()
            assert "已经靠岸" in forest.inner_text()
            report(g, width=w, label=label, result=forest.inner_text())
        elif g == "moonlit-immortal-chronicle":
            p.locator('[data-action="tab:practice"]:visible').first.click()
            pill = p.locator('[data-action="break:pill"]')
            option = pill.locator("..").inner_text()
            assert "1 → 0" in option and "百分点" in option, option
            p.evaluate("Math.random=()=>0")
            pill.click()
            result = txt(p, ".break-result")
            assert "炼气 → 筑基" in result
            snap(p, g + str(w))
            report(g, width=w, preview=option, result=result)
        elif g == "yunque-sanguo":
            p.locator("button").filter(has_text="出征第").click()
            p.wait_for_timeout(200)

            p.locator(".battle-start").click()
            p.locator(".battle-screen").wait_for(timeout=18000)
            p.locator(".impact-summary").wait_for(timeout=55000)
            summary = txt(p, ".impact-summary")
            p.get_by_role("button", name="暂停").click()
            assert p.locator(".impact-summary").inner_text() == summary
            snap(p, g + str(w))
            report(g, width=w, result=summary)
        assert not errors, errors
    except Exception as e:
        report(
            g,
            width=w,
            error=(str(e) or traceback.format_exc())[:650],
            page_errors=errors,
            visible=p.locator("button:visible").all_text_contents()[-18:],
        )
        snap(p, g + str(w) + "-error")
    finally:
        ctx.close()


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--origin", default="http://127.0.0.1:5195")
    parser.add_argument("--width", type=int, default=390)
    parser.add_argument("--game", nargs="*")
    args = parser.parse_args()
    origin = args.origin.rstrip("/")
    if urlsplit(origin).hostname not in ("localhost", "127.0.0.1", "::1"):
        parser.error("A loopback test server is required.")
    base = Path(".sites-runtime/005/verify") / str(args.width)
    if args.game:
        base /= "_".join(args.game)
    base.mkdir(parents=True, exist_ok=True)
    games = args.game or [
        "jlu-campus",
        "cloudrush-runner",
        "starfall-creature-isles",
        "pocket-arcade-ten",
        "yourwar-battle-forge",
        "mistbound-letters",
        "moonlit-immortal-chronicle",
        "yunque-sanguo",
    ]
    with sync_playwright() as pw:
        browser = start(pw)
        for game in games:
            play(game, browser, args.width)
        browser.close()
    raise SystemExit(any("error" in case for case in rows))
