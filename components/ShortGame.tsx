'use client';

import {useEffect,useRef,useState,type CSSProperties} from 'react';
import {ArrowUpRight,Download,Music2,Pause,Play,RotateCcw,Square,Volume2,VolumeX} from 'lucide-react';
import {shortGames} from '@/lib/short-games/registry';
import {downloadBlob,downloadCard,resultCard} from '@/lib/short-games/card';
import {soundtrack} from '@/lib/short-games/audio';
import {drawIsland} from '@/lib/short-games/rescue-island';
import {islandSong,songWav,type IslandSong} from '@/lib/short-games/rescue-song';
import type {IslandView, ShortRound, VoyageView} from '@/lib/short-games/types';
import s from './ShortGame.module.css';

type Props={moduleId:string;onClassic:()=>void;paused:boolean;reducedMotion:boolean};
type Display=Pick<ShortRound,'score'|'status'|'instruction'|'result'|'progress'|'home'>;
type Controls={
  pause:(value:boolean)=>void;
  replay:()=>void;
  restart:(mode?:'next'|'friend')=>void;
  saveCard:()=>void;
  sound:(value:boolean)=>void;
  visit:(index:number)=>void;
  song:(action:'play'|'stop'|'save')=>void;
};

const soundUnavailable='声音暂不可用，可静音游玩。';

