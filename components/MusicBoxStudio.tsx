'use client';

import {focusStudioTitle} from './StudioFocus';

import {useEffect, useLayoutEffect, useRef, useState, type CSSProperties} from 'react';
import {ArrowLeft, ArrowUpRight, AudioLines, Download, FileDown, Layers, Pause, Play, RotateCcw, RotateCw, ScanLine, Scissors, Share2, Shuffle, Volume2, VolumeX, X} from 'lucide-react';
import MusicBoxHum from './MusicBoxHum';
import MusicBoxFilm from './MusicBoxFilm';
import {presets, type Lens} from '@/lib/astra/instrument';
import {musicBoxPath, readMusicBox} from '@/lib/astra/music-box-link';
import {makePlayer, silence} from '@/lib/astra/music-box-player';
import {cuttingSvg, tones} from '@/lib/astra/music-box-score';
import type {StripOrder} from '@/lib/astra/music-box-workshop';
import {useHydrated} from './use-hydrated';
import LessonPapers from './LessonPapers';
import styles from './MusicBoxStudio.module.css';

type Props = {entrySearch:string; motion:boolean; onBack():void; backLabel?:string; onEdit?:(path:string)=>void};
const noteNames=['宫','商','角','徵','羽','高宫','高商','高角'];

function download(blob:Blob,name:string) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(blob);
  link.download=name;
  window.setTimeout(()=>URL.revokeObjectURL(link.href),4000);
  link.click();
}

type ProofProps={lens:Lens;close():void;batch:StripOrder[];update(batch:StripOrder[]):void};
function Proof({lens,close,batch,update}:ProofProps) {
  const dialog=useRef<HTMLDialogElement>(null);
  const preview=useRef<HTMLDivElement>(null);
  const [job,setJob]=useState<{pdf:Blob;qr:boolean}>();
  const [error,setError]=useState('');
  const [attempt,setAttempt]=useState(0);
  const [check,setCheck]=useState<{View:typeof import('./MusicBoxCheck').default;target:Lens;tag?:string}>();
  const [Workshop,setWorkshop]=useState<typeof import('./MusicBoxWorkshop').default>();
  const [loading,setLoading]=useState<'check'|'workshop'>();
  const [loadError,setLoadError]=useState('');
  const pending=useRef<AbortController|null>(null);
  async function openTool(target?:Lens,tag?:string){
    if(loading)return;
    const {signal}=pending.current=new AbortController();
    setLoadError('');
    setLoading(target?'check':'workshop');
    try{
      if(target){
        const {default:View}=await import('./MusicBoxCheck');
        if(!signal.aborted)setCheck({View,target,tag});
      }else{
        const {default:View}=await import('./MusicBoxWorkshop');
        if(!signal.aborted)setWorkshop(()=>View);
      }
    }catch{
      if(!signal.aborted)setLoadError('工具加载失败，请重试。');
    }finally{
      if(!signal.aborted)setLoading(undefined);
    }
  }
  useLayoutEffect(()=>{
    const sheet=dialog.current!;
    sheet.showModal();
    const holder=preview.current!;
    let active=true;
    void import('@/lib/astra/music-box-print').then(async({proofSheet,sheetPdf})=>{
      if(!active)return;
      const page=proofSheet(lens);
      holder.replaceChildren(page.sheet);
      const pdf=await sheetPdf(page.sheet);
      if(active)setJob({pdf,qr:page.qr});
    }).catch(()=>{if(active)setError('纸谱生成失败，可重试或单独下载切割图。');});
    return ()=>{
      active=false;
      pending.current?.abort();
      holder.replaceChildren();
      sheet.close();
    };
  },[lens,attempt]);
  const selected=check?.target??lens;
  function save(blob:Blob,format:string) {
    try {
      const number=check?.tag?check.tag+'号-':'';
      download(blob,`八音盒-${number}${selected.notes.map(n=>tones[n]).join('-')}.${format}`);
      return true;
    } catch {
      if(!check)setError('无法下载，请允许浏览器下载文件后重试。');
      return false;
    }
  }
  function cut(){
    return save(new Blob([cuttingSvg(selected.notes)],{type:'image/svg+xml'}),'svg');
  }
  return <><dialog ref={dialog} className={styles.proof} aria-label="纸带打样" onCancel={e=>{e.preventDefault();close();}}>
    <div ref={preview} className={styles.preview} aria-label="打样页预览"/>
    <section>
      <div className={styles.line}>
        <h2>纸带打样</h2>
        <button aria-label="关闭打样" onClick={close}><X size={20}/></button>
      </div>
      <p>15 音 C 大调机芯，纸带宽 41 毫米。先核对原带方向和厚度，再试打。</p>
      <button className={styles.primary} disabled={!job} onClick={()=>job&&save(job.pdf,'pdf')}>
        <FileDown size={20}/>{job?'下载 A4 纸谱':'正在排版'}</button>
      <p>按 100% 打印，量好校准尺。先打试音条，再打八拍旋律。{job?.qr?'剪下纪念卡，扫码可回听。':'可剪下纪念卡。'}</p>
      <button className={styles.secondary} onClick={cut}>
        <Download size={18}/>下载 SVG 切割图</button>
      <p>180 × 41 毫米，黑线打孔、红线裁边。机芯适配需实物验证。</p>
      <div className={styles.tools}>
        <button className={styles.secondary} onClick={()=>openTool(lens)} aria-disabled={!!loading}>
          <ScanLine size={18}/>{loading==='check'?'正在打开':'校对孔位'}</button>
        <button className={styles.secondary} onClick={()=>openTool()} aria-disabled={!!loading}>
          <Layers size={18}/>{loading==='workshop'?'正在打开':'工坊拼版'}</button>
      </div>
      {loadError&&!Workshop&&<div role="alert">{loadError}</div>}
      {error&&<div role="alert">{error}
        {!job&&<button onClick={()=>{setError('');setAttempt(n=>n+1);}}>重试</button>}
      </div>}
      {location.protocol!=='file:'&&<LessonPapers lesson="score"/>}
      <a href="https://github.com/dse/music-box-paper#dimensions" target="_blank" rel="noopener noreferrer">
        纸带尺寸依据<ArrowUpRight size={16}/>
      </a>
    </section>
  </dialog>
    {Workshop&&<Workshop lens={lens} batch={batch} update={update} inspect={openTool} download={download}
      loading={!!loading} loadError={loadError} close={()=>{
        pending.current?.abort();setLoading(undefined);setLoadError('');setWorkshop(undefined);
      }}/>}
    {check&&<check.View lens={selected} tag={check.tag} cut={cut} close={()=>setCheck(undefined)}/>}
  </>;
}

