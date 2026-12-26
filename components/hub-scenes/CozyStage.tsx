import {useState,type CSSProperties} from 'react';
import {ArrowUpRight,BookOpen,Compass,Gamepad2,Hammer,House,Map} from 'lucide-react';
import {modules} from '@/lib/hub/catalog';
import {cozyRoomArt,cozyRoomTools} from '@/lib/hub/cozy-room-art';
import type {HubStageProps} from './types';
import '../../app/themes/cozy.css';

type RoomsProps=Pick<HubStageProps,'onLaunch'|'disabled'>&{games?:boolean};

export function CozyRoomFinder({games=false,disabled,onLaunch}:RoomsProps){
  const [opened,setOpened]=useState(false);
  const [secondPage,setSecondPage]=useState(false);
  const category=games?'games':secondPage?'product':'research';
  const art=cozyRoomArt[category];
  const tools=cozyRoomTools(category,modules).filter(({spot})=>!games||Boolean(spot.journey)===secondPage);
  return <details className="cozy-finder" onToggle={event=>setOpened(event.currentTarget.open)}>
    <summary><Map size={17}/>{games?'游戏室地图':'按房间找工具'}</summary>
    {opened&&<div className="cozy-finder-page">
      <div className="cozy-bookmarks" role="group" aria-label={games?'选择玩法':'选择作品房间'}>
        <button type="button" aria-pressed={!secondPage} disabled={disabled} onClick={()=>setSecondPage(false)}>
          {games?<><Gamepad2 size={18}/>短局游戏</>:<><BookOpen size={18}/>研习书屋</>}
        </button>
        <button type="button" aria-pressed={secondPage} disabled={disabled} onClick={()=>setSecondPage(true)}>
          {games?<><Compass size={18}/>漫游</>:<><Hammer size={18}/>造物工坊</>}
        </button>
      </div>
      <div key={category} className="cozy-picture" data-art={category} style={{'--count':tools.length} as CSSProperties}>
        <div className="cozy-painting" style={{backgroundImage:`url("${art.src}")`}}>
          {art.lights.map(([x,y,r],index)=><i aria-hidden="true" key={index} style={{left:`${100*x}%`,top:`${100*y}%`,width:`${r*430}%`,animationDelay:`-${index*.85}s`}}/>)}
        </div>
        {tools.map(({entry,number,spot,point:[x,y]})=>
          <button type="button" key={entry.id} title={spot.label} disabled={disabled} onClick={()=>onLaunch(entry)}
            data-number={number} style={{'--x':x,'--y':y} as CSSProperties} aria-label={`${spot.action}，打开${entry.name}`}>
            <span aria-hidden="true">{number}</span>
            <strong>{spot.action}<small>{entry.name}</small></strong>
            <ArrowUpRight size={17}/>
          </button>)}
      </div>
    </div>}
  </details>;
}

export default function CozyStage({title,section,searchBox,search,recentModules,disabled,onLaunch,onSection}:HubStageProps) {
  if(section==='play')return <div className="cozy-play">
    <h1>{title}</h1>
    {searchBox}
    {!search.trim()&&<CozyRoomFinder games disabled={disabled} onLaunch={onLaunch}/>}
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
