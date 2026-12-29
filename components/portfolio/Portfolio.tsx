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
import ProjectDetails from './ProjectDetails';
import PublicWorks from './PublicWorks';
import {usePreviewSession} from './PreviewSession';
import type {PresentationProps} from './types';
import box from '../MusicBoxStudio.module.css';

type Panel={generation:number;content:'brief'|'loading'|'failed'|typeof import('../MusicBoxHum').default};

const presentations={classic:ClassicPresentation,'night-harbor':HarborPresentation,kinetic:KineticPresentation,cozy:CozyPresentation};

type Props={
  theme:HubThemeId;shared:boolean;motion:boolean;disabled:boolean;
  selectedWork:WorkId;onSelectWork:(work:WorkId)=>void;
  onLaunch:(module:HubModule,request?:string)=>void;
  onInstrument:(pattern?:string,destination?:'astra'|'music-box')=>void;
  onShare:()=>void;
};

export default function Portfolio({theme,shared,motion,disabled,selectedWork,onSelectWork,onLaunch,onInstrument,onShare}:Props){
  const work=workFor(selectedWork);
  const {trial,update,generation}=usePreviewSession();
  const lens=trial.lens??presets[0];
  const [panel,setPanel]=useState<Panel>();
  const content=panel?.generation===generation?panel.content:undefined;
  const MusicBoxHum=typeof content==='function'&&work.id==='astra'?content:null;
  const Presentation=presentations[theme];
  const hydrated=useHydrated();
  function open(){
    if(work.target==='astra'){onInstrument(lens===presets[0]?undefined:encodeLens(lens));return;}
    onLaunch(moduleById(work.target)!);
  }
  async function hum(){
    const pending:Panel={generation,content:'loading'};
    setPanel(pending);
    const content=await import('../MusicBoxHum').then(mod=>mod.default,()=>'failed' as const);
    setPanel(current=>current===pending?{generation,content}:current);
  }
  const activity:PresentationProps['activity']=work.id==='hometown'
    ? {kind:'ride',start:()=>onLaunch(moduleById(work.target)!,'骑行')}
    : work.id==='astra'
      ? {kind:'score',notes:lens.notes,start:()=>onInstrument(encodeLens(lens),'music-box'),hum,
        status:content==='loading'||content==='failed'?content:undefined}
      : undefined;
  const moving=motion&&content!=='brief'&&!MusicBoxHum;
  return <div className="work-gallery" data-current-work={work.id} inert={!hydrated}>
    <Presentation work={work} works={works} shared={shared} activity={activity} motion={moving} disabled={disabled}
      preview={<WorkPreview key={generation} work={work} theme={theme} shared={shared} motion={moving}
        trial={trial} update={update} lens={lens} onTune={next=>update({lens:next})}/>}
      onSelect={id=>{setPanel(undefined);onSelectWork(id);}} onOpen={open}
      onBrief={()=>setPanel({generation,content:'brief'})} onShare={onShare}/>
    <PublicWorks key={'published-'+generation} theme={theme} disabled={disabled} motion={moving}/>
    <ProjectDetails key={generation} work={work} theme={theme} disabled={disabled}/>
    {content==='brief'&&<WorkBrief work={work} theme={theme} onClose={()=>setPanel(undefined)}/>}
    {MusicBoxHum&&<div className={box.studio} style={{display:'contents'}}>
      <MusicBoxHum onClose={()=>setPanel(undefined)} onApply={(notes,tempo)=>{
        const next={...lens,notes,tempo};
        setPanel(undefined);
        update({lens:next});
        onInstrument(encodeLens(next),'music-box');
      }}/>
    </div>}
  </div>;
}
