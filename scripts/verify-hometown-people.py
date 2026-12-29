"""Frame cadence of main view by measuring actual main-pass draw calls, without screenshots during sampling."""
from argparse import ArgumentParser
from pathlib import Path
import json, statistics
from hometown_checks import enter_fair
from playwright.sync_api import sync_playwright, expect

PROBE = """()=>{
const gl=document.querySelector('[data-three]').getContext('webgl2');
const info=gl.getExtension('WEBGL_debug_renderer_info');
const renderer=info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL);
const frameTimes=[],display=[];
let n=0;
const method=gl.clear;
gl.clear=function(...args){
  if(!gl.getParameter(gl.FRAMEBUFFER_BINDING))frameTimes.push(performance.now());
  return method.apply(this,args);
};
return new Promise(resolve=>{
  const start=performance.now();
  function step(t){
    display.push(t);
    if(t-start<4300){requestAnimationFrame(step);return;}
    gl.clear=method;
    const foot=document.querySelector('.walker');
    resolve({renderer,frameTimes,display,canvas:[gl.canvas.width,gl.canvas.height],
      point:foot && [foot.cx.baseVal.value,foot.cy.baseVal.value]});
  }
  requestAnimationFrame(step);
})
}"""

def measure(points):
    gaps=[b-a for a,b in zip(points,points[1:])]
    assert len(gaps)>=3,len(gaps)
    return dict(frames=len(points),meanFPS=round(1000/statistics.mean(gaps),2),
        p50=round(statistics.median(gaps),2),p95=round(sorted(gaps)[int(.95*(len(gaps)-1))],2))

def run(browser,base,width,out):
    ctx=browser.new_context(viewport=dict(width=width,height=900 if width>=1000 else 844),
        has_touch=width<500,is_mobile=width<500,reduced_motion='no-preference')
    page=ctx.new_page()
    page.set_default_timeout(30000)
    errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    human=[]
    page.on('request',lambda req:human.append(req.url.split('/')[-1]) if '/models/character-' in req.url else None)
    page.goto(base+'/?app=xilizhuang-koutou&style=cozy',wait_until='domcontentloaded')
    expect(page.locator('.hub-game-bar')).to_have_attribute('aria-busy','false',timeout=45000)
    app=page.locator('iframe[src*="xilizhuang-koutou"]').element_handle().content_frame()
    enter_fair(app)
    expect(app.locator('.fair-wait')).to_be_hidden(timeout=50000)
    expect(app.locator('#hometown')).to_have_attribute('data-view','three')
    page.wait_for_timeout(2200)
    result={'browser':browser.version,'width':width,'models':human}
    for mode in ['idle','walk']:
        if mode=='walk':
            app.locator('.fair-walk').click()
            expect(app.locator('#hometown')).to_have_attribute('data-mode','walk')
            app.locator('.fair-dock [data-place=market]').click()
        data=app.evaluate(PROBE)
        (out/f'{width}-{mode}.json').write_text(json.dumps(data),encoding='utf8')
        result[mode]={'canvas':data['canvas'],'frames':measure(data['frameTimes']),'display':measure(data['display']),'point':data['point']}
        result['renderer']=data['renderer']
        page.screenshot(path=out/f'{width}-{mode}.jpg',quality=93,caret='initial')
    assert not errors,errors
    print(json.dumps(result),flush=True)
    (out/f'{width}-summary.json').write_text(json.dumps(result,indent=2),encoding='utf8')
    ctx.close()

if __name__=='__main__':
    p=ArgumentParser()
    p.add_argument('--base',default='http://127.0.0.1:5173')
    p.add_argument('--widths',type=int,nargs='+',default=[390,1440])
    p.add_argument('--out',type=Path,required=True)
    p.add_argument('--software',action='store_true',help='Require ANGLE SwiftShader for this run')
    args=p.parse_args()
    args.out.mkdir(exist_ok=True,parents=True)
    with sync_playwright() as pi:
        flags=['--enable-unsafe-swiftshader','--no-proxy-server']
        if args.software:flags.append('--use-angle=swiftshader')
        browser=pi.chromium.launch(channel='chrome',args=flags)
        for w in args.widths:
            run(browser,args.base.rstrip('/'),w,args.out)
            if args.software:
                result=json.loads((args.out/f'{w}-summary.json').read_text('utf8'))
                assert 'SwiftShader' in result['renderer'],result['renderer']
        browser.close()
