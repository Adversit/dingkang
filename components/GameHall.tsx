'use client';

import {useEffect, useState} from 'react';
import Image from 'next/image';
import {ArrowRight, BookOpen, Clock3, Gamepad2, MapPin, Play, Shapes, Share2, Star, Users} from 'lucide-react';
import {astraDemo,bloomDemo,lanternGame,musicBoxDemo,porcelainDemo,tideDemo,type HubModule} from '@/lib/hub/catalog';
import type {HubThemeId} from '@/lib/hub/theme';
import {featuredGames, type GameCatalogEntry} from '@/lib/hub/game-catalog';
import {useHydrated} from './use-hydrated';
import {MotionStudio} from './motion-studio/MotionStudio';
import styles from './GameHall.module.css';

type Props = {
  searching?:boolean;
  studioRequest?:number;
  entrySearch?:string;
  favorites: readonly string[];
  recentIds: readonly string[];
  disabled?: boolean;
  allowPublicStudios?: boolean;
  theme:HubThemeId;
  onSection:(id:string)=>void;
  onLaunch: (module: HubModule, query?: string) => void;
  onToggleFavorite: (id: string) => void;
  onShare: (module: HubModule) => void;
};

const guides: Record<string,string> = {
  'mistbound-letters':'划出航线，绕开礁石送信',
  'starfall-creature-isles':'连线或画圈，9 步救出 40 只伙伴',
  'pocket-arcade-ten':'拾星光，敲一曲自己的风铃',
  'xilizhuang-koutou':'河北行唐，沿 5.32 公里乡路去赶集',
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

function focusArea(id: string) {
  const area=document.getElementById(id);
  area?.focus({preventScroll:true});
  area?.scrollIntoView({block:'start',behavior:'instant'});
}

// Small pictograms for the two ways to see the same journey.
function TravelMark({flight}: {flight: boolean}) {
  return <svg viewBox="0 0 76 48" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    {flight ? <>
      <circle cx="59" cy="11" r="7" fill="currentColor" fillOpacity=".16"/>
      <path d="M4 40l14-14 9 8 10-12 11 12 6-5 18 11H4Z" fill="currentColor" fillOpacity=".08"/>
      <path d="m15 29 4 1 2-1m10 0 6-1 4-2m-16 6-6 8m41-1-6-10" strokeWidth="1.3"/>
      <path d="M4 22C19 4 27 30 45 14" strokeDasharray="2 4"/>
      <path d="m31 10 17-6-6 14-3-6-8-2Zm8 2 9-8" fill="currentColor" fillOpacity=".15"/>
    </> : <>
      <path d="m4 29 32 14L71 29v-6L38 10 4 23Z" fill="currentColor" fillOpacity=".09"/>
      <path d="m4 23 32 14 35-14M36 37v6M21 30l22-10 18 7" />
      <path d="M23 24v-9l9-5 10 5v9l-9 4-10-4Zm0-9 10 5 9-5m-9 5v8" fill="currentColor" fillOpacity=".1"/>
      <path d="m19 16 8-11 11-2 8 8-13 7-6-10m22 10 5-11 5 11h-10Zm5 0v5M12 23l4-9 4 9h-8Zm4 0v4"/>
    </>}
  </svg>;
}

export default function GameHall({searching,studioRequest,entrySearch,favorites,recentIds,disabled=false,allowPublicStudios=false,onLaunch,onToggleFavorite,onShare,theme,onSection}: Props) {
  const hydrated=useHydrated();
  const previewReady=hydrated&&allowPublicStudios;
  const [savedOnly,setSavedOnly]=useState(false);
  const visible=featuredGames.filter(game=>!savedOnly||favorites.includes(game.id));
  const recent=recentIds.find(id=>featuredGames.some(game=>game.id===id));
  const village=visible.find(game=>game.id==='xilizhuang-koutou');
  const campus=visible.find(game=>game.capabilities.multiplayer);
  const rounds=visible.filter(game=>game!==village&&game!==campus);

  useEffect(()=>{
    let frame=0;
    function openStudio() {
      cancelAnimationFrame(frame);
      if(location.hash!=='#motion-studio')return;
      setSavedOnly(false);
      frame=requestAnimationFrame(()=>focusArea('motion-studio'));
    }
    openStudio();
    window.addEventListener('hashchange',openStudio);
    return ()=>{
      window.removeEventListener('hashchange',openStudio);
      cancelAnimationFrame(frame);
    };
  },[studioRequest]);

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

  return <section className={styles.hall} hidden={searching} aria-label="游戏大厅">
    <div className={styles.index}>
      {savedOnly ? <h2>收藏的游戏</h2> : <div className={styles.jumps}>
        <button type="button" disabled={disabled||!hydrated} onClick={()=>focusArea('play-rounds')}><Gamepad2 size={19}/>小游戏</button>
        <button type="button" disabled={disabled||!hydrated} onClick={()=>focusArea('play-creation')}><Shapes size={18}/>AI 创作</button>
      </div>}
      <button type="button" aria-pressed={savedOnly} onClick={()=>setSavedOnly(!savedOnly)} disabled={disabled}>
        {savedOnly?<BookOpen size={17}/>:<Star size={17}/>}{savedOnly?'显示全部':'只看收藏'}
      </button>
    </div>
    {(village||!savedOnly)&&<div className={styles.exhibits}>
      {village&&<section className={styles.trip} aria-label="行唐乡集">
        {poster(village)}
        <div className={styles.routes}>
          {(['全程沙盘','沿路飞览'] as const).map((place,i)=>
            <button key={place} type="button" disabled={disabled} onClick={()=>onLaunch(village,place)}>
              <TravelMark flight={i===1}/>{place}<ArrowRight size={17}/>
            </button>)}
        </div>
      </section>}
      {!savedOnly&&<section className={styles.creation} id="play-creation" tabIndex={-1} aria-labelledby="creation-title">
        <div className={styles.heading}>
          <h2 id="creation-title">创作与解谜</h2>
          <button type="button" disabled={disabled||!hydrated} onClick={()=>focusArea('motion-studio')}>动态工坊<ArrowRight size={18}/></button>
        </div>
        <nav className={styles.studios} aria-label="创作与解谜">
          {experiences.map(({app,image,action,publicStudio})=>
            <button key={app.id} data-kinetic-interactive="true" type="button"
              disabled={disabled&&!(previewReady&&publicStudio)} onClick={()=>onSection(app.id)} className={app.id+'-cover'}>
              <Image src={image} alt="" width={320} height={180} loading="lazy" fetchPriority="low" unoptimized/>
              <strong>{app.name}</strong>
              <span>{action}</span>
            </button>)}
        </nav>
      </section>}
    </div>}
    <div className={styles.motion} hidden={savedOnly}><MotionStudio entrySearch={entrySearch}/></div>
    {(!!rounds.length||campus)&&<section className={styles.rounds} id="play-rounds" tabIndex={-1} aria-labelledby="rounds-title">
      <h2 id="rounds-title">小游戏与漫游</h2>
      {!!rounds.length&&<div className={styles.grid}>{rounds.map(poster)}</div>}
      {campus&&<section aria-label="校园漫游" className={styles.campus}>{poster(campus)}</section>}
    </section>}
    {!visible.length&&<p className={styles.empty}>暂无收藏，点游戏旁的星标就能收藏。
      <button type="button" className="hub-button" onClick={()=>setSavedOnly(false)}>查看全部游戏</button>
    </p>}
  </section>;
}
