'use client';

import {useLayoutEffect,useRef,useState} from 'react';
import {Download, X} from 'lucide-react';
import {portfolioPath,type Work} from '@/lib/hub/portfolio';
import type {HubThemeId} from '@/lib/hub/theme';
import {productSheet} from '@/lib/hub/product-sheet';
import s from './WorkBrief.module.css';

async function sheetQr(url:string) {
  const {drawShareQr}=await import('@/lib/hub/share-qr');
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=360;
  const ctx=canvas.getContext('2d');
  if(ctx&&drawShareQr(ctx,url,0,0,360))return canvas.toDataURL('image/png');
}

export default function WorkBrief({work,theme,onClose}:{work:Work;theme:HubThemeId;onClose:()=>void}){
  const dialog=useRef<HTMLDialogElement>(null);
  const [scenario,setScenario]=useState<string>(work.scenarios[0]);
  const [note,setNote]=useState('');
  const [status,setStatus]=useState('');
  const [creating,setCreating]=useState(false);
  useLayoutEffect(()=>{
    const panel=dialog.current!;
    panel.showModal();
    return ()=>panel.close();
  },[]);
  async function download(){
    setCreating(true);
    const url=new URL(portfolioPath(theme,work.id),location.origin).href;
    const qr=await sheetQr(url).catch(()=>undefined);
    if(!dialog.current?.open)return;
    setCreating(false);
    const artifact=new Blob([productSheet(work,scenario,note,url,qr)],{type:'text/html;charset=UTF-8'});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(artifact);
    link.download=work.name+' · '+scenario+'方案.html';
    link.click();
    setStatus(qr?'方案已附体验二维码。浏览器打开后可打印为 PDF。':'二维码暂不可用，方案内已保留体验链接。');
    setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  }
  return <dialog className={s.dialog} ref={dialog} aria-labelledby="work-title"
    onCancel={e=>{e.preventDefault();onClose();}}>
    <div className={s.head}>
      <h2 id="work-title">{work.name} · 产品方案</h2>
      <button type="button" aria-label="关闭产品方案" onClick={onClose}><X size={20}/></button>
    </div>
    <div className={s.body}>
      <p>{work.deliver}</p>
      <details>
        <summary>怎么做的</summary>
        <p>{work.method}</p>
        <p>{work.proof}</p>
      </details>
      <label htmlFor="use-case">打算用在哪里</label>
      <select disabled={creating} id="use-case" value={scenario} onChange={e=>{setScenario(e.target.value);setStatus('');}}>
        {work.scenarios.map(item=><option key={item}>{item}</option>)}
      </select>
      <dl>
        <dt>需要准备</dt><dd>{work.needs}</dd>
        <dt>可讨论的定制</dt><dd>{work.custom}</dd>
      </dl>
      <label htmlFor="use-note">使用要求（选填）</label>
      <textarea disabled={creating} id="use-note" placeholder="比如使用人数、场地、交付时间" rows={3} maxLength={600}
        value={note} onChange={e=>{setNote(e.target.value);setStatus('');}}/>
      <p role="status">{status||'内容只写入你下载的文件，关闭后清空。'}</p>
    </div>
    <div className={s.foot}><button type="button" disabled={creating} onClick={download}><Download size={18}/>{creating?'正在生成…':'下载方案'}</button></div>
  </dialog>;
}
