'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { ArrowLeft, ArrowUpRight, Star } from 'lucide-react';
import { modules, type HubModule } from '@/lib/hub/catalog';
import { moduleArtwork } from '@/lib/hub/theme';
import { fetchGamesCatalog, type GameCatalogEntry } from '@/lib/hub/games-client';
import styles from './GameHall.module.css';

type Props = {
  favorites: readonly string[];
  recentIds: readonly string[];
  disabled?: boolean;
  onLaunch: (module: HubModule) => void;
  onToggleFavorite: (id: string) => void;
  onBack?: () => void;
};

function controlLabel(id: string) {
  if (id === 'yourwar-battle-forge') return '鼠标 / 触屏布阵';
  if (['jlu-campus','cloudrush-runner','pocket-arcade-ten','starfall-creature-isles'].includes(id)) return '键盘 / 触屏';
  return '点击 / 触屏';
}

const fallbackGames: GameCatalogEntry[] = modules
  .filter(item => item.category === 'games')
  .map(item => ({
    id: item.id,
    name: item.name,
    subtitle: item.subtitle,
    description: item.description,
    category: item.category,
    path: item.path,
    icon: item.icon,
    color: item.color,
    artwork: moduleArtwork[item.id] ?? null,
    capabilities: {
      storage: item.id === 'jlu-campus' ? 'campus-multiplayer' : 'hub-state',
      multiplayer: item.id === 'jlu-campus',
      httpSync: item.id === 'jlu-campus',
      stateEndpoint: item.id === 'jlu-campus' ? null : `/api/games/${item.id}/state`,
      campusApiPrefix: item.id === 'jlu-campus' ? '/api/games/jlu-campus' : null,
    },
  }));

export default function GameHall({
  favorites,
  recentIds,
  disabled = false,
  onLaunch,
  onToggleFavorite,
  onBack,
}: Props) {
  const [games, setGames] = useState<GameCatalogEntry[]>(fallbackGames);
  const [filter, setFilter] = useState<'all' | 'multiplayer' | 'cloud' | 'favorites'>('all');

  useEffect(() => {
    const controller = new AbortController();
    fetchGamesCatalog(controller.signal)
      .then(list => {
        if (list.length > 0) setGames(list.map(game => ({ ...game, artwork: game.artwork ?? moduleArtwork[game.id] ?? null })));
      })
      .catch(() => {
        /* Fallback catalog metadata already matches catalog.ts */
      });
    return () => controller.abort();
  }, []);

  const recentGames = recentIds
    .map(id => games.find(item => item.id === id))
    .filter((item): item is GameCatalogEntry => Boolean(item));

  const spotlightGame = recentGames[0];

  const visibleGames = games.filter(game => {
    if (filter === 'multiplayer') return game.capabilities.multiplayer;
    if (filter === 'cloud') return !game.capabilities.multiplayer;
    if (filter === 'favorites') return favorites.includes(game.id);
    return true;
  });

  const launchEntry = (entry: GameCatalogEntry) => {
    const found = modules.find(item => item.id === entry.id);
    if (found) onLaunch(found);
  };

  return (
    <section className={styles.hall} aria-label="游戏大厅">
      {spotlightGame && <div className={styles.recent}><div>{spotlightGame.artwork && <img alt="" src={spotlightGame.artwork.src}/>}<strong>{spotlightGame.name}</strong></div>
        <button type="button" className="hub-button primary" disabled={disabled} onClick={() => launchEntry(spotlightGame)}>继续游玩<ArrowUpRight size={16}/></button></div>}
      <div className={styles.bar}><div className={styles.filters} role="group" aria-label="筛选游戏">
        {([['all','全部'],['multiplayer','多人漫游'],['cloud','云端存档'],['favorites','收藏']] as const).map(([key,label]) =>
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)}>{label}</button>)}
      </div>{onBack && <button type="button" className="hub-button" onClick={onBack}><ArrowLeft size={16}/>返回工作台</button>}</div>
      <div className={styles.grid}>{visibleGames.map(game => {
        const saved = favorites.includes(game.id);
        return <article key={game.id} className={styles.card} style={{'--game-accent':game.color} as CSSProperties}>
          <button type="button" className={styles.launch} disabled={disabled} aria-label={`开始 ${game.name}`} onClick={() => launchEntry(game)}>
            <div className={styles.art}>{game.artwork && <img src={game.artwork.src} alt="" decoding="async" style={{objectPosition:game.artwork.position}}/>}</div>
            <div className={styles.body}><h3>{game.name}</h3><span>{controlLabel(game.id)}</span><strong>开始<ArrowUpRight size={15}/></strong></div>
          </button>
          <button type="button" className={styles.favorite} onClick={() => onToggleFavorite(game.id)} disabled={disabled} aria-label={(saved?'取消收藏':'收藏')+game.name} aria-pressed={saved}><Star size={17} fill={saved?'currentColor':'none'}/></button>
        </article>;
      })}</div>
      {!visibleGames.length && <p className={styles.empty}>当前筛选暂无游戏。<button className="hub-button" onClick={() => setFilter('all')}>查看全部游戏</button></p>}
    </section>
  );
}
