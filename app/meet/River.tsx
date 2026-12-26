import {useEffect,useRef} from 'react';
import type {MeetingSlot} from '@/lib/hub/calendar-openings';
import s from './invitation.module.css';

import MeetingLandscape from '@/components/MeetingLandscape';

export default function River({slot,title}:{slot:MeetingSlot|null;title:string}) {
  const root=useRef<HTMLDivElement>(null);
  const date=slot?new Date(slot.date):null;
  useEffect(()=>{
    const figure=root.current!;
    function pause(){figure.toggleAttribute('data-still',document.hidden);}
    pause();
    document.addEventListener('visibilitychange',pause);
    return ()=>document.removeEventListener('visibilitychange',pause);
  },[]);
  return <div ref={root} className={s.print}>
    <MeetingLandscape slot={slot}/>
    <div className={s.caption} aria-live="polite">
      {date&&slot?<><p>{slot.date.slice(0,4)} 年 {date.getUTCMonth()+1} 月 {date.getUTCDate()} 日 · 周{'日一二三四五六'[date.getUTCDay()]}</p>
        <strong>{slot.start}<span>—</span>{slot.end}</strong></>:<strong>{title}</strong>}
    </div>
  </div>;
}
