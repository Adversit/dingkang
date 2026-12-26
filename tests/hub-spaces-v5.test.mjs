import test from 'node:test';
import assert from 'node:assert/strict';
import {modules,hubSpaces,lanternGame,tideDemo,bloomDemo,astraDemo,porcelainDemo,musicBoxDemo} from '../lib/hub/catalog.ts';
import {launchpadEntries, matchesAction, requestedMapPlace} from '../lib/hub/launchpad.ts';
import {routeSection,sectionSearch,spaceFor,initialArtworkSearch,porcelainReturn} from '../lib/hub/space-navigation.ts';
import {moduleNavigationAction} from '../lib/hub/module-navigation.ts';
import {recommend} from '../lib/hub/recommend.ts';
import {buildHubUrl} from '../lib/hub/theme.ts';

test('each active app occurs once across spaces while historical aliases stay resolvable',()=>{
  const ids=hubSpaces.flatMap(({id})=>launchpadEntries(modules,id,'',[]).entries.map(m=>m.id));
  assert.equal(new Set(ids).size,11);
  assert.equal(ids.length,11);
  assert.deepEqual(launchpadEntries(modules,'personal','',[]).entries.map(m=>m.name),['晚灯']);
  assert.equal(launchpadEntries(modules,'portfolio','',[]).entries.length,5);
  assert.deepEqual(launchpadEntries(modules,'play','',[]).entries.map(m=>m.name).sort(),
    ['星海三章','灯塔邮航','星屿大营救','西李庄到口头集','吉大校园漫游'].sort());
  assert.equal(modules.filter(m=>m.archived).length,7);
});
test('module, space, demo, theme and secondary views keep their own URL state',()=>{
  for(const section of ['personal','portfolio','play','lantern','tide','bloom','astra','porcelain','music-box','data','favorites','all']){
    const url=new URL(buildHubUrl(null,'classic',sectionSearch(section,'?foo=ok&demo=old&view=data&app=old&style=gone')), 'https://site.test');
    const q=url.searchParams;
    assert.equal(routeSection(q.get('space'),q.get('demo'),q.get('view')),section);
    assert.equal(q.has('app'),false);assert.equal(q.get('style'),'classic');assert.equal(q.get('foo'),'ok');
    if(section!=='all')assert.equal(q.get('space'),spaceFor(section));
  }
  for(const demo of [tideDemo,lanternGame,bloomDemo,astraDemo,porcelainDemo,musicBoxDemo])assert.equal('/?'+sectionSearch(demo.id,''),demo.path);
  assert.equal(new URLSearchParams(sectionSearch('astra','?lens=2.a.7')).get('lens'),'2.a.7');
  const cloth='?demo=astra&lens=2.a.7&indigo=20347';
  assert.equal(new URLSearchParams(sectionSearch('astra',cloth)).get('indigo'),'20347');
  for(const dest of ['all','play','lantern','tide','bloom','personal']){
    const next=new URLSearchParams(sectionSearch(dest,cloth));
    assert.equal(next.has('lens'),false);
    assert.equal(next.has('indigo'),false);
  }
  const clay=sectionSearch('porcelain',cloth+'&shape=pear&glaze=snow&beacon=c01');
  for(const [k,value] of [['shape','pear'],['glaze','snow'],['lens','2.a.7'],['beacon',null],['indigo',null]]){
    assert.equal(new URLSearchParams(clay).get(k),value);
  }
  for(const dest of ['play','all','lantern','tide','bloom','astra','show','personal']){
    const next=new URLSearchParams(sectionSearch(dest,clay));
    assert.equal(next.has('shape')||next.has('glaze'),false);
    assert.equal(next.has('lens'),dest==='astra');
  }
  assert.equal(routeSection('other','tide','data'),'all');
  assert.equal(routeSection('play','other','data'),'play');
});
test('tasks work with natural phrasing without a configured model',()=>{
  for (const [query,id] of [['查找文献','zhizheng-research'],['我想查论文','zhizheng-research'],['写个故事','novel-studio'],['记日记','wandeng-evening'],['我想去赶集','xilizhuang-koutou'],['想玩雾海来信','mistbound-letters'],['口袋游乐场','pocket-arcade-ten'],['我想学 Agent 架构','agent-architecture-journey']]){
    assert.deepEqual(launchpadEntries(modules,'all',query,[]).entries.map(m=>m.id),[id]);
  }
  for(const [action,q] of [['porcelain','我想做音乐瓷'],['porcelain','三维模型'],['astra','万花琴'],['astra','Persistent'],['astra','Skydive'],['astra','GPT-6.3 Astra'],['tide','我想看动画'],['bloom','我想看光蝶'],['lantern','灯港'],['personal','今天的计划']])assert.ok(matchesAction(action,q));
  for(const removed of ['我想玩跑酷','云阙三国','逐风奇旅','修仙','月下问仙录','YourWar','飞越云环']){
    assert.deepEqual(launchpadEntries(modules,'all',removed,[]).entries,[]);
  }
  assert.equal(launchpadEntries(modules,'favorites','查论文',[]).entries.length,0);
});
test('the agent lab can return from the active document without extra navigation privileges',()=>{
  const moduleId='agent-architecture-journey',origin='https://example.test',source={};
  const action=type=>({source,origin,data:{type,moduleId}});
  assert.equal(moduleNavigationAction(action('hub:return'),source,origin,moduleId),'hub:return');
  assert.equal(moduleNavigationAction(action('hub:open-menu'),source,origin,moduleId),null);
  assert.equal(moduleNavigationAction(action('hub:return'),{},origin,moduleId),null);
});
test('optional model sees only the entered task and public directory and can only recommend active IDs',async()=>{
  const config={OPENAI_API_KEY:'fixture',OPENAI_MODEL:'fixture-model'};
  const run=async answer=>recommend('我想读论文',modules,config,async(url,init)=>{
    assert.equal(url.protocol,'https:');
    assert.equal(init.redirect,'error');
    const body=JSON.parse(init.body);
    assert.equal(body.messages[1].content,'我想读论文');
    assert.doesNotMatch(body.messages[0].content,/roommate-housekeeper|cloudrush-runner|yunque-sanguo|userId|favorites/);
    return Response.json({choices:[{message:{content:answer}}]});
  });
  assert.equal((await run('zhizheng-research')).moduleId,'zhizheng-research');
  for(const answer of ['roommate-housekeeper','yunque-sanguo',null,'https://example.com/','hub:return'])assert.equal((await run(answer)).status,422);
  assert.equal((await recommend('查询',modules,{})).status,503);
  assert.equal((await recommend('查询',modules,{...config,OPENAI_BASE_URL:'http://example.test'})).status,503);
});

