import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createWorld} from '../public/apps/xilizhuang-koutou/world.mjs';
import {journey,decodeTerrain} from '../public/apps/xilizhuang-koutou/fair/geo-data.mjs';
import {project} from '../public/apps/xilizhuang-koutou/fair/geo-camera.mjs';
import {filmDuration,filmScore} from '../public/apps/xilizhuang-koutou/fair/geo-music.mjs';
import {filmShot} from '../public/apps/xilizhuang-koutou/fair/geo-film-shots.mjs';
import {recordFilm,recordingTypes} from '../public/apps/xilizhuang-koutou/fair/geo-film-record.mjs';

const data=name=>readFileSync(new URL('../public/apps/xilizhuang-koutou/data/'+name,import.meta.url));
const world=createWorld(JSON.parse(data('roads.json')));
const path=journey(world);
const {groundAt}=decodeTerrain(Uint8Array.from(data('terrain.bin')).buffer,world.data.origin);
const shots=['village','route','town','lake'];
const section=filmDuration/shots.length;

test('four timed lenses stay in the portrait crop, respect motion preference and keep the road unchanged',()=>{
  assert.ok(filmDuration>18&&filmDuration<=19);
  const frozen=structuredClone(path.stops);
  for(const flat of [false,true])for(const [index,name] of shots.entries()){
    const start=index*section;
    const first=filmShot(start,path,flat).view;
    const still=filmShot(start,path,flat,true).view;
    let last=first;
    for(let frame=0;frame<100;++frame){
      const time=start+section*frame/100;
      const {place,view:v}=filmShot(time,path,flat);
      assert.equal(place,name);
      assert.equal(v.width/v.height,9/16);
      assert.deepEqual(filmShot(time,path,flat,true).view,still);
      assert.ok(Math.abs(v.yaw-last.yaw)<.01);
      assert.ok(Math.abs(v.mpp/last.mpp-1)<.015);
      assert.ok(Math.hypot(v.x-last.x,v.z-last.z)/v.mpp<9);
      if(flat){
        assert.ok(v.z-v.height*v.mpp/2>=-8400&&v.z+v.height*v.mpp/2<=3600);
        assert.ok(v.x-v.width*v.mpp/2>=-3900&&v.x+v.width*v.mpp/2<=8100);
      }
      if(place==='route'){
        for(const point of path.stops){
          const {x,y}=project(v,point,groundAt,flat);
          // 80 px above and below are used by the endpoint badges.
          assert.ok(x>=32&&x<=688&&y-80>342&&y+80<1180,[x,y,flat,frame]);
        }
      }
      last=v;
    }
    assert.notEqual(last.mpp,first.mpp);
  }
  assert.equal(filmShot(filmDuration,path).place,'lake');
  assert.deepEqual(frozen,path.stops);
});

test('the short arrangement resolves on a quiet last sample without clipping any of the eight bars',async()=>{
  const context={
    createBuffer(n,length,sampleRate){
      const channels=Array.from({length:n},()=>new Float32Array(length));
      return {channels,length,sampleRate,getChannelData:i=>channels[i]};
    },
  };
  const {channels,length,sampleRate}=await filmScore(context,new AbortController().signal);
  assert.equal(channels.length,2);
  assert.ok(Math.abs(length/sampleRate-filmDuration)<.0001);
  let width=0;
  for(const channel of channels){
    for(let bar=0;bar<8;bar++){
      const segment=channel.slice(length*bar/8,length*(bar+1)/8);
      const power=segment.reduce((sum,v)=>sum+v*v,0)/segment.length;
      assert.ok(power>.001&&power<.1);
    }
    assert.ok(channel.every(v=>Math.abs(v)<.97));
    assert.equal(Math.abs(channel.at(-1)),0);
  }
  for(let i=0;i<length;i++)width+=Math.abs(channels[0][i]-channels[1][i]);
  assert.ok(width/length>.005);
  const cancel=new AbortController();
  const pending=filmScore(context,cancel.signal);
  cancel.abort();
  assert.equal(await pending,null);
});

test('select supported MP4 first and keep a real WebM path for incompatible encoders',()=>{
  assert.deepEqual(recordingTypes(undefined,true),[]);
  const both={isTypeSupported:type=>type.includes('avc1.420028')||type.includes('vp9')};
  assert.deepEqual(recordingTypes(both,true),['video/mp4;codecs=avc1.420028,mp4a.40.2','video/webm;codecs=vp9,opus']);
  assert.deepEqual(recordingTypes(both,false,true),['video/webm;codecs=vp9']);
  const old={isTypeSupported:type=>type.includes('vp8')};
  assert.deepEqual(recordingTypes(old,true),['video/webm;codecs=vp8,opus']);
});

test('without capture, fail before acquiring a context or drawing into the active map',async()=>{
  await assert.rejects(recordFilm({getContext:assert.fail},{draw:assert.fail},{
    signal:new AbortController().signal,silent:false
  }),{kind:'unsupported'});
});
