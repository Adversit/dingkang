'use client';

import {useLayoutEffect,useRef,useState} from 'react';
import Image from 'next/image';
import {Download, X} from 'lucide-react';
import {portfolioPath,type Work} from '@/lib/hub/portfolio';
import type {HubThemeId} from '@/lib/hub/theme';
import {productSheet,proposalFor} from '@/lib/hub/product-sheet';
import LessonPapers from '../LessonPapers';
import s from './WorkBrief.module.css';

async function sheetQr(url:string) {
  const {drawShareQr}=await import('@/lib/hub/share-qr');
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=360;
  const ctx=canvas.getContext('2d');
  if(ctx&&drawShareQr(ctx,url,0,0,360))return canvas.toDataURL('image/png');
}

async function publicCover(poster:Work['poster'],signal:AbortSignal) {
  const response=await fetch(poster,{signal,credentials:'omit',redirect:'error',referrerPolicy:'no-referrer'});
  if(!response.ok)throw new Error('封面不可用');
  const bytes=new Uint8Array(await response.arrayBuffer());
  if(bytes.length<12||bytes.length>48*1024)throw new Error('封面大小异常');
  const image=String.fromCharCode(...bytes);
  if(!image.startsWith('RIFF')||!image.startsWith('WEBP',8))throw new Error('封面格式异常');
  return 'data:image/webp;base64,'+btoa(image);
}

export default function WorkBrief({work,theme,onClose}:{work:Work;theme:HubThemeId;onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [scenario,setScenario]=useState<string>(work.scenarios[0]);
  const [note,setNote]=useState('');
  const [status,setStatus]=useState('');
  const [creating,setCreating]=useState(false);
  const [cover,setCover]=useState<string>();
  const pendingCover=useRef<Promise<string>|null>(null);
  const plan=proposalFor(work,scenario);

  useLayoutEffect(()=>{
    const panel=dialog.current!;
    panel.showModal();
    const task=new AbortController();
    pendingCover.current=publicCover(work.poster,task.signal).catch(()=>'');
    pendingCover.current.then(image=>{if(!task.signal.aborted)setCover(image);});
    return ()=>{task.abort();panel.close();};
  },[work.poster]);

  async function download(){
    setCreating(true);
    const url=new URL(portfolioPath(theme,work.id),location.origin).href;
    const [qr,image]=await Promise.all([sheetQr(url).catch(()=>undefined),pendingCover.current]);
    if(!dialog.current?.open)return;
    setCreating(false);
    const artifact=new Blob([productSheet(work,scenario,note,url,qr,image||undefined)],{type:'text/html;charset=UTF-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(artifact);
    link.download=work.name+' · '+scenario+'方案.html';
    link.click();
    setStatus(qr?'方案已附体验二维码。浏览器打开后可打印为 PDF。':'二维码暂不可用，方案内已保留体验链接。');
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }

  return <dialog className={s.dialog} ref={dialog} aria-labelledby="work-title" data-presentation={theme}
    onCancel={e=>{e.preventDefault();onClose();}}>
    <div className={s.head}>
      <h2 id="work-title">{work.name} · 产品方案</h2>
      <button type="button" aria-label="关闭产品方案" onClick={onClose}><X size={20}/></button>
    </div>
    <div className={s.body}>
      <div>
        <label htmlFor="use-case">打算用在哪里</label>
        <select disabled={creating} id="use-case" value={scenario} onChange={e=>{setScenario(e.target.value);setStatus('');}}>
          {work.scenarios.map(item=><option key={item}>{item}</option>)}
        </select>
        <div className={s.preview}>
          {cover&&<Image unoptimized src={cover} width={320} height={work.id==='astra'?180:work.id==='hometown'?200:193}
            alt={work.name+'体验画面'}/>}
          <h3 aria-live="polite">{plan.outcome}</h3>
        </div>
        {work.id==='hometown'&&scenario==='研学活动'&&<LessonPapers lesson="field"/>}
        {cover===''&&<p role="alert">封面未加载，将保留文字方案和体验链接。</p>}
      </div>
      <div>
        <dl>
          <dt>现场演示</dt><dd>{plan.tryIt}</dd>
          <dt>需要准备</dt><dd>{plan.prepare}</dd>
          <dt>验收时检查</dt><dd>{plan.accept}</dd>
        </dl>
        <details>
          <summary>怎么做的</summary>
          <p>{work.method}</p>
          <p>{work.proof}</p>
          <p>可讨论的定制包括{work.custom}。</p>
        </details>
        <label htmlFor="use-note">使用要求（选填）</label>
        <textarea disabled={creating} id="use-note" placeholder="比如使用人数、场地、交付时间" rows={3} maxLength={600}
          value={note} onChange={e=>{setNote(e.target.value);setStatus('');}}/>
      </div>
    </div>
    <div className={s.foot}>
      <p role="status">{status||'内容只写入你下载的文件，关闭后清空。'}</p>
      <button type="button" disabled={creating} onClick={download}><Download size={18}/>{creating?'正在生成…':'下载方案'}</button>
    </div>
  </dialog>;
}
