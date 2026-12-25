'use client';

import {useState} from 'react';
import {BookOpen, Clock3, MapPin, Play, Share2, Star, Users} from 'lucide-react';
import {astraDemo,bloomDemo,lanternGame,musicBoxDemo,porcelainDemo,tideDemo,type HubModule} from '@/lib/hub/catalog';
import type {HubThemeId} from '@/lib/hub/theme';
import {featuredGames, type GameCatalogEntry} from '@/lib/hub/game-catalog';
import {useHydrated} from './use-hydrated';
import styles from './GameHall.module.css';

type Props = {
  favorites: readonly string[];
  recentIds: readonly string[];
  disabled?: boolean;
  allowPublicStudios?: boolean;
  theme:HubThemeId;
  onSection:(id:string)=>void;
  onLaunch: (module: HubModule) => void;
  onToggleFavorite: (id: string) => void;
  onShare: (module: HubModule) => void;
};

const guides: Record<string,string> = {
  'mistbound-letters':'拖船绕开礁石，送三封信',
  'starfall-creature-isles':'9 步内连线救出 40 只伙伴',
  'pocket-arcade-ten':'选航线、拾星光、敲风铃',
  'xilizhuang-koutou':'在河北行唐，沿 5.32 公里乡路去口头镇赶集',
  'jlu-campus':'和朋友一起逛前卫校园',
};

const experiences=[
  {app:musicBoxDemo,image:'/assets/music-box/cover.svg',action:'哼唱变纸谱',publicStudio:true},
  {app:astraDemo,image:'/assets/astra/cover.webp',action:'用照片演奏',publicStudio:true},
  {app:porcelainDemo,image:'/assets/porcelain/cover.svg',action:'八拍做一件瓷器',publicStudio:true},
  {app:bloomDemo,image:'/assets/hub/bloom.webp',action:'画光轨做请柬',publicStudio:true},
  {app:tideDemo,image:'/assets/hub/tide.webp',action:'制作开场片头',publicStudio:true},
  {app:lanternGame,image:'/assets/hub/lantern.webp',action:'转动小岛解谜'},
];

export default function GameHall({favorites,recentIds,disabled=false,allowPublicStudios=false,onLaunch,onToggleFavorite,onShare,theme,onSection}: Props) {
  const previewReady=useHydrated()&&allowPublicStudios;
  const [savedOnly,setSavedOnly]=useState(false);
  const visible=featuredGames.filter(game=>!savedOnly||favorites.includes(game.id));
  const recent=recentIds.find(id=>featuredGames.some(game=>game.id===id));
  const village=visible.find(game=>game.id==='xilizhuang-koutou');
  const campus=visible.find(game=>game.capabilities.multiplayer);
  const rounds=visible.filter(game=>game!==village&&game!==campus);

  function poster(game:GameCatalogEntry) {
    const saved=favorites.includes(game.id);
    const Action=game===campus?Users:game===village?MapPin:Play;
    const background=game===village&&theme==='night-harbor'?'/assets/portfolio/hometown-night.webp':game.artwork?.src;
    return <article key={game.id} className={styles.card} data-game={game.id}>
      <button type="button" className={styles.launch} disabled={disabled} aria-label={'开始 '+game.name}
        aria-describedby={'guide-'+game.id} onClick={()=>onLaunch(game)}>
        {game.artwork&&<span aria-hidden="true" className={styles.art}
          style={{backgroundImage:'url("'+background+'")',backgroundPosition:game.artwork.position}}/>}
        {recent===game.id&&<span className={styles.last}><Clock3 size={16}/>最近玩过</span>}
        <span className={styles.body}>
          <strong>{game.name}</strong>
          <span id={'guide-'+game.id}>{guides[game.id]}</span>
          <b><Action size={17} fill={Action===Play?'currentColor':'none'}/>{game===campus?'联机漫游':game===village?'走进村庄':'玩一局'}</b>
        </span>
      </button>
      <div className={styles.tools}>
        <button type="button" aria-label={'分享'+game.name} disabled={disabled} onClick={()=>onShare(game)}><Share2 size={18}/></button>
        <button type="button" disabled={disabled} aria-label={(saved?'取消收藏':'收藏')+game.name} aria-pressed={saved}
          onClick={()=>onToggleFavorite(game.id)}><Star size={19} fill={saved?'currentColor':'none'}/></button>
      </div>
    </article>;
  }

  return <section className={styles.hall} aria-label="游戏大厅">
    {(village||!savedOnly)&&<div className={styles.spotlight}>
      {village&&poster(village)}
      {!savedOnly&&<nav className={styles.studios} aria-label="创作与解谜">
        {experiences.map(({app,image,action,publicStudio})=>
          <button key={app.id} data-kinetic-interactive="true" type="button" disabled={disabled&&!(previewReady&&publicStudio)} onClick={()=>onSection(app.id)} className={app.id+'-cover'}>
            <img src={image} alt=""/>
            <strong>{app.name}</strong>
            <span>{action}</span>
          </button>)}
      </nav>}
    </div>}
    <div className={styles.bar}>
      <h2>{savedOnly?'收藏的游戏':'小游戏与漫游'}</h2>
      <button type="button" aria-pressed={savedOnly} onClick={()=>setSavedOnly(!savedOnly)} disabled={disabled}>
        {savedOnly?<BookOpen size={18}/>:<Star size={18}/>}{savedOnly?'显示全部':'只看收藏'}
      </button>
    </div>
    {!!rounds.length&&<div className={styles.grid}>{rounds.map(poster)}</div>}
    {campus&&<section aria-label="校园漫游" className={styles.campus}>{poster(campus)}</section>}
    {!visible.length&&<p className={styles.empty}>暂无收藏，点游戏旁的星标就能收藏。
      <button type="button" className="hub-button" onClick={()=>setSavedOnly(false)}>查看全部游戏</button>
    </p>}
  </section>;
}