export default function ShortGame({moduleId,onClassic,paused,reducedMotion}:Props) {
  const game=shortGames[moduleId];
  const canvas=useRef<HTMLCanvasElement>(null);
  const harborCanvas=useRef<HTMLCanvasElement>(null);
  const control=useRef<Controls|null>(null);
  const reduced=useRef(reducedMotion);
  const [hud,setHud]=useState<Display>({score:0,status:''});
  const [frozen,setFrozen]=useState(false),[muted,setMuted]=useState(false);
  const [message,setMessage]=useState('');
  const [playing,setPlaying]=useState(false);
  const atHome=!!(hud.result&&hud.home);
  const nextVoyage=hud.result?.nextVoyage;
  const quiet=message===soundUnavailable;

  useEffect(()=>{reduced.current=reducedMotion;},[reducedMotion]);
  useEffect(()=>{
    const node=canvas.current;
    if(!node)return;
    const ctx=node.getContext('2d');
    if(!ctx){setMessage('无法打开画布，可进入原作与存档。');return;}
    const music=soundtrack(game,()=>{
      setMuted(true);
      setPlaying(false);
      setMessage(soundUnavailable);
    });
    let recording:IslandSong|undefined;
    const layer=harborCanvas.current;
    const load=new AbortController();
    let harbor: Awaited<ReturnType<typeof import('@/lib/short-games/harbor').createHarbor>>;
    const host={
      random:Math.random,
      voyage:0,
      signal:music.signal,
      voyageSong(notes:readonly number[],beat:number){
        music.voyageSong(notes,beat);
        wake(performance.now());
      },
      chime:music.chime,
      drawIsland(context:CanvasRenderingContext2D,view:IslandView) {
        drawIsland(context,view,reduced.current||view.snapshot?-1:music.songPosition());
      },
      get reducedMotion(){return reduced.current;},
      drawHarbor(view:VoyageView,snapshot=false) {
        if (!layer || !harbor) return false;
        const ready=harbor.draw(view,snapshot);
        if (layer.dataset.modelReady!==String(ready)) layer.dataset.modelReady=String(ready);
        return ready;
      }
    };
    let round=game.create(host), started=false, stopped=false, last=0, frame=0;
    let active:number|null=null, prior:Display|undefined;
    function draw() {
      if(!ctx)return;
      ctx.save();
      ctx.clearRect(0,0,360,420);
      round.draw(ctx);
      ctx.restore();
      if(!prior||prior.score!==round.score||prior.status!==round.status||prior.instruction!==round.instruction||prior.result!==round.result||prior.home!==round.home) {
        prior={score:round.score,status:round.status,instruction:round.instruction,result:round.result,progress:round.progress,home:round.home};
        setHud(prior);
      }
    }
    function render(now:number) {
      if(stopped || document.hidden)return;
      const homeScene=round.result&&round.home;
      if (last && now-last < (host.reducedMotion?80:homeScene?33:started?15:46)) {
        frame=requestAnimationFrame(render);
        return;
      }
      if(round.voyageReplay?.active) {
        // Match the scheduled ship horns even when a frame is dropped.
        round.tick(last?(now-last)/1000:0);
      }else if((started||!host.reducedMotion)&&(!round.result||homeScene)) {
        round.tick(last?Math.min(round.home ? .1 : .05,(now-last)/1000):0);
        if(started&&!round.result)music.tick(round.score);
      }
      last=now;
      draw();
      if(!round.result||round.voyageReplay?.active||homeScene&&!host.reducedMotion)frame=requestAnimationFrame(render);
    }
    function wake(start=0){
      cancelAnimationFrame(frame);
      last=start;
      frame=requestAnimationFrame(render);
    }
    function noModel() {
      if (layer) layer.dataset.modelReady='false';
      harbor?.dispose();
      harbor=undefined;
      draw();
    }
    if (layer) {
      layer.addEventListener('webglcontextlost',noModel);
      void import('@/lib/short-games/harbor').then(({createHarbor})=>createHarbor(layer,load.signal))
        .then(result=>{
          if(load.signal.aborted) { result?.dispose(); return; }
          if(!result){ noModel(); return; }
          harbor=result;
          draw();
        })
        .catch(error=>{
          if(load.signal.aborted)return;
          console.warn('帆船模型暂时不可用，继续使用平面海图',error);
          noModel();
        });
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
    function rest(){
      cancel();
      cancelAnimationFrame(frame);
      music.pause();
      setPlaying(false);
      if(round.voyageReplay?.active){
        round.voyageReplay.finish();
        draw();
      }
    }
    function pause(value:boolean){
      if(value)rest();
      else{
        if(started&&!round.voyageReplay)music.unlock();
        wake();
      }
      stopped=value;
    }
    function blur(){
      if(started&&!round.result)setFrozen(true);
      if(round.result&&(round.home||round.voyageReplay))rest();
      else if(started||round.result)pause(true);
      else music.pause();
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
    function visit(index:number) {
      if(stopped||active!==null||!round.home)return;
      music.unlock();
      started=true;
      node?.focus({preventScroll:true});
      round.key?.(String(index+1));
      draw();
    }
    function key(event:KeyboardEvent){
      if(!round.key||event.repeat||stopped||event.ctrlKey||event.metaKey||event.altKey)return;
      if(round.home&&/^[1-4]$/.test(event.key)){
        event.preventDefault();
        visit(Number(event.key)-1);
        return;
      }
      if(round.result)return;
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
    const suppressCanvasClick=(event:TouchEvent)=>{if(event.cancelable)event.preventDefault();};
    node.addEventListener('touchstart',suppressCanvasClick,{passive:false});
    node.addEventListener('keydown',key);
    window.addEventListener('blur',blur);
    window.addEventListener('focus',visibility);
    document.addEventListener('visibilitychange',visibility);
    const observer=new ResizeObserver(resize);
    observer.observe(node);
    resize();
    wake();
    control.current={pause,visit,replay(){
      if(stopped||document.hidden||!round.voyageReplay)return;
      music.unlock();
      round.voyageReplay.play();
      draw();
    },song(action){
      if(stopped||!round.result||!round.home)return;
      setMessage('');
      if(action==='stop'){
        music.stopSong();
        setPlaying(false);
        return;
      }
      try {
        recording??=islandSong(round.home.turns);
        if(action==='save'){
          downloadBlob(songWav(recording),round.home.name+'-归家曲.wav');
        } else {
          music.setEnabled(true);
          setMuted(false);
          music.unlock();
          setPlaying(music.playSong(recording,()=>setPlaying(false)));
        }
      } catch {
        setMessage('岛歌生成失败，请重试。');
      }
    },async saveCard(){
      if(!round.result)return;
      setMessage('');
      try {
        const card=resultCard(game,round,layer);
        await downloadCard(card,(round.home?.name??game.title)+'-'+round.score+'分.png',load.signal);
      } catch {
        setMessage('无法生成纪念卡，请重试。');
      }
    },restart(mode){
      cancel();
      if(mode==='next'&&round.result?.nextVoyage)host.voyage=round.result.nextVoyage.index;
      round=mode==='friend'&&round.rematch ? round.rematch() : game.create(host);
      started=false;
      stopped=false;
      music.dispose();
      recording=undefined;
      setPlaying(false);
      setMessage('');
      draw();
      wake();
      node.focus({preventScroll:true});
    },sound(value){
      music.setEnabled(value);
      if(!value)setPlaying(false);
      if(value&&!stopped){
        music.unlock();
        music.chime(72,79);
      }
    }};
    return ()=>{
      control.current=null;
      load.abort();
      layer?.removeEventListener('webglcontextlost',noModel);
      harbor?.dispose();
      cancelAnimationFrame(frame);
      observer.disconnect();
      for(const name of events)node.removeEventListener(name,pointer);
      node.removeEventListener('touchstart',suppressCanvasClick);
      node.removeEventListener('keydown',key);
      window.removeEventListener('blur',blur);
      window.removeEventListener('focus',visibility);
      document.removeEventListener('visibilitychange',visibility);
      music.dispose();
    };
  },[game]);
  useEffect(()=>control.current?.pause(paused||frozen),[paused,frozen]);

  return <section className={s.game} data-short-game={moduleId} style={{'--accent':game.accent,'--paper':game.background} as CSSProperties}>
    <div className={s.layout} data-island={atHome||undefined} data-voyage={nextVoyage?true:undefined}>
      <header className={s.summary}>
        <div className={s.row}>
          {atHome||nextVoyage?<h2>{hud.result?.won?'挑战成功':'本局结束'}</h2>:<h1>{game.title}</h1>}
          <b className={s.score}>{hud.score} 分</b>
          {quiet&&!nextVoyage&&<span role="status" className={s.quiet}>声音暂不可用</span>}
          <button type="button" disabled={!hud.status} aria-label={muted?'开启声音':'静音'}
            title={quiet?soundUnavailable:muted?'开启声音':'静音'}
            onClick={()=>{setMessage('');setMuted(!muted);control.current?.sound(muted);}}>{muted?<VolumeX/>:<Volume2/>}</button>
          {nextVoyage&&<button type="button" aria-label="保存纪念卡" title="保存纪念卡" onClick={()=>control.current?.saveCard()}><Download/></button>}
          {!atHome&&!nextVoyage&&<button type="button" aria-label={frozen?'继续游戏':'暂停游戏'} title={frozen?'继续游戏':'暂停游戏'} disabled={!hud.status||!!hud.result} onClick={()=>setFrozen(!frozen)}>{frozen?<Play/>:<Pause/>}</button>}
        </div>
        {!atHome&&!nextVoyage&&<p aria-live="polite">{hud.instruction??hud.home?.message??game.instruction}</p>}
        <div className={s.stats} role="status">
          {nextVoyage&&<p>{hud.instruction}</p>}
          <strong>{hud.status}</strong>
        </div>
        {moduleId==='mistbound-letters'&&!nextVoyage&&<div className={s.meter} aria-hidden="true"><i style={{width:(hud.progress??0)*100+'%'}}/></div>}
        {atHome&&<div role="status" className={s.album}>
          <p>{hud.home?.message}</p>
          <div className={s.actions}>
            <button type="button" onClick={()=>control.current?.song(playing?'stop':'play')}>
              {playing?<><Square/>停止播放</>:<><Music2/>听岛歌</>}
            </button>
            <button type="button" onClick={()=>control.current?.song('save')}><Download/>保存岛歌</button>
            <button type="button" onClick={()=>control.current?.restart()}><RotateCcw/>再玩一次</button>
            <button type="button" onClick={()=>control.current?.saveCard()}><Download/>保存纪念卡</button>
          </div>
        </div>}
        {message&&!quiet&&<p role="status">{message}</p>}
      </header>
      <div className={s.board}>
        <canvas ref={canvas} width={360} height={420} tabIndex={0} aria-label={game.title+'，'+(hud.instruction??hud.home?.message??game.instruction)}/>
        {moduleId==='mistbound-letters'&&<canvas ref={harborCanvas} className={s.harbor} aria-hidden="true"/>}
        {!frozen&&hud.home?.residents.map(({name,count,remaining,x,y},i)=><button
          key={name} type="button" className={s.resident} data-resident={i}
          aria-label={atHome?`拜访${name}，${count} 只归家`:`${name}，${count} 只归家，盘上 ${remaining} 只`}
          title={name+' · '+(atHome?'拜访':'尝试聚圈')+' · '+(i+1)}
          style={{left:x/360*100+'%',top:y/420*100+'%'}}
          onClick={()=>control.current?.visit(i)}
        />)}
        {!atHome&&!nextVoyage&&(hud.result||frozen)&&<div className={s.shade}>
          <div role="status">
            <h2>{hud.result?(hud.result.won?'挑战成功':'本局结束'):'已暂停'}</h2>
            {hud.result&&<p>{hud.result.text}</p>}
            <button type="button" onClick={()=>{if(hud.result)control.current?.restart();setFrozen(false);}}>
              {hud.result?<><RotateCcw/>再玩一次</>:<><Play/>继续游戏</>}
            </button>
            {hud.result&&<button type="button" className={s.reset} onClick={()=>control.current?.saveCard()}><Download/>保存纪念卡</button>}
            {frozen&&!hud.result&&<button type="button" className={s.reset} onClick={()=>{control.current?.restart(hud.home?.rival!==undefined?'friend':undefined);setFrozen(false);}}><RotateCcw/>重新开始</button>}
          </div>
        </div>}
      </div>
      <footer className={s.footer} role={nextVoyage?'status':undefined}>
        {nextVoyage?<>
          <button type="button" onClick={()=>control.current?.replay()} disabled={reducedMotion&&muted}>
            {reducedMotion?<><Music2/>重听船号</>:<><Play/>回放航线</>}
          </button>
          <button type="button" className={s.next} onClick={()=>control.current?.restart('next')}>
            下一航 · {nextVoyage.name}<ArrowUpRight/>
          </button>
          <button type="button" onClick={()=>control.current?.restart()}><RotateCcw/>再玩一次</button>
        </>:<span className={s.keyboard}>{moduleId==='mistbound-letters'?'方向键也能驾驶邮船':atHome?'按 1 至 4 拜访岛上伙伴':'方向键选伙伴，回车营救，空格合救，按 1 至 4 聚圈'}</span>}
        {atHome&&<button type="button" className={s.friend} title="换人挑战相同棋盘与补给顺序" onClick={()=>control.current?.restart('friend')}>好友同盘</button>}
        <button type="button" className={s.classic} disabled={!hud.status&&!message} onClick={onClassic}>原作与存档<ArrowUpRight/></button>
      </footer>
    </div>
  </section>;
}
