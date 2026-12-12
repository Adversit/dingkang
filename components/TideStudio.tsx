'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Download,Pause,Play,RotateCcw,Share2,Volume2,VolumeX} from 'lucide-react';
import type {buildTideScene} from '@/lib/hub/tide-scene';
import styles from './TideStudio.module.css';

type Props={motion:boolean;onBack():void;onShare():void};
const phases=['夜航','日出','晴昼','落日'];
const hour=(value:number)=>String(Math.floor(value)).padStart(2,'0')+':'+String(Math.floor(value%1*60)).padStart(2,'0');

export default function TideStudio({motion,onBack,onShare}:Props){
  const mount=useRef<HTMLDivElement>(null),timeline=useRef<HTMLInputElement>(null),clock=useRef<HTMLOutputElement>(null);
  const scene=useRef<ReturnType<typeof buildTideScene>|null>(null);
  const time=useRef(16.5),yaw=useRef(0);
  const [manualPlay,setManualPlay]=useState<boolean>();
  const playing=manualPlay??motion;
  const [status,setStatus]=useState<'loading'|'ready'|'video'>('loading');
  const audio=useRef<HTMLAudioElement>(null);
  const [music,setMusic]=useState(false);
  const [angle,setAngle]=useState(0);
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
      resize.disconnect();
      scene.current?.dispose();scene.current=null;
      if(!disposed)setStatus('video');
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
    const score=audio.current;
    if(!score)return;
    function sync(){
      if(!music||document.hidden||status!=='ready')score!.pause();
      else void score!.play().catch((error:DOMException)=>{if(error.name!=='AbortError')setMusic(false);});
    }
    sync();document.addEventListener('visibilitychange',sync);
    return ()=>{score.pause();document.removeEventListener('visibilitychange',sync);};
  },[music,status]);
  useEffect(()=>{
    if(!playing||status!=='ready')return;
    let frame=0,last=0;
    function play(now:number){
      if(last)draw(time.current+Math.min(100,now-last)/750);
      last=now;frame=requestAnimationFrame(play);
    }
    function sync(){
      cancelAnimationFrame(frame);last=0;
      if(!document.hidden)frame=requestAnimationFrame(play);
    }
    sync();document.addEventListener('visibilitychange',sync);
    return ()=>{cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',sync);};
  },[playing,status]);
  function seek(value:number){setManualPlay(false);draw(value);}
  return <section className={styles.studio} aria-label="潮汐剧场">
    <div className={styles.heading}>
      <button onClick={onBack}><ArrowLeft size={18}/>游戏与 Demo</button>
      <h1>潮汐剧场</h1>
      <button onClick={onShare}><Share2 size={17}/>分享</button>
    </div>
    <audio ref={audio} src="/assets/lantern/harbor.mp3" loop preload="none"/>
    <div className={styles.screen} ref={mount}>
      {status==='loading'&&<p role="status">正在点亮灯塔…</p>}
      {status==='video'&&<video controls playsInline loop src="/assets/hub/tide.mp4" poster="/assets/hub/tide.webp" aria-label="潮汐剧场预渲染短片"/>}
    </div>
    {status==='ready'?<div className={styles.controls}>
      <div className={styles.row}>
        <button className={styles.primary} onClick={()=>setManualPlay(!playing)}>{playing?<Pause size={18}/>:<Play size={18}/>}{playing?'暂停':'播放'}</button>
        <button aria-label="配乐" aria-pressed={music} onClick={()=>setMusic(!music)}>{music?<Volume2 size={18}/>:<VolumeX size={18}/>}</button>
        <output ref={clock} aria-live="off">16:30</output>
        <input ref={timeline} type="range" aria-label="时间" min="0" max="23.99" step=".01" defaultValue="16.5" onChange={e=>seek(+e.currentTarget.value)}/>
      </div>
      <div className={styles.row}>
        <div className={styles.phases}>{phases.map((label,i)=><button key={label} onClick={()=>seek([0,6,12,18][i])}>{label}</button>)}</div>
        <label>镜头<input type="range" aria-label="镜头角度" min="-65" max="65" value={angle}
          onChange={e=>{yaw.current=+e.currentTarget.value;setAngle(yaw.current);draw(time.current);}}/></label>
        <button aria-label="重置镜头" onClick={()=>{yaw.current=0;setAngle(0);draw(time.current);}}><RotateCcw size={17}/></button>
      </div>
    </div>:status==='video'?<p>当前浏览器未开启 WebGL，可播放同一场景录制的短片。</p>:null}
    <div className={styles.info}>
      <div><h2>用代码拍一昼夜</h2>
        <p>这段 18 秒的动画用一条时间轴控制太阳、潮位、风帆和灯塔。拖动时间或旋转镜头，可以从另一个角度看同一刻。</p>
        <details><summary>查看制作方式与灵感来源</summary>
          <p>灵感来自 GPT-6.3 Astra 的代码动画案例。本站用 Three.js 搭建岛屿、建筑和帆船，着色器逐帧计算天空与波浪。浏览器直接渲染，播放和拖动都无需请求模型。下载文件是预先渲染的标准镜头。</p>
          <a href="https://news.ycombinator.com/item?id=50858936" target="_blank" rel="noreferrer">社区讨论</a>
          <a href="https://openai.com/index/introducing-gpt-6-3-astra/" target="_blank" rel="noreferrer">模型案例</a>
        </details>
      </div>
      <div className={styles.downloads}><a href="/assets/hub/tide.mp4" download="潮汐剧场.mp4"><Download size={17}/>下载短片</a>
        <a href="/assets/hub/tide.gif" download="潮汐剧场.gif"><Download size={17}/>下载动图</a></div>
    </div>
  </section>;
}
