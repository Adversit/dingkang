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
