'use client';

import {useEffect, useEffectEvent, useRef, useState, type ChangeEvent} from 'react';
import {ArrowDown,Download,File as FileIcon,FileText,FolderOpen,Image as ImageIcon,LoaderCircle,Music2,RefreshCw,Search,Upload,X} from 'lucide-react';
import styles from './WorkspaceFiles.module.css';

type FileItem={id:string;moduleId:string;name:string;size:number;mimeType:string;createdAt:string};
type FilePage={files:FileItem[];nextBefore:string|null;hasMore:boolean};
type Query={name:string;before?:string};
type Props={
  owner:string; limitMiB:number; onRefresh:()=>void; onExpired:()=>void; onSaved:()=>void;
};

function sizeLabel(size:number){
  if(size<1024)return size+' B';
  if(size<1024*1024)return (size/1024).toFixed(1)+' KiB';
  return (size/1024/1024).toFixed(1)+' MiB';
}

function FileRow({file,owner,onExpired}:{file:FileItem;owner:string;onExpired:()=>void}){
  const request=useRef<AbortController|null>(null);
  const [status,setStatus]=useState<'ready'|'loading'|'failed'>('ready');
  useEffect(()=>()=>request.current?.abort(),[]);
  async function download(){
    const controller=new AbortController();
    request.current=controller;
    setStatus('loading');
    try{
      const response=await fetch('/api/hub/files/'+encodeURIComponent(file.id),{
        cache:'no-store',headers:{'X-Hub-User-Id':owner},signal:controller.signal,
      });
      if(controller.signal.aborted)return;
      if(response.status===401){onExpired();return;}
      if(!response.ok)throw Error();
      const blob=await response.blob();
      if(controller.signal.aborted)return;
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download=file.name;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
      setStatus('ready');
    }catch{
      if(!controller.signal.aborted)setStatus('failed');
    }
  }
  const Icon=file.mimeType.startsWith('image/')?ImageIcon:file.mimeType.startsWith('audio/')?Music2:file.mimeType.includes('pdf')?FileText:FileIcon;
  return <div className="hub-file-row">
    <span><Icon size={22}/><strong title={file.name}>{file.name}</strong></span>
    <span>{sizeLabel(file.size)}</span>
    <span>{new Date(file.createdAt).toLocaleDateString('zh-CN')}</span>
    <button type="button" className="hub-icon-button" onClick={download} disabled={status==='loading'}
      title={'下载'+file.name} aria-label={'下载'+file.name}>
      {status==='loading'?<LoaderCircle size={20} className="hub-spin"/>:<Download size={20}/>}
    </button>
    {status==='failed'&&<p role="alert">文件下载失败，请重试或刷新列表。</p>}
  </div>;
}

