'use client';

import {useState,useSyncExternalStore} from 'react';
import {workFor,works,type WorkId} from '@/lib/hub/portfolio';
import {moduleById,type HubModule} from '@/lib/hub/catalog';
import type {HubThemeId} from '@/lib/hub/theme';
import {encodeLens,presets} from '@/lib/astra/instrument';
import ClassicPresentation from './ClassicPresentation';
import HarborPresentation from './HarborPresentation';
import KineticPresentation from './KineticPresentation';
import CozyPresentation from './CozyPresentation';
import WorkPreview from './WorkPreview';
import WorkBrief from './WorkBrief';

const presentations={classic:ClassicPresentation,'night-harbor':HarborPresentation,kinetic:KineticPresentation,cozy:CozyPresentation};
const subscribe=()=>()=>{};
const client=()=>true;
const server=()=>false;

type Props={
  theme:HubThemeId;shared:boolean;motion:boolean;disabled:boolean;
  selectedWork:WorkId;onSelectWork:(work:WorkId)=>void;
  onLaunch:(module:HubModule)=>void;
  onInstrument:(pattern?:string)=>void;
  onShare:()=>void;
};

export default function Portfolio({theme,shared,motion,disabled,selectedWork,onSelectWork,onLaunch,onInstrument,onShare}:Props){
  const work=workFor(selectedWork);
  const [lens,setLens]=useState(presets[0]);
  const [brief,setBrief]=useState(false);
  const Presentation=presentations[theme];
  const hydrated=useSyncExternalStore(subscribe,client,server);
  function open(){
    if(work.target==='astra'){onInstrument(lens===presets[0]?undefined:encodeLens(lens));return;}
    onLaunch(moduleById(work.target)!);
  }
  return <div className="work-gallery" data-current-work={work.id} inert={!hydrated}>
    <Presentation work={work} works={works} shared={shared} motion={motion&&!brief} disabled={disabled}
      preview={<WorkPreview work={work} motion={motion&&!brief} lens={lens} onTune={setLens}/>}
      onSelect={onSelectWork} onOpen={open} onBrief={()=>setBrief(true)} onShare={onShare}/>
    {brief&&<WorkBrief work={work} theme={theme} onClose={()=>setBrief(false)}/>}
  </div>;
}
