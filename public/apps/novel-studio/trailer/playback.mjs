import {soundtrack} from './deliver.mjs';

// Both clocks start from the requested point, including after a seek. A play
// that was interrupted while preparing audio never starts a second voice.
export function player(draw, onState, failure){
  let sound,source,frame,token,clock,offset=0;
  function pause(){
    if(!token)return;
    token=null;
    cancelAnimationFrame(frame);
    if(source){
      source.stop();
      source.disconnect();
      source=null;
    }
    if(sound?.state==='running')void sound.suspend();
    clock=null;
    onState(false);
  }

  async function play(project){
    pause();
    if(document.hidden)return;
    if(offset>=project.seconds-1/60){offset=0;draw(offset);}
    const pending=token={};
    onState(true);
    try{
      if(project.music){
        sound??=new AudioContext();
        const [,buffer]=await Promise.all([sound.resume(),soundtrack(project)]);
        if(token!==pending||document.hidden){
          if(!token&&sound.state==='running')void sound.suspend();
          return;
        }
        source=sound.createBufferSource();
        source.buffer=buffer;
        source.connect(sound.destination);
        source.start(0,offset);
        clock=()=>sound.currentTime;
      }else{
        clock=()=>performance.now()/1000;
      }
      const origin=clock()-offset;
      const tick=()=>{
        offset=Math.min(project.seconds,clock()-origin);
        draw(offset);
        if(offset>=project.seconds)pause();
        else frame=requestAnimationFrame(tick);
      };
      tick();
    }catch(error){
      if(token===pending){
        pause();
        failure(error);
      }
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);
  return {
    play,pause,
    get playing(){return !!token;},
    get time(){return offset;},
    seek(t){
      pause();offset=t;draw(t);
    },
    toggle(project){if(token)pause();else void play(project);},
  };
}
