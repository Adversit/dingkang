'use client';

import {useEffect, useRef, useState, type PointerEvent} from 'react';
import {ArrowRight, ArrowUpRight, Check, CircleAlert, Moon, Music2, RefreshCw, Repeat2, Sun, VolumeX} from 'lucide-react';
import {encodeLens, films, presets, type Lens} from '@/lib/astra/instrument';
import {Chimes} from '@/lib/astra/music';
import {illuminate, paintLens} from '@/lib/astra/optics';
import {getDayItems, upsertWorkPlan} from '@/lib/hub/workspace-calendar';
import notes from '@/modules/zhizheng-research/lib/reading-notes.json';
import type {Work} from '@/lib/hub/portfolio';
import type {HubThemeId} from '@/lib/hub/theme';
import type {Trial} from './PreviewSession';
import {Takeaway} from './Takeaway';
import styles from './WorkPreview.module.css';

type Origin = {theme:HubThemeId; shared:boolean};
type SampleProps = Origin & {lens:Lens; motion:boolean; onTune:(lens:Lens)=>void};
type Choices = {trial:Trial;update:(patch:Partial<Trial>)=>void};
type PadEvent = PointerEvent<HTMLButtonElement>;
type Finger = {id:number; x:number; y:number; start:number; playing:boolean};

const padHint = '轻点或横向拨动镜面试听';
const tapSlop = 10; // CSS pixels
const holdTime = 450; // milliseconds

