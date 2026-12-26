"""Exercise original viewfinder controls on the site or an unpacked public kiosk."""
import argparse
from contextlib import contextmanager
import hashlib
import json
from pathlib import Path
import re
import time
from urllib.parse import urlsplit

import cv2
import numpy as np
from playwright.sync_api import expect, sync_playwright

FLIGHT = "/?app=xilizhuang-koutou&map=flight"
LINK = "https://dingkang.vercel.app" + FLIGHT
SIZES = {"phone": (390, 844), "desk": (1440, 900), "small": (320, 568), "wide": (844, 390),
         "wide-small": (568, 320), "switch": (390, 844), "no-gl": (390, 844), "load": (390, 844),
         "damaged": (390, 844), "context": (390, 844), "cancel": (390, 844), "encode": (390, 844),
         "rotate": (390, 844), "retry": (390, 844)}
SIGHTS = ("swallow", "carp", "deer")
VIEWFINDER = re.compile(r"/(?:corridor/viewfinder\.mjs|live/viewfinder-[\w-]+\.js)$")
SOUNDS = """
window.cues = [];
const start = AudioBufferSourceNode.prototype.start;
AudioBufferSourceNode.prototype.start=function(...args) {
  const b=this.buffer;
  if (b && b.duration<1) {
    const pcm=b.getChannelData(0);
    window.cues.push([b.duration,pcm.some(v=>Math.abs(v)>.03),this.context.state]);
  }
  return start.apply(this,args);
};
"""
SIMULATE = {
    "retry": """const get=HTMLCanvasElement.prototype.getContext; let retry=true;
       HTMLCanvasElement.prototype.getContext=function(type,...rest){
         if (retry&&this.width===960&&this.height===540&&type==='2d'&&document.querySelector('.cr-hunt')){
           retry=false;return null;
         }
         return get.call(this,type,...rest);
       };""",
    "no-gl": """const get=HTMLCanvasElement.prototype.getContext;
       HTMLCanvasElement.prototype.getContext=function(t,...args){
         return t.startsWith('webgl')?null:get.call(this,t,...args);
       };""",
    "encode": """const record=HTMLCanvasElement.prototype.toBlob; let once=true;
       HTMLCanvasElement.prototype.toBlob=function(cb,...args){
         if (once&&this.width===1080&&this.height===1980){once=false;cb(null);return;}
         return record.call(this,cb,...args);
       };""",
}


def inspect_png(file):
    data = file.read_bytes()
    pixels = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
    assert pixels.shape == (1980, 1080, 3)
    photos = [pixels[y+14:y+396, 79:1000] for y in (143, 697, 1251)]
    assert all(shot.std() > 17 for shot in photos)
    gaps = [cv2.absdiff(a, b).mean() for a, b in zip(photos, photos[1:])]
    assert all(g > 14 for g in gaps), gaps
    codes = [reader().detectAndDecode(pixels)[0] for reader in (cv2.QRCodeDetector, cv2.QRCodeDetectorAruco)]
    assert codes == [LINK, LINK], codes
    return {"pixels": [1080, 1980], "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(),
            "differences": [round(v, 2) for v in gaps], "decoders": 2, "url": codes[0]}


