'use client';

import {ArrowUpRight, CalendarDays, FolderOpen, Gamepad2, Layers3, MoveHorizontal, Orbit} from 'lucide-react';
import {useEffect, useRef} from 'react';
import type {HubStageProps} from './types';
import '../../app/themes/kinetic.css';

const links = [
  {section:'personal', text:'查看日程', Icon:CalendarDays},
  {section:'portfolio', text:'探索项目', Icon:Layers3},
  {section:'play', text:'试玩游戏', Icon:Gamepad2},
];

function Sculpture({motion,highlight}: {motion:boolean;highlight:{current:number}}) {
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const element=host.current;
    if (!element || !motion) return;
    let disposed=false, release:(()=>void)|undefined;
    void import('./kinetic-orbit').then(({mountOrbit})=>{
      if(!disposed) release=mountOrbit(element,highlight);
    }).catch(()=>{if(!disposed)element.dataset.orbit='still';});
    return ()=>{disposed=true;release?.();};
  },[motion,highlight]);
  return <div className="orbit-sculpture" ref={host} aria-hidden="true">
    <div className="orbit-still"><i/><i/><i/><i/></div>
    <span className="orbit-grip"><MoveHorizontal size={18}/>拖动旋转</span>
  </div>;
}

export default function KineticStage({title,section,search,motion,searchBox,recentModules,disabled,onLaunch,onSection}:HubStageProps) {
  const home=section==='all';
  const recent=recentModules[0];
  const highlight=useRef(-1);
  const query=search.trim();
  const showLinks=home&&!query;
  useEffect(()=>{if(!showLinks)highlight.current=-1;},[showLinks]);
  return <div className={'hub-launchpad-head orbit-stage'+(home?' orbit-home':'')+(query?' orbit-query':'')}>
    <div className="orbit-field">
      <div className="orbit-copy">
        <h1>{home?'灵感轨道':title}</h1>
        {searchBox}
        {showLinks&&<div className="orbit-actions">
          <button type="button" disabled={disabled} onClick={()=>recent?onLaunch(recent):onSection('bloom')}>
            <Orbit size={20}/><span>{recent?'继续 · '+recent.name:'体验光蝶星云'}</span>
          </button>
          <button type="button" disabled={disabled} onClick={()=>onSection('data')}><FolderOpen size={20}/>我的数据</button>
        </div>}
      </div>
      <Sculpture motion={motion&&home} highlight={highlight}/>
    </div>
    {showLinks&&<nav className="orbit-links" aria-label="轨道入口">
      {links.map(({section:id,text,Icon},index)=><button key={id} type="button" disabled={disabled} onClick={()=>onSection(id)}
        onPointerEnter={()=>{highlight.current=index;}} onPointerLeave={()=>{highlight.current=-1;}}
        onFocus={()=>{highlight.current=index;}} onBlur={()=>{highlight.current=-1;}}>
        <i><Icon size={24} strokeWidth={1.8}/></i>{text}<ArrowUpRight size={20}/>
      </button>)}
    </nav>}
  </div>;
}
