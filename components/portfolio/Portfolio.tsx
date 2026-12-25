'use client';

import {useState} from 'react';
import {useHydrated} from '../use-hydrated';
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
import {usePreviewSession} from './PreviewSession';

const presentations={classic:ClassicPresentation,'night-harbor':HarborPresentation,kinetic:KineticPresentation,cozy:CozyPresentation};

type Props={
  theme:HubThemeId;shared:boolean;motion:boolean;disabled:boolean;
  selectedWork:WorkId;onSelectWork:(work:WorkId)=>void;
  onLaunch:(module:HubModule)=>void;
  onInstrument:(pattern?:string)=>void;
  onShare:()=>void;
};

export default function Portfolio({theme,shared,motion,disabled,selectedWork,onSelectWork,onLaunch,onInstrument,onShare}:Props){
  const work=workFor(selectedWork);
  const {trial,update,generation}=usePreviewSession();
  const lens=trial.lens??presets[0];
  const [brief,setBrief]=useState(false);
  const Presentation=presentations[theme];
  const hydrated=useHydrated();
  function open(){
    if(work.target==='astra'){onInstrument(lens===presets[0]?undefined:encodeLens(lens));return;}
    onLaunch(moduleById(work.target)!);
  }
  return <div className="work-gallery" data-current-work={work.id} inert={!hydrated}>
    <Presentation work={work} works={works} shared={shared} motion={motion&&!brief} disabled={disabled}
      preview={<WorkPreview key={generation} work={work} theme={theme} shared={shared} motion={motion&&!brief}
        trial={trial} update={update} lens={lens} onTune={next=>update({lens:next})}/>}
      onSelect={onSelectWork} onOpen={open} onBrief={()=>setBrief(true)} onShare={onShare}/>
    {brief&&<WorkBrief work={work} theme={theme} onClose={()=>setBrief(false)}/>}
  </div>;
}