def background(browser, args, report):
    # Use an isolated pair of tabs without the foreground override applied to
    # Playwright-managed pages. Both transitions must be trusted Chrome events.
    session = browser.new_browser_cdp_session()
    send = session.send
    waitpage = browser.new_page()
    context = send("Target.createBrowserContext")["browserContextId"]
    blank = {"url":"about:blank", "browserContextId":context}
    first = send("Target.createTarget", blank)["targetId"]
    sid = send("Target.attachToTarget", {"targetId": first})["sessionId"]
    replies = {}

    def receive(event):
        data=json.loads(event["message"])
        if "id" in data and event["sessionId"]==sid:
            replies[data["id"]]=data

    session.on("Target.receivedMessageFromTarget",receive)

    def command(method,**params):
        message=json.dumps({"id":1,"method":method,"params":params})
        send("Target.sendMessageToTarget",{"sessionId":sid,"message":message})
        deadline=time.monotonic()+10
        while 1 not in replies:
            assert time.monotonic()<deadline,method
            waitpage.wait_for_timeout(15)
        reply=replies.pop(1)
        assert "result" in reply, reply
        return reply["result"]

    def js(expression):
        value=command("Runtime.evaluate",expression=expression,returnByValue=True)
        assert "exceptionDetails" not in value,value
        return value["result"].get("value")

    def wait(expr):
        deadline=time.monotonic()+45
        while not js(expr):
            assert time.monotonic()<deadline,expr
            waitpage.wait_for_timeout(40)

    def tap(selector):
        wait("""(()=>{
          const b=appDocument().querySelector('"""+selector+"""');
          if(!b||b.disabled)return false;
          const r=b.getBoundingClientRect();
          const f=document.querySelector('iframe[data-module]');
          const a=f?.getBoundingClientRect();
          const x=r.left+r.width/2,y=r.top+r.height/2;
          return b.contains(appDocument().elementFromPoint(x,y))&&
            (!f||document.elementFromPoint(a.x+x,a.y+y)===f);
        })()""")
        x,y=js("""(()=>{
          const w=appDocument().querySelector('"""+selector+"""').getBoundingClientRect();
          const f=document.querySelector('iframe[data-module]')?.getBoundingClientRect();
          return [(f?.left||0)+w.x+w.width/2,(f?.top||0)+w.y+w.height/2];
        })()""")
        command("Input.dispatchTouchEvent",type="touchStart",touchPoints=[{"x":x,"y":y}])
        command("Input.dispatchTouchEvent",type="touchEnd",touchPoints=[])

    try:
        report["at"]="initial"
        command("Emulation.setDeviceMetricsOverride",width=390,height=844,deviceScaleFactor=1,mobile=True)
        command("Emulation.setTouchEmulationEnabled",enabled=True)
        url=args.file.resolve().as_uri() if args.file else args.base+FLIGHT
        command("Page.navigate",url=url)
        wait("document.readyState!=='loading' && !!document.querySelector('#corridor,iframe[data-module]')")
        js("""window.changes=[];
          window.appDocument=()=>document.querySelector('iframe[data-module]')?.contentDocument||document;
          document.addEventListener('visibilitychange',e=>changes.push([e.isTrusted,document.visibilityState]));
          true""")
        if args.file:
            tap("[data-start=flight]")
        wait("!!appDocument().querySelector('.cr-table[data-mode=flight] .cr-busy[hidden]')")
        tap("[data-cr=hunt]")
        wait("!!appDocument().querySelector('.cr-hunt[data-sight=swallow]')")
        wait("appDocument().querySelector('[data-snap=pause]').textContent==='暂停'")
        report["at"]="background"
        other=send("Target.createTarget",blank)["targetId"]
        send("Target.activateTarget",{"targetId":other})
        wait("document.hidden")
        send("Target.activateTarget",{"targetId":first})
        wait("!document.hidden")
        wait("appDocument().querySelector('[data-snap=pause]').textContent==='继续'")
        report["visibility"]=js("changes")
        assert report["visibility"]==[[True,"hidden"],[True,"visible"]]
        tap("[data-snap=pause]")
        wait("appDocument().querySelector('[data-snap=pause]').textContent==='暂停'")
        tap("[data-snap=leave]")
        wait("!appDocument().querySelector('.cr-hunt')")
        report.update(viewport=[390,844],input="touch",taps=3)
    finally:
        send("Target.disposeBrowserContext",{"browserContextId":context})
        session.detach()
        waitpage.close()


@contextmanager
def start(browser, args, report):
    name = report["case"]
    w, h = SIZES[name]
    ctx = browser.new_context(viewport={"width": w, "height": h}, locale="zh-CN", has_touch=name!="desk",
                              is_mobile=name!="desk", accept_downloads=True, service_workers="block",
                              reduced_motion="no-preference" if name in ("phone","desk","switch") else "reduce")
    try:
        ctx.add_init_script(SOUNDS)
        if name in SIMULATE:
            ctx.add_init_script(SIMULATE[name])
        if name == "damaged":
            ctx.route("**/data/clearance.bin", lambda route: route.fulfill(status=200, body=b"invalid"))
        if name == "load":
            ctx.route(VIEWFINDER, lambda route: route.abort())
        held = []
        if name == "cancel":
            ctx.route(VIEWFINDER, lambda route: held.append(route))
        if args.file:
            ctx.set_offline(True)
        elif args.base.startswith("https:"):
            session = ctx.request.get(args.base+"/api/hub/session", max_redirects=0)
            assert session.status == 200 and session.json().get("authenticated") is False
            session.dispose()
        page = ctx.new_page()
        page.set_default_timeout(12000)
        page.on("pageerror", lambda error: report["errors"].append(error.name))
        begin = time.monotonic()
        if args.file:
            page.goto(args.file.resolve().as_uri(), wait_until="domcontentloaded")
            start_flight = page.locator('[data-start="flight"]')
            start_flight.click() if name=="desk" else start_flight.tap()
            table = page.locator(".cr-table")
        else:
            page.goto(args.base+FLIGHT, wait_until="domcontentloaded", timeout=30000)
            table = page.frame_locator('iframe[data-module="xilizhuang-koutou"]').locator(".cr-table")
        expect(table.locator(".cr-busy[hidden]")).to_be_attached(timeout=60000)
        expect(table).to_have_attribute("data-mode", "flight")
        report["flight_ms"] = round(1000*(time.monotonic()-begin))
        yield page, table, held
    finally:
        ctx.close()


