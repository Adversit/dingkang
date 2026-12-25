'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import {Clapperboard,Download,RefreshCw,Share2,X} from 'lucide-react';
import type {Lens} from '@/lib/astra/instrument';
import {midiFile} from '@/lib/astra/music-box-score';
import {recordMusic,type Keepsake} from '@/lib/astra/music-box-record';
import {sequence} from '@/lib/astra/music-box-film-time';
import styles from './MusicBoxFilm.module.css';

type Props={lens:Lens;motion:boolean;muted:boolean;onStart():void};
type Phase='idle'|'starting'|'recording'|'decoding'|'ready'|'failed';
type Result=Keepsake&{url:string;canSend:boolean};

export default function MusicBoxFilm({lens,motion,muted,onStart}:Props){
  const panel=useRef<HTMLDialogElement>(null);
  const host=useRef<HTMLDivElement>(null);
  const meter=useRef<HTMLProgressElement>(null);
  const video=useRef<HTMLVideoElement>(null);
  const job=useRef<AbortController|null>(null);
  const address=useRef('');
  const deadline=useRef(0);
  const [phase,setPhase]=useState<Phase>('idle');
  const [result,setResult]=useState<Result>();
  const [remaining,setRemaining]=useState(0);
  const [message,setMessage]=useState('');
  const active=phase==='starting'||phase==='recording'||phase==='decoding';
  const card=result?.file.type==='image/png';

  const release=useCallback(()=>{
    job.current?.abort();
    job.current=null;
    clearTimeout(deadline.current);
    host.current?.replaceChildren();
    if(video.current){
      video.current.pause();
      video.current.removeAttribute('src');
      video.current.load();
    }
    if(address.current)URL.revokeObjectURL(address.current);
    address.current='';
  },[]);
  const dismiss=useCallback(()=>{
    release();
    panel.current?.close();
    setResult(undefined);
    setPhase('idle');
  },[release]);

  useEffect(()=>{
    if(phase==='idle')return;
    function hidden(){
      if(!document.hidden)return;
      if(active)dismiss();
      else video.current?.pause();
    }
    document.addEventListener('visibilitychange',hidden);
    window.addEventListener('pagehide',dismiss);
    return ()=>{
      document.removeEventListener('visibilitychange',hidden);
      window.removeEventListener('pagehide',dismiss);
    };
  },[phase,active,dismiss]);
  useEffect(()=>release,[release]);

  function fail(){
    release();
    setPhase('failed');
    setResult(undefined);
  }

  async function begin(webmOnly=false){
    release();
    onStart();
    if(!panel.current?.open)panel.current?.showModal();
    const {signal}=job.current=new AbortController();
    setResult(undefined);
    setMessage('');
    setPhase('starting');
    const canvas=document.createElement('canvas');
    canvas.width=innerWidth<=720||matchMedia('(pointer:coarse)').matches?720:1080;
    canvas.height=canvas.width*16/9;
    host.current!.replaceChildren(canvas);
    const moving=motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
    let keepCard=false;
    let left=-1;
    try{
      const take=await recordMusic(canvas,lens,{signal,motion:moving,muted,webmOnly,
        progress:(fraction,seconds)=>{
          if(left<0)setPhase('recording');
          if(left!==seconds)setRemaining(seconds);
          left=seconds;
          if(meter.current)meter.current.value=fraction;
        }});
      if(signal.aborted)return;
      const url=address.current=URL.createObjectURL(take.file);
      const canSend=!!navigator.share&&!!navigator.canShare?.({files:[take.file]});
      setResult({...take,url,canSend});
      if(take.file.type==='image/png'){
        keepCard=true;
        setPhase('ready');
      }
      else{
        setPhase('decoding');
        deadline.current=window.setTimeout(fail,8000);
      }
    }catch{
      if(!signal.aborted)fail();
    }finally{
      if(!keepCard){
        canvas.remove();
        canvas.width=canvas.height=1;
      }
    }
  }

  function checkPreview(node:HTMLVideoElement){
    if(node.src!==address.current)return;
    clearTimeout(deadline.current);
    const duration=sequence(lens.tempo).duration;
    if(!node.videoWidth||node.videoHeight*9!==node.videoWidth*16||
      (Number.isFinite(node.duration)&&Math.abs(node.duration-duration)>1)){
      fail();return;
    }
    setPhase('ready');
  }
  async function send(item:Result){
    setMessage('');
    try{
      await navigator.share({files:[item.file]});
    }catch(error){
      if(address.current===item.url&&(!(error instanceof DOMException)||error.name!=='AbortError'))
        setMessage('无法打开系统分享，请先保存到本机。');
    }
  }

  return <>
    <button className={styles.action} onClick={()=>void begin()}><Clapperboard size={18}/>录成短片</button>
    <dialog ref={panel} aria-label="八音盒短片" className={styles.panel} data-phase={phase}
      onCancel={event=>{event.preventDefault();dismiss();}}>
      <div className={styles.screen} hidden={phase==='failed'}>
        <div className={styles.canvas} ref={host} hidden={phase!=='recording'&&!card}
          role="img" aria-label="你的八拍旋律卡" aria-hidden={!card}/>
        {phase==='starting'&&<Clapperboard className={styles.loading} size={38}/>}
        {result&&!card&&
          <video ref={video} src={result.url} controls playsInline preload="auto" aria-label="预览演奏短片"
            onLoadedData={event=>checkPreview(event.currentTarget)}
            onError={()=>{if(address.current===result.url)fail();}}/>}
      </div>
      <div className={styles.body}>
        <h2>{card?'八拍旋律卡':'演奏短片'}</h2>
        <button className={styles.close} onClick={dismiss} aria-label="关闭短片"><X size={20}/></button>
        <div className={styles.summary} role="status">
          {phase==='starting'&&'正在准备机芯…'}
          {phase==='recording'&&(muted?'现场静音，短片含旋律。':'录制中，请保持页面打开。')}
          {phase==='decoding'&&'正在检查播放…'}
          {phase==='failed'&&'短片未能生成，可重试或先保存 MIDI 乐谱。'}
          {phase==='ready'&&result&&<>
            {result.notice}{result.qr?(card?'扫码可以重新演奏。':'扫片尾的码，朋友也能接着弹。'):'可按音名和速度重奏。'}
          </>}
        </div>
        {active?<div className={styles.controls}>
          <div className={styles.progress} hidden={phase!=='recording'}>
            <progress ref={meter} max={1} aria-label="录制进度"/>
            <output aria-hidden="true">{remaining} 秒</output>
          </div>
          <button onClick={dismiss}>取消录制</button>
        </div>:<>
          {phase==='ready'&&result&&<>
            <div className={styles.info}>{result.file.type.split('/')[1].toUpperCase()} · {lens.tempo} 拍/分 · {(result.file.size/1048576).toFixed(1)} MB</div>
            <div className={styles.controls}>
              <a href={result.url} download={result.file.name} className={styles.save}>
                <Download size={19}/>{card?'保存旋律卡':'保存视频'}</a>
              {result.canSend&&<button onClick={()=>void send(result)}><Share2 size={18}/>转发</button>}
            </div>
          </>}
          {phase==='failed'&&<a className={styles.save} download={'八音盒-'+lens.tempo+'bpm.mid'}
            href={'data:audio/midi;base64,'+btoa(String.fromCharCode(...midiFile(lens.notes,lens.tempo)))}>保存 MIDI</a>}
          {(!card||result.retry)&&<button className={styles.retry} onClick={()=>void begin(phase==='failed'||result?.retry==='format')}>
            <RefreshCw size={16}/>{phase==='failed'||card?'重新录制':'再录一次'}</button>}
          {message&&<p role="alert">{message}</p>}
        </>}
      </div>
    </dialog>
  </>;
}