function Instrument({lens,motion,onTune,theme,shared}:SampleProps) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const music=useRef<Chimes|null>(null);
  const [source,setSource]=useState<ReturnType<typeof illuminate>>();
  const [offline,setOffline]=useState(false);
  const [attempt,setAttempt]=useState(0);
  const [quiet,setQuiet]=useState(false);
  const pulse=lens===presets[0]?-1:Math.min(7,Math.floor(lens.x*.08));
  const finger=useRef<Finger|null>(null);
  const first=useRef(true);
  const previous=useRef({x:0,y:95});

  useEffect(()=>{
    const picture=new Image();
    let active=true;
    picture.fetchPriority='high';
    picture.src='/assets/astra/'+(lens.film===0?'1969.285-web.jpg':films[lens.film].image);
    void picture.decode().then(()=>{
      if(active)setSource(illuminate(picture,lens.film));
    }).catch(()=>{if(active)setOffline(true);});
    return ()=>{active=false;};
  },[lens.film,attempt]);

  useEffect(()=>{
    function silence(){
      finger.current=null;
      const sound=music.current;
      music.current=null;
      if(sound)void sound.close();
    }
    function suspend(){if(document.hidden)silence();}
    // A second finger may land outside the instrument when starting a pinch.
    function interrupt(event:globalThis.PointerEvent){
      if(event.pointerType==='touch' && !event.isPrimary)finger.current=null;
    }
    document.addEventListener('pointerdown',interrupt,true);
    document.addEventListener('visibilitychange',suspend);
    return ()=>{
      document.removeEventListener('pointerdown',interrupt,true);
      document.removeEventListener('visibilitychange',suspend);
      silence();
    };
  },[]);

  useEffect(()=>{
    if(!source||!canvas.current)return;
    const ctx=canvas.current.getContext('2d')!;
    const duration=motion?(first.current?1190:370):0;
    first.current=false;
    const start=performance.now(),from=previous.current;
    let frame=0;
    function advance(t:number) {
      const remain=duration?Math.max(0,1-(t-start)/duration)**3:0;
      const x=lens.x+(from.x-lens.x)*remain;
      const y=lens.y+(from.y-lens.y)*remain;
      previous.current={x,y};
      paintLens(ctx,source!,{...lens,x,y},pulse);
      if(remain&&!document.hidden)frame=requestAnimationFrame(advance);
    }
    advance(start);
    return ()=>cancelAnimationFrame(frame);
  },[source,lens,pulse,motion]);

  function pick(x:number,y:number) {
    const beat=Math.min(7,Math.floor(x*.08));
    const pitch=Math.round(7-y*.07);
    const notes=lens.notes.map((v,i)=>i===beat?pitch:v);
    onTune({...lens,x,y,notes});
    try {
      const chimes=music.current??=new Chimes();
      if(chimes.context.state==='suspended')void chimes.context.resume().catch(()=>setQuiet(true));
      chimes.play(pitch,lens.film,beat);
      setQuiet(false);
    } catch {setQuiet(true);}
  }
  function soundAt(event:PadEvent, moving=false) {
    const box=event.currentTarget.getBoundingClientRect();
    const axis=(n:number)=>Math.max(0,Math.min(100,Math.round(n*100)));
    const x=axis((event.clientX-box.left)/box.width),y=axis((event.clientY-box.top)/box.height);
    if(moving && Math.abs(lens.x-x)+Math.abs(lens.y-y)<5)return;
    pick(x,y);
  }
  function begin(event:PadEvent) {
    if(!event.isPrimary || event.button!==0)return;
    event.currentTarget.setPointerCapture(event.pointerId);
    if(event.pointerType!=='touch') {
      soundAt(event);
      return;
    }
    // Keep pan-y available. Starting a scroll must not edit the eight-beat recipe.
    finger.current={id:event.pointerId,x:event.clientX,y:event.clientY,start:event.timeStamp,playing:false};
  }
  function trace(event:PadEvent) {
    if(event.pointerType!=='touch') {
      if(event.isPrimary && event.currentTarget.hasPointerCapture(event.pointerId))soundAt(event,true);
      return;
    }
    const f=finger.current;
    if(!f || f.id!==event.pointerId)return;
    if(f.playing) {
      soundAt(event,true);
      return;
    }
    const dx=Math.abs(event.clientX-f.x),dy=Math.abs(event.clientY-f.y);
    if(Math.hypot(dx,dy)<tapSlop)return;
    if(event.timeStamp-f.start>=holdTime || dx<1.3*dy) {
      finger.current=null;
      return;
    }
    f.playing=true;
    soundAt(event);
  }
  function release(event:PadEvent) {
    const f=finger.current;
    if(!f || f.id!==event.pointerId)return;
    finger.current=null;
    if(!f.playing && event.timeStamp-f.start<holdTime &&
        Math.hypot(event.clientX-f.x,event.clientY-f.y)<tapSlop)soundAt(event);
  }
  function cancel(event:PadEvent) {
    if(finger.current?.id===event.pointerId)finger.current=null;
  }
  return <div className={styles.lens} data-quiet={quiet||undefined}>
    <button type="button" className={styles.glass} aria-label={padHint+'，方向键换音'}
      onPointerDown={begin} onPointerMove={trace} onPointerUp={release}
      onPointerCancel={cancel} onLostPointerCapture={cancel} onContextMenu={()=>{finger.current=null;}}
      onClick={event=>{if(event.detail===0)pick((lens.x+26)%101,(lens.y+37)%101);}}
      onKeyDown={event=>{
        if(!event.key.startsWith('Arrow'))return;
        event.preventDefault();
        const x=(lens.x+101+({ArrowRight:13,ArrowLeft:-13}[event.key]??0))%101;
        const y=(lens.y+101+({ArrowUp:-14,ArrowDown:14}[event.key]??0))%101;
        pick(x,y);
      }}>
      <canvas ref={canvas} width="720" height="720" aria-hidden="true" data-ready={Boolean(source)}/>
      <span className={styles.prompt}>{quiet?<VolumeX size={16}/>:<Music2 size={16}/>}
        {offline?'镜面暂未载入，仍可试音':quiet?'声音不可用，轻触重试':pulse<0?padHint:`第 ${pulse+1} 拍 · ${['C','D','E','G','A','C⁺','D⁺','E⁺'][lens.notes[pulse]]}`}</span>
    </button>
    {!offline&&<Takeaway result={{id:'astra',lens,source}}/>}
    {!offline&&<a className={styles.openWork} target="_blank" rel="noopener noreferrer"
      href={'/?'+new URLSearchParams({space:'play',demo:'porcelain',lens:encodeLens(lens),style:theme,via:shared?'show':'portfolio'})} aria-label="用这段旋律做音乐瓷，在新窗口打开">
      做音乐瓷<ArrowUpRight size={17}/>
    </a>}
    {offline&&<button className={styles.retry} type="button" onClick={()=>{
      setOffline(false);
      setAttempt(n=>n+1);
      canvas.current?.parentElement?.focus();
    }}><RefreshCw size={16}/>重新载入镜面</button>}
  </div>;
}

