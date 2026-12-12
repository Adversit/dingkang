import test from 'node:test';
import assert from 'node:assert/strict';
import {modules} from '../lib/hub/catalog.ts';
import {launchpadEntries} from '../lib/hub/launchpad.ts';
import {applyFrameAppearance,canOpenHubCommands} from '../components/hub-viewport.ts';

test('the landing directory groups registered games in one hall and keeps the other six active entries unique', () => {
  const home = launchpadEntries(modules, 'all', '  ', []);
  assert.equal(home.gameCount, modules.filter(entry => entry.category === 'games').length);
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
  assert.deepEqual(launchpadEntries(modules, 'favorites', '', ['yunque-sanguo','roommate-housekeeper']).entries.map(item => item.id), ['yunque-sanguo']);
  assert.equal(launchpadEntries(modules, 'research', '星屿', []).entries.length, 0);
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
