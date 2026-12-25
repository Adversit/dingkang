import type {Lens} from './instrument';
import {mountBox} from './music-box-stage';
import {crankDelta, frequencies, release, strikesAt, strip} from './music-box-score';
import {wheel} from './music-box-paper';

export type NowPlaying = {beat: number; playing: boolean; muted: boolean; unavailable: boolean};
export const silence: NowPlaying = {beat:-1, playing:false, muted:false, unavailable:false};

// A short mechanical attack and an inharmonic metal decay. Schedule on the audio
// clock so that a slow WebGL frame cannot stretch a note or lose a beat.
export function pluck(context: AudioContext, pitch: number, at: number, output:AudioNode=context.destination) {
  return pluckAt(context,frequencies[pitch],at,output);
}

export function pluckAt(context:AudioContext,f:number,at:number,output:AudioNode=context.destination) {
  const notes = new Map<OscillatorNode,AudioParam>();
  for (const [ratio, volume, duration] of [[1,.177,1.74],[2.003,.048,.94],[5.31,.021,.27],[3.08,.04,.042]]) {
    const source=context.createOscillator();
    const amp=context.createGain();
    amp.gain.value=0;
    source.frequency.value=f*ratio;
    amp.gain.setValueAtTime(0,at);
    amp.gain.linearRampToValueAtTime(volume,at+.004);
    amp.gain.exponentialRampToValueAtTime(.00001,at+duration);
    source.connect(amp).connect(output);
    source.start(at);
    source.stop(at+duration+.01);
    notes.set(source,amp.gain);
  }
  return notes;
}

