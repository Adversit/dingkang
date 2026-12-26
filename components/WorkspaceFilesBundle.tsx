'use client';

import {useLayoutEffect,useRef,useState} from 'react';
import {Archive, Check, ChevronUp, Download, LoaderCircle, X} from 'lucide-react';
import {archiveNames,archiveTitle,checkBundle,packFiles} from './WorkspaceFilesArchive';
import s from './WorkspaceFilesBundle.module.css';

type FileChoice={id:string;name:string;size:number;local?:File};
type Account={owner:string;onExpired:()=>void};

export function sizeLabel(size:number) {
  if (size<1024) return size+' B';
  if (size<1024*1024) return (size/1024).toFixed(1)+' KiB';
  return (size/1024/1024).toFixed(1)+' MiB';
}

export function fileReadIssue(cause:unknown) {
  if (cause instanceof Error && cause.name==='TimeoutError') return '读取文件超时，请检查网络后重试。';
  if (cause instanceof Error && cause.name==='Error') return cause.message;
  return '读取文件中断，请检查来源后重试。';
}

export async function readOwnedFile(file:FileChoice,{owner,onExpired}:Account,stop:AbortSignal) {
  const signal=AbortSignal.any([stop,AbortSignal.timeout(90_000)]);
  const response=await fetch('/api/hub/files/'+encodeURIComponent(file.id),{
    cache:'no-store',headers:{'X-Hub-User-Id':owner},signal,
  });
  signal.throwIfAborted();
  if (response.status===401) {
    onExpired();
    throw Error('账号已变更。');
  }
  if (!response.ok||response.headers.get('content-type')?.split(';')[0]!=='application/octet-stream') {
    throw Error('未能读取「'+file.name+'」，请重试或移除这一份。');
  }
  const blob=await response.blob();
  signal.throwIfAborted();
  if (blob.size!==file.size) throw Error('「'+file.name+'」大小与清单不符，请刷新后重试。');
  return blob;
}

function saveZip(bytes:Uint8Array,name:string) {
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/zip'}));
  link.download=name;
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
}

export function useFileBundle(account?:Account) {
  const [items,setItems]=useState<FileChoice[]>([]);
  const [title,setTitle]=useState('');
  const [numbered,setNumbered]=useState(false);
  const [progress,setProgress]=useState<number|null>(null);
  const [issue,setIssue]=useState('');
  const [notice,setNotice]=useState('');
  const pending=useRef<AbortController|null>(null);
  useLayoutEffect(()=>()=>pending.current?.abort(),[]);
  const busy=progress!==null;
  const files=numbered?items.map((item,i)=>({...item,name:String(i+1).padStart(2,'0')+' '+item.name})):items;

  function replace(next:FileChoice[]) {
    if (pending.current) return;
    const problem=next.length?checkBundle(next):'';
    setIssue(problem&&items.length?problem+' 已保留原清单。':problem);
    setNotice('');
    if (problem) return;
    setItems(next);
    if (!next.length) {
      setTitle('');
      setNumbered(false);
    }
  }

  function cancel() {
    pending.current?.abort();
    pending.current=null;
    setProgress(null);
    setNotice('打包已取消，清单已保留。');
  }

  async function download() {
    if (pending.current) return;
    const controller=new AbortController();
    pending.current=controller;
    setProgress(0);
    setIssue('');
    setNotice('');
    try {
      const zip=await packFiles(files,async (item,signal)=>{
        if (account) return readOwnedFile(item,account,signal);
        return item.local!;
      },controller.signal,setProgress);
      if (controller.signal.aborted) return;
      const name=archiveTitle(title);
      saveZip(zip,name);
      setNotice('已生成「'+name+'」，包含 '+items.length+' 份文件。');
    } catch (cause) {
      if (!controller.signal.aborted) setIssue(fileReadIssue(cause));
    } finally {
      if (!controller.signal.aborted) {
        pending.current=null;
        setProgress(null);
      }
    }
  }

  return {items,files,replace,title,numbered,busy,progress,notice,issue,setIssue,cancel,download,
    setTitle(value:string){ setTitle(value);setNotice(''); },
    setNumbered(value:boolean){ setNumbered(value);setNotice(''); }};
}

export default function WorkspaceFilesBundle({bundle,outside}:{
  bundle:ReturnType<typeof useFileBundle>;outside?:number;
}) {
  const [open,setOpen]=useState(false);
  const packet=useRef<HTMLElement>(null);
  useLayoutEffect(()=>{
    if (open) packet.current?.scrollIntoView({block:'nearest'});
  },[open]);
  const {items,files,replace,busy,issue,notice}=bundle;
  const compact=outside!==undefined;
  const expanded=!compact||open;
  if (!issue&&!items.length) return null;
  const names=archiveNames(files);
  const total=items.reduce((n,item)=>n+item.size,0);
  return <div className={compact?s.dock:undefined}>
    {issue&&<p className={s.issue} role="alert">{issue}</p>}
    {!!items.length&&<section ref={packet} className={s.packet} aria-label="资料包清单" data-folded={!expanded}>
      <div className={s.title}>
        {compact?<button type="button" className={s.toggle} aria-expanded={expanded} onClick={()=>setOpen(!open)}>
          <ChevronUp size={17}/>清单 · {items.length} 份
        </button>:<h3 aria-live="polite"><Archive size={19}/>{items.length} 份 · {sizeLabel(total)}</h3>}
        {expanded&&<button type="button" disabled={busy} onClick={()=>{replace([]);setOpen(false);}}>清空资料包</button>}
      </div>
      {expanded&&<><ol className={s.list}>
        {items.map((item,i)=><li key={item.id}>
          <span dir="auto">
            {names[i]}
            {files[i].name!==names[i]&&<small>原名 {item.name}</small>}
          </span>
          <small>{sizeLabel(item.size)}</small>
          <button type="button" aria-label={'移除 '+names[i]} disabled={busy} onClick={()=>replace(items.filter(f=>f!==item))}>
            <X size={18}/>
          </button>
        </li>)}
      </ol>
      <div className={s.naming}>
        <label>包名<input type="text" maxLength={70} autoComplete="off" placeholder="资料包"
          disabled={busy} value={bundle.title} onChange={e=>bundle.setTitle(e.target.value)}/></label>
        <label>
          <input type="checkbox" checked={bundle.numbered} disabled={busy} onChange={e=>bundle.setNumbered(e.target.checked)}/>
          按顺序编号
        </label>
      </div></>}
      {compact&&<span className={s.summary} aria-live="polite">
        {sizeLabel(total)}{outside?' · 含其他结果 '+outside+' 份':''}
        {!expanded&&names.some((name,i)=>name!==files[i].name)?' · 有重命名':''}
      </span>}
      <div className={s.actions}>
        {busy?<>
          <span role="status"><LoaderCircle className="hub-spin" size={18}/>正在读取 {bundle.progress} / {items.length}</span>
          <button type="button" onClick={bundle.cancel}>取消打包</button>
        </>:<>
          {expanded&&<span>ZIP 不加密，请核对后分享。</span>}
          <button type="button" className={s.download} onClick={bundle.download}><Download size={18}/>下载 ZIP</button>
        </>}
      </div>
      {notice&&<p role="status" className={s.success}><Check size={18}/>{notice}</p>}
    </section>}
  </div>;
}
