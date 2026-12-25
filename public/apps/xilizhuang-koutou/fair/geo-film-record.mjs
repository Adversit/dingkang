import {filmScore,filmDuration} from './geo-music.mjs';
import {composeShot} from './geo-film-shots.mjs';

export function recordingTypes(Recorder,audio,webmOnly=false){
  if(!Recorder?.isTypeSupported)return [];
  const mp4=audio?',mp4a.40.2':'',webm=audio?',opus':'';
  const types=[
    ...webmOnly?[]:['video/mp4;codecs=avc1.420028'+mp4,'video/mp4;codecs=avc1'+mp4,'video/mp4'],
    'video/webm;codecs=vp9'+webm,'video/webm;codecs=vp8'+webm,'video/webm',
  ];
  return types.filter(type=>Recorder.isTypeSupported(type));
}

function failure(kind,text,cause){
  return Object.assign(new Error(text,{cause}),{kind});
}

async function prepareScore(audio,signal){
  let timer,cancel;
  try{
    await Promise.race([audio.resume(),new Promise((_,reject)=>{
      timer=setTimeout(()=>reject(Error('音频启动超时')),3200);
      cancel=()=>reject(signal.reason);
      signal.addEventListener('abort',cancel,{once:true});
    })]);
  }finally{
    clearTimeout(timer);
    signal.removeEventListener('abort',cancel);
  }
  signal.throwIfAborted();
  if(audio.state!=='running')throw Error('配乐尚未就绪');
  const buffer=await filmScore(audio,signal);
  signal.throwIfAborted();
  const source=audio.createBufferSource();
  source.buffer=buffer;
  return source;
}

function begin(stream,types,width){
  for(const mimeType of types){
    try{
      const recorder=new MediaRecorder(stream,{mimeType,
        videoBitsPerSecond:width>=1080?9_000_000:5_800_000,audioBitsPerSecond:128_000});
      recorder.start();
      return recorder;
    }catch(error){
      if(error.name!=='NotSupportedError')throw error;
    }
  }
  if(stream.getAudioTracks().length){
    throw failure('audio','此设备无法启动带配乐的视频编码。可重试或只录画面。');
  }
  throw failure('unsupported','此设备无法启动视频编码。可以返回保存明信片。');
}

export async function recordFilm(canvas,atlas,{signal,silent,onTime,webmOnly,compose=composeShot}){
  const types=recordingTypes(globalThis.MediaRecorder,!silent,webmOnly);
  if(!types.length || !canvas.captureStream){
    if(!silent&&canvas.captureStream&&recordingTypes(globalThis.MediaRecorder,false).length){
      throw failure('audio','此设备只支持无声短片。');
    }
    throw failure('unsupported','此浏览器不支持录制短片。可以返回保存明信片。');
  }
  const c=canvas.getContext('2d',{alpha:false});
  if(!c)throw failure('unsupported','无法打开短片画布，可以返回保存明信片。');
  let audio,score,sink,stream,recorder,frame,deadline,cancel;
  let changedView=false;
  try{
    signal.throwIfAborted();
    if(!silent){
      try{
        const Audio=globalThis.AudioContext || globalThis.webkitAudioContext;
        audio=new Audio();
        score=await prepareScore(audio,signal);
        sink=audio.createMediaStreamDestination();
        score.connect(sink);
        if(atlas.monitor)score.connect(audio.destination);
      }catch(error){
        signal.throwIfAborted();
        throw failure('audio','配乐无法启动。可允许声音后重试，或只录画面。',error);
      }
    }
    signal.throwIfAborted();
    changedView=true;
    compose(c,atlas,0,!silent);
    stream=canvas.captureStream(30);
    if(sink)stream.addTrack(sink.stream.getAudioTracks()[0]);
    recorder=begin(stream,types,canvas.width);
    const chunks=[];
    const started=performance.now();
    // Audio and view advance on one real-time take. Never fast-forward a hidden tab.
    const result=await new Promise((resolve,reject)=>{
      let finished=false,painted=-1;
      cancel=()=>reject(signal.reason);
      signal.addEventListener('abort',cancel,{once:true});
      const failed=cause=>reject(failure(recorder.mimeType.startsWith('video/mp4')?'mp4':'recorder',
        '本次录制没有完成，请重试或保存图片。',cause));
      recorder.onerror=event=>failed(event.error);
      recorder.ondataavailable=event=>{if(event.data.size)chunks.push(event.data);};
      recorder.onstop=()=>{
        if(!finished||!chunks.length){failed();return;}
        const mime=recorder.mimeType || chunks[0].type;
        const blob=new Blob(chunks,{type:mime});
        resolve({blob,extension:mime.startsWith('video/mp4')?'mp4':'webm'});
      };
      if(audio)audio.onstatechange=()=>{
        if(!finished&&audio.state!=='running')reject(failure('audio','声音已中断。可重试或只录画面。'));
      };
      deadline=setTimeout(()=>failed(Error('编码超时')),(filmDuration+6)*1000);
      score?.start();
      function step(){
        if(signal.aborted)return;
        if(document.hidden){reject(failure('hidden','已取消录制，请回到此页后重新开始。'));return;}
        const elapsed=(performance.now()-started)/1000;
        if(elapsed>20){reject(failure('timeout','设备繁忙，未能按时录完。请重试或换用平面图。'));return;}
        const t=Math.min(elapsed,filmDuration);
        const tick=Math.floor(t*24);
        try{
          if(tick!==painted){
            compose(c,atlas,t,!silent);
            painted=tick;
            onTime(t);
          }
          if(t>=filmDuration){
            finished=true;
            recorder.stop();
            return;
          }
        }catch(error){failed(error);return;}
        frame=requestAnimationFrame(step);
      }
      frame=requestAnimationFrame(step);
    });
    return result;
  }finally{
    cancelAnimationFrame(frame);
    clearTimeout(deadline);
    if(cancel)signal.removeEventListener('abort',cancel);
    if(recorder){
      recorder.onstop=recorder.onerror=recorder.ondataavailable=null;
      if(recorder.state!=='inactive')recorder.stop();
    }
    for(const track of stream?.getTracks() || [])track.stop();
    if(audio){
      audio.onstatechange=null;
      score?.disconnect();
      sink?.disconnect();
      for(const track of sink?.stream.getTracks() || [])if(track.readyState!=='ended')track.stop();
      if(audio.state!=='closed')void audio.close();
    }
    if(changedView)atlas.restore();
  }
}
