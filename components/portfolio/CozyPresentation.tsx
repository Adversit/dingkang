'use client';

import {ArrowUpRight, Bike, FileText, Send} from 'lucide-react';
import ProjectJump from './ProjectJump';
import ScoreButtons from './PaperScore';
import type {KeyboardEvent} from 'react';
import type {PresentationProps} from './types';
import s from './CozyPresentation.module.css';

function Shoreline() {
  return <svg className={s.sketch} viewBox="0 0 425 76" aria-hidden="true"
    fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path opacity=".45" d="M4 54h81l19-5 9 1 12-5 24 4 11-7 18 4 8-3 22 8m-18 3h230M0 59h47m34 0h20m-42 6h18m78-5h94m-77 6h34m22-3h42m85-4h57m-27 6h15"/>
    <circle cx="101" cy="25" r="12" fill="#dc995a" opacity=".66" stroke="none"/>
    <path d="M36 24q8-5 12 2 3-7 11-5m60-8q6-2 8 2 1-6 7-6m13 13q6-4 9 2 2-4 8-3"/>
    <path d="M88 64h34l-6 5H95zm15-4V38L90 60zm3 0h11l-11-17z" fill="#fffbdf"/>
    <path d="M205 54q14-3 17-7l24-3 21-6 26 5 19-6 14 3 8 6 12 2 13 6H205z" fill="currentColor" opacity=".22"/>
    <path d="M209 54l11-3 8-6 11 1 15-5 32 3 9-3 24 1 8-2 12 8 8-1 13 7m-140 3h34m-12 3h66m-39 4h51m-46 5h25m23-10h30"/>
    <path d="M239 44V22m-7 19 7-19 7 19m-13-6h12m-7-5h4m-16 16V29m-5 13 5-13 5 13m-9-5h7m92 9V22m-8 18 8-18 8 18m-12-8h8m-10 4h11"/>
    <path fill="#fcf4d9" d="M252 44V30l12-12 12 12v14zm24 0V30h22v14z"/>
    <path fill="currentColor" fillOpacity=".37" d="M248 31l16-16h25l14 16h-27l-12-12-12 12z"/>
    <path d="M278 15V9h6v6m-24 29v-8h6v8m15-10h5v5h-5zm9 0h4v5h-4z"/>
    <circle cx="264" cy="28" r="2"/>
    <path fill="#fcf4d9" d="M299 45l3-27h9l3 27zm1-27v-4h13v4zm2-4V8h9v6zm-2-6 6-6 7 6z"/>
    <path d="M302 25h9m-10 6h11m-12 7h13m-8 7v-4h3v4m-2-34v2m42 16q6-4 10 1 3-6 9-3"/>
    <path opacity=".52" d="M243 51q11-6 25-5l18 2 8-2 22-1 14 6m-70 4h19m14 1h14m-51-17 1-6m12-15 9 10m-3-10 9 10m-3-10 9 10m-3-10 9 10"/>
  </svg>;
}

function SelectionSeal() {
  return <svg className={s.seal} viewBox="0 0 56 56" fill="none" aria-hidden="true" stroke="currentColor">
    <circle cx="28" cy="28" r="25" fill="#fff3d4"/>
    <circle cx="28" cy="28" r="23" strokeWidth="2.8" strokeDasharray="30 1 17 1 44 2 8 1"/>
    <circle cx="28" cy="28" r="18" strokeWidth="1.4" strokeDasharray="1.4 1.5"/>
    <path d="M16 28q4 2 9 10 8-13 17-21l-2-1q-10 6-16 15c-2-3-5-5-8-3" fill="currentColor" strokeLinejoin="round"/>
  </svg>;
}

export default function CozyPresentation({
  work, works, preview, activity, shared, motion, disabled, onSelect, onOpen, onShare, onBrief,
}: PresentationProps) {
  function turn(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (disabled || event.metaKey || event.ctrlKey || event.altKey) return;
    const group=event.currentTarget.parentElement!;
    const columns=Number(getComputedStyle(group).getPropertyValue('--album-columns'));
    let next;
    switch (event.key) {
      case 'ArrowLeft': next=index-1; break;
      case 'ArrowRight': next=index+1; break;
      case 'ArrowUp':
      case 'ArrowDown':
        if (columns===works.length) return;
        next=index+(event.key==='ArrowUp'?-columns:columns);
        break;
      case 'Home': next=0; break;
      case 'End': next=works.length-1; break;
      default: return;
    }
    event.preventDefault();
    next=(next+works.length)%works.length;
    const photo=group.children[next] as HTMLButtonElement;
    photo.focus({preventScroll:true});
    photo.scrollIntoView({block:'nearest',inline:'nearest'});
    if (works[next].id!==work.id) onSelect(works[next].id);
  }

  return <section className={s.album} data-motion={motion?'on':'off'}>
    <div className={s.table}>
      <div className={s.book}>
        <div className={s.albumPage}>
          <header className={s.header}>
            <h1>{shared?'丁康的作品':'技术作品集'}</h1>
            <ProjectJump work={work} disabled={disabled}/>
            <button type="button" aria-label="分享作品集" onClick={onShare}><Send size={17} aria-hidden="true"/><span>分享作品集</span></button>
          </header>
          <div className={s.photos} role="group" aria-label="选择作品">
            {works.map((item,index)=><button key={item.id} type="button" data-work={item.id}
              aria-pressed={item.id===work.id} aria-label={item.name} disabled={disabled}
              onClick={()=>{if (item.id!==work.id) onSelect(item.id);}}
              onKeyDown={event=>turn(event,index)}>
              <span className={s.poster} aria-hidden="true" style={{backgroundImage:'url("'+item.poster+'")'}}/>
              <span className={s.label}>{item.short}</span>
              {item.id===work.id&&<SelectionSeal/>}
            </button>)}
          </div>
          <Shoreline/>
        </div>

        <div className={s.spine} aria-hidden="true">
          {Array.from({length:8},(_,i)=><i key={i}/>)}
        </div>

        <article className={s.workPage}>
          <div className={s.headline} aria-live="polite" aria-atomic="true">
            {work.id!=='hometown'&&<p>{work.name}</p>}
            <h2>{work.title}</h2>
          </div>
          <div className={s.mount}>
            {preview}
            {motion&&<span className={s.turn} key={work.id} aria-hidden="true"/>}
          </div>
          {!activity?<p className={s.result}>{work.result}</p>:activity.kind==='ride'
            ? <button type="button" data-enter="ride" className={s.ticket} disabled={disabled} onClick={activity.start}>
              <span className={s.stamp}/>
              <span className={s.distance}><Bike size={23}/>5.32 公里</span>
              <strong>骑车赶集</strong>
            </button>
            : <div className={s.strip}><ScoreButtons activity={activity} disabled={disabled}/></div>}
          <div className={s.actions}>
            <button type="button" onClick={onOpen} disabled={disabled}>{work.action}<ArrowUpRight size={19} aria-hidden="true"/></button>
            <button type="button" onClick={onBrief}><FileText size={17} aria-hidden="true"/>产品方案</button>
          </div>
        </article>
      </div>
    </div>
  </section>;
}
