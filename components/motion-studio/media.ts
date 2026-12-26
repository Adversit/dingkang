import { type Clip, type Painter, samples } from './project';

export function printableClip(clip:Clip) {
  const preset=samples[clip.template];
  return {...clip,title:clip.title.trim()||preset.title,signature:clip.signature.trim()||preset.signature};
}

export function drawFrame(paint:Painter,clip:Clip) {
  const printable=printableClip(clip);
  return (ctx:CanvasRenderingContext2D,seconds:number)=>{
    ctx.save();
    try{
      ctx.clearRect(0,0,ctx.canvas.width,ctx.canvas.height);
      paint(ctx,seconds,printable);
    } finally {ctx.restore();}
  };
}
export function still(paint:Painter,clip:Clip,time:number){
  const canvas=document.createElement('canvas');
  canvas.width=clip.portrait?720:1280;canvas.height=clip.portrait?1280:720;
  const ctx=canvas.getContext('2d');
  if(!ctx)throw Error('无法打开画布。');
  drawFrame(paint,clip)(ctx,time);
  return new Promise<Blob>((resolve,reject)=>canvas.toBlob(blob=>{
    if(blob?.size)resolve(blob);else reject(Error('浏览器无法导出这张图片。'));
  },'image/png'));
}

export function captureType(){
  if(typeof MediaRecorder==='undefined'||typeof HTMLCanvasElement.prototype.captureStream!=='function')return;
  return ['video/mp4;codecs=avc1.42001f','video/webm;codecs=vp8','video/mp4','video/webm']
    .find(mime=>MediaRecorder.isTypeSupported(mime));
}

// A browser without a WebCodecs encoder can record the canvas in real time.
// No audio input or screen capture is opened. Interrupted takes are discarded.
export function recordLive(width:number,height:number,draw:(ctx:CanvasRenderingContext2D,s:number)=>void,
  signal:AbortSignal,report:(ratio:number)=>void){
  return new Promise<Blob>((resolve,reject)=>{
    const type=captureType();
    if(!type)throw Error('当前浏览器不支持录像，可以导出动图或静帧。');
    signal.throwIfAborted();
    const canvas=document.createElement('canvas');
    canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');
    if(!ctx)throw Error('无法打开录像画布。');
    draw(ctx,0);
    const stream=canvas.captureStream(30);
    const parts:Blob[]=[];
    let id=0,done=false,recorder:MediaRecorder;
    function release(){
      cancelAnimationFrame(id);
      signal.removeEventListener('abort',abort);
      for(const track of stream.getTracks())track.stop();
    }
    function abort(){
      if(recorder?.state==='recording')recorder.stop();
      release();
      reject(new DOMException('已取消','AbortError'));
    }
    function failure(){
      release();
      reject(Error('录制中断，试试导出动图或静帧。'));
    }
    try{
      recorder=new MediaRecorder(stream,{mimeType:type,videoBitsPerSecond:5_500_000});
      recorder.ondataavailable=e=>{if(e.data.size)parts.push(e.data);};
      recorder.onstop=()=>{
        release();
        if(!signal.aborted){
          if(done&&parts.length)resolve(new Blob(parts,{type:recorder.mimeType||type}));
          else failure();
        }
      };
      recorder.onerror=failure;
      signal.addEventListener('abort',abort,{once:true});
      recorder.start();
      const start=performance.now();
      const tick=(now:number)=>{
        if(signal.aborted||recorder.state!=='recording')return;
        const t=Math.min(8,Math.max(0,(now-start)/1000));
        try{draw(ctx,t);report(t/8);}catch{failure();return;}
        if(t<8)id=requestAnimationFrame(tick);
        else{done=true;recorder.stop();}
      };
      id=requestAnimationFrame(tick);
    }catch{failure();}
  });
}
