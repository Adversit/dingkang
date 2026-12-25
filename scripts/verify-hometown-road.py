"""Play the full road in real time. Use only visible controls and the public HUD."""
from __future__ import annotations
import argparse
import json
from pathlib import Path
from time import perf_counter

from playwright.sync_api import sync_playwright

SAMPLES = [0, 30, 235, 700, 1080, 1157, 1166, 1236, 1640, 2180, 2650, 3070,
           3260, 3500, 3800, 4000, 4375, 4445, 4713, 4795, 4988, 5047, 5200, 5290]
MEASURE = """() => {
 const canvas=document.querySelector('.ride-view');
 const gl=canvas.getContext('webgl2');
 const gpu=gl.getExtension('WEBGL_debug_renderer_info');
 const points=[], gaps=[], stats={renderer:gpu ? gl.getParameter(gpu.UNMASKED_RENDERER_WEBGL) : 'WebGL2'};
 const state=document.querySelector('#ride').dataset;
 let prev=0;
 function frame(t) {
   if(prev && state.state!=='paused') points.push(t-prev);
   if(prev && t-prev>65)gaps.push({gap:t-prev,m:state.metres,stage:state.state});
   if(state.state!=='finish')requestAnimationFrame(frame);
   prev=t;
 }
 requestAnimationFrame(frame);
 window.histogram=()=>{
   points.sort((a,b)=>a-b);
   const dt=points.reduce((sum,n)=>sum+n,0);
   return {...stats, gaps, frames:points.length, dt:dt/1000, rate:points.length*1000/dt,
     'p50':points[Math.floor(points.length*.50)],'p95':points[Math.floor(points.length*.95)],
     'p99':points[Math.floor(points.length*.99)], 'max':points.at(-1), 'over100':points.filter(n=>n>100).length};
 };
}"""
READ=r"""root => {
 const controls=[...root.querySelectorAll('.ride-pair button')];
 const items=[...root.querySelectorAll('.ride-slots img')].map(x=>x.alt);
 const different=root.querySelector('.ride-wish span').textContent.includes('不同');
 const point=controls.findIndex(b=>!items.length||items.includes(b.innerText.trim().split(/\s+/)[0])!==different);
 return {...root.dataset,point};
}"""


def trial(page, out):
    root = page.locator('#ride')
    page.locator('#ride[data-view=three][data-state=choose]').wait_for(timeout=30000)
    page.evaluate(MEASURE)
    samples = iter(SAMPLES)
    mark = next(samples)
    progress = []
    page.locator('#ride [data-ride=audio]').click()
    page.locator('#ride [data-ride=audio][aria-pressed=true]').wait_for()
    begin = perf_counter()
    while perf_counter() - begin < 420:
        status = root.evaluate(READ)
        assert status['state'] != 'paused' and status['pace'] == 'auto', status
        assert status['view'] == 'three'
        m = int(status['metres'])
        if mark is not None and m >= mark:
            if 1300<m<4400:
                assert page.locator('.ride-where').text_content()=='S241'
            page.screenshot(path=out/f'{m:04d}.jpg', quality=90)
            mark = next(samples, None)
        if status['state'] == 'finish':
            report = page.evaluate('histogram()')
            report.update({'elapsed':round(perf_counter()-begin,3),'choices':progress,'result':status})
            (out/'times.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), 'utf-8')
            print(report,flush=True)
            assert status['collected'] == '12' and status['metres'] == '5322'
            assert status['score'] == '600' and len(progress) == 12
            page.screenshot(path=out/'finish.png')
            with page.expect_download() as download:
                page.locator('[data-ride=save]').click()
            download.value.save_as(out/'ticket.png')
            return
        if status['state'] == 'choose':
            side = status['point']
            assert side in (0,1)
            progress.append([round(perf_counter()-begin,2),m,side])
            print(progress[-1],flush=True)
            page.locator('.ride-pair button').nth(side).click()
        page.wait_for_timeout(115)
    raise TimeoutError('Full route exceeded seven minutes')


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('url',help='site origin')
    ap.add_argument('out',type=Path)
    ap.add_argument('--size',default='1080x750')
    args = ap.parse_args()
    args.out.mkdir(parents=True,exist_ok=True)
    w,h = map(int,args.size.split('x'))
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
        page = browser.new_page(viewport={'width':w,'height':h}, reduced_motion='no-preference')
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        page.on('console',lambda e:errors.append(e.text[:200]) if e.type=='error' else None)
        page.route('**/api/hub/session*', lambda r:r.fulfill(json={'authenticated':False,'userId':None}))
        page.goto(args.url.rstrip('/')+'/apps/xilizhuang-koutou/index.html?map=ride')
        try:
            trial(page, args.out)
            assert not errors, errors
        finally:
            print('errors',errors,flush=True)
            browser.close()
