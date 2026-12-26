'use client';

import {useEffect, useRef, useState, type ChangeEvent} from 'react';
import {ArrowDownToLine, BookOpen, Box, Check, Clipboard, Clapperboard, Download, FileUp, Film, ImageDown, ImagePlus, Link2, Pause, Play, RotateCcw, Shuffle, Volume2, VolumeX, X} from 'lucide-react';
import {downloadFile} from '@/lib/hub/tide-media';
import {draftLimit, palettes, readClip, recipe, safeName, samples, scenes, stamp, studioEntry, studioPath, type Clip, type Painter, type Scene} from './project';
import {captureType, drawFrame, printableClip, recordLive, still} from './media';
import {paper} from './paper';
import {useHydrated} from '../use-hydrated';
import {GiftSample} from './GiftSample';
import {capTime} from './gift-motion';
import {score, wav} from './soundtrack';
import css from './MotionStudio.module.css';

type Format='png'|'video'|'gif'|'glb';
type ExportState={format:Format;progress:number};
type Loaded={
  template:Scene;paint:Painter;image?:string;mode?:'three'|'flat';dispose?:()=>void;
  model?:(clip:Clip,signal:AbortSignal,report:(ratio:number)=>void)=>Promise<Blob>;
};
type VideoMode='audio'|'silent'|'live'|'unsupported';
type Formats={wide:VideoMode;tall:VideoMode};

async function videoFormats():Promise<Formats>{
  const {canEncodeAac,canEncodeMp4}=await import('./mp4');
  const [aac,wide,tall]=await Promise.all([canEncodeAac(),canEncodeMp4(1280,720),canEncodeMp4(720,1280)]);
  const delivery=(mp4:boolean):VideoMode=>mp4?(aac?'audio':'silent'):captureType()?'live':'unsupported';
  return {wide:delivery(wide),tall:delivery(tall)};
}

async function loadScene(template:Scene,image:string|undefined,onLost:()=>void):Promise<Loaded>{
  if(template==='gift'){
    const {createGift}=await import('./gift');
    return {template,image,...await createGift(image,onLost)};
  }
  if(template==='showcase'){
    const {createShowcase}=await import('./showcase');
    return {template,image,...await createShowcase(image,onLost)};
  }
  const paint=template==='paper'?paper:
    template==='orbit'?(await import('./orbit')).orbit:(await import('./harbor')).harbor;
  return {template,paint};
}

