import {BookOpen, FolderOpen, LampDesk, Star} from 'lucide-react';
import {moduleById} from '@/lib/hub/catalog';
import {cozyRoomArt} from '@/lib/hub/cozy-room-art';
import type {HubThemeId} from '@/lib/hub/theme';
import type {HubStageProps} from './types';
import styles from './PersonalStage.module.css';

const journal=moduleById('wandeng-evening')!;

type Props=Pick<HubStageProps,'searchBox'|'onSection'|'onLaunch'|'disabled'>&{
  theme:HubThemeId;
  count:number;
  searching:boolean;
};

export default function PersonalStage({theme,count,searchBox,searching,onLaunch,onSection,disabled}:Props){
  const Journal=theme==='cozy'?BookOpen:LampDesk;
  return <header className={styles.header} data-layout={theme}>
    <h1>{searching?'搜索结果':'个人管理'}</h1>
    <div className={styles.search}>{searchBox}</div>
    {!searching&&<nav className={styles.actions} aria-label="个人工具">
      <button type="button" onClick={()=>onLaunch(journal)} disabled={disabled} aria-label="晚灯手账">
        {theme==='cozy'&&<img src={cozyRoomArt.life.src} alt=""/>}
        <Journal size={19}/><span>晚灯<span className={styles.long}>手账</span></span>
      </button>
      <button type="button" onClick={()=>onSection('favorites')} disabled={disabled} aria-label={'我的收藏，'+count+' 项'}>
        <Star size={18}/><span><span className={styles.long}>我的</span>收藏</span>{count>0&&<b>{count}</b>}
      </button>
      <button type="button" onClick={()=>onSection('data')} disabled={disabled} aria-label="文件与存档">
        <FolderOpen size={19}/><span>文件<span className={styles.long}>与存档</span></span>
      </button>
    </nav>}
  </header>;
}