def exercise(browser, args, report):
    name = report["case"]
    touch = name != "desk"
    timed = name in ("phone","desk","switch")
    report.update(viewport=SIZES[name], timed=timed, input="touch" if touch else "keyboard and mouse", taps=0)
    with start(browser, args, report) as (page, table, held):
        def key(id):
            return table.locator('[data-cr="'+id+'"]').first

        def snap(id):
            return table.locator('[data-snap="'+id+'"]')

        def press(control):
            if touch:
                control.tap()
            else:
                control.click()
            report["taps"] += 1

        def photo(id):
            page.screenshot(path=args.out/(name+"-"+id+".jpg"), quality=91)

        def sight(id):
            return table.locator('.cr-hunt[data-sight="'+id+'"]')

        def check_fit():
            bad = table.evaluate("""t=>[...t.querySelectorAll('.cr-hunt button,.cr-tabs button,.cr-top button')]
             .filter(b=>{
               const r=b.getBoundingClientRect();
               if(!r.width||!r.height)return false;
               const element=b.ownerDocument.elementFromPoint(r.left+r.width/2,r.top+r.height/2);
               return r.left<-.5||r.right>innerWidth+.5||r.top<0||r.bottom>innerHeight+.5||!b.contains(element);
             }).map(b=>b.ariaLabel||b.textContent)""")
            assert not bad, bad
            gap=table.evaluate("""t=>t.querySelector('.cr-credit').getBoundingClientRect().top-
                                      t.querySelector('.cr-hunt-keys').getBoundingClientRect().bottom""")
            assert gap >= 3, ("credit gap", gap)

        def fire():
            if touch:
                press(snap("shutter"))
            else:
                snap("shutter").press("Space")

        report["at"] = "open"
        entry = key("hunt")
        slider = table.locator('input[type="range"]')
        if name == "no-gl":
            expect(entry).to_be_hidden()
            expect(table.locator(".cr-alert")).to_contain_text("平面")
            press(key("toggle"))
            expect(slider).not_to_have_value("0")
            return
        if name == "damaged":
            expect(table).to_have_attribute("data-trees", "0")
            expect(table).to_have_attribute("data-houses", "2846")
            expect(table.locator(".cr-alert")).to_contain_text("林地净空")
        else:
            expect(table).to_have_attribute("data-trees", "15685")
        expect(entry).to_be_visible()
        if timed:
            expect(key("toggle")).to_have_attribute("aria-pressed", "true")
            press(key("toggle"))
        press(key("next"))
        expect(slider).not_to_have_value("0")
        previous = slider.input_value()
        if name in ("phone", "small"):
            press(key("music"))
            expect(key("music")).to_have_attribute("aria-pressed", "true", timeout=30000)
        photo("entry")
        begin = time.monotonic()
        press(entry)
        if name == "load":
            expect(table.locator(".cr-notice")).to_contain_text("未能加载")
            expect(entry).to_be_visible()
            expect(slider).to_have_value(previous)
            return
        if name == "cancel":
            expect(key("cancel-hunt")).to_be_visible()
            assert len(held)==1
            press(key("cancel-hunt"))
            src = held[0].request.url
            # Rolldown packs all three animal meshes into the delayed viewfinder script.
            finish = src if "/live/" in src else "/corridor/charms/deer.mjs"
            with page.expect_event("requestfinished", predicate=lambda req:req.url.endswith(finish)) as released:
                held[0].continue_()
            assert released.value.response().status == 200
            table.evaluate("()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))")
            expect(table.locator(".cr-hunt")).to_have_count(0)
            expect(slider).to_have_value(previous)
            press(entry)
        expect(sight("swallow")).to_be_visible(timeout=40000)
        expect(table.locator(".cr-notice")).to_be_hidden(timeout=400)
        report["enter_ms"] = round(1000*(time.monotonic()-begin))
        expect(slider).to_be_hidden()
        check_fit()
        if name == "context":
            table.locator(".cr-land").evaluate("""c=>c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()""")
            expect(table.locator(".cr-hunt")).to_have_count(0)
            expect(entry).to_be_hidden()
            expect(table.locator(".cr-alert")).to_contain_text("平面")
            press(key("kite"))
            expect(key("solo")).to_be_visible()
            return

        report["at"]="miss"
        waiting=table.locator('.cr-hunt[data-focus="waiting"]')
        expect(waiting).to_be_visible()
        fire()
        expect(table.locator(".cr-hunt-shots canvas")).to_have_count(0)
        if timed:
            press(snap("slow"))
            expect(snap("slow")).to_have_attribute("aria-pressed","true")
            press(snap("pause"))
            expect(snap("pause")).to_have_text("继续")
            press(snap("pause"))
            expect(snap("pause")).to_have_text("暂停")
        for i,id in enumerate(SIGHTS):
            report["at"] = id
            stage = sight(id)
            expect(stage).to_be_visible()
            if name=="rotate":
                page.set_viewport_size(dict(width=844,height=390) if i==1 else dict(width=390,height=844))
            if not timed:
                direction="left" if i==1 else "right"
                for _ in range(2):
                    press(snap(direction))
            expect(stage).to_have_attribute("data-focus","ready",timeout=14000)
            check_fit()
            if not timed:
                photo(id)
            if name=="retry" and i==0:
                fire()
                expect(table.locator(".cr-hunt-shots canvas")).to_have_count(0)
                expect(stage.locator("p")).to_contain_text("再按一次")
                page.set_viewport_size({"width":392,"height":844})
                table.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))")
                expect(stage.locator("p")).to_contain_text("再按一次",timeout=1200)
                photo("retry")
            if name=="phone" and i==1:
                mark=stage.locator('.cr-hunt-mark').bounding_box()
                page.touchscreen.tap(mark["x"]+mark["width"]/2,mark["y"]+mark["height"]/2)
            else:
                fire()
            expect(table.locator(".cr-hunt-shots canvas")).to_have_count(i+1)
        report["at"]="album"
        modal=table.locator(".cr-album[open]")
        close=modal.locator('[data-cr="close"]')
        if name=="encode":
            expect(modal).to_contain_text("图片未生成")
            press(close)
            press(snap("album"))
        anchor=modal.locator("a[download]")
        expect(anchor).to_be_visible(timeout=15000)
        photo("album")
        with page.expect_download() as received:
            press(anchor)
        assert received.value.suggested_filename=="行唐寻影.png"
        path=args.out/(name+".png")
        received.value.save_as(path)
        report["art"]=inspect_png(path)
        if args.file:
            expect(modal.locator('[data-film]')).to_be_hidden()
        elif args.studio and name in ("phone","desk","small","wide"):
            from trip_studio_check import edit_souvenir
            report["film"]=edit_souvenir(table,args.out,name+'-film',touch,video=name in ('phone','desk'))
        press(close)
        cues=table.evaluate("()=>window.cues")
        report["cues"]=cues
        assert len(cues)==(3 if name in ("phone","small") else 0)
        assert all(loud and running=="running" for _,loud,running in cues)
        if not timed:
            expect(table.locator(".cr-hunt p")).to_contain_text("9 / 9")
        report["at"]="restart"
        press(snap("again"))
        expect(sight("swallow")).to_be_visible()
        expect(table.locator(".cr-hunt-shots canvas")).to_have_count(0)
        if touch:
            press(snap("leave"))
        else:
            page.keyboard.press("Escape")
        expect(entry).to_be_visible()
        expect(slider).to_have_value(previous)
        expect(key("toggle")).to_have_attribute("aria-pressed","false")
        press(entry)
        expect(sight("swallow")).to_be_visible()
        press(key("kite"))
        expect(key("duo")).to_be_visible()
        expect(table.locator(".cr-hunt")).to_have_count(0)
        press(key("sandbox"))
        press(key("games"))
        expect(table.locator(".cr-awards span")).to_have_text("0 / 8 枚印")
        if not args.file:
            expect(page).to_have_url(re.compile(r"map=sandbox(?:&|$)"))


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    endpoints=ap.add_mutually_exclusive_group(required=True)
    endpoints.add_argument("--base")
    endpoints.add_argument("--file", type=Path)
    ap.add_argument("--out",required=True,type=Path)
    ap.add_argument("--cases",nargs="+",choices=SIZES,default=list(SIZES))
    ap.add_argument("--studio",action="store_true")
    args=ap.parse_args()
    if args.base:
        args.base=args.base.rstrip("/")
        url=urlsplit(args.base)
        assert (url.scheme=="http" and url.hostname in ("localhost","127.0.0.1") or
                args.base=="https://dingkang.vercel.app")
    args.out.mkdir(parents=True,exist_ok=True)
    reports=[]
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel="chrome")
        for name in args.cases:
            r={"browser":b.version,"case":name,"at":"start","ok":False,"errors":[]}
            try:
                if name=="switch":
                    background(b,args,r)
                else:
                    exercise(b,args,r)
                assert not r["errors"],r["errors"]
                r.update(ok=True,at="done")
            except Exception as exc:
                r["issue"]=type(exc).__name__
                print(str(exc)[:450],flush=True)
            reports.append(r)
            print(name,r["ok"],r["at"],r.get("enter_ms"),flush=True)
            (args.out/"results.json").write_text(json.dumps(reports,ensure_ascii=False,indent=2),encoding="utf8")
        b.close()
    if not all(r["ok"] for r in reports):
        raise SystemExit(1)


if __name__=="__main__":
    main()
