import {useState,type CSSProperties} from 'react';
import {ArrowUpRight,BookOpen,Hammer,House,Map} from 'lucide-react';
import {modules} from '@/lib/hub/catalog';
import {cozyRoomArt} from '@/lib/hub/cozy-room-art';
import type {HubStageProps} from './types';
import '../../app/themes/cozy.css';

const playPicks=['starfall-creature-isles','pocket-arcade-ten','mistbound-letters'];

type RoomsProps=Pick<HubStageProps,'onLaunch'|'disabled'>&{games?:boolean};

export function CozyRoomFinder({games=false,disabled,onLaunch}:RoomsProps){
  const [opened,setOpened]=useState(false);
  const [workshop,setWorkshop]=useState(false);
  const category=games?'games':workshop?'product':'research';
  const art=cozyRoomArt[category];
  return <details className="cozy-finder" onToggle={event=>setOpened(event.currentTarget.open)}>
    <summary><Map size={17}/>{games?'游戏室地图':'按房间找工具'}</summary>
    {opened&&<div className="cozy-finder-page">
      {!games&&<div className="cozy-bookmarks" role="group" aria-label="选择作品房间">
        <button type="button" aria-pressed={!workshop} disabled={disabled} onClick={()=>setWorkshop(false)}><BookOpen size={17}/>研习书屋</button>
        <button type="button" aria-pressed={workshop} disabled={disabled} onClick={()=>setWorkshop(true)}><Hammer size={17}/>造物工坊</button>
      </div>}
    <div key={category} className="cozy-picture" data-art={category}>
      <div className="cozy-painting" style={{backgroundImage:`url("${art.src}")`}}>
        {art.lights.map(([x,y,r],index)=><i aria-hidden="true" key={index} style={{left:`${100*x}%`,top:`${100*y}%`,width:`${r*430}%`,animationDelay:`-${index*.85}s`}}/>)}
      </div>
      {modules.filter(entry=>entry.category===category&&!entry.archived&&(category!=='games'||playPicks.includes(entry.id))).map((entry,index)=>{
        const spot=art.hotspots[entry.id];
        const [x,y]=spot.polygon.reduce(([a,b],[u,v])=>[a+u,b+v],[0,0]).map(v=>v/spot.polygon.length*100);
        return <button type="button" key={entry.id} title={spot.label} disabled={disabled} onClick={()=>onLaunch(entry)}
          data-number={index+1} style={{'--x':`${x}%`,'--y':y} as CSSProperties} aria-label={`打开${entry.name}`}>
          <span aria-hidden="true">{index+1}</span>{entry.name}<ArrowUpRight size={14}/>
        </button>;
      })}
    </div>
    </div>}
  </details>;
}

export default function CozyStage({title,section,searchBox,search,recentModules,disabled,onLaunch,onSection}:HubStageProps) {
  if(section==='play')return <div className="cozy-play">
    <div><h1>{title}</h1>{!search.trim()&&<CozyRoomFinder games disabled={disabled} onLaunch={onLaunch}/>}</div>
    {searchBox}
  </div>;
  return <div className="hub-launchpad-head cozy-book">
    <div className="hub-launchpad-intro">
      {section!=='all'&&<button type="button" className="cozy-return" disabled={disabled} onClick={()=>onSection('all')}>
        <House size={17}/>回到小镇
      </button>}
      <h1>{title}</h1>
      {searchBox}
      {!search.trim() && recentModules.length>0 && <div className="hub-resume-chips"><span>最近</span>{recentModules.map(module=>
        <button key={module.id} disabled={disabled} onClick={()=>onLaunch(module)}>{module.name}</button>)}</div>}
    </div>
  </div>;
}
