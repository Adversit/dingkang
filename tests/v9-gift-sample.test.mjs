import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {sampleDocument} from '../scripts/build-gift-sample.mjs';
import {carton,layerPose,lidPose} from '../components/motion-studio/gift-motion.ts';
import {fillSample,sampleEvent,bookID} from '../components/motion-studio/sample-contract.ts';
import {samples,stamp,palettes,readClip} from '../components/motion-studio/project.ts';

test('the upper cover clears the fruit before the insert rises and stays above it on return',()=>{
  assert.deepEqual(layerPose(0).cap,lidPose(0));
  assert.deepEqual(layerPose(1).cap,lidPose(5));
  const {width,height,lid,top,skirt}=carton;
  const last=layerPose(2);
  assert.equal(Math.hypot(last.cap.x,last.cap.z,last.cap.yaw,last.cap.pitch),0);
  assert.ok(last.fruit>.7+last.cups&&last.cups>height);
  for(let step=0;step<=2000;step++){
    const progress=step/1000;
    const {cap:{y,z,pitch,yaw},fruit,cups}=layerPose(progress);
    assert.ok(fruit>=cups&&cups>=0);
    if(progress<=1){assert.equal(fruit,0);continue;}
    const bottom=y-skirt*Math.cos(pitch)-lid/2*Math.sin(pitch);
    const front=z+Math.sin(yaw)*lid/2+Math.cos(yaw)*(Math.cos(pitch)*lid/2+top/2*Math.sin(pitch));
    assert.ok(bottom>0&&(front<-width/2||bottom>height+fruit),'lid intersects at '+progress);
  }
});

test('a customer sample is a self-contained page with one executable block and inert, reversible user data',async()=>{
  const html=await sampleDocument();
  const scripts=[...html.matchAll(/<script>([\s\S]+?)<\/script>/g)];
  assert.equal(scripts.length,1);
  assert.ok(html.includes('sha256-'+createHash('sha256').update(scripts[0][1]).digest('base64')));
  assert.ok(html.includes("default-src 'none'"));
  assert.ok(!/<script[^>]+src=|<link[^>]+href=.(?:https?:|\/)/i.test(html));
  assert.ok(html.includes('three.js authors'));
  const source={...samples.gift,title:'</script>$&<',signature:'晨光「<>」&'};
  const filled=fillSample(html,stamp(source));
  const payload=filled.match(/<script type="application\/json" id="shanli-sheet-v1">([\s\S]+?)<\/script>/)[1];
  assert.ok(!/[<>&]/.test(payload));
  assert.equal(filled.replace(payload,''),html);
  assert.deepEqual(readClip(payload),source);
  assert.throws(()=>fillSample(filled,stamp(samples.gift)),/模板/);
});

test('only the active sandbox can offer a palette color, isolate windows and reject unrelated signals',()=>{
  const frame={};
  const data={book:bookID,type:'ink',ink:palettes[3][1]};
  const valid={data,source:frame,origin:'null'};
  const from=event=>sampleEvent({...valid,...event},frame,palettes);
  assert.deepEqual(from({}),{type:'ink',ink:palettes[3][1]});
  assert.equal(from({source:{}}),undefined);
  assert.equal(from({origin:'https://dingkang.vercel.app'}),undefined);
  assert.equal(from({data:{...data,book:'other'}}),undefined);
  assert.equal(from({data:{...data,ink:'#666'}}),undefined);
  assert.equal(from({data:null}),undefined);
  assert.equal(from({data:{...data,type:'save'}}),undefined);
  assert.equal(sampleEvent({...valid,source:null},null,palettes),undefined);
});
