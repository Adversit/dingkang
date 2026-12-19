"""Capture the in-game WebGL buffer without the HUD for the portfolio.
Run against the local app after a change to village composition or lighting.
"""
import argparse
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--base',default='http://127.0.0.1:5173')
base=parser.parse_args().base.rstrip('/')
assets=Path(__file__).resolve().parents[1] / 'public/assets/portfolio'
assets.mkdir(exist_ok=True)
doc="""<!doctype html><meta charset="UTF-8">
<style>body{margin:0}canvas{display:block;width:100vw;height:100vh}</style>
<script type="importmap">{"imports":{"three":"/apps/yourwar-battle-forge/assets/vendor/three.module.js"}}</script>
<canvas></canvas>"""
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',args=['--no-proxy-server','--enable-unsafe-swiftshader'])
    page=browser.new_page(viewport={'width':1360,'height':850},device_scale_factor=1)
    page.route('**/portfolio-capture.html',lambda r:r.fulfill(status=200,content_type='text/html',body=doc))
    page.goto(base+'/apps/xilizhuang-koutou/portfolio-capture.html')
    page.evaluate("""async()=>{
      const {newFair}=await import('./fair/rules.mjs');
      const {openValley}=await import('./fair/explore.mjs');
      const progress=newFair(),canvas=document.querySelector('canvas');
      const view=await openValley(canvas,progress);
      window.capture=(night)=>{
        progress.night=night;
        view.move('village','look',true);
        view.draw({progress,dt:0,reduced:true,beat:-1});
        return canvas.toDataURL('image/webp',.93);
      };
    }""")
    for time in ['day','night']:
        encoded=page.evaluate('v=>window.capture(v)',time=='night')
        assert encoded.startswith('data:image/webp;base64,')
        image=base64.b64decode(encoded.split(',')[1])
        assert len(image)>20000
        (assets/('hometown-'+time+'.webp')).write_bytes(image)
        print(time,len(image))
    browser.close()
