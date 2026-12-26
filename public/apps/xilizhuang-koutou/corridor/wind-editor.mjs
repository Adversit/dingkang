import {beatAt,changePitch,demoSong,pluck,rate,renderSong,saveWave} from './wind-song.mjs';
import {drawWind} from './wind-print.mjs';

const wings=['蓝鸢','红鸢'],names=['低','中','高'];
const labels=['一','二','三','四'];
const tips=['这是一首样曲。飞完一趟，就有自己的曲子。','蓝鸢是你的航迹，红鸢是同行的和声。','蓝鸢和红鸢分别记录两人的选择。'];

function download(blob,name){
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url;a.download='风过行唐-'+name;
  a.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

export function windEditor(table,{run,draft,save,signal,reduced,mark}){
  const players=run?.players??0;
  const original=run?.song??demoSong;
  let song=draft??original;
  const dialog=document.createElement('dialog');
  dialog.className='cr-wind';
  dialog.setAttribute('aria-labelledby','wind-title');
  dialog.innerHTML=`
    <header>
      <h2 id="wind-title">风过行唐</h2><span>${['试奏','独奏','合奏'][players]}</span>
      <button type="button" data-wind="close" aria-label="关闭风谱">${mark('close')}</button>
    </header>
    <div class="wind-sheet">
      <div class="wind-window"><canvas width="720" height="1280" aria-label="随乐句翻飞的蓝鸢和红鸢"></canvas></div>
      <div class="wind-desk">
        <p class="wind-tip">${tips[players]}</p>
        <div class="wind-transport">
          <button type="button" data-wind="play"></button>
          <progress max="8" value="0" aria-label="播放进度"></progress>
          <span class="wind-time">0 / 8 秒</span>
        </div>
        <div class="wind-toolbar">
          <button type="button" data-voice="0">蓝鸢</button>
          <button type="button" data-voice="1">红鸢</button>
          <button type="button" data-wind="restore">恢复原曲</button>
        </div>
        <p class="wind-how">点音符换音高，每行是五个风圈。</p>
        <div class="wind-grid">
          ${labels.map((label,row)=>'<span>'+label+'</span>'+Array.from({length:5},(_,col)=>'<button type="button" data-note="'+(row*5+col)+'"><i></i></button>').join('')).join('')}
        </div>
        <div class="wind-save">
          <button type="button" data-wind="wav">${mark('song')}保存配乐</button>
          <button type="button" data-wind="movie" disabled>检查短片</button>
        </div>
        <p class="wind-message" role="status"></p>
      </div>
    </div>`;
  table.append(dialog);
  const one=q=>dialog.querySelector(q);
  const key=id=>one('[data-wind="'+id+'"]');
  const notes=[...dialog.querySelectorAll('[data-note]')];
  const voices=[...dialog.querySelectorAll('[data-voice]')];
  const picture=one('canvas'),paint=picture.getContext('2d',{alpha:false});
  const toggle=key('play'),movie=key('movie'),timer=one('progress'),time=one('.wind-time');
  const message=one('.wind-message');
  const life=new AbortController();
  const on={signal:life.signal};
  let voice=0,ctx,source,gain,media,sequence=0,playing=false,started=0,cursor=0,frame=0,marking=-1;
  let soundtrack,encoder,job,quiet=reduced(),reason='';
  const compact=matchMedia('(max-width:650px), (max-height:480px)');

  function samples(){
    return soundtrack??=renderSong(song);
  }
  function display(text=''){
    message.textContent=text||reason;
  }
  function showFrame(t){
    if(paint&&dialog.open&&!document.hidden)drawWind(paint,song,t,players,compact.matches);
  }
  function position(t,beat=beatAt(t)){
    if(beat!==marking){
      notes[marking]?.removeAttribute('aria-current');
      notes[beat]?.setAttribute('aria-current','step');
      marking=beat;
    }
    timer.value=t;
    time.textContent=Math.floor(t)+' / 8 秒';
  }
  function elapsed(){
    return media?media.currentTime:Math.min(8,cursor+Math.max(0,ctx.currentTime-started));
  }
  function draw(){
    if(!playing)return;
    const t=elapsed();
    if(!quiet)showFrame(t);
    position(t);
    frame=requestAnimationFrame(draw);
  }
  function resize(){
    picture.height=compact.matches?566:1280;
    showFrame(quiet?0:Math.min(cursor,7.99));
  }
  function refresh(){
    dialog.dataset.voice=String(voice);
    voices.forEach((el,i)=>el.setAttribute('aria-pressed',String(voice===i)));
    notes.forEach((el,i)=>{
      const lane=song[i][voice],name=names[lane+1];
      el.dataset.tone=String(lane);
      el.setAttribute('aria-label',wings[voice]+'第'+(i+1)+'圈，'+name+'音');
      el.setAttribute('data-changed',String(lane!==original[i][voice]));
    });
    key('restore').disabled=Boolean(job)||song.every((note,i)=>note[0]===original[i][0]&&note[1]===original[i][1]);
    toggle.innerHTML=mark(playing?'pause':'play')+(playing?'暂停':cursor>0?'继续':'播放');
    showFrame(quiet?0:Math.min(cursor,7.99));
  }
  function releaseSource(){
    if(media){
      media.onended=null;
      media.pause();
      URL.revokeObjectURL(media.src);
      media=null;
    }
    if(source){
      source.onended=null;
      source.stop();
      source.disconnect();gain.disconnect();
      source=null;
    }
  }
  function stop(keep=false){
    sequence++;
    if(keep&&playing)cursor=elapsed();
    if(!keep||cursor>=8)cursor=0;
    releaseSource();
    cancelAnimationFrame(frame);
    playing=false;
    position(cursor,keep?beatAt(cursor):-1);
    refresh();
  }

  async function play(index){
    const full=index===undefined;
    stop(full);
    const request=sequence;
    try{
      const level=full ? .88 : .34;
      const pcm=full?samples():pluck(index,voice,song[index][voice]);
      function finish(){
        if(request!==sequence)return;
        if(!full){releaseSource();return;}
        stop();
        position(8);
        if(!quiet)showFrame(7.99);
        display('曲终。可以再听一次，或保存这段旋律。');
      }
      if(typeof AudioContext==='undefined'){
        const wave=saveWave(pcm.map(v=>v*level));
        media=new Audio(URL.createObjectURL(new Blob([wave],{type:'audio/wav'})));
        media.onended=finish;
        if(full&&cursor)media.currentTime=cursor;
        await media.play();
        if(sequence!==request||document.hidden||!dialog.open)return;
      }else{
        if(!ctx)ctx=new AudioContext();
        if(ctx.state!=='running'){
          display('点播放开启声音。');
          await ctx.resume();
        }
        if(sequence!==request||document.hidden||!dialog.open)return;
        const buffer=ctx.createBuffer(1,pcm.length,rate);
        buffer.copyToChannel(pcm,0);
        gain=ctx.createGain();
        gain.gain.value=level;
        source=ctx.createBufferSource();
        source.buffer=buffer;
        source.connect(gain).connect(ctx.destination);
        source.onended=finish;
        started=ctx.currentTime;
        source.start(started,full?cursor:0);
      }
      playing=full;
      display();refresh();
      if(full)draw();
      else{
        position(0,index);
        showFrame((index+.7)*.375);
      }
    }catch{
      if(sequence===request){
        stop();
        display('无法播放声音，可以保存配乐后收听。');
      }
    }
  }

  function change(next,i){
    song=next;soundtrack=undefined;
    save(song);
    display();
    if(i===undefined)stop();
    else void play(i);
  }
  function lock(){
    for(const b of notes.concat(voices,toggle,key('wav')))b.disabled=Boolean(job);
    movie.disabled=!encoder;
    movie.textContent=job?'取消生成':'保存短片';
    refresh();
  }
  async function film(){
    if(job){job.abort();return;}
    stop();job=new AbortController();
    const {signal}=job;
    lock();display('正在准备竖屏短片…');
    try{
      const blob=await encoder(720,1280,(c,t)=>drawWind(c,song,t,players),signal,
        ratio=>display('正在生成短片 '+Math.round(ratio*100)+'%'),samples());
      signal.throwIfAborted();
      download(blob,'纸鸢同行.mp4');
      display('已生成 8 秒有声短片。');
    }catch{
      display(signal.aborted?'已取消，改过的旋律还在。':'短片生成失败，可重试或保存配乐。');
    }finally{
      job=null;
      if(dialog.open)lock();
    }
  }
  async function support(){
    try{
      const video=await import('./wind-video.mjs');
      const supported=await Promise.all([video.canEncodeMp4(720,1280),video.canEncodeAac()]);
      if(!dialog.open)return;
      if(paint&&supported.every(Boolean))encoder=video.encodeMp4;
      else reason='设备不支持视频，可保存 WAV 配乐。';
    }catch{
      reason='短片工具未载入，可以保存配乐，或重开风谱再试。';
    }
    if(dialog.open){lock();if(reason&&!message.textContent)display();}
  }
  function closeAudio(){
    if(ctx&&ctx.state!=='closed')void ctx.close();
    ctx=null;
  }
  function dispose(){
    if(life.signal.aborted)return;
    life.abort();job?.abort();stop();
    closeAudio();
    if(dialog.open)dialog.close();
    dialog.remove();
  }
  dialog.addEventListener('click',event=>{
    event.stopPropagation();
    const button=event.target.closest('button');
    if(!button||button.disabled)return;
    const {wind,note,voice:id}=button.dataset;
    if(id!==undefined){voice=Number(id);refresh();return;}
    if(note!==undefined){const i=Number(note);change(changePitch(song,i,voice),i);return;}
    switch(wind){
      case 'close':dispose();break;
      case 'play':if(playing)stop(true);else void play();break;
      case 'movie':void film();break;
      case 'restore':change(original);break;
      case 'wav':
        try{
          download(new Blob([saveWave(samples())],{type:'audio/wav'}),'纸鸢同行.wav');
          display('已生成 8 秒 WAV 配乐。');
        }catch{display('配乐未能保存，请重试。');}
        break;
    }
  },on);
  dialog.addEventListener('close',dispose,on);
  signal.addEventListener('abort',dispose,on);
  function pause(event){
    if(document.hidden||event.type==='pagehide'){
      job?.abort();
      stop(true);
      closeAudio();
    }else showFrame(quiet?0:Math.min(cursor,7.99));
  }
  document.addEventListener('visibilitychange',pause,on);
  window.addEventListener('pagehide',pause,on);
  compact.addEventListener('change',resize,on);
  function preference(){
    quiet=reduced();resize();
  }
  const observer=new MutationObserver(preference);
  observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-hub-motion']});
  life.signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change',preference,on);
  dialog.showModal();
  resize();refresh();void support();
  if(!document.hidden)void play();
}
