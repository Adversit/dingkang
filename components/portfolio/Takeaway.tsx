'use client';

import {useEffect, useRef, useState} from 'react';
import {Check, Download, LoaderCircle, RotateCcw} from 'lucide-react';
import type {Result} from './takeaways';
import styles from './WorkPreview.module.css';

const labels={
  astra:['下载乐器','八拍万花琴，离线可演奏'],
  hometown:['下载路书','同尺度村镇图、路线 KML 和地球图层 KMZ'],
  research:['下载引文','两段批注和两份原文 PDF'],
  agent:['下载复盘','跨月任务的漏写与修复对照'],
} as const;

export function Takeaway({result}:{result:Result}) {
  const [phase,setPhase]=useState<'idle'|'busy'|'done'|'error'>('idle');
  const pending=useRef<AbortController|null>(null);
  const reset=useRef<number|undefined>(undefined);
  const [action,description]=labels[result.id];
  const waiting=result.id==='astra'&&!result.source;
  useEffect(()=>()=>{pending.current?.abort();clearTimeout(reset.current);},[]);
  async function save() {
    if (pending.current||waiting) return;
    clearTimeout(reset.current);
    const task=new AbortController();
    pending.current=task;
    setPhase('busy');
    let delay=2400;
    try {
      const {makeTakeaway}=await import('./takeaways');
      task.signal.throwIfAborted();
      const {name,html}=await makeTakeaway(result,task.signal);
      task.signal.throwIfAborted();
      const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
      const link=document.createElement('a');
      link.href=url;
      link.download=name;
      window.setTimeout(()=>URL.revokeObjectURL(url),30000);
      link.click();
      setPhase('done');
    } catch {
      if (task.signal.aborted) return;
      delay=5200;
      setPhase('error');
    } finally {
      pending.current=null;
      if (!task.signal.aborted) reset.current=window.setTimeout(()=>setPhase('idle'),delay);
    }
  }
  const Icon=phase==='busy'?LoaderCircle:phase==='done'?Check:phase==='error'?RotateCcw:Download;
  return <>
    <button type="button" className={styles.take} data-take={result.id} data-phase={phase}
      disabled={waiting||phase==='busy'} onClick={save} aria-label={action} title={description+' · HTML'}>
      <Icon size={17} aria-hidden="true"/>
      <span role="status">{phase==='busy'?'准备中':phase==='done'?'已请求':phase==='error'?'重试下载':action}</span>
    </button>
    {phase==='error'&&<span role="alert" className={styles.takeError}>
      {result.id==='agent'?'未能生成复盘，请重试。':'素材未就绪，请联网后重试。'}
    </span>}
  </>;
}
