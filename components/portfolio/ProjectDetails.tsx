'use client';

import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Box,Compass,Gift,Play,Square,ArrowUp,ArrowRight,Check,TriangleAlert} from 'lucide-react';
import {Chimes} from '@/lib/astra/music';
import {presets,type Lens} from '@/lib/astra/instrument';
import type {Work} from '@/lib/hub/portfolio';
import type {HubThemeId} from '@/lib/hub/theme';
import notes from '@/modules/zhizheng-research/lib/reading-notes.json';
import {samplePath} from '../motion-studio/sample-contract';
import {usePreviewSession} from './PreviewSession';
import {trace} from './WorkPreview';
import {roadProfile} from './road-profile';
import s from './ProjectDetails.module.css';

const pitchNames=['C','D','E','G','A','C⁺','D⁺','E⁺'];

function Strip({lens,onTune}:{lens:Lens;onTune:(lens:Lens)=>void}){
  const [beat,setBeat]=useState<number>();
  const [silent,setSilent]=useState(false);
  const audio=useRef<Chimes|null>(null);
  const timer=useRef<number|undefined>(undefined);
  function stop(){
    window.clearTimeout(timer.current);
    if(audio.current)void audio.current.close();
    audio.current=null;
    setBeat(undefined);
  }
  useEffect(()=>{
    function hide(){if(document.hidden)stop();}
    document.addEventListener('visibilitychange',hide);
    return ()=>{document.removeEventListener('visibilitychange',hide);stop();};
  },[lens]);
  async function listen(){
    if(audio.current){stop();return;}
    try{
      const sound=audio.current=new Chimes();
      if(sound.context.state==='suspended')await sound.context.resume();
      if(audio.current!==sound)return;
      setSilent(false);
      function strike(i:number){
        if(audio.current!==sound)return;
        if(i===lens.notes.length){stop();return;}
        setBeat(i);
        sound.play(lens.notes[i],lens.film,i);
        timer.current=window.setTimeout(()=>strike(i+1),60000/lens.tempo);
      }
      strike(0);
    }catch{
      stop();
      setSilent(true);
    }
  }
  return <>
    <div className={s.line}><strong>拖动孔位改音</strong>
      <button type="button" onClick={listen}>{beat===undefined?<><Play size={16}/>试听八拍</>:<><Square size={15}/>停止试听</>}</button>
    </div>
    <div className={s.roll}>
      {lens.notes.map((pitch,i)=><label key={i} data-playing={beat===i}>
        <span>{i+1}</span>
        <input type="range" min={0} max={7} value={pitch} aria-label={`第 ${i+1} 拍音高`} aria-valuetext={pitchNames[pitch]}
          onChange={e=>{
            const value=e.currentTarget.valueAsNumber;
            onTune({...lens,x:Math.round((i+.5)*12.5),y:Math.round(100-value*100/7),
              notes:lens.notes.map((n,j)=>i===j?value:n)});
          }}/>
        <b>{pitchNames[pitch]}</b>
      </label>)}
    </div>
    {silent&&<p role="alert">无法播放声音，请检查浏览器的音频权限后重试。</p>}
  </>;
}

const data='/apps/xilizhuang-koutou/data/';
function RoadMap(){
  const [profile,setProfile]=useState<ReturnType<typeof roadProfile> | 'error'>();
  const [attempt,retry]=useState(0);
  const [index,select]=useState(0);
  useEffect(()=>{
    const task=new AbortController();
    void fetch(data+'roads.json',{signal:task.signal,credentials:'omit'}).then(async response=>{
      if(!response.ok)throw new Error('路网不可用');
      return roadProfile(await response.json());
    }).then(result=>{
      if(!task.signal.aborted)setProfile(result);
    }).catch(()=>{if(!task.signal.aborted)setProfile('error');});
    return ()=>task.abort();
  },[attempt]);
  if(!profile)return <p role="status">正在读取公开路网…</p>;
  if(profile==='error')return <div className={s.line}><span role="alert">路网图未载入</span>
    <button type="button" onClick={()=>{setProfile(undefined);retry(n=>n+1);}}>重试加载</button></div>;
  const stop=profile.stops[index];
  return <>
    <div className={s.line}>
      <strong>距起点 {stop.metres.toLocaleString('zh-CN')} 米</strong>
      <a href={'https://www.openstreetmap.org/node/'+stop.id} target="_blank" rel="noreferrer">节点 {stop.id}<ArrowUpRight size={16}/></a>
    </div>
    <div className={s.map}>
      <svg viewBox={profile.viewBox} role="img" aria-label="候选路线与周围道路，北向上">
        <path d={profile.streets} stroke="currentColor" strokeWidth="13" opacity=".35" fill="none"/>
        <polyline points={profile.points} stroke="currentColor" strokeWidth="36" fill="none" strokeLinejoin="round"/>
        <polyline points={profile.points} stroke="white" strokeWidth="9" fill="none" strokeDasharray="42 48"/>
        <circle cx={stop.x} cy={stop.y} r="172" fill="#ff8535" opacity=".35"/>
        <circle cx={stop.x} cy={stop.y} r="83" fill="#eb5714" stroke="white" strokeWidth="28"/>
      </svg>
      <span>北 ↑</span>
    </div>
    <input className={s.distance} type="range" min={0} max={profile.stops.length-1} value={index}
      aria-label="沿路线查看节点" aria-valuetext={`第 ${index+1} 个节点，距起点 ${stop.metres} 米`}
      onChange={e=>select(e.currentTarget.valueAsNumber)}/>
  </>;
}

