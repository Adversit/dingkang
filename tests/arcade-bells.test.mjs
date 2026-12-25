import assert from 'node:assert/strict';
import test from 'node:test';
import {Archery} from '../public/apps/pocket-arcade-ten/games/archery.mjs';
import {Relay} from '../public/apps/pocket-arcade-ten/relay.mjs';
import {ArcadeSound} from '../public/apps/pocket-arcade-ten/sound.mjs';
import {beat,bellWave,bellScore,pitches,performanceAudio,sampleRate} from '../public/apps/pocket-arcade-ten/score.mjs';

const phrase=[2,1,0,0,1,2,2,0,1,0,0,0];
const rests=phrase.map(()=>false);

test('a collected melody can be rushed or played to three progressively shorter counts',()=>{
  const cues=[], strikes=[];
  const song=new Archery({phrase,cue:(...args)=>cues.push(args),sound:(...args)=>strikes.push(args)});
  const fast=new Archery({phrase});
  song.update(200);
  assert.deepEqual(cues,[]);
  for(const [i,n] of phrase.entries()) {
    const steps=i<4?6:i<8?5:4;
    assert.equal(song.period*.75,steps*beat);
    if(i)song.update(steps*beat);
    song.action(String(n));
    fast.action(String(n));
    assert.equal(song.score-fast.score,i*80);
  }
  assert.deepEqual(cues,phrase.slice(1).map((note,i)=>[i+1,note]));
  assert.deepEqual(strikes.slice(0,12).map(s=>s[2]),song.accents);
  assert.deepEqual(song.accents,phrase.map((_,i)=>i!==0));
  assert.deepEqual(fast.accents,rests);
  assert.deepEqual(song.played,fast.played);
  assert.equal(fast.score,1590);
  assert.equal(song.hearts,3);
});

test('a missed cue repeats the pending note, and retry never carries an accent or stale hit',()=>{
  const cues=[];
  const run=new Relay({practice:'archery',cue:(...args)=>cues.push(args)});
  run.phrase=phrase;
  run.start();
  run.game.action('2');
  run.tick(beat*6);
  run.game.action('1');
  run.game.action('2');
  run.tick(run.game.period);
  run.game.action('1');
  assert.equal(run.state,'lost');
  assert.deepEqual(cues,[[1,1],[2,0],[2,0],[2,0]]);
  assert.deepEqual(run.game.accents,[false,true]);
  run.retry();
  assert.equal(run.game.target,2);
  assert.deepEqual(run.game.accents,[]);
  assert.deepEqual(run.game.played,[]);
  assert.equal(run.game.started,false);
  assert.equal(run.game.hearts,3);
});

test('beat scheduling restarts at a press, skips elapsed subdivisions on resume, and respects both switches',t=>{
  const original=globalThis.document;
  globalThis.document={hidden:false};
  t.after(()=>{globalThis.document=original;});
  const sound=new ArcadeSound({music:100,sfx:0,score:'bells'});
  let disconnected=0;
  const starts=[];
  const ctx={currentTime:12,
    createGain:()=>({context:ctx,gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},
      connect(){},disconnect(){disconnected++;}}),
    createOscillator:()=>({frequency:{},connect:t=>t,start:when=>starts.push(when),stop(){}})};
  sound.ctx=ctx;
  sound.cue(1,1);
  assert.equal(starts.at(-1),12+beat*6);
  const count=starts.length;
  sound.playMusic('garden','archery',{hits:4,target:0,started:true,elapsed:1.5*beat});
  assert.equal(disconnected,1);
  assert.ok(Math.abs(starts[count]-(12+.5*beat))<1e-9);
  assert.ok(Math.abs(starts.at(-1)-(12+3.5*beat))<1e-9);
  sound.pause();
  assert.equal(disconnected,2);
  const total=starts.length;
  sound.effect('place',1,true);
  globalThis.document.hidden=true;
  sound.cue(5,1);
  globalThis.document.hidden=false;
  sound.book.music=0;
  sound.cue(5,1);
  assert.equal(starts.length,total);
  sound.book.sfx=100;
  sound.effect('place');
  const voices=starts.length-total;
  sound.effect('place',1,true);
  assert.ok(starts.length>total+voices*2);
  assert.equal(starts.at(-1),12+beat/2);
  sound.pause();
});

function magnitude(samples,offset,key) {
  const omega=2*Math.PI*440*2**((key-69)/12)/sampleRate;
  let re=0,im=0;
  for(let i=0;i<sampleRate*.12;i++) {
    re+=samples[offset+i]*Math.cos(i*omega);
    im+=samples[offset+i]*Math.sin(i*omega);
  }
  return Math.hypot(re,im);
}

test('the WAV has the MIDI melody, exact sample onsets, a fading tail and an optional answering voice',()=>{
  const dry=performanceAudio(phrase,rests);
  const accented=performanceAudio(phrase,rests.map((_,i)=>i===1));
  const stride=beat*sampleRate;
  const at=stride*1.5;
  assert.deepEqual(dry.subarray(0,at),accented.subarray(0,at));
  assert.notDeepEqual(dry.subarray(at,at+500),accented.subarray(at,at+500));
  assert.ok(magnitude(accented,at,57)>magnitude(dry,at,57)*3);
  const wav=Buffer.from(bellWave(accented));
  const midi=bellScore(phrase);
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  assert.equal(wav.readUInt32LE(4),wav.length-8);
  assert.equal(wav.toString('ascii',8,16),'WAVEfmt ');
  assert.equal(wav.readUInt16LE(20),1);
  assert.equal(wav.readUInt16LE(22),1);
  assert.equal(wav.readUInt32LE(24),24000);
  assert.equal(wav.readUInt16LE(34),16);
  assert.equal(wav.toString('ascii',36,40),'data');
  assert.equal(wav.readUInt32LE(40),wav.length-44);
  assert.equal(wav.length,44+2*(11*stride+sampleRate*1.65));
  for(let i=0;i<12;i++) {
    const powers=pitches.map(key=>magnitude(dry,stride*i,key));
    assert.equal(midi[34+8*i],pitches[powers.indexOf(Math.max(...powers))]);
  }
  let peak=0;
  for(let i=0;i<accented.length;i++) {
    assert.equal(wav.readInt16LE(44+i*2),Math.round(accented[i]*32767)||0);
    peak=Math.max(peak,Math.abs(accented[i]));
  }
  assert.ok(peak>.2 && peak<1);
  assert.equal(wav.readInt16LE(wav.length-2),0);
});

test('bad or missing notes and accent slots cannot produce misleading downloads',()=>{
  assert.throws(()=>performanceAudio([],rests),/十二个/);
  assert.throws(()=>performanceAudio(Array(12),rests),/十二个/);
  assert.throws(()=>performanceAudio([...phrase.slice(1),-1],rests),/十二个/);
  assert.throws(()=>performanceAudio(phrase,rests.slice(1)),/合拍/);
  assert.throws(()=>performanceAudio(phrase,[...rests.slice(1),1]),/合拍/);
});
