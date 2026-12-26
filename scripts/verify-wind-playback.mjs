import {createRequire} from 'node:module';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const pw=createRequire(import.meta.url)('playwright');
const [base='http://127.0.0.1:49411',dir='outputs/v9/wind-playback',...browsers]=process.argv.slice(2);
assert.ok(['https://dingkang.vercel.app','http://127.0.0.1:49411','http://127.0.0.1:49412'].includes(base));
await fs.mkdir(dir,{recursive:true});
const results=[];
for (const engine of ['webkit','firefox','chromium','silent','native']){
  if(browsers.length&&!browsers.includes(engine))continue;
  const b=await pw[['silent','native'].includes(engine)?'chromium':engine].launch();
  const touch=engine!=='firefox',blocked=engine==='silent';
  const p=await b.newPage({viewport:touch?{width:390,height:844}:{width:1366,height:768},locale:'zh-CN',acceptDownloads:true,hasTouch:touch,isMobile:touch,reducedMotion:'reduce'});
  p.setDefaultTimeout(22000);
  const row={engine,version:b.version(),step:'open',errors:[],passed:false};
  const shot=name=>p.screenshot({path:dir+'/'+engine+'-'+name+'.jpg',quality:90});
  p.on('pageerror',e=>row.errors.push(e.message.slice(0,110)));
  await p.addInitScript(({blocked,native})=>{
    window.sources=[];window.mediaIssues=[];
    if(native)Object.defineProperty(window,'AudioContext',{value:undefined});
    if(typeof AudioContext==='undefined'){
      const play=HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play=async function(){
        try{await play.call(this);}catch(e){
          window.mediaIssues.push({name:e.name,error:this.error?.code,detail:this.error?.message,feature:this.canPlayType('audio/wav')});
          throw e;
        }
        window.sources.push([Math.round(this.duration*48000),'running']);
      };
      return;
    }
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...a){
      window.sources.push([this.buffer.length,this.context.state]);
      return start.apply(this,a);
    };
    if(blocked)Object.defineProperty(window,'AudioContext',{value:class{constructor(){throw Error('blocked')}}});
  },{blocked,native:engine==='native'});
  const hit=o=>touch?o.tap():o.click();
  try{
    await p.goto(base+'/?app=xilizhuang-koutou&map=kite',{waitUntil:'domcontentloaded',timeout:43000});
    const root=p.frameLocator('iframe[data-module=xilizhuang-koutou]');
    const table=root.locator('.cr-table');
    const trigger=root.locator('[data-cr=sample-song]');
    await hit(trigger);
    const dlg=root.locator('.cr-wind[open]');
    await dlg.waitFor();
    row.step='play';
    const button=k=>dlg.locator('[data-wind="'+k+'"]');
    await dlg.getByText('保存短片',{exact:true}).waitFor();
    // On Windows, WebKit reports that WAV is supported but play() can reject it.
    if(blocked||engine==='native'||await table.evaluate(el=>typeof el.ownerDocument.defaultView.AudioContext==='undefined')){
      await dlg.getByText('暂停',{exact:true}).or(dlg.getByText(/无法播放声音/)).first().waitFor({timeout:5000});
    }
    row.message=await dlg.locator('.wind-message').innerText();
    row.encoder=await button('movie').isEnabled();
    row.api=await table.evaluate(el=>typeof el.ownerDocument.defaultView.AudioContext);
    row.mediaIssues=await table.evaluate(el=>el.ownerDocument.defaultView.mediaIssues);
    const noDecoder=engine==='webkit'&&row.api==='undefined'&&row.mediaIssues.some(x=>x.name==='NotSupportedError');
    if(!blocked&&!noDecoder){
      if(await button('play').textContent()==='播放')await hit(button('play'));
      await dlg.getByText('暂停',{exact:true}).waitFor({timeout:4900});
      await p.waitForTimeout(390);
      await hit(button('play'));
      await dlg.getByText('继续',{exact:true}).waitFor();
      await hit(button('play'));
      await dlg.getByText('暂停',{exact:true}).waitFor();
      await p.waitForTimeout(220);
      assert.ok((await dlg.locator('progress').evaluate(el=>el.value))>.36);
    }else assert.match(row.message,/无法播放声音，可以保存配乐/);
    await hit(dlg.locator('[data-voice="1"]'));
    const target=dlg.locator('[data-note="19"]');
    await hit(target);
    assert.equal(await target.getAttribute('data-changed'),'true');
    await shot('edit');
    row.step='save';
    const [file]=await Promise.all([p.waitForEvent('download'),hit(button('wav'))]);
    const dest=dir+'/'+engine+'-song.wav';
    await file.saveAs(dest);
    const data=await fs.readFile(dest);
    assert.equal(data.length,768044);
    assert.equal(data.toString('ascii',8,12),'WAVE');
    assert.equal(data.readUInt32LE(24),48000);
    row.sources=await table.evaluate(el=>el.ownerDocument.defaultView.sources);
    if(!blocked&&!noDecoder)assert.ok(row.sources.some(a=>a[0]===384000&&a[1]==='running'));
    else assert.deepEqual(row.sources,[]);
    await hit(button('restore'));
    await hit(button('close'));
    await dlg.waitFor({state:'detached'});
    assert.equal(await trigger.isVisible(),true);
    assert.deepEqual(row.errors,[]);
    row.passed=true;
    row.step='done';
  }catch(e){
    row.endMessage=await p.frameLocator('iframe[data-module=xilizhuang-koutou]').locator('.wind-message').innerText({timeout:1200}).catch(()=>null);
    row.failure=e.message.slice(0,350);
    await shot('failure').catch(()=>{});
  }finally{
    console.log(JSON.stringify(row));
    results.push(row);
    await fs.writeFile(dir+'/browsers.json',JSON.stringify(results,null,2));
    await b.close();
  }
}
assert.ok(results.length&&results.every(r=>r.passed));
