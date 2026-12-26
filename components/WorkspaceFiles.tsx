'use client';

import {useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ChangeEvent} from 'react';
import {ArrowDown,Download,File as FileIcon,FileText,FolderOpen,Image as ImageIcon,LoaderCircle,Music2,RefreshCw,Search,Upload,X} from 'lucide-react';
import WorkspaceFilesBundle,{fileReadIssue,readOwnedFile,sizeLabel,useFileBundle} from './WorkspaceFilesBundle';
import {fittingCount} from './WorkspaceFilesArchive';
import styles from './WorkspaceFiles.module.css';

type FileItem={id:string;moduleId:string;name:string;size:number;mimeType:string;createdAt:string};
type FilePage={files:FileItem[];nextBefore:string|null;hasMore:boolean};
type Query={name:string;before?:string};
type Props={
  owner:string; limitMiB:number; onRefresh:()=>void; onExpired:()=>void; onSaved:()=>void;
};

// Keep typing local to this field while hundreds of previously loaded rows stay mounted.
function FileSearch({name,read}:{name:string;read:(query:string)=>void}){
  const [draft,setDraft]=useState(name);
  return <form className={styles.search} role="search" aria-label="我的文件" onSubmit={event=>{
    event.preventDefault();
    setDraft(draft.trim());
    read(draft.trim());
  }}>
    <div><Search size={18}/>
      <input type="text" aria-label="按文件名搜索" enterKeyHint="search" placeholder="按文件名搜索" maxLength={200}
        value={draft} onChange={e=>setDraft(e.target.value)}/>
      {(draft||name)&&<button type="button" className="hub-icon-button" aria-label="清空文件搜索" onClick={()=>{setDraft('');read('');}}><X size={18}/></button>}
    </div>
    <button type="submit" className="hub-button">查找</button>
  </form>;
}

