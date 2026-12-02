'use client';

import {useEffect, useRef, type CSSProperties, type RefObject} from 'react';
import {ArrowRight, ArrowUpRight, BookOpen, ChartNoAxesCombined, Code2, Gamepad2, LampDesk, Layers, Microscope, Radar, Search, Star, X} from 'lucide-react';
import {categories, modules, type HubModule} from '@/lib/hub/catalog';
import {moduleArtwork, type HubTheme} from '@/lib/hub/theme';
import {launchpadEntries} from '@/lib/hub/launchpad';
import SpatialBackdrop from './SpatialBackdrop';
import GameHall from './GameHall';

const moduleIcons = {book: BookOpen, evolve: ChartNoAxesCombined, code: Code2, lamp: LampDesk, research: Microscope, radar: Radar};
const archived = modules.filter(module => module.archived);

export function HubArchive({disabled,onLaunch}: Pick<Props,'disabled'|'onLaunch'>) {
  return <details className="hub-archive-drawer">
    <summary>历史归档（{archived.length}）</summary>
    <div className="hub-archive-grid">{archived.map(module => <div className="hub-archive-item" key={module.id}>
      <div><strong>{module.name}</strong><span>{module.archiveNote}</span></div>
      <button type="button" className="hub-button" disabled={disabled} aria-label={'查看归档：' + module.name}
        onClick={() => onLaunch(module)}>查看<ArrowUpRight size={15}/></button>
    </div>)}</div>
  </details>;
}

type Props = {
  theme: HubTheme;
  motion: boolean;
  section: string;
  search: string;
  searchRef: RefObject<HTMLInputElement | null>;
  favorites: readonly string[];
  recents: readonly string[];
  disabled: boolean;
  hidden: boolean;
  onCloseDirectory(): void;
  onSearch(search: string): void;
  onSection(section: string): void;
  onLaunch(module: HubModule): void;
  onFavorite(id: string): void;
};

