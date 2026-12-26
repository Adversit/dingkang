"""Serial Chrome measurements of the real, anonymous flight iframe. No account or server writes."""
import argparse
from collections import Counter
from datetime import datetime, timezone
from hashlib import sha256
import json
from math import atan2, ceil, cos, degrees, sin
from pathlib import Path
from statistics import mean
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright

URL = '/?app=xilizhuang-koutou&map=flight'
SIZES = {390: 844, 1440: 900}
# Operate on the corridor canvas exclusively. Count instanced submissions and shadow passes.
# No synchronous GL finish/readback. Do not keep removed WebGL contexts alive.
MEASURE = r"""
(() => {
  if(!location.pathname.includes('/apps/xilizhuang-koutou/'))return;
  const out=window.perfFlight={frames:[],contexts:[],visibility:[],origin:performance.timeOrigin};
  const now=()=>performance.now();
  document.addEventListener('visibilitychange',()=>out.visibility.push([now(),document.visibilityState]));
  const original=HTMLCanvasElement.prototype.getContext, raf=window.requestAnimationFrame;
  const seen=new WeakSet();
  let active, calls=0, triangles=0, shadow=0, yaw=null, pitch=null;
  HTMLCanvasElement.prototype.getContext=function(type,...options){
    const gl=original.call(this,type,...options);
    if(!gl || type!=='webgl2' || !this.classList.contains('cr-land') || seen.has(gl))return gl;
    seen.add(gl);
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    const rec={start:now(),device:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'unknown',
      samples:gl.getParameter(gl.SAMPLES),id:out.contexts.length,created:{},deleted:{},frames:0};
    out.contexts.push(rec);
    this.addEventListener('webglcontextlost',()=>{rec.lost=now();rec.framesAtLoss=rec.frames;});
    for(const kind of ['Texture','Buffer','Program','VertexArray','Framebuffer','Renderbuffer']){
      for(const action of ['create','delete']){
        const name=action+kind, raw=gl[name], counts=action==='create'?rec.created:rec.deleted;
        gl[name]=function(...args){
          const value=raw.apply(this,args);
          if(action==='create'?value:args[0])counts[kind]=(counts[kind]||0)+1;
          return value;
        };
      }
    }
    let off=false;
    const bind=gl.bindFramebuffer;
    gl.bindFramebuffer=function(target,fbo){
      if(target!==gl.READ_FRAMEBUFFER)off=!!fbo;
      return bind.call(this,target,fbo);
    };
    const views=new WeakSet(),getLoc=gl.getUniformLocation,matrix=gl.uniformMatrix4fv;
    gl.getUniformLocation=function(program,name){
      const loc=getLoc.call(this,program,name);
      if(loc && name==='viewMatrix')views.add(loc);
      return loc;
    };
    gl.uniformMatrix4fv=function(loc,transpose,v,...rest){
      if(!off && views.has(loc) && v[6]>.001) {
        yaw=Math.atan2(v[2],v[10]);
        pitch=Math.asin(Math.min(1,v[6]));
      }
      return matrix.call(this,loc,transpose,v,...rest);
    };
    for(const name of ['drawElements','drawArrays','drawElementsInstanced','drawArraysInstanced']){
      const orig=gl[name],index=name.includes('Elements')?1:2;
      gl[name]=function(...args){
        if(!calls){active=rec;rec.width=this.drawingBufferWidth;rec.height=this.drawingBufferHeight;}
        calls++;
        if(args[0]===gl.TRIANGLES){
          const n=args[index]*(name.endsWith('Instanced')?args.at(-1):1)/3;
          triangles+=n;
          if(off)shadow+=n;
        }
        return orig.apply(this,args);
      };
    }
    return gl;
  };
  window.requestAnimationFrame=function(callback){
    return raf.call(window,function(ts){
      calls=triangles=shadow=0;
      const start=now(),result=callback.call(this,ts);
      if(calls){
        const t=now(),table=document.querySelector('.cr-table');
        const mode=table?.dataset.mode,slider=table?.querySelector('input[type=range]');
        const running=table?.querySelector('[data-cr=toggle]')?.getAttribute('aria-pressed')==='true';
        const m=Number(slider?.value);
        active.frames++;
        if(!active.first){
          const context=active;
          context.first=t;
          raf.call(window,()=>context.next=now());
        }
        out.frames.push({start,ts,cpu:t-start,m,calls,triangles,shadow,mode,running,
            w:active.width,h:active.height,ctx:active.id,yaw,pitch});
      }
      return result;
    });
  };
})();
"""


def utc():
    return datetime.now(timezone.utc).isoformat(timespec='milliseconds')


