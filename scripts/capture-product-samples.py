"""Capture the public examples and social card. No personal files or account data."""
from pathlib import Path
from argparse import ArgumentParser

from playwright.sync_api import sync_playwright

parser=ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:5173')
base=parser.parse_args().base.rstrip('/')
out=Path(__file__).resolve().parents[1]/'public/assets/portfolio'
out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--no-proxy-server'])
    page=browser.new_page(viewport={'width':1110,'height':850},device_scale_factor=1,reduced_motion='reduce')
    samples={}
    page.on('pageerror',lambda e:print('pageerror',str(e)[:300]))
    for work in ['research','agent']:
        page.goto(base+'/?space=portfolio&view=show&style=classic&work='+work,wait_until='domcontentloaded')
        sample=page.locator('[data-work-preview="'+work+'"]')
        sample.wait_for(timeout=24000)
        page.evaluate('document.fonts.ready')
        page.wait_for_timeout(700)
        print(page.url, sample.bounding_box(), flush=True)
        samples[work]=sample.screenshot(caret='initial')
        print(work,len(samples[work]))
        assert len(samples[work])>6000
    page.set_viewport_size({'width':1200,'height':630})
    page.goto(base+'/?space=portfolio&view=show&style=classic&work=astra',wait_until='domcontentloaded')
    canvas=page.locator('[data-work-preview=astra] canvas[data-ready=true]')
    canvas.wait_for(timeout=24000)
    canvas.evaluate('''async canvas=>{
        const card=document.createElement('article');
        card.setAttribute('data-social-card','');
        card.style.cssText='isolation:isolate;position:fixed;inset:0;z-index:9999;overflow:hidden;'+
          'color:#fbf8ee;background:radial-gradient(ellipse at 78% 42%, #16424a, #07191f 64%,#051217);'+
          'font-family:Microsoft YaHei, PingFang SC, sans-serif';
        card.innerHTML=`<div style="position:absolute;left:74px;top:82px;display:flex;gap:7px;align-items:center;height:50px">
          ${[1,3,4,6,5,3,2,4].map(v=>'<i style="background:#b2eedf;width:6px;border-radius:4px;height:'+v*8+'px"></i>').join('')}
          </div>
          <div style="position:absolute;left:68px;top:227px;font-weight:700;font-size:83px;letter-spacing:2px">丁康的作品</div>
          <div style="position:absolute;left:74px;top:376px;font-size:30px;color:#c6dbd7;letter-spacing:2px">交互设计　·　AI　·　三维世界</div>
          <div style="position:absolute;left:74px;bottom:74px;font-size:23px;font-weight:500;color:#93c3bb;letter-spacing:1px">dingkang.vercel.app</div>
          <div style="position:absolute;left:571px;top:-32px;width:694px;aspect-ratio:1;border-radius:50%;border:1px solid #98e0d85e;outline:1px solid #98e0d82b;outline-offset:19px"></div>`;
        const pic=document.createElement('img');
        pic.style.cssText='position:absolute;left:593px;top:-10px;width:650px;height:650px;max-width:none;border-radius:50%';
        pic.src=canvas.toDataURL();
        card.append(pic);
        document.body.append(card);
        await pic.decode();
        await document.fonts.ready;
    }''')
    samples['share']=page.locator('[data-social-card]').screenshot(caret='initial')
    assert len(samples['share'])>100000
    for work,screen in samples.items():
        (out/(work+'.png')).write_bytes(screen)
    browser.close()
