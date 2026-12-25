import assert from 'node:assert/strict';
import {test} from 'node:test';
import {frequencies, holes} from '../lib/astra/music-box-score.ts';
import {samplePhrase,sampleRate,transcribe} from '../lib/astra/music-box-hum.ts';

function sing(notes,{lengths=notes.map(()=>.5),gap=.09,vibrato=0,transpose=1}={}) {
  const duration=lengths.reduce((a,b)=>a+b,.5);
  const pcm=new Float32Array(Math.round(duration*sampleRate));
  let start=.2;
  for(const [i,degree] of notes.entries()) {
    let theta=0;
    const hz=frequencies[degree]*transpose;
    const n=Math.round((lengths[i]-gap)*sampleRate);
    if(degree!==null)for(let t=0;t<n;t++){
      theta+=2*Math.PI*hz*(1+vibrato*Math.sin(30*t/sampleRate))/sampleRate;
      const envelope=Math.min(1,t/350,(n-t)/410);
      pcm[Math.round(start*sampleRate)+t]=(.17*Math.sin(theta)+.24*Math.sin(2*theta)+.06*Math.cos(3*theta))*envelope;
    }
    start+=lengths[i];
  }
  return transcribe(pcm,frequencies);
}
const keys=phrase=>phrase.slots.map(t=>t?.key??null);

test('uneven onset timing survives a louder second harmonic and a 120 ms final note',()=>{
  const notes=[0,1,2,3,4,5,6,7];
  const lengths=[.63,.77,.58,.66,.47,.35,.32,.21];
  const phrase=sing(notes,{lengths,vibrato:.018,transpose:.5});
  assert.equal(phrase.captures,8);
  assert.equal(phrase.octave,1);
  assert.deepEqual(keys(phrase),notes);
  assert.equal(phrase.tempo,111);
  assert.equal(phrase.clippedTempo,false);
  let time=.2;
  for(const [i,slot] of phrase.slots.entries()){
    assert.ok(Math.abs(slot.start/100-time)<.035,JSON.stringify({slot,time}));
    assert.ok(Math.abs(slot.pitch-48-[0,2,4,7,9,12,14,16][i])<.3);
    time+=lengths[i];
  }
  assert.deepEqual(holes(keys(phrase)).map(h=>h.x),[48,60,72,84,96,108,120,132]);
});

test('legato notes need no silent gap and a sung repetition can return to its tooth',()=>{
  const scale=[0,1,2,3,4,5,6,7];
  assert.deepEqual(keys(sing(scale,{gap:0})),scale);
  const repeated=[0,0,4,4,2,2,1,1];
  assert.deepEqual(keys(sing(repeated,{gap:.075})),repeated);
  assert.deepEqual(keys(sing(Array(8).fill(0))),Array(8).fill(0));
});

test('a missing onset remains a hole to repair, and one long tone stays one tone',()=>{
  const short=[0,3,2,null,4,3,1,0];
  const phrase=sing(short);
  assert.equal(phrase.captures,7);
  assert.deepEqual(keys(phrase),short);
  assert.deepEqual(keys(sing([5],{lengths:[3.5]})),[5,null,null,null,null,null,null,null]);
  assert.throws(()=>transcribe(new Float32Array(sampleRate*3),frequencies),/音高/);
  assert.throws(()=>transcribe(new Float32Array(sampleRate-1),frequencies),/12/);
  assert.throws(()=>transcribe(new Float32Array(sampleRate*12+1),frequencies),/12/);
  let random=1;
  const noise=Float32Array.from({length:sampleRate*3},()=>{
    random=(random*16807)%2147483647;
    return random/2147483647-.5;
  });
  assert.throws(()=>transcribe(noise,frequencies),/音高/);
});

test('extra ornaments are disclosed, first and last stay audible, tempo respects Lens',()=>{
  const phrase=sing([0,3,2,1,2,4,5,6,4,7],{lengths:[.3,.24,.33,.3,.28,.32,.3,.33,.21,.28]});
  assert.equal(phrase.captures,10);
  assert.deepEqual(keys(phrase),[0,2,1,2,4,5,6,7]);
  assert.equal(phrase.tempo,144);
  assert.equal(phrase.clippedTempo,true);
  const low=sing([0,2,3,4,3,2,1,0],{lengths:Array(8).fill(1.1),transpose:.25});
  assert.equal(low.tempo,60);
});

test('the local sample has a measurable contour and B3 is visibly rounded to C5',()=>{
  const phrase=transcribe(samplePhrase(),frequencies);
  assert.deepEqual(keys(phrase),[0,2,3,5,4,3,1,0]);
  assert.equal(phrase.octave,1);
  assert.deepEqual(phrase.slots.map(t=>t.adjusted),[false,false,false,true,false,false,false,false]);
  assert.ok(phrase.contour[38]>47 && phrase.contour[38]<49);
  assert.equal(phrase.contour[0],null);
});
