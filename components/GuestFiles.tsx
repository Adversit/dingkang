'use client';

import {useRef, useState} from 'react';
import {Archive, ArrowUpRight, Check, FileCheck2, FolderSearch, KeyRound, LoaderCircle, Plus, X} from 'lucide-react';
import {maxBackupBytes,parseBackupText} from '@/lib/hub/backup-preview';
import {GAME_IMPORT_METADATA} from '@/lib/hub/legacy-import';
import {moduleById} from '@/lib/hub/catalog';
import {WORKSPACE_CALENDAR_MODULE_ID} from '@/lib/hub/workspace-calendar';
import WorkspaceFilesBundle, {useFileBundle} from './WorkspaceFilesBundle';
import styles from './GuestFiles.module.css';

type Summary={items:{id:string;count:number}[];warnings:string[]};

function title(id:string){
  if(id==='hub-preferences')return '工作空间偏好';
  if(id===WORKSPACE_CALENDAR_MODULE_ID)return '工作台日历';
  return moduleById(id)?.name??id;
}

export default function GuestFiles({ownerOnly,login,onSignIn,onCalendar}:{
  ownerOnly:boolean;login:string;onSignIn:()=>void;onCalendar:()=>void;
}){
  const file=useRef<HTMLInputElement>(null);
  const bundle=useFileBundle();
  const [over,setOver]=useState(false);
  const packed=!!bundle.items.length;
  const [game,setGame]=useState('auto');
  const [summary,setSummary]=useState<Summary>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  function clear(){
    setSummary(undefined);
    setError('');
  }
  function choose(multiple:boolean) {
    const picker=file.current!;
    picker.accept=multiple?'':'.json,application/json';
    picker.multiple=multiple;
    picker.click();
  }
  function add(files:FileList) {
    if (!files.length||bundle.busy) return;
    const fresh=Array.from(files,local=>({id:crypto.randomUUID(),name:local.name,size:local.size,local}));
    bundle.replace([...bundle.items,...fresh]);
  }
  async function preview(files:FileList){
    if(busy||!files.length)return;
    clear();
    if(files.length!==1){setError('请一次选择一份备份。');return;}
    const input=files[0];
    if(input.size>maxBackupBytes){setError('文件超过 34 MiB。请选择较小的备份。');return;}
    setBusy(true);
    try{
      const result=parseBackupText(await input.text(),game==='auto'?undefined:game);
      const items=result.entries.map(row=>({id:row.moduleId,count:Object.keys(row.values).length}));
      setSummary({items,warnings:result.warnings});
    }catch(cause){
      setError(cause instanceof Error?cause.message:'无法读取这份文件。');
    }finally{setBusy(false);}
  }
  return <section className={styles.page} aria-labelledby="guest-files">
    <header><h1 id="guest-files">文件与存档</h1>
      <button type="button" className={styles.link} onClick={onCalendar}>本机排期<ArrowUpRight size={17}/></button>
    </header>
    <input type="file" ref={file} hidden accept=".json,application/json" onChange={e=>{
      const input=e.currentTarget;
      if(input.files) {
        if (input.multiple) add(input.files);
        else void preview(input.files);
      }
      input.value='';
    }}/>
    <div className={styles.grid}>
      <section className={styles.sorter} aria-labelledby="bundle-heading"
        onDragOver={e=>{e.preventDefault();if(!bundle.busy)setOver(true);}}
        onDragLeave={e=>{if (!e.currentTarget.contains(e.relatedTarget as Node|null)) setOver(false);}}
        onDrop={e=>{
          e.preventDefault();
          setOver(false);
          if (bundle.busy) return;
          if (Array.from(e.dataTransfer.items).some(item=>item.webkitGetAsEntry?.()?.isDirectory)) {
            bundle.setIssue('请打开文件夹后选择里面的文件。');
            return;
          }
          add(e.dataTransfer.files);
        }}>
        <div className={styles.drop} data-over={over} data-packed={packed}>
          <div className={styles.folder} aria-hidden="true"><i/><i/><b><Archive/></b></div>
          <h2 id="bundle-heading">本机打包</h2>
          <p>把多份文件整理成 ZIP，内容不上传。</p>
          <button className={styles.start} type="button" onClick={()=>choose(true)} disabled={bundle.busy}>
            <Plus size={19}/>{packed?'继续添加':'选择文件'}
          </button>
          <span className={styles.hint}>可拖入文件，最多 50 份，共 32 MiB</span>
        </div>
        <WorkspaceFilesBundle bundle={bundle}/>
      </section>
      <section className={styles.local} aria-busy={busy} aria-labelledby="local-check"
        onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void preview(e.dataTransfer.files);}}>
        <div className={styles.caption}>
          <FolderSearch size={28} strokeWidth={1.6}/>
          <div><h2 id="local-check">检查备份</h2><p>在本机查看备份里有哪些应用。</p></div>
        </div>
        <div className={styles.picker}>
          <button type="button" className={styles.choose} onClick={()=>choose(false)} disabled={busy}>
            {busy?<LoaderCircle className="hub-spin" size={20}/>:<FileCheck2 size={20}/>}
            {busy?'检查中':summary?'换一份备份':'选择备份文件'}
          </button>
          <span>可拖入 JSON，最大 34 MiB</span>
        </div>
        <details><summary>检查旧游戏存档</summary>
          <label>存档来自哪个游戏
            <select value={game} disabled={busy} onChange={e=>{clear();setGame(e.target.value);}}>
              <option value="auto">自动识别</option>
              {GAME_IMPORT_METADATA.map(item=><option value={item.moduleId} key={item.moduleId}>{item.title}</option>)}
            </select>
          </label>
        </details>
        {error&&<p className={styles.error} role="alert">{error}</p>}
        {summary&&<div className={styles.report} role="status">
          <div><h3><Check size={20}/>识别到 {summary.items.length} 项存档</h3>
            <button onClick={clear} type="button"><X size={17}/>清空</button></div>
          <ul>{summary.items.map(({id,count})=><li key={id}><span>{title(id)}</span><b>{count} 条记录</b></li>)}</ul>
          {summary.warnings.map((warning,i)=><p key={i}>{warning}</p>)}
          <p>本次只检查格式。离开页面会清空结果。</p>
        </div>}
      </section>
      <section className={styles.cloud}>
        <h2><KeyRound size={23}/>云端空间</h2>
        <p>{ownerOnly?'当前仅站主可以管理云端文件。访客可在日历、游戏和作品中下载自己的成果。':'用自己的账号登录后，可管理个人文件、同步存档和恢复备份。'}</p>
        <button type="button" onClick={onSignIn}>{login}<ArrowUpRight size={17}/></button>
      </section>
    </div>
  </section>;
}
