import {ArrowUpRight, Clock3, Compass, LayoutGrid} from 'lucide-react';
import type {HubStageProps} from './types';
import '../../app/themes/classic.css';

export default function ClassicStage({title,section,search,searchBox,disabled,recentModules,onLaunch,onSection}:HubStageProps) {
  const showRecents = !search.trim() && recentModules.length > 0 && (section === 'all' || section === 'portfolio');
  return <div className="hub-launchpad-head classic-stage">
    <div className="classic-heading">
      <h1>{title}</h1>
      {searchBox}
    </div>
    {showRecents && <section className="classic-recent" aria-label="最近使用">
      <h2><Clock3 size={17}/>最近使用</h2>
      <div>{recentModules.map(module=><button type="button" key={module.id} disabled={disabled} onClick={()=>onLaunch(module)}>
        <span style={{backgroundColor:module.color}}/>{module.name}<ArrowUpRight size={17}/>
      </button>)}</div>
    </section>}
    {section==='all' && !search.trim() && <div className="classic-jump">
      <button type="button" onClick={()=>onSection('personal')}><LayoutGrid size={18}/>查看今日日程</button>
      <button type="button" onClick={()=>onSection('play')}><Compass size={18}/>探索游戏与 Demo</button>
    </div>}
  </div>;
}
