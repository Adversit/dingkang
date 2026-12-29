'use client';

import {useEffect,useRef,useState} from 'react';
import {Check,ChevronRight,Copy,Map as MapIcon,X} from 'lucide-react';
import type {ShortChapter} from '@/lib/short-games/types';
import s from './ShortGame.module.css';

import {skies} from './ShortLandscape';

// Original chapter miniatures, drawn directly in the interface at both sizes.
export function Miniature({id}:{id:string}) {
  const [top,sun,water,shade]=skies[id];
  const orchard=['isles','lantern','frost','twins'].includes(id);
  const whale=['kelp','lanternfish','aurora'].includes(id);
  const night=['twins','starlight','lanternfish','aurora'].includes(id);
  return <svg aria-hidden="true" className={s.miniature} viewBox="0 0 128 84" preserveAspectRatio="xMidYMid slice">
    <path fill={top} d="M0 0h128v84H0z"/>
    <circle cx="92" cy="25" r="33" fill={sun} opacity=".19"/>
    <circle cx="92" cy="25" r="22" fill={sun} opacity=".47"/>
    <circle cx="92" cy="25" r="15" fill={night?'#fff1c1':'#fffde1'}/>
    {night?<path d="M15 25l1.8-5 5-1.8-5-1.7L15 11l-2 5.5L8 18l5 2zm27-12 2 5 5 1-5 1-2 5-1-5-5-1 5-1zm14-7 1 3 4 1-4 1-1 3-1-3-4-1 4-1zm61 16 2-3 4-1-4-1-2-4-1 4-4 1 4 1z" fill="#fff4c1"/>:
      <path d="M58 11q4-2 7 2 4-5 8-4m-18 9q2-1 5 1 3-4 6-3" stroke={shade} strokeWidth="1.6" fill="none" strokeLinecap="round"/>}
    <path d="M0 43 14 24 36 38 58 20 68 32 74 26 102 45 128 26V84H0Z" fill={shade} opacity=".58"/>
    <path d="M0 36Q23 21 42 43T89 38L109 45 128 29V84H0Z" fill={shade}/>
    <path d="M0 43q21-5 53 1t75-3v43H0Z" fill={water}/>
    <path d="M0 69q22-8 54 2t74-5v20H0Z" fill={shade}/>
    {orchard?<g>
      <path d="m0 46q27-4 58 11t70-9v36H0Z" fill={shade}/>
      <path d="M0 51q15-6 25 0t38 15Q10 54 0 64Zm128 4q-21-6-43 15 36-10 45 1Z" fill={water}/>
      {id==='isles'?<g>
        <path fill="#ffedc4" d="M39 32h26v26H39z"/>
        <path fill="#f37343" d="m31 35 20-21 21 21Z"/>
        <path fill="#833e36" d="M47 58V45q5-7 10 0v13Z"/>
        <path d="m14 59 11-20 11 20Zm2-10 9-17 9 17Zm0-9 9-17 9 17Z" fill="#2c604d"/>
        <path d="M37 77q0-12 15-21 1 11 17 21Z" fill="#ffd47d"/>
      </g>:id==='frost'?<g>
        <path d="m24 56 13-41 15 41Zm25 1 11-33 13 33Zm-33 2 3-21 10 21Z" fill="#80d9fd"/>
        <path d="M37 15 24 56l14-13ZM60 24 49 57l15-14ZM19 38l-3 21 6-8Z" fill="#f2ffff"/>
        <path d="m24 56 14-13 14 13Zm25 1 15-14 9 14Z" fill="#458edc"/>
      </g>:<g>
        <path d="M35 56Q33 40 38 25M78 59Q74 45 79 37" fill="none" stroke={shade} strokeWidth="5"/>
        <path d="M15 37Q8 27 18 19Q20 5 35 7Q51 2 54 16C75 31 57 44 39 41Q27 47 15 37Z" fill={id==='twins'?'#c678c6':'#ffc43d'}/>
        <path d="M16 24Q12 19 24 17T43 9Q29 3 20 13T16 24ZM29 28Q34 15 47 15T57 27Q43 19 29 28Z" fill="#fff4c2"/>
        <circle cx="79" cy="32" r="12" fill={id==='twins'?'#fea4d7':'#ed9958'}/>
      </g>}
      {[[22,69],[37,63],[82,63],[104,55],[98,71],[64,70]].map(([x,y],i)=>
        <g key={x} transform={'translate('+x+' '+y+')'}>
          <path d="M0 9q0-5-7-5 1 5 7 5 7 0 7-6-7 1-7 6Z" fill="#8dcf5d"/>
          <path d="M0 4Q-8 6-6 0Q-6-4-2-3Q0-10 3-3Q11-3 7 2L3 5Z" fill={i%3?'#fff3c7':'#ffc3c1'}/>
          <circle r="2.5" fill="#f99837"/>
        </g>)}
    </g>:<g>
      <path fill={sun} d="M73 47h36l-7 2H81zm-9 7h34l-3 2H70zm29 7h28l-8 2h-14zM0 54h14l7 2H0Zm39 22h40l-8 2H32Z" opacity=".8"/>
      {whale?<g transform="rotate(-12 64 44)">
        <path fill="#0c2956" d="M26 37Q43 14 71 31Q92 46 105 39Q97 26 100 21Q109 25 111 31Q116 23 126 26L115 42Q104 53 84 59C36 75 10 49 26 37Z"/>
        <path fill="#338fb1" d="M22 45Q32 17 65 28L96 42Q54 36 22 45Z"/>
        <path fill="#b4ffed" d="M24 47Q50 57 90 49C54 69 26 60 24 47Z"/>
        <path fill="#174b7d" d="M59 44Q72 49 77 67Q63 64 51 50Z"/>
        <circle cx="39" cy="41" r="3.4" fill="#021b30"/><circle cx="38" cy="40" r="1.4" fill="#fff"/>
        <path d="M46 22q-2-7-10-7m10 6q4-10 10-8" fill="none" stroke="#cdfbf1" strokeWidth="3" strokeLinecap="round"/>
      </g>:<g>
        <path d="M4 56Q6 41 25 45Q51 43 60 56L50 61H14Z" fill="#26485a"/>
        <path d="m18 48 5-29h11l6 29Z" fill="#fff2ce"/>
        <path fill="#e85839" d="M17 22 29 8l12 14Zm4 9h15l1 6H20Z"/>
        <path d="M22 22h13v6H22z" fill="#593f3d"/>
        <path d="M25 23h7v4h-7z" fill="#ffed66"/>
        <path d="M33 25 86 19v20Z" fill="#fff89a" opacity=".52"/>
        <path d="M55 61h43l-10 10H64Z" fill="#72372e"/>
        <path d="M75 60V33L58 59Zm3-25v24h14Z" fill="#fff9d0"/>
        <path d="m78 32 11 3-11 3Z" fill="#ff6144"/>
      </g>}
    </g>}
  </svg>;
}

