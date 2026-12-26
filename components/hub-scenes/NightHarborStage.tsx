import {BookOpen, History, Play, Star} from 'lucide-react';
import {moduleById, tideDemo} from '@/lib/hub/catalog';
import type {HubStageProps} from './types';
import HarborBeacon from './HarborBeacon';
import HarborLights from './HarborLights';
import '../../app/themes/night-harbor.css';

const journal=moduleById('wandeng-evening')!;

export default function NightHarborStage({title,section,searchBox,search,recentModules,disabled,onLaunch,onSection,motion}:HubStageProps) {
  const home=section==='all';
  const searching=!!search.trim();
  const resume=home ? recentModules[0] : recentModules.find(item=>item.space===section);
  const showBeacon=home && !searching;
  return <div className="hub-launchpad-head harbor-stage" data-home={home} data-searching={searching}>
    <div className="harbor-frame" aria-hidden="true">
      <div className="harbor-view">
        {showBeacon && <HarborBeacon/>}
        {motion && <HarborLights showBeacon={showBeacon}/>}
      </div>
    </div>
    <div className="harbor-intro">
      <h1>{home?'夜航实验室':title}</h1>
      {searchBox}
    </div>
    {!searching && (home || resume) && <nav className="harbor-dock" aria-label="常用入口">
      <button type="button" className="harbor-continue" disabled={disabled}
        onClick={()=>resume?onLaunch(resume):onSection(tideDemo.id)}>
        {resume?<History size={21}/>:<Play size={19} fill="currentColor"/>}
        <span>{resume?'接着上次':'观看 3D 动画'}<strong>{resume?.name??tideDemo.name}</strong></span>
      </button>
      {home && <>
        {resume?.id===journal.id
          ? <button type="button" disabled={disabled} onClick={()=>onSection(tideDemo.id)}><Play size={19}/>剧场</button>
          : <button type="button" disabled={disabled} aria-label="晚灯手账" onClick={()=>onLaunch(journal)}><BookOpen size={19}/>手账</button>}
        <button type="button" disabled={disabled} aria-label="我的收藏" onClick={()=>onSection('favorites')}><Star size={19}/>收藏</button>
      </>}
    </nav>}
  </div>;
}
