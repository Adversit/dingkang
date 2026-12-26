// WebKit + Firefox + Chromium. The desktop and touch paths use actual controls.
import {createRequire} from 'node:module';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';

const pw=createRequire(import.meta.url)('playwright');
const [site='http://127.0.0.1:49411',dir='outputs/v9/sample-engines',...only]=process.argv.slice(2);
const target=resolve(dir);
await mkdir(target,{recursive:true});
const {origin,hostname}=new URL(site);
assert.ok(['localhost','127.0.0.1'].includes(hostname)||origin==='https://dingkang.vercel.app');
const results=[];

for(const engine of ['webkit','firefox','chromium']){
  if(only.length&&!only.includes(engine))continue;
  const browser=await pw[engine].launch({headless:true});
  const touch=engine!=='firefox';
  const ctx=await browser.newContext({locale:'zh-CN',viewport:touch?{width:390,height:844}:{width:1440,height:900},
    isMobile:touch,hasTouch:touch,acceptDownloads:true,reducedMotion:'reduce'});
  const row={engine,version:browser.version(),touch,passed:false,errors:[],requests:[]};
  const press=item=>touch?item.tap():item.click();
  const button=(ui,name)=>ui.getByRole('button',{name,exact:true});
  const name=stem=>join(target,engine+'-'+stem);
  let page;
  const observe=p=>{
    p.setDefaultTimeout(25000);
    p.on('pageerror',e=>row.errors.push(e.message.slice(0,140)));
  };
  const picture=stem=>page.screenshot({path:name(stem+'.jpg'),quality:93,scale:'css'});
  const save=async (ui,label,dest)=>{
    const [item]=await Promise.all([page.waitForEvent('download'),press(button(ui,label))]);
    await item.saveAs(name(dest));
    const data=await readFile(name(dest));
    assert.ok(data.length>12000);
    return data;
  };
  async function open(ui,key){
    await ui.locator('body[data-renderer]').waitFor();
    const kind=await ui.locator('body').getAttribute('data-renderer');
    row[key]=kind;
    assert.ok(['three','flat'].includes(kind));
    const bounds=await ui.locator('body').evaluate(b=>[b.scrollWidth-window.innerWidth,b.scrollHeight-window.innerHeight]);
    assert.ok(bounds.every(n=>n<=1),JSON.stringify(bounds));
    await press(button(ui,'合盖'));
    await ui.locator('#dial').evaluate(e=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(e.value))))).then(val=>assert.equal(val,'0'));
    await press(button(ui,kind==='three'?'拆解':'开盒'));
    await ui.locator('#dial').evaluate(e=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok(e.value))))).then(val=>assert.equal(val,kind==='three'?'200':'100'));
    if(kind==='three')await ui.locator('#turn').press('ArrowLeft');
    await picture(key);
  }
  try{
    page=await ctx.newPage();observe(page);
    row.step='public';
    await page.goto(origin+'/samples/shanli.html',{waitUntil:'domcontentloaded'});
    await open(page,'public');
    row.step='editor';
    const editor='/?space=play&film=gift#motion-studio';
    assert.equal(await page.locator('#studio').getAttribute('href'),'https://dingkang.vercel.app'+editor);
    if(origin==='https://dingkang.vercel.app')await press(page.locator('#studio'));
    else await page.goto(origin+editor,{waitUntil:'domcontentloaded'});
    const studio=page.locator('#motion-studio');
    await studio.getByLabel('产品名',{exact:true}).fill('太行山果');
    await press(button(studio,'互动样册'));
    const dialog=page.getByRole('dialog',{name:'互动样册',exact:true});
    const view=dialog.frameLocator('iframe');
    await open(view,'editor');
    assert.equal(await view.locator('h1').innerText(),'太行山果');
    await press(button(view,'丁香'));
    await button(dialog,'用此配色').waitFor();
    row.step='cutout';
    const png=await save(view,'保存透明图','detail.png');
    assert.equal(png.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
    row.transparent=[png.readUInt32BE(16),png.readUInt32BE(20)];
    assert.equal(Math.max(...row.transparent),1920);
    row.step='save';
    const html=await save(dialog,'下载样册','sample.html');
    row.bytes=html.length;
    assert.ok(html.includes('太行山果'));
    await press(button(dialog,'用此配色'));
    // A closed dialog already left the accessibility tree. Its close event
    // commits the color, then React removes the underlying element.
    await studio.locator('dialog[aria-label=互动样册]').waitFor({state:'detached'});
    assert.equal(await button(studio,'丁香').getAttribute('aria-pressed'),'true');
    await page.close();
    row.step='offline';
    // WebKit on Windows treats even file:// as unreachable with setOffline.
    if(engine==='webkit'){
      await ctx.route(/^https?:/,route=>route.abort('internetdisconnected'));
      row.network='abort all HTTP(S)';
    }else{
      await ctx.setOffline(true);
      row.network='offline';
    }
    page=await ctx.newPage();observe(page);
    page.on('request',r=>{if(/^https?:/.test(r.url()))row.requests.push(new URL(r.url()).pathname);});
    await page.goto(pathToFileURL(name('sample.html')).href,{waitUntil:'domcontentloaded'});
    await open(page,'offline');
    assert.equal(await page.locator('#ink').innerText(),'丁香');
    assert.equal(await page.locator('h1').innerText(),'太行山果');
    await press(button(page,'琥珀'));
    assert.equal(await page.locator('#ink').innerText(),'琥珀');
    assert.deepEqual(row.errors,[]);
    assert.deepEqual(row.requests,[]);
    row.passed=true;row.step='done';
  }catch(err){
    row.error=String(err.message).slice(0,400);
    if(page&&!page.isClosed())await picture('issue').catch(()=>{});
    process.exitCode=1;
  }finally{
    await ctx.close();await browser.close();
    results.push(row);
    await writeFile(join(target,'results.json'),JSON.stringify(results,null,2)+'\n');
    console.log(JSON.stringify(row));
  }
}
assert.ok(results.length,'Choose at least one browser');
