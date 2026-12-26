'use client';

import {useEffect, useRef, useState, type RefObject} from 'react';
import {ArrowLeft} from 'lucide-react';
import {tripFilm, type TripFilm} from '@/lib/hub/trip-film';
import {samples, type Clip} from './project';
import {MotionStudio} from './MotionStudio';
import css from './MotionStudio.module.css';

async function souvenir({kind,image}:TripFilm):Promise<Clip>{
  const {importImage,readImage}=await import('./image');
  const picture=await importImage(image);
  if(kind==='cloth')return {...samples.gift,title:'蓝印枣礼',signature:'西李庄 · 口头镇',image:picture};
  const portrait=kind!=='photo'||await readImage(picture).then(img=>img.height>img.width);
  const title={photo:'飞过太行',card:'乡路纪念卡',triptych:'沿途寻影'}[kind];
  return {...samples.showcase,title,signature:'西李庄 · 口头镇',portrait,image:picture};
}

function Preview({source,onBack}:{source:TripFilm;onBack:()=>void}){
  const popup=useRef<HTMLDialogElement>(null);
  const [clip,setClip]=useState<Clip>();
  const [failed,setFailed]=useState(false);
  useEffect(()=>{
    const dialog=popup.current!;
    if(!dialog.open)dialog.showModal();
    let active=true;
    void souvenir(source).then(shot=>{if(active)setClip(shot);})
      .catch(()=>{if(active)setFailed(true);});
    return ()=>{active=false;};
  },[source]);
  return <dialog ref={popup} className={css.trip} aria-label="旅途短片"
    onClose={e=>{if(e.target===e.currentTarget)onBack();}}>
    <header>
      <button type="button" onClick={()=>popup.current?.close()}><ArrowLeft size={19}/>回到游戏</button>
    </header>
    {clip?<MotionStudio initialClip={clip}/>:<p role="status">{failed?
      '图片没能载入。请回到游戏重试，或保存图片后在动态工坊打开。':'正在布置展台…'}</p>}
  </dialog>;
}

/** Mounted only next to the active hometown iframe. The game and its open album stay mounted. */
export function TripStudio({frameRef}:{frameRef:RefObject<HTMLIFrameElement|null>}){
  const [photo,setPhoto]=useState<TripFilm|null>(null);
  useEffect(()=>{
    const frame=frameRef.current;
    if(!frame)return;
    const receive=(event:MessageEvent)=>{
      if(frame!==frameRef.current)return;
      const shot=tripFilm(event,frame.contentWindow,location.origin);
      if(shot)setPhoto(previous=>previous??shot);
    };
    const reset=()=>setPhoto(null);
    frame.addEventListener('load',reset);
    window.addEventListener('message',receive);
    return ()=>{
      frame.removeEventListener('load',reset);
      window.removeEventListener('message',receive);
    };
  },[frameRef]);
  return photo?<Preview source={photo} onBack={()=>setPhoto(null)}/>:null;
}
