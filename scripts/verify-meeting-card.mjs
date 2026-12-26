// Two independent contexts. Synthetic dates and isolated clipboards. No external messages or account writes.
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import assert from 'node:assert/strict';

const pw=createRequire(import.meta.url)('playwright');
const [site='http://127.0.0.1:49411',folder='outputs/v9/meeting',...only]=process.argv.slice(2);
const {origin,hostname}=new URL(site);
assert.ok(['localhost','127.0.0.1'].includes(hostname)||origin==='https://dingkang.vercel.app');
const dir=resolve(folder);
await mkdir(dir,{recursive:true});
const report=[];
const matrix=[
  ['chromium','classic',1440,900,'Asia/Shanghai'],
  ['chromium','kinetic',390,844,'America/Los_Angeles'],
  ['webkit','cozy',320,680,'America/Los_Angeles'],
  ['firefox','night-harbor',1280,800,'Asia/Kolkata'],
  ['chromium','cozy',844,390,'Asia/Shanghai'],
  ['chromium','night-harbor',320,650,'Asia/Shanghai'],
];
const stamp=new Date('2027-01-04T01:07:00Z');
const button=(p,name)=>p.getByRole('button',{name,exact:true});
const copied=p=>p.evaluate(()=>window.copied);
const status=(p,text)=>p.getByRole('status').filter({hasText:text}).first().waitFor();