def save(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding='utf-8')


def percentile(values, pct):
    return round(sorted(values)[max(0,ceil(len(values)*pct)-1)], 3)


def stats(values):
    if not values:
        return None
    return dict(n=len(values), mean=round(mean(values), 3), p50=percentile(values, .5),
                p95=percentile(values, .95), p99=percentile(values, .99), peak=round(max(values), 3))


def describe(rows, warmup=2000):
    if not rows:
        return dict(frames=0)
    elapsed=rows[-1]['start']-rows[0]['start']
    gaps=[b['start']-a['start'] for a,b in zip(rows,rows[1:])]
    # Drop at least two seconds of shader/texture warm-up from the steady-state timing.
    stable=[(a,b) for a,b in zip(rows,rows[1:]) if a['running'] and b['running']
            and a['start']-rows[0]['start']>=warmup]
    dt=[b['start']-a['start'] for a,b in stable]
    turns=[]
    for a,b in stable:
        if a['yaw'] is None or b['yaw'] is None:
            continue
        da=b['yaw']-a['yaw']
        turns.append([round(abs(degrees(atan2(sin(da),cos(da)))),4),
                      round(abs(degrees(b['pitch']-a['pitch'])),4), b['m'], round(b['start']-a['start'],1)])
    result=dict(frames=len(rows),start=rows[0]['m'],end=rows[-1]['m'],seconds=round(elapsed/1000,3),
                initial=stats(gaps[:20]),all=stats(gaps),steady=stats(dt),cpu=stats([a['cpu'] for a,_ in stable]),
                pixels=Counter(f"{a['w']}x{a['h']}" for a,_ in stable),
                calls=stats([a['calls'] for a,_ in stable]),triangles=stats([a['triangles'] for a,_ in stable]),
                shadow=stats([a['shadow'] for a,_ in stable if a['shadow']]),
                largestGaps=sorted([[round(b['start']-a['start'],2),a['m'],a['triangles']] for a,b in stable],reverse=True)[:6],
                turns=sorted(turns,reverse=True)[:5],pitch=sorted(turns,key=lambda p:p[1],reverse=True)[:5])
    if dt:
        result.update(fps=round(1000/mean(dt),2),over100pct=round(sum(t>100 for t in dt)*100/len(dt),2))
        result['smooth']=result['steady']['p50']<=33.4 and result['steady']['p95']<=50 and result['over100pct']<=1
    return result


# Diagnostic-only response substitutions. Each intervention is scoped to one
# subresource and must match one exact source fragment; production files are unchanged.
TRIALS = {
    'no-shadow':('scene.mjs','renderer.shadowMap.enabled=true;','renderer.shadowMap.enabled=false;'),
    'no-msaa':('scene.mjs',"getContext('webgl2',{antialias:true","getContext('webgl2',{antialias:false"),
    'fewer-pixels':('scene.mjs','mobile?530000:1110000','mobile?230000:500000'),
    'no-trees':('relief.mjs','scene.add(forest);','scene.add(forest);forest.visible=false;'),
    'no-village':('relief.mjs','horizon.base.visible=village.visible=air;',
                  'horizon.base.visible=air;village.visible=false;'),
    'no-buildings':('relief.mjs','scene.add(houses);','scene.add(houses);houses.visible=false;'),
    'no-landmarks':('scene.mjs','airborne:airborne&&!high','airborne:false'),
    'no-sky':('scene.mjs','dome.visible=airborne;','dome.visible=false;'),
    'cheap-ground':('relief.mjs','horizon=land(world,cover,groundAt,1080);',
                    'horizon=land(world,cover,groundAt,1080);horizon.base.material.onBeforeCompile=()=>{};'),
    'no-ground':('relief.mjs','horizon.base.visible=village.visible=air;',
                 'horizon.base.visible=false;village.visible=air;'),
    'no-ink':('main.mjs','pins=paint(lens,result);','pins=[];'),
    'no-streets':('relief.mjs','scene.add(table.base,rim,streets);',
                  'scene.add(table.base,rim,streets);streets.visible=false;'),
}
# First-render markers on the diagnostic path. Avoid any timer or scene
# alteration in the default pass.
PROFILE = {
    'scene.mjs': ['const mobile=', 'relief=makeRelief(', 'wings=makeKites();',
                  'ribbon=wayfinding(', 'landmarks=makeLandmarks(', 'const vector=',
                  'const rig=airCamera(', 'relief.frame(', 'landmarks.frame(',
                  'renderer.render(scene,camera);', 'if(game)wings.draw('],
    'relief.mjs':['const table=land(', 'const houses=createBuildings(', 'const forest=orchard(',
                  'scene.add(forest);', 'horizon=land(', 'village=makeVillage(', 'scene.add(horizon.base,village);'],
}