export default function MusicBoxStudio({entrySearch,motion,onBack,backLabel='返回游戏与 Demo',onEdit}:Props) {
  const ready=useHydrated();
  const [original]=useState(()=>readMusicBox(new URLSearchParams(entrySearch)));
  const [lens,setLens]=useState(original.lens);
  const [current,setCurrent]=useState(silence);
  const [print,setPrint]=useState(false);
  const [batch,updateBatch]=useState<StripOrder[]>([]);
  const [listen,setListen]=useState(false);
  const [notice,setNotice]=useState(original.issue?'旋律链接有误，已装入示例纸带。':'');
  const [link,setLink]=useState('');
  const mount=useRef<HTMLDivElement>(null);
  const player=useRef<ReturnType<typeof makePlayer>|null>(null);

  useEffect(()=>{
    const engine=makePlayer(mount.current!,original.lens,setCurrent);
    player.current=engine;
    return ()=>{ player.current=null; engine.destroy(); };
  },[original]);

  useEffect(()=>{
    const query=matchMedia('(prefers-reduced-motion: reduce)');
    const apply=()=>player.current?.motion(motion&&!query.matches);
    apply();
    query.addEventListener('change',apply);
    return ()=>query.removeEventListener('change',apply);
  },[motion]);

  function dismiss(){setLink('');setNotice('');}
  function edit(next:Lens,beat=-1) {
    dismiss();
    player.current?.tune(next,beat);
    setLens(next);
    onEdit?.(musicBoxPath(next));
  }
  function another() {
    const index=presets.findIndex(p=>p.notes.every((n,i)=>n===lens.notes[i]));
    edit(presets[(index+1)%presets.length]);
  }
  async function share() {
    const href=new URL(musicBoxPath(lens),location.origin).href;
    try {
      await navigator.clipboard.writeText(href);
      setNotice('已复制旋律链接，可以发给朋友试听。');
      setLink('');
    } catch {
      setNotice('选中链接即可复制。');
      setLink(href);
    }
  }
  const {muted,playing,unavailable,beat}=current;
  return <section className={styles.studio} aria-label="手摇八音盒" inert={!ready} data-playing={playing}>
    <header className={styles.head}>
      <button onClick={onBack} aria-label={backLabel}><ArrowLeft size={20}/><span>返回</span></button>
      <h1 tabIndex={-1} ref={ready ? focusStudioTitle : undefined}>手摇八音盒</h1>
      <div>
        <button onClick={share} aria-label="分享旋律"><Share2 size={18}/><span>分享</span></button>
        <button className={styles.primary} onClick={()=>{dismiss();player.current?.halt();setPrint(true);}}>
          <Scissors size={18}/>做纸带</button>
      </div>
    </header>
    <div className={styles.workbench}>
      <div className={styles.instrument}>
        <div className={styles.table}>
          <div role="button" tabIndex={0} className={styles.stage} ref={mount}
            aria-label="摇动八音盒，点一下前进一拍，方向键前进或回卷"
            onClick={e=>{if(e.detail===0)player.current?.step(1);}}
            onKeyDown={e=>{
              if (e.key==='ArrowRight'||e.key==='Enter'||e.key===' ') {e.preventDefault();player.current?.step(1);}
              if (e.key==='ArrowLeft') { e.preventDefault(); player.current?.step(-1); }
              if (e.key==='Home') {e.preventDefault();player.current?.reset();}
            }}/>
        </div>
        <p className={styles.hint}><RotateCw size={18}/>顺时针摇红手柄，或向左拉纸带</p>
        <div className={styles.transport}>
          <button onClick={()=>player.current?.reset()} aria-label="回卷到第一拍" title="回卷到第一拍"><RotateCcw size={19}/></button>
          <button className={styles.primary} onClick={()=>player.current?.play()}>
            {playing?<Pause size={18} fill="currentColor"/>:<Play size={18} fill="currentColor"/>}
            {playing?'暂停':'自动演奏'}</button>
          <button onClick={()=>player.current?.mute()} aria-label={unavailable?'重试声音':muted?'开启声音':'静音'}>
            {unavailable||muted?<VolumeX size={20}/>:<Volume2 size={20}/>}</button>
        </div>
        {unavailable&&<p className={styles.problem} role="status">声音暂不可用，点扬声器重试。</p>}
      </div>

      <div className={styles.score}>
        <div className={styles.line}>
          <h2>八拍纸谱</h2>
          <button className={styles.hum} onClick={()=>{dismiss();player.current?.halt();setListen(true);}}>
            <AudioLines size={18}/>哼成纸谱</button>
          <button onClick={another}><Shuffle size={17}/>换一曲</button>
        </div>
        <div className={styles.notes} role="group" aria-label="八拍旋律">
          {lens.notes.map((n,i)=><label key={i} data-current={beat===i} style={{'--row':7-n} as CSSProperties}>
            <span>{i+1}</span>
            <span className={styles.rail}>
              <i/>
              <input type="range" min="0" max="7" aria-label={'第 '+(i+1)+' 拍'} value={n}
                aria-valuetext={noteNames[n]+' '+tones[n]}
                onChange={e=>{
                  const pitch=e.currentTarget.valueAsNumber;
                  edit({...lens,notes:lens.notes.map((p,j)=>i===j?pitch:p)},i);
                }}/>
            </span>
            <b>{tones[n]}</b>
          </label>)}
        </div>
        <p>上下移动圆孔，试着改一拍。</p>
        <label className={styles.tempo}>速度
          <input type="range" aria-label="每分钟拍数" min={60} max={144} value={lens.tempo}
            onChange={e=>edit({...lens,tempo:e.currentTarget.valueAsNumber})}/>
          <output>{lens.tempo} 拍/分</output>
        </label>
        <div className={styles.finish}>
          <button className={styles.restore} onClick={()=>edit(original.lens)}>还原初始旋律</button>
          <MusicBoxFilm lens={lens} motion={motion} muted={muted} onStart={()=>{dismiss();player.current?.halt();}}/>
        </div>
      </div>
    </div>
    {notice&&<aside className={styles.notice} role="status">
      <span>{notice}</span><button onClick={dismiss} aria-label="关闭提示"><X size={18}/></button>
      {link&&<input readOnly aria-label="旋律链接" value={link} onFocus={e=>e.target.select()}/>}
    </aside>}
    {print&&<Proof lens={lens} batch={batch} update={updateBatch} close={()=>setPrint(false)}/>}
    {listen&&<MusicBoxHum onClose={()=>setListen(false)} onApply={(notes,tempo)=>{
      edit({...lens,notes,tempo});
      player.current?.reset();
      setListen(false);
    }}/>}
  </section>;
}
