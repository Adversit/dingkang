'use client';

import {useEffect,useLayoutEffect,useRef,useState,type PointerEvent} from 'react';
import {Camera, Check, Download, FlipVertical, Play, RotateCw, ScanLine, Square, X} from 'lucide-react';
import type {Lens} from '@/lib/astra/instrument';
import {rows,strip,tracks,trackFrequency,trackY} from '@/lib/astra/music-box-score';
import {pluckAt} from '@/lib/astra/music-box-player';
import {flip,inspect,orient,reverse,type Corners,type Picture,type Point} from '@/lib/astra/music-box-scan';
import {adviceFor,isSpecimen,measured,paintCheck,paintImage,readStrip,recommendation,report,savePng,specimen,verdicts} from '@/lib/astra/music-box-check';
import styles from './MusicBoxCheck.module.css';

type Shot={
  photo:Picture;
  corners:Corners;
  simulated:boolean;
  generated:boolean;
  adjusted:boolean;
  verified:boolean;
} & ReturnType<typeof inspect>;
type Props={lens:Lens;tag?:string;close():void;cut():boolean};
type Mode='原谱'|'孔位';
const cornersNames=['进纸端高音角','末端高音角','末端低音角','进纸端低音角'];

function Edges({photo,corners,update}:{photo:Picture;corners:Corners;update(points:Corners):void}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const drag=useRef<{id:number;x:number;y:number;start:Point}|null>(null);
  useEffect(()=>paintImage(canvas.current!,photo),[photo]);

  function place(i:number,x:number,y:number) {
    const next:Corners=[...corners];
    next[i]={x:Math.max(0,Math.min(photo.width-1,x)),y:Math.max(0,Math.min(photo.height-1,y))};
    update(next);
  }
  function move(e:PointerEvent<HTMLButtonElement>,i:number){
    const handle=drag.current;
    if(!handle||handle.id!==e.pointerId)return;
    const rect=canvas.current!.getBoundingClientRect();
    place(i,handle.start.x+(e.clientX-handle.x)*photo.width/rect.width,
      handle.start.y+(e.clientY-handle.y)*photo.height/rect.height);
  }
  return <div className={styles.edges} style={{width:'min(100%, '+(40*photo.width/photo.height)+'dvh)'}}>
    <canvas ref={canvas} aria-label="纸带原图"/>
    <svg viewBox={'0 0 '+photo.width+' '+photo.height} aria-hidden="true">
      <polygon points={corners.map(p=>p.x+','+p.y).join(' ')} fill="#fff9c21c" stroke="#28c094" strokeWidth={2} vectorEffect="non-scaling-stroke"/>
      <line x1={corners[0].x} y1={corners[0].y} x2={corners[3].x} y2={corners[3].y}
        stroke="#ec6e24" strokeWidth={4} vectorEffect="non-scaling-stroke"/>
    </svg>
    {corners.map(({x,y},i)=><button key={i} aria-label={cornersNames[i]}
      style={{left:100*x/photo.width+'%',top:100*y/photo.height+'%'}}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return;
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current={id:e.pointerId,x:e.clientX,y:e.clientY,start:{x,y}};
      }}
      onPointerMove={e=>move(e,i)}
      onLostPointerCapture={()=>{drag.current=null;}}
      onKeyDown={e=>{
        const delta:Record<string,number[]>={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowLeft:[-1,0],ArrowRight:[1,0]};
        const step=delta[e.key];
        if(step){
          e.preventDefault();
          const n=e.shiftKey?5:1;
          place(i,x+n*step[0],y+n*step[1]);
        }
      }}/>)}
  </div>;
}

