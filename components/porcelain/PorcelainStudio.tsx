'use client';

import {focusStudioTitle} from '../StudioFocus';

import {useEffect, useRef, useState, type PointerEvent as ReactPointer} from 'react';
import {
  ArrowLeft, ArrowUpRight, Check, Download, FileBox, ImageDown, Link2, LoaderCircle, Move3d,
  Music2, Pause, Play, RotateCcw, RotateCw, Shuffle, X, ZoomIn, ZoomOut,
} from 'lucide-react';
import {useHydrated} from '../use-hydrated';
import {Chimes} from '@/lib/astra/music';
import {musicBoxPath} from '@/lib/astra/music-box-link';
import {glazeNames, glazes, nextTune, pitches, porcelainPath, readRecipe, shapeNames, shapes, tune,
  type Recipe} from '@/lib/porcelain/recipe';
import {openStage, type Light, type Stage} from '@/lib/porcelain/stage';
import styles from './Porcelain.module.css';

type Props = {entrySearch:string; motion:boolean; backLabel:string; onBack:()=>void; onEdit:(path:string)=>void};
type Format = 'stl' | 'glb' | 'png';
const filenames={glb:'数字模型',stl:'打样文件',png:'纪念卡'};
const silhouettes={
  plum:'M19 2H29V6Q28 8 37 11C47 16 31 33 34 44H14C17 33 1 16 11 11Q20 8 19 6Z',
  pear:'M17 2H31C24 15 39 23 40 30Q42 39 34 44H14Q6 39 8 30C9 23 24 15 17 2Z',
  bowl:'M3 17Q7 14 11 17T20 17T29 17T38 17Q42 14 45 17C45 28 43 37 33 39L32 44H16L15 39C5 37 3 28 3 17Z',
};

function download(blob:Blob,name:string) {
  const target=document.createElement('a');
  const url=URL.createObjectURL(blob);
  target.href=url;
  target.download=name;
  target.click();
  setTimeout(()=>URL.revokeObjectURL(url),30000);
}

function Halo({recipe,beat}:{recipe:Recipe;beat:number}) {
  return <svg viewBox="0 0 640 640" className={styles.halo} aria-hidden="true">
    <circle cx="320" cy="320" r="297"/>
    <circle cx="320" cy="320" r="284" opacity=".7"/>
    <circle cx="320" cy="320" r="241" opacity=".4"/>
    <circle cx="320" cy="320" r="276" strokeWidth="7" strokeDasharray="1 8.03"/>
    {recipe.lens.notes.map((pitch,i)=><g key={i} transform={'rotate('+(i-3.5)*45+' 320 320)'} data-pulse={beat===i}>
      <path d="M320 7L326 23L320 39L314 23Z"/>
      <path d="M260 72Q317 58 377 72M315 58H325"/>
      {Array.from({length:pitch+1},(_,j)=>
        <circle key={j} cx="320" cy="53" r="2.3" fill="currentColor"
          transform={'rotate('+(j-pitch/2)*2.5+' 320 320)'}/>)}
    </g>)}
  </svg>;
}

