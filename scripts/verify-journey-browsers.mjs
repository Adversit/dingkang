// Local dev dependency: Playwright, with its matching WebKit and Firefox builds installed.
// node scripts/verify-journey-browsers.mjs https://dingkang.vercel.app outputs/v9/browser-check
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';

const pw=createRequire(import.meta.url)('playwright');
const [site='http://127.0.0.1:49411',out='outputs/v9/browser-local',...only]=process.argv.slice(2);
const {origin,hostname}=new URL(site);
assert.ok(['localhost','127.0.0.1'].includes(hostname)||origin==='https://dingkang.vercel.app');
const directory=resolve(out);
await mkdir(directory,{recursive:true});
const results=[];
async function screenshot(page,key){
  await page.screenshot({path:join(directory,key+'.jpg'),quality:91,timeout:12000});
}

async function capture(page,control,key) {
  const [download]=await Promise.all([page.waitForEvent('download',{timeout:30000}),control.click()]);
  const file=join(directory,key+'.png');
  await download.saveAs(file);
  const bytes=await readFile(file);
  assert.equal(bytes.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  const width=bytes.readUInt32BE(16),height=bytes.readUInt32BE(20);
  assert.ok(Math.min(width,height)>480 && bytes.length>4096);
  return [width,height,bytes.length];
}

async function travel(page,result){
  await page.goto(origin+'/?app=xilizhuang-koutou&map=sandbox',{waitUntil:'domcontentloaded'});
  const game=page.frameLocator('iframe[data-module=xilizhuang-koutou]');
  const table=game.locator('.cr-table');
  const key=name=>table.locator('[data-cr="'+name+'"]').first();
  const at=async mode=>{
    await game.locator('.cr-table[data-mode="'+mode+'"] .cr-busy[hidden]').waitFor({state:'attached',timeout:60000});
    await page.waitForURL(url=>url.searchParams.get('map')===mode);
  };
  const tap=async button=>{
    if(result.touch)await button.tap();
    else await button.click();
  };
  result.step='sand';
  await at('sandbox');
  result.webgl=await table.locator('.cr-land').isVisible();
  assert.equal(await table.locator('select option').count(),20);
  if(result.webgl){
    assert.equal(await table.getAttribute('data-houses'),'2846');
    assert.equal(await table.getAttribute('data-trees'),'15685');
  }else assert.match(await table.locator('.cr-alert').textContent(),/平面/);
  await screenshot(page,result.name+'-map');
  for(const k of ['in','turn','out','reset','next','flight'])await tap(key(k));
  await at('flight');
  result.step='flight';
  await tap(key('toggle'));
  assert.equal(await table.locator('select').inputValue(),'1');
  const slider=table.locator('input[type=range]');
  await slider.press('End');
  assert.equal(await slider.inputValue(),'5322');
  await slider.press('Home');
  assert.equal(await slider.inputValue(),'0');
  if(result.touch){
    const rect=await slider.boundingBox();
    await slider.tap({position:{x:rect.width*.5,y:rect.height*.5}});
    assert.ok(Math.abs(Number(await slider.inputValue())-2661)<80);
  }
  assert.equal(await key('toggle').getAttribute('aria-pressed'),'false');
  if(result.webgl){
    await tap(key('light'));
    await key('photo').click();
    const album=table.locator('.cr-album[open]');
    result.photo=await capture(page,album.locator('a[download]'),result.name+'-photo');
    await tap(album.locator('[data-cr=close]'));
  }
  await screenshot(page,result.name+'-flight');
  if(result.webgl){
    result.step='viewfinder';
    const atMetre=await slider.inputValue();
    await tap(key('hunt'));
    const snap=id=>table.locator('[data-snap="'+id+'"]');
    for(const [id,move] of [['swallow','right'],['carp','left'],['deer','right']]){
      const current=table.locator('.cr-hunt[data-sight="'+id+'"]');
      await current.waitFor();
      assert.equal(await current.getAttribute('data-focus'),'waiting');
      await tap(snap(move));await tap(snap(move));
      await table.locator('.cr-hunt[data-focus="ready"]').waitFor();
      await screenshot(page,result.name+'-'+id);
      await tap(snap('shutter'));
    }
    const print=table.locator('.cr-album[open]');
    result.triptych=await capture(page,print.locator('a[download]'),result.name+'-triptych');
    assert.deepEqual(result.triptych.slice(0,2),[1080,1980]);
    await tap(print.locator('[data-cr=close]'));
    await tap(snap('leave'));
    assert.equal(await slider.inputValue(),atMetre);
  }else assert.ok(await key('hunt').isHidden());
  result.step='duo';
  await tap(key('kite'));
  await at('kite');
  await tap(key('duo'));
  await tap(table.locator('[data-pilot="0"] [data-lane="0"]'));
  await tap(table.locator('[data-pilot="1"] [data-lane="0"]'));
  await tap(key('toggle'));
  assert.match(await table.locator('.cr-live b').textContent(),/100.*1\/20/);
  await screenshot(page,result.name+'-duo');
  result.step='games';
  await tap(key('sandbox'));
  await at('sandbox');
  await tap(key('games'));
  const list=table.locator('.cr-games[open]');
  assert.equal(await list.locator('.cr-list [data-visit]').count(),7);
  assert.equal(await list.locator('[data-visit]').count(),8);
  assert.equal(await list.locator('.cr-night[data-visit=touhu]').isVisible(),true);
  const previous=await list.locator('.cr-awards span').innerText();
  assert.equal(previous,'0 / 8 枚印');
  result.step='touhu';
  await tap(list.locator('[data-visit=touhu]'));
  const court=game.locator('.xt-touhu');
  await game.locator('.xt-touhu[data-renderer]').waitFor();
  result.court=await court.getAttribute('data-renderer');
  assert.ok(['flat','three'].includes(result.court));
  for(const [turn,bowl] of ['lotus','plum'].entries()){
    await tap(court.locator('[data-bowl='+bowl+']'));
    await game.locator('.xt-touhu[data-phase=ready][data-turn="'+(turn+1)+'"]').waitFor();
  }
  for(let i=0;i<5;i++)await tap(court.locator('[data-action=east]'));
  await tap(court.locator('[data-action=cast]'));
  await court.locator('.th-result h2').waitFor();
  assert.equal(await court.locator('.th-result h2').innerText(),'三灯齐明');
  await screenshot(page,result.name+'-touhu');
  await tap(court.locator('[data-action=return]'));
  await at('sandbox');
  const card=table.locator('.cr-album[open]');
  await card.locator('a[download]').waitFor();
  await tap(card.locator('[data-cr=close]'));
  await tap(key('games'));
  assert.equal(await list.locator('.cr-night span').innerText(),'已点灯');
  assert.equal(await list.locator('.cr-awards span').innerText(),previous);
  result.step='indigo';
  await tap(list.locator('[data-visit=indigo]'));
  const stop=game.locator('[data-action=hint]');
  await tap(stop);
  await screenshot(page,result.name+'-indigo');
  await tap(game.locator('[data-action=exit]'));
  await at('sandbox');
}

async function studio(page,result){
  result.step='motion';
  await page.goto(origin+'/?space=play#motion-studio',{waitUntil:'domcontentloaded'});
  const studio=page.locator('#motion-studio');
  await studio.locator('canvas').waitFor();
  await studio.getByLabel('片名',{exact:true}).fill('太行手记');
  const frame=studio.getByRole('button',{name:'静帧',exact:true});
  result.frame=await capture(page,frame,result.name+'-frame');
  await studio.scrollIntoViewIfNeeded();
  assert.ok(await studio.evaluate(el=>el.scrollWidth<=el.clientWidth+2));
  await screenshot(page,result.name+'-studio');
}

async function run(browser,engine,width,exercise){
  const touch=width<600,name=engine+'-'+width+'-'+exercise.name;
  const row={name,touch,version:browser.version(),step:'session',issues:[],passed:false};
  const context=await browser.newContext({
    viewport:{width,height:touch?844:900},locale:'zh-CN',hasTouch:touch,isMobile:touch&&engine!=='firefox',
    deviceScaleFactor:touch?2:1,reducedMotion:'reduce',serviceWorkers:'block',acceptDownloads:true
  });
  const page=await context.newPage();
  page.setDefaultTimeout(30000);
  page.on('pageerror',error=>row.issues.push(error.message.slice(0,180)));
  page.on('response',r=>{
    if(r.url().startsWith(origin+'/apps/')&&r.status()>=400)row.issues.push([r.status(),new URL(r.url()).pathname]);
  });
  try{
    const session=await context.request.get(origin+'/api/hub/session',{maxRedirects:0});
    assert.equal(session.status(),200);
    const {authenticated,userId}=await session.json();
    assert.ok(authenticated===false&&userId===null,'Expected a guest');
    await exercise(page,row);
    assert.deepEqual(row.issues,[]);
    row.step='done';row.passed=true;
  } catch(err){
    row.error=String(err.message).slice(0,450);
    await screenshot(page,name+'-issue').catch(()=>{});
    process.exitCode=1;
  } finally {
    await context.close();
    results.push(row);
    await writeFile(join(directory,'results.json'),JSON.stringify(results,null,2)+'\n');
    console.log(JSON.stringify(row));
  }
}

for(const engine of ['webkit','firefox','chromium']){
  if(only.length&&!only.includes(engine))continue;
  const browser=await pw[engine].launch({headless:true});
  try {
    const width=engine==='firefox'?1440:390;
    for(const exercise of [travel,studio])await run(browser,engine,width,exercise);
  }finally{await browser.close();}
}
assert.ok(results.length,'Specify webkit, firefox or chromium');
