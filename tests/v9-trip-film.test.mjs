import test from 'node:test';
import assert from 'node:assert/strict';
import {tripFilm} from '../lib/hub/trip-film.ts';

const host='https://dingkang.vercel.app';
const source={};
const image=new Blob([new Uint8Array([137,80,78,71])],{type:'image/png'});
const request={type:'hub:trip-film',kind:'photo',image};
const event={source,origin:host,data:request};

test('only the active hometown document can ask for its four types of souvenir',()=>{
  for(const kind of ['photo','card','triptych','cloth']){
    const result=tripFilm({...event,data:{...request,kind,title:'private',key:'no'}},source,host);
    assert.deepEqual(result,{kind,image});
  }
  assert.equal(tripFilm({...event,source:{}},source,host),null);
  assert.equal(tripFilm({...event,source:null},null,host),null);
  assert.equal(tripFilm({...event,origin:host+'.example.org'},source,host),null);
  for(const data of [undefined,null,[],request.type,{}, {...request,kind:'__proto__'},
    {...request,type:'hub:hometown-map'}, {...request,kind:'unknown'},{...request,kind:['card']}]){
    assert.equal(tripFilm({...event,data},source,host),null);
  }
});

test('only bounded PNG blobs cross the bridge and a valid envelope still needs image decoding',()=>{
  for(const value of ['https://example.org/photo.png',null,{type:'image/png',size:36},
    new Blob([],{type:'image/png'}),new Blob(['hello'],{type:'text/plain'}),
    new Blob([new Uint8Array(8*1024*1024+1)],{type:'image/png'})]){
    assert.equal(tripFilm({...event,data:{...request,image:value}},source,host),null);
  }
  assert.equal(tripFilm(event,source,host).image,image);
});
