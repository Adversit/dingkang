'use client';

import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {ArrowUpRight,Pause,Play,RotateCcw,Volume2,VolumeX} from 'lucide-react';
import {shortGames} from '@/lib/short-games/registry';
import {soundtrack} from '@/lib/short-games/audio';
import type {ShortRound} from '@/lib/short-games/types';
import s from './ShortGame.module.css';

type Props={moduleId:string;onClassic:()=>void;paused:boolean;reducedMotion:boolean};
type Display=Pick<ShortRound,'score'|'status'|'result'>;

export default function ShortGame({moduleId,onClassic,paused,reducedMotion}:Props) {
  const game=shortGames[moduleId];
  const canvas=useRef<HTMLCanvasElement>(null);
  const control=useRef<{pause:(value:boolean)=>void;restart:()=>void;sound:(value:boolean)=>void}|null>(null);
  const reduced=useRef(reducedMotion);
  const [hud,setHud]=useState<Display>({score:0,status:''});
  const [frozen,setFrozen]=useState(false),[muted,setMuted]=useState(false);
  const [message,setMessage]=useState('');

  useEffect(()=>{reduced.current=reducedMotion;},[reducedMotion]);
  useEffect(()=>{
    const node=canvas.current;
    if(!node)return;
    const ctx=node.getContext('2d');
    if(!ctx){setMessage('无法打开画布，请试试原版。');return;}
    const music=soundtrack(game,()=>{setMuted(true);setMessage('声音暂不可用，可静音游玩。');});
    const host={random:Math.random,chime:music.chime,get reducedMotion(){return reduced.current;}};
    let round=game.create(host), started=false, stopped=false, last=0, frame=0;
    let active:number|null=null, prior:Display|undefined;
    function draw() {
      if(!ctx)return;
      ctx.save();
      ctx.clearRect(0,0,360,420);
      round.draw(ctx);
      ctx.restore();
      if(!prior||prior.score!==round.score||prior.status!==round.status||prior.result!==round.result) {
        prior={score:round.score,status:round.status,result:round.result};
        setHud(prior);
      }
    }
    function render(now:number) {
      if(stopped || document.hidden)return;
      if(started&&!round.result) {
        round.tick(last?Math.min(.05,(now-last)/1000):0);
        if(!round.result)music.tick();
      }
      last=now;
      draw();
      if(!round.result)frame=requestAnimationFrame(render);
    }
    function wake(){
      cancelAnimationFrame(frame);
      last=0;
      frame=requestAnimationFrame(render);
    }
    function resize(){
      if(!node || !ctx)return;
      const scale=Math.min(3,Math.max(1,devicePixelRatio*node.clientWidth/360));
      node.width=Math.round(360*scale);
      node.height=Math.round(420*scale);
      ctx.setTransform(node.width/360,0,0,node.height/420,0,0);
      draw();
    }
    function cancel() {
      if(active!==null && !round.result)round.pointer('cancel',0,0);
      active=null;
    }
    function pause(value:boolean){
      if(value){
        cancel();
        cancelAnimationFrame(frame);
        music.pause();
      }else{
        if(started)music.unlock();
        wake();
      }
      stopped=value;
    }
    function blur(){
      if(started&&!round.result)setFrozen(true);
      if(started || round.result)pause(true);
    }
    function visibility(){
      if(document.hidden)blur();
      else if(!stopped)wake();
    }
    function pointer(event:PointerEvent){
      if(stopped||round.result||!node||!event.isPrimary)return;
      const box=node.getBoundingClientRect();
      const x=(event.clientX-box.left)*360/box.width, y=(event.clientY-box.top)*420/box.height;
      if(event.type==='pointerdown'){
        if(event.button!==0||active!==null)return;
        active=event.pointerId;
        node.setPointerCapture(active);
        node.focus({preventScroll:true});
        started=true;
        music.unlock();
        round.pointer('down',x,y);
      }else if(event.pointerId===active){
        if(event.type==='pointermove')round.pointer('move',x,y);
        else if(event.type==='pointerup' && x>=0 && x<360 && y>=0 && y<420){
          active=null;
          round.pointer('up',x,y);
        }else cancel();
      }else return;
      draw();
    }
    function key(event:KeyboardEvent){
      if(!round.key||event.repeat||stopped||round.result||event.ctrlKey||event.metaKey||event.altKey)return;
      if(!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Enter',' '].includes(event.key))return;
      event.preventDefault();
      music.unlock();
      started=true;
      round.key(event.key);
      draw();
    }
    const events=['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'] as const;
    for (const name of events)node.addEventListener(name,pointer);
    // A finishing touch can synthesize a click on the newly mounted replay button.
    const suppressCanvasClick=(event:TouchEvent)=>event.preventDefault();
    node.addEventListener('touchstart',suppressCanvasClick,{passive:false});
    node.addEventListener('keydown',key);
    window.addEventListener('blur',blur);
    document.addEventListener('visibilitychange',visibility);
    const observer=new ResizeObserver(resize);
    observer.observe(node);
    resize();
    wake();
    control.current={pause,restart(){
      cancel();
      round=game.create(host);
      started=false;
      stopped=false;
      music.dispose();
      draw();
      wake();
      node.focus({preventScroll:true});
    },sound(value){
      music.setEnabled(value);
      if(value&&!stopped){
        music.unlock();
        music.chime(72,79);
      }
    }};
    return ()=>{
      control.current=null;
      cancelAnimationFrame(frame);
      observer.disconnect();
      for(const name of events)node.removeEventListener(name,pointer);
      node.removeEventListener('touchstart',suppressCanvasClick);
      node.removeEventListener('keydown',key);
      window.removeEventListener('blur',blur);
      document.removeEventListener('visibilitychange',visibility);
      music.dispose();
    };
  },[game]);
  useEffect(()=>control.current?.pause(paused||frozen),[paused,frozen]);

  return <section className={s.game} data-short-game={moduleId} style={{'--accent':game.accent,'--paper':game.background} as CSSProperties}>
    <div className={s.layout}>
      <header className={s.summary}>
        <div className={s.row}>
          <h1>{game.title}</h1>
          <button type="button" disabled={!hud.status} aria-label={muted?'开启声音':'静音'} title={muted?'开启声音':'静音'} onClick={()=>{setMessage('');setMuted(!muted);control.current?.sound(muted);}}>{muted?<VolumeX/>:<Volume2/>}</button>
          <button type="button" aria-label={frozen?'继续游戏':'暂停游戏'} title={frozen?'继续游戏':'暂停游戏'} disabled={!hud.status||!!hud.result} onClick={()=>setFrozen(!frozen)}>{frozen?<Play/>:<Pause/>}</button>
        </div>
        <p>{game.instruction}</p>
        <div className={s.stats}><strong>{hud.status}</strong><b>{hud.score} 分</b></div>
        {message&&<p role="status">{message}</p>}
      </header>
      <div className={s.board}>
        <canvas ref={canvas} width={360} height={420} tabIndex={0} aria-label={game.title+'，'+game.instruction}/>
        {(hud.result||frozen)&&<div className={s.shade}>
          <div role="status">
            <h2>{hud.result?(hud.result.won?'挑战成功':'本局结束'):'已暂停'}</h2>
            {hud.result&&<p>{hud.result.text}</p>}
            <button type="button" onClick={()=>{if(hud.result)control.current?.restart();setFrozen(false);}}>
              {hud.result?<><RotateCcw/>再玩一次</>:<><Play/>继续游戏</>}
            </button>
          </div>
        </div>}
      </div>
      <button type="button" className={s.classic} disabled={!hud.status&&!message} onClick={onClassic}>进入原版<ArrowUpRight/></button>
    </div>
  </section>;
}
