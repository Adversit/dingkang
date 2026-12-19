'use client';

import {useRef, useState} from 'react';
import {ArrowUpRight, Check, FileCheck2, FolderSearch, KeyRound, LoaderCircle, X} from 'lucide-react';
import {maxBackupBytes,parseBackupText} from '@/lib/hub/backup-preview';
import {GAME_IMPORT_METADATA} from '@/lib/hub/legacy-import';
import {moduleById} from '@/lib/hub/catalog';
import {WORKSPACE_CALENDAR_MODULE_ID} from '@/lib/hub/workspace-calendar';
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
  const [game,setGame]=useState('auto');
  const [summary,setSummary]=useState<Summary>();
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  function clear(){
    setSummary(undefined);
    setError('');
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
    <div className={styles.grid}>
      <section className={styles.local} aria-busy={busy} aria-labelledby="local-check"
        onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void preview(e.dataTransfer.files);}}>
        <div className={styles.caption}>
          <div className={styles.illustration} aria-hidden="true"><FolderSearch size={54} strokeWidth={1.6}/></div>
          <div><h2 id="local-check">检查备份</h2><p>文件只在本机读取，查看它包含哪些应用。</p></div>
        </div>
        <div className={styles.picker}>
          <button type="button" className={styles.choose} onClick={()=>file.current?.click()} disabled={busy}>
            {busy?<LoaderCircle className="hub-spin" size={20}/>:<FileCheck2 size={20}/>}
            {busy?'检查中':summary?'换一份备份':'选择备份文件'}
          </button>
          <input type="file" ref={file} hidden accept=".json,application/json" onChange={e=>{
            const input=e.currentTarget;
            if(input.files)void preview(input.files);
            input.value='';
          }}/>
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
        <KeyRound size={26}/><h2>云端空间</h2>
        <p>{ownerOnly?'当前仅站主可以管理云端文件。访客可在日历、游戏和作品中下载自己的成果。':'用自己的账号登录后，可管理个人文件、同步存档和恢复备份。'}</p>
        <button type="button" onClick={onSignIn}>{login}<ArrowUpRight size={17}/></button>
      </section>
    </div>
  </section>;
}
