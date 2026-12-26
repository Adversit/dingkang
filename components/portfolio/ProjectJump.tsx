import {ArrowDown} from 'lucide-react';
import type {Work} from '@/lib/hub/portfolio';
import s from './ProjectDetails.module.css';

export default function ProjectJump({work,disabled}:{work:Work;disabled:boolean}){
  return <button type="button" disabled={disabled} className={s.jump} aria-controls="project-details"
    onClick={()=>{
      const details=document.getElementById('project-details')!;
      details.focus({preventScroll:true});
      details.scrollIntoView({block:'start'});
    }}>
    {work.id==='hometown'?'全程地图':<><span className={s.skill}>{work.skill}</span>技术拆解</>}
    <ArrowDown size={16} aria-hidden="true"/>
  </button>;
}