function FileRow({file,owner,onExpired,chosen,toggle,locked}:{
  file:FileItem;owner:string;onExpired:()=>void;chosen:boolean;toggle:()=>void;locked:boolean;
}){
  const request=useRef<AbortController|null>(null);
  const [loading,setLoading]=useState(false);
  const [issue,setIssue]=useState('');
  useLayoutEffect(()=>()=>request.current?.abort(),[]);
  async function download(){
    const controller=new AbortController();
    request.current=controller;
    setLoading(true);
    setIssue('');
    try{
      const blob=await readOwnedFile(file,{owner,onExpired},controller.signal);
      if(controller.signal.aborted)return;
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');
      link.href=url;link.download=file.name;link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(cause){
      if(!controller.signal.aborted)setIssue(fileReadIssue(cause));
    }finally{
      if(!controller.signal.aborted)setLoading(false);
    }
  }
  const Icon=file.mimeType.startsWith('image/')?ImageIcon:file.mimeType.startsWith('audio/')?Music2:file.mimeType.includes('pdf')?FileText:FileIcon;
  return <div className={`hub-file-row ${styles.row}`} data-chosen={chosen}>
    <span>
      <label>
        <input type="checkbox" aria-label={'打包 '+file.name} disabled={locked} checked={chosen} onChange={toggle}/>
        <Icon size={22}/><strong title={file.name}>{file.name}</strong>
      </label>
    </span>
    <span>{sizeLabel(file.size)}</span>
    <span>{new Date(file.createdAt).toLocaleDateString('zh-CN')}</span>
    <button type="button" className="hub-icon-button" onClick={download} disabled={loading}
      title={'下载'+file.name} aria-label={'下载'+file.name}>
      {loading?<LoaderCircle size={20} className="hub-spin"/>:<Download size={20}/>}
    </button>
    {issue&&<p className={styles.notice} role="alert">{issue}</p>}
  </div>;
}

export default function WorkspaceFiles({owner,limitMiB,onRefresh,onExpired,onSaved}:Props){
  const uploadRef=useRef<HTMLInputElement>(null);
  const sending=useRef<AbortController|null>(null);
  const [query,setQuery]=useState<Query>({name:''});
  const [items,setItems]=useState<FileItem[]>([]);
  const [next,setNext]=useState<string|null>(null);
  const [loading,setLoading]=useState(true);
  const [issue,setIssue]=useState('');
  const [uploading,setUploading]=useState(false);
  const [uploadIssue,setUploadIssue]=useState('');
  const expireFromRead=useEffectEvent(onExpired);
  const bundle=useFileBundle({owner,onExpired});
  const picked=new Set(bundle.items.map(file=>file.id));
  const available=items.filter(file=>!picked.has(file.id));
  const selectedHere=items.length-available.length;
  const count=fittingCount(bundle.items,available);

  useLayoutEffect(()=>()=>sending.current?.abort(),[]);
  useEffect(()=>{
    const request=new AbortController();
    const signal=AbortSignal.any([request.signal,AbortSignal.timeout(20_000)]);
    const params=new URLSearchParams();
    if(query.name)params.set('q',query.name);
    if(query.before)params.set('before',query.before);
    const url='/api/hub/files'+(params.size?'?'+params:'');
    async function load(){
      try{
        const response=await fetch(url,{cache:'no-store',headers:{'X-Hub-User-Id':owner},signal});
        if(request.signal.aborted)return;
        if(response.status===401){expireFromRead();return;}
        if(query.before&&response.status===400){
          setNext(null);
          setIssue('文件列表已更新，请重新读取。');
          return;
        }
        if(!response.ok)throw Error();
        const data=await response.json() as FilePage;
        signal.throwIfAborted();
        if(!Array.isArray(data.files)||data.files.some(file=>typeof file?.id!=='string'||typeof file.name!=='string'||
          typeof file.mimeType!=='string'||!Number.isSafeInteger(file.size)||file.size<0))throw Error();
        setItems(old=>query.before?old.concat(data.files):data.files);
        setNext(data.nextBefore);
      }catch{
        if(!request.signal.aborted)setIssue(signal.aborted?'读取文件列表超时，请重试。':'暂时无法读取文件，请检查网络后重试。');
      }finally{
        if(!request.signal.aborted)setLoading(false);
      }
    }
    void load();
    return ()=>request.abort();
  },[owner,query]);

  function read(name:string,before?:string){
    if(!before){setItems([]);setNext(null);}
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
    const signal=AbortSignal.any([request.signal,AbortSignal.timeout(90_000)]);
    sending.current=request;
    const body=new FormData();
    body.append('file',file);
    body.append('moduleId','hub-preferences');
    try{
      const response=await fetch('/api/hub/files',{method:'POST',body,headers:{'X-Hub-User-Id':owner},signal});
      if(request.signal.aborted)return;
      if(response.status===401){onExpired();return;}
      if(response.status===413){setUploadIssue('上传内容超出服务限制，请压缩文件后再试。');return;}
      const data=await response.json() as {error?:string;file?:FileItem};
      signal.throwIfAborted();
      if(!response.ok){
        setUploadIssue(typeof data.error==='string'?data.error:'上传失败，请重新选择文件。');
        return;
      }
      if(!data.file?.id||data.file.moduleId!=='hub-preferences')throw Error();
      read('');onSaved();
    }catch{
      if(!request.signal.aborted)setUploadIssue(signal.aborted?
        '等待上传回执超时，请先刷新列表，避免重复上传。':'未能确认文件已保存，请刷新列表后再试。');
    }finally{
      sending.current=null;
      if(!request.signal.aborted)setUploading(false);
    }
  }

  return <>
    <div className={`hub-page-heading ${styles.heading}`}><h1>文件与存档</h1>
      <button className="hub-button" onClick={()=>{read(query.name);onRefresh();}} disabled={loading||uploading}>
        <RefreshCw size={18} className={loading?'hub-spin':''}/>刷新</button>
    </div>
    <section className={`hub-files ${styles.files}`} aria-labelledby="files-title">
      <div className="hub-section-heading">
        <div><h2 id="files-title">我的文件 <span className="hub-count" aria-live="polite">{items.length}{next?'+':''}</span></h2>
          <p>单个文件最多 {limitMiB} MiB。论文附件在知证内管理。</p></div>
        <button type="button" className="hub-button primary" onClick={()=>uploadRef.current?.click()} disabled={uploading}>
          {uploading?<LoaderCircle size={18} className="hub-spin"/>:<Upload size={18}/>} {uploading?'正在上传':'上传文件'}</button>
        <input type="file" hidden ref={uploadRef} onChange={upload}/>
      </div>
      <div className={styles.browser}>
      {uploadIssue&&<p className={styles.notice} role="alert">{uploadIssue}</p>}
      <FileSearch key={query.name} name={query.name} read={read}/>
      {query.name&&<p className={styles.filter}>“{query.name}” 的搜索结果</p>}
      {!!items.length&&<div className={styles.picker}>
        <button type="button" disabled={bundle.busy||(!count&&!selectedHere)} onClick={()=>{
          if (count) bundle.replace([...bundle.items,...available.slice(0,count)]);
          else {
            const shown=new Set(items.map(file=>file.id));
            bundle.replace(bundle.items.filter(file=>!shown.has(file.id)));
          }
        }}>{!count?(selectedHere?(available.length?'取消本页选择':'取消全选'):'分批选择'):
          count===available.length?'全选已显示':(selectedHere?'再选 ':'选前 ')+count+' 份'}</button>
        <p>{!count&&available.length&&!selectedHere?'请先下载并清空清单，或单独勾选更小的文件。':
          picked.size?'本页选中 '+selectedHere+' 份，资料包共 '+picked.size+' 份':'勾选后下载 ZIP，最多 50 份，共 32 MiB。'}</p>
      </div>}
      {!!items.length&&<div className="hub-file-list">
        <div className="hub-file-header"><span>文件名称</span><span>大小</span><span>保存时间</span><span/></div>
        {items.map(file=><FileRow file={file} key={file.id} owner={owner} onExpired={onExpired}
          chosen={picked.has(file.id)} locked={bundle.busy}
          toggle={()=>bundle.replace(picked.has(file.id)?bundle.items.filter(item=>item.id!==file.id):[...bundle.items,file])}/>)}
      </div>}
      {issue?<div className={styles.more} role="alert"><p>{issue}</p>
        <button className="hub-button" onClick={()=>read(query.name,next??undefined)}>{query.before&&!next?'重新读取':'重试'}</button></div>:
        loading?<p className={styles.more} role="status"><LoaderCircle size={22} className="hub-spin"/>正在读取文件…</p>:
        next?<div className={styles.more}><button type="button" className="hub-button" onClick={()=>read(query.name,next)}><ArrowDown size={19}/>加载更早的文件</button></div>:
        !items.length&&<div className="hub-empty" role="status"><FolderOpen size={38} strokeWidth={1.4}/>
          <h3>{query.name?'没有找到匹配的文件':'还没有文件'}</h3>
          {query.name?<button type="button" className="hub-button" onClick={()=>read('')}>查看全部</button>:<p>上传后可以在其他设备上下载。</p>}
        </div>}
      <WorkspaceFilesBundle bundle={bundle} outside={picked.size-selectedHere}/>
      </div>
    </section>
  </>;
}
