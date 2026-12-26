"""Measure cold navigation to the usable village scene, separately from frame cost."""
import argparse
import json
from pathlib import Path
import statistics
import time
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

APP = 'xilizhuang-koutou'


def profile(browser, args, mode):
    ctx=browser.new_context(viewport={"width":390,"height":844},has_touch=True,is_mobile=True,
                            locale="zh-CN",service_workers="block",reduced_motion="reduce")
    result={"mode":mode,"ready":False,"errors":[],"failed":[]}
    try:
        page=ctx.new_page()
        page.on('pageerror',lambda exc:result['errors'].append(exc.name))
        page.on('requestfailed',lambda r:result['failed'].append(urlsplit(r.url).path))
        dev=ctx.new_cdp_session(page)
        dev.send("Network.enable")
        dev.send("Network.setCacheDisabled", {"cacheDisabled": True})
        if args.ms:
            dev.send("Network.emulateNetworkConditions",{
                "offline":False,"latency":args.ms,"downloadThroughput":2000000,"uploadThroughput":600000})
        page.add_init_script("performance.setResourceTimingBufferSize(700)")
        start=time.monotonic()
        page.goto(args.base+"/?app="+APP+"&map="+mode,wait_until="commit",timeout=45000)
        iframe=page.locator('iframe[data-module="'+APP+'"]')
        iframe.wait_for(state='visible',timeout=45000)
        result['frameMs']=round((time.monotonic()-start)*1000)
        f=iframe.element_handle().content_frame()
        f.wait_for_selector('.cr-table[data-mode="'+mode+'"] .cr-busy[hidden]',
                            state="attached",timeout=95000)
        result['readyMs']=round((time.monotonic()-start)*1000)
        f.evaluate("()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))")
        result['paintMs']=round((time.monotonic()-start)*1000)
        data=f.evaluate("""()=>({
          appCount:document.querySelector('.cr-table').dataset.houses,
          trees:document.querySelector('.cr-table').dataset.trees,
          ttfb:Math.round(performance.getEntriesByType('navigation')[0].responseStart),
          script:Math.round(performance.now()),
          entries:performance.getEntriesByType('resource').filter(r=>r.name.startsWith(location.origin))
            .map(r=>({file:new URL(r.name).pathname,type:r.initiatorType,start:Math.round(r.startTime),
                      end:Math.round(r.responseEnd),bytes:r.encodedBodySize,decoded:r.decodedBodySize}))
        })""")
        entries=data["entries"]
        result.update(data)
        assert data.get("appCount")=="2846" and data.get("trees")=="15685", "Incomplete 3D scene"
        result["mainTtfb"]=page.evaluate("Math.round(performance.getEntriesByType('navigation')[0].responseStart)")
        result["requests"]=len(entries)
        result["sessionStart"]=[e["start"] for e in entries if e["file"]=="/api/hub/session"]
        result["firstLayerEnd"]=min(e["end"] for e in entries if "/data/" in e["file"])
        if args.early:
            assert len(result["sessionStart"])==1 and result["sessionStart"][0]<result["firstLayerEnd"]
            assert not any(e["file"]=="/hub-storage.js" for e in entries)
        result["bytes"]=sum(r["bytes"] for r in entries)
        result["decoded"]=sum(r["decoded"] for r in entries)
        result["ready"]=not result["errors"]
    except Exception as exc:
        result["reason"]=type(exc).__name__
        print(str(exc).splitlines()[0][:90],flush=True)
    finally:
        ctx.close()
    return result


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--base",required=True)
    ap.add_argument("--out",required=True,type=Path)
    ap.add_argument("--ms",type=int,default=0)
    ap.add_argument("--early",action="store_true",help="Verify the production embedded storage script")
    ap.add_argument("--repeat",type=int,default=1)
    ap.add_argument("--modes",nargs="+",choices=("sandbox","flight","kite"),default=["flight"])
    args=ap.parse_args()
    args.base=args.base.rstrip("/")
    u=urlsplit(args.base)
    assert (u.scheme=="http" and u.hostname in ("localhost","127.0.0.1") or args.base=="https://dingkang.vercel.app")
    args.out.mkdir(parents=True,exist_ok=True)
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel="chrome")
        summary={"browser":b.version,"site":args.base,"ms":args.ms,"viewport":[390,844],"visits":[]}
        for i in range(args.repeat):
            for mode in args.modes:
                row=profile(b,args,mode)
                summary["visits"].append(row)
                summary["medians"]={m:statistics.median([r["paintMs"] for r in summary["visits"] if r["ready"] and r["mode"]==m])
                                    for m in args.modes if any(r["ready"] and r["mode"]==m for r in summary["visits"])}
                (args.out/"results.json").write_text(json.dumps(summary,indent=2),encoding="utf8")
                print({k:v for k,v in row.items() if k!="entries"},flush=True)
        b.close()
    if not all(r["ready"] for r in summary["visits"]):
        raise SystemExit(1)


if __name__=="__main__":
    main()
