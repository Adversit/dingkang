import test from 'node:test';
import assert from 'node:assert/strict';
import {modules} from '../lib/hub/catalog.ts';
import {launchpadEntries, matchesAction, matchesPurpose, directoryResults} from '../lib/hub/launchpad.ts';
import {applyFrameAppearance,canOpenHubCommands} from '../components/hub-viewport.ts';

test('the landing directory groups registered games in one hall and keeps the other six active entries unique', () => {
  const home = launchpadEntries(modules, 'all', '  ', []);
  assert.equal(home.gameCount, 5);
  assert.ok(modules.some(entry => entry.id === 'xilizhuang-koutou' && entry.category === 'games'));
  assert.equal(home.showGameHall, true);
  assert.equal(home.entries.length, 6);
  assert.equal(new Set(home.entries.map(item => item.id)).size, 6);
  assert.ok(home.entries.every(item => !item.archived && item.category !== 'games'));
});

test('search includes game titles and registry IDs, favorites and categories scope the results', () => {
  assert.deepEqual(launchpadEntries(modules, 'all', ' 星屿 ', []).entries.map(item => item.id), ['starfall-creature-isles']);
  assert.deepEqual(launchpadEntries(modules, 'all', 'ZHIZHENG-', []).entries.map(item => item.id), ['zhizheng-research']);
  assert.equal(launchpadEntries(modules, 'all', '同住', []).entries.length, 0);
  assert.equal(launchpadEntries(modules, 'all', '大厅', []).showGameHall, true);
  assert.equal(launchpadEntries(modules, 'all', 'unmatched-keyword', []).showGameHall, false);
  assert.deepEqual(launchpadEntries(modules, 'favorites', '', ['yunque-sanguo','pocket-arcade-ten','roommate-housekeeper']).entries.map(item => item.id), ['pocket-arcade-ten']);
  assert.equal(launchpadEntries(modules, 'research', '星屿', []).entries.length, 0);
});

test('short round and original titles find the same module without a second favorite or archived hit', () => {
  const id = 'starfall-creature-isles';
  const round = {title:'星屿大营救',instruction:'让水珠沿着圆环滚动'};
  const index = {[id]:round,'roommate-housekeeper':round};
  const game = modules.find(entry => entry.id === id);
  for (const search of ['我想玩星宇 同行','星屿大营救','大营 救','水珠','沿着圆环']) {
    assert.ok(matchesPurpose(game, search, index), search);
    assert.deepEqual(launchpadEntries(modules, 'all', search, [],index).entries, [game]);
  }
  assert.equal(matchesPurpose(game,' ',index),false);
  assert.equal(matchesPurpose(game,'水珠'),false);
  assert.deepEqual(launchpadEntries(modules,'favorites','水珠',[],index).entries, []);
  assert.deepEqual(launchpadEntries(modules,'favorites','水珠',[id],index).entries, [game]);
  assert.deepEqual(launchpadEntries(modules,'personal','水珠',[],index).entries, []);
});

test('portal shortcuts recognize Windows, macOS and slash without stealing editing, composition or existing dialogs', () => {
  const closed = {querySelector: () => null}, dialog = {querySelector: () => ({})};
  for (const event of [{key:'/'},{key:'k',ctrlKey:true},{key:'k',metaKey:true}]) {
    assert.equal(canOpenHubCommands(event, closed), true);
    assert.equal(canOpenHubCommands({...event, isComposing:true}, closed), false);
    assert.equal(canOpenHubCommands({...event, repeat:true}, closed), false);
    assert.equal(canOpenHubCommands({...event, target:{closest:() => ({})}}, closed), false);
    assert.equal(canOpenHubCommands({...event, target:{isContentEditable:true}}, closed), false);
    assert.equal(canOpenHubCommands(event, dialog), false);
  }
  for (const event of [{key:'k'},{key:'/',ctrlKey:true},{key:'k',ctrlKey:true,shiftKey:true},{key:'k',altKey:true},{key:'/',defaultPrevented:true}])
    assert.equal(canOpenHubCommands(event, closed), false);
});

