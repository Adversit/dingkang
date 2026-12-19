import assert from 'node:assert/strict';
import test from 'node:test';
import {soundtrack} from '../lib/short-games/audio.ts';

test('one user-unlocked audio context handles mute, pause, resume and release',()=>{
  let started=0,closed=0,contexts=0;
  globalThis.AudioContext=class {
    currentTime=0;state='running';
    constructor(){contexts++;}
    createOscillator(){return {frequency:{},connect:dest=>dest,start(){started++;},stop(){}};}
    createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
    async resume(){this.state='running';}
    suspend(){this.state='suspended';}
    close(){closed++;}
  };
  try{
    const audio=soundtrack({melody:[60,0,65,67],bpm:110},assert.fail);
    audio.tick();
    assert.equal(contexts,0);
    audio.unlock();
    audio.tick();
    assert.equal(started,2);
    audio.setEnabled(false);
    audio.chime(72);
    audio.tick();
    assert.equal(started,2);
    audio.setEnabled(true);
    audio.unlock();
    audio.chime(72);
    assert.equal(started,3);
    audio.pause();
    audio.dispose();
    assert.equal(contexts,1);
    assert.equal(closed,1);
  } finally {delete globalThis.AudioContext;}
});

test('coastal surf uses one stereo buffer per play session, rescue uses a separate mallet timbre',t=>{
  const sounds=[];
  let waveBuffers=0,waves=0;
  const random=t.mock.method(Math,'random',()=>.5);
  const sessions=[];
  class Session {
    currentTime=0;
    state='running';
    constructor(){sessions.push(this);}
    createOscillator(){
      const tone={frequency:{},connect:target=>target,start(){sounds.push([tone.type,tone.frequency.value]);},stop(){}};
      return tone;
    }
    createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}},connect(){}};}
    createBuffer(channels,length,frequency){
      waveBuffers++;
      assert.equal(channels,2);
      assert.ok(length/frequency>1);
      const tracks=Array.from({length:channels},()=>new Float32Array(length));
      return {getChannelData:n=>tracks[n]};
    }
    createBufferSource(){
      const source={connect:target=>target,start(){
        const left=source.buffer.getChannelData(0);
        const right=source.buffer.getChannelData(1);
        assert.ok(left.some(s=>Math.abs(s)>.001));
        assert.ok(!left.every((s,i)=>right[i]===s));
        waves++;
      },stop(){}};
      return source;
    }
    suspend(){this.state='suspended';}
    close(){this.state='closed';}
  }
  globalThis.AudioContext=Session;
  t.after(()=>{delete globalThis.AudioContext;});
  const game={bpm:100,melody:[69,73,76,0,78,76,71,68]};
  const ocean=soundtrack({...game,arrangement:'coast'},assert.fail);
  ocean.unlock();
  ocean.tick();
  const ship=sounds.splice(0);
  assert.equal(waves,1);
  for(let i=1;i<=42;i++){
    sessions[0].currentTime=i*.1;
    ocean.tick(220);
  }
  assert.ok(waves>=2);
  assert.equal(waveBuffers,1);
  ocean.dispose();
  assert.equal(sessions[0].state,'closed');
  const garden=soundtrack({...game,arrangement:'grove'},assert.fail);
  sounds.length=0;
  garden.unlock();
  garden.tick();
  assert.notDeepEqual(sounds,ship);
  assert.equal(waveBuffers,1);
  assert.equal(random.mock.callCount(),0);
  garden.dispose();
});