test('the initial artwork query keeps duplicate and empty fields for recipe validation',()=>{
  const q=new URLSearchParams(initialArtworkSearch({
    demo:'porcelain',shape:['pear','plum'],glaze:'',lens:'a&b',indigo:'18911',private:'unrelated',
  }));
  assert.deepEqual([...q.keys()].sort(),['glaze','indigo','lens','shape','shape']);
  assert.deepEqual(q.getAll('shape'),['pear','plum']);
  assert.equal(q.get('glaze'),'');
  assert.equal(q.get('lens'),'a&b');
  assert.equal(q.get('indigo'),'18911');
  assert.equal(initialArtworkSearch({app:'xilizhuang-koutou',map:'town'}),'');
});

test('the vessel returns only to a specific gallery, never a supplied destination URL',()=>{
  for(const via of ['portfolio','show']){
    const first=initialArtworkSearch({demo:'porcelain',lens:'eight',via});
    assert.equal(porcelainReturn(first),via);
    const path=sectionSearch('porcelain',first);
    assert.equal(porcelainReturn(path),via);
    for(const dest of ['all','personal','astra','portfolio','show','play']){
      const next=new URLSearchParams(sectionSearch(dest,path));
      assert.equal(next.has('via'),false);
      assert.equal(porcelainReturn(next.toString()),'play');
    }
  }
  for(const search of ['','via=','via=Show','via=show&via=show','via=portfolio&via=','via=https://example.com','via=//other','via=personal']){
    assert.equal(porcelainReturn(search),'play');
  }
  assert.equal(porcelainReturn(initialArtworkSearch({demo:'porcelain',via:['portfolio','show']})),'play');
  assert.equal(porcelainReturn(initialArtworkSearch({demo:'astra',via:'show'})),'play');
});

