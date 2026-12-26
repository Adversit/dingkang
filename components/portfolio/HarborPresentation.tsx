'use client';

import {ArrowUpRight, Check, FileText, Play, Share2} from 'lucide-react';
import ProjectJump from './ProjectJump';
import ScoreButtons from './PaperScore';
import type {KeyboardEvent} from 'react';
import HarborLights from '../hub-scenes/HarborLights';
import type {PresentationProps} from './types';
import s from './HarborPresentation.module.css';

export default function HarborPresentation({
  work, works, shared, motion, disabled, preview, activity, onSelect, onOpen, onBrief, onShare,
}: PresentationProps) {
  const selected = works.findIndex(item => item.id === work.id);

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (event.metaKey || event.ctrlKey || event.altKey || disabled) return;
    const last = works.length - 1;
    let next;
    switch (event.key) {
      case 'ArrowLeft': next = index === 0 ? last : index - 1; break;
      case 'ArrowRight': next = index === last ? 0 : index + 1; break;
      case 'Home': next = 0; break;
      case 'End': next = last; break;
      default: return;
    }
    event.preventDefault();
    const item = works[next];
    event.currentTarget.parentElement?.querySelector<HTMLButtonElement>(`[data-work="${item.id}"]`)?.focus({preventScroll:true});
    if (next !== selected) onSelect(item.id);
  }

  return <section className={s.gallery} data-motion={motion ? 'on' : 'off'}>
    <div className={s.harbor+' harbor-stage'}>
      <div className={s.view} aria-hidden="true">
        <div className={s.water}>{motion && <HarborLights/>}</div>
      </div>
      <header className={s.header}>
        <h1>{shared ? '丁康的作品' : '技术作品集'}</h1>
        <ProjectJump work={work} disabled={disabled}/>
        <button className={s.share} type="button" aria-label="分享作品集" onClick={onShare}><Share2 size={18}/><span>分享作品集</span></button>
      </header>

      <div className={s.projection}>
        <div className={s.description} aria-live="polite" aria-atomic="true">
          {work.id!=='hometown'&&<p className={s.name}>{work.name}</p>}
          <h2>{work.title}</h2>
          {!activity?<p className={s.result}>{work.result}</p>:<div className={s.trailer}>
            {activity.kind==='ride'
              ? <button type="button" data-enter="ride" disabled={disabled} onClick={activity.start}>
                  <span className={s.still}/><Play size={17} fill="currentColor"/>骑车赶集<small>5.32 公里</small>
                </button>
              : <ScoreButtons activity={activity} disabled={disabled}/>}
          </div>}
        </div>
        <div className={s.screen}>
          <div className={s.preview}>{preview}</div>
          {motion && <span key={work.id} className={s.exposure} aria-hidden="true"/>}
        </div>
        <div className={s.actions}>
          <button type="button" className={s.open} disabled={disabled} onClick={onOpen}>
            {work.action}<ArrowUpRight size={19}/>
          </button>
          <button type="button" className={s.brief} onClick={onBrief}><FileText size={18}/>产品方案</button>
        </div>
      </div>
    </div>

    <div className={s.reel}>
      <div className={s.frames} role="group" aria-label="选择作品">
        {works.map((item, index) => <button
          key={item.id}
          data-work={item.id}
          type="button"
          disabled={disabled}
          aria-pressed={index === selected}
          aria-label={item.name}
          onClick={() => {if (item.id !== work.id) onSelect(item.id);}}
          onKeyDown={event => navigate(event,index)}
        >
          <span className={s.image} aria-hidden="true" style={{backgroundImage:`url("${item.poster}")`}}/>
          <span className={s.caption}>{item.short}</span>
          {index === selected && <Check className={s.current} aria-hidden="true" size={18} strokeWidth={3}/>}
        </button>)}
        <span className={s.gate} aria-hidden="true"
          style={{width:100/works.length+'%',transform:`translateX(${selected*100}%)`}}/>
      </div>
    </div>
  </section>;
}
