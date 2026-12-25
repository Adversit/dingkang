'use client';

import {useEffect, useLayoutEffect, useRef, useState} from 'react';
import {createPortal} from 'react-dom';
import {BookOpen, Bookmark, Check, ChevronLeft, ChevronRight, Download, FilePlus2, LibraryBig, Minus, Plus, X} from 'lucide-react';
import {chapter, addPages, arrange, createEdition, limit, samples, type Chapter} from './evening-book';
import {coverImage, paintJacket} from './book-jacket';
import {localDay, readLetter, validDay, type Entry} from './letter-paper';
import type {EveningState} from './evening-state';
import s from './book.module.css';

type Saved = Pick<EveningState['pages'][number],'date'|'title'|'mood'|'content'>;
type Source = {entry:Entry; saved?:readonly Saved[]};
type Selection = {pages:Chapter[]; sample:boolean};

export function BookButton({entry,saved,disabled,onError}:Source&{disabled:boolean;onError:(text:string)=>void}){
  const [initial,setInitial]=useState<Selection>();
  const opener=useRef<HTMLButtonElement>(null);
  function open(){
    const own=!!entry.body.trim();
    if (own&&!validDay(entry.date)) return onError('请先填写完整的手账日期。');
    try {
      setInitial(own?{pages:[chapter(entry)],sample:false}:{pages:samples,sample:true});
    } catch {
      onError('正文含电子书不支持的字符，请先检查原稿。');
    }
  }
  return <>
    <button className={s.launch} type="button" aria-haspopup="dialog" disabled={disabled} onClick={open} ref={opener}>
      <span className={s.mini}><Bookmark size={17} fill="currentColor"/></span>
      做成电子书
    </button>
    {initial&&createPortal(<BookDialog initial={initial} saved={saved} onClose={()=>{
      setInitial(undefined);
      opener.current?.focus({preventScroll:true});
    }}/>,document.body)}
  </>;
}

