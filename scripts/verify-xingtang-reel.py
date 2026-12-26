from playwright.sync_api import sync_playwright,expect
from pathlib import Path
import json,sys,re
base=sys.argv[1]
assert base in ('http://127.0.0.1:49412','http://127.0.0.1:49411','https://dingkang.vercel.app')
assert re.fullmatch('[A-Za-z0-9_-]+',sys.argv[2])
target=Path('outputs/v9')/sys.argv[2]
target.mkdir(exist_ok=True)
result=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(channel='chrome',args=['--no-proxy-server'])
 for w,h in [(390,844),(1440,900),(320,568),(844,390)]:
  touch=w<1000
  c=browser.new_context(viewport={'width':w,'height':h},locale='zh-CN',is_mobile=touch,has_touch=touch,accept_downloads=True)
  page=c.new_page()
  errors=[]
  page.on('pageerror',lambda e: errors.append(str(e)))
  page.set_default_timeout(15000)
  hit=lambda l:l.tap() if touch else l.click()
  req=page.goto(base+'/samples/xingtang.html',wait_until='domcontentloaded')
  assert req.status==200
  video=page.locator('video')
  expect(video).to_have_js_property('duration',24,timeout=20000)
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
  page.screenshot(path=target/f'{w}-start.jpg',quality=87)
  tabs=page.locator('nav button')
  dest=[]
  for i,key in enumerate(['map=kite','shanli.html','map=sandbox']):
   if i==0:hit(page.locator('#play'))
   elif touch:hit(tabs.nth(i))
   else:tabs.nth(i-1).focus();page.keyboard.press('ArrowRight')
   for attempt in range(120):
    if video.evaluate('(el,t)=>el.currentTime>t+.05 && el.currentTime<t+7.99 && !el.muted && !el.paused',8*i):break
    page.wait_for_timeout(100)
   else:raise AssertionError(video.evaluate('el=>[el.currentTime,el.paused,el.error?.message]'))
   expect(tabs.nth(i)).to_have_attribute('aria-pressed','true')
   links=page.locator('.actions a').evaluate_all('els=>els.map(e=>e.href)')
   assert links[0].endswith(key) and links[1].endswith(['map=flight','film=gift#motion-studio','map=touhu'][i]),links
   dest.append(links)
  if w==390:
   with page.expect_download(timeout=35000) as saved:hit(page.locator('a[download]').first)
   assert saved.value.path().read_bytes()==Path('public/samples/xingtang.mp4').read_bytes()
   assert page.locator('video').evaluate("v=>v.paused")
  assert not errors,errors
  print(w,dest,flush=True)
  result.append([w,dest])
  c.close()
 browser.close()
(target/'verified.json').write_text(json.dumps(result,indent=2),encoding='utf8')
