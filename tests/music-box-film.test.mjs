import assert from 'node:assert/strict';
import {test} from 'node:test';
import {sequence,frameAt,recordingTypes,tapePosition} from '../lib/astra/music-box-film-time.ts';
import {release,strikesAt} from '../lib/astra/music-box-score.ts';

test('all supported tempi open on a still, strike exactly eight holes, then hold the card',()=>{
  for(let tempo=60;tempo<=144;tempo++){
    const plan=sequence(tempo);
    assert.equal(plan.attacks.length,8);
    assert.ok(plan.duration>6.5 && plan.duration<12);
    assert.ok(plan.duration-plan.coda>2.5);
    assert.equal(frameAt(plan,0,true).beat,-1);
    assert.equal(frameAt(plan,plan.coda-.001,true).ending,false);
    assert.equal(frameAt(plan,plan.coda,true).ending,true);
    for(const [i,at] of plan.attacks.entries()){
      const active=frameAt(plan,at,true);
      assert.equal(active.beat,i);
      assert.equal(active.age,0);
      assert.equal(active.light,1);
      assert.equal(frameAt(plan,at-.00001,true).beat,i-1);
      assert.equal(strikesAt(active.elapsed+release+.00001),i+1);
      if(i)assert.ok(Math.abs((at-plan.attacks[i-1])-60/tempo)<1e-9);
    }
    const tail=frameAt(plan,plan.duration+.1,true);
    assert.equal(tail.beat,7);
    assert.ok(tail.age>2.8);
  }
});

test('a cold encoder can miss the first second while the tape reaches its playing speed smoothly',()=>{
  for(let tempo=60;tempo<=144;tempo++){
    const plan=sequence(tempo);
    const at=(time)=>tapePosition(frameAt(plan,time,true).elapsed,release);
    const first=plan.attacks[0];
    assert.equal(first,1.2);
    assert.equal(frameAt(plan,1.05,true).beat,-1);
    assert.equal(at(0),0);
    assert.equal(at(first),release);
    assert.ok(at(first-plan.beat*release)>0);
    const left=(at(first)-at(first-.00001))/.00001;
    const right=(at(first+.00001)-at(first))/.00001;
    assert.ok(Math.abs(left-right)<.0001);
    assert.equal(at(plan.duration),8);
  }
});

test('reduced motion leaves the mechanism still and the selected note in sync',()=>{
  const plan=sequence(97);
  for(const [i,at] of plan.attacks.entries()){
    const frame=frameAt(plan,at+.18,false);
    assert.equal(frame.beat,i);
    assert.equal(frame.seconds,0);
    assert.equal(frame.light,0);
    assert.equal(frame.elapsed,0);
  }
  assert.equal(frameAt(plan,plan.duration,false).ending,true);
});

test('pick a playable container with audio or an explicit alternative',()=>{
  const both={isTypeSupported:()=>true};
  assert.deepEqual(recordingTypes(undefined),[]);
  assert.deepEqual(recordingTypes({}),[]);
  assert.deepEqual(recordingTypes({isTypeSupported:()=>false}),[]);
  assert.equal(recordingTypes(both)[0],'video/mp4;codecs=avc1.420028,mp4a.40.2');
  assert.deepEqual(recordingTypes(both,true),['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm']);
  assert.deepEqual(recordingTypes({isTypeSupported:t=>t.endsWith('vp8,opus')}),['video/webm;codecs=vp8,opus']);
});
