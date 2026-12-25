import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,readdirSync} from 'node:fs';
import {createWorld, newJourney, serialize, restore, recordStop} from '../public/apps/xilizhuang-koutou/world.mjs';
import {
  newFair, readFair, hasSeal, stamps, stampTile, motifs, isWhite, harvest, FRUIT, basketCount,
  VERSES, reply, WIND, fly, PLACES,
} from '../public/apps/xilizhuang-koutou/fair/rules.mjs';

const world = createWorld(JSON.parse(readFileSync(new URL('../public/apps/xilizhuang-koutou/data/roads.json',import.meta.url),'utf8')));
test('old v1 and cross-map journeys retain geography, pages, sound and new independent town progress', () => {
  const journey = newJourney(world);
  journey.sound = true;
  recordStop(journey, 'village', 'light');
  const old = JSON.parse(serialize(world,journey));
  delete old.fair;
  const loaded = restore(world, JSON.stringify(old)).state;
  assert.deepEqual(loaded.fair, newFair());
  assert.deepEqual(loaded.pages,journey.pages);
  assert.equal(loaded.sound,true);
  const beforeEncounters = {place:'market',night:true,print:22914,picked:0b11001,verses:2,flight:1};
  const upgraded=restore(world,JSON.stringify({...old,fair:beforeEncounters})).state.fair;
  assert.deepEqual(upgraded,{...beforeEncounters,encounters:0});
  loaded.fair = {...upgraded,encounters:13};
  const updated = JSON.parse(serialize(world,loaded));
  assert.equal(updated.version,1);
  assert.deepEqual(restore(world,JSON.stringify(updated)).state.fair,loaded.fair);
  updated.map='earlier';
  const migrated = restore(world, JSON.stringify(updated));
  assert.equal(migrated.migrated,true);
  assert.deepEqual(migrated.state.fair, loaded.fair);
  assert.deepEqual(migrated.state.pages, journey.pages);
});

test('malformed fair data is reported even if the legacy journey is otherwise usable', () => {
  const valid = newFair();
  assert.deepEqual(readFair(undefined),valid);
  const old = JSON.parse(serialize(world,newJourney(world)));
  for(const fair of [null,[],42,'lake',{},...[
    {place:'elsewhere'},{print:65535},{print:65536},{print:-1},{picked:32},{picked:1.8},{verses:4},
    {encounters:-1},{encounters:16},{encounters:2.5},{encounters:'1'},{encounters:null},
    {flight:-1},{flight:WIND.length+1},{night:1},{night:'false'},{verses:null},
  ].map(change=>({...valid,...change}))]) {
    assert.throws(()=>restore(world,JSON.stringify({...old,fair})),/乡集/);
  }
  assert.deepEqual(readFair({...valid,irrelevant:'unknown field'}),valid);
});

test('the 16 sets of encounters do not replace seals and round-trip independently',()=>{
  const state = newJourney(world);
  for(let mask=0;mask<=15;mask++) {
    state.fair.encounters=mask;
    const restored=restore(world,serialize(world,state)).state;
    assert.equal(stamps(restored.fair),0);
    assert.deepEqual(restored.fair,state.fair);
  }
});

test('four-fold indigo stamping follows the pointer and preserves untouched cells and clear areas',()=>{
  assert.equal(stampTile(0,0,0),1);
  let design=0;
  for (let y=0;y<4;y++) for (let x=y;x<4;x++) design=stampTile(design,x,y);
  for (let y=0;y<8;y++) for(let x=0;x<8;x++){
    assert.equal(isWhite(design,x,y),Math.min(x,7-x)>=Math.min(y,7-y));
  }
  assert.equal(stampTile(design,7,7),design-1);
  assert.equal(stampTile(1,8,0),1);
  for(const motif of motifs)assert.ok(motif.mask>0 && motif.mask<65535);
  assert.equal(new Set(motifs.map(m=>m.mask)).size,motifs.length);
});

