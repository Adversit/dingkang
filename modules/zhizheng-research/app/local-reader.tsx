import {useEffect, useRef, useState, type ReactNode} from 'react';
import {BookOpen, Check, ChevronLeft, ChevronRight, Search, X} from 'lucide-react';
import {searchPassages,type LocalSource,type Passage,type Review} from '../lib/local-pairing';
import PDFReader from './pdf-reader';
import styles from './local-review.module.css';

type Close = {onClose:()=>void};

export function Dialog({title,onClose,children}:Close & {title:string; children:ReactNode}) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{
    const dialog=ref.current!;
    const opener=dialog.ownerDocument.activeElement;
    dialog.showModal();
    return ()=>{
      dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({preventScroll:true});
    };
  },[]);
  return <dialog className={styles.dialog} ref={ref} aria-label={title} onCancel={onClose}
    onClick={e=>{if(e.target===e.currentTarget) onClose();}}>
    <div>
      <header><h3>{title}</h3><button type="button" onClick={onClose} aria-label="关闭窗口"><X/></button></header>
      {children}
    </div>
  </dialog>;
}

function OriginalLayout({url,initialPage}:{url:string;initialPage:number}) {
  const [page,setPage]=useState(initialPage);
  return <PDFReader url={url} page={page} onPage={setPage}/>;
}

export function OriginalPage({source,quote,onClose}:Close & {source:LocalSource;quote:Passage}) {
  const [layout,setLayout]=useState('');
  const selected=useRef<HTMLElement>(null);
  const page=source.pages[quote.page-1];
  useEffect(()=>{
    if (layout) return ()=>URL.revokeObjectURL(layout);
    selected.current?.scrollIntoView({block:'center'});
  },[layout]);
  return <Dialog title={layout?'核对原始版面':'核对原文 · PDF 第 '+quote.page+' 页'} onClose={onClose}>
    <div className={styles.viewMenu}>
      <span>{source.file.name}</span>
      <button className="zz-btn" onClick={()=>setLayout(layout?'':URL.createObjectURL(new Blob([source.file],{type:'application/pdf'})))} type="button">
        <BookOpen size={17}/>{layout?'回到文字定位':'查看 PDF 版面'}
      </button>
    </div>
    {layout?<OriginalLayout url={layout} initialPage={quote.page}/>:<>
      <div className={styles.fullPage}>
        {page.slice(0,quote.start)}<mark ref={selected}>{page.slice(quote.start,quote.end)}</mark>{page.slice(quote.end)}
      </div>
      <small>文字按 PDF 文字层排列。多栏或表格请核对原始版面。</small>
    </>}
  </Dialog>;
}

function PickPassage({source,code,value,onChange}:{source:LocalSource;code:'A'|'B';value?:Passage;onChange:(p:Passage)=>void}) {
  const [query,setQuery]=useState('');
  const [page,setPage]=useState(0);
  const [first,setFirst]=useState(0);
  const results=searchPassages(source.passages,query,page);
  const step=6;
  return <fieldset className={styles.picker}>
    <legend><b>{code}</b> {source.file.name}</legend>
    <div className={styles.lookup}>
      <label><Search size={17}/><input type="search" autoComplete="off" spellCheck={false} placeholder="查关键词" aria-label={'搜索 '+code+' 原文'}
        value={query} onKeyDown={e=>{if(e.key==='Escape'&&query) {e.stopPropagation();e.preventDefault();setQuery('');setFirst(0);}}}
        onChange={e=>{setQuery(e.target.value);setFirst(0);}}/></label>
      <select aria-label={code+' 页码'} value={page} onChange={e=>{setPage(Number(e.target.value));setFirst(0);}}>
        <option value={0}>全部页</option>
        {source.pages.map((text,index)=><option key={index} value={index+1} disabled={!text.trim()}>第 {index+1} 页</option>)}
      </select>
    </div>
    <div className={styles.results} key={first+':'+query+':'+page}>
      {results.slice(first,first+step).map(p=><label key={p.page+'-'+p.start} data-current={value===p}>
        <input type="radio" name={'source-'+code} checked={value===p} onChange={()=>onChange(p)}/>
        <span><small>第 {p.page} 页</small>{p.text}</span>
      </label>)}
      {!results.length&&<p>没有找到对应文字。试试其他页或更短的词。</p>}
    </div>
    {results.length>step&&<div className={styles.pageButtons}>
      <button type="button" aria-label={code+' 上一组'} disabled={first===0} onClick={()=>setFirst(first-step)}><ChevronLeft/></button>
      <span>{first+1}–{Math.min(first+step,results.length)} / {results.length}</span>
      <button type="button" aria-label={code+' 下一组'} disabled={first+step>=results.length} onClick={()=>setFirst(first+step)}><ChevronRight/></button>
    </div>}
    <small>{value?'已选第 '+value.page+' 页 · '+value.text.slice(0,45)+(value.text.length>45?'…':''):'选择一段原文'}</small>
  </fieldset>;
}

export function MatchDialog({sources,onAdd,onClose}:Close & {sources:Review['sources'];onAdd:(a:Passage,b:Passage)=>void}) {
  const [left,setLeft]=useState<Passage>();
  const [right,setRight]=useState<Passage>();
  return <Dialog title="从两份 PDF 各选一段" onClose={onClose}>
    <div className={styles.sourceGrid}>
      <PickPassage source={sources[0]} code="A" value={left} onChange={setLeft}/>
      <PickPassage source={sources[1]} code="B" value={right} onChange={setRight}/>
    </div>
    <footer>
      <span>已选 {Number(!!left)+Number(!!right)} / 2 段</span>
      <button type="button" className="zz-btn" onClick={onClose}>取消</button>
      <button type="button" className="zz-btn is-primary" disabled={!left||!right}
        onClick={()=>{if(left&&right) onAdd(left,right);}}><Check size={17}/>加入报告</button>
    </footer>
  </Dialog>;
}