function BookDialog({initial,saved,onClose}:{initial:Selection;saved?:readonly Saved[];onClose:()=>void}){
  const box=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const cover=useRef<HTMLCanvasElement>(null);
  const passage=useRef<HTMLParagraphElement>(null);
  const [selection,setSelection]=useState(initial);
  const {pages,sample}=selection;
  const [title,setTitle]=useState(sample?'一叶知秋':'灯下小记');
  const [at,setAt]=useState(-1);
  const [picking,setPicking]=useState(false);
  const [month,setMonth]=useState('');
  const [withMood,setWithMood]=useState(false);
  const [busy,setBusy]=useState<'read'|'save'>();
  const [error,setError]=useState('');
  const [notice,setNotice]=useState('');
  const [painted,setPainted]=useState<{title:string;dates:string;failed:boolean}>();
  const current=pages[at];
  const sorted=arrange(pages);
  const order=sorted.indexOf(current);
  const dates=sorted.map(p=>p.date).join(',');
  const hasDates=pages.every(p=>validDay(p.date));
  const ready=painted?.title===title&&painted.dates===dates;
  const artError=ready&&painted.failed;
  const canSave=pages.length>0&&hasDates&&title.trim()&&!busy&&ready&&!artError;
  const previous=order<=0?-1:pages.indexOf(sorted[order-1]);
  const next=pages.indexOf(sorted[order+1]);
  const months=picking?[...new Set(saved?.map(page=>page.date.slice(0,7)))]:[];
  const period=month||months[0];
  const available=picking?saved?.filter(page=>page.date.slice(0,7)===period):undefined;

  useLayoutEffect(()=>{
    const dialog=box.current!;
    dialog.showModal();
    return ()=>dialog.close();
  },[]);

  useLayoutEffect(()=>{
    passage.current?.focus({preventScroll:true});
  },[at]);

  useEffect(()=>{
    if (!dates||!hasDates) return;
    const canvas=cover.current!;
    const frame=requestAnimationFrame(()=>{
      try {
        paintJacket(canvas,title,dates.split(','));
        setPainted({title,dates,failed:false});
      } catch {
        setPainted({title,dates,failed:true});
      }
    });
    return ()=>cancelAnimationFrame(frame);
  },[dates,hasDates,title]);

  function close(){
    box.current?.close();
    onClose();
  }
  function resetNotice(){
    setError('');
    setNotice('');
  }
  function amend(change:Partial<Chapter>){
    resetNotice();
    setSelection({sample,pages:pages.map((p,i)=>i===at?{...p,...change}:p)});
  }
  function add(incoming:Chapter[]){
    const original=sample?[]:pages;
    const result=addPages(original,incoming);
    if(sample){
      if(title==='一叶知秋')setTitle('灯下小记');
      setWithMood(false);
    }
    setSelection({pages:result.pages,sample:false});
    setAt(-1);
    const count=result.pages.length-original.length;
    setNotice('已加入 '+count+' 篇'+(result.duplicates?'，重复 '+result.duplicates+' 篇已略过':'')+'。');
  }
  async function importFiles(files:File[]){
    if(!files.length)return;
    resetNotice();
    if(files.length>limit)return setError('一次最多选择 31 篇，请分开选取。');
    setBusy('read');
    const today=localDay(), incoming:Chapter[]=[], issues:string[]=[];
    for(const [i,file] of files.entries()){
      try {
        incoming.push(chapter(await readLetter(file,today)));
      } catch(cause) {
        issues.push('第 '+(i+1)+' 份'+(cause instanceof Error?'，'+cause.message:'无法读取。'));
      }
      if(!box.current?.open)return;
    }
    try {
      if (incoming.length)add(incoming);
      if(issues.length)setError(issues.join(' '));
    } catch(cause) {
      setError(cause instanceof Error?cause.message:'加入失败，选集已保留。');
    } finally {
      setBusy(undefined);
    }
  }
  function addSaved(selected:Saved[],wholeMonth=false){
    resetNotice();
    try {
      add(selected.map(page=>{
        if(!validDay(page.date))throw Error('留页中有不完整的日期，请先到手账中更正。');
        return chapter({date:page.date,mood:page.mood??'',body:page.content},page.title);
      }));
      if(wholeMonth)setPicking(false);
    } catch(cause) {
      setError(cause instanceof Error?cause.message:'无法加入这篇留页。');
    }
  }
  function remove(item:Chapter) {
    resetNotice();
    const updated=pages.filter(p=>p!==item);
    setSelection({sample:false,pages:updated});
    setAt(updated.indexOf(current));
    setNotice('已从本书移除，原稿未改动。');
  }
  async function save(){
    if(!canSave)return;
    resetNotice();
    setBusy('save');
    try {
      const image=await coverImage(cover.current!);
      if(!box.current?.open)return;
      const bytes=createEdition(title,pages,withMood,image);
      const link=document.createElement('a');
      link.href=URL.createObjectURL(new Blob([new Uint8Array(bytes)],{type:'application/epub+zip'}));
      link.download=sample?'晚灯样书.epub':'手账选集.epub';
      link.click();
      window.setTimeout(()=>URL.revokeObjectURL(link.href),1000);
      setNotice('已请求下载，未写入账号。用 EPUB 阅读器打开可跳转篇目。');
    }catch(cause){
      setError(cause instanceof Error?cause.message:'下载失败，请重试。');
    }finally{
      setBusy(undefined);
    }
  }

  return <dialog aria-labelledby="book-heading" ref={box} className={s.dialog}
    onCancel={event=>{event.preventDefault();close();}}>
    <div className={s.binding} data-reading={!!current}>
      <section aria-label="选集预览" className={s.viewer}>
        <div className={s.stage}>
          <button type="button" className={s.volume} hidden={!!current||!pages.length||artError||!hasDates}
            aria-label="翻开电子书" onClick={()=>setAt(next)}>
            <canvas ref={cover} width={1000} height={1400} aria-label={title+'，共 '+pages.length+' 篇'}/>
          </button>
          {current?<article className={s.leaf} key={at}>
            <label>篇名<input aria-label="本篇标题" value={current.title} maxLength={80} disabled={!!busy} spellCheck="false"
              onChange={event=>amend({title:event.target.value})} placeholder="未题名" autoComplete="off"/></label>
            <div className={s.when}>
              <input type="date" aria-label="本篇日期" value={current.date} min="0001-01-01" max="9999-12-31"
                disabled={!!busy} onChange={event=>amend({date:event.target.value})}/>
              {withMood&&current.mood&&<span>{current.mood}</span>}
            </div>
            <p ref={passage} tabIndex={0} aria-label="本篇正文">{current.body}</p>
          </article>:!pages.length?<p>加入手账后，这里会出现封面。</p>
            :artError||!hasDates?<p>暂时无法预览封面。</p>:null}
        </div>
        <div className={s.turn}>
          <button type="button" aria-label="上一页" disabled={!current} onClick={()=>setAt(previous)}><ChevronLeft/></button>
          <button type="button" disabled={!pages.length} onClick={()=>setAt(current?-1:next)}>
            <BookOpen size={18}/>{current?'回到目录':sample?'翻开样书':'翻开书页'}
          </button>
          <button type="button" aria-label="下一篇" disabled={next<0} onClick={()=>setAt(next)}><ChevronRight/></button>
        </div>
      </section>
      <header className={s.head}>
        <h2 id="book-heading">手账选集</h2>
        <span aria-live="polite">{sample?'样书 · ':''}{current?(order+1)+'/':''}{pages.length} 篇</span>
        <button type="button" aria-label="关闭选集" onClick={close}><X/></button>
      </header>
      <div className={s.editor}>
        <div className={s.fields}>
          <label>书名<input value={title} maxLength={20} disabled={!!busy} placeholder="填写书名"
            onChange={event=>{setTitle(event.target.value);resetNotice();}} autoComplete="off" spellCheck="false"/></label>
          <label><input type="checkbox" checked={withMood} disabled={!!busy} onChange={event=>{
            setWithMood(event.target.checked);resetNotice();
          }}/>附上心情</label>
        </div>
        <div className={s.tools}>
          <input type="file" hidden multiple accept=".md,.txt" aria-label="选择多篇手账" ref={input}
            onChange={event=>{
              const files=Array.from(event.target.files??[]);
              event.target.value='';
              setPicking(false);
              void importFiles(files);
            }}/>
          <button type="button" disabled={!!busy} onClick={()=>input.current?.click()}>
            <FilePlus2 size={19}/>{busy==='read'?'读取中…':'加入旧稿'}
          </button>
          {!!saved?.length&&<button type="button" disabled={!!busy} aria-pressed={picking}
            onClick={()=>{setPicking(!picking);resetNotice();}}>
            <LibraryBig size={18}/>{picking?'回目录':'选账户留页'}
          </button>}
        </div>
        {available?<div className={s.month}>
          <select aria-label="留页月份" value={period} disabled={!!busy}
            onChange={event=>{setMonth(event.target.value);resetNotice();}}>
            {months.map(item=><option key={item}>{item}</option>)}
          </select>
          <button type="button" disabled={!!busy||!available.length} onClick={()=>addSaved(available,true)}>
            整月加入 {available.length} 篇
          </button>
        </div>:<p className={s.hint}>{sample?'可多选 MD 或 TXT 手账。加入后会替换样书。':
          '可多选 MD 或 TXT 手账。点篇目可改标题、日期。'}</p>}
        {available?<ul className={s.pages} aria-label="可选账户留页">
          {available.map((page,index)=>{
            const added=!sample&&pages.some(item=>item.date===page.date&&item.body===page.content&&item.mood===(page.mood??''));
            return <li key={index}>
              <button type="button" disabled={added||!!busy} onClick={()=>addSaved([page])}>
                <time>{page.date}</time><span>{page.title}</span>
                {added?<Check aria-label="已加入" size={19}/>:<Plus size={19}/>}
              </button>
            </li>;
          })}
        </ul>:<ol className={s.pages} aria-label="本书目录">
          {sorted.map((item,i)=><li key={i}>
            <button type="button" aria-current={current===item?'page':undefined} onClick={()=>setAt(pages.indexOf(item))}>
              <time>{item.date||'待补日期'}</time><span>{item.title.trim()||'未题名'}</span>
            </button>
            {!sample&&<button type="button" aria-label={'移除第 '+(i+1)+' 篇'} disabled={!!busy} onClick={()=>remove(item)}>
              <Minus size={19}/>
            </button>}
          </li>)}
        </ol>}
      </div>
      <footer className={s.delivery}>
        <p role="status">{notice||'关闭即清空选集。下载到本机，不存入账号。'}</p>
        {(error||artError||!hasDates||!title.trim())&&<p role="alert">{error||
          (artError?'无法绘制封面，请先下载手账。':!hasDates?'请补全目录中缺少的日期。':'请先填写书名。')}</p>}
        <button type="button" disabled={!canSave} onClick={save}>
          <Download size={19}/>{busy==='save'?'正在装订…':sample?'下载样书 EPUB':'下载电子书 EPUB'}
        </button>
      </footer>
    </div>
  </dialog>;
}
