import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeTakeaway} from '../components/portfolio/takeaways.ts';
import {buildAtlas} from '../scripts/build-hometown-atlas.mjs';

const notes=JSON.parse(readFileSync(new URL('../modules/zhizheng-research/lib/reading-notes.json',import.meta.url)));
const read=path=>readFileSync(new URL('../public'+path,import.meta.url));
const data='/apps/xilizhuang-koutou/data/';
const [roads,main,extra]=['roads','footprints','footprints-extra'].map(name=>JSON.parse(read(data+name+'.json')));
const atlas=buildAtlas(roads,main,extra);
const asset=path=>path===data+'atlas.kmz'?atlas:read(path);
const make=result=>makeTakeaway(result,new AbortController().signal);

function files(html) {
  const links=Array.from(html.matchAll(/download="([^"]+)" href="data:([^;,]+);base64,([^"]+)"/g));
  assert.doesNotMatch(html,/<script|<iframe|<link|src="(?:https?:|\/)/i);
  assert.match(html,/default-src 'none'/);
  return links.map(([,name,mime,base64])=>({name,mime,data:Buffer.from(base64,'base64')}));
}

function local(t,change) {
  return t.mock.method(globalThis,'fetch',async(path,options)=>{
    assert.equal(options.credentials,'omit');
    assert.equal(options.redirect,'error');
    assert.match(path,/^\/(?:apps\/xilizhuang-koutou\/data\/(?:route\.kml|atlas\.kmz)|assets\/(?:portfolio|zhizheng-research)\/[\w.-]+)$/);
    return new Response(change?.(path)??asset(path));
  });
}

test('the route sheet keeps lighting, a full KML and the generated KMZ offline',async t=>{
  local(t);
  for (const night of [false,true]) {
    const {html}=await make({id:'hometown',night});
    assert.equal(html.includes('id="night" checked'),night);
    assert.match(html,/OpenStreetMap contributors · ODbL 1\.0/);
    assert.match(html,/不可用于导航/);
    assert.match(html,/https:\/\/dingkang\.vercel\.app\/\?app=xilizhuang-koutou&amp;map=ride"/);
    assert.match(html,/5\.32 公里/);
    assert.match(html,/xilizhuang-koutou\/compare\.html/);
    const route=files(html);
    assert.equal(route.length,2);
    assert.deepEqual(route[0].data,asset('/apps/xilizhuang-koutou/data/route.kml'));
    assert.equal(route[0].mime,'application/vnd.google-earth.kml+xml');
    assert.deepEqual(route[1].data,atlas);
    assert.equal(route[1].mime,'application/vnd.google-earth.kmz');
    assert.deepEqual(Array.from(html.matchAll(/href="(https:[^"]+)"/g),m=>m[1]),[
      'https://dingkang.vercel.app/?app=xilizhuang-koutou&amp;map=ride',
      'https://dingkang.vercel.app/apps/xilizhuang-koutou/compare.html',
      'https://dingkang.vercel.app/downloads/xingtang.zip',
    ]);
    assert.doesNotMatch(html,/userId|navigator\.geolocation|localStorage|sessionStorage|<form/);
    assert.ok(Buffer.byteLength(html)<1024*1024);
    for (const side of ['day','night']) assert.ok(html.includes(asset('/assets/portfolio/hometown-'+side+'.webp').toString('base64')));
  }
});

test('the two 1200 m windows show real street intersections, complete roofs and candidate endpoints',async t=>{
  local(t);
  const {html}=await make({id:'hometown',night:false});
  const nodes=new Map(roads.nodes.map(([key,x,z])=>[key,{x,z,adj:new Set()}]));
  for(const [a,b] of roads.edges){
    nodes.get(a).adj.add(b);
    nodes.get(b).adj.add(a);
  }
  const panels=Array.from(html.matchAll(/<svg [^>]*viewBox="-600 -600 1200 1200"[^>]*>([\s\S]*?)<\/svg>/g),m=>m[1]);
  assert.equal(panels.length,2);
  for(const [i,place] of ['village','town'].entries()){
    const [x,z]=roads.places[place].xy;
    const inside=(u,v)=>Math.max(Math.abs(u-x),Math.abs(v-z))<=600;
    const xy=id=>[nodes.get(id).x,nodes.get(id).z];
    const compare=(raw,expected)=>{
      const actual=raw.split('L').map(pair=>pair.split(',').map(Number));
      return actual.length===expected.length&&actual.every(([u,v],j)=>
        Math.hypot(u+x-expected[j][0],v+z-expected[j][1])<.1);
    };
    // Each vertex can move a few centimetres in the 7-decimal WGS84 → 0.1 m round-trip.
    const trail=panels[i].match(/class="trail" d="M([^"]+)"/)[1];
    assert.ok(compare(trail,roads.route.map(xy)));
    const streets=panels[i].match(/class="streets" d="([^"]+)"/)[1].split('M').slice(1);
    const edges=roads.edges.map(([a,b])=>[xy(a),xy(b)]).filter(line=>
      [x,z].every((origin,axis)=>line.some(p=>p[axis]>=origin-600)&&line.some(p=>p[axis]<=origin+600)));
    assert.equal(streets.length,edges.length);
    streets.forEach((segment,j)=>assert.ok(compare(segment,edges[j])));
    const roofs=[...main.buildings,...extra.buildings].filter(b=>b.points.every(p=>inside(...p)));
    const outline=panels[i].match(/class="roofs" d="([^"]+)"/)[1];
    assert.equal(outline.split('Z').length-1,roofs.length);
    const pending=roofs.map(b=>b.points.toReversed());
    for(const roof of outline.split('Z').slice(0,-1)){
      const pos=pending.findIndex(points=>compare(roof.slice(1),points));
      assert.notEqual(pos,-1,roof);
      pending.splice(pos,1);
    }
    const junctions=[...nodes.values()].filter(p=>p.adj.size>=3&&inside(p.x,p.z));
    const circles=[...panels[i].matchAll(/class="fork" cx="([^"]+)" cy="([^"]+)"/g)];
    assert.equal(circles.length,junctions.length);
    for(const p of junctions) assert.ok(circles.some(([,u,v])=>Math.hypot(Number(u)+x-p.x,Number(v)+z-p.z)<.12));
    const end=nodes.get(roads.route.at(i?-1:0));
    const [,u,v]=panels[i].match(/class="stop" cx="([^"]+)" cy="([^"]+)"/);
    assert.ok(Math.hypot(Number(u)+x-end.x,Number(v)+z-end.z)<.12);
  }
});