def substitute(case,name,body,rec):
    if case in TRIALS:
        target,before,after=TRIALS[case]
        if name==target:
            text=body.decode('utf8')
            if text.count(before)!=1:
                rec['issues'].append('Source mismatch: '+target+' '+case)
                return body
            rec['trial']=case
            return text.replace(before,after).encode()
    if case=='profile' and name in PROFILE:
        text=body.decode('utf8')
        for before in PROFILE[name]:
            if text.count(before)!=1:
                rec['issues'].append('Profile mismatch: '+name+' '+before)
                continue
            marker='if(!window.perfFlight.frames.length)(window.perfFlight.marks??=[]).push(['+json.dumps(name+':'+before)+',performance.now()]);'
            text=text.replace(before,marker+before)
        rec['trial']=case
        return text.encode()
    return body


def lifecycle(f,rec,page,dest,mobile):
    def press(control):
        element=f.locator('[data-cr="'+control+'"]')
        element.tap() if mobile else element.click()

    def settle():
        f.evaluate('() => new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok())))')

    def paused():
        settle()
        before=f.evaluate('perfFlight.frames.length')
        page.wait_for_timeout(580)
        assert before==f.evaluate('perfFlight.frames.length'), 'unexpected continuous motion'

    paused()
    assert f.locator('[data-cr=toggle]').get_attribute('aria-pressed')=='false'
    press('toggle')
    paused()
    rec['station']=f.evaluate('perfFlight.frames.at(-1).m')
    assert 0 < rec['station'] < 300
    for m in [82,1954,3396,5310]:
        f.locator('.cr-scrub input').evaluate('(e,m)=>{e.value=m;e.dispatchEvent(new Event("input",{bubbles:true}))}',m)
        settle()
        page.screenshot(path=dest/f'gate-{m}.png')
    rec['views']={}
    for view,control in [('dusk','light'),('high','level'),('high-day','light'),('table','sandbox')]:
        press(control)
        paused()
        state=f.evaluate("""() => {
            const table = document.querySelector('.cr-table'), frame = perfFlight.frames.at(-1);
            return {mode:table.dataset.mode, trees:Number(table.dataset.trees),
                    height:table.querySelector('[data-cr=level]').getAttribute('aria-pressed'),
                    evening:table.querySelector('[data-cr=light]').getAttribute('aria-pressed'),
                    calls:frame.calls, triangles:frame.triangles, cpu:frame.cpu};
        }""")
        rec['views'][view]=state
        assert state['trees']>0 and state['mode']==('sandbox' if view=='table' else 'flight')
        assert (state['height']=='true')==(view!='dusk')
        assert (state['evening']=='true')==(view in ('dusk','high'))
        page.screenshot(path=dest/(view+'.png'))
    press('flight')
    press('level')
    paused()
    f.evaluate("""() => {
        window.arcs=[];
        const proto=CanvasRenderingContext2D.prototype, old=proto.arc, clear=proto.clearRect;
        proto.arc=function(x,y,r,...args){
          if(r>8 && this.canvas.classList.contains('cr-ink'))arcs.push([x,y,r]);
          return old.call(this,x,y,r,...args);
        };
        proto.clearRect=function(...args){
          if(this.canvas.classList.contains('cr-ink'))arcs.length=0;
          return clear.apply(this,args);
        };
    }""")
    press('kite')
    press('duo')
    paused()
    rec['rings']=[]
    for n in range(20):
        settle()
        sample=f.evaluate("""() => {
          const box=selector=>document.querySelector(selector).getBoundingClientRect();
          const top=box('.cr-stage').top,left=box('.cr-stage').left;
          const live=box('.cr-live');
          const gap=Math.min(...arcs.map(([x,y,r])=>y+top-r-5))-live.bottom;
          const feedback=box('.cr-feedback');
          const hit=arcs.some(([x,y,r])=>Math.hypot(
            Math.max(0,feedback.left-left-x,x+left-feedback.right),
            Math.max(0,feedback.top-top-y,y+top-feedback.bottom))<r+5);
          return {gap,arcs:arcs.length,m:perfFlight.frames.at(-1).m,top,left,hit,
            feedback:document.querySelector('.cr-feedback').textContent,
            clearance:live.bottom,lower:box('.cr-strip').top,
            lane:document.querySelector('.cr-live span').textContent};
        }""")
        rec['rings'].append(sample)
        if n in [0,1,4,19]:
            page.screenshot(path=dest/f'pair-{n}.png')
        assert sample['arcs']>=4 and sample['gap']>=0
        press('toggle')
    # The finish is 205 metres beyond ring 20.
    press('toggle')
    paused()
    assert f.locator('.cr-result').is_visible()
    rec['stepsResult']=f.locator('.cr-result').inner_text()
    press('flight')
    page.emulate_media(reduced_motion='no-preference')
    settle()
    press('toggle')
    f.wait_for_function('perfFlight.frames.at(-1).running')
    page.wait_for_timeout(580)
    cdp=page.context.new_cdp_session(page)
    cdp.send('Page.setWebLifecycleState',{'state':'frozen'})
    page.wait_for_timeout(750)
    cdp.send('Page.setWebLifecycleState',{'state':'active'})
    settle()
    rec['visibility']=f.evaluate('perfFlight.visibility')
    rec['background']='Chrome lifecycle'
    if not any(e[1]=='hidden' for e in rec['visibility']):
        rec['background']='synthetic document.hidden'
        f.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});
            document.dispatchEvent(new Event('visibilitychange'))}""")
        paused()
        f.evaluate("""()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'))}""")
    else:
        hide=next(t for t,vis in rec['visibility'] if vis=='hidden')
        show=next(t for t,vis in rec['visibility'] if t>hide and vis=='visible')
        assert f.evaluate('([a,b])=>!perfFlight.frames.some(r=>r.start>a&&r.start<b)',[hide,show])
    paused()
    assert f.locator('[data-cr=toggle]').get_attribute('aria-pressed')=='false'
    for i in range(3):
        press('exit')
        f.locator('[data-fair=flight]').wait_for()
        f.wait_for_function('i=>!!perfFlight.contexts[i]?.lost',arg=i,timeout=6000)
        if i<2:
            f.locator('[data-fair=flight]').click()
            f.wait_for_function('i=>perfFlight.contexts[i]?.frames>3',arg=i+1)
    rec['detached']=f.evaluate('perfFlight.contexts.every(c=>c.lost&&c.frames===c.framesAtLoss)')
    assert rec['detached']


