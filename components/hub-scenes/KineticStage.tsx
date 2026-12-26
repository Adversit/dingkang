'use client';

import {
  ArrowUpRight, Box, CalendarDays, ChevronLeft, ChevronRight, FolderOpen,
  Gamepad2, Layers3, LayoutGrid, Orbit,
} from 'lucide-react';
import {useCallback, useEffect, useRef, useState, type CSSProperties} from 'react';
import {moduleById} from '@/lib/hub/catalog';
import {
  deskTools, readDeskView, saveDeskView, type DeskTool, type DeskView,
} from '@/lib/hub/kinetic-workstation';
import {useHydrated} from '../use-hydrated';
import {KineticIcon} from './KineticIcons';
import type {DeskControls} from './KineticScene';
import type {HubStageProps} from './types';
import '../../app/themes/kinetic.css';

const links = [
  {section:'personal', text:'查看日程', Icon:CalendarDays},
  {section:'portfolio', text:'探索项目', Icon:Layers3},
  {section:'play', text:'试玩游戏', Icon:Gamepad2},
];

type DeskProps = Pick<HubStageProps,'motion'|'onLaunch'|'onSection'|'disabled'> & {
  view: DeskView;
  onFallback():void;
};

function Station({view, motion, disabled, onLaunch, onSection, onFallback}:DeskProps) {
  const ready=useHydrated();
  const surface=useRef<HTMLDivElement>(null);
  const controls=useRef<DeskControls | null>(null);
  const moving=useRef(motion);
  useEffect(()=>{
    moving.current=motion;
    controls.current?.setMotion(motion);
  },[motion]);

  useEffect(()=>{
    const stage=surface.current;
    if(!ready||view!=='3d'||!stage)return;
    let closed=false;
    void import('./KineticScene').then(({mountKinetic})=>{
      if(!closed)controls.current=mountKinetic(stage,moving.current,onFallback);
    }).catch(()=>{if(!closed)onFallback();});
    return ()=>{
      closed=true;
      controls.current?.dispose();
      controls.current=null;
    };
  },[view,onFallback,ready]);

  function launch(id:DeskTool) {
    if(id==='music-box')return onSection(id);
    const item=moduleById(id);
    if(item&&!item.archived)onLaunch(item);
  }

  return <div className="orbit-station" data-view={view}>
    <div ref={surface} role="group" className="orbit-universe" aria-label="工作站快捷工具">
      <button type="button" className="orbit-clock" aria-label="打开今日日程" disabled={disabled}
        onClick={()=>onSection('personal')}><CalendarDays/><span>今日日程</span></button>
      {deskTools.map(({id,name,color,action})=>
        <button type="button" key={id} data-tool={id} style={{'--tool-ink':color} as CSSProperties}
          aria-label={name+' · '+action} disabled={disabled} onClick={()=>launch(id)}>
          <KineticIcon tool={id}/>
          <span>{name}</span><small>{action}</small>
        </button>)}
    </div>
    {view==='3d'&&<div className="orbit-grip" role="group" aria-label="转动轨道">
      <button type="button" disabled={disabled} aria-label="向左转动轨道" onClick={()=>controls.current?.turn(-1)}><ChevronLeft/></button>
      <span>左右拖转，点选打开</span>
      <button type="button" disabled={disabled} aria-label="向右转动轨道" onClick={()=>controls.current?.turn(1)}><ChevronRight/></button>
    </div>}
  </div>;
}

export default function KineticStage({title,section,search,motion,searchBox,recentModules,disabled,onLaunch,onSection}:HubStageProps) {
  const home=section==='all';
  const recent=recentModules[0];
  const query=search.trim();
  const showLinks=home&&!query;
  const hydrated=useHydrated();
  const [choice,setChoice]=useState<DeskView>();
  const [notice,setNotice]=useState('');
  const view=choice??(hydrated?readDeskView():'3d');
  const fallback=useCallback(()=>{
    setChoice('2d');
    setNotice('3D 暂时不可用，已切换至 2D。点 3D 可重试。');
  },[]);

  function changeView(next:DeskView) {
    setChoice(next);
    setNotice(saveDeskView(next)?'':'浏览器未允许保存，本次切换仍然有效。');
  }

  return <div className={'hub-launchpad-head orbit-stage'+(home?' orbit-home':'')+(query?' orbit-query':'')}>
    <div className="orbit-field">
      <div className="orbit-copy">
        <div className="orbit-heading">
          <h1>{home?'灵感轨道':title}</h1>
          {showLinks&&<div className="orbit-selector" role="group" aria-label="工作站视图">
            <button type="button" aria-pressed={view==='2d'} onClick={()=>changeView('2d')}><LayoutGrid size={18}/>2D</button>
            <button type="button" aria-pressed={view==='3d'} onClick={()=>changeView('3d')}><Box size={18}/>3D</button>
          </div>}
        </div>
        {searchBox}
        {showLinks&&<div className="orbit-actions">
          <button type="button" disabled={disabled} onClick={()=>recent?onLaunch(recent):onSection('bloom')}>
            <Orbit size={20}/><span>{recent?'继续 · '+recent.name:'体验光蝶星云'}</span>
          </button>
          <button type="button" disabled={disabled} onClick={()=>onSection('data')}><FolderOpen size={20}/>我的数据</button>
        </div>}
        {showLinks&&notice&&<p className="orbit-notice" role="status">{notice}</p>}
      </div>
      {showLinks?<Station view={view} motion={motion} disabled={disabled} onSection={onSection} onLaunch={onLaunch} onFallback={fallback}/>
        :!query&&<div className="orbit-sculpture" aria-hidden="true">
          <div className="orbit-still"><i/><i/><i/><i/></div>
        </div>}
    </div>
    {showLinks&&<nav className="orbit-links" aria-label="轨道入口">
      {links.map(({section:id,text,Icon})=><button key={id} type="button" disabled={disabled} onClick={()=>onSection(id)}>
        <i><Icon size={24} strokeWidth={1.8}/></i>{text}<ArrowUpRight size={20}/>
      </button>)}
    </nav>}
  </div>;
}