type Props = {
  moduleId:string;
  chapters:readonly ShortChapter[];
  chapter:number;
  best:Record<number,number>;
  playing:boolean;
  onPick:(i:number)=>void;
  onClose:()=>void;
};

export default function ShortAtlas({moduleId,chapters,chapter,best,playing,onPick,onClose}:Props) {
  const dialog=useRef<HTMLDialogElement>(null);
  const input=useRef<HTMLInputElement>(null);
  const [notice,setNotice]=useState<'copied'|'manual'>();
  const sailing=moduleId==='mistbound-letters';
  const choices=chapters.map((_,i)=>i);
  const start=Math.max(0,chapters.findIndex(c=>c.highlight));
  const chaptersInOrder=[...choices.slice(start),...choices.slice(0,start)];
  const {name,id}=chapters[chapter];
  const href=new URL('/?space=play&app='+moduleId+'#chart='+id,location.origin).href;
  useEffect(()=>{
    const sheet=dialog.current!;
    sheet.showModal();
    return ()=>sheet.close();
  },[]);

  async function copy(){
    if(input.current){
      input.current.focus();
      input.current.select();
      return;
    }
    try {
      await navigator.clipboard.writeText(href);
      setNotice('copied');
    }catch{
      setNotice('manual');
    }
  }

  return <dialog ref={dialog} className={s.atlas} aria-labelledby="short-atlas-title" data-sea={sailing||undefined}
    onCancel={event=>{event.preventDefault();onClose();}}
    onClick={event=>{if(event.target===event.currentTarget)onClose();}}>
    <div className={s.sheet}>
      <div className={s.atlasTop}>
        <MapIcon/><h3 id="short-atlas-title">{sailing?'航海图':'选岛'}</h3>
        <button type="button" onClick={onClose} aria-label="返回本局"><X/></button>
      </div>
      <div className={s.routes}>
        {chaptersInOrder.map(i=><button type="button" key={i} data-chart={chapters[i].id}
          aria-current={i===chapter?'step':undefined}
          onClick={()=>{
            dialog.current?.close();
            if(i===chapter)onClose();
            else onPick(i);
          }}>
          <Miniature id={chapters[i].id} />
          <span className={s.routeText}>
            <strong>{chapters[i].name}
              {best[i]!==undefined&&<span><Check/>本页最高 {best[i]} 分</span>}
            </strong>
            <span>{chapters[i].hint}</span>
          </span>
          {i===chapter?<span className={s.here}>当前</span>:<ChevronRight/>}
        </button>)}
      </div>
      <div className={s.atlasBottom}>
        <button type="button" onClick={copy} aria-live="polite"><Copy/>{
          notice==='manual'?'选中下方链接，手动复制':notice==='copied'?'已复制':'复制「'+name+'」链接'
        }</button>
        {playing&&<span>切换将重新开局</span>}
        {notice==='manual'&&<input ref={input} readOnly value={href} onFocus={e=>e.currentTarget.select()} aria-label="手动复制本关链接"/>}
      </div>
    </div>
  </dialog>;
}
