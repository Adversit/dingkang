import {useRef,useState,type KeyboardEvent,type Ref} from 'react';
import {BookOpen,BookmarkCheck,ChevronDown,FileSearch,Highlighter,PencilLine,Undo2} from 'lucide-react';
import {addExcerpts,excerptLimit,positionLabel,sourceQuote,type Excerpts} from '../lib/local-excerpts';
import type {ReadingPick} from '../lib/reading-guide';
import styles from './reading-guide.module.css';

type Props={
  sheet:Excerpts;
  picks:ReadingPick[];
  heading:Ref<HTMLHeadingElement>;
  onOpen:(index:number)=>void;
  onEdit:(index:number)=>void;
  onChange:(next:Excerpts)=>void;
};

// Keep the original signs, spacings and units. This is a reading aid, not a conversion.
// The smallest open notebook fits ten full-width glyphs. Longer runs must stay wrappable.
const measurements=/([+＋−－-]?[0-9０-９]+(?:[.．][0-9０-９]+)?[ \t　]*(?:[%％‰]|个百分点|次|例|倍|小时|分钟|毫秒|秒|ms\b))/gi;

function LightHouse() {
  return <svg className={styles.light} viewBox="0 0 340 182" aria-hidden="true" fill="none">
    <path d="m240 55-236 62 7-95z" fill="#FFD38C" opacity=".13"/>
    <circle cx="244" cy="76" r="61" fill="#F9D899" opacity=".13"/>
    <circle cx="244" cy="76" r="46" fill="#F9D899" opacity=".28"/>
    <circle cx="244" cy="76" r="34" fill="#F8DEA7"/>
    <path d="M28 110q54-39 102-17t87 5l44-15 54 23 25-10v86H28z" fill="#18505B"/>
    <path d="m153 158 49-29 40-12 46 10 52 34v21H125z" fill="#061C28"/>
    <path d="M230 64h23l6 64-35 4z" fill="#FFECB4"/>
    <path d="m228 81 26-9 1 17-28 9zm-3 32 32-11 1 17-34 11z" fill="#CA5536"/>
    <path d="M225 60h33v7h-33zM230 58V48l11-10 12 10v10z" fill="#092D36"/>
    <path d="M235 51h13v7h-13z" fill="#FFE79F"/>
    <path d="M0 160q63-23 124-10l95 9 63-3 58 10v16H0z" fill="#327581"/>
    <path d="M98 149h62m17 10h53m15 9h48m-147 5h50m88-32h20" stroke="#AAD8CA" strokeWidth="2"/>
    <path d="m289 24 3 7 7 3-7 3-3 7-3-7-7-3 7-3zm-93-9 2 4 4 2-4 2-2 4-2-4-4-2 4-2z" fill="#FFD08C"/>
  </svg>;
}

export function ReadingGuide({sheet,picks,heading,onOpen,onEdit,onChange}:Props) {
  const [current,setCurrent]=useState(()=>Math.max(0,picks.findIndex(p=>p.role==='结果')));
  const [expanded,setExpanded]=useState(()=>!sheet.notes.size);
  const [addition,setAddition]=useState<{before:Excerpts;after:Excerpts}>();
  const primary=useRef<HTMLButtonElement>(null);
  const {source,notes}=sheet;
  const item=picks[current];
  const passage=source.passages[item.index];
  const location=positionLabel(passage);
  const remaining=picks.filter(p=>!notes.has(p.index));
  const chosen=notes.has(item.index);
  const over=notes.size+remaining.length>excerptLimit;
  const undo=addition?.after===sheet;

  function returnToSentence() {
    requestAnimationFrame(()=>primary.current?.focus({preventScroll:true}));
  }

  function add(indices:number[]) {
    const next=addExcerpts(sheet,indices);
    setAddition({before:sheet,after:next});
    onChange(next);
  }

  function select(event:KeyboardEvent<HTMLButtonElement>,i:number) {
    if (event.altKey||event.metaKey||event.ctrlKey||event.shiftKey) return;
    const size=picks.length;
    const next=event.key==='Home'?0:event.key==='End'?size-1
      :event.key==='ArrowRight'||event.key==='ArrowDown'?(i+1)%size
      :event.key==='ArrowLeft'||event.key==='ArrowUp'?(i+size-1)%size:-1;
    if (next<0) return;
    event.preventDefault();
    setCurrent(next);
    event.currentTarget.parentElement!.querySelectorAll('button')[next].focus();
  }

  return <section className={styles.guide} aria-label="论文速读" data-open={expanded}>
    <header>
      <h2 ref={heading} tabIndex={-1}><FileSearch size={21} aria-hidden/>论文速读</h2>
      <span>本机按{item.via}定位，未调用 AI</span>
      <button type="button" className={styles.fold} aria-controls="zz-guide" aria-expanded={expanded}
        aria-label={expanded?'收起速读':'展开速读'} onClick={()=>setExpanded(!expanded)}>
        <ChevronDown size={20} aria-hidden/>
      </button>
    </header>
    <div className={styles.view} id="zz-guide" hidden={!expanded}>
      <div role="group" aria-label="选择原句" className={styles.index} data-count={picks.length}>
        {picks.map(({role,index},i)=><button type="button" key={role} aria-pressed={current===i}
          onClick={()=>setCurrent(i)} onKeyDown={event=>select(event,i)}>
          <span>{role}</span>
          <small aria-hidden>{positionLabel(source.passages[index]).replace('PDF ','')}</small>
        </button>)}
      </div>
      <div className={styles.story}>
        <LightHouse/>
        <blockquote aria-live="polite" aria-atomic="true">
          <span key={item.index}>
            {sourceQuote(source,item.index).split(measurements).map((part,i)=>i%2&&part.length<=10?<strong key={i}>{part}</strong>:part)}
          </span>
        </blockquote>
        <div className={styles.actions}>
          <button type="button" className={styles.source} aria-label={'核对'+item.role+'原文，'+location}
            onClick={()=>onOpen(item.index)}>
            <BookOpen size={17} aria-hidden/>{location.replace('PDF ','')}原文
          </button>
          <button type="button" ref={primary} disabled={!chosen&&notes.size===excerptLimit} onClick={()=>{
            if (chosen) onEdit(item.index);
            else add([item.index]);
          }}>
            {chosen?<PencilLine size={17} aria-hidden/>:<Highlighter size={17} aria-hidden/>}
            {chosen?'写批注':'摘这段'}
          </button>
          {remaining.length>(chosen?0:1)&&<button type="button" className={styles.batch}
            disabled={over} onClick={event=>{
              add(remaining.map(p=>p.index));
              if (event.detail===0) returnToSentence();
            }}>
            <BookmarkCheck size={17} aria-hidden/>{remaining.length===picks.length?'摘录':'再摘'} {remaining.length} 段
          </button>}
        </div>
      </div>
    </div>
    {expanded&&over&&<p role="status">还可选 {excerptLimit-notes.size} 段，移除部分摘录后可全部加入。</p>}
    {expanded&&undo&&<div className={styles.added}>
      <span role="status">本次加入 {notes.size-addition.before.notes.size} 段，可在上方下载</span>
      <button type="button" onClick={event=>{
        onChange(addition.before);
        setAddition(undefined);
        if (event.detail===0) returnToSentence();
      }}>
        <Undo2 size={17}/>撤销加入
      </button>
    </div>}
  </section>;
}