export function makePlayer(host: HTMLElement, start: Lens, notify: (status: NowPlaying)=>void) {
  const stage=mountBox(host,start.notes);
  let lens=start;
  let state=silence;
  let audio: AudioContext | undefined;
  const ringing = new Map<OscillatorNode,AudioParam>();
  let position=0;
  let moving=true;
  let hit=-Infinity;
  let animation=0;
  let run: {from:number; time:number; context?:AudioContext} | undefined;
  let drag: {id:number; x:number; y:number; moved:boolean; angle:number|null} | undefined;
  const full=8;

  function update(changes:Partial<NowPlaying>) {
    state={...state,...changes};
    notify(state);
  }
  function stopSound() {
    for (const [note,gain] of ringing) {
      const now=note.context.currentTime;
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(0,now,.004);
      note.stop(now+.022);
    }
    ringing.clear();
  }
  function unlock() {
    if (state.muted || state.unavailable) return;
    try {
      audio ??= new AudioContext();
      if (audio.state!=='running') {
        const attempt=audio;
        void audio.resume().catch(()=>{
          if (attempt===audio) {
            stopSound();
            void audio.close();
            audio=undefined;
            update({unavailable:true});
          }
        });
      }
    } catch {
      update({unavailable:true});
    }
  }
  function sound(index:number, at?:number) {
    if (!audio || state.muted || state.unavailable || document.hidden) return;
    for(const [note,gain] of pluck(audio,lens.notes[index],at??audio.currentTime)) {
      ringing.set(note,gain);
      note.onended=()=>ringing.delete(note);
    }
  }
  function schedule() {
    if (!animation && !document.hidden) animation=requestAnimationFrame(paint);
  }
  function paint() {
    animation=0;
    if (document.hidden) return;
    const now=performance.now();
    if (run) {
      const seconds=run.context ? run.context.currentTime-run.time : (now-run.time)/1000;
      position=Math.min(full,run.from+seconds*lens.tempo/60);
      const beat=strikesAt(position)-1;
      if (beat!==state.beat) {
        hit=now;
        update({beat});
      }
      if (position>=full) {
        run=undefined;
        position=0;
        update({playing:false});
      }
    }
    const age=Math.min(now-hit,1000);
    stage.draw({position:moving || !run ? position : 0,pitch:lens.notes[state.beat]??-1,age,motion:moving});
    if (run || (moving && age<710)) schedule();
  }
  function halt() {
    if (run) {
      run=undefined;
      update({playing:false});
    }
    stopSound();
  }
  function play() {
    if (run) { halt(); return; }
    if (position>=full-1+release) position=0;
    unlock();
    stopSound();
    const clock=audio?.state==='running' ? audio : undefined;
    run={from:position,context:clock,time:clock?.currentTime ?? performance.now()};
    const first=strikesAt(position);
    update({beat:first-1,playing:true});
    const epoch=audio?.currentTime ?? 0;
    for(let i=first;i<full;i++) sound(i,epoch+(i+release-position)*60/lens.tempo);
    schedule();
  }
  function move(delta:number) {
    const previous = strikesAt(position);
    const next = Math.max(0,position+delta);
    const reached = strikesAt(next);
    position=next%full;
    if (reached !== previous) {
      if (reached>previous) {
        const epoch=audio?.currentTime ?? 0;
        for (let i=previous;i<reached;i++) sound(i%full, epoch+(i-previous)*.025);
        hit=performance.now();
      } else hit=-Infinity;
      update({beat:reached ? (reached-1)%full : -1});
    }
    schedule();
  }
  function step(direction:number) {
    halt();
    if (direction>0) unlock();
    const passed=strikesAt(position);
    const target=direction>0 ? passed+release+.05 : Math.max(0,passed-2+release+.05);
    move(target-position);
  }
  function reset() {
    halt();
    position=0;
    hit=-Infinity;
    update({beat:-1});
    schedule();
  }
  function tune(next:Lens, beat=-1) {
    reset();
    lens=next;
    stage.tune(next.notes);
    if (beat>=0) {
      unlock();
      hit=performance.now();
      sound(beat);
      update({beat});
    }
  }
  function mute() {
    const resume=state.playing;
    halt();
    update({muted:state.unavailable ? false : !state.muted, unavailable:false});
    if (resume) play();
    else if (!state.muted) {
      unlock();
      sound(Math.max(0,state.beat));
    }
  }
  function point(event:PointerEvent) {
    const {x,y}=stage.point(event.clientX,event.clientY);
    return {x,y,angle:Math.atan2(y,x),distance:Math.hypot(x,y)};
  }
  function grab(event:PointerEvent) {
    if (!event.isPrimary || event.button!==0) return;
    halt();
    unlock();
    const {x,y,distance,angle}=point(event);
    const turning=distance<=wheel.radius*1.22;
    drag={id:event.pointerId,x,y,moved:false,angle:turning ? angle : null};
    host.setPointerCapture(event.pointerId);
    host.dataset.drag=turning ? 'turn' : 'slide';
  }
  function roll(event:PointerEvent) {
    if (!drag || drag.id!==event.pointerId) return;
    const {x,y,angle,distance}=point(event);
    if (!drag.moved && Math.hypot(x-drag.x,y-drag.y)<1.5) return;
    drag.moved=true;
    if (drag.angle===null) move((drag.x-x)/strip.step);
    else {
      if (distance>wheel.radius*.22) move(crankDelta(angle,drag.angle));
      drag.angle=angle;
    }
    drag.x=x; drag.y=y;
  }
  function drop(event:PointerEvent) {
    if (!drag || drag.id!==event.pointerId) return;
    if (!drag.moved && event.type==='pointerup') step(1);
    drag=undefined;
    delete host.dataset.drag;
  }
  function visibility() {
    if (document.hidden) {
      halt();
      cancelAnimationFrame(animation);
      animation=0;
      drag=undefined;
      delete host.dataset.drag;
    } else schedule();
  }
  // Keep a fast paper pull from arming the browser fling that eats the next tap.
  const takePaper=(event:TouchEvent)=>{if(event.cancelable)event.preventDefault();};
  host.addEventListener('touchstart',takePaper,{passive:false});
  host.addEventListener('pointerdown',grab);
  host.addEventListener('pointermove',roll);
  host.addEventListener('pointerup',drop);
  host.addEventListener('pointercancel',drop);
  host.addEventListener('lostpointercapture',drop);
  document.addEventListener('visibilitychange',visibility);
  return {play, mute, step, tune, halt, reset,
    motion(enabled:boolean) { moving=enabled; schedule(); },
    destroy() {
      document.removeEventListener('visibilitychange',visibility);
      host.removeEventListener('touchstart',takePaper);
      host.removeEventListener('pointerdown',grab);
      host.removeEventListener('pointermove',roll);
      host.removeEventListener('pointerup',drop);
      host.removeEventListener('pointercancel',drop);
      host.removeEventListener('lostpointercapture',drop);
      cancelAnimationFrame(animation);
      stopSound();
      void audio?.close();
      audio=undefined;
      stage.destroy();
    },
  };
}
