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
