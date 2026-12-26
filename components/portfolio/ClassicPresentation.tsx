'use client';

import {ArrowUpRight, Bike, Check, CircleArrowDown, FileText, Share2} from 'lucide-react';
import ProjectJump from './ProjectJump';
import ScoreButtons from './PaperScore';
import type {PresentationProps} from './types';
import s from './ClassicPresentation.module.css';

export default function ClassicPresentation({work,works,preview,activity,shared,disabled,onSelect,onOpen,onShare,onBrief}:PresentationProps){
  return <section className={s.desk}>
    <header className={s.heading}>
      <h1>{shared?'丁康的作品':'技术作品集'}</h1>
      <ProjectJump work={work} disabled={disabled}/>
      <button type="button" className={s.share} aria-label="分享作品集" onClick={onShare}><Share2 size={17}/><span>分享作品集</span></button>
    </header>
    <div className={s.sheet}>
      <div role="group" aria-label="选择作品" className={s.index}>
        {works.map(item=><button type="button" key={item.id} className={s.entry} disabled={disabled}
          data-work={item.id} aria-pressed={work===item} aria-label={item.name} onClick={()=>onSelect(item.id)}>
          <span className={s.poster} aria-hidden="true" style={{backgroundImage:'url('+item.poster+')'}}/>
          <span className={s.name}>{item.short}</span>
          <span className={s.what}>{item.id==='hometown'?item.result:item.title}</span>
          {work===item&&<Check className={s.check} size={17}/>}
        </button>)}
      </div>
      <div className={s.piece}>{preview}</div>
      <div className={s.caption} data-live={activity?.kind}>
        <div aria-live="polite">
          <h2>{work.id==='hometown'?work.title:work.name}</h2>
          {!activity&&<p><CircleArrowDown size={18}/>{work.result}</p>}
        </div>
        {activity&&<div className={s.tools}>
          {activity.kind==='ride'
            ? <button type="button" data-enter="ride" disabled={disabled} onClick={activity.start}>
                <span className={s.photo}/><Bike size={21}/>骑车赶集<small>5.32 公里</small>
              </button>
            : <ScoreButtons activity={activity} disabled={disabled}/>}
        </div>}
        <div className={s.actions}>
          <button type="button" className={s.primary} onClick={onOpen} disabled={disabled}>{work.action}<ArrowUpRight size={18}/></button>
          <button type="button" onClick={onBrief}><FileText size={17}/>产品方案</button>
        </div>
      </div>
    </div>
  </section>;
}
