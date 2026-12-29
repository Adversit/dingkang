import {test} from 'node:test';
import assert from 'node:assert/strict';
import {journeyFiles} from '../scripts/build-hometown-live.mjs';

test('无地图的探险预载同一份入口和人物依赖，仅两只动物，不会预抓展台、飞览或其他游戏',async()=>{
  const {adventure,html,scripts}=await journeyFiles();
  assert.ok(adventure);
  assert.equal(adventure.split('<body>')[1],html.split('<body>')[1]);
  assert.match(adventure,/\.bell-world/);
  assert.doesNotMatch(adventure,/primeRide|importmap|terrain\.bin|cover\.png|atlas\.kmz|footprints|clearance\.bin/);
  assert.equal(adventure.split('data-module="xilizhuang-koutou"').length,2);
  assert.ok(adventure.indexOf('data-module="xilizhuang-koutou"')<adventure.indexOf('rel="modulepreload"'));
  const assets=Array.from(adventure.matchAll(/rel="preload" href="\.\/([^"]+)" as="fetch" crossorigin/g),m=>m[1]);
  assert.deepEqual(assets.sort(),['data/roads.json','fair/models/Donkey.glb','fair/models/ShibaInu.glb']);
  const links=Array.from(adventure.matchAll(/rel="modulepreload" href="\.\/live\/([^"]+)"/g),m=>m[1]);
  assert.equal(links.length,new Set(links).size);
  assert.ok(links.length<12,links.join(', '));
  const entry=adventure.match(/src="\.\/live\/([^"]+)"/)[1];
  assert.equal(scripts.get(entry).isEntry,true);
  const seen=[];
  for(const link of links){
    const chunk=scripts.get(link);
    for(const ref of chunk.imports)assert.ok(links.includes(ref),ref);
    seen.push(...chunk.moduleIds);
  }
  for(const id of ['adventure/main.mjs','adventure/view.mjs','game.mjs','scene.mjs','GLTFLoader.js']){
    assert.ok(seen.some(name=>name.endsWith('/'+id)),id);
  }
  assert.deepEqual(seen.filter(name=>/\/(stops|corridor|ride)\/(main|scene)\.mjs$/.test(name)),[]);
});
