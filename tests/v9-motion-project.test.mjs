import test from 'node:test';
import assert from 'node:assert/strict';
import {readClip,recipe,stamp,safeName,samples} from '../components/motion-studio/project.ts';

for(const sample of Object.values(samples))test('reopen '+sample.template+' without extra data and render its exact recipe',()=>{
  const clip={...sample,title:'山色 / 清晨',signature:'春风',portrait:true,seed:54};
  assert.deepEqual(readClip(stamp({...clip,private:'never keep'})),clip);
  assert.match(recipe(clip),/720 × 1280/);
  assert.match(recipe(clip),/春风/);
  assert.match(recipe(clip),/54/);
  assert.ok(!safeName(clip).includes('/'));
  assert.ok(recipe({...clip,title:' '}).includes(sample.title));
  assert.ok(recipe({...clip,signature:''}).includes(sample.signature));
});
test('malformed, oversized, or unrelated project values never become a draft',()=>{
  for(const text of ['','null','true','{"version":1}',stamp(samples.paper).replace('"version": 1','"version": 7')]){
    assert.throws(()=>readClip(text));
  }
  for(const invalid of [{seed:-1},{seed:1.5},{template:'constructor'},{portrait:1},{title:'A'.repeat(13)},
    {signature:'x'.repeat(11)},{accent:'url(https://example.org)'},{title:'one\ntwo'},{signature:null}]){
    assert.throws(()=>readClip(stamp({...samples.harbor,...invalid})));
  }
});

const data='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=';
for(const scene of ['showcase','gift'])test(scene+' keeps images in a v2 draft and out of sharing instructions',()=>{
  const one={...samples[scene],image:data};
  const file=stamp({...one,email:'secret',name:'original-file.jpg'});
  assert.equal(JSON.parse(file).version,2);
  assert.deepEqual(readClip(file),one);
  assert.doesNotMatch(file,/original-file|secret/);
  assert.match(recipe(one),/单独提供/);
  assert.doesNotMatch(recipe(one),/data:|iVBOR|星盘/);
  for(const preset of Object.values(samples))assert.equal(JSON.parse(stamp(preset)).version,1);
  const old={...samples.paper,title:'旧片',portrait:true};
  assert.deepEqual(readClip(JSON.stringify({type:'dingkang-film',version:1,clip:old})),old);
});
test('a remote image, oversized canvas, invalid base64 or a hidden image on an older draft are refused',()=>{
  const file=JSON.parse(stamp({...samples.showcase,image:data}));
  for(const pos of [16,20])for(const size of [0,961,8192]){
    const bytes=Buffer.from(data.split(',')[1],'base64');
    bytes.writeUInt32BE(size,pos);
    const image='data:image/png;base64,'+bytes.toString('base64');
    assert.throws(()=>readClip(stamp({...samples.showcase,image})),/图片/);
  }
  for(const image of ['https://example.org/secret','data:image/svg+xml;base64,AAAA',data.slice(0,-2),'data:image/png;base64,AAAA',data+'$$$$',null]){
    assert.throws(()=>readClip(JSON.stringify({...file,clip:{...file.clip,image}})),/图片/);
  }
  for(const changes of [{version:1},{clip:samples.showcase},{clip:{...samples.orbit,image:data}}]){
    assert.throws(()=>readClip(JSON.stringify({...file,...changes})),/图片/);
  }
  assert.throws(()=>readClip(' '.repeat(6*1024*1024+1)),/6 MB/);
});

test('public studio links carry one registered preset and no visitor draft fields', async()=>{
  const {studioEntry,studioPath}=await import('../components/motion-studio/project.ts');
  for(const preset of Object.values(samples)){
    const path=studioPath(preset.template);
    const url=new URL(path,'https://example.org');
    assert.equal(url.hash,'#motion-studio');
    assert.deepEqual([...url.searchParams.keys()],preset.template==='paper'?['space']:['space','film']);
    assert.equal(studioEntry(url.search),preset.template);
  }
  assert.equal(studioPath('paper'),'/?space=play#motion-studio');
  for(const query of ['','?film','film=__proto__','?film=toString','film=showcase&film=harbor','film=showcase&film=showcase']){
    assert.equal(studioEntry(query),'paper');
  }
});

test('reopening a draft preserves compressed pixels, strips ancillary chunks and rejects broken boundaries', async()=>{
  const {studioImage}=await import('../components/motion-studio/project.ts');
  const bytes=Buffer.from(data.split(',')[1],'base64');
  const asURI=file=>'data:image/png;base64,'+file.toString('base64');
  const hidden=Buffer.from([0,0,0,3,116,69,88,116,97,0,98,0,0,0,0]);
  const tagged=Buffer.concat([bytes.subarray(0,33),hidden,bytes.subarray(33)]);
  assert.equal(studioImage(asURI(tagged)),data);
  assert.equal(studioImage(data),data);
  for(const bad of [bytes.subarray(0,-1),Buffer.concat([bytes,hidden]),bytes.subarray(0,33)]){
    assert.equal(studioImage(asURI(bad)),undefined);
  }
  const forged=Buffer.from(bytes);
  forged.writeUInt32BE(0xffffffff,33);
  assert.equal(studioImage(asURI(forged)),undefined);
});
