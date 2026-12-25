import assert from 'node:assert/strict';
import {test} from 'node:test';
import {samplePhrase,transcribe} from '../lib/astra/music-box-hum.ts';
import {frequencies,midiFile,tones} from '../lib/astra/music-box-score.ts';
import {comparison,wavePeaks} from '../lib/astra/music-box-sound.ts';

const phrase=transcribe(samplePhrase(),frequencies);
const score=phrase.slots.map(slot=>slot.key);

test('the waveform preserves silence, relative peaks of either sign, and the last partial bin',()=>{
  const pcm=Float32Array.of(0,0,.5,.1,.1,-.25,0,0,-1);
  assert.deepEqual(wavePeaks(pcm,4),[0,.5,.25,1]);
  const peaks=wavePeaks(samplePhrase(),250);
  assert.equal(peaks[0],0);
  assert.ok(peaks[13]>.25 && peaks[13]<.4);
  assert.equal(peaks[32],0); // silence from 610 to 690 ms
  assert.equal(peaks[248],0);
});

test('three beats on each side of the comparison share a clock and register, correcting the middle B',()=>{
  const events=comparison(phrase,score,3,frequencies);
  assert.deepEqual(events.map(e=>e.beat),[2,3,4,2,3,4]);
  assert.deepEqual(events.map(e=>e.after),[false,false,false,true,true,true]);
  assert.ok(Math.abs(events[1].hz-493.88)<3);
  assert.equal(events[4].hz,frequencies[5]);
  const delta=events[1].at-events[0].at;
  assert.ok(Math.abs(events[4].at-events[3].at-delta)<1e-8);
  assert.ok(events[3].at-events[2].at>delta);
  const edit=score.with(3,4);
  const second=comparison(phrase,edit,3,frequencies);
  assert.equal(second[1].hz,events[1].hz);
  assert.equal(second[4].hz,440);
  assert.equal(phrase.slots[3].key,5);
  assert.deepEqual(comparison(phrase,score,0,frequencies).map(e=>e.beat),[0,1,2,0,1,2]);
  assert.deepEqual(comparison(phrase,score,7,frequencies).map(e=>e.beat),[5,6,7,5,6,7]);
});

test('manual fill cannot invent a reference pitch for either half of the comparison',()=>{
  const gap={...phrase,slots:phrase.slots.with(3,null)};
  assert.deepEqual(comparison(gap,score,3,frequencies),[]);
  const near=comparison(gap,score,2,frequencies);
  assert.deepEqual(near.map(e=>e.beat),[1,2,1,2]);
  assert.ok(near.every(e=>e.hz>0 && Number.isFinite(e.at)));
});

test('music box SMF 0 encodes only eight playable notes, the edited tempo and a complete end event',()=>{
  for(const tempo of [60,97,144]){
    const notes=score.with(3,4);
    const b=Buffer.from(midiFile(notes,tempo));
    assert.equal(b.toString('ascii',0,4),'MThd');
    assert.equal(b.readUInt32BE(4),6);
    assert.equal(b.readUInt16BE(8),0);
    assert.equal(b.readUInt16BE(10),1);
    const ppq=b.readUInt16BE(12);
    assert.equal(b.toString('ascii',14,18),'MTrk');
    assert.equal(b.readUInt32BE(18),b.length-22);
    assert.equal(b.toString('hex',22,26),'00ff5103');
    assert.equal(b.readUIntBE(26,3),Math.round(60000000/tempo));
    assert.equal(b.toString('hex',29,32),'00c00a');
    let pos=32,ticks=0;
    const events=[];
    while(b[pos+1]!==255){
      const dt=b[pos++],type=b[pos++],pitch=b[pos++],velocity=b[pos++];
      assert.ok(dt<128);
      ticks+=dt;
      if(type===144){
        assert.ok(velocity>0 && velocity<128);
        events.push([pitch,ticks]);
      }else{
        assert.equal(type,128);
        assert.equal(pitch,events.at(-1)[0]);
        assert.ok(ticks>events.at(-1)[1] && ticks<events.at(-1)[1]+ppq);
      }
    }
    assert.deepEqual(events.map(([note])=>note),[60,64,67,69,69,67,62,60]);
    assert.deepEqual(events.map(([,t])=>t),notes.map((_,i)=>i*ppq));
    assert.equal(ticks+b[pos],8*ppq);
    assert.equal(b.toString('hex',pos+1),'ff2f00');
    assert.deepEqual(notes.map(n=>tones[n]),['C4','E4','G4','A4','A4','G4','D4','C4']);
  }
});