export default function PorcelainStudio({entrySearch,motion,backLabel,onBack,onEdit}:Props) {
  const hydrated=useHydrated();
  const [initial]=useState(()=>readRecipe(new URLSearchParams(entrySearch)));
  const [recipe,setRecipe]=useState(initial.recipe);
  const [playing,setPlaying]=useState(false);
  const [strike,setStrike]=useState(-1);
  const [lamp,setLamp]=useState<Light>();
  const [enlarged,setEnlarged]=useState(false);
  const [message,setMessage]=useState(initial.issue?'分享参数有误，已放上第一件梅瓶。':'');
  const [error,setError]=useState('');
  const [manual,setManual]=useState('');
  const [busy,setBusy]=useState<Format>();
  const [dimensions,setDimensions]=useState<{height:number;diameter:number}>();
  const [attempt,setAttempt]=useState(0);
  const mount=useRef<HTMLDivElement>(null);
  const dialog=useRef<HTMLDialogElement>(null);
  const studio=useRef<Stage|null>(null);
  const music=useRef<Chimes|null>(null);
  const current=useRef(initial.recipe);
  const drag=useRef<{x:number;y:number;id:number}|null>(null);
  const timer=useRef<number|null>(null);
  const startMotion=useRef(motion);
  const {lens,glaze,shape}=recipe;
  const title=glazeNames[glaze]+' · '+shapeNames[shape];

  function hush(){
    if(timer.current!==null)window.clearTimeout(timer.current);
    timer.current=null;
    setPlaying(false);
    setStrike(-1);
    const audio=music.current;
    music.current=null;
    if(audio)void audio.close();
  }

  useEffect(()=>{
    const host=mount.current!;
    const stage=openStage(host,current.current,startMotion.current,setLamp);
    // Finish a quick spin here so Chrome accepts the next note immediately.
    const beginSpin=(event:TouchEvent)=>{if(event.cancelable)event.preventDefault();};
    host.addEventListener('touchstart',beginSpin,{passive:false});
    studio.current=stage;
    function hide(){if(document.hidden)hush();}
    document.addEventListener('visibilitychange',hide);
    return ()=>{
      document.removeEventListener('visibilitychange',hide);
      if(timer.current!==null)clearTimeout(timer.current);
      if(music.current)void music.current.close();
      music.current=null;
      host.removeEventListener('touchstart',beginSpin);
      stage.destroy();
      studio.current=null;
    };
  },[attempt]);

  useEffect(()=>{
    studio.current?.setMotion(motion);
  },[motion,attempt]);

  function edit(next:Recipe) {
    setManual('');
    setError('');
    setMessage('');
    if(current.current===next)return;
    studio.current?.update(next);
    current.current=next;
    setRecipe(next);
    onEdit(porcelainPath(next));
  }

  function sound(i:number) {
    setStrike(i);
    studio.current?.ring(i);
    const fail=()=>setMessage('此设备暂时无法发声，仍可看造型、改旋律与保存。');
    if(!window.AudioContext){fail();return;}
    try {
      const chimes=music.current??=new Chimes();
      if(chimes.context.state!=='running')void chimes.context.resume().catch(()=>{
        if(chimes===music.current)fail();
      });
      const song=current.current.lens;
      chimes.play(song.notes[i],song.film,i);
    } catch {fail();}
  }

  function play(){
    if(playing){hush();return;}
    if(timer.current!==null)window.clearTimeout(timer.current);
    setPlaying(true);
    function loop(i:number){
      sound(i);
      timer.current=window.setTimeout(()=>loop((i+1)%8),60000/current.current.lens.tempo);
    }
    loop(0);
  }

  function note(i:number,n:number){
    edit(tune(current.current,i,n));
    sound(i);
    if(!playing){
      if(timer.current!==null)window.clearTimeout(timer.current);
      timer.current=window.setTimeout(()=>{timer.current=null;setStrike(-1);},650);
    }
  }
  function releasePointer(event:ReactPointer){
    if(drag.current?.id!==event.pointerId)return;
    drag.current=null;
    studio.current?.hold(false);
  }
  function reset(){
    hush();
    edit(initial.recipe);
    studio.current?.center();
    setEnlarged(false);
    setMessage('已还原最初的器形和旋律。');
  }
  function packageWork(){
    hush();
    setError('');
    setDimensions(studio.current?.dimensions());
    dialog.current?.showModal();
  }

  async function save(format:Format){
    const stage=studio.current;
    if(!stage||busy)return;
    setError('');
    setMessage('');
    setBusy(format);
    const path=new URL(porcelainPath(recipe),location.origin);
    try {
      let asset:Blob;
      if(format==='png'){
        const {keepsake}=await import('@/lib/porcelain/card');
        if(studio.current!==stage)return;
        asset=await keepsake(stage,recipe,path.href);
      }else{
        const {stl,glb}=await import('@/lib/porcelain/model-export');
        if(studio.current!==stage)return;
        asset=await (format==='stl'?stl(stage.mesh.geometry):glb(stage.mesh));
      }
      if(studio.current!==stage)return;
      download(asset,'音乐瓷-'+glazeNames[glaze]+shapeNames[shape]+'.'+format);
      setMessage(filenames[format]+'已生成。');
    }catch(cause){
      setError(cause instanceof Error?'保存失败。'+cause.message:'保存失败，请重试。');
    }finally{setBusy(undefined);}
  }

  async function copy(){
    const href=new URL(porcelainPath(recipe),location.origin).href;
    setMessage('');setManual('');
    try{await navigator.clipboard.writeText(href);setMessage('链接已复制，可发给朋友试听和改作。');}
    catch{setManual(href);setMessage('长按或选中复制这段链接。');}
  }
  const status=<> {message&&<p role="status">{message}</p>}
    {manual&&<input aria-label="音乐瓷分享链接" readOnly value={manual} onFocus={e=>e.target.select()}/>}
    {error&&<p role="alert">{error}</p>} </>;

  return <section className={styles.room} aria-label="音乐瓷" inert={!hydrated} data-glaze={glaze}
      data-motion={motion?'on':'off'} data-shape={shape} data-playing={playing}>
    <header className={styles.head}>
      <button onClick={onBack} aria-label={backLabel}><ArrowLeft size={19}/><span>返回</span></button>
      <h1 tabIndex={-1} ref={hydrated ? focusStudioTitle : undefined}>音乐瓷</h1>
      <div>
        <button onClick={copy} aria-label="复制作品链接"><Link2 size={18}/><span>分享</span></button>
        <button onClick={packageWork} className={styles.primary}><Download size={17}/>带走作品</button>
      </div>
    </header>
    <div className={styles.body}>
      <div className={styles.display}>
        <div className={styles.field}>
          <div className={styles.nimbus}><Halo recipe={recipe} beat={strike}/></div>
          <div className={styles.object} role="group" aria-label="转动瓷器，可用方向键" tabIndex={0} ref={mount}
            onPointerDown={e=>{
              if(!e.isPrimary||e.button!==0)return;
              drag.current={x:e.clientX,y:e.clientY,id:e.pointerId};
              e.currentTarget.setPointerCapture(e.pointerId);
              studio.current?.hold(true);
            }}
            onPointerMove={e=>{
              const before=drag.current;
              if(!before||before.id!==e.pointerId)return;
              studio.current?.turn((e.clientX-before.x)*.012,(e.clientY-before.y)*.007);
              before.x=e.clientX;before.y=e.clientY;
            }}
            onPointerCancel={releasePointer} onLostPointerCapture={releasePointer} onPointerUp={releasePointer}
            onKeyDown={e=>{
              const delta:{[key:string]:[number,number]}={ArrowLeft:[-.27,0],ArrowRight:[.27,0],ArrowDown:[0,.12],ArrowUp:[0,-.12]};
              if(delta[e.key]){ e.preventDefault();studio.current?.turn(...delta[e.key]); }
              if(e.key==='Home'){e.preventDefault();studio.current?.center();setEnlarged(false);}
            }}/>
        </div>
        <div className={styles.view}>
          <button title="转动一面" aria-label="转动一面" onClick={()=>studio.current?.turn(Math.PI/3,0)}><RotateCw size={18}/></button>
          <button title="查看细节" aria-label="查看细节" aria-pressed={enlarged} onClick={()=>{
            studio.current?.focus(!enlarged);setEnlarged(!enlarged);
          }}>{enlarged?<ZoomOut size={20}/>:<ZoomIn size={20}/>}</button>
        </div>
        <div className={styles.caption}>
          <h2>{title}</h2>
          <p>{lamp==='simple'?'轻量预览':lamp==='daylight'?'自然光预览':'拖动可旋转与俯看'}
            {lamp==='simple'&&<button onClick={()=>{hush();setEnlarged(false);setAttempt(n=>n+1);}}>重试三维</button>}
          </p>
        </div>
      </div>
      <div className={styles.desk}>
        <div className={styles.transport}>
          <button onClick={play} className={styles.primary}>
            {playing?<Pause size={18} fill="currentColor"/>:<Play size={18} fill="currentColor"/>}
            {playing?'暂停':'听旋律'}
          </button>
          <button onClick={()=>edit(nextTune(recipe))}><Shuffle size={17}/>换一曲</button>
          <button onClick={reset}><RotateCcw size={16}/>还原</button>
        </div>
        <div className={styles.keys} role="group" aria-label="八拍旋律">
          {lens.notes.map((n,i)=><button key={i} aria-label={'第 '+(i+1)+' 拍，'+pitches[n]}
            data-current={strike===i} data-note={n}
            style={{'--note':n} as React.CSSProperties}
            onClick={()=>note(i,(n+1)%8)}
            onKeyDown={e=>{
              if(e.key!=='ArrowUp'&&e.key!=='ArrowDown')return;
              e.preventDefault();note(i,(n+(e.key==='ArrowUp'?1:7))%8);
            }}>
            <span/><b>{pitches[n]}</b>
          </button>)}
        </div>
        <p className={styles.hint}><Music2 size={16}/>点一拍换音，器身跟着起伏
          <a href={musicBoxPath(lens)} target="_blank" rel="noopener noreferrer"
            title="将八拍做成打孔纸带，不带器型" onClick={hush}>手摇八音盒<ArrowUpRight size={16}/></a>
        </p>
        <div className={styles.choice} role="group" aria-label="选择器形">
          {shapes.map(s=><button key={s} onClick={()=>edit({...recipe,shape:s})} aria-pressed={shape===s}>
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d={silhouettes[s]}/></svg>
            {shapeNames[s]}
          </button>)}
        </div>
        <div className={styles.choice} role="group" aria-label="选择釉色">
          {glazes.map(g=><button key={g} onClick={()=>edit({...recipe,glaze:g})} aria-pressed={glaze===g}>
            <span data-paint={g}>{glaze===g&&<Check size={15}/>}</span>
            {glazeNames[g]}
          </button>)}
        </div>
        <div className={styles.tempo}>
          <label htmlFor="pottery-tempo">速度</label>
          <input id="pottery-tempo" aria-label="每分钟拍数" type="range" min="60" max="144" value={lens.tempo}
            onChange={e=>edit({...recipe,lens:{...lens,tempo:e.target.valueAsNumber}})}/>
          <output htmlFor="pottery-tempo">{lens.tempo} 拍/分</output>
        </div>
        <div className={styles.note}>{status}</div>
      </div>
    </div>
    <dialog className={styles.sheet} ref={dialog} aria-label="带走作品"
      onCancel={e=>{if(busy)e.preventDefault();}} onClose={()=>{setError('');setMessage('');setManual('');}}>
      <div className={styles.sheetHead}>
        <h2>{title}</h2>
        <button aria-label="关闭" disabled={!!busy} onClick={()=>dialog.current?.close()}><X size={19}/></button>
      </div>
      {dimensions&&<p>高 {dimensions.height} 毫米，最大直径约 {dimensions.diameter} 毫米</p>}
      {([['png',ImageDown,'保存纪念卡','扫码可转动、听曲和改作 · PNG'],
        ['glb',FileBox,'下载数字模型','含内壁、釉色和金属贴图 · GLB'],
        ['stl',Move3d,'下载打样文件','闭合实体，毫米制，不带颜色 · STL']] as const).map(([format,Icon,name,desc])=>
        <button key={format} type="button" onClick={()=>save(format)} disabled={!!busy} className={styles.save}>
          <Icon size={25}/>
          <span>{name}<small>{desc}</small></span>
          {busy===format?<LoaderCircle size={18} className={styles.spinner}/>:<Download size={18}/>}
        </button>)}
      <p>工坊打样前请核对壁厚、材料和烧成收缩。链接只含旋律、器形与釉色，不含照片。</p>
      <button className={styles.link} onClick={copy}><Link2 size={17}/>复制作品链接<ArrowUpRight size={16}/></button>
      <div className={styles.note}>{status}</div>
    </dialog>
  </section>;
}
