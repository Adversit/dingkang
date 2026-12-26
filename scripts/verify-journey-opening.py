"""Verify early guest lookup, first visible scene and a real retry after entry failure."""
import argparse
import json
from pathlib import Path
import re
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

APP = "xilizhuang-koutou"
ROUTE = "/?app=" + APP + "&map=flight"
MAIN = re.compile(r"/xilizhuang-koutou/(?:live/game-[\w-]+\.js|game\.mjs)$")


def run(browser, args, stats):
    w, h = stats["size"]
    ctx = browser.new_context(viewport={"width": w, "height": h}, locale="zh-CN",
                              is_mobile=w<1000, has_touch=w<1000, service_workers="block",
                              reduced_motion="reduce" if w==320 else "no-preference")
    try:
        page = ctx.new_page()
        page.set_default_timeout(15000)
        page.on("pageerror", lambda err: stats["errors"].append(err.name))
        if w==1440:
            ctx.add_init_script("""{
              const original=Response.prototype.blob;
              Response.prototype.blob=function(){
                if(this.url.endsWith('/cover.png')||this.url.endsWith('/clearance.bin')){
                  return Promise.reject(new TypeError('Failed to fetch'));
                }
                return original.call(this);
              };
            }""")
        waiting = []
        ctx.route(MAIN, lambda route: waiting.append(route), times=1)
        page.goto(args.base + ROUTE, wait_until="commit")
        frame = page.frame_locator('iframe[data-module="' + APP + '"]')
        cover = frame.locator(".xk-arrival")
        expect(cover.locator("p")).to_be_visible(timeout=35000)
        expect(cover.locator("a")).to_be_hidden()
        assert len(waiting) == 1
        stats["path"] = urlsplit(waiting[0].request.url).path
        if args.early:
            assert "/live/" in stats["path"]
            probe = cover.evaluate("""async el => {
                const node=el.ownerDocument, w=node.defaultView;
                const api=w.HubStorage;
                if (!api) return {missing:true};
                const name=await api.ready.then(()=>'ready',e=>e.name);
                return {id:api.moduleId,anon:!api.userId,name,
                    num:w.performance.getEntriesByType("resource").filter(r=>r.name.endsWith("/api/hub/session")).length};
            }""")
            assert probe=={"id":APP, "anon":True, "name":"SecurityError", "num":1},probe
            stats["bridge"] = probe
        if w==320:
            assert cover.locator(".xk-kite").evaluate("k=>getComputedStyle(k).animationName")=="none"
        layer=page.locator(".hub-frame-loading")
        expect(layer).to_be_visible()
        expect(layer).to_contain_text("正在打开沿路飞览")
        prefix = args.out / str(w)
        page.screenshot(path=prefix.with_suffix(".jpg"), quality=92)
        if stats["fail"]:
            waiting[0].abort("failed")
            link=cover.locator("a")
            expect(link).to_be_visible()
            expect(layer).to_have_count(0)
            expect(cover.locator("p")).to_be_hidden()
            page.screenshot(path=args.out/(str(w)+"-retry.jpg"),quality=92)
            link.tap() if w<1000 else link.click()
        else:
            waiting[0].continue_()
        expect(frame.locator('.cr-table[data-mode="flight"] .cr-busy[hidden]')).to_be_attached(timeout=65000)
        expect(cover).to_have_count(0)
        expect(frame.locator('.cr-table')).to_have_attribute("data-trees","15685")
        expect(frame.locator('[data-cr="hunt"]')).to_be_visible()
        assert page.url==args.base+ROUTE,page.url
        assert not stats["errors"],stats["errors"]
        stats["passed"]=True
    finally:
        ctx.close()


if __name__=="__main__":
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--base",required=True)
    cli.add_argument("--out",type=Path,required=True)
    cli.add_argument("--early",action="store_true")
    args=cli.parse_args()
    args.base=args.base.rstrip("/")
    if args.base not in ("http://127.0.0.1:49411","http://127.0.0.1:49412","https://dingkang.vercel.app"):
        cli.error("Use the project preview or public application")
    args.out.mkdir(parents=True,exist_ok=True)
    results=[]
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel="chrome")
        for w,h,fail in ((390,844,True),(1440,900,False),(320,568,False),(844,390,True)):
            stats={"size":[w,h],"browser":browser.version,"fail":fail,"passed":False,"errors":[]}
            results.append(stats)
            try:
                run(browser,args,stats)
            except Exception as error:
                print(type(error).__name__,str(error)[:420])
                stats["reason"]=type(error).__name__
            print(stats,flush=True)
            (args.out/"results.json").write_text(json.dumps(results,indent=2),encoding="utf8")
        browser.close()
    if not all(row["passed"] for row in results):
        raise SystemExit(1)