function Review({record,next}:{record:number;next:()=>void}){
  const item=notes[record];
  return <>
    <div className={s.line}><strong>{item.section}</strong>
      <button type="button" onClick={next}>换一篇<ArrowRight size={16}/></button>
    </div>
    <blockquote>“{item.selector}”<a href={'/assets/zhizheng-research/'+item.file+'#page=2'} target="_blank" rel="noreferrer">核对第 2 页<ArrowUpRight size={16}/></a></blockquote>
    <p>{item.note}</p>
    <details key={record}><summary>哪些情况需要另行处理？</summary><p>{item.exception}</p></details>
  </>;
}

function Ledger({complete,toggle}:{complete:boolean;toggle:()=>void}){
  const result=complete?trace.fixed:trace.missed;
  const kept=result[0]+result[1]===1&&result[1]===1;
  return <>
    <div className={s.line}><strong>跨年改期 · 合成样例</strong>
      <button type="button" onClick={toggle}>{complete?'撤销写入':'写入一月'}</button>
    </div>
    <table><thead><tr><th>日期</th><th>改期前</th><th>预期</th><th>实际</th></tr></thead>
      <tbody>{[trace.from,trace.to].map((date,i)=><tr key={date}>
        <th>{date}</th><td>{trace.start[i]}</td><td>{trace.fixed[i]}</td><td><b>{result[i]}</b></td>
      </tr>)}</tbody>
    </table>
    <p className={s.outcome} role="status">{kept?<><Check size={20}/>目标日有 1 项，原日已清空。</>:<><TriangleAlert size={20}/>两天都为空，任务少了 1 项。</>}</p>
  </>;
}

export default function ProjectDetails({work,theme,disabled}:{work:Work;theme:HubThemeId;disabled:boolean}){
  const {trial,update}=usePreviewSession();
  return <section id="project-details" tabIndex={-1} className={s.details} data-skin={theme}
    aria-labelledby="project-skill" inert={disabled}>
    <div className={s.layout}>
      <div className={s.copy}>
        <h2 id="project-skill">{work.skill}</h2>
        {work.id==='hometown'&&<div className={s.destinations}>
          {work.maps.map(({url,label},i)=><a key={url} href={url} target="_blank" rel="noopener noreferrer">
            {i?<Compass size={19}/>:<Box size={19}/>}{label}<ArrowUpRight size={16}/>
          </a>)}
          <a href={samplePath} target="_blank" rel="noopener noreferrer">
            <Gift size={19}/>枣礼互动样册<ArrowUpRight size={16}/>
          </a>
        </div>}
        <p>{work.decision}</p>
        {work.id==='hometown'?<div className={s.sources}>
          <p>© OpenStreetMap contributors · ODbL 1.0<br/>河北路网 2026-12-01 · 推算路线，不能用于导航</p>
          <a href={data+'SOURCES.txt'} target="_blank" rel="noreferrer">数据来源与许可<ArrowUpRight size={16}/></a>
          <a href={data+'roads.json'} download>下载路网 JSON</a>
        </div>:<p className={s.proof}>{work.proof}</p>}
      </div>
      <div className={s.demo}>
        {work.id==='astra'?<Strip lens={trial.lens??presets[0]} onTune={lens=>update({lens})}/>
          :work.id==='hometown'?<RoadMap/>
          :work.id==='research'?<Review record={trial.record} next={()=>update({record:(trial.record+1)%notes.length})}/>
          :<Ledger complete={trial.complete} toggle={()=>update({complete:!trial.complete})}/>}
      </div>
      <button type="button" className={s.back} onClick={e=>{
        const gallery=e.currentTarget.closest('.work-gallery')!;
        gallery.querySelector<HTMLButtonElement>('[data-work][aria-pressed=true]')?.focus({preventScroll:true});
        gallery.scrollIntoView({block:'start'});
      }}><ArrowUp size={16}/>返回作品</button>
    </div>
  </section>;
}
