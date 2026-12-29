import {toSrt, stem, validate} from './project.mjs';
import {reel} from './reel.mjs';
import {score} from './sound.mjs';

const encoder=()=>import('../../xilizhuang-koutou/corridor/wind-video.mjs');

export async function capability(w,h,withSound){
  const api=await encoder();
  if(!await api.canEncodeMp4(w,h))return '浏览器不能编码 H.264。可先保存封面、字幕或工程，换新版 Chrome 打开工程再导出。';
  if(withSound&&(!await api.canEncodeAac()||typeof OfflineAudioContext==='undefined')){
    return '浏览器不能编码 AAC 配乐。可关掉配乐后导出静音片，或在其他浏览器打开工程。';
  }
  return '';
}

let track;
export async function soundtrack({template,seconds}){
  if(track?.key===template+seconds)return track.audio;
  const audio=await score(template,seconds);
  track={key:template+seconds,audio};
  return audio;
}

export function cover(film){
  const canvas=document.createElement('canvas');
  canvas.width=film.w*1.5;canvas.height=film.h*1.5;
  film.paint(canvas.getContext('2d',{alpha:false}),0,{poster:true});
  return new Promise((resolve,reject)=>canvas.toBlob(blob=>{
    canvas.width=canvas.height=0;
    if(blob)resolve(blob);
    else reject(new Error('封面生成失败，请重试。'));
  },'image/png'));
}

export function documentFile(project,extension){
  validate(project);
  return extension==='json'
    ? new Blob([JSON.stringify(project,null,2)+'\n'],{type:'application/json'})
    : new Blob([toSrt(project)],{type:'application/x-subrip;charset=utf-8'});
}

async function releaseKit(video,project,film,signal){
  const files={}, title=stem(project);
  for(const [ext,item] of Object.entries({
    mp4:video, png:await cover(film), srt:documentFile(project,'srt'), json:documentFile(project,'json'),
  })){
    signal.throwIfAborted();
    files[title+'.'+ext]=new Uint8Array(await item.arrayBuffer());
  }
  signal.throwIfAborted();
  return new Blob([window.fflate.zipSync(files,{level:0})],{type:'application/zip'});
}

export async function deliver(project,artwork,extension,signal,report){
  validate(project);
  signal.throwIfAborted();
  if(extension==='srt'||extension==='json')return documentFile(project,extension);
  const film=reel(project,artwork);
  if(extension==='png')return cover(film);
  if(extension==='zip'&&!window.fflate?.zipSync)throw new Error('打包工具未能载入。请分别下载影片和工程。');
  const {encodeMp4}=await encoder();
  const pcm=project.music?(await soundtrack(project)).getChannelData(0):undefined;
  const video=await encodeMp4(film.w,film.h,film.paint,signal,report,pcm,project.seconds);
  return extension==='zip'?releaseKit(video,project,film,signal):video;
}
