'use client';

import {lazy, Suspense, useEffect, useRef, useState, type CSSProperties, type RefObject} from 'react';
import {ArrowRight, ArrowUpRight, CalendarPlus2, ChevronDown, Gamepad2, LoaderCircle, Search, Share2, Sparkles, Star, X} from 'lucide-react';
import {modules, moduleById, type HubModule} from '@/lib/hub/catalog';
import {isShowcase, porcelainReturn} from '@/lib/hub/space-navigation';
import type {WorkId} from '@/lib/hub/portfolio';
import {moduleArtwork, type HubTheme} from '@/lib/hub/theme';
import {shortGames} from '@/lib/short-games/registry';
import {directoryResults} from '@/lib/hub/launchpad';
import {findPublication} from '@/lib/hub/public-works';
import {isMeetingDetail, type CalendarShortcut} from '@/lib/hub/calendar-intent';
import PersonalStage from './hub-scenes/PersonalStage';
import ClassicStage from './hub-scenes/ClassicStage';
import NightHarborStage from './hub-scenes/NightHarborStage';
import KineticStage from './hub-scenes/KineticStage';
import CozyStage,{CozyRoomFinder} from './hub-scenes/CozyStage';
import ProjectPrint from './ProjectPrint';
import GameHall from './GameHall';

const Portfolio=lazy(()=>import('./portfolio/Portfolio'));
const LanternGame=lazy(()=>import('./LanternGame'));
const MusicBoxStudio = lazy(()=>import('./MusicBoxStudio'));
const PorcelainStudio = lazy(()=>import('./porcelain/PorcelainStudio'));
const AstraStudio = lazy(()=>import('./AstraStudio'));
const BloomStudio = lazy(()=>import('./BloomStudio'));
const TideStudio = lazy(()=>import('./TideStudio'));
const archived = modules.filter(module => module.archived && module.category !== 'games');
const stageFor = {classic:ClassicStage, 'night-harbor':NightHarborStage, kinetic:KineticStage, cozy:CozyStage};
const projects: Record<string, {action:string; steps:string[]; method:string}> = {
  'evopm-workbench': {action:'规划一次研发', steps:['整理反馈','起草规范','制定计划','绘制架构','核验交付'],method:'把用户反馈与需求、计划和交付记录连在一起。在架构画布点选节点，可以回看每次决策所依据的证据。'},
  'novel-studio': {action:'开始写小说', steps:['建立世界观','编排大纲','写作与续写','审校定稿'],method:'章节和角色设定分开维护。生成草稿时按章节选取上下文，校对人物和前文，确认后再写入作品。'},
  'zhiliu-radar': {action:'追踪 AI 资讯', steps:['采集信源','聚合事件','筛选报道','生成简报'],method:'按事件归集不同来源的报道，再挑出想跟进的内容。个人收藏和阅读反馈保存在自己的账号下。'},
  'zhizheng-research': {action:'查找与精读论文', steps:['对读 PDF','核验原文','标记证据','交接复核'],method:'在本机逐页对照两份 PDF，回到原文检查引用。复核人可用原件和清单重新打开批注。'},
  'agent-architecture-journey': {action:'推演智能体', steps:['复现问题','核对调用','比较耗时','下载复盘'],method:'推演智能体如何使用工具，再导入 OpenTelemetry 轨迹核对耗时、调用关系和错误。可下载脱敏报告。'},
};

type Props = {
  theme: HubTheme;
  motion: boolean;
  section: string;
  entrySearch: string;
  search: string;
  studioRequest:number;
  searchRef: RefObject<HTMLInputElement | null>;
  favorites: readonly string[];
  recents: readonly string[];
  disabled: boolean;
  allowPublicStudios: boolean;
  hidden: boolean;
  authenticated:boolean;
  selectedWork: WorkId;
  onSelectWork(id:WorkId):void;
  onShareWorks():Promise<void>;
  onInstrument(lens?:string,destination?:'astra'|'music-box'):void;
  onEditArtwork(path:string):void;
  instrumentReturn:'play'|'portfolio'|'show';
  onShare(module?:HubModule):Promise<boolean>;
  onCloseDirectory(): void;
  onExplore(): void;
  calendarShortcut: CalendarShortcut;
  onSearch(search: string): void;
  onSection(section: string): void;
  onLaunch(module: HubModule,query?:string): void;
  onFavorite(id: string): void;
};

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