test('use visitor language to open a local output or a specific geographical view',()=>{
  for(const [request,id] of [
    ['导出带插画的信笺','wandeng-evening'],['制作离线选编','zhiliu-radar'],
    ['我想给原文加批注','zhizheng-research'],['摘录一份资料','zhizheng-research'],
    ['看西里庄村子的布局','xilizhuang-koutou'],['下载 KML','xilizhuang-koutou'],
    ['骑车赶集','xilizhuang-koutou'],['Google Maps','xilizhuang-koutou'],['谷歌地图','xilizhuang-koutou'],
    ['谷歌地球','xilizhuang-koutou'],['Google Map','xilizhuang-koutou'],
  ])assert.deepEqual(launchpadEntries(modules,'all',request,[]).entries.map(item=>item.id),[id]);
});

test('route requests have a bounded map destination and ordinary play keeps its entrance',()=>{
  for(const [q,dest] of [
    ['全程沙盘','sandbox'],['西李庄到口头镇的三维沙盘','sandbox'],['沿路飞览','flight'],['西里庄飞览','flight'],
    ['村口台球','pool'],['口头纸牌','cards'],['山径闯关','ridge'],['石兽守关','guardian'],
    ['蓝印对花','indigo'],['颗粒度对齐','indigo'],['山谷合奏','echo'],['枣舟过河','ferry'],['投壶','touhu'],['灯下投壶','touhu'],
    ['纸鸢同行','kite'],['双人放风筝','kite'],['我要看西里庄村子的布局','village'], ['西李庄村街巷','village'],
    ['我想看口头镇的地图','town'], ['口头真的布局','town'], ['口头水库航拍','lake'],
    ['从西李庄到口头镇的路线','route'], ['西里庄到口头镇','route'], ['下载 KML','route'],
    ['Google Maps','route'],['谷歌地图','route'],['谷歌地球 西里庄','village'],['Google Map 口头镇','town'],['骑车赶集','ride'],['骑行从西里庄到口头镇','ride'],['Google Earth','route'], ['我想去赶集',null], ['西李庄到口头集',null], ['口头镇',null], ['', null],
  ])assert.equal(requestedMapPlace(q),dest);
});

test('music box keeps the public melody while editing and drops other workshop settings',()=>{
  const tune='1.0.57.43.92.02354213';
  const same=new URLSearchParams(sectionSearch('music-box','?demo=porcelain&lens='+tune+'&via=show&glaze=jade&shape=bowl&indigo=4&beacon=c01&work=astra'));
  assert.equal(routeSection(same.get('space'),same.get('demo')),'music-box');
  assert.deepEqual(Object.fromEntries(same),{space:'play',demo:'music-box',lens:tune});
  assert.equal(new URLSearchParams(sectionSearch('play',same.toString())).has('lens'),false);
  assert.deepEqual(new URLSearchParams(initialArtworkSearch({lens:['',tune],demo:'music-box',via:'show'})).getAll('lens'),['',tune]);
  assert.equal(initialArtworkSearch({demo:'music-box',via:'show'}),'');
  for(const q of ['试试手摇八音盒','音乐盒','孔带','打孔纸谱','Music Box','music-box'])assert.ok(matchesAction('music-box',q),q);
  assert.equal(matchesAction('music-box','听风铃'),false);
});

test('a studio recipe is available on entry, leaves play with the visitor',()=>{
  const draft=initialArtworkSearch({space:'play',film:'showcase',image:'unrelated',title:'private'});
  assert.equal(draft,'film=showcase');
  assert.equal(initialArtworkSearch({space:'portfolio',film:'showcase'}),'');
  assert.deepEqual(new URLSearchParams(initialArtworkSearch({space:'play',film:['orbit','harbor']})).getAll('film'),['orbit','harbor']);
  const route=sectionSearch('play',draft);
  assert.equal(new URLSearchParams(route).get('film'),'showcase');
  for(const next of ['portfolio','show','personal','all','porcelain','astra','data']){
    assert.equal(new URLSearchParams(sectionSearch(next,route)).has('film'),false);
  }
});