test('frame appearance waits for a live document root and hydrated React module, then follows theme changes without replacing its window', () => {
  const appearance={theme:'kinetic',motion:true}, view={};
  const root={dataset:{}}, doc={URL:'https://hub.test/m/example',location:{pathname:'/m/example'},documentElement:root};
  for(const frame of [null,{contentWindow:null,contentDocument:doc},{contentWindow:view,contentDocument:null},
    {contentWindow:view,contentDocument:{...doc,documentElement:null}},{contentWindow:view,contentDocument:{...doc,URL:'about:blank'}},
    {contentWindow:view,contentDocument:doc}])applyFrameAppearance(frame,appearance);
  assert.deepEqual(root.dataset,{});
  root.dataset.hubPresentationReady='true';
  const frame={contentWindow:view,contentDocument:doc};
  applyFrameAppearance(frame,appearance);
  assert.deepEqual(root.dataset,{hubPresentationReady:'true',hubEmbedded:'true',hubMotion:'on',hubTheme:'kinetic'});
  applyFrameAppearance(frame,{theme:'classic',motion:false});
  assert.equal(root.dataset.hubTheme,'classic');assert.equal(root.dataset.hubMotion,'off');assert.equal(frame.contentWindow,view);
  const staticRoot={dataset:{}};
  applyFrameAppearance({contentWindow:view,contentDocument:{...doc,location:{pathname:'/apps/game/index.html'},documentElement:staticRoot}},appearance);
  assert.deepEqual(staticRoot.dataset,{hubEmbedded:'true',hubMotion:'on',hubTheme:'kinetic'});
});


test('作品可通过交付物或口述的乡镇名直接找到',()=>{
  for(const [query,section] of [
    ['想做张请柬','bloom'],['邀请函','bloom'],['活动开场','tide'],['片头分镜','tide'],['用照片演奏','astra']
  ]){
    const hits=['tide','bloom','astra','lantern'].filter(key=>matchesAction(key,query));
    assert.deepEqual(hits,[section]);
  }
  for(const q of ['西庄','葛头镇','逛行唐','摘红枣','想玩印花布','西李庄','西里庄','西里 庄村','口头镇','口头水库','河北行唐路线']){
    assert.deepEqual(launchpadEntries(modules,'all',q,[]).entries.map(item=>item.id),['xilizhuang-koutou']);
  }
});

test('提交读取最新的键入词，空白、多个结果、收藏范围不会被越过',()=>{
  const results=(q,section='portfolio',favorites=[])=>directoryResults(modules,section,q,favorites);
  assert.equal(results('').entries.length,5);
  assert.equal(results('  ').target,null);
  assert.equal(results('  SpecKit ').target.id,'evopm-workbench');
  assert.equal(results('知证').target.id,'zhizheng-research');
  assert.equal(results('SpecKit','favorites').target,null);
  assert.equal(results('知证','favorites',['zhizheng-research']).target.id,'zhizheng-research');
  assert.equal(results('动态工坊','favorites').target,null);
  assert.equal(results('demo').target,null);
  assert.equal(results('游戏大厅').target,'play');
  assert.equal(results('日历').target,'personal');
  assert.equal(results('沿路飞览').target.id,'xilizhuang-koutou');
});

test('短片制作直达动态工坊，潮汐剧场按名称打开，泛动画保留选择',()=>{
  for(const q of ['动态工坊','做个 GIF','导出 MP4','做一支宣传片','产品短片','做动图','动态短片','生成视频','制作视频','动效工坊']){
    assert.ok(matchesAction('motion-studio',q),q);
    assert.equal(directoryResults(modules,'all',q,[]).target,'motion-studio',q);
  }
  assert.equal(directoryResults(modules,'all','潮汐剧场',[]).target,'tide');
  assert.equal(directoryResults(modules,'all','动画',[]).target,null);
});