export default function MusicBoxCheck({lens,tag,close,cut}:Props) {
  const dialog=useRef<HTMLDialogElement>(null);
  const file=useRef<HTMLInputElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const current=useRef<AbortController|null>(null);
  const speaker=useRef<AudioContext|null>(null);
  const timer=useRef(0);
  const [shot,setShot]=useState<Shot>();
  const [corners,setCorners]=useState<Corners>();
  const [index,setIndex]=useState(0);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [playing,setPlaying]=useState<Mode>();
  const [active,setActive]=useState(-1);
  const targets=lens.notes.map(n=>rows[n]);

  function stop(){
    clearInterval(timer.current);
    if(speaker.current)void speaker.current.close();
    speaker.current=null;
    setPlaying(undefined);
    setActive(-1);
  }
  function choose(result:Shot) {
    setShot(result);
    const unclear=result.beats.findIndex(b=>b.state==='unclear');
    setIndex(unclear>=0?unclear:Math.max(0,result.beats.findIndex(b=>b.state!=='match')));
    setCorners(result.verified?undefined:result.corners);
  }

  useLayoutEffect(()=>{
    const panel=dialog.current!;
    panel.showModal();
    function hide(){if(document.hidden)stop();}
    document.addEventListener('visibilitychange',hide);
    return ()=>{
      document.removeEventListener('visibilitychange',hide);
      current.current?.abort();
      stop();
      panel.close();
    };
  },[]);

  useEffect(()=>{
    if(!shot||!canvas.current||corners)return;
    paintCheck(canvas.current,shot.paper,shot.beats,active<0?index:active);
  },[shot,index,corners,active]);

  async function open(source?:File) {
    stop();
    current.current?.abort();
    const controller=current.current=new AbortController();
    const {signal}=controller;
    setBusy(true);
    setError('');
    setCorners(undefined);
    setShot(undefined);
    try {
      const photo=source?await readStrip(source,signal):specimen(lens,tag);
      signal.throwIfAborted();
      const {corners:points,labeled}=orient(photo);
      choose({photo,corners:points,adjusted:false,verified:labeled,generated:!source,simulated:!source||isSpecimen(photo),
        ...inspect(photo,points,targets)});
    }catch(e){
      if(!signal.aborted)setError(e instanceof Error&&e.name==='Error'?e.message:'无法读取这张照片，请换一张清楚的纸带照片。');
    }finally{
      if(!signal.aborted)setBusy(false);
    }
  }
  function confirm() {
    if(!shot||!corners)return;
    try{
      const result=inspect(shot.photo,corners,targets);
      choose({...shot,...result,corners,verified:true,adjusted:true});
      setError('');
    }catch(e){
      setError(e instanceof Error?e.message:'无法定位，请重拍。');
    }
  }

  async function save(sample:boolean) {
    if(!shot)return;
    setError('');
    try{
      const prefix=tag?'八音盒-'+tag+'号-':'八音盒-';
      if(sample){
        if(!shot.generated)return;
        const raw=document.createElement('canvas');
        paintImage(raw,shot.photo);
        await savePng(raw,prefix+'模拟打孔样张');
      }else{
        const page=report(shot.beats,lens.tempo,shot.simulated,shot.adjusted,tag);
        await savePng(page,prefix+(shot.simulated?'模拟校对单':'孔位校对单'));
      }
    }catch{
      setError('暂时无法保存，请允许图片下载后重试。');
    }
  }

  async function play(mode:Mode) {
    if(!shot)return;
    stop();
    if(mode===playing)return;
    setError('');
    let audio:AudioContext|undefined;
    try{
      audio=speaker.current=new AudioContext();
      await audio.resume();
      if(audio!==speaker.current)return;
      const start=audio.currentTime+.012;
      const step=60/lens.tempo;
      for(const [i,beat] of shot.beats.entries()){
        const notes=mode==='原谱'?[beat.target]:beat.state==='unclear'?[]:beat.marks.map(m=>m.row);
        for(const row of notes)pluckAt(audio,trackFrequency(row),start+i*step);
      }
      const sink=audio;
      setPlaying(mode);
      timer.current=window.setInterval(()=>{
        const t=Math.floor((sink.currentTime-start)/step);
        if(t>=8)stop();
        else setActive(t);
      },35);
    }catch{
      if(audio&&audio!==speaker.current)return;
      stop();
      setError('声音暂不可用，可以继续对照孔位。');
    }
  }

  const beat=shot?.beats[index];
  const verdict=shot?recommendation(shot.beats):'';
  return <dialog className={styles.dialog} aria-label="纸带校对" ref={dialog} onCancel={e=>{e.preventDefault();close();}}>
    <header>
      <h2>{tag&&tag+' 号 · '}纸带校对</h2>
      {shot&&<span>{shot.simulated?'模拟样张':'本地图片'}</span>}
      <button onClick={close} aria-label="关闭校对"><X size={21}/></button>
    </header>
    <input hidden ref={file} type="file" aria-label="选择纸带照片" accept="image/jpeg,image/png,image/webp"
      onChange={e=>{
        const selected=e.currentTarget.files?.[0];
        e.currentTarget.value='';
        if(selected)void open(selected);
      }}/>
    <div className={styles.actions}>
      <button className={styles.main} onClick={()=>file.current?.click()} disabled={busy}>
        <Camera size={19}/>{busy?'正在校对':'选纸带照片'}</button>
      {!shot?.generated?<button onClick={()=>open()} disabled={busy}>试模拟样张</button>:
        <button onClick={()=>save(true)}><Download size={18}/>下载样张</button>}
    </div>
    {!shot&&<div className={styles.guide}>
      <svg viewBox="0 0 340 118" aria-label="拍摄示意，深色底板上完整放置一条旋律纸带">
        <rect width={340} height={118} rx={12} fill="#113832"/>
        <g transform="translate(26,26) scale(1.6)">
          <rect width={180} height={41} fill="#fff3d2" rx={1}/>
          <path d="M4 20.5h12m-9-3-3 3 3 3" fill="none" stroke="#a43121" strokeWidth={1.2}/>
          {targets.map((v,i)=><g key={i} transform={'translate('+(strip.lead+i*strip.step)+' 0)'}>
            <line x1={0} x2={0} y1={5} y2={36} stroke="#decdb2" strokeWidth={.65}/>
            <circle r={1.25} cy={trackY(v)} fill="#0b2e26"/>
          </g>)}
        </g>
        <path d="M12 33V12h21m274 0h21v21M12 85v21h21m274 0h21V85" stroke="#fac071" fill="none" strokeWidth={2}/>
      </svg>
      <p>只拍一条打好孔的旋律条。放在深色底板上，露出四角，先送入的一端朝左。</p>
      <p>支持 JPG、PNG、WebP，最大 12 MB。照片在本机处理，校对单不带照片。</p>
    </div>}
    {error&&<p role="alert">{error}</p>}
    {shot&&corners&&<>
      <p className={styles.help}>橙边是先送入端。拖动圆点贴合四角，方向键微调。低音 C4 应在下方。</p>
      <Edges photo={shot.photo} corners={corners} update={setCorners}/>
      <div className={styles.turn}>
        <button onClick={()=>setCorners(reverse(corners))}><RotateCw size={16}/>掉头</button>
        <button onClick={()=>setCorners(flip(corners))}><FlipVertical size={16}/>翻面</button>
        <button className={styles.main} onClick={confirm}><Check size={17}/>确认方向</button>
      </div>
      {shot.verified&&<button className={styles.undo} onClick={()=>{setError('');setCorners(undefined);}}>取消调整</button>}
    </>}
    {shot&&!corners&&beat&&<div className={styles.result}>
      <div>
        <div className={styles.key}><span>目标孔</span><span>异常孔</span>
          <button onClick={()=>{stop();setError('');setCorners(shot.corners);}}><ScanLine size={17}/>调四角</button>
        </div>
        <canvas ref={canvas} aria-label="矫正后的八拍孔位近景"/>
        <div className={styles.beats} role="group" aria-label="逐拍核对">
          {shot.beats.map((b,i)=><button key={i} data-verdict={b.state} aria-pressed={index===i}
            data-playing={active===i} aria-label={'第 '+(i+1)+' 拍，'+verdicts[b.state]}
            onClick={()=>{stop();setIndex(i);}}>
            <span>{i+1}</span><b>{verdicts[b.state]}</b>
          </button>)}
        </div>
      </div>
      <div className={styles.summary}>
        <h3>{verdict}</h3>
        <p role="status"><strong>第 {index+1} 拍</strong>　目标 {tracks[beat.target]}，读数 {measured(beat)}</p>
        <p>{adviceFor(beat,verdict)}</p>
        <p className={styles.measure}>目标距先送端 {strip.lead+index*strip.step} 毫米，距下边 {strip.width-trackY(beat.target)} 毫米。</p>
        <div className={styles.listen}>
          {(['原谱','孔位'] as const).map(mode=><button key={mode} aria-pressed={playing===mode}
            onClick={()=>play(mode)}>
            {playing===mode?<Square size={14} fill="currentColor"/>:<Play size={14} fill="currentColor"/>}听{mode}
          </button>)}
        </div>
        <div className={styles.exports}>
          <button className={styles.main} onClick={()=>save(false)}><Download size={18}/>保存校对单</button>
          {verdict==='建议换带'&&<button onClick={()=>setError(cut()?'':'无法保存切割图，请允许下载后重试。')}
            aria-label="下载原谱切割图" title="下载原谱的 SVG 切割图"><Download size={17}/>重做 SVG</button>}
        </div>
        <p className={styles.measure}>疑点不发声，请对照实物试音。</p>
      </div>
    </div>}
  </dialog>;
}