export default function HubLaunchpad({
  theme, motion, section, search, searchRef, favorites, recents, disabled, hidden,
  onCloseDirectory, onSearch, onSection, onLaunch, onFavorite,
}: Props) {
  const {entries, showGameHall, gameCount} = launchpadEntries(modules, section, search, favorites);
  const favoriteView = section === 'favorites';
  const games = section === 'games' && !search.trim();
  const title = favoriteView ? '我的收藏' : section === 'all' ? theme.name : categories.find(category => category.id === section)?.name || '工作台';
  const recent = recents.flatMap(id => modules.filter(module => module.id === id && !module.archived));
  const gameShortcuts = [...new Set([...recent, ...modules].filter(module => !module.archived && module.category === 'games'))].slice(0,3);
  const filters = useRef<HTMLElement>(null);
  useEffect(() => {
    const node = filters.current;
    if (!node) return;
    const measure = () => {node.dataset.moreRight = String(node.scrollLeft + node.clientWidth < node.scrollWidth - 2);};
    const size = new ResizeObserver(measure);
    size.observe(node);
    node.addEventListener('scroll', measure, {passive:true});
    measure();
    return () => {size.disconnect(); node.removeEventListener('scroll', measure);};
  }, []);
  return <section id="hub-catalog" className="hub-launchpad" hidden={hidden} aria-label="应用目录">
    <div className={'hub-launchpad-head' + (section === 'all' && theme.id !== 'cozy' ? ' has-scene' : '')}>
      <div className="hub-launchpad-intro">
        <h1>{title}</h1>
        {section==='all' && recent.length>0 && <div className="hub-resume-chips"><span>接着上次</span>{recent.slice(0,3).map(module=>
          <button key={module.id} type="button" disabled={disabled} onClick={()=>onLaunch(module)}>{module.name}</button>)}</div>}
      </div>
        <label className="hub-catalog-search">
          <Search size={20}/><input type="search" ref={searchRef} aria-label="搜索应用" placeholder="搜索工作台或游戏" value={search}
            onChange={event => onSearch(event.target.value)}/>
          {search && <button type="button" aria-label="清除搜索" onClick={() => {onSearch(''); searchRef.current?.focus();}}><X size={16}/></button>}
        </label>
      {section === 'all' && theme.id !== 'cozy' && <div className="hub-launchpad-art" aria-hidden="true">
        <SpatialBackdrop theme={theme.id} motion={motion}/>
      </div>}
      {section === 'all' && theme.id === 'cozy' && <button className="hub-button" type="button" onClick={onCloseDirectory}>收起目录<X size={16}/></button>}
    </div>
    <nav ref={filters} className="hub-launch-filters" aria-label="应用分类">
      {[{id: 'all', name: '全部'}, ...categories, {id:'favorites',name:'收藏'}].map(category =>
        <button key={category.id} type="button" aria-pressed={section === category.id} onClick={() => onSection(category.id)}>{category.name}</button>)}
    </nav>
    {games ? <GameHall favorites={favorites} recentIds={recents} disabled={disabled} onLaunch={onLaunch} onToggleFavorite={onFavorite} onBack={() => onSection('all')}/>
      : entries.length || showGameHall ? <div className="hub-launch-grid">
        {entries.map((module, index) => {
          const Icon = moduleIcons[module.icon as keyof typeof moduleIcons] || (module.category === 'games' ? Gamepad2 : Layers);
          const selected = favorites.includes(module.id);
          return <article key={module.id} data-module={module.id} className="hub-launch-card" data-kinetic-interactive="true"
            style={{'--app-accent': module.color, '--stagger-index': index} as CSSProperties}>
            <button type="button" className="hub-launch-action" disabled={disabled} onClick={() => onLaunch(module)} aria-label={'打开' + module.name}>
              <span className="hub-launch-emblem" aria-hidden="true"><Icon size={26} strokeWidth={1.65}/></span>
              <h2>{module.name}</h2>
              <span className="hub-launch-subtitle">{module.subtitle}</span>
              <ArrowUpRight className="hub-launch-arrow" size={19} aria-hidden="true"/>
            </button>
            <button className="hub-launch-favorite" type="button" disabled={disabled} aria-pressed={selected}
              aria-label={(selected ? '取消收藏' : '收藏') + module.name} onClick={() => onFavorite(module.id)}>
              <Star size={17} fill={selected ? 'currentColor' : 'none'}/>
            </button>
          </article>;
        })}
        {showGameHall && <article className="hub-launch-card hub-games-door" data-kinetic-interactive="true"
          style={{'--stagger-index': entries.length, '--app-accent': '#7ba38a'} as CSSProperties}>
          <img src={moduleArtwork['starfall-creature-isles'].src} alt="" loading="lazy"/>
          <div className="hub-games-heading"><Gamepad2 size={25}/><div><h2>游戏大厅</h2><span className="hub-games-count">{gameCount} 款游戏</span></div></div>
          <div className="hub-game-shortcuts">{gameShortcuts.map(module=><button type="button" key={module.id}
            disabled={disabled} onClick={()=>onLaunch(module)}>{module.name}</button>)}</div>
          <button type="button" className="hub-enter-games" disabled={disabled} onClick={() => onSection('games')}>进入游戏大厅<ArrowRight size={17}/></button>
        </article>}
      </div> : <div className="hub-launch-empty" role="status">
        {favoriteView && !search.trim() ? <Star size={30}/> : <Search size={30}/>}
        <h2>{search.trim() ? '没有找到匹配的应用' : '还没有收藏应用'}</h2>
        {favoriteView && !search.trim() && <p>点击应用卡片上的星标即可收藏。</p>}
        <button className="hub-button" type="button" onClick={() => search.trim() ? onSearch('') : onSection('all')}>{search.trim() ? '清除搜索' : '查看全部应用'}</button>
      </div>}
  </section>;
}
