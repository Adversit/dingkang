'use client';

import {useRef, useState, type KeyboardEvent, type PointerEvent} from 'react';
import {Aperture, ArrowUpRight, BookOpen, Check, ChevronLeft, ChevronRight, Copy, Download, Film, MailOpen} from 'lucide-react';
import {publicWorks, sampleBooks} from '@/lib/hub/public-works';
import type {HubThemeId} from '@/lib/hub/theme';
import StoryCover, {StoryArt} from './StoryCover';
import s from './PublicWorks.module.css';

const symbols={shelf:BookOpen,foil:MailOpen,trailer:Film,aperture:Aperture};
type Destination={name:string;href:string};
type Notice={name:string;manual?:string};

export default function PublicWorks({theme,disabled,motion}:{theme:HubThemeId;disabled:boolean;motion:boolean}) {
  const [index,setIndex]=useState(0);
  const [notice,setNotice]=useState<Notice>();
  const [saving,setSaving]=useState(false);
  const [status,setStatus]=useState('');
  const rack=useRef<HTMLElement>(null);
  const request=useRef(0);
  const book=sampleBooks[index];
  const swipe=useRef<{id:number;x:number;y:number}|null>(null);

  function choose(next:number) {
    if(next===index)return;
    request.current++;
    setNotice(undefined);
    setStatus('');
    setIndex(next);
  }

  function step(delta:number) {
    choose((index+delta+sampleBooks.length)%sampleBooks.length);
  }

  function travel(event:KeyboardEvent<HTMLAnchorElement>,current:number) {
    if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
    const count=sampleBooks.length;
    const next={ArrowLeft:(current+count-1)%count,ArrowRight:(current+1)%count,Home:0,End:count-1}[event.key];
    if(next===undefined)return;
    event.preventDefault();
    choose(next);
    rack.current?.querySelectorAll<HTMLAnchorElement>('a')[next].focus();
  }

  function slide(event:PointerEvent<HTMLQuoteElement>) {
    const start=swipe.current;
    swipe.current=null;
    if(!start||event.pointerId!==start.id||window.getSelection()?.isCollapsed===false)return;
    const dx=event.clientX-start.x;
    if(Math.abs(dx)>Math.max(36,Math.abs(event.clientY-start.y)*1.5))step(dx<0?1:-1);
  }

  async function save() {
    const art=rack.current!.querySelector<SVGSVGElement>('[data-book="'+book.id+'"] [data-cover-art=true]')!;
    const sequence=++request.current;
    setSaving(true);
    setNotice(undefined);
    setStatus('');
    try {
      const {saveReadingCard}=await import('@/lib/hub/reading-card');
      await saveReadingCard(art,book,theme);
      if(sequence===request.current)setStatus('已生成《'+book.name+'》读书卡');
    } catch {
      if(sequence===request.current)setStatus('读书卡生成失败，请重试或复制链接。');
    } finally {
      setSaving(false);
    }
  }

  async function share({name,href}:Destination) {
    setStatus('');
    const url=new URL(href,location.origin).href;
    const sequence=++request.current;
    try {
      await navigator.clipboard.writeText(url);
      if(sequence===request.current)setNotice({name});
    } catch {
      if(sequence===request.current)setNotice({name,manual:url});
    }
  }

  function copy(item:Destination) {
    const label='复制'+item.name+'链接';
    const Icon=notice?.name===item.name&&!notice.manual?Check:Copy;
    return <button type="button" aria-label={label} title={label} onClick={()=>void share(item)}>
      <Icon size={18} aria-hidden="true"/>
    </button>;
  }

  const directory=<nav ref={rack} className={s.volumes} aria-label="直读短篇">
    {sampleBooks.map((item,i)=><a key={item.id} href={item.href} target="_blank" rel="noopener noreferrer"
      data-book={item.id} data-active={item===book} aria-current={item===book?'true':undefined}
      aria-label={'打开《'+item.name+'》第一章，新窗口'} onFocus={()=>choose(i)}
      onKeyDown={event=>travel(event,i)}
      onPointerMove={event=>{if(event.pointerType==='mouse')choose(i);}}>
      <StoryCover book={item}/>
      {theme!=='cozy'&&<span className={s.title}>{item.name}</span>}
      {theme==='classic'&&<ArrowUpRight size={18} aria-hidden="true"/>}
    </a>)}
  </nav>;

  const feature=<a className={s.feature} href={book.href} target="_blank" rel="noopener noreferrer"
    aria-label={'从封面读《'+book.name+'》'} data-book={book.id}>
    <StoryCover key={book.id} book={book}/>
  </a>;

  const excerpt=<article className={s.read} aria-label={'试读《'+book.name+'》'}>
    <div className={s.step}>
      <button type="button" aria-label="试读上一本" onClick={()=>step(-1)}>
        <ChevronLeft size={19} aria-hidden="true"/>
      </button>
      <h3>{book.name}</h3>
      <button type="button" aria-label="试读下一本" onClick={()=>step(1)}>
        <ChevronRight size={19} aria-hidden="true"/>
      </button>
    </div>
    <div className={s.quote} aria-live="polite" aria-atomic="true">
      {/* One grid cell reserves the tallest excerpt at the current width. Keep the buttons still. */}
      {sampleBooks.map(item=>item===book
        ? <blockquote key={item.id} onPointerDown={event=>{
            if(event.isPrimary&&event.pointerType==='touch')swipe.current={id:event.pointerId,x:event.clientX,y:event.clientY};
          }} onPointerUp={slide} onPointerCancel={()=>{swipe.current=null;}}>{item.quote}</blockquote>
        : <span key={item.id} aria-hidden="true">{item.quote}</span>)}
    </div>
    <div className={s.open}>
      <a href={book.href} target="_blank" rel="noopener noreferrer" aria-label={'读《'+book.name+'》全文'}>
        读全文<ArrowUpRight size={17} aria-hidden="true"/>
      </a>
      <button type="button" disabled={saving} aria-label={'保存《'+book.name+'》读书卡'}
        title="保存带二维码的读书卡" onClick={()=>void save()}>
        <Download size={17} aria-hidden="true"/>{saving?'生成中':'存书卡'}
      </button>
      {copy(book)}
    </div>
  </article>;

  return <section id="public-works" tabIndex={-1} className={s.direct} data-display={theme}
    data-motion={motion?'on':'off'} aria-labelledby="public-heading" inert={disabled}>
    <div className={s.toolbar}>
      <h2 id="public-heading">新作直达</h2>
      <nav aria-label="已发布的作品" data-count={publicWorks.length}>
        {publicWorks.map(item=>{
          const Icon=symbols[item.symbol];
          return <div className={s.destination} key={item.href}>
            <a href={item.href} target="_blank" rel="noopener noreferrer">
              <Icon size={19} aria-hidden="true"/>{item.name}<ArrowUpRight size={16} aria-hidden="true"/>
            </a>
            {copy(item)}
          </div>;
        })}
      </nav>
    </div>
    <div className={s.room} data-current-book={book.id}>
      {theme==='classic'&&<><div className={s.folio}>{feature}{excerpt}</div>{directory}</>}
      {theme==='night-harbor'&&<>
        <div className={s.screen}>
          <div className={s.pictureWindow}><StoryArt key={book.id} book={book} wide/></div>
          {excerpt}
        </div>
        {directory}
      </>}
      {theme==='kinetic'&&<>
        <div className={s.orbit}>
          <div className={s.rings} aria-hidden="true"><i/><i/><i/></div>
          {feature}
          {directory}
        </div>
        {excerpt}
      </>}
      {theme==='cozy'&&<>{directory}{excerpt}</>}
    </div>
    {status&&<div role="status" className={s.notice}>{status}</div>}
    {notice&&<div role="status" className={s.notice}>
      {notice.manual?<label>请手动复制{notice.name}链接
        <input key={notice.manual} autoFocus readOnly value={notice.manual} onFocus={event=>event.currentTarget.select()}/>
      </label>:notice.name+'链接已复制'}
    </div>}
  </section>;
}
