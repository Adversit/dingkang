'use client';

import {ArrowUpRight, CalendarDays, FolderOpen, Gamepad2, Layers3, Orbit} from 'lucide-react';
import {useEffect, useRef} from 'react';
import type {HubStageProps} from './types';
import '../../app/themes/kinetic.css';

const links = [
  {section:'personal', text:'查看日程', Icon:CalendarDays},
  {section:'portfolio', text:'探索项目', Icon:Layers3},
  {section:'play', text:'试玩游戏', Icon:Gamepad2},
];

function Sculpture({motion}: {motion:boolean}) {
  const host=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const element=host.current;
    if (!element || !motion) return;
    let disposed=false, release:(()=>void)|undefined;
    void import('./kinetic-orbit').then(({mountOrbit})=>{
      if(!disposed) release=mountOrbit(element);
    }).catch(()=>{element.dataset.orbit='still';});
    return ()=>{disposed=true;release?.();};
  },[motion]);
  return <div className="orbit-sculpture" ref={host} aria-hidden="true">
    <div className="orbit-still"><i/><i/><i/><i/></div>
  </div>;
}

export default function KineticStage({title,section,search,motion,searchBox,recentModules,disabled,onLaunch,onSection}:HubStageProps) {
  const home=section==='all';
  const recent=recentModules[0];
  return <div className={'hub-launchpad-head orbit-stage'+(home?' orbit-home':'')+(search.trim()?' orbit-query':'')}>
    <div className="orbit-field">
      <div className="orbit-copy">
        <h1>{home?'灵感轨道':title}</h1>
        {searchBox}
        {!search.trim()&&home&&<div className="orbit-actions">
          <button type="button" disabled={disabled} onClick={()=>recent?onLaunch(recent):onSection('tide')}>
            <Orbit size={20}/>{recent?'继续 · '+recent.name:'进入潮汐剧场'}
          </button>
          <button type="button" disabled={disabled} onClick={()=>onSection('data')}><FolderOpen size={20}/>我的数据</button>
        </div>}
      </div>
      <Sculpture motion={motion}/>
    </div>
    {!search.trim()&&home&&<nav className="orbit-links" aria-label="轨道入口">
      {links.map(({section:id,text,Icon})=><button key={id} type="button" disabled={disabled} onClick={()=>onSection(id)}>
        <i><Icon size={24} strokeWidth={1.8}/></i>{text}<ArrowUpRight size={20}/>
      </button>)}
    </nav>}
  </div>;
}
