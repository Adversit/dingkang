'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,Share2} from 'lucide-react';
import {createGame} from '@/lib/lantern/game';
import {LANTERN_SAVE_KEY,type LanternGame as Game,type LanternControl,type Sound} from '@/lib/lantern/host';
import styles from './LanternGame.module.css';

export default function LanternGame({motion,onBack,onShare}:{motion:boolean;onBack():void;onShare():Promise<boolean>}){
  const gameRef=useRef<Game|null>(null);
  const modal=useRef<HTMLDialogElement>(null);
  const [controls,setControls]=useState<LanternControl[]>([]);
  const canvas=useRef<HTMLCanvasElement>(null);
  const exit=useRef(onBack);
  const [audioUnavailable,setAudioUnavailable]=useState(false);
  const [shared,setShared]=useState(false);
  useEffect(()=>{exit.current=onBack;},[onBack]);
  useEffect(()=>{
    const dialog=modal.current!;dialog.showModal();
    const el=canvas.current!;
    const ctx=el.getContext('2d')!;
    const audio=new Map<Sound,HTMLAudioElement>();
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const previous=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';
    function size(){
      const {width,height}=el.getBoundingClientRect();
      const ratio=Math.min(2.5,devicePixelRatio);
      el.width=Math.round(width*ratio);el.height=Math.round(height*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      return {width,height};
    }
    function sound(name:Sound){
      let track=audio.get(name);
      if(!track){
        track=new Audio('/assets/lantern/'+name+'.mp3');
        track.loop=name==='harbor';
        track.volume=track.loop?.43:.68;
        audio.set(name,track);
      }
      if(!track.loop)track.currentTime=0;
      void track.play().then(()=>setAudioUnavailable(false)).catch((error:DOMException)=>{
        if(error.name!=='AbortError')setAudioUnavailable(true);
      });
    }
    function silence(){for(const track of audio.values())track.pause();}
    const host={ctx,controls:setControls,...size(),requestFrame:requestAnimationFrame.bind(window),cancelFrame:cancelAnimationFrame.bind(window),
      read:()=>localStorage.getItem(LANTERN_SAVE_KEY),write:(s:string)=>localStorage.setItem(LANTERN_SAVE_KEY,s),
      sound,silence,reducedMotion:media.matches||!motion,onExit:()=>exit.current()};
    const game=createGame(host);gameRef.current=game;
    const resize=new ResizeObserver(()=>{const {width,height}=size();game.resize(width,height);});
    resize.observe(el);
    const visibility=()=>game.visible(!document.hidden);
    const preference=()=>{host.reducedMotion=media.matches||!motion;};
    const tap=(e:PointerEvent)=>{
      if(!e.isPrimary||e.button!==0)return;
      const box=el.getBoundingClientRect();
      game.tap(e.clientX-box.left,e.clientY-box.top);
      if(audio.get('harbor')?.paused&&audio.get('harbor')?.error)setAudioUnavailable(true);
    };
    el.addEventListener('pointerdown',tap);document.addEventListener('visibilitychange',visibility);
    media.addEventListener('change',preference);visibility();
    el.focus({preventScroll:true});
    return ()=>{
      dialog.close();gameRef.current=null;
      document.documentElement.style.overflow=previous;
      document.removeEventListener('visibilitychange',visibility);el.removeEventListener('pointerdown',tap);
      media.removeEventListener('change',preference);resize.disconnect();game.dispose();audio.clear();
    };
  },[motion]);
  return <dialog ref={modal} className={styles.stage} aria-label="潮汐灯港" onCancel={e=>{e.preventDefault();onBack();}}>
    <div className={styles.frame}>
      <div className={styles.bar}>
        <button onClick={onBack}><ArrowLeft size={18}/>返回</button>
        {audioUnavailable&&<span role="status">点声音开关重新播放</span>}
        <button onClick={async()=>setShared(await onShare())}><Share2 size={16}/>{shared?'已复制':'分享'}</button>
      </div>
      <div className={styles.board}>
        <canvas ref={canvas} aria-label="点按岛屿旋转水道，连接左右两岸并点亮所有菱形灯岛" tabIndex={-1}/>
        {controls.map(({x,y,w,h,label},i)=><button type="button" key={i} className={styles.key}
          aria-label={label} style={{left:x,top:y,width:w,height:h}} onClick={()=>gameRef.current?.tap(x+w/2,y+h/2,'keyboard')}/>)}
      </div>
    </div>
  </dialog>;
}