function Village({theme,shared,trial:{night},update}:Origin&Choices){
  return <>
    <button className={styles.village} onClick={()=>update({night:!night})} type="button" aria-label="村庄夜景" aria-pressed={night}>
      <img src="/assets/portfolio/hometown-day.webp" alt="蓝印花作坊前的西李庄村门楼"/>
      <img src="/assets/portfolio/hometown-night.webp" alt="" aria-hidden="true" style={{opacity:night?1:0}}/>
      <span className={styles.prompt}>{night?<Sun size={17}/>:<Moon size={17}/>}{night?'回到白天':'点亮村里的灯'}</span>
    </button>
    <Takeaway result={{id:'hometown',night}}/>
    <a className={styles.compare} href="/apps/xilizhuang-koutou/compare.html" target="_blank"
      rel="noopener noreferrer" aria-label="对照村镇沙盘，在新窗口打开">村镇沙盘<ArrowUpRight size={16}/></a>
    <a className={styles.openWork} target="_blank" rel="noopener noreferrer"
      href={'/?'+new URLSearchParams({app:'xilizhuang-koutou',map:'route',space:'portfolio',work:'hometown',style:theme,...(shared?{view:'show'}:{})})} aria-label="飞览西李庄村到口头镇，在新窗口打开">
      飞览路线<ArrowUpRight size={17}/>
    </a>
  </>;
}

function Evidence({trial:{record},update}:Choices){
  const item=notes[record];
  const [start,end]=item.quote.split(item.selector);
  return <div className={styles.evidence}>
    <div className={styles.document}>
      <h3>{item.title}</h3>
      <blockquote>{start}<mark>{item.selector}</mark>{end}</blockquote>
      <div className={styles.reference}>
        <a rel="noreferrer" target="_blank" href={'/assets/zhizheng-research/'+item.file+'#page=2'}>原文第 2 页<ArrowUpRight size={16}/></a>
        <button onClick={()=>update({record:(record+1)%notes.length})}><Repeat2 size={17}/>换一段</button>
        <Takeaway result={{id:'research',record,notes}}/>
      </div>
    </div>
  </div>;
}

const plan={id:'sample',title:'展品试音',note:'',status:'todo' as const,date:'2026-12-31'};
const sample=upsertWorkPlan({},plan,'2026-12-19T00:00:00Z');
const moved=upsertWorkPlan(sample.months,{...plan,sourceDate:plan.date,date:'2027-01-01'},'2026-12-19T00:01:00Z');

function counts(months:typeof moved.months) {
  return [getDayItems(months,plan.date).plans.length,getDayItems(months,moved.plan.date).plans.length] as const;
}
export const trace={title:plan.title,from:plan.date,to:moved.plan.date,start:counts(sample.months),
  missed:counts({...moved.months,'2027-01':{plans:[],records:[]}}),fixed:counts(moved.months)};

function Trace({trial:{complete},update}:Choices){
  const [before,after]=complete?trace.fixed:trace.missed;
  return <div className={styles.trace} data-complete={Boolean(after)}>
    <h3>把「{plan.title}」挪到明天</h3>
    <div className={styles.steps}>
      <div>12 月 31 日<strong>{before} 项</strong></div>
      <ArrowRight aria-hidden="true" size={24}/>
      <div>1 月 1 日<strong>{after} 项</strong></div>
    </div>
    <p role="status">{after?<Check size={18}/>:<CircleAlert size={18}/>}{after?'两个列表已同步，找到 1 项':'漏掉一月的写入，日程消失了'}</p>
    <div className={styles.traceActions}>
      <button onClick={()=>update({complete:!complete})}>{complete?'模拟漏写':'补上目标月份'}</button>
      <Takeaway result={{id:'agent',complete,trace}}/>
    </div>
  </div>;
}

export default function WorkPreview({work,trial,update,...instrument}:SampleProps&Choices&{work:Work}) {
  return <div className={styles.preview} data-work-preview={work.id}>
    {work.id==='astra'?<Instrument {...instrument}/>
      :work.id==='hometown'?<Village trial={trial} update={update} theme={instrument.theme} shared={instrument.shared}/>
      :work.id==='research'?<Evidence trial={trial} update={update}/>
      :<Trace trial={trial} update={update}/>}
  </div>;
}
