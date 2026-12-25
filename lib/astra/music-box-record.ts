import type {Lens} from './instrument';
import {pluck} from './music-box-player';
import {recordingTypes,sequence,type Sequence} from './music-box-film-time';

type Take = {
  motion:boolean;
  muted:boolean;
  webmOnly:boolean;
  signal:AbortSignal;
  progress:(portion:number,secondsLeft:number)=>void;
};
type Artwork=ReturnType<typeof import('./music-box-film-art').nightMusic>;
export type Keepsake={file:File;qr:boolean;notice:string;retry?:'format'|'sound'};

function startRecorder(stream:MediaStream,types:string[],width:number) {
  for(const mimeType of types){
    try{
      const recorder=new MediaRecorder(stream,{mimeType,audioBitsPerSecond:160000,
        videoBitsPerSecond:width===1080?8_000_000:4_600_000});
      recorder.start();
      return recorder;
    }catch(error){
      if(!(error instanceof DOMException&&error.name==='NotSupportedError'))throw error;
    }
  }
  throw Error('编码不可用');
}

async function playTake(canvas:HTMLCanvasElement,art:Artwork,lens:Lens,plan:Sequence,audio:AudioContext,
  types:string[],{signal,muted,progress}:Take) {
  let recorder:MediaRecorder|undefined;
  let stream:MediaStream|undefined;
  let output:MediaStreamAudioDestinationNode|undefined;
  let frame=0,deadline=0,abort:(()=>void)|undefined;
  try {
    art.paint(0);
    // Paint at the desired cadence below. A second capture timer can skip the
    // exact frame that introduces a strike, especially while the encoder warms up.
    stream=canvas.captureStream();
    output=audio.createMediaStreamDestination();
    const mix=audio.createGain();
    mix.connect(output);
    if(!muted)mix.connect(audio.destination);
    stream.addTrack(output.stream.getAudioTracks()[0]);
    const encoder=recorder=startRecorder(stream,types,canvas.width);
    const chunks:Blob[]=[];
    return await new Promise<File>((resolve,reject)=>{
      let complete=false,painted:number|undefined;
      const framesPerBeat=Math.round(plan.beat*30);
      const fail=()=>reject(Error('录制中断'));
      abort=()=>reject(signal.reason);
      signal.addEventListener('abort',abort,{once:true});
      encoder.onerror=fail;
      encoder.ondataavailable=({data})=>{ if(data.size)chunks.push(data); };
      encoder.onstop=()=>{
        if(!complete||!chunks.length){fail();return;}
        const ext=(encoder.mimeType||chunks[0].type).startsWith('video/mp4')?'mp4':'webm';
        resolve(new File(chunks,'八音盒-'+lens.tempo+'bpm.'+ext,{type:'video/'+ext}));
      };
      audio.onstatechange=()=>{if(!complete&&audio.state!=='running')fail();};
      deadline=window.setTimeout(fail,(plan.duration+5)*1000);
      // The same Web Audio clock drives this take's camera and every scheduled note.
      const epoch=audio.currentTime;
      for(const [i,at] of plan.attacks.entries())pluck(audio,lens.notes[i],epoch+at,mix);
      function draw(){
        if(signal.aborted||document.hidden){fail();return;}
        try {
          const t=audio.currentTime-epoch;
          // Every attack starts its own frame. Avoid rounding it into the
          // previous beat when the metronome does not divide 30 Hz exactly.
          const tick=Math.floor((t-plan.attacks[0])/plan.beat*framesPerBeat);
          if(tick!==painted){
            art.paint(t);
            progress(Math.min(1,t/plan.duration),Math.ceil(Math.max(0,plan.duration-t)));
            painted=tick;
          }
          if(t>=plan.duration){
            complete=true;
            encoder.stop();
          } else frame=requestAnimationFrame(draw);
        }catch(error){reject(error);}
      }
      draw();
    });
  } finally {
    window.clearTimeout(deadline);
    cancelAnimationFrame(frame);
    if(abort)signal.removeEventListener('abort',abort);
    audio.onstatechange=null;
    if(recorder){
      recorder.onstop=recorder.onerror=recorder.ondataavailable=null;
      if(recorder.state!=='inactive')recorder.stop();
    }
    stream?.getTracks().forEach(track=>track.stop());
    output?.stream.getTracks().forEach(track=>{if(track.readyState!=='ended')track.stop();});
  }
}

async function unlock(audio:AudioContext, signal:AbortSignal){
  let timeout=0,cancel:(()=>void)|undefined;
  try{
    await Promise.race([audio.resume(),new Promise<never>((_,reject)=>{
      cancel=()=>reject(signal.reason);
      signal.addEventListener('abort',cancel,{once:true});
      timeout=window.setTimeout(()=>reject(Error('声音启动超时')),3500);
    })]);
    if(audio.state!=='running')throw Error('声音尚未启动');
  }finally{
    clearTimeout(timeout);
    if(cancel)signal.removeEventListener('abort',cancel);
  }
}

export async function recordMusic(canvas:HTMLCanvasElement,lens:Lens,take:Take):Promise<Keepsake> {
  const {signal,motion,webmOnly}=take;
  signal.throwIfAborted();
  const types=recordingTypes(globalThis.MediaRecorder,webmOnly);
  const plan=sequence(lens.tempo);
  let audio:AudioContext|undefined;
  let notice='';
  let retry:Keepsake['retry'];
  function close(){
    if(audio&&audio.state!=='closed')void audio.close();
  }
  signal.addEventListener('abort',close,{once:true});
  try {
    // Unlock during the user's click, before loading the optional artwork.
    if(!types.length||!HTMLCanvasElement.prototype.captureStream)notice='此浏览器不能录视频。';
    else{
      try{
        audio=new AudioContext();
        await unlock(audio,signal);
      }catch{
        signal.throwIfAborted();
        notice='声音未能启动。';
        retry='sound';
      }
    }
    signal.throwIfAborted();
    const {nightMusic}=await import('./music-box-film-art');
    signal.throwIfAborted();
    const art=nightMusic(canvas,lens,plan,motion);
    if(audio&&!notice){
      try{
        const file=await playTake(canvas,art,lens,plan,audio,types,take);
        return {file,qr:art.qr,notice:''};
      }catch{
        signal.throwIfAborted();
        notice='短片未录完。';
        retry='format';
      }
    }
    art.paint(plan.duration);
    const image=await new Promise<Blob|null>(done=>canvas.toBlob(done,'image/png'));
    signal.throwIfAborted();
    if(!image)throw Error('无法保存画面');
    return {file:new File([image],'八音盒-'+lens.tempo+'bpm.png',{type:'image/png'}),qr:art.qr,notice,retry};
  }finally{
    signal.removeEventListener('abort',close);
    close();
  }
}
