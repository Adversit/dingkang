import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {makeTakeaway} from '../components/portfolio/takeaways.ts';

const notes=JSON.parse(readFileSync(new URL('../modules/zhizheng-research/lib/reading-notes.json',import.meta.url)));
const asset=path=>readFileSync(new URL('../public'+path,import.meta.url));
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
    assert.match(path,/^\/(?:apps\/xilizhuang-koutou\/data\/route\.kml|assets\/(?:portfolio|zhizheng-research)\/[\w.-]+)$/);
    return new Response(change?.(path)??asset(path));
  });
}

test('the route sheet keeps the chosen lighting and delivers the full, unchanged KML offline',async t=>{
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
    assert.equal(route.length,1);
    assert.deepEqual(route[0].data,asset('/apps/xilizhuang-koutou/data/route.kml'));
    assert.equal(route[0].mime,'application/vnd.google-earth.kml+xml');
    for (const side of ['day','night']) assert.ok(html.includes(asset('/assets/portfolio/hometown-'+side+'.webp').toString('base64')));
  }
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