def measure(browser,args,device,width,case):
    mobile=width==390
    safe=case=='life'
    key=f'{device}-{width}-{case}'
    dest=args.out/key
    dest.mkdir(parents=True,exist_ok=True)
    rec=dict(start=utc(),concurrency=args.concurrency,chrome=browser.version,case=case,width=width,
             expected=device,issues=[],external=[],mockSession=0,hashes={},summaries={})
    ctx=browser.new_context(viewport={'width':width,'height':SIZES[width]},device_scale_factor=2 if mobile else 1,
                            is_mobile=mobile,has_touch=mobile,service_workers='block',permissions=[],
                            reduced_motion='reduce' if safe else 'no-preference')
    ctx.add_init_script(MEASURE)
    base=args.base.rstrip('/')
    def local(route):
        req=route.request
        url=urlsplit(req.url)
        path=url.path
        if req.url.startswith(('blob:','data:')):
            return route.continue_()
        if not req.url.startswith(base+'/'):
            rec['external'].append(url.hostname)
            return route.abort()
        if req.method!='GET':
            rec['issues'].append(req.method+' '+path)
            return route.abort()
        if path=='/api/hub/session':
            rec['mockSession']+=1
            return route.fulfill(json={'authenticated':False,'userId':None})
        if path.startswith('/api/'):
            return route.fulfill(status=401,json={'error':'guest'})
        if ('/corridor/' in path or path.endswith('/geo-grove.mjs')) and path.endswith('.mjs'):
            response=route.fetch()
            body=response.body()
            rec['hashes'][path.split('/')[-1]]=sha256(body).hexdigest()[:16]
            return route.fulfill(response=response,body=substitute(case,path.split('/')[-1],body,rec))
        route.continue_()
    ctx.route('**/*',local)
    page=ctx.new_page()
    page.set_default_timeout(24000)
    page.on('pageerror',lambda e:rec['issues'].append(str(e)[:220]))
    page.on('console',lambda m: rec['issues'].append(m.text[:240]) if m.type=='error' and 'WebGLProgram' in m.text else None)
    f=None
    print(utc(),key,'enter',flush=True)
    try:
        page.goto(base+URL,wait_until='domcontentloaded')
        rec['rootOrigin']=page.evaluate('performance.timeOrigin')
        f=page.locator('iframe[src*="xilizhuang-koutou"]').element_handle().content_frame()
        f.wait_for_function('window.perfFlight?.frames.length>0',polling=120)
        meta=f.evaluate('window.perfFlight.contexts[0]')
        gpu=meta['device']
        rec['gpu']=gpu
        rec['firstMs']=round(f.evaluate('window.perfFlight.origin')-rec['rootOrigin']+meta['first'],2)
        print(key,gpu,rec['firstMs'],'ms first',flush=True)
        assert gpu!='unknown' and (('SwiftShader' in gpu)==(device=='software')),gpu
        if case in TRIALS or case=='profile':
            assert rec.get('trial')==case,rec['issues']
        if case=='life':
            lifecycle(f,rec,page,dest,mobile)
        else:
            for mode in args.modes:
                if mode=='kite':
                    f.locator('[data-cr=kite]').click()
                    f.locator('[data-cr=duo]').click()
                stop='''arg=>{
                    const a=window.perfFlight.frames;
                    const first=a.find(r=>r.mode===arg.mode&&r.running),last=a.at(-1);
                    return first && last.mode===arg.mode && ((last.m>=5322 && !last.running)
                      || (arg.metres && last.m>=arg.metres)
                      || (arg.duration && last.start-first.start>=arg.duration*1000));
                }'''
                f.wait_for_function(stop,arg={'mode':mode,'duration':args.seconds,'metres':args.metres},
                                    polling=250,timeout=max(36000,args.timeout*1000))
                if args.seconds or args.metres:
                    f.locator('[data-cr=toggle]').evaluate('el=>{if(el.getAttribute("aria-pressed")==="true")el.click()}')
                report=f.evaluate('window.perfFlight')
                rows=[r for r in report['frames'] if r['mode']==mode]
                start=next(i for i,r in enumerate(rows) if r['running'])
                data=describe(rows[start:])
                rec['summaries'][mode]=data
                rec.setdefault('commonBand',{})[mode]=describe([r for r in rows if 180<=r['m']<560],0)
                save(dest/'samples.json',report)
                save(dest/'report.json',rec)
                print(utc(),key,mode,{k:data.get(k) for k in ['end','seconds','frames','steady','fps','cpu','triangles','over100pct']},flush=True)
                if mode=='kite' and not (args.seconds or args.metres):
                    rec['outcome']=f.locator('.cr-result').inner_text()
                    assert f.locator('.cr-result').is_visible()
                page.screenshot(path=dest/(mode+'.png'))
        assert not rec['issues'],rec['issues']
    except Exception as exc:
        rec['error']=str(exc)[:600]
        print('ERROR',rec['error'],rec['issues'],flush=True)
        if not page.is_closed():
            page.screenshot(path=dest/'error.png',timeout=8000)
        raise
    finally:
        if f and not f.is_detached():
            report=f.evaluate('window.perfFlight || null')
            if report:
                rec['contexts']=report['contexts']
                rec['marks']=report.get('marks',[])
                if report['contexts'] and report['contexts'][0].get('next'):
                    rec['nextMs']=round(report['origin']-rec['rootOrigin']+report['contexts'][0]['next'],2)
                save(dest/'samples.json',report)
        rec['end']=utc()
        save(dest/'report.json',rec)
        ctx.close()


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--base',default='http://127.0.0.1:49411')
    parser.add_argument('--out',type=Path,default=Path('outputs/v9/perf/main'))
    parser.add_argument('--concurrency',default='unknown')
    parser.add_argument('--devices',nargs='+',choices=['hardware','software'],default=['hardware'])
    parser.add_argument('--widths',nargs='+',type=int,choices=list(SIZES),default=list(SIZES))
    parser.add_argument('--modes',nargs='+',choices=['flight','kite'],default=['flight','kite'])
    parser.add_argument('--cases',nargs='+',choices=['main','life','profile',*TRIALS],default=['main'])
    parser.add_argument('--seconds',type=int,default=0,help='0 for complete 5322 m run')
    parser.add_argument('--metres',type=int,default=0,help='Stop after the selected distance, e.g. 600')
    parser.add_argument('--timeout',type=int,default=155)
    args=parser.parse_args()
    assert urlsplit(args.base).hostname in ('localhost','127.0.0.1')
    assert not (args.metres and args.seconds) and 0<=args.metres<5322 and args.seconds>=0
    with sync_playwright() as pw:
        for device in args.devices:
            launch=['--use-angle=swiftshader','--enable-unsafe-swiftshader'] if device=='software' else []
            browser=pw.chromium.launch(channel='chrome',headless=True,args=launch)
            try:
                for width in args.widths:
                    for case in args.cases:
                        measure(browser,args,device,width,case)
            finally:
                browser.close()


if __name__=='__main__':
    main()
