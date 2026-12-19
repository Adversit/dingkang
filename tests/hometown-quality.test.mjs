import test from 'node:test';
import assert from 'node:assert/strict';
import {samplePace, sceneRatio} from '../public/apps/xilizhuang-koutou/fair/scene-quality.mjs';

test('a normal idle rhythm or an isolated hitch keeps full detail',()=>{
  const pace=samplePace();
  for(let i=0;i<120;i++) assert.equal(pace(i%7===0?.1:.041),false);
  assert.equal(pace(.016),false,'the last isolated hitch has passed');
  for(let i=0;i<9;i++) assert.equal(pace(.08),false);
  assert.equal(pace(0),false,'resuming starts a fresh interval');
  assert.equal(pace(.1),false);
});

test('a persistent slow display switches once and never oscillates between renderers',()=>{
  const pace=samplePace();
  for(let i=0;i<9;i++) assert.equal(pace(.07),false);
  assert.equal(pace(.07),true);
  for(const step of [.007,.1,0,.061,.019])assert.equal(pace(step),true);
});

test('compact drawing fits a rotated display and caps pixel cost independently of device scale',()=>{
  for(const [w,h] of [[390,796],[844,342],[1440,852],[3840,2160]]){
    const full=sceneRatio(w,h,3,false);
    const light=sceneRatio(w,h,3,true);
    assert.ok(light<full && light>0);
    assert.ok(w*h*light*light<=384001);
    assert.ok(w*h*full*full<=2160001);
    assert.equal(light,sceneRatio(h,w,3,true));
  }
  assert.equal(sceneRatio(390,796,1,false),1);
  assert.equal(sceneRatio(390,796,1,true),.76);
  assert.equal(sceneRatio(390,796,2,false),1.65);
});
