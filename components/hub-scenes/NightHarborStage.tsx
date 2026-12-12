import {ArrowUpRight, History, Play} from 'lucide-react';
import type {HubStageProps} from './types';
import HarborLights from './HarborLights';
import '../../app/themes/night-harbor.css';

export default function NightHarborStage({title,section,searchBox,search,recentModules,disabled,onLaunch,onSection,motion}:HubStageProps) {
  const home = section==='all';
  const resume = recentModules[0];
  return <div className="hub-launchpad-head harbor-stage" data-home={home}>
    <div className="harbor-frame" aria-hidden="true">
      <div className="harbor-view">
        {motion && <HarborLights/>}
      </div>
    </div>
    <div className="harbor-intro">
      <h1>{home?'夜航实验室':title}</h1>
      {searchBox}
    </div>
    {!search.trim() && (resume || home) && <button type="button" className="harbor-continue" disabled={disabled}
      onClick={()=>resume?onLaunch(resume):onSection('tide')}>
      {resume?<History size={20}/>:<Play size={20} fill="currentColor"/>}
      <span>{resume?'接着上次':'观看 3D 动画'}<strong>{resume?.name??'潮汐剧场'}</strong></span>
      <ArrowUpRight size={22}/>
    </button>}
  </div>;
}
