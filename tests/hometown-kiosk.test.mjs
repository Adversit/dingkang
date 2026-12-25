import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const home=new URL('../public/apps/xilizhuang-koutou/',import.meta.url);

test('the hosted visitor keeps site-relative resources, share origin and public download',async t=>{
  globalThis.location=new URL('https://host.example/apps/xilizhuang-koutou/index.html?map=ride');
  t.after(()=>{delete globalThis.location;});
  const api=await import(new URL('files.mjs?host',home));
  assert.equal(api.offline,false);
  assert.equal(api.asset('data/roads.json'),'./data/roads.json');
  assert.equal(api.shareOrigin(),'https://host.example');
  assert.match(api.takeHome,/download="[^"]+\.zip" href="\/downloads\/xingtang\.zip"/);
});

test('an exhibit is self-contained: reusable blobs contain original bytes, no private path leaks',async t=>{
  const key='data/terrain.bin', bytes=Buffer.from([0,255,128,1,10,13,0,7]);
  const textContent=JSON.stringify({[key]:['application/octet-stream',bytes.toString('base64')]});
  globalThis.document={getElementById:id=>id==='hometown-files'?{textContent}:null};
  globalThis.location=new URL('file:///path-to-an-exhibit/index.html?map=ride');
  t.after(()=>{delete globalThis.document;delete globalThis.location;});
  const api=await import(new URL('files.mjs?exhibit',home));
  assert.equal(api.offline,true);
  assert.equal(api.takeHome,'');
  assert.equal(api.shareOrigin(),'https://dingkang.vercel.app');
  const file=api.asset(key);
  t.after(()=>URL.revokeObjectURL(file));
  assert.match(file,/^blob:/);
  assert.equal(api.asset(key),file);
  const response=await fetch(file);
  assert.equal(response.headers.get('Content-Type'),'application/octet-stream');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),bytes);
  assert.throws(()=>api.asset('missing.glb'),/missing\.glb/);
});

test('only the public ride link primes models, and importing the model list never starts a download',async t=>{
  const links=[];
  globalThis.document={
    createElement:tag=>{assert.equal(tag,'link');return {};},
    head:{append:link=>links.push(link)},
  };
  globalThis.location=new URL('https://host.example/index.html?map=ride');
  t.after(()=>{delete globalThis.document;delete globalThis.location;});
  const {primeRide,species}=await import(new URL('ride/early.mjs?boot',home));
  assert.equal(links.length,0);
  for(const search of ['','?map=route','?view=ride','?map=village']){
    location.search=search;
    primeRide();
  }
  assert.equal(links.length,0);
  location.search='?map=ride&style=classic';
  primeRide();
  assert.equal(links.length,new Set(links.map(r=>r.href)).size);
  assert.deepEqual(links.filter(r=>r.href.endsWith('.glb')).map(r=>r.href),
    species.map(name=>'./fair/models/'+name+'.glb'));
  for(const link of links){
    assert.equal(link.crossOrigin,'anonymous');
    assert.ok(link.rel==='modulepreload'||(link.rel==='preload'&&link.as==='fetch'));
    const url=new URL(link.href,home);
    // Adjust root-relative URLs to the checked-in public site.
    const source=link.href.startsWith('/')?new URL('../public'+link.href,import.meta.url):url;
    assert.ok(readFileSync(source).length);
  }
});
