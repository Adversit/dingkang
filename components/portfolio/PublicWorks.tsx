'use client';

import {useRef, useState} from 'react';
import {ArrowUpRight, BookOpen, Check, ChevronLeft, ChevronRight, Copy, Download, Film, MailOpen} from 'lucide-react';
import {publicWorks, sampleBooks} from '@/lib/hub/public-works';
import type {HubThemeId} from '@/lib/hub/theme';
import StoryCover from './StoryCover';
import s from './PublicWorks.module.css';

const symbols={shelf:BookOpen,foil:MailOpen,trailer:Film};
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

  async function save() {
    const art=rack.current!.querySelector<SVGSVGElement>('[data-book="'+book.id+'"] svg')!;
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

  return <section id="public-works" tabIndex={-1} className={s.direct} data-display={theme}
    data-motion={motion?'on':'off'} aria-labelledby="public-heading" inert={disabled}>
    <div className={s.toolbar}>
      <h2 id="public-heading">新作直达</h2>
      <nav aria-label="已发布的作品">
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
    <div className={s.room}>
      <nav ref={rack} className={s.volumes} aria-label="直读短篇">
        {sampleBooks.map((item,i)=><a key={item.id} href={item.href} target="_blank" rel="noopener noreferrer"
          data-book={item.id} data-active={item===book} aria-label={'打开《'+item.name+'》第一章，新窗口'}
          onFocus={()=>setIndex(i)}
          onPointerMove={event=>{if(index!==i&&event.pointerType==='mouse')setIndex(i);}}>
          <StoryCover book={item}/>
        </a>)}
      </nav>
      <article className={s.read}>
        <div className={s.step}>
          <button type="button" aria-label="试读上一本" onClick={()=>setIndex((index-1+sampleBooks.length)%sampleBooks.length)}>
            <ChevronLeft size={19} aria-hidden="true"/>
          </button>
          <span>{book.name}</span>
          <button type="button" aria-label="试读下一本" onClick={()=>setIndex((index+1)%sampleBooks.length)}>
            <ChevronRight size={19} aria-hidden="true"/>
          </button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <blockquote key={book.id}>{book.quote}</blockquote>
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
      </article>
    </div>
    {status&&<div role="status" className={s.notice}>{status}</div>}
    {notice&&<div role="status" className={s.notice}>
      {notice.manual?<label>请手动复制{notice.name}链接
        <input key={notice.manual} autoFocus readOnly value={notice.manual} onFocus={event=>event.currentTarget.select()}/>
      </label>:notice.name+'链接已复制'}
    </div>}
  </section>;
}
