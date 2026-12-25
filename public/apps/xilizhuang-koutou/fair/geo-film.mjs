import {filmDuration} from './geo-music.mjs';
import {recordFilm,recordingTypes} from './geo-film-record.mjs';

export function filmStudio(root,signal,{
  compose, title='家乡短片', backTo='明信片', filename='行唐-西李庄村到口头镇',
}={}){
  const backLabel='返回'+backTo;
  const dialog=document.createElement('dialog');
  dialog.className='geo-film';
  dialog.setAttribute('aria-labelledby','geo-film-title');
  dialog.innerHTML=`
    <header>
      <h2 id="geo-film-title">${title}</h2>
      <button type="button" data-film="back">取消录制</button>
    </header>
    <div class="geo-film-window">
      <canvas hidden aria-label="${title}实时画面"></canvas>
      <video hidden controls playsinline controlslist="nodownload" preload="auto" aria-label="预览${title}"></video>
      <span class="geo-film-wait">正在准备镜头…</span>
    </div>
    <footer>
      <progress aria-label="录制进度" value="0" max="${filmDuration}"></progress>
      <div class="geo-film-line"><span role="status"></span><time aria-hidden="true"></time></div>
      <div class="geo-film-choices">
        <button type="button" data-film="retry" hidden>重新录制</button>
        <button type="button" data-film="silent" hidden>只录画面</button>
        <button type="button" data-film="save" hidden>保存视频</button>
      </div>
    </footer>`;
  root.appendChild(dialog);
  const one=s=>dialog.querySelector(s);
  const canvas=one('canvas'),video=one('video'),progress=one('progress');
  const status=one('[role=status]'),clock=one('time'),wait=one('.geo-film-wait');
  const back=one('[data-film=back]'),retry=one('[data-film=retry]');
  const mute=one('[data-film=silent]'),save=one('[data-film=save]');
  let atlas,take,url,extension,decoding,silentTake,preferWebm;

  function release(){
    take?.abort();
    take=null;
    clearTimeout(decoding);
    video.oncanplay=video.onerror=null;
    video.pause();
    if(url){
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      url=null;
    }
    video.hidden=canvas.hidden=true;
    canvas.width=canvas.height=1;
  }
  function close(){
    release();
    atlas=null;
    dialog.close();
  }
  function failed(error){
    release();
    dialog.dataset.phase='error';
    back.textContent=backLabel;
    progress.hidden=clock.hidden=save.hidden=true;
    wait.hidden=false;
    wait.textContent=error.message;
    status.textContent=backTo==='明信片'?'原明信片和游览进度已保留。':'本次赶集票和得分已保留。';
    mute.hidden=error.kind!=='audio';
    retry.hidden=error.kind==='unsupported'||error.kind==='lost';
    if(error.kind==='mp4')preferWebm=!!recordingTypes(globalThis.MediaRecorder,!silentTake,true).length;
    retry.textContent=preferWebm?'改录 WebM':'重新录制';
    back.focus({preventScroll:true});
  }
  function interrupt(text,lost=false){
    if(!dialog.open)return;
    video.pause();
    if(take)failed({kind:lost?'lost':'cancelled',message:text});
  }
  async function begin(silent=false,webmOnly=false){
    release();
    silentTake=silent;
    preferWebm=webmOnly;
    const controller=new AbortController();
    take=controller;
    dialog.dataset.phase='preparing';
    back.textContent='取消录制';
    progress.value=0;
    progress.hidden=clock.hidden=wait.hidden=false;
    mute.hidden=retry.hidden=save.hidden=true;
    status.textContent='请保持页面在前台';
    wait.textContent=silent?'正在准备镜头…':'正在准备《风过枣林》…';
    clock.textContent='约 19 秒';
    canvas.width=atlas.flat||matchMedia('(pointer:coarse)').matches||innerWidth<720?720:1080;
    canvas.height=canvas.width*16/9;
    back.focus({preventScroll:true});
    function onTime(t){
      if(wait.hidden===false){
        wait.hidden=true;canvas.hidden=false;
        dialog.dataset.phase='recording';
        status.textContent=(atlas.flat?'平面图':'三维')+(silent?' · 无声录制中':' · 正在录入画面和配乐');
        if(atlas.missing)status.textContent='缺少'+atlas.missing+'，正在录制现有图层';
      }
      progress.value=t;
      const seconds=Math.ceil(filmDuration-t)+' 秒';
      if(clock.textContent!==seconds)clock.textContent=seconds;
    }
    try{
      const result=await recordFilm(canvas,atlas,{signal:controller.signal,silent,onTime,webmOnly,compose});
      if(controller.signal.aborted)return;
      extension=result.extension;
      url=URL.createObjectURL(result.blob);
      dialog.dataset.phase='decoding';
      status.textContent='正在检查视频…';
      const unreadable=()=>failed({kind:extension,message:'浏览器无法播放刚录制的短片。'});
      decoding=setTimeout(unreadable,6500);
      video.onerror=unreadable;
      video.oncanplay=()=>{
        video.oncanplay=null;
        if(video.videoWidth!==canvas.width||video.videoHeight!==canvas.height||
            (Number.isFinite(video.duration)&&(video.duration<12||video.duration>20))){
          unreadable();return;
        }
        clearTimeout(decoding);
        take=null;
        dialog.dataset.phase='ready';
        canvas.hidden=progress.hidden=clock.hidden=true;
        video.hidden=save.hidden=false;
        back.textContent=backLabel;
        status.textContent=extension.toUpperCase()+' · '+video.videoWidth+' × '+video.videoHeight+
          (silent?' · 无声':' · 原创配乐')+' · '+(result.blob.size/1048576).toFixed(1)+' MB';
      };
      video.src=url;
    }catch(error){
      if(controller.signal.aborted)return;
      failed(error.kind?error:{message:'录制未完成，请重试或返回保存图片。'});
    }
  }
  function open(view){
    if(dialog.open)return;
    atlas=view;
    dialog.showModal();
    void begin();
  }
  back.addEventListener('click',close);
  retry.addEventListener('click',()=>void begin(silentTake,preferWebm));
  mute.addEventListener('click',()=>void begin(true,preferWebm));
  save.addEventListener('click',()=>{
    if(!url)return;
    const link=document.createElement('a');
    link.href=url;
    link.download=filename+'.'+extension;
    link.click();
  });
  dialog.addEventListener('cancel',event=>{event.preventDefault();close();});
  dialog.addEventListener('click',event=>{if(event.target===dialog)close();});
  const pause=()=>interrupt('离开页面后录制已取消，请重新开始。');
  window.addEventListener('blur',pause,{signal});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();},{signal});
  window.addEventListener('pagehide',close,{signal});
  signal.addEventListener('abort',close,{once:true});
  return {open,close,interrupt};
}
