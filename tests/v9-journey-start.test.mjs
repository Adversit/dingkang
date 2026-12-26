import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {journeyFiles} from '../scripts/build-hometown-live.mjs';
import {games} from '../public/apps/xilizhuang-koutou/corridor/route.mjs';

const build=journeyFiles();
const source=async name=>readFile(new URL('../public/apps/xilizhuang-koutou/'+name,import.meta.url),'utf8')
  .then(s=>s.replaceAll('\r\n','\n'));

test('the three scenic links keep the original document, CSS order, and storage bridge',async()=>{
  const {html,scripts}=await build;
  const index=await source('index.html');
  const styles=[...index.matchAll(/rel="stylesheet" href="\.\/([^"]+)"/g)].map(m=>m[1]);
  const entry=[...scripts.values()].find(s=>s.isEntry);
  const external='<script src="/hub-storage.js" data-module="xilizhuang-koutou"></script>';
  assert.ok(index.includes(external));
  assert.equal(html.split('<body>')[1],index.split('<body>')[1].replace(external,'').replace('./game.mjs','./live/'+entry.fileName));
  assert.equal(html.match(/<style>([\s\S]+)<\/style>/)[1],(await Promise.all(styles.map(source))).join('\n'));
  assert.doesNotMatch(html,/importmap|primeRide|as="style"|\.glb"/);
  const bridge=await readFile(new URL('../public/hub-storage.js',import.meta.url),'utf8');
  const init='<script data-module="xilizhuang-koutou">'+bridge.replaceAll('\r\n','\n')+'</script>';
  assert.equal(html.split('data-module="xilizhuang-koutou"').length,2);
  assert.ok(!html.includes('"/hub-storage.js"'));
  assert.ok(html.includes(init)&&html.indexOf(init)<html.indexOf('rel="modulepreload"'));
});

test('only the first view gets hints, including the exact set of map layers and the complete static graph',async()=>{
  const {html,scripts,warm}=await build;
  const hints=[...html.matchAll(/<link rel="modulepreload" href="\.\/live\/([^"]+)"/g)].map(m=>m[1]);
  assert.deepEqual(hints,[...warm]);
  assert.ok(hints.length<=7);
  const modules=[];
  for(const name of warm){
    const {imports,moduleIds}=scripts.get(name);
    for(const dep of imports)assert.ok(warm.has(dep),dep);
    modules.push(...moduleIds);
  }
  for(const name of ['/game.mjs','/scene.mjs','/corridor/main.mjs','/corridor/scene.mjs','/three.module.js']){
    assert.ok(modules.some(id=>id.endsWith(name)),name);
  }
  const fetches=[...html.matchAll(/href="\.\/data\/([^"]+)" as="fetch" crossorigin/g)].map(m=>m[1]);
  assert.deepEqual(fetches.sort(),['clearance.bin','cover.png','footprints-extra.json','footprints.json','roads.json','terrain.bin']);
});

test('each stop, ride and photo hunt remain playable on demand and have no network edge to a third party',async()=>{
  const {scripts,warm}=await build;
  const lazy=[...games.map(({id})=>'stops/'+id+'/main.mjs'),'ride/main.mjs','corridor/viewfinder.mjs',
    'corridor/wind-editor.mjs','corridor/wind-print.mjs','corridor/wind-song.mjs','components/motion-studio/mp4.ts'];
  const reachable=new Set();
  function visit(name){
    if(reachable.has(name))return;
    const chunk=scripts.get(name);
    assert.ok(chunk,name);
    reachable.add(name);
    for(const id of [...chunk.imports,...chunk.dynamicImports])visit(id);
  }
  for(const s of scripts.values())if(s.isEntry)visit(s.fileName);
  for(const sourcePath of lazy){
    const part=[...scripts.values()].find(m=>m.moduleIds.some(id=>id.endsWith('/'+sourcePath)));
    assert.ok(part&&reachable.has(part.fileName),sourcePath);
    assert.ok(!warm.has(part.fileName),sourcePath);
  }
  for(const name of warm)assert.ok(!scripts.get(name).moduleIds.some(id=>/\/(charms|stops)\/|\/GLTFLoader\.js$/.test(id)));
});
