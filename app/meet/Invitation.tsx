'use client';

import {useEffect,useLayoutEffect,useMemo,useRef,useState,useSyncExternalStore} from 'react';
import {ArrowUpRight,CalendarPlus,Check,Clock3,Copy,Download,Globe2,RefreshCw} from 'lucide-react';
import {deviceWindow,meetingReply,meetingStart,readMeeting} from '@/lib/hub/meeting-card';
import {downloadMeeting} from '@/lib/hub/calendar-download';
import type {MeetingSlot} from '@/lib/hub/calendar-openings';
import River from './River';
import s from './invitation.module.css';

const subscribe=(change:()=>void)=>{
  window.addEventListener('hashchange',change);
  return ()=>window.removeEventListener('hashchange',change);
};
const snapshot=()=>location.hash;
const beforeLoad=()=>null;
const alternate='这些时间我都不方便，我们再找个时间好吗？';
const label=(date:string)=>Number(date.slice(5,7))+'月'+Number(date.slice(8))+'日';
const day=(date:string)=>'周'+'日一二三四五六'[new Date(date).getUTCDay()];
const schedule='/?space=personal#workspace-calendar';

function selectMessage(input:HTMLTextAreaElement|null) {
  input?.focus();
  input?.select();
}

function Actions({slot,expire}:{slot:MeetingSlot|null;expire:(now:number)=>void}) {
  const [feedback,setFeedback]=useState<'copied'|'manual'>();
  const message=slot?meetingReply(slot):alternate;
  function stale() {
    const now=Date.now();
    if (!slot||meetingStart(slot)>now) return false;
    expire(now);
    return true;
  }
  async function copy() {
    if (stale()) return;
    try {
      await navigator.clipboard.writeText(message);
      setFeedback('copied');
    } catch {
      setFeedback('manual');
    }
  }
  return <div className={s.actions}>
    <div className={s.buttons}>
      <button type="button" className={s.primary} onClick={copy}>
        {feedback==='copied'?<><Check/>再复制一次</>:<><Copy/>{slot?'复制回复':'复制另约回复'}</>}
      </button>
      {slot&&<button type="button" onClick={()=>{if(!stale()) downloadMeeting(slot);}}><Download/>下载日历</button>}
    </div>
    <p role="status" className={s.hint}>
      {feedback==='manual'?'请手动复制下方回复，发给对方。':feedback==='copied'?'已复制，请回到聊天粘贴并发给对方。':'回复需手动发送，选时间不会自动预约。'}
    </p>
    {feedback==='manual'&&<textarea aria-label="回复内容" ref={selectMessage} readOnly rows={3} value={message}/>}
  </div>;
}

function Choose({slots}:{slots:MeetingSlot[]}) {
  const [now,setNow]=useState(Date.now);
  const choices=useMemo(()=>slots.map(slot=>({
    slot,when:meetingStart(slot),local:deviceWindow(slot),
  })),[slots]);
  const first=choices.findIndex(c=>c.when>now);
  const [selected,setSelected]=useState(first);
  const list=useRef<HTMLDivElement>(null);
  useLayoutEffect(()=>{
    const box=list.current!;
    const picked=box.querySelector<HTMLInputElement>('input:checked')?.closest('label');
    if (picked && picked.offsetTop+picked.offsetHeight>box.clientHeight) box.scrollTop=picked.offsetTop-4;
  },[]);
  const expired=selected!==-1 && choices[selected].when<=now;
  const active=first<0?-1:expired?null:selected;
  const slot=active===null||active===-1?null:slots[active];
  const next=choices[first]?.when;
  useEffect(()=>{
    if (next===undefined) return;
    const tick=()=>setNow(Date.now());
    const timer=window.setTimeout(tick,Math.min(next-Date.now(),2_147_000_000));
    document.addEventListener('visibilitychange',tick);
    window.addEventListener('pageshow',tick);
    return ()=>{
      clearTimeout(timer);
      document.removeEventListener('visibilitychange',tick);
      window.removeEventListener('pageshow',tick);
    };
  },[next,now]);

  const local=choices.some(choice=>choice.local);
  const duration=(Date.parse(slots[0].date+'T'+slots[0].end+':00+08:00')-choices[0].when)/60000;
  return <>
    <River slot={slot} title={first<0?'时间已过':active===-1?'另约时间':'会面邀请'}/>
    <section className={s.panel} aria-labelledby="choose-time">
      <div className={s.intro}>
        <h1 id="choose-time">{first<0?'再约个时间吧':slots.length===1?'这个时间方便吗？':'哪段时间方便？'}</h1>
        <p><Clock3/>北京时间 <i/> {duration} 分钟{slots.length>3&&' · 共 '+slots.length+' 段'}</p>
        {local&&<p><Globe2/>小字为设备当地时间</p>}
      </div>
      <div className={s.options} role="radiogroup" aria-labelledby="choose-time">
        <div className={s.list} ref={list}>
          {choices.map(({slot:item,when,local},index)=>{
            const past=when<=now;
            return <label key={when} className={s.choice}>
              <input type="radio" name="time" checked={index===active} disabled={past}
                onChange={()=>setSelected(index)}/>
              <span className={s.radio}><Check/></span>
              <span className={s.time}>
                <span><b>{label(item.date)}</b> {day(item.date)}<strong>{item.start}–{item.end}</strong></span>
                {local&&<small>当地 {local}</small>}
              </span>
              {past&&<small className={s.past}>已过</small>}
            </label>;
          })}
        </div>
        {first>=0&&<label className={s.another}>
          <input type="radio" name="time" checked={active===-1} onChange={()=>setSelected(-1)}/>
          <span className={s.radio}><Check/></span>都不方便，另约时间
        </label>}
      </div>
      {active===null?<p role="alert" className={s.issue}>刚选的时间已过，请重新选择。</p>:
        <Actions key={active} slot={slot} expire={setNow}/>}
    </section>
  </>;
}

export default function Invitation() {
  const hash=useSyncExternalStore(subscribe,snapshot,beforeLoad);
  const slots=useMemo(()=>hash?readMeeting(hash):null,[hash]);
  return <main className={s.page}>
    <div className={s.frame}>
      <div className={s.sheet}>
        {slots?<Choose key={hash} slots={slots}/>:<>
          <River slot={null} title="会面邀请"/>
          <section className={s.panel}>
            {hash===null?<p role="status">正在打开邀请…</p>:<>
              <h1>邀请链接不完整</h1>
              <p className={s.issue}>请从聊天中复制完整链接，包含 # 后的时间。也可以请对方重新发一张邀请卡。</p>
              <button type="button" className={s.retry} onClick={()=>location.reload()}><RefreshCw/>重新打开</button>
            </>}
          </section>
        </>}
      </div>
      <a href={schedule} rel="noreferrer"><CalendarPlus/>用我的日历发起邀请<ArrowUpRight/></a>
    </div>
  </main>;
}
