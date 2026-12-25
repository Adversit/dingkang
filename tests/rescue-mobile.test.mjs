import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { bundle } from '../scripts/mini-games/rescue/build.mjs';
import { samples } from '../scripts/mini-games/rescue/sounds.mjs';

test('all packaged turn combinations, replies and original melody use playable PCM', () => {
  const tracks=samples();
  const required=['end','isles'];
  for (let kind=0;kind<4;kind++) {
    for (const partner of ['s','r',0,1,2,3]) if (partner!==kind) required.push('p'+kind+partner);
  }
  for (const key of [60,64,67,69,72,76,79,81,84,88,91,93,96]) required.push('n'+key);
  assert.equal(tracks.size,required.length);
  for (const clip of required) {
    const sound=tracks.get('audio/'+clip+'.wav');
    assert.ok(sound,clip);
    assert.equal(sound.toString('ascii',0,4),'RIFF');
    assert.equal(sound.readUInt16LE(22),1);
    assert.equal(sound.readUInt32LE(24),24000);
    assert.equal(sound.readUInt16LE(34),16);
    assert.equal(sound.readUInt32LE(40),sound.length-44);
    assert.ok(sound.subarray(44).some(b=>b));
  }
  assert.notDeepEqual(tracks.get('audio/p0s.wav'),tracks.get('audio/p03.wav'));
  assert.notDeepEqual(tracks.get('audio/p0s.wav'),tracks.get('audio/p0r.wav'));
});

test('portable builds reject unknown hosts and embed offline artwork',async()=>{
  await assert.rejects(bundle('unknown'),/未知/);
  const code=await bundle('offline');
  assert.match(code,/data:image\/webp;base64,/);
  assert.doesNotMatch(code,/\/apps\/|https?:\/\/|localStorage|sessionStorage|fetch\(/);
});

// Run the actual SDK entry with no DOM, image decoder or modern Canvas conveniences.
// Browser checks independently exercise pixels, audio and returned files.
for (const [kind,symbol] of [['douyin','tt'],['kuaishou','ks']]) {
  test(kind+' mounts only its own SDK, cancels an active press and restarts without storage',async()=>{
    const js=await bundle(kind);
    assert.doesNotMatch(js,/\/apps\/|https?:\/\/|\b(?:Image|Path2D|window|document|fetch|navigator|Blob)\b|StorageSync|RewardedVideoAd/);
    const events={}, active=new Set();
    let labels=[],frame,seed=3;
    const ctx=new Proxy({
      createLinearGradient(){ return {addColorStop(){}}; },
      createRadialGradient(){ return {addColorStop(){}}; },
      measureText(text){return {width:text.length*17};},
      fillText(text){ if(text==='星屿大营救') labels=[];labels.push(text); },
    },{get(target,key){
      if (['roundRect','ellipse','setLineDash'].includes(key)) return undefined;
      return target[key]??(()=>{});
    }});
    const sdk={
      createCanvas(){return {getContext:()=>ctx};},
      createImage(){return {};},
      createInnerAudioContext(){
        const track={onEnded(){},onError(){},play(){active.add(this);},destroy(){active.delete(this);}};
        return track;
      },
      getSystemInfoSync(){return {windowWidth:370,windowHeight:674,pixelRatio:1};},
    };
    for (const name of ['Show','Hide','TouchStart','TouchMove','TouchCancel','TouchEnd']) {
      sdk['on'+name]=callback=>{events[name]=callback;};
    }
    const math=Object.create(Math);
    math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    vm.runInNewContext(js,{
      [symbol]:sdk, Math:math,
      requestAnimationFrame(fn){frame=fn;return 1;},
      cancelAnimationFrame(){frame=undefined;},
      setTimeout:()=>1,clearTimeout(){},
    },{timeout:3000});
    const read=()=>labels.join(' ');
    const point=(x,y)=>({touches:[{identifier:5,clientX:x,clientY:y}],changedTouches:[{identifier:5,clientX:x,clientY:y}]});
    const first=point(104,325);
    assert.match(read(),/营救 0\/40 · 剩 9 步/);
    events.TouchStart(first);
    for(let i=1;i<=9;i++)frame(i*80);
    assert.match(read(),/松手救 8 只/);
    assert.ok(active.size>0);
    events.Hide();
    assert.equal(active.size,0);assert.equal(frame,undefined);
    events.Show();
    assert.match(read(),/暂停中/);
    events.TouchEnd(first);
    const resume=point(113,405);
    events.TouchStart(resume);events.TouchEnd(resume);
    assert.doesNotMatch(read(),/暂停中/);
    assert.match(read(),/营救 0\/40 · 剩 9 步/);
    events.TouchStart(first); events.TouchCancel();events.TouchEnd(first);
    assert.match(read(),/营救 0\/40 · 剩 9 步/);
    events.TouchStart(first);
    for(let i=1;i<=9;i++)frame(i*80);
    events.TouchEnd(first);
    assert.match(read(),/105 分/);
    assert.match(read(),/营救 8\/40 · 剩 8 步/);
  });
}
