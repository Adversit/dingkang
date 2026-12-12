'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Download,Pause,Play,RotateCcw,Share2,Volume2,VolumeX} from 'lucide-react';
import type {buildTideScene} from '@/lib/hub/tide-scene';
import {crestHour,crossedCue,loopSeconds,openingHour,panAngle} from '@/lib/hub/tide-timeline';
import styles from './TideStudio.module.css';

type Props={motion:boolean;onBack():void;onShare():void};
const phases=['夜航','日出','晴昼','落日'];
const hour=(value:number)=>String(Math.floor(value)).padStart(2,'0')+':'+String(Math.floor(value%1*60)).padStart(2,'0');

export default function TideStudio({motion,onBack,onShare}:Props){
  const mount=useRef<HTMLDivElement>(null),timeline=useRef<HTMLInputElement>(null),clock=useRef<HTMLOutputElement>(null);
  const scene=useRef<ReturnType<typeof buildTideScene>|null>(null);
  const time=useRef(openingHour),yaw=useRef(0);
  const drag=useRef<{id:number;x:number;start:number}|null>(null);
  const chimes=useRef<AudioContext|null>(null);
  const [soundError,setSoundError]=useState(false);
  const [filmError,setFilmError]=useState(false);
  const film=useRef<HTMLVideoElement>(null);
  const [manualPlay,setManualPlay]=useState<boolean>();
  const playing=manualPlay??motion;
  const [status,setStatus]=useState<'loading'|'ready'|'video'>('loading');
  const audio=useRef<HTMLAudioElement>(null);
  const [music,setMusic]=useState(false);
  const [angle,setAngle]=useState(0);
  function chime(hz:number){
    const ctx=chimes.current;
    if(!ctx||ctx.state!=='running'||document.hidden)return;
    for(const [i,ratio] of [1,1.5,2].entries()){
      const tone=ctx.createOscillator(),gain=ctx.createGain();
      const at=ctx.currentTime+i*.11;
      tone.frequency.setValueAtTime(hz*ratio*.97,at);
      tone.frequency.exponentialRampToValueAtTime(hz*ratio,at+.16);
      gain.gain.setValueAtTime(0,at);
      gain.gain.linearRampToValueAtTime(.07,at+.05);
      gain.gain.exponentialRampToValueAtTime(.0001,at+1.4);
      tone.connect(gain).connect(ctx.destination);
      tone.start(at);tone.stop(at+1.42);
    }
  }
  function toggleMusic(){
    setSoundError(false);
    if(!music&&window.AudioContext){
      try{
        const ctx=chimes.current=new AudioContext();
        void ctx.resume().then(()=>chime(220)).catch(()=>{
          if(chimes.current===ctx)setSoundError(true);
        });
      }catch{
        setSoundError(true);
      }
    }
    setMusic(!music);
  }
  function draw(value:number){
    time.current=value%24;
    if(clock.current)clock.current.value=hour(time.current);
    if(timeline.current)timeline.current.value=String(time.current);
    scene.current?.render(time.current,yaw.current);
  }
  useEffect(()=>{
    const element=mount.current!;
    let disposed=false;
    const resize=new ResizeObserver(()=>{scene.current?.resize();draw(time.current);});
    function fallback(){
      if(disposed)return;
      resize.disconnect();
      scene.current?.dispose();scene.current=null;
      setStatus('video');
    }
    element.addEventListener('webglcontextlost',fallback,true);
    void import('@/lib/hub/tide-scene').then(({buildTideScene})=>{
      if(disposed)return;
      scene.current=buildTideScene(element);
      resize.observe(element);
      draw(time.current);setStatus('ready');
    }).catch(fallback);
    return ()=>{
      disposed=true;
      element.removeEventListener('webglcontextlost',fallback,true);
      resize.disconnect();scene.current?.dispose();scene.current=null;
    };
  },[]);
  useEffect(()=>{
    if(status==='video'){
      const pauseHidden=()=>{if(document.hidden)film.current?.pause();};
      document.addEventListener('visibilitychange',pauseHidden);
      return ()=>document.removeEventListener('visibilitychange',pauseHidden);
    }
    const ctx=chimes.current;
    const score=audio.current;
    if(!score)return;
    function sync(){
      if(!music||document.hidden||status!=='ready'){
        score!.pause();
        if(ctx?.state==='running')void ctx.suspend();
      }else{
        if(ctx?.state==='suspended')void ctx.resume().catch(()=>setSoundError(true));
        void score!.play().catch((error:DOMException)=>{
          if(error.name!=='AbortError'){setMusic(false);setSoundError(true);}
        });
      }
    }
    sync();document.addEventListener('visibilitychange',sync);
    return ()=>{
      score.pause();document.removeEventListener('visibilitychange',sync);
      if(ctx){void ctx.close();chimes.current=null;}
    };
  },[music,status]);
  useEffect(()=>{
    if(!playing||status!=='ready')return;
    let frame=0,last=0;
    function play(now:number){
      if(last){
        const previous=time.current;
        draw(previous+Math.min(100,now-last)*24/(loopSeconds*1000));
        const cue=crossedCue(previous,time.current);
        if(cue)chime(cue);
      }
      last=now;frame=requestAnimationFrame(play);
    }
    function sync(){
      cancelAnimationFrame(frame);last=0;
      if(!document.hidden)frame=requestAnimationFrame(play);
    }
    sync();document.addEventListener('visibilitychange',sync);
    return ()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',sync);};
  },[playing,status]);
  function seek(value:number){
    setManualPlay(false);draw(value);
    const cue=crossedCue(value-.005,value);
    if(cue)chime(cue);
  }
  function rotate(value:number){
    yaw.current=value;setAngle(value);draw(time.current);
  }
  function replay(){
    yaw.current=0;setAngle(0);draw(openingHour);setManualPlay(true);
    if(audio.current&&music)audio.current.currentTime=0;
    chime(146.83);
  }
  return <section className={styles.studio} aria-label="潮汐剧场">
    <div className={styles.heading}>
      <button onClick={onBack}><ArrowLeft size={18}/>游戏与 Demo</button>
      <h1>潮汐剧场</h1>
      <button onClick={onShare}><Share2 size={17}/>分享</button>
    </div>
    <audio ref={audio} src="/assets/lantern/harbor.mp3" loop preload="none"/>
    <div className={styles.screen} ref={mount} data-interactive={status==='ready'}
      role={status==='ready'?'img':undefined}
      aria-label={status==='ready'?'星鲸越塔，实时三维画面。可用下方时间和镜头滑块控制。':undefined}
      onPointerDown={e=>{
        if(status!=='ready'||!e.isPrimary||e.button!==0)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current={id:e.pointerId,x:e.clientX,start:yaw.current};
      }}
      onPointerMove={e=>{
        if(drag.current?.id!==e.pointerId)return;
        rotate(panAngle(drag.current.start,e.clientX-drag.current.x,e.currentTarget.clientWidth));
      }}
      onLostPointerCapture={()=>{drag.current=null;}}>
      {status==='loading'&&<p role="status">正在点亮灯塔…</p>}
      {status==='video'&&<video ref={film} controls playsInline loop onError={()=>setFilmError(true)} src="/assets/hub/tide.mp4" poster="/assets/hub/tide.webp" aria-label="潮汐剧场上一版标准镜头"/>}
    </div>
    {status==='ready'?<div className={styles.controls}>
      <div className={styles.row}>
        <button className={styles.primary} onClick={()=>setManualPlay(!playing)}>{playing?<Pause size={18}/>:<Play size={18}/>}{playing?'暂停':'播放'}</button>
        <button aria-label="配乐" aria-pressed={music} onClick={toggleMusic}>{music?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
        <output ref={clock} aria-live="off">16:30</output>
        <input ref={timeline} type="range" aria-label="时间" min="0" max="23.99" step=".01" defaultValue={openingHour} onChange={e=>seek(+e.currentTarget.value)}/>
      </div>
      <div className={styles.row}>
        <div className={styles.phases}>{phases.map((label,i)=><button key={label} onClick={()=>seek([0,6,12,18][i])}>{label}</button>)}
          <button className={styles.crest} onClick={()=>{rotate(0);seek(crestHour);}}>鲸跃</button>
        </div>
        <button onClick={replay}><RotateCcw size={16}/>重播</button>
        <label>镜头<input type="range" aria-label="镜头角度" min="-65" max="65" value={angle}
          onChange={e=>rotate(+e.currentTarget.value)}/></label>
        <button aria-label="重置镜头" onClick={()=>rotate(0)}><RotateCcw size={17}/></button>
      </div>
      {soundError&&<p role="status">部分声音无法播放，请重新开启配乐。</p>}
    </div>:status==='video'?<p role="status">{filmError?'视频加载失败，可下载上一版标准镜头的动图。':'实时 3D 暂不可用，可播放上一版标准镜头《灯塔一昼夜》。'}</p>:null}
    <div className={styles.info}>
      <div><h2>星鲸越塔</h2>
        <p>黄昏，星鲸从礁石后破水。20 点，它跃过塔尖，星轨合拢。{status==='ready'&&'横拖画面转动镜头，点「鲸跃」定格这一刻。'}</p>
        <details><summary>查看制作方式与灵感来源</summary>
          <p>借鉴代码动画案例的镜头编排方式，用 Three.js 构建原创鲸体和岛屿。18 秒内，同一条时间轴驱动鲸尾弯曲、潮位和运镜。着色器绘制极光与波纹，开启配乐后，时段切换伴有合成钟声。浏览器本地渲染，无需调用模型。</p>
          <a href="https://news.ycombinator.com/item?id=50858936" target="_blank" rel="noreferrer">社区讨论</a>
          <a href="https://openai.com/index/introducing-gpt-6-3-astra/" target="_blank" rel="noreferrer">模型案例</a>
        </details>
      </div>
      <div className={styles.downloads}><span>上一版标准镜头 · 灯塔一昼夜</span><a href="/assets/hub/tide.mp4" download="潮汐剧场-上一版标准镜头.mp4"><Download size={17}/>下载短片</a>
        <a href="/assets/hub/tide.gif" download="潮汐剧场-上一版标准镜头.gif"><Download size={17}/>下载动图</a></div>
    </div>
  </section>;
}