test('missing or altered KMZ leaves a clearly labelled basic sheet, a changed KML stops delivery',async t=>{
  const bad=Buffer.from(atlas);
  bad[bad.length-3]^=1;
  let kmz,route;
  local(t,path=>path.endsWith('.kmz')?kmz:path.endsWith('.kml')?route:undefined);
  for(kmz of [bad,'<html>Bad gateway</html>',Buffer.alloc(0)]){
    const {html}=await make({id:'hometown',night:true});
    assert.equal(files(html).length,1);
    assert.deepEqual(files(html)[0].data,asset(data+'route.kml'));
    assert.match(html,/重新下载路书/);
    assert.match(html,/downloads\/xingtang\.zip/);
    assert.doesNotMatch(html,/class="roofs"/);
  }
  route=Buffer.concat([asset(data+'route.kml'),Buffer.from('extra')]);
  await assert.rejects(make({id:'hometown',night:false}),/Source changed/);
});

test('a cancelled KMZ download does not finish as a basic handout',async t=>{
  const abort=new AbortController();
  local(t,path=>{
    if(path===data+'atlas.kmz'){
      abort.abort();
      throw abort.signal.reason;
    }
  });
  await assert.rejects(makeTakeaway({id:'hometown',night:true},abort.signal),{name:'AbortError'});
});

test('both public papers remain byte-identical and the chosen one comes first',async t=>{
  local(t);
  const sample=notes.map(note=>({...note,note:'<img src=x onerror=alert(1)> & 调研'}));
  for (const record of [0,1]) {
    const {html}=await make({id:'research',record,notes:sample});
    const originals=files(html);
    assert.equal(originals.length,2);
    assert.equal(originals[0].name,notes[record].file);
    assert.doesNotMatch(html,/<img/);
    assert.match(html,/&lt;img src=x onerror=alert\(1\)&gt; &amp; 调研/);
    for (const source of originals) assert.deepEqual(source.data,asset('/assets/zhizheng-research/'+source.name));
    for (const entry of notes) assert.ok(html.replaceAll(/<\/?mark>/g,'').includes(entry.quote));
  }
});

test('replaced documents and an HTML error page instead of a map cannot be delivered',async t=>{
  local(t,path=>path.endsWith('.pdf')||path.endsWith('.svg')?'<!doctype html>unexpected':undefined);
  await assert.rejects(make({id:'research',record:0,notes}),/Source changed/);
  await assert.rejects(make({id:'hometown',night:false}),/Invalid journey asset/);
});

test('the cross-month handout preserves the actual trial counts and active branch without network',async t=>{
  t.mock.method(globalThis,'fetch',()=>{throw new Error('Unexpected request');});
  const trace={title:'A <B>',from:'2026-12-31',to:'2027-01-01',start:[1,0],missed:[0,0],fixed:[0,1]};
  for(const complete of [false,true]) {
    const {html}=await make({id:'agent',complete,trace});
    assert.deepEqual(files(html),[]);
    assert.match(html,/A &lt;B&gt;/);
    assert.ok(html.includes('id="'+(complete?'repair':'loss')+'" name="case" checked'));
    assert.match(html,/2027-01-01<b>1 项/);
    assert.match(html,/两日合计 0 项/);
    assert.doesNotMatch(html,/localStorage|sessionStorage|<script|userId/);
  }
  await assert.rejects(makeTakeaway({id:'agent',complete:true,trace},AbortSignal.abort()),{name:'AbortError'});
});