export default function WorkspaceFiles({owner,limitMiB,onRefresh,onExpired,onSaved}:Props){
  const uploadRef=useRef<HTMLInputElement>(null);
  const sending=useRef<AbortController|null>(null);
  const [draft,setDraft]=useState('');
  const [query,setQuery]=useState<Query>({name:''});
  const [items,setItems]=useState<FileItem[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [issue,setIssue]=useState('');
  const [uploading,setUploading]=useState(false);
  const [uploadIssue,setUploadIssue]=useState('');
  const expireFromRead=useEffectEvent(onExpired);

  useEffect(()=>()=>sending.current?.abort(),[]);
  useEffect(()=>{
    const request=new AbortController();
    const params=new URLSearchParams();
    if(query.name)params.set('q',query.name);
    if(query.before)params.set('before',query.before);
    const url='/api/hub/files'+(params.size?'?'+params:'');
    async function load(){
      try{
        const response=await fetch(url,{cache:'no-store',headers:{'X-Hub-User-Id':owner},signal:request.signal});
        if(request.signal.aborted)return;
        if(response.status===401){expireFromRead();return;}
        if(query.before&&response.status===400){
          setNext(null);
          setIssue('文件列表已更新，请重新读取。');
          return;
        }
        if(!response.ok)throw Error();
        const data=await response.json() as FilePage;
        if(request.signal.aborted)return;
        setItems(old=>query.before?old.concat(data.files):data.files);
        setNext(data.nextBefore);
      }catch{
        if(!request.signal.aborted)setIssue('暂时无法读取文件，请检查网络后重试。');
      }finally{
        if(!request.signal.aborted)setLoading(false);
      }
    }
    void load();
    return ()=>request.abort();
  },[owner,query]);

  function read(name:string,before?:string){
    if(!before){setItems([]);setNext(null);setDraft(name);}
    setLoading(true);setIssue('');setQuery({name,before});
  }

  async function upload(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0];
    event.target.value='';
    if(!file||sending.current)return;
    if(!file.size){setUploadIssue('这个文件是空的，请重新选择。');return;}
    if(file.size>limitMiB*1024*1024){setUploadIssue('请选择不超过 '+limitMiB+' MiB 的文件。');return;}
    setUploading(true);setUploadIssue('');
    const request=new AbortController();
    sending.current=request;
    const body=new FormData();
    body.append('file',file);
    body.append('moduleId','hub-preferences');
    try{
      const response=await fetch('/api/hub/files',{method:'POST',body,headers:{'X-Hub-User-Id':owner},signal:request.signal});
      if(request.signal.aborted)return;
      if(response.status===401){onExpired();return;}
      if(response.status===413){setUploadIssue('上传内容超出服务限制，请压缩文件后再试。');return;}
      if(!response.ok){
        const data=await response.json() as {error?:string};
        setUploadIssue(typeof data.error==='string'?data.error:'上传失败，请重新选择文件。');
        return;
      }
      read('');onSaved();
    }catch{
      if(!request.signal.aborted)setUploadIssue('未能确认文件已保存，请刷新列表后再试。');
    }finally{
      sending.current=null;
      if(!request.signal.aborted)setUploading(false);
    }
  }

  return <>
    <div className="hub-page-heading"><h1>数据中心</h1>
      <button className="hub-button" onClick={()=>{read(query.name);onRefresh();}} disabled={loading||uploading}>
        <RefreshCw size={18} className={loading?'hub-spin':''}/>刷新</button>
    </div>
    <section className="hub-files" aria-labelledby="files-title">
      <div className="hub-section-heading">
        <div><h2 id="files-title">我的文件 <span className="hub-count" aria-live="polite">{items.length}{next?'+':''}</span></h2>
          <p>单个文件最多 {limitMiB} MiB。论文附件在知证内管理。</p></div>
        <button type="button" className="hub-button primary" onClick={()=>uploadRef.current?.click()} disabled={uploading}>
          {uploading?<LoaderCircle size={18} className="hub-spin"/>:<Upload size={18}/>} {uploading?'正在上传':'上传文件'}</button>
        <input type="file" hidden ref={uploadRef} onChange={upload}/>
      </div>
      {uploadIssue&&<p className={styles.notice} role="alert">{uploadIssue}</p>}
      <form className={styles.search} role="search" aria-label="我的文件" onSubmit={event=>{event.preventDefault();read(draft.trim());}}>
        <div><Search size={18}/>
          <input type="text" aria-label="按文件名搜索" enterKeyHint="search" placeholder="按文件名搜索" maxLength={200}
            value={draft} onChange={e=>setDraft(e.target.value)}/>
          {(draft||query.name)&&<button type="button" className="hub-icon-button" aria-label="清空文件搜索" onClick={()=>read('')}><X size={18}/></button>}
        </div>
        <button type="submit" className="hub-button">查找</button>
      </form>
      {query.name&&<p className={styles.filter}>“{query.name}” 的搜索结果</p>}
      {!!items.length&&<div className="hub-file-list">
        <div className="hub-file-header"><span>文件名称</span><span>大小</span><span>保存时间</span><span/></div>
        {items.map(file=><FileRow file={file} key={file.id} owner={owner} onExpired={onExpired}/>)}
      </div>}
      {issue?<div className={styles.more} role="alert"><p>{issue}</p>
        <button className="hub-button" onClick={()=>read(query.name,next??undefined)}>{query.before&&!next?'重新读取':'重试'}</button></div>:
        loading?<p className={styles.more} role="status"><LoaderCircle size={22} className="hub-spin"/>正在读取文件…</p>:
        next?<div className={styles.more}><button type="button" className="hub-button" onClick={()=>read(query.name,next)}><ArrowDown size={19}/>加载更早的文件</button></div>:
        !items.length&&<div className="hub-empty" role="status"><FolderOpen size={38} strokeWidth={1.4}/>
          <h3>{query.name?'没有找到匹配的文件':'还没有文件'}</h3>
          {query.name?<button type="button" className="hub-button" onClick={()=>read('')}>查看全部</button>:<p>上传后可以在其他设备上下载。</p>}
        </div>}
    </section>
  </>;
}
