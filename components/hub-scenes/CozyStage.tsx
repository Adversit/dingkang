import {ArrowUpRight, House} from 'lucide-react';
import {moduleById} from '@/lib/hub/catalog';
import {cozyRoomArt} from '@/lib/hub/cozy-room-art';
import type {HubStageProps} from './types';
import '../../app/themes/cozy.css';

const rooms = {
  personal: {art:cozyRoomArt.life, ids:['wandeng-evening']},
  portfolio: {art:cozyRoomArt.research, ids:['zhiliu-radar','zhizheng-research','agent-architecture-journey']},
  play: {art:cozyRoomArt.games, ids:['starfall-creature-isles','pocket-arcade-ten','mistbound-letters']},
};

export default function CozyStage({title,section,searchBox,search,recentModules,disabled,onLaunch,onSection}:HubStageProps) {
  const room=rooms[section as keyof typeof rooms];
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
    {room&&!search.trim()&&<div className="cozy-picture" style={{backgroundImage:`url("${room.art.src}")`}}>
      {room.ids.map(id=>{
        const entry=moduleById(id);
        const spot=room.art.hotspots[id];
        if(!entry || entry.archived || !spot)return null;
        const [left,top]=spot.polygon.reduce(([x,y],[u,v])=>[x+u,y+v],[0,0]).map(v=>v/spot.polygon.length*100);
        return <button type="button" key={id} title={spot.label} disabled={disabled} onClick={()=>onLaunch(entry)}
          style={{left:`${left}%`,top:`${top}%`}} aria-label={`打开${entry.name}`}>
          {entry.name}<ArrowUpRight size={14}/>
        </button>;
      })}
    </div>}
  </div>;
}
