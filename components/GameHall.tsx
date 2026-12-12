'use client';

import { useState, type CSSProperties } from 'react';
import { Share2, ArrowUpRight, Star } from 'lucide-react';
import type { HubModule } from '@/lib/hub/catalog';
import { gameCatalog as games, type GameCatalogEntry } from '@/lib/hub/game-catalog';
import { shortGames } from '@/lib/short-games/registry';
import styles from './GameHall.module.css';

type Props = {
  favorites: readonly string[];
  recentIds: readonly string[];
  disabled?: boolean;
  onLaunch: (module: HubModule) => void;
  onToggleFavorite: (id: string) => void;
  onShare: (module: HubModule) => void;
};

function controlLabel(id: string) {
  if (id === 'yourwar-battle-forge') return '鼠标 / 触屏布阵';
  if (['jlu-campus','xilizhuang-koutou','cloudrush-runner','pocket-arcade-ten','starfall-creature-isles'].includes(id)) return '键盘 / 触屏';
  return '点击 / 触屏';
}

export default function GameHall({
  favorites,
  recentIds,
  disabled = false,
  onLaunch,
  onToggleFavorite,
  onShare,
}: Props) {
  const [filter, setFilter] = useState<'all' | 'multiplayer' | 'cloud' | 'favorites'>('all');

  const spotlightGame = recentIds
    .map(id => games.find(item => item.id === id))
    .find((item): item is GameCatalogEntry => Boolean(item));
  const spotlightRound = spotlightGame && shortGames[spotlightGame.id];
  const originalFilter = filter === 'cloud' || filter === 'multiplayer';

  const visibleGames = games.filter(game => {
    if (filter === 'multiplayer') return game.capabilities.multiplayer;
    if (filter === 'cloud') return game.capabilities.storage === 'hub-state';
    if (filter === 'favorites') return favorites.includes(game.id);
    return true;
  });

  return (
    <section className={styles.hall} aria-label="游戏大厅">
      {spotlightGame && filter === 'all' && <div className={styles.recent}><div>{spotlightGame.artwork && <img alt="" src={spotlightGame.artwork.src}/>}<strong>{spotlightRound?.title ?? spotlightGame.name}</strong></div>
        <button type="button" className="hub-button primary" disabled={disabled} onClick={() => onLaunch(spotlightGame)}>{spotlightRound ? '再玩一局' : '再次打开'}<ArrowUpRight size={16}/></button></div>}
      <div className={styles.bar}><div className={styles.filters} role="group" aria-label="筛选游戏">
        {([['all','全部'],['multiplayer','原版多人'],['cloud','原版云存档'],['favorites','收藏']] as const).map(([key,label]) =>
          <button key={key} type="button" disabled={disabled} aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}
      </div></div>
      {originalFilter && <p role="status" className={styles.hint}>在短局中点「进入原版」即可{filter === 'cloud' ? '使用云存档' : '与好友同游'}。短局进度只保留到本局结束。</p>}
      <div className={styles.grid}>{visibleGames.map(game => {
        const saved = favorites.includes(game.id);
        const round = shortGames[game.id];
        return <article key={game.id} className={styles.card} style={{'--game-accent':game.color} as CSSProperties}>
          <button type="button" className={styles.launch} disabled={disabled} aria-label={`开始 ${game.name}`} aria-describedby={`guide-${game.id}`} onClick={() => onLaunch(game)}>
            <div className={styles.art}>{game.artwork && <img src={game.artwork.src} alt="" decoding="async" style={{objectPosition:game.artwork.position}}/>}</div>
            <div className={styles.body}>
              <h3>{game.name}</h3>
              <span id={`guide-${game.id}`} className={styles.guide}>
                {round ? <><b>{round.title}</b>{round.instruction}</> : <>{game.subtitle} · {controlLabel(game.id)}</>}
              </span>
              <strong>{round ? '玩一局' : '开始'}<ArrowUpRight size={15}/></strong>
            </div>
          </button>
          <button type="button" className={styles.share} aria-label={'分享'+game.name} onClick={() => onShare(game)}><Share2 size={17}/></button>
          <button type="button" className={styles.favorite} onClick={() => onToggleFavorite(game.id)} disabled={disabled} aria-label={(saved?'取消收藏':'收藏')+game.name} aria-pressed={saved}><Star size={17} fill={saved?'currentColor':'none'}/></button>
        </article>;
      })}</div>
      {!visibleGames.length && <p className={styles.empty}>当前筛选暂无游戏。<button className="hub-button" onClick={() => setFilter('all')}>查看全部游戏</button></p>}
    </section>
  );
}