export function MotionStudio({entrySearch='',initialClip}:{entrySearch?:string;initialClip?:Clip}){
  const root=useRef<HTMLElement>(null);
  const screen=useRef<HTMLCanvasElement>(null);
  const file=useRef<HTMLInputElement>(null);
  const photo=useRef<HTMLInputElement>(null);
  const recipeBox=useRef<HTMLTextAreaElement>(null);
  const job=useRef<AbortController|null>(null);
  const playhead=useRef(8);
  const source=useRef<HTMLAudioElement|null>(null);
  const music=useRef<{template:Scene;seed:number;pcm:Float32Array}|null>(null);
  const [sample,setSample]=useState<Clip>();
  const [voiced,setVoiced]=useState(true);
  const timeline=useRef<HTMLInputElement>(null);
  const clock=useRef<HTMLOutputElement>(null);
  const [shots,setShots]=useState(()=>initialClip?{...samples,[initialClip.template]:initialClip}:samples);
  const [template,setTemplate]=useState<Scene>(()=>initialClip?.template??studioEntry(entrySearch));
  const [ready,setReady]=useState<Loaded>();
  const [visible,setVisible]=useState(false);
  const [playing,setPlaying]=useState(false);
  const [time,setTime]=useState(8);
  const [busy,setBusy]=useState<ExportState>();
  const [formats,setFormats]=useState<Formats|'failed'>();
  const [message,setMessage]=useState('');
  const [loadError,setLoadError]=useState(false);
  const [reading,setReading]=useState(false);
  const [undo,setUndo]=useState<{shot:Clip;previous:Scene}>();
  const clip=shots[template];
  const painter=ready?.template===template&&ready.image===clip.image?ready.paint:null;
  const hydrated=useHydrated();
  const locked=!hydrated||reading||!!busy;
  const blocked=locked||!painter||loadError;
  const scene=scenes[template];
  const video=formats==='failed'?'failed':formats?.[clip.portrait?'tall':'wide'];
  const note=video==='failed'?'视频组件没有载入。':video==='unsupported'?'此设备可导出动图和静帧。':
    !voiced?'配乐已关，将导出静音短片。':
    video==='silent'||video==='live'?'此设备将导出静音画面，可另存配乐。':'';

  useEffect(()=>{
    if(!visible||formats)return;
    let active=true;
    void videoFormats().then(value=>{if(active)setFormats(value);})
      .catch(()=>{if(active)setFormats('failed');});
    return ()=>{active=false;};
  },[visible,formats]);

  function song(){
    const cached=music.current;
    if(cached&&cached.template===template&&cached.seed===clip.seed)return cached.pcm;
    const pcm=score(template,clip.seed);
    music.current={template,seed:clip.seed,pcm};
    return pcm;
  }
  function stopAudio(){
    const audio=source.current;
    if(!audio)return;
    audio.pause();
    URL.revokeObjectURL(audio.src);
    source.current=null;
  }
  function startAudio(offset:number){
    const audio=new Audio(URL.createObjectURL(wav(song())));
    source.current=audio;
    audio.currentTime=offset;
    void audio.play().catch(()=>{
      if(source.current!==audio)return;
      stopAudio();
      setMessage('配乐未能播放，请检查浏览器声音设置。');
    });
  }
  function switchAudio(){
    if(playing){
      if(voiced)stopAudio();
      else startAudio(playhead.current);
    }
    setVoiced(!voiced);
  }

  useEffect(()=>{
    const node=root.current!;
    const view=new IntersectionObserver(entries=>{
      const seen=entries.some(item=>item.isIntersecting);
      setVisible(seen);
      if(!seen){stopAudio();setTime(playhead.current);setPlaying(false);}
    });
    view.observe(node);
    function hidden(){
      if(!document.hidden)return;
      stopAudio();setTime(playhead.current);setPlaying(false);
      if(job.current){job.current.abort();setMessage('页面已隐藏，已取消本次操作。');}
    }
    document.addEventListener('visibilitychange',hidden);
    return ()=>{
      stopAudio();view.disconnect();document.removeEventListener('visibilitychange',hidden);
      job.current?.abort();job.current=null;
    };
  },[]);

  useEffect(()=>()=>ready?.dispose?.(),[ready]);

  useEffect(()=>{
    if(!visible||painter||loadError)return;
    let cancelled=false;
    function lost(){
      job.current?.abort();stopAudio();setPlaying(false);setTime(playhead.current);
      setReady(undefined);setLoadError(true);
      setMessage('三维画面中断。请重试载入，编辑的内容已保留。');
    }
    void loadScene(template,clip.image,lost).then(data=>{
      if(cancelled)data.dispose?.();
      else setReady(data);
    }).catch(()=>{if(!cancelled)setLoadError(true);});
    return ()=>{cancelled=true;};
  },[template,clip.image,visible,painter,loadError]);

  useEffect(()=>{
    if(!painter||!visible)return;
    const canvas=screen.current!;
    const ctx=canvas.getContext('2d',{alpha:false});
    if(!ctx){setLoadError(true);return;}
    const draw=drawFrame(painter,clip);
    function display(t:number){
      timeline.current!.value=String(t);
      clock.current!.value=t.toFixed(1)+' / 8 秒';
    }
    display(time);
    draw(ctx,time);
    if(!playing)return;
    const start=performance.now()-time*1000;
    let id=0;
    function animate(now:number){
      const audio=source.current;
      const t=audio&&!audio.ended?audio.currentTime:Math.min(8,Math.max(0,(now-start)/1000));
      if(t>=8||t-playhead.current>=1/30){
        draw(ctx!,t);
        playhead.current=t;
        display(t);
      }
      if(t<8)id=requestAnimationFrame(animate);
      else{stopAudio();setTime(8);setPlaying(false);}
    }
    id=requestAnimationFrame(animate);
    return ()=>cancelAnimationFrame(id);
  },[painter,playing,visible,clip,time]);

  function seek(next:number,run=false){
    stopAudio();
    if(run&&voiced)startAudio(next);
    playhead.current=next;setTime(next);setPlaying(run);
  }
  function edit(delta:Partial<Clip>){
    setShots({...shots,[template]:{...clip,...delta}});
    setMessage('');setUndo(undefined);setLoadError(false);seek(8);
  }
  function changeScene(next:Scene){
    setTemplate(next);seek(8);setLoadError(false);setMessage('');
  }
  async function openFile(event:ChangeEvent<HTMLInputElement>,kind:'draft'|'image'){
    const selected=event.target.files?.[0];
    event.target.value='';
    if(!selected||job.current)return;
    const controller=new AbortController();
    job.current=controller;
    seek(playhead.current);setReading(true);
    setMessage(kind==='draft'?'正在打开草稿…':'正在处理图片…');
    try{
      if(kind==='image'){
        const {importImage}=await import('./image');
        const image=await importImage(selected);
        if(!controller.signal.aborted)edit({image});
        return;
      }
      if(selected.size>draftLimit)throw Error('请打开 6 MB 以内的工坊草稿。');
      const opened=readClip(await selected.text());
      if(opened.image){
        const {readImage}=await import('./image');
        await readImage(opened.image);
      }
      if(controller.signal.aborted)return;
      setUndo({shot:shots[opened.template],previous:template});
      setShots({...shots,[opened.template]:opened});
      changeScene(opened.template);
      setMessage('草稿已打开。');
    }catch(error){
      if(!controller.signal.aborted){
        const unreadable=error instanceof DOMException&&error.name==='NotReadableError';
        setMessage(unreadable?'浏览器暂时无法读取本机文件。请检查文件权限或网络状态后重试。':
          error instanceof Error?error.message:'文件未能打开。');
      }
    }finally{
      if(job.current===controller){job.current=null;setReading(false);}
    }
  }
  async function copy(prompt:boolean){
    const text=prompt?recipe(clip):new URL(studioPath(template),location.origin).href;
    try{
      await navigator.clipboard.writeText(text);
      setMessage(prompt?'已复制本片的创作提示词。':'已复制样片链接，图片和草稿留在本机。');
    }catch{
      if(prompt){recipeBox.current?.select();setMessage('已选中提示词，请手动复制。');}
      else setMessage(text);
    }
  }
  async function save(format:Format){
    if(job.current||!painter)return;
    if(format==='video'&&(!video||video==='failed'||video==='unsupported'))return;
    const controller=new AbortController();
    job.current=controller;
    const {signal}=controller;
    const report=(ratio:number)=>{
      if(!signal.aborted)setBusy({format,progress:Math.round(ratio*100)});
    };
    const width=clip.portrait?720:1280,height=clip.portrait?1280:720;
    const frame=drawFrame(painter,clip);
    const pauseAt=playhead.current;
    seek(pauseAt);report(0);setMessage('');
    try{
      let blob:Blob;
      const sound=voiced&&video==='audio';
      if(format==='glb'){
        if(!ready?.model)throw Error('请先选择山礼开盒。');
        blob=await ready.model(printableClip(clip),signal,report);
      }
      else if(format==='png')blob=await still(painter,clip,pauseAt);
      else if(format==='gif'){
        const {encodeGif}=await import('./gif');
        blob=await encodeGif(clip.portrait?243:432,clip.portrait?432:243,frame,signal,report);
      }else{
        if(video==='live')blob=await recordLive(width,height,frame,signal,report);
        else{
          const {encodeMp4}=await import('./mp4');
          signal.throwIfAborted();
          blob=await encodeMp4(width,height,frame,signal,report,sound?song():undefined);
        }
      }
      if(signal.aborted)return;
      if(!blob.size)throw Error('成品为空，请重新导出。');
      const ext=format==='video'?blob.type.startsWith('video/mp4')?'mp4':'webm':format;
      const suffix=format==='video'&&!sound?'-静音':'';
      downloadFile(blob,safeName(clip)+suffix+'.'+ext);
      const audioNote=format!=='video'?'':sound?'已包含原声。':voiced?'此设备已导出静音画面，可另存配乐。':'静音。';
      setMessage(ext.toUpperCase()+' 已生成，'+(blob.size/1048576).toFixed(2)+' MB。'+audioNote);
    }catch(error){
      if(!signal.aborted)setMessage(error instanceof Error?error.message:'当前浏览器无法导出，请改用静帧。');
    }finally{
      if(job.current===controller){job.current=null;setBusy(undefined);}
    }
  }

  const notice=<div role="status" className={css.message}>{message}
    {undo&&<button type="button" disabled={locked} onClick={()=>{setShots({...shots,[undo.shot.template]:undo.shot});changeScene(undo.previous);setUndo(undefined);}}><RotateCcw size={16}/>撤销打开</button>}
  </div>;
  const exportsPanel=<>
    {note&&<div id="studio-video-note" className={css.formatNote}>
      {note}{video==='failed'&&<button type="button" disabled={locked} onClick={()=>setFormats(undefined)}>重试载入</button>}
    </div>}
    {busy?<div className={css.pending}>
      <progress max={100} value={busy.progress}/><span>{busy.progress}%</span>
      <button type="button" onClick={()=>{job.current?.abort();setMessage('已取消，画面仍可编辑。');}}><X size={17}/>取消</button>
    </div>:<div className={css.save}>
      <button type="button" disabled={blocked||!video||video==='failed'||video==='unsupported'} aria-describedby={note?'studio-video-note':undefined} onClick={()=>void save('video')}><Film size={18}/>导出短片</button>
      <button type="button" disabled={blocked} onClick={()=>void save('gif')}><Download size={17}/>GIF</button>
      <button type="button" disabled={blocked} onClick={()=>void save('png')}><ImageDown size={17}/>静帧</button>
    </div>}
  </>;

  return <section id="motion-studio" tabIndex={-1} className={css.studio} ref={root} aria-label="动态工坊">
    <div className={css.heading}>
      <h2><Clapperboard size={23}/>动态工坊</h2>
      <button type="button" disabled={!hydrated} onClick={()=>void copy(false)}><Link2 size={17}/>分享工坊</button>
    </div>
    <div className={css.bench}>
      <div className={css.viewer}>
        <div className={css.frame} data-portrait={clip.portrait}>
          <canvas ref={screen} width={clip.portrait?540:960} height={clip.portrait?960:540} data-render={painter?ready?.mode:undefined} aria-label={samples[template].title+'预览'} hidden={!painter||loadError}/>
          {loadError?<button type="button" onClick={()=>{setLoadError(false);setMessage('');}}>重试载入画面</button>:!painter&&<span>正在铺开画面…</span>}
          <div className={css.controller}>
            <button type="button" disabled={blocked} aria-label={playing?'暂停短片':'播放短片'} onClick={()=>seek(!playing&&playhead.current>=8?0:playhead.current,!playing)}>
              {playing?<Pause size={18}/>:<Play size={18}/>}
            </button>
            <input type="range" min={0} max={8} step=".01" aria-label="短片时间" disabled={blocked} ref={timeline} defaultValue={8} onChange={e=>seek(e.currentTarget.valueAsNumber)}/>
            <button type="button" disabled={blocked} aria-label="配乐" title={voiced?'关闭配乐':'开启配乐'} aria-pressed={voiced} onClick={switchAudio}>
              {voiced?<Volume2 size={19}/>:<VolumeX size={19}/>}
            </button>
            <output ref={clock} aria-live="off">8.0 / 8 秒</output>
          </div>
        </div>
        <div className={css.presets} role="group" aria-label="选择场景">
          {(Object.keys(samples) as Scene[]).map(id=><button key={id} type="button" disabled={locked} aria-pressed={id===template} onClick={()=>changeScene(id)}>
            {samples[id].title}
          </button>)}
        </div>
      </div>
      <div className={css.panel}>
        {initialClip&&<>{exportsPanel}{notice}</>}
        <fieldset className={css.editor} disabled={locked}>
          {template==='gift'&&<div className={css.gift}>
            <button type="button" disabled={blocked} onClick={()=>seek(capTime)}>看盒盖</button>
            <button type="button" disabled={blocked} onClick={()=>seek(8)}>看内盒</button>
            <button type="button" disabled={blocked} onClick={()=>void save('glb')} title="含贴图和开盒动画"><Box size={17}/>下载模型 GLB</button>
            <button type="button" disabled={blocked} onClick={()=>{seek(playhead.current);setSample(printableClip(clip));}}>
              <BookOpen size={17}/>互动样册</button>
          </div>}
          {(template==='showcase'||template==='gift')&&<div className={css.photo}>
            <input type="file" ref={photo} hidden accept="image/png,image/jpeg,image/webp" onChange={event=>void openFile(event,'image')}/>
            <button type="button" onClick={()=>photo.current?.click()}><ImagePlus size={18}/>{clip.image?'更换图片':'换成我的图'}</button>
            {clip.image&&<button type="button" onClick={()=>edit({image:undefined})}><RotateCcw size={16}/>{template==='gift'?'还原盒面':'还原星盘'}</button>}
            <span>{clip.image?'图片只在本机处理，保存的草稿会包含这张图。':'图片只在本机处理，支持 8 MB 以内的 PNG、JPEG、WebP。'}</span>
            {painter&&ready?.mode==='flat'&&<span>{template==='gift'?'当前为平面预览。下载的 GLB 仍包含三维模型和开盒动画。':'这台设备正在使用平面展台。'}</span>}
          </div>}
          <div className={css.fields}>
            <label>{template==='gift'?'产品名':'片名'}<input value={clip.title} maxLength={12} placeholder={samples[template].title} onChange={e=>edit({title:e.target.value})}/></label>
            <label>落款<input value={clip.signature} maxLength={10} placeholder={samples[template].signature} onChange={e=>edit({signature:e.target.value})}/></label>
          </div>
          <div className={css.controls}>
            <div className={css.color} role="group" aria-label="点缀色">
              {palettes.map(([name,color])=><button type="button" key={name} title={name} aria-label={name} aria-pressed={clip.accent===color} onClick={()=>edit({accent:color})}>
                <i style={{backgroundColor:color}}>{clip.accent===color&&<Check size={17}/>}</i>
              </button>)}
            </div>
            <button type="button" title="改变局部细节" onClick={()=>edit({seed:(clip.seed*73+101)%65536})}><Shuffle size={16}/>换细节</button>
          </div>
          <div className={css.ratio} role="group" aria-label="短片画幅">
            <button type="button" aria-pressed={!clip.portrait} onClick={()=>edit({portrait:false})}>横屏 16∶9</button>
            <button type="button" aria-pressed={clip.portrait} onClick={()=>edit({portrait:true})}>竖屏 9∶16</button>
          </div>
        </fieldset>
        {!initialClip&&exportsPanel}
        <div className={css.files}>
          <button type="button" disabled={locked} onClick={()=>downloadFile(new Blob([stamp(clip)],{type:'application/json'}),safeName(clip)+'.json')}><ArrowDownToLine size={16}/>保存草稿</button>
          <button type="button" disabled={blocked} onClick={()=>downloadFile(wav(song()),safeName(clip)+'-原声.wav')}><Volume2 size={16}/>另存配乐</button>
          <input type="file" ref={file} hidden accept=".json,application/json" onChange={event=>void openFile(event,'draft')}/>
          <button type="button" disabled={locked} onClick={()=>file.current?.click()}><FileUp size={16}/>打开草稿</button>
        </div>
      </div>
    </div>
    {!initialClip&&notice}
    <details className={css.recipe}>
      <summary>复用这支短片的提示词</summary>
      <div className={css.notes}>
        <div><h3>镜头怎么做</h3><p>{scene.lead}</p><p>{template==='gift'?'本站原创 · 枣礼包装概念，GLB 可在建模工具中播放开盖动画。':template==='showcase'?'本站原创 · 作品展台':template==='orbit'?'本站原创 · 产品发布片头':'本站改写 · GPT-6.3 Astra 创作参考'}</p>
          {scene.references.map(([title,url])=><a key={url} href={url} target="_blank" rel="noreferrer">{title} ↗</a>)}
        </div>
        <div><textarea ref={recipeBox} aria-label="本站改写的创作提示词" readOnly value={recipe(clip)}/>
          <button type="button" disabled={!hydrated} onClick={()=>void copy(true)}><Clipboard size={17}/>复制提示词</button>
        </div>
      </div>
    </details>
    {sample&&<GiftSample clip={sample} onClose={accent=>{
      setSample(undefined);
      if(accent)edit({accent});
    }}/>}
  </section>;
}
