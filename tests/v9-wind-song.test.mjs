import test from 'node:test';
import assert from 'node:assert/strict';
import {flight} from '../public/apps/xilizhuang-koutou/corridor/flight.mjs';
import {demoSong,renderSong,saveWave,changePitch,beatAt,pluck} from '../public/apps/xilizhuang-koutou/corridor/wind-song.mjs';

function flown(players) {
  const run=flight(5322,players);
  for(const gate of run.state.gates){
    gate.lanes.forEach((lane,id)=>run.steer(id,lane));
    run.advance(gate.m);
  }
  run.advance(5322);
  return run.state;
}

test('one pass through each gate records played pitches without affecting the four seals',()=>{
  for(const players of [1,2]){
    const {song,gates,score,seals,hits}=flown(players);
    assert.equal(score,3490);
    assert.equal(seals.length,4);
    assert.equal(hits,20);
    assert.deepEqual(song,gates.map(gate=>[...gate.lanes,3]));
  }
  const run=flight(5322,2);
  run.steer(0,1);
  run.steer(1,-1);
  run.advance(run.state.gates[4].m);
  run.advance(run.state.gates[1].m);
  assert.deepEqual(run.state.song,[[1,-1,0],[1,-1,3],[1,-1,0],[1,-1,2],[1,-1,1]]);
  run.steer(0,-1);
  assert.equal(run.state.song[0][0],1);
  run.advance(5322);
  run.advance(5322);
  assert.equal(run.state.song.length,20);
  assert.equal(flight(5322,1).state.song.length,0);
});

test('the red wing and blue wing can change pitch independently and return to the original',()=>{
  const original=flown(2).song;
  const edit=changePitch(original,0,1);
  assert.deepEqual(edit[0],[0,1,3]);
  assert.deepEqual(original[0],[0,0,3]);
  assert.deepEqual(changePitch(changePitch(edit,0,1),0,1),original);
  assert.equal(demoSong.length,20);
  assert.equal(beatAt(0),0);
  assert.equal(beatAt(.37),0);
  assert.equal(beatAt(.375),1);
  assert.equal(beatAt(1.875),5);
  assert.equal(beatAt(7.999),19);
  assert.equal(beatAt(8),-1);
  assert.ok(pluck(0,0,1).some(n=>Math.abs(n)>.01));
});

test('the exact 8 second master and mono WAV have every attack, a clean tail and independent pilot edits',()=>{
  const original=flown(1).song,pcm=renderSong(original);
  assert.equal(pcm.length,384000);
  assert.deepEqual(renderSong(flown(2).song),pcm);
  let peak=0;
  for (const sample of pcm)peak=Math.max(peak,Math.abs(sample));
  assert.ok(peak>.55&&peak<.99);
  assert.ok(Math.abs(pcm[0])<.0001&&Math.abs(pcm.at(-1))<.0001);
  for(let i=0;i<20;i++){
    const start=i*18000;
    assert.ok(pcm.subarray(start,start+6000).some(n=>Math.abs(n)>.09),String(i));
  }
  for (const id of [0,1]) {
    const changed=renderSong(changePitch(original,18,id));
    assert.ok(changed.subarray(18*18000,19*18000).some((n,i)=>Math.abs(n-pcm[i+18*18000])>.02));
  }
  const wav=Buffer.from(saveWave(pcm));
  assert.equal(wav.byteLength,44+768000);
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  assert.equal(wav.readUInt32LE(4),wav.length-8);
  assert.equal(wav.toString('ascii',8,16),'WAVEfmt ');
  assert.equal(wav.readUInt16LE(22),1);
  assert.equal(wav.readUInt32LE(24),48000);
  assert.equal(wav.readUInt16LE(34),16);
  assert.equal(wav.readUInt32LE(40),768000);
  for(let i=0;i<pcm.length;i+=31)assert.ok(Math.abs(wav.readInt16LE(44+2*i)/32767-pcm[i])<=1/32767);
});
