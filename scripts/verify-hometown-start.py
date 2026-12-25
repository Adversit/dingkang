"""Measure visible work, cold input and interrupted scene setup in clean guest sessions."""
import argparse
import json
from pathlib import Path
import runpy
from statistics import median

from playwright.sync_api import expect, sync_playwright

api = runpy.run_path(Path(__file__).with_name('verify-hometown-ride.py'))
MEASURE = """(() => {
  const runs = window.runs = {tasks:[], stages:[], views:[], taps:[], audio:[]};
  const ms = () => Math.round(performance.now());
  const A = window.AudioContext;
  window.AudioContext = class extends A {
    constructor(...args){
      const start=ms();super(...args);runs.audio.push(ms()-start);
    }
  };
  new PerformanceObserver(list=>{
    for(const task of list.getEntries())runs.tasks.push([Math.round(task.startTime),Math.round(task.duration)]);
  }).observe({type:'longtask',buffered:true});
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-ride]');
    if(b)runs.taps.push([b.dataset.ride,ms()]);
  },true);
  document.addEventListener('DOMContentLoaded',()=>{
    const el=document.getElementById('ride');
    new MutationObserver(()=>{
      runs.views.push([ms(),el.dataset.view,el.dataset.state]);
    }).observe(el,{attributes:true,attributeFilter:['data-view','data-state']});
    let text='';
    function observe(){
      const status=el.querySelector('.ride-loading:not([hidden]) span');
      if(status&&text!==status.textContent){
        text=status.textContent;
        runs.stages.push([ms(),text]);
      }
      if(!el.dataset.state)requestAnimationFrame(observe);
    }
    requestAnimationFrame(observe);
  });
})();"""


def trial(pw, base, case, out):
    browser = pw.chromium.launch(channel='chrome', args=['--no-proxy-server', '--enable-unsafe-swiftshader'])
    page = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True)
    page.add_init_script(MEASURE)
    page.set_default_timeout(11000)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.route('**/api/hub/session*', lambda r: r.fulfill(json={'authenticated': False, 'userId': None}))
    waiting = []
    if case == 'held':
        page.route('**/ride/scene.mjs*', lambda r: waiting.append(r), times=1)
    if case == 'interrupted':
        # Interrupt when a real preparation stage is visible, without pausing the GL thread.
        page.add_init_script("""document.addEventListener('DOMContentLoaded',()=>{
          const go=()=>{
            if(runs.stages.length>=2 || runs.views.some(v=>v[2])){
              document.querySelector('[data-ride=exit]').click();
            }else requestAnimationFrame(go);
          };requestAnimationFrame(go);
        })""")
    try:
        page.goto(base + api['PATH'], wait_until='domcontentloaded')
        root = page.locator('#ride')
        if case in ('held', 'interrupted'):
            if case == 'held':
                expect(root.locator('.ride-loading span')).to_be_visible()
                page.screenshot(path=out/'loading.png')
                api['act'](page, 'exit', True)
                assert len(waiting) == 1
            expect(root).to_be_hidden()
            town = page.locator('#hometown')
            expect(town).to_be_visible()
            stages = page.evaluate('runs.stages')
            assert case == 'held' or len(stages) >= 2, stages
            if waiting:
                waiting.pop().continue_()
            town.locator('[data-fair=ride]').tap()
        root = api['rendered'](page, 'three', 'auto')
        if case == 'audio':
            api['act'](page, 'audio', True)
            expect(root.locator('[data-ride=audio]')).to_have_attribute('aria-pressed', 'true')
        api['choose'](page, 0, True)
        expect(root).to_have_attribute('data-state', 'riding')
        api['act'](page, 'skip', True)
        expect(root).to_have_attribute('data-collected', '1')
        page.wait_for_timeout(450)
        assert page.locator('.ride-view').count() == 1
        expect(root).to_have_attribute('data-view', 'three')
        data = page.evaluate('runs')
        ready = next(t for t, view, state in data['views'] if view == 'three' and state == 'choose')
        data['ready'] = ready
        data['longest'] = max((dt for t, dt in data['tasks'] if t < ready), default=0)
        assert len(data['audio']) == int(case == 'audio')
        assert not errors, errors
        if case != 'held':
            assert len(data['stages']) >= 2, data
        return data
    except Exception:
        page.screenshot(path=out/(case+'-failed.png'))
        raise
    finally:
        browser.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('base')
    parser.add_argument('out', type=Path)
    parser.add_argument('--repeat', type=int, default=3)
    args = parser.parse_args()
    args.out.mkdir(exist_ok=True, parents=True)
    samples = []
    with sync_playwright() as pw:
        for i, name in enumerate(['held', 'interrupted'] + ['cold', 'audio'] * args.repeat):
            data = trial(pw, args.base.rstrip('/'), name, args.out)
            (args.out/f'{i}-{name}.json').write_text(json.dumps(data, ensure_ascii=False, indent=2), 'utf8')
            if name in ('cold', 'audio'):
                samples.append(data)
            print(name, 'ready', data['ready'], 'longest', data['longest'], 'audio', data['audio'])
    if samples:
        print('Median ms', {key: median(d[key] for d in samples) for key in ('ready', 'longest')})


if __name__ == '__main__':
    main()