test('red fruits enter the basket exactly once and harvesting alone only earns the orchard seal',()=>{
  const fair=newFair();
  assert.equal(stamps(fair),0);
  assert.ok(FRUIT.some(fruit=>!fruit.ripe));
  assert.equal(harvest(fair,-1),'missing');
  assert.equal(harvest(fair,FRUIT.length),'missing');
  for(const [i,fruit] of FRUIT.entries()) {
    const before=basketCount(fair.picked);
    assert.equal(harvest(fair,i),fruit.ripe?'picked':'green');
    assert.equal(basketCount(fair.picked),before+Number(fruit.ripe));
    if(fruit.ripe)assert.equal(harvest(fair,i),'empty');
  }
  assert.equal(basketCount(fair.picked),5);
  assert.equal(hasSeal(fair,'orchard'),true);
  assert.equal(stamps(fair),1);
});

test('melody order is audible or readable, errors preserve earned lines and repetitions do not double count',()=>{
  const fair=newFair();
  for(const [line,verse] of VERSES.entries()) {
    const wrong = (verse.notes[0]+1)%4;
    assert.equal(reply(verse,0,wrong),'miss');
    assert.equal(fair.verses,line);
    for(const [i,note] of verse.notes.entries()){
      assert.equal(reply(verse,i,note),i===verse.notes.length-1?'done':'next');
      assert.equal(verse.text.length,verse.notes.length);
    }
    fair.verses=line+1;
  }
  assert.equal(stamps(fair),1);
  assert.equal(hasSeal(fair,'market'),true);
});

test('kite crosses wind marks in order, boundaries and off-target movement cannot skip a mark',()=>{
  const fair=newFair();
  assert.equal(fly(fair,0,0),false);
  assert.equal(fly(fair,WIND[1].x,WIND[1].y),false);
  assert.equal(fair.flight,0);
  for (const [index,{x,y}] of WIND.entries()) {
    assert.equal(fly(fair,x+.016,y),true);
    assert.equal(fair.flight,index+1);
    assert.equal(fly(fair,x,y),false);
  }
  assert.equal(hasSeal(fair,'lake'),true);
  assert.equal(stamps({...fair,print:1,verses:VERSES.length,picked:31}),4);
  assert.deepEqual(Object.keys(PLACES),['village','orchard','market','lake']);
});

test('each shipped GLB has one source, a pinned revision, embedded data and its recorded checksum', () => {
  const folder=new URL('../public/apps/xilizhuang-koutou/fair/models/',import.meta.url);
  const credits=readFileSync(new URL('SOURCES.txt',folder),'utf8');
  assert.match(credits,/CC0 1\.0 Universal/);
  assert.equal([...credits.matchAll(/github\.com\/[^\s]+\/tree\/[a-f0-9]{40}\//g)].length,2);
  const files=readdirSync(folder).filter(name=>name.endsWith('.glb')).sort();
  const listed=[...credits.matchAll(/\/([\w-]+\.glb)  SHA256 (\w{64})/g)];
  assert.equal(files.length,20);
  assert.equal(files.some(file=>file.startsWith('character-')),false);
  assert.deepEqual(listed.map(m=>m[1]).sort(),files);
  for(const [,name,sha] of listed) {
    const data=readFileSync(new URL(name,folder));
    assert.equal(createHash('sha256').update(data).digest('hex'),sha,name);
    assert.equal(data.toString('ascii',0,4),'glTF');
    assert.equal(data.readUInt32LE(4),2);
    assert.equal(data.readUInt32LE(8),data.length);
    const json=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
    for(const entry of [...json.buffers,...(json.images||[])])assert.equal(entry.uri,undefined,name);
    assert.ok(json.meshes.length);
  }
});

test('village animal rigs bind all joints under one armature and keep their mesh at scene level', () => {
  for (const name of ['Donkey','ShibaInu']) {
    const data=readFileSync(new URL('../public/apps/xilizhuang-koutou/fair/models/'+name+'.glb',import.meta.url));
    const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
    const skin=doc.skins[0];
    const subtree=new Set([skin.skeleton]);
    for (const id of subtree) {
      for (const child of doc.nodes[id].children??[]) subtree.add(child);
    }
    assert.ok(skin.joints.every(id=>subtree.has(id)),name+' has joints outside its skeleton');
    const mesh=doc.nodes.findIndex(node=>node.skin===0);
    assert.ok(doc.scenes[doc.scene??0].nodes.includes(mesh),name);
    for (const key of ['translation','rotation','scale','matrix']) assert.equal(doc.nodes[mesh][key],undefined,name);
    assert.deepEqual(doc.animations.map(clip=>clip.name.split('|').at(-1).toLowerCase()).sort(),['eating','idle','walk']);
  }
});
