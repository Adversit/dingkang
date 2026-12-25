import {sampleRate} from './music-box-hum';

function checkLength(seconds:number){
  if(!Number.isFinite(seconds) || seconds<1 || seconds>12)throw Error('请选 1 至 12 秒的短录音。');
}

// Inspect the local container before allocating a decoded buffer. Our own
// MediaRecorder emits chunks without durations, bounded by the capture timer.
async function lengthOf(file:File,signal:AbortSignal) {
  const audio=new Audio();
  const url=URL.createObjectURL(file);
  audio.preload='metadata';
  try {
    return await new Promise<number>((resolve,reject)=>{
      function finish(){
        clearTimeout(timer);
        signal.removeEventListener('abort',fail);
        audio.onloadedmetadata=audio.onerror=null;
      }
      function fail(){
        finish();
        reject(Error('无法读取时长，请换一段 WAV、MP3 或 M4A。'));
      }
      const timer=setTimeout(fail,5000);
      signal.addEventListener('abort',fail,{once:true});
      audio.onloadedmetadata=()=>{finish();resolve(audio.duration);};
      audio.onerror=fail;
      audio.src=url;
    });
  }finally{
    audio.removeAttribute('src');
    audio.load();
    URL.revokeObjectURL(url);
  }
}

export async function decodeClip(blob:Blob,signal:AbortSignal) {
  if(!blob.size || blob.size>4*1024*1024) throw Error('请选择非空、4 MB 以内的录音。');
  if(blob instanceof File) {
    if(blob.type && !blob.type.startsWith('audio/'))throw Error('请选择音频文件，例如 WAV、MP3 或 M4A。');
    checkLength(await lengthOf(blob,signal));
  }
  const bytes=await blob.arrayBuffer();
  signal.throwIfAborted();
  // Only decode and resample. No offline audio rendering or output device.
  const decoder=new OfflineAudioContext(1,1,sampleRate);
  const decoded=await decoder.decodeAudioData(bytes).catch(()=>{throw Error('无法解码，请试试 WAV 或 MP3 文件。');});
  signal.throwIfAborted();
  checkLength(decoded.duration);
  if(decoded.numberOfChannels>2)throw Error('请用单声道或立体声的单旋律录音。');
  const pcm=decoded.getChannelData(0);
  if(decoded.numberOfChannels===2){
    const right=decoded.getChannelData(1);
    for(let i=0;i<pcm.length;i++)pcm[i]=(pcm[i]+right[i])*.5;
  }
  return pcm;
}

// The sole caller is the explicit "开始录音" action, never the dialog mount.
export async function recordClip(signal:AbortSignal,onStart:(stop:()=>void)=>void) {
  if(typeof MediaRecorder==='undefined'||!navigator.mediaDevices?.getUserMedia)
    throw Error('此处无法使用麦克风，可选本地录音或试听示例。');
  const stream=await navigator.mediaDevices.getUserMedia({audio:true,video:false}).catch(()=>{
    throw Error('没有获得麦克风，请检查权限或选本地录音。');
  });
  const release=()=>stream.getTracks().forEach(track=>track.stop());
  let timer=0;
  try {
    signal.throwIfAborted();
    const recorder=new MediaRecorder(stream);
    const chunks:Blob[]=[];
    const stop=()=>{
      if(recorder.state==='recording')recorder.stop();
      release();
    };
    signal.addEventListener('abort',stop,{once:true});
    try {
      return await new Promise<Blob>((resolve,reject)=>{
        recorder.ondataavailable=e=>chunks.push(e.data);
        recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType}));
        recorder.onerror=()=>reject(Error('录音中断，请重新录制或选本地录音。'));
        recorder.start();
        timer=window.setTimeout(stop,8000);
        onStart(stop);
      });
    } finally {
      signal.removeEventListener('abort',stop);
    }
  }finally{
    clearTimeout(timer);
    release();
  }
}