export default function HubLaunchpad({
  theme, motion, section, search, searchRef, studioRequest, favorites, recents, disabled, allowPublicStudios, hidden,
  entrySearch, selectedWork, onSelectWork, onShareWorks, onInstrument, onEditArtwork, instrumentReturn, onCloseDirectory, onExplore, calendarShortcut, onSearch, onSection, onLaunch, onFavorite, onShare, authenticated,
}: Props) {
  const query=search.trim();
  const exhibition=section==='show';
  const portfolio=section==='portfolio'||exhibition;
  const favoriteView=section==='favorites';
  const play=section==='play';
  const personal=section==='personal';
  const capture=favoriteView?undefined:calendarShortcut(query);
  const publication=favoriteView||capture?undefined:findPublication(query);
  const publicLink=useRef<HTMLAnchorElement>(null);
  const directory=section==='all'&&theme.id==='cozy';
  const scope=section==='all'&&!directory?'portfolio':section;
  const lookup=(text:string)=>directoryResults(modules,scope,text,favorites,shortGames);
  const {entries,actions,showHallLink}=lookup(query);
  const title=favoriteView?'我的收藏':play?'游戏与 Demo':personal?'个人管理':directory?'应用目录':'技术作品集';
  const recent=recents.map(moduleById).filter((item):item is HubModule=>!!item&&!item.archived).slice(0,3);
  const [aiReady,setAiReady]=useState(false);
  const [answer,setAnswer]=useState<{query:string;busy?:boolean;message?:string;suggestion?:HubModule}>();
  if(answer&&(answer.query!==query||!authenticated))setAnswer(undefined);
  const {suggestion,message,busy}=answer??{};
  const current=useRef<AbortController|null>(null);
  const lastSection=useRef(section);
  useEffect(()=>{
    const from=lastSection.current;
    lastSection.current=section;
    if(section!=='play'||!isShowcase(from)||location.hash==='#motion-studio')return;
    const cover=document.querySelector<HTMLButtonElement>('#hub-catalog button.'+from+'-cover');
    if(!cover)return;
    cover.focus({preventScroll:true});
    // History may restore its scroll position after popstate has focused the cover.
    const frame=requestAnimationFrame(()=>{
      if(document.activeElement!==cover)return;
      const bounds=cover.getBoundingClientRect();
      const top=document.querySelector('.hub-topbar')?.getBoundingClientRect().bottom??0;
      if(bounds.top<top||bounds.bottom>window.innerHeight)cover.scrollIntoView({block:'center',behavior:'instant'});
    });
    return ()=>cancelAnimationFrame(frame);
  },[section]);
  useEffect(()=>()=>{current.current?.abort();},[query,authenticated]);
  useEffect(()=>{
    if(!authenticated)return;
    const controller=new AbortController();
    void fetch('/api/hub/recommend',{signal:controller.signal}).then(async res=>{
      const state=await res.json() as {enabled:boolean};
      if(!controller.signal.aborted)setAiReady(res.ok&&state.enabled);
    }).catch(()=>{if(!controller.signal.aborted)setAiReady(false);});
    return ()=>controller.abort();
  },[authenticated]);
  async function suggest(){
    if(!query||capture||isMeetingDetail(query)||busy)return;
    if(!authenticated||!aiReady)return;
    const controller=new AbortController();
    current.current=controller;
    setAnswer({query,busy:true});
    try{
      const res=await fetch('/api/hub/recommend',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query}),signal:controller.signal});
      const data=await res.json() as {moduleId?:string;error?:string};
      if(controller.signal.aborted)return;
      const match=moduleById(data.moduleId||'');
      if(!res.ok||!match||match.archived)setAnswer({query,message:data.error||'未找到合适的应用。'});
      else setAnswer({query,suggestion:match});
    }catch{if(!controller.signal.aborted)setAnswer({query,message:'暂时无法连接推荐服务。'});}
  }
  function favorite(module:HubModule){
    const saved=favorites.includes(module.id);
    return <button className="hub-launch-favorite" disabled={disabled} aria-pressed={saved}
      aria-label={(saved?'取消收藏':'收藏')+module.name} onClick={()=>onFavorite(module.id)}>
      <Star size={18} fill={saved?'currentColor':'none'}/></button>;
  }
  function clearSearch(){
    if(searchRef.current){
      searchRef.current.value='';
      searchRef.current.focus();
    }
    onSearch('');
  }
  if (hidden) return null;
  if (section==='lantern') return <Suspense fallback={<p className="hub-content" role="status">正在进入灯港…</p>}>
    <LanternGame motion={motion} onBack={()=>onSection('play')} onShare={()=>onShare()}/>
  </Suspense>;
  if (section==='music-box') return <Suspense fallback={<p className="hub-content" role="status">正在装入纸谱…</p>}>
    <MusicBoxStudio entrySearch={entrySearch} motion={motion} onEdit={onEditArtwork}
      backLabel={instrumentReturn==='play'?undefined:'返回作品集'} onBack={()=>onSection(instrumentReturn)}/>
  </Suspense>;
  if (section==='porcelain') {
    const from=porcelainReturn(entrySearch);
    return <Suspense fallback={<p className="hub-content" role="status">正在取出瓷器…</p>}>
      <PorcelainStudio entrySearch={entrySearch} motion={motion} onEdit={onEditArtwork}
        backLabel={from==='play'?'返回游戏与 Demo':'返回作品集'} onBack={()=>onSection(from)}/>
    </Suspense>;
  }
  if (section==='astra') return <Suspense fallback={<p className="hub-content" role="status">正在打开万花琴…</p>}>
    <AstraStudio entrySearch={entrySearch} motion={motion} onClose={()=>onSection(instrumentReturn)}/>
  </Suspense>;
  if (section==='bloom') return <Suspense fallback={<p className="hub-content" role="status">正在点亮星尘…</p>}>
    <BloomStudio motion={motion} onBack={()=>onSection('play')} onShare={()=>onShare()}/>
  </Suspense>;
  if (section==='tide') return <Suspense fallback={<p className="hub-content" role="status">正在准备剧场…</p>}>
    <TideStudio motion={motion} onBack={()=>onSection('play')} onShare={()=>onShare()}/>
  </Suspense>;
  const Stage=stageFor[theme.id];
  const searchBox=<div className="hub-catalog-search" role="search">
          <Search size={20}/><input type="search" ref={searchRef} aria-label="搜索应用" maxLength={200}
            placeholder={favoriteView?'搜索收藏':personal?(theme.id==='classic'?'搜索应用':'搜索应用或操作'):play?'试试「去赶集」或「灯塔邮航」':'想做什么？试试「我想查论文」'} defaultValue={search}
            onKeyDown={event=>{
              if(event.key!=='Enter'||event.nativeEvent.isComposing||event.keyCode===229||disabled)return;
              const value=event.currentTarget.value.trim();
              const shortcut=favoriteView?undefined:calendarShortcut(value);
              if(shortcut){
                event.preventDefault();
                shortcut.open?.();
                return;
              }
              if(publicLink.current&&query===value){
                event.preventDefault();
                publicLink.current.click();
                return;
              }
              const {target}=lookup(value);
              if(!target)return;
              event.preventDefault();
              if(typeof target==='string')onSection(target);
              else onLaunch(target,value);
            }} onChange={event=>onSearch(event.target.value)}/>
          {search&&<button aria-label="清除搜索" onClick={clearSearch}><X size={17}/></button>}
          {query&&!capture&&!publication&&!isMeetingDetail(query)&&!favoriteView&&authenticated&&aiReady&&<button className="hub-suggest" disabled={disabled||busy} onClick={()=>void suggest()}
            title="将输入交给模型推荐应用">{busy?<LoaderCircle className="hub-spin" size={16}/>:<Sparkles size={16}/>}AI 推荐</button>}
        </div>;
  return <section id="hub-catalog" className="hub-launchpad" data-section={section} aria-label="应用目录">
    {portfolio?<>{!query&&<Suspense fallback={<p role="status">正在准备作品…</p>}>
      <Portfolio shared={exhibition} theme={theme.id} motion={motion} disabled={disabled}
        selectedWork={selectedWork} onSelectWork={onSelectWork} onShare={onShareWorks}
        onInstrument={onInstrument} onLaunch={onLaunch}/>
    </Suspense>}
      {!exhibition&&<div className="works-directory">
        <h2>{query?'搜索结果':'技术工具'}</h2>{searchBox}
      </div>}
      {!exhibition&&!query&&theme.id==='cozy'&&<CozyRoomFinder disabled={disabled} onLaunch={onLaunch}/>}
    </>:personal?<PersonalStage theme={theme.id} count={favorites.length} searching={!!query}
        searchBox={searchBox} disabled={disabled} onLaunch={onLaunch} onSection={onSection}/>:<Stage title={title} section={section} motion={motion} search={search} disabled={disabled}
      searchBox={searchBox} recentModules={recent} onLaunch={onLaunch} onSection={onSection} onExplore={onExplore}/>}
    {directory&&<button className="hub-button" onClick={onCloseDirectory}>收起目录<X size={16}/></button>}
    {favoriteView&&<button className="hub-button" onClick={()=>onSection('personal')}>返回个人管理</button>}
    {publication&&<div className="hub-results" role="status" inert={disabled}>
      <a className="hub-button primary" href={publication.href} ref={publicLink} target="_blank" rel="noopener noreferrer">
        {publication.label}<ArrowUpRight size={18} aria-hidden="true"/>
      </a>
    </div>}
    {query&&!publication&&<div className="hub-results" role="status">
      {capture&&<button type="button" className="hub-button primary" disabled={disabled||!capture.open}
        onClick={capture.open}><CalendarPlus2 size={18}/>{capture.label}{capture.open&&<ArrowRight size={16}/>}</button>}
      {message&&<p>{message}</p>}
      {suggestion&&<button className="hub-button primary" onClick={()=>onLaunch(suggestion)}>AI 推荐 · {suggestion.name}<ArrowRight size={16}/></button>}
      {actions.filter(item=>!capture||item.section!=='personal').map(item=><button type="button" className="hub-button" disabled={disabled} key={item.section}
        onClick={()=>onSection(item.section)}>{item.label}</button>)}
    </div>}
    {play&&<GameHall entrySearch={entrySearch} searching={!!query} studioRequest={studioRequest} favorites={favorites} recentIds={recents} disabled={disabled} allowPublicStudios={allowPublicStudios} theme={theme.id} onSection={onSection}
        onLaunch={onLaunch} onToggleFavorite={onFavorite} onShare={onShare}/>
    }
    {!exhibition&&!publication&&(!(personal||play)||query)&&<div className="hub-launch-grid">
      {entries.map((module,index)=>{
        const project=projects[module.id];
        return <article key={module.id} data-module={module.id} className="hub-launch-card" data-kinetic-interactive="true"
          style={{'--app-accent':module.color,'--stagger-index':index} as CSSProperties}>
          <button className="hub-launch-action" disabled={disabled} onClick={()=>onLaunch(module,query)} aria-label={'打开'+module.name}>
            {project?<ProjectPrint id={module.id}/>:<img src={moduleArtwork[module.id]?.src} alt=""/>}
            <h2>{module.name}</h2><span>{project?.action||module.subtitle}<ArrowUpRight size={17}/></span>
          </button>
          {favorite(module)}
          <div className="project-actions">
            {project&&<details><summary>项目原理<ChevronDown size={16}/></summary>
              <ol>{project.steps.map(step=><li key={step}>{step}</li>)}</ol>
              <p>{project.method}</p>
            </details>}
            <button aria-label={'分享'+module.name} onClick={()=>onShare(module)}><Share2 size={16}/>分享</button>
          </div>
        </article>;
      })}
      {showHallLink&&<button className="hub-button" onClick={()=>onSection('play')}><Gamepad2 size={20}/>进入游戏大厅<ArrowRight size={18}/></button>}
      {!entries.length&&!showHallLink&&!actions.length&&!capture&&!suggestion&&<div className="hub-launch-empty" role="status">
        <h2>{query?'没有找到匹配的应用':'还没有收藏应用'}</h2>
        {!query&&<p>点应用上的星标，把它放到这里。</p>}
        <button className="hub-button" onClick={()=>query?clearSearch():onSection('portfolio')}>{query?'清除搜索':'查看技术作品'}</button>
      </div>}
    </div>}
  </section>;
}
