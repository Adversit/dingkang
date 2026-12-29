import {ArrowDown} from 'lucide-react';
import type {Work} from '@/lib/hub/portfolio';
import s from './ProjectDetails.module.css';

function jump(id:string) {
  const section=document.getElementById(id)!;
  section.focus({preventScroll:true});
  section.scrollIntoView({block:'start'});
}

export default function ProjectJump({work,disabled}:{work:Work;disabled:boolean}){
  return <>
    <button type="button" disabled={disabled} className={s.fresh} aria-controls="public-works"
      onClick={()=>jump('public-works')}>新作<ArrowDown size={16} aria-hidden="true"/></button>
    <button type="button" disabled={disabled} className={s.jump} aria-controls="project-details"
      onClick={()=>jump('project-details')}>
      {work.id==='hometown'?'全程地图':<><span className={s.skill}>{work.skill}</span>技术拆解</>}
      <ArrowDown size={16} aria-hidden="true"/>
    </button>
  </>;
}
