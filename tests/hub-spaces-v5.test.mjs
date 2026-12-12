import test from 'node:test';
import assert from 'node:assert/strict';
import {modules,hubSpaces,lanternGame,tideDemo,bloomDemo} from '../lib/hub/catalog.ts';
import {launchpadEntries, matchesAction} from '../lib/hub/launchpad.ts';
import {routeSection,sectionSearch,spaceFor} from '../lib/hub/space-navigation.ts';
import {moduleNavigationAction} from '../lib/hub/module-navigation.ts';
import {recommend} from '../lib/hub/recommend.ts';
import {buildHubUrl} from '../lib/hub/theme.ts';

test('each active app occurs once across spaces while historical aliases stay resolvable',()=>{
  const ids=hubSpaces.flatMap(({id})=>launchpadEntries(modules,id,'',[]).entries.map(m=>m.id));
  assert.equal(new Set(ids).size,15);
  assert.equal(ids.length,15);
  assert.deepEqual(launchpadEntries(modules,'personal','',[]).entries.map(m=>m.name),['晚灯']);
  assert.equal(launchpadEntries(modules,'portfolio','',[]).entries.length,5);
  assert.equal(launchpadEntries(modules,'play','',[]).entries.length,9);
  assert.equal(modules.filter(m=>m.archived).length,3);
});
test('module, space, demo, theme and secondary views keep their own URL state',()=>{
  for(const section of ['personal','portfolio','play','lantern','tide','bloom','data','favorites','all']){
    const url=new URL(buildHubUrl(null,'classic',sectionSearch(section,'?foo=ok&demo=old&view=data&app=old&style=gone')), 'https://site.test');
    const q=url.searchParams;
    assert.equal(routeSection(q.get('space'),q.get('demo'),q.get('view')),section);
    assert.equal(q.has('app'),false);assert.equal(q.get('style'),'classic');assert.equal(q.get('foo'),'ok');
    if(section!=='all')assert.equal(q.get('space'),spaceFor(section));
  }
  for(const demo of [tideDemo,lanternGame,bloomDemo])assert.equal('/?'+sectionSearch(demo.id,''),demo.path);
  assert.equal(routeSection('other','tide','data'),'all');
  assert.equal(routeSection('play','other','data'),'play');
});
test('tasks work with natural phrasing without a configured model',()=>{
  for (const [query,id] of [['查找文献','zhizheng-research'],['我想查论文','zhizheng-research'],['写个故事','novel-studio'],['记日记','wandeng-evening'],['我想玩跑酷','cloudrush-runner'],['我想学 Agent 架构','agent-architecture-journey']]){
    assert.deepEqual(launchpadEntries(modules,'all',query,[]).entries.map(m=>m.id),[id]);
  }
  for(const [action,q] of [['tide','我想看动画'],['bloom','我想看光蝶'],['lantern','灯港'],['personal','今天的计划']])assert.ok(matchesAction(action,q));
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
    assert.doesNotMatch(body.messages[0].content,/roommate-housekeeper|userId|favorites/);
    return Response.json({choices:[{message:{content:answer}}]});
  });
  assert.equal((await run('zhizheng-research')).moduleId,'zhizheng-research');
  for(const answer of ['roommate-housekeeper',null,'https://example.com/','hub:return'])assert.equal((await run(answer)).status,422);
  assert.equal((await recommend('查询',modules,{})).status,503);
  assert.equal((await recommend('查询',modules,{...config,OPENAI_BASE_URL:'http://example.test'})).status,503);
});