for(const [engine,theme,width,height,zone] of matrix) {
  if (only.length&&!only.includes(engine)&&!only.includes(String(width))&&!only.includes(theme)) continue;
  const b=await pw[engine].launch();
  const row={engine,theme,width,height,zone,version:b.version(),errors:[],blocked:[],passed:false};
  const name=s=>join(dir,engine+'-'+width+'-'+s);
  const touch=width<900;
  const hit=loc=>touch?loc.tap():loc.click();
  const shot=async(p,stem)=>{
    await p.evaluate(()=>document.fonts.ready);
    const overflow=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
    assert.ok(overflow<=1,'Page overflow '+overflow+' at '+stem);
    await p.screenshot({path:name(stem+'.jpg'),quality:92,animations:'disabled',scale:'css',fullPage:!stem.startsWith('sender')});
  };
  async function page(receiving) {
    const ctx=await b.newContext({viewport:{width,height},locale:'zh-CN',isMobile:touch,hasTouch:touch,
      timezoneId:receiving?zone:'Asia/Shanghai',reducedMotion:'reduce',acceptDownloads:true,serviceWorkers:'block'});
    await ctx.route('**/*',route=>{
      const req=route.request(), {pathname,origin:host}=new URL(req.url());
      if (host!==origin||!['GET','HEAD'].includes(req.method())||
        (pathname.startsWith('/api/')&&(receiving||/\/(calendar|state|files)\b/.test(pathname)))) {
        row.blocked.push([pathname,req.method()]);
        return route.abort();
      }
      return route.continue();
    });
    const p=await ctx.newPage();
    await p.addInitScript(()=>{
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{
        if (window.deny) throw new DOMException('Denied','NotAllowedError');
        window.copied=text;
      }}});
    });
    p.on('pageerror',err=>row.errors.push(err.message.slice(0,180)));
    p.setDefaultTimeout(19000);
    return p;
  }
  let sender,receiver;
  try {
    row.step='invite';
    sender=await page(false);
    await sender.goto(origin+'/?space=personal&style='+theme,{waitUntil:'domcontentloaded',timeout:50000});
    const cal=sender.locator('#workspace-calendar');
    const input=cal.locator('[data-calendar-quick-add]');
    await input.waitFor();
    await sender.locator('.hub-shell[data-theme="'+theme+'"]').waitFor();
    await input.evaluate(el=>el.ownerDocument.fonts.ready);
    await sender.clock.setFixedTime(stamp);
    await hit(button(cal,'今天'));
    await input.fill('今天 09:00–10:10 保密会议；明天 15:00–16:00 个人复诊');
    await cal.getByText(/已选 2 \/ 2 项/).first().waitFor();
    await hit(button(cal,'找空档'));
    const dlg=sender.getByRole('dialog',{name:'找空档'});
    const copyLink=button(dlg,'复制卡片链接');
    await copyLink.waitFor();
    await shot(sender,'sender');
    await hit(copyLink);
    await status(dlg,'已复制卡片链接');
    const url=await copied(sender);
    assert.equal(url,origin+'/meet#1-20270104-60-01015-10900-20900');
    assert.equal(new URL(url).search,'');
    async function savePicture(stem) {
      const [item]=await Promise.all([sender.waitForEvent('download'),hit(button(dlg,'保存邀请图'))]);
      assert.match(item.suggestedFilename(),/^会面邀请-\d{4}-\d\d-\d\d\.png$/);
      await item.saveAs(name(stem+'.png'));
      const png=await readFile(name(stem+'.png'));
      assert.equal(png.readUInt32BE(16),1080);
      assert.ok(png.length>50000);
      assert.ok(!png.includes('保密')&&!png.includes('复诊'));
      await status(dlg,'已生成邀请图');
    }
    row.step='poster';
    await savePicture('invitation');
    await hit(button(dlg,'复制邀请 · 3'));
    await status(dlg,'粘贴到聊天');
    assert.equal(await copied(sender),await dlg.getByLabel('邀请文字').inputValue());
    await hit(button(dlg,'清空选择'));
    assert.ok(await copyLink.isDisabled());
    await hit(button(dlg,'1月4日 14:00–15:00'));
    await sender.evaluate(()=>window.deny=true);
    await hit(copyLink);
    const field=dlg.getByLabel('卡片链接',{exact:true});
    await field.waitFor();
    assert.equal(await field.inputValue(),origin+'/meet#1-20270104-60-01400');
    assert.ok(await field.evaluate(el=>el.selectionStart===0&&el.selectionEnd===el.value.length));
    await shot(sender,'sender-denied');
    await savePicture('single');
    await hit(button(dlg,'换一组'));
    assert.equal(await field.count(),0);
    if (width===390||width===1440) {
      await hit(dlg.getByLabel('含周末'));
      const off=dlg.locator('button[aria-pressed=false]');
      assert.equal(await off.count(),11);
      for (let n=0;n<11;n++) await hit(off.first());
      assert.equal(await dlg.locator('button[aria-pressed=true]').count(),14);
      await savePicture('all');
      await dlg.getByRole('combobox',{name:'北京时间'}).selectOption('evening');
      await savePicture('night');
      await sender.evaluate(()=>{
        window.realBlob=HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob=callback=>callback(null);
      });
      await hit(button(dlg,'保存邀请图'));
      await status(dlg,'邀请图生成失败');
      assert.ok(await copyLink.isEnabled());
      await sender.evaluate(()=>{HTMLCanvasElement.prototype.toBlob=window.realBlob;});
      await savePicture('night');
    }
    await hit(button(dlg,'关闭找空档'));
    row.step='receive';
    receiver=await page(true);
    await receiver.clock.setFixedTime(stamp);
    await receiver.goto(url,{waitUntil:'domcontentloaded',timeout:49000});
    const choices=receiver.getByRole('radio');
    await choices.first().waitFor();
    assert.equal(await choices.count(),4);
    assert.ok(await choices.first().isChecked());
    assert.equal(await receiver.locator('.feedback-entry').count(),0);
    const text=await receiver.locator('main').innerText();
    assert.doesNotMatch(text,/保密|复诊|会议室|owner|账号/);
    if (zone==='Asia/Shanghai') assert.doesNotMatch(text,/当地/);
    if (zone==='America/Los_Angeles') assert.match(text,/1月3日 18:15–19:15/);
    if (zone==='Asia/Kolkata') assert.match(text,/07:45–08:45/);
    await shot(receiver,'first');
    if (touch) await hit(choices.nth(1));
    else {
      await receiver.keyboard.press('Tab');
      assert.ok(await choices.first().evaluate(el=>el===document.activeElement));
      await receiver.keyboard.press('ArrowDown');
    }
    assert.ok(await choices.nth(1).isChecked());
    await shot(receiver,'second');
    await hit(button(receiver,'复制回复'));
    await status(receiver,'已复制');
    const message=await copied(receiver);
    assert.match(message,/2027年1月5日 周二 09:00–10:00（北京时间）/);
    row.step='save';
    const [download]=await Promise.all([receiver.waitForEvent('download'),hit(button(receiver,'下载日历'))]);
    await download.saveAs(name('event.ics'));
    const data=await readFile(name('event.ics'),'utf8');
    assert.equal(data.match(/BEGIN:VEVENT/g)?.length,1);
    assert.match(data,/DTSTART:20270105T010000Z\r\nDTEND:20270105T020000Z\r\nSUMMARY:待确认会面/);
    assert.doesNotMatch(data,/保密|复诊|owner|账号|ATTENDEE|ORGANIZER/);
    row.step='fallback';
    await receiver.evaluate(()=>window.deny=true);
    await hit(choices.nth(2));
    await hit(button(receiver,'复制回复'));
    const field2=receiver.getByLabel('回复内容');
    await field2.waitFor();
    assert.match(await field2.inputValue(),/2027年1月6日/);
    assert.ok(await field2.evaluate(el=>el.selectionStart===0&&el.selectionEnd===el.value.length));
    assert.equal(await copied(receiver),message);
    await shot(receiver,'manual');
    await hit(choices.last());
    assert.equal(await field2.count(),0);
    assert.equal(await button(receiver,'下载日历').count(),0);
    await receiver.evaluate(()=>window.deny=false);
    await hit(button(receiver,'复制另约回复'));
    await status(receiver,'已复制');
    assert.match(await copied(receiver),/再找个时间/);
    row.step='history';
    await receiver.evaluate(()=>location.hash='1-20270104-60-01015-11400-21930');
    await receiver.getByText('19:30–20:30',{exact:true}).waitFor();
    await hit(choices.nth(1));
    await shot(receiver,'afternoon');
    await hit(choices.nth(2));
    await shot(receiver,'night');
    await receiver.evaluate(()=>location.hash='1-20270231-30-10910');
    await receiver.getByRole('heading',{name:'邀请链接不完整'}).waitFor();
    assert.equal(await choices.count(),0);
    await receiver.goBack({waitUntil:'commit'});
    await choices.first().waitFor();
    assert.ok(await choices.first().isChecked());
    row.step='long';
    const week='1-20261229-60-'+Array.from({length:7},(_,i)=>i+'1015-'+i+'1400').join('-');
    await receiver.evaluate(x=>location.hash=x,week);
    await receiver.getByText(/共 14 段/).first().waitFor();
    assert.equal(await choices.count(),15);
    assert.ok(await choices.nth(12).isChecked());
    assert.ok(await choices.nth(12).evaluate(el=>{
      const list=el.closest('label').parentElement.getBoundingClientRect();
      const box=el.getBoundingClientRect();
      return box.top>=list.top&&box.bottom<=list.bottom;
    }));
    await shot(receiver,'long');
    row.step='expired';
    await receiver.evaluate(()=>location.hash='1-20270103-60-00900');
    await receiver.getByRole('heading',{name:'再约个时间吧'}).waitFor();
    assert.ok(await choices.first().isDisabled());
    assert.equal(await button(receiver,'下载日历').count(),0);
    await shot(receiver,'past');
    assert.deepEqual(row.blocked,[]);
    assert.deepEqual(row.errors,[]);
    row.passed=true;
    row.step='done';
  } catch(e) {
    row.failure=e.stack?.slice(0,590);
    await (receiver||sender)?.screenshot({path:name('failure.jpg'),timeout:5000}).catch(()=>{});
  } finally {
    report.push(row);
    console.log(JSON.stringify(row));
    await writeFile(join(dir,'report.json'),JSON.stringify(report,null,2));
    await b.close();
  }
}
assert.ok(report.length&&report.every(row=>row.passed));
