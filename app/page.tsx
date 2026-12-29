'use client';

import {use,useEffect,useEffectEvent,useRef,useState,type ChangeEvent,type CSSProperties,type RefObject} from 'react';
import {ArrowUpRight,ChevronLeft,CloudCheck,CloudOff,LoaderCircle,RefreshCw,Upload,Download,ShieldCheck,X,Sparkles,Pause,ExternalLink,Check,AlertCircle,FolderOpen,SlidersHorizontal,Maximize2,Minimize2,LogOut,Menu,Search,Share2} from 'lucide-react';
import {initialArtworkSearch, isShowcase, porcelainReturn, routeSection, sectionSearch, spaceFor} from '@/lib/hub/space-navigation';
import {requestedMapPlace} from '@/lib/hub/launchpad';
import {portfolioPath,workFor,type WorkId} from '@/lib/hub/portfolio';
import PreviewSession from '@/components/portfolio/PreviewSession';
import {hubSpaces,moduleById,type HubModule,type ModuleCategory} from '@/lib/hub/catalog';
import {hubThemes,defaultAppearance,parseAppearance,themeById,themeVariables,parseThemeId,appearanceForRoute,buildHubUrl,hometownId,hometownPlace,parseMapPlace,mapWelcome,type MapPlace,type HubThemeId,type HubAppearance} from '@/lib/hub/theme';
import {GAME_IMPORT_METADATA} from '@/lib/hub/legacy-import';
import {parseBackupText,maxBackupBytes,prepareBackupPreview,type BackupEntry,type BackupPreview} from '@/lib/hub/backup-preview';
import {hubRequest,readBackupResponse,readStateResponse,type StoredState} from '@/lib/hub/transport';
import {useWorkspaceCalendar} from '@/lib/hub/use-workspace-calendar';
import {WORKSPACE_CALENDAR_MODULE_ID} from '@/lib/hub/workspace-calendar';
import WorkspaceCalendar from '@/components/WorkspaceCalendar';
import {TripStudio} from '@/components/motion-studio/TripStudio';
import HubThemeSwitcher from '@/components/HubThemeSwitcher';
import HubCommandPalette from '@/components/HubCommandPalette';
import HubLaunchpad,{HubArchive} from '@/components/HubLaunchpad';
import ShortGame from '@/components/ShortGame';
import {shortGames} from '@/lib/short-games/registry';
import HubStoragePanel,{flushHubModule} from '@/components/HubStoragePanel';
import {findModuleStorage,hubStorageMode,cancelHubModuleLeave,isEmptyModuleLaunch} from '@/lib/hub/storage-panel';
import {moduleNavigationAction} from '@/lib/hub/module-navigation';
import {applyFrameAppearance,canOpenHubCommands,installImmersiveViewport} from '@/components/hub-viewport';
import WorkspaceFiles from '@/components/WorkspaceFiles';
import GuestFiles from '@/components/GuestFiles';
import BackupPasteInput from '@/components/BackupPasteInput';
import {FeedbackTrigger} from '@/components/FeedbackEntry';
import KineticMotion from '@/components/KineticMotion';
import CozyBaseScene from '@/components/CozyBaseScene';
import {CalendarDays,PanelsTopLeft,Gamepad2,Star,ChevronRight} from 'lucide-react';

const spaceIcons={personal:CalendarDays,portfolio:PanelsTopLeft,play:Gamepad2};

type Session={authenticated:boolean;userId?:string;displayName?:string;login?:'chatgpt'|'owner'};
async function workspaceSession():Promise<Session>{
  const {data,hint}=await hubRequest('/api/hub/session',{cache:'no-store'},async response=>{
    if(!response.ok)throw Error('会话不可用');
    return {data:await response.json() as Session|null,hint:response.headers.get('X-Workspace-Login')};
  },12_000);
  const login=hint==='owner'||hint==='chatgpt'?hint:undefined;
  if(data?.authenticated===false&&data.userId==null)return {authenticated:false,login};
  if(data?.authenticated!==true||typeof data.userId!=='string'||!data.userId.trim())throw Error('会话信息不完整');
  return {authenticated:true,userId:data.userId,displayName:typeof data.displayName==='string'?data.displayName:undefined,login};
}
type PreferencePatch={favorites?:string[];recents?:string[];appearance?:HubAppearance};
type Health='checking'|'ready'|'unavailable'|'signed-out';
type BackupIssue={text:string;action:'export'|'choose'}|{text:string;action:'review';items:BackupEntry[]};
type CatalogView={section:string;search:string;scrollY:number};
const parseList=(raw?:string):string[]=>{try{const value:unknown=JSON.parse(raw||'[]');return Array.isArray(value)?[...new Set(value.filter((item):item is string=>typeof item==='string'&&!!moduleById(item)))]:[];}catch{return [];}};
const friendly=(error:unknown)=>error instanceof Error?error.message:'操作暂时没有完成，请重试。';
const moduleUrl=(module:HubModule|null,style:HubThemeId|null,search='')=>buildHubUrl(module?.id||null,style,search);
type RouteParams=Record<string,string|string[]|undefined>;
const firstRouteValue=(value:RouteParams[string])=>Array.isArray(value)?value[0]:value;

function FrameLoading({module,place}:{module:HubModule;place:MapPlace}){
  const hometown=module.id===hometownId;
  const title=hometown?(place?mapWelcome[place]:'西李庄乡集'):module.name;
  return <div className="hub-frame-loading" role="status">
    {hometown&&<figure className="hub-route-print">
      <img src="/assets/portfolio/hometown-route.svg" alt="西李庄村至口头镇的公开路网推算路线" width={348} height={194} fetchPriority="low"
        ref={img=>{if(img?.complete&&!img.naturalWidth)img.hidden=true;}}
        onError={event=>{event.currentTarget.hidden=true;}}/>
      <figcaption><a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors · ODbL 1.0</a></figcaption>
    </figure>}
    <p>{!hometown&&<LoaderCircle size={22} className="hub-spin" aria-hidden/>}正在打开{title}…</p>
  </div>;
}

function ModuleFrame({module,place,teaching,visitor,frameRef,onLoad}:{
  module:HubModule;place:MapPlace;teaching:boolean;visitor:boolean;frameRef:RefObject<HTMLIFrameElement|null>;onLoad:()=>void;
}){
  // The document is keyed by module. Its live map location must never change its launch src.
  const [src]=useState(()=>{
    if(module.id===hometownId&&place)return module.path+'?map='+place;
    if(module.id==='agent-architecture-journey'&&teaching)return module.path+'#teach';
    return module.path;
  });
  const hometown=module.id===hometownId;
  return <>
    <iframe ref={frameRef} data-module={module.id} data-trip-film={hometown||undefined}
      data-trip-visitor={hometown&&visitor||undefined} src={src} title={module.name}
      allow="fullscreen; clipboard-write; autoplay" onLoad={onLoad}/>
    {hometown&&<TripStudio frameRef={frameRef}/>}
  </>;
}

export default function Hub({searchParams}:{searchParams:Promise<RouteParams>}){
  const params=use(searchParams);
  const initialTheme=parseThemeId(firstRouteValue(params.style)),initialAppId=firstRouteValue(params.app);
  const initialModule=initialAppId?moduleById(initialAppId)||null:null;
  const [section,setSection]=useState(()=>routeSection(firstRouteValue(params.space)??initialModule?.space,firstRouteValue(params.demo),firstRouteValue(params.view))),[search,setSearch]=useState(''),[open,setOpen]=useState<HubModule|null>(initialModule);
  const [mapPlace,setMapPlace]=useState<MapPlace>(()=>initialModule?.id===hometownId&&!Array.isArray(params.app)?parseMapPlace(params.map):null);
  const [selectedWork,setSelectedWork]=useState<WorkId>(()=>workFor(firstRouteValue(params.work)).id);
  const [instrumentReturn,setInstrumentReturn]=useState<'portfolio'|'show'|'play'>('play');
  const inExhibition=section==='show'&&!open;
  const [studioRequest,setStudioRequest]=useState(0);
  const [commandsOpen,setCommandsOpen]=useState(false);
  const [calendarFocusRequest,setCalendarFocusRequest]=useState(0);
  const [cozyDirectoryOpen,setCozyDirectoryOpen]=useState(false),[catalogRequest,setCatalogRequest]=useState(0);
  const [session,setSession]=useState<Session|null>(null),[favorites,setFavorites]=useState<string[]>([]),[recents,setRecents]=useState<string[]>([]);
  const [appearance,setAppearance]=useState<HubAppearance>(()=>appearanceForRoute(defaultAppearance,initialTheme)),[reducedMotion,setReducedMotion]=useState(true),[pageVisible,setPageVisible]=useState(true);
  const [saving,setSaving]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState<{message:string;sharedPlace?:MapPlace}|null>(null);
  const appleKeys=ready&&/Mac|iPhone|iPad/.test(navigator.platform);
  const [health,setHealth]=useState<Health>('checking'),[serviceError,setHealthError]=useState('');
  const [identityError,setIdentityError]=useState(''),[identityVersion,setIdentityVersion]=useState(0);
  const healthError=identityError||serviceError;
  const sessionRequest=useRef(0),healthRequest=useRef(0);
  const [exporting,setExporting]=useState(false);
  const [backupIssue,setBackupIssue]=useState<BackupIssue|null>(null);
  const backupAlert=useRef<HTMLDivElement>(null);
  const [backup,setBackup]=useState<BackupPreview[]|null>(null),[backupWarnings,setBackupWarnings]=useState<string[]>([]),[legacyGame,setLegacyGame]=useState('auto'),[readingBackup,setReadingBackup]=useState(false),[importing,setImporting]=useState(false);
  const [frameLoading,setFrameLoading]=useState(!!initialModule),[navigating,setNavigating]=useState(false),[fullscreen,setFullscreen]=useState(false),[canFullscreen,setCanFullscreen]=useState(false);
  const [classicGame,setClassicGame]=useState(false);
  const shortGameRef=useRef<string|null>(null);
  const inShortGame=!!open&&!classicGame&&Object.hasOwn(shortGames,open.id);
  shortGameRef.current=inShortGame?open.id:null;
  const [moduleToolsOpen,setModuleToolsOpen]=useState(false);
  const [legacyNovelPage,setLegacyNovelPage]=useState(false);
  const readyRef=useRef(false);readyRef.current=ready;
  const frameAppearanceRef=useRef({theme:appearance.theme,motion:false});
  frameAppearanceRef.current={theme:appearance.theme,motion:appearance.motion&&!reducedMotion};
  const explicitTheme=useRef<HubThemeId|null>(initialTheme),routeSearch=useRef(initialArtworkSearch(params));
  const cozyRoom=useRef<ModuleCategory|null>(null),catalogFocusRequested=useRef(false);
  const catalogViewRef=useRef({section,search,selectedWork});catalogViewRef.current={section,search,selectedWork};
  const catalogReturn=useRef<CatalogView|null>(null),pendingCatalogScroll=useRef<number|null>(null);
  const stored=useRef<StoredState>({values:{},revision:0}),sessionRef=useRef<Session|null>(null),preferencesReady=useRef(false);
  const preferenceSaveError=useRef<string|null>(null);
  const queue=useRef(Promise.resolve()),pendingSaves=useRef({count:0}),favRef=useRef<string[]>([]),recentRef=useRef<string[]>([]),appearanceRef=useRef<HubAppearance>(defaultAppearance);
  const openRef=useRef<HubModule|null>(initialModule),navigationLock=useRef(false),acceptedUrl=useRef('/'),initializationId=useRef(0);
  const backupOwner=useRef<string|undefined>(undefined),previewLock=useRef(false),importLock=useRef(false);
  const frameRef=useRef<HTMLIFrameElement>(null),shellRef=useRef<HTMLDivElement>(null),searchRef=useRef<HTMLInputElement>(null);
  const moduleToolsRef=useRef<HTMLElement>(null),moduleToolsButtonRef=useRef<HTMLButtonElement>(null),moduleBackRef=useRef<HTMLButtonElement>(null);
  const importRef=useRef<HTMLInputElement>(null),settingsRef=useRef<HTMLDialogElement>(null),backupDialogRef=useRef<HTMLDialogElement>(null);
  const toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const calendarFocusHandled=useRef(0);

  function notify(message:string,sharedPlace?:MapPlace){
    setToast({message,sharedPlace});
    if(toastTimer.current)clearTimeout(toastTimer.current);
    toastTimer.current=setTimeout(()=>setToast(null),4200);
  }
  // The queue object identifies a single stay in an account, including A → B → A.
  function assertOwner(owner:string|undefined,work=pendingSaves.current){
    if(!owner||work!==pendingSaves.current||owner!==sessionRef.current?.userId||!sessionRef.current?.authenticated)throw Error('账号已变化，请重新连接后再试。');
  }
  function clearAccountState(){
    queue.current=Promise.resolve();pendingSaves.current={count:0};setSaving(false);
    ++healthRequest.current;previewLock.current=false;importLock.current=false;
    setReadingBackup(false);setImporting(false);setExporting(false);setBackupIssue(null);
    stored.current={values:{},revision:0};preferenceSaveError.current=null;favRef.current=[];recentRef.current=[];appearanceRef.current={...defaultAppearance};
    setFavorites([]);setRecents([]);setAppearance(appearanceForRoute(defaultAppearance,explicitTheme.current));setBackup(null);
    backupOwner.current=undefined;catalogReturn.current=null;pendingCatalogScroll.current=null;
    setBackupWarnings([]);setLegacyGame('auto');setSearch('');setToast(null);setCommandsOpen(false);setModuleToolsOpen(false);
    // Replace the prior user's child components, including native editors and module frames.
    setFrameLoading(!!openRef.current&&!shortGameRef.current);
    setIdentityVersion(version=>version+1);
  }
  async function loadPreferences(){
    const owner=sessionRef.current?.userId,work=pendingSaves.current;assertOwner(owner);
    const data=await hubRequest('/api/hub/state/hub-preferences',{cache:'no-store',headers:{'X-Hub-User-Id':owner!}},readStateResponse);
    assertOwner(owner,work);
    stored.current=data;const fav=parseList(data.values.favorites),recent=parseList(data.values.recents),look=parseAppearance(data.values.appearance);
    favRef.current=fav;recentRef.current=recent;appearanceRef.current=look;
    setFavorites(fav);setRecents(recent);setAppearance(appearanceForRoute(look,explicitTheme.current));preferencesReady.current=true;preferenceSaveError.current=null;
  }
  async function checkHealth(){
    const owner=sessionRef.current?.userId,request=++healthRequest.current;setHealth('checking');setHealthError('');
    try{
      assertOwner(owner);
      await hubRequest('/api/hub/health',{cache:'no-store',headers:{'X-Hub-User-Id':owner!}},async response=>{
        const data=await response.json() as {ok?:boolean;database?:string;storage?:string};
        if(!response.ok||!data?.ok)throw Error(data?.database==='unavailable'?'云端存档暂时无法连接，请稍后重试。':data?.storage==='unavailable'?'文件空间暂时无法连接，请稍后重试。':'暂时无法确认保存服务，请重新连接。');
      });
      if(request===healthRequest.current)setHealth('ready');
    }catch(cause){if(request===healthRequest.current){setHealth('unavailable');setHealthError(friendly(cause));}}
  }
  async function initialize(verifyOnly=false){
    const request=++sessionRequest.current;
    let data:Session;
    try{data=await workspaceSession();}
    catch{
      if(request!==sessionRequest.current)return;
      setIdentityError('暂时无法核实账号，请重新连接。');
      if(!sessionRef.current){setHealth('unavailable');setReady(true);}
      return;
    }
    if(request!==sessionRequest.current)return;
    const previous=sessionRef.current;
    const changed=previous?previous.userId!==data.userId:readyRef.current;
    setIdentityError('');setSession(data);sessionRef.current=data;
    if(verifyOnly&&previous&&!changed)return;
    const attempt=++initializationId.current;setError('');setReady(false);setHealth('checking');setHealthError('');preferencesReady.current=false;
    if(changed)clearAccountState();
    try{
      if(previous&&!changed)await queue.current;
      if(attempt!==initializationId.current)return;
      if(data.authenticated){const checks=await Promise.allSettled([loadPreferences(),checkHealth()]);if(checks[0].status==='rejected')throw checks[0].reason;}
      else setHealth('signed-out');
      if(attempt===initializationId.current)setReady(true);
    }catch(cause){if(attempt===initializationId.current){setError(friendly(cause));setHealth('unavailable');setReady(true);}}
  }
  function persist(patch:PreferencePatch){
    if(!readyRef.current||importLock.current)return;
    if(!sessionRef.current){notify('请先重新连接以核实账号。');return;}
    if(sessionRef.current.authenticated&&!preferencesReady.current){setError('尚未核实当前偏好，请重新连接后再试。');return;}
    if(patch.favorites){favRef.current=patch.favorites;setFavorites(patch.favorites);}
    if(patch.recents){recentRef.current=patch.recents;setRecents(patch.recents);}
    if(patch.appearance){appearanceRef.current=patch.appearance;setAppearance(appearanceForRoute(patch.appearance,explicitTheme.current));}
    const owner=sessionRef.current?.userId;
    if(!sessionRef.current?.authenticated){if(patch.favorites)notify('已更新本次浏览的收藏。');return;}
    const saves=pendingSaves.current;
    saves.count++;setSaving(true);
    queue.current=queue.current.catch(()=>{}).then(async()=>{
      if(saves!==pendingSaves.current||preferenceSaveError.current)return;
      assertOwner(owner);
      const next={...stored.current.values,favorites:JSON.stringify(favRef.current),recents:JSON.stringify(recentRef.current),appearance:JSON.stringify(appearanceRef.current)};
      const write={values:next,expectedRevision:stored.current.revision};
      const data=await hubRequest('/api/hub/state/hub-preferences',{method:'PUT',headers:{'Content-Type':'application/json','X-Hub-User-Id':owner!},body:JSON.stringify(write)},response=>readStateResponse(response,write));
      if(saves!==pendingSaves.current)return;
      assertOwner(owner);stored.current=data;preferenceSaveError.current=null;
    }).catch(cause=>{
      if(saves===pendingSaves.current){preferencesReady.current=false;preferenceSaveError.current=friendly(cause);setError(preferenceSaveError.current);}
    }).finally(()=>{
      saves.count--;if(!saves.count&&saves===pendingSaves.current)setSaving(false);
    });
  }
  async function navigateTo(target:HubModule|null,nextSection?:string,mode:'push'|'pop'='push',nextTheme:HubThemeId|null=explicitTheme.current||appearanceRef.current.theme,nextSearch=routeSearch.current){
    if(navigationLock.current){if(mode==='pop')history.replaceState({},'',acceptedUrl.current);return false;}
    navigationLock.current=true;setNavigating(true);
    try{
      const studio=nextSection==='motion-studio'||(mode==='pop'&&!target&&nextSection==='play'&&location.hash==='#motion-studio');
      if(studio)nextSection='play';
      const previous=openRef.current;
      if(previous&&previous.id!==target?.id)await flushHubModule(frameRef.current?.contentWindow??null,previous.id,window.location.origin,shortGameRef.current===previous.id?'native':undefined);
      if(target&&!previous){catalogReturn.current={...catalogViewRef.current,search:searchRef.current?.value??catalogViewRef.current.search,scrollY:pendingCatalogScroll.current??Math.max(0,window.scrollY)};pendingCatalogScroll.current=null;}
      const returning=!target&&previous&&catalogReturn.current&&(!nextSection||(mode==='pop'&&nextSection===catalogReturn.current.section))?catalogReturn.current:null;
      openRef.current=target;setOpen(target);setFrameLoading(!!target&&target.id!==previous?.id);
      if(previous?.id!==target?.id){setModuleToolsOpen(false);setClassicGame(false);}
      if(returning){setSection(returning.section);setSearch(returning.search);pendingCatalogScroll.current=returning.scrollY;}
      else if(nextSection){
        if(searchRef.current)searchRef.current.value='';
        setSection(nextSection);setSearch('');pendingCatalogScroll.current=null;
      }
      const destinationSection=returning?.section||nextSection||catalogViewRef.current.section;
      const query=new URLSearchParams(sectionSearch(destinationSection,nextSearch));
      if(destinationSection==='show'||destinationSection==='portfolio'){
        const selected=mode==='pop'?workFor(query.get('work')).id:catalogViewRef.current.selectedWork;
        if(mode==='pop')setSelectedWork(selected);
        query.set('work',selected);
      }
      if(previous?.id!==target?.id){
        if(mode==='push'&&target?.id!==hometownId)query.delete('map');
        setToast(null);
        setMapPlace(hometownPlace(target?.id,query));
      }
      const url=moduleUrl(target,nextTheme,query.toString())+(studio?'#motion-studio':'');
      if(!target&&!returning&&nextSection&&!studio)window.scrollTo({top:0,behavior:'instant'});
      if(mode==='push')history.pushState({hubSection:destinationSection},'',url);
      else if(location.pathname+location.search+(location.hash||'')!==url)history.replaceState({hubSection:destinationSection},'',url);
      acceptedUrl.current=url;routeSearch.current=new URL(url,location.origin).search;explicitTheme.current=nextTheme;
      if(studio)setStudioRequest(count=>count+1);
      setAppearance(appearanceForRoute(appearanceRef.current,nextTheme));
      if(target&&target.id!==previous?.id&&catalogViewRef.current.section!=='show')persist({recents:[target.id,...recentRef.current.filter(id=>id!==target.id)].slice(0,8)});
      return true;
    }catch(cause){cancelHubModuleLeave(frameRef.current?.contentWindow??null,window.location.origin);if((cause as {name?:string})?.name!=='AbortError'){setError(friendly(cause));if(openRef.current)setModuleToolsOpen(true);}if(mode==='pop')history.replaceState({},'',acceptedUrl.current);return false;}
    finally{navigationLock.current=false;setNavigating(false);}
  }
  async function leaveFor(url:string){
    if(navigationLock.current)return;navigationLock.current=true;setNavigating(true);
    try{const current=openRef.current;if(current)await flushHubModule(frameRef.current?.contentWindow??null,current.id,location.origin,shortGameRef.current===current.id?'native':undefined);await queue.current;if(preferenceSaveError.current)throw Error('偏好尚未保存，暂时无法离开。'+preferenceSaveError.current);location.assign(url);}
    catch(cause){cancelHubModuleLeave(frameRef.current?.contentWindow??null,window.location.origin);if((cause as {name?:string})?.name!=='AbortError'){setError(friendly(cause));if(openRef.current)setModuleToolsOpen(true);}}
    // Cancelling a browser beforeunload prompt leaves this document alive;
    // location.assign does not reject or throw to tell us it was cancelled.
    finally{navigationLock.current=false;setNavigating(false);}
  }
  function closeModuleTools(){
    // A native export dialog must remain visible until its own close action runs.
    const dialog=moduleToolsRef.current?.querySelector<HTMLDialogElement>('dialog[open]');
    if(dialog){dialog.focus({preventScroll:true});return;}
    setModuleToolsOpen(false);
    if(moduleToolsButtonRef.current)moduleToolsButtonRef.current.focus({preventScroll:true});
    else if(openRef.current?.id==='novel-studio'){
      try{const control=frameRef.current?.contentDocument?.querySelector<HTMLElement>('[data-studio-action="hub"]');if(control){control.focus({preventScroll:true});return;}}catch{}
      frameRef.current?.focus({preventScroll:true});
    }
  }
  function toggleModuleTools(){if(moduleToolsOpen)closeModuleTools();else setModuleToolsOpen(true);}
  function changeTheme(id:HubThemeId){
    if((!inExhibition&&!readyRef.current)||navigationLock.current||importLock.current)return;
    explicitTheme.current=id;
    const url=moduleUrl(openRef.current,id,routeSearch.current)
      +(!openRef.current&&section==='play'&&location.hash==='#motion-studio'?location.hash:'');
    history.replaceState({...history.state},'',url);acceptedUrl.current=url;routeSearch.current=new URL(url,location.origin).search;
    setAppearance(appearanceForRoute(appearanceRef.current,id));
    if(!inExhibition)persist({appearance:{...appearanceRef.current,theme:id}});
  }
  function rememberCozyRoom(room:ModuleCategory|null){cozyRoom.current=room;}
  function exploreCatalog(){
    if((explicitTheme.current||appearanceRef.current.theme)==='cozy')setCozyDirectoryOpen(true);
    catalogFocusRequested.current=true;setCatalogRequest(current=>current+1);
  }
  function launch(module:HubModule,request=''){
    const place=module.id===hometownId?requestedMapPlace(request):null;
    if(place)void navigateTo(module,undefined,'push',appearance.theme,'map='+place);
    else void navigateTo(module);
  }
  function selectSection(next:string){
    if(next==='all')setCozyDirectoryOpen(false);
    if(next==='astra'||next==='music-box')setInstrumentReturn('play');
    void navigateTo(null,next==='games'?'play':next);
  }
  function chooseWork(id:WorkId){
    if(navigationLock.current)return;
    setSelectedWork(id);
    const query=new URLSearchParams(sectionSearch(section,routeSearch.current));
    query.set('work',id);
    const url=moduleUrl(null,appearance.theme,query.toString());
    history.replaceState({...history.state,hubSection:section},'',url);
    acceptedUrl.current=url;
    routeSearch.current=new URL(url,location.origin).search;
  }
  function keepArtwork(path:string){
    if(navigationLock.current||(section!=='porcelain'&&section!=='music-box'))return;
    const query=new URL(path,location.origin).searchParams;
    if(query.get('demo')!==section)return;
    const via=section==='porcelain'?porcelainReturn(routeSearch.current):'play';
    if(via!=='play')query.set('via',via);
    const url=moduleUrl(null,explicitTheme.current,query.toString());
    history.replaceState({...history.state,hubSection:section},'',url);
    acceptedUrl.current=url;
    routeSearch.current=new URL(url,location.origin).search;
  }
  function tryInstrument(pattern?:string,destination:'astra'|'music-box'='astra') {
    setInstrumentReturn(section==='show'?'show':'portfolio');
    const query=new URLSearchParams();
    if(pattern)query.set('lens',pattern);
    void navigateTo(null,destination,'push',appearance.theme,query.toString());
  }
  async function shareCollection(){
    const href=new URL(portfolioPath(appearance.theme,selectedWork),location.origin).href;
    try {await navigator.clipboard.writeText(href);if(!openRef.current)notify('作品集链接已复制，访客可直接体验。');}
    catch {if(!openRef.current)window.prompt('复制公开作品集链接',href);}
  }
  async function share(module?:HubModule){
    const target=new URL(moduleUrl(module??null,appearance.theme,sectionSearch(module?.space??section,'')),location.origin);
    const place=module?.id===hometownId&&openRef.current?.id===hometownId?mapPlace:undefined;
    if(place)target.searchParams.set('map',place);
    const url=target.href,source=openRef.current;
    try {await navigator.clipboard.writeText(url);if(openRef.current===source)notify('分享链接已复制',place);return true;}
    catch {if(openRef.current===source)window.prompt('复制分享链接',url);return false;}
  }
  function accountPath(signOut=false){
    const path=location.pathname+location.search+location.hash;
    const base=process.env.WORKSPACE_TARGET==='vercel'
      ? '/auth/workspace?action='+(signOut?'signout':'signin')+'&'
      : (signOut?'/signout-with-chatgpt?':'/signin-with-chatgpt?');
    return base+'return_to='+encodeURIComponent(path);
  }
  function toggleFavorite(id:string){persist({favorites:favRef.current.includes(id)?favRef.current.filter(item=>item!==id):[...favRef.current,id]});}
  function acceptMapMessage(event:MessageEvent){
    const app=openRef.current,frame=frameRef.current;
    if(navigationLock.current||app?.id!==hometownId||!frame?.contentWindow||
      event.origin!==location.origin||event.source!==frame.contentWindow||frame.dataset.module!==app.id)return;
    const input:unknown=event.data;
    if(!input||typeof input!=='object'||Array.isArray(input)||!('type' in input)||
      input.type!=='hub:hometown-map'||!('map' in input))return;
    const place=parseMapPlace(input.map);
    if(input.map!==null&&!place)return;
    const query=new URLSearchParams(routeSearch.current);
    if(place===hometownPlace(app.id,query))return;
    if(place)query.set('map',place);
    else query.delete('map');
    const url=moduleUrl(app,explicitTheme.current,query.toString());
    history.replaceState({...history.state},'',url);
    acceptedUrl.current=url;
    routeSearch.current=new URL(url,location.origin).search;
    setToast(current=>current?.sharedPlace===undefined?current:null);
    setMapPlace(place);
  }

  function frameLoaded(){
    setFrameLoading(false);
    setLegacyNovelPage(openRef.current?.id==='novel-studio'&&hubStorageMode('novel-studio',frameRef.current?.contentWindow)==='bridge');
    synchronizeFrameAppearance();
  }
  function synchronizeFrameAppearance(){
    applyFrameAppearance(frameRef.current,frameAppearanceRef.current);
  }
  useEffect(synchronizeFrameAppearance,[appearance.theme,appearance.motion,reducedMotion,open]);

  const receiveMap=useEffectEvent(acceptMapMessage);
  const restoreFrame=useEffectEvent(frameLoaded);
  const restoreNavigation=useEffectEvent(navigateTo);
  const connectAccount=useEffectEvent(initialize);
  useEffect(()=>{
    const initialUrl=new URL(location.href),initial=initialUrl.searchParams.get('app'),selected=initial?moduleById(initial)||null:null;
    const place=hometownPlace(selected?.id,initialUrl.searchParams);
    if(initialUrl.searchParams.has('map')&&!place){
      initialUrl.searchParams.delete('map');
      history.replaceState({...history.state},'',initialUrl);
    }
    explicitTheme.current=parseThemeId(initialUrl.searchParams.get('style'));routeSearch.current=initialUrl.search;
    setAppearance(appearanceForRoute(appearanceRef.current,explicitTheme.current));
    openRef.current=selected;setOpen(selected);acceptedUrl.current=location.pathname+location.search+location.hash;
    // A deep-linked iframe may have finished before React attached its load listener.
    const initialDocument=frameRef.current?.contentDocument;
    if(selected&&initialDocument?.readyState==='complete'&&initialDocument.URL!=='about:blank')restoreFrame();
    const pop=(event:PopStateEvent)=>{const url=new URL(location.href),id=url.searchParams.get('app');void restoreNavigation(id?moduleById(id)||null:null,event.state?.hubSection||routeSection(url.searchParams.get('space')??(id?moduleById(id)?.space:null),url.searchParams.get('demo'),url.searchParams.get('view')),'pop',parseThemeId(url.searchParams.get('style')),url.search);};
    const unload=(event:BeforeUnloadEvent)=>{
      if(pendingSaves.current.count||preferenceSaveError.current){event.preventDefault();event.returnValue='';return;}
      const current=openRef.current;
      if(!current||shortGameRef.current===current.id||hubStorageMode(current.id,frameRef.current?.contentWindow)==='native')return;
      const frame=frameRef.current?.contentWindow??null;
      if(isEmptyModuleLaunch(frame,location.origin))return;
      const bridge=findModuleStorage(frame,current.id,location.origin)?.bridge;
      if(!bridge||bridge.canLeaveWithoutSaving===true||bridge.status.state==='saved'||(bridge.guest&&bridge.status.state==='guest'))return;
      event.preventDefault();event.returnValue='';
    };
    const motion=matchMedia('(prefers-reduced-motion: reduce)'),syncMotion=()=>setReducedMotion(motion.matches),visibility=()=>setPageVisible(!document.hidden),syncFullscreen=()=>setFullscreen(!!document.fullscreenElement);
    syncMotion();visibility();setCanFullscreen(!!document.fullscreenEnabled);
    addEventListener('popstate',pop);addEventListener('beforeunload',unload);motion.addEventListener('change',syncMotion);
    document.addEventListener('visibilitychange',visibility);document.addEventListener('fullscreenchange',syncFullscreen);
    return()=>{removeEventListener('popstate',pop);removeEventListener('beforeunload',unload);motion.removeEventListener('change',syncMotion);document.removeEventListener('visibilitychange',visibility);document.removeEventListener('fullscreenchange',syncFullscreen);if(toastTimer.current)clearTimeout(toastTimer.current);};
  },[]);
  useEffect(()=>{
    if(inExhibition)return;
    const verify=()=>{void connectAccount(true);};
    const visible=()=>{if(!document.hidden)verify();};
    const restored=(event:PageTransitionEvent)=>{if(event.persisted)verify();};
    const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('hub:session'):null;
    if(channel){
      // A sibling tab can request a server check. It cannot supply the account.
      channel.onmessage=event=>{if(event.data==='verify')verify();};
      channel.postMessage('verify');
    }
    verify();
    addEventListener('focus',verify);addEventListener('online',verify);addEventListener('pageshow',restored);
    document.addEventListener('visibilitychange',visible);
    return()=>{
      channel?.close();removeEventListener('focus',verify);removeEventListener('online',verify);removeEventListener('pageshow',restored);
      document.removeEventListener('visibilitychange',visible);
    };
  },[inExhibition]);
  useEffect(()=>{
    const shortcut=(event:KeyboardEvent)=>{
      if(!open && section!=='lantern' && section!=='show' && canOpenHubCommands(event)){event.preventDefault();setCommandsOpen(true);}
    };
    addEventListener('keydown',shortcut);return()=>removeEventListener('keydown',shortcut);
  },[open,section]);
  useEffect(()=>{
    if(!catalogFocusRequested.current||open||section==='data'||!searchRef.current)return;
    catalogFocusRequested.current=false;
    document.getElementById('hub-catalog')?.scrollIntoView({behavior:reducedMotion?'instant':'smooth',block:'start'});
    searchRef.current.focus({preventScroll:true});
  },[catalogRequest,cozyDirectoryOpen,open,section,reducedMotion]);
  useEffect(()=>{
    if(open||pendingCatalogScroll.current===null)return;
    const top=pendingCatalogScroll.current,frame=requestAnimationFrame(()=>{if(!openRef.current){window.scrollTo({top,behavior:'instant'});pendingCatalogScroll.current=null;}});
    return()=>cancelAnimationFrame(frame);
  },[open,section,search]);
  useEffect(()=>{if(moduleToolsOpen)moduleBackRef.current?.focus({preventScroll:true});},[moduleToolsOpen]);
  useEffect(()=>{
    const root=document.documentElement, previous=root.dataset.theme, previousBackground=root.style.getPropertyValue('--hub-document-bg');
    root.dataset.theme=appearance.theme;
    root.style.setProperty('--hub-document-bg',themeById(appearance.theme).colors.background);
    return ()=>{
      if(previous)root.dataset.theme=previous;else delete root.dataset.theme;
      if(previousBackground)root.style.setProperty('--hub-document-bg',previousBackground);else root.style.removeProperty('--hub-document-bg');
    };
  },[appearance.theme]);
  useEffect(()=>{
    if(!calendarFocusRequest || calendarFocusHandled.current===calendarFocusRequest || open || section!=='personal' || search.trim())return;
    const frame=requestAnimationFrame(()=>{
      const control=document.querySelector<HTMLElement>('#hub-workspace-calendar [data-calendar-quick-add]');
      if(!control)return;
      calendarFocusHandled.current=calendarFocusRequest;
      control.scrollIntoView({block:'center',behavior:'instant'});
      control.focus({preventScroll:true});
    });
    return ()=>cancelAnimationFrame(frame);
  },[calendarFocusRequest,open,section,search,ready]);
  useEffect(()=>{
    const message=(event:MessageEvent)=>{
      if(event.data?.type==='hub:hometown-map'){receiveMap(event);return;}
      if(event.origin===location.origin&&event.source===frameRef.current?.contentWindow&&event.data?.type==='hub:presentation-ready'){
        synchronizeFrameAppearance();
        return;
      }
      const action=moduleNavigationAction(event,frameRef.current?.contentWindow??null,window.location.origin,openRef.current?.id??null);
      if(action==='hub:open-menu')setModuleToolsOpen(true);
      else if(action==='hub:return')void restoreNavigation(null);
    };
    addEventListener('message',message);return()=>removeEventListener('message',message);
  },[]);
  useEffect(()=>{
    if(open&&shellRef.current)return installImmersiveViewport(shellRef.current);
  },[open,identityVersion]);
  useEffect(()=>{
    if(!open&&document.fullscreenElement===shellRef.current)void document.exitFullscreen().catch(()=>{});
  },[open]);
  useEffect(()=>{if(backup&&!backupDialogRef.current?.open)backupDialogRef.current?.showModal();else if(!backup)backupDialogRef.current?.close();},[backup]);
  useEffect(()=>{if(backupIssue)backupAlert.current?.scrollIntoView({block:'center',behavior:'instant'});},[backupIssue]);

  function expireFileSession(){
    if(session?.userId!==sessionRef.current?.userId)return;
    ++sessionRequest.current;++initializationId.current;setIdentityError('');
    const guest:Session={authenticated:false,login:sessionRef.current?.login};
    sessionRef.current=guest;setSession(guest);preferencesReady.current=false;
    clearAccountState();setHealth('signed-out');setHealthError('');
    setError('登录状态已变更，请重新连接。');
  }
  async function exportBackup(){
    const owner=sessionRef.current?.userId,work=pendingSaves.current;
    setExporting(true);
    if(backupIssue?.action==='export')setBackupIssue(null);
    try{
      assertOwner(owner);
      const blob=await hubRequest('/api/hub/export',{cache:'no-store',headers:{'X-Hub-User-Id':owner!}},readBackupResponse,60_000);
      assertOwner(owner,work);
      const url=URL.createObjectURL(blob),link=document.createElement('a');
      link.href=url;link.download='工作空间-存档备份-'+new Date().toISOString().slice(0,10)+'.json';
      link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('存档备份已导出。');
    }catch(cause){
      if(work===pendingSaves.current)setBackupIssue(current=>current?.action==='review'?
        {...current,text:'导出未完成，待核对的导入项已保留。'}:{action:'export',text:friendly(cause)});
    }
    finally{if(work===pendingSaves.current)setExporting(false);}
  }
  async function previewBackupRaw(input:string|BackupEntry[]){
    if(previewLock.current||importLock.current)throw Error('正在处理另一份存档，请稍后再试。');
    const work=pendingSaves.current,owner=sessionRef.current?.userId;
    previewLock.current=true;setReadingBackup(true);setBackup(null);setBackupIssue(null);
    try{
      const parsed=typeof input==='string'?parseBackupText(input,legacyGame==='auto'?undefined:legacyGame):{entries:input,warnings:backupWarnings};
      await queue.current;assertOwner(owner,work);
      if(!preferencesReady.current)throw Error('请先重新连接，核对当前工作空间偏好后再导入。');
      const matched=new Set<string>();
      const preview=await prepareBackupPreview(parsed.entries,async id=>{
        const state=await hubRequest('/api/hub/state/'+encodeURIComponent(id),{cache:'no-store',headers:{'X-Hub-User-Id':owner!}},readStateResponse);
        if(typeof input!=='string'){
          const entry=input.find(item=>item.moduleId===id)!;
          if(Object.entries(entry.values).every(([key,value])=>state.values[key]===value))matched.add(id);
        }
        return state;
      });
      assertOwner(owner,work);
      if(matched.has(WORKSPACE_CALENDAR_MODULE_ID)){await calendar.reloadAfterImport();assertOwner(owner,work);}
      if(matched.size===preview.length){notify('云端已包含其余内容，无需再次导入。');return;}
      backupOwner.current=owner;
      setBackupWarnings(matched.size?[...parsed.warnings,matched.size+' 项已在云端，已跳过。']:parsed.warnings);
      setBackup(preview.filter(item=>!matched.has(item.moduleId)));
    }catch(cause){
      if(typeof input==='string')throw cause;
      if(work===pendingSaves.current)setBackupIssue({action:'review',items:input,text:friendly(cause)});
    }finally{if(work===pendingSaves.current){previewLock.current=false;setReadingBackup(false);}}
  }
  async function readBackup(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    const owner=sessionRef.current?.userId,work=pendingSaves.current;
    try{
      if(file.size>maxBackupBytes)throw Error('备份文件超过 34 MiB，请分批导入。');
      const raw=await file.text();assertOwner(owner,work);
      await previewBackupRaw(raw);
    }catch(cause){if(work===pendingSaves.current)setBackupIssue({action:'choose',text:friendly(cause)});}
  }
  async function importBackup(){
    if(!backup||importLock.current)return;importLock.current=true;setImporting(true);
    let completed=0,checkPreferences=false,importedCalendar=false;
    const owner=backupOwner.current,work=pendingSaves.current;
    try{
      assertOwner(owner);await queue.current;assertOwner(owner,work);
      if(!preferencesReady.current)throw Error('工作空间偏好需要重新连接后再核对。');
      for(const item of backup){
        if(item.moduleId==='hub-preferences')checkPreferences=true;
        const write={moduleId:item.moduleId,values:item.mergedValues,expectedRevision:item.expectedRevision};
        await hubRequest('/api/hub/import',{method:'POST',headers:{'Content-Type':'application/json','X-Hub-User-Id':owner!},body:JSON.stringify(write)},response=>readStateResponse(response,write));
        assertOwner(owner,work);completed++;
        if(item.moduleId===WORKSPACE_CALENDAR_MODULE_ID)importedCalendar=true;
      }
      notify('已导入 '+completed+' 项存档。');
    }catch(cause){
      if(work===pendingSaves.current)setBackupIssue({
        action:'review',items:backup.slice(completed).map(({moduleId,values})=>({moduleId,values})),
        text:'已确认导入 '+completed+' 项，其余已暂停。'+friendly(cause),
      });
    }finally{
      if(work===pendingSaves.current){
        setBackup(null);
        if(checkPreferences){
          try{await loadPreferences();}
          catch{if(work===pendingSaves.current){preferencesReady.current=false;setError(message=>message+' 工作空间偏好需要重新连接后才能继续保存。');}}
        }
        try{if(importedCalendar&&work===pendingSaves.current)await calendar.reloadAfterImport();}
        catch(cause){if(work===pendingSaves.current)setError(message=>[message,'已导入的日历需要重新读取。'+friendly(cause)].filter(Boolean).join(' '));}
        finally{if(work===pendingSaves.current){importLock.current=false;setImporting(false);}}
      }
    }
  }
  async function toggleFullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await shellRef.current?.requestFullscreen();}catch{setError('当前浏览器无法进入全屏，请使用新窗口打开。');setModuleToolsOpen(true);}}

  const theme=themeById(appearance.theme),moving=appearance.motion&&!reducedMotion&&pageVisible&&!open&&theme.motion.supported;
  const recentModules=recents.map(moduleById).filter((m):m is HubModule=>Boolean(m&&!m.archived));
  const calendar=useWorkspaceCalendar(session,ready);
  function calendarShortcut(text:string){
    const capture=calendar.prepareCapture(text);
    if(!capture?.apply)return capture&&{label:capture.label};
    const apply=capture.apply;
    return {label:capture.label,async open(){
      if(!await navigateTo(null,'personal')||sessionRef.current?.userId!==session?.userId)return;
      apply();
      setCalendarFocusRequest(value=>value+1);
    }};
  }
  async function openToday(){
    if(section!=='personal'||search.trim())if(!await navigateTo(null,'personal'))return;
    calendar.goToday();
    setCalendarFocusRequest(value=>value+1);
  }
  function toggleMotion(){persist({appearance:{...appearanceRef.current,motion:!appearanceRef.current.motion}});}
  const hasIssue=!!(error||healthError);
  const status=!ready||health==='checking'?'正在连接':saving?'正在保存偏好':hasIssue?'连接需要留意':session?.authenticated&&health==='ready'?'工作空间已连接':session?.authenticated?'保存服务待确认':'尚未登录';
  const ownerOnly=session?.login==='owner';
  const signInLabel=ownerOnly?'站主登录':session?.login==='chatgpt'?'使用 ChatGPT 登录':'登录工作空间';
  const busy=navigating||importing;
  const controlsDisabled=(!inExhibition&&!ready)||busy;
  const sectionLabel=section==='favorites'?'我的收藏':section==='data'?'文件与存档':section==='all'?'工作台':hubSpaces.find(item=>item.id===spaceFor(section))?.name;
  const cozyHome=!open&&theme.id==='cozy'&&section==='all';
  const gameOpen=open?.category==='games';
  const shareConfirmation=open?.id===hometownId&&toast?.sharedPlace===mapPlace?toast.message:null;
  const gameStarting=gameOpen&&(!ready||(!inShortGame&&frameLoading));
  const moduleMenu=open&&(open.id!=='novel-studio'||legacyNovelPage)&&(
    <button ref={moduleToolsButtonRef} type="button" className={'hub-module-launcher'+(hasIssue?' has-issue':'')}
      onClick={toggleModuleTools} disabled={!ready||navigating||gameStarting} title="工作台菜单"
      aria-label={moduleToolsOpen?'收起工作台菜单':hasIssue?'打开工作台菜单，连接需要留意':'打开工作台菜单'}
      aria-expanded={moduleToolsOpen} aria-controls="hub-module-tools">
      <Menu size={21}/>{hasIssue&&<span className="hub-module-alert-dot" aria-hidden="true"/>}
    </button>
  );
  const sceneProps={motion:moving,recentModules,onLaunch:launch,onExplore:exploreCatalog,onSelectCategory:selectSection,onOpenData:()=>selectSection('data'),disabled:controlsDisabled};

  return <PreviewSession owner={session?.authenticated?session.userId:undefined}>
  <div key={identityVersion} ref={shellRef} data-exhibition={inExhibition||undefined} className={'hub-shell theme-'+theme.id+(open?' module-open':'')+(open?.id==='novel-studio'&&!legacyNovelPage?' module-native-navigation':'')+(cozyHome?' cozy-space-open':'')+(cozyHome&&cozyDirectoryOpen?' cozy-directory-open':'')} style={themeVariables(theme) as CSSProperties} data-theme={theme.id} data-motion={moving?'on':'off'}>
    <a className="hub-skip" href="#hub-main">跳到主要内容</a>
    {theme.id==='kinetic'&&!open&&<KineticMotion motion={moving} viewKey={section+'|'+search+'|'+favorites.join(',')}/>}
    {inExhibition&&<header className="works-mast">
      <button type="button" className="hub-wordmark" onClick={()=>selectSection('all')} aria-label="丁康的工作空间，返回工作台">
        <span className="hub-monogram" aria-hidden="true">D</span><span>丁康</span>
      </button>
      <HubThemeSwitcher theme={theme} onSelect={item=>changeTheme(item.id)}/>
      <button className="works-entry" onClick={()=>selectSection('all')}>工作台<ArrowUpRight size={17}/></button>
    </header>}
    {!open&&!inExhibition&&<header className="hub-topbar">
      <button className="hub-wordmark" onClick={()=>{selectSection('all');window.scrollTo({top:0,behavior:moving?'smooth':'instant'});}} disabled={navigating} aria-label="丁康的工作空间，返回工作台">
        <span className="hub-monogram" aria-hidden="true">D</span><span>丁康<span className="hub-wordmark-long">工作空间</span></span>
      </button>
      <nav className="hub-topnav" aria-label="主导航">
        {hubSpaces.map(item=>{
          const selected=section!=='all'&&item.id===spaceFor(section);
          const Icon=spaceIcons[item.id];
          return <button type="button" key={item.id} data-space={item.id} aria-current={selected?'page':undefined} onClick={()=>selectSection(item.id)} disabled={navigating}>{theme.id==='classic'&&<Icon aria-hidden="true" size={19}/>}{item.name}</button>;
        })}
        {theme.id==='classic'&&<div className="classic-tools">
          <button type="button" aria-pressed={section==='favorites'} onClick={()=>selectSection('favorites')}><Star size={19}/>我的收藏</button>
          <button type="button" aria-pressed={section==='data'} onClick={()=>selectSection('data')}><FolderOpen size={19}/>文件与存档</button>
        </div>}
      </nav>
      {theme.id==='classic'&&<div className="classic-path">
        <button type="button" onClick={()=>selectSection('all')}>工作空间</button><ChevronRight size={16}/>
        <span>{sectionLabel}</span>
      </div>}
      <div className="hub-top-actions">
        <button type="button" className="hub-command-trigger" aria-haspopup="dialog" aria-label="打开命令面板" title="搜索应用和操作" onClick={()=>setCommandsOpen(true)}>
          <Search size={17}/><span>搜索应用或操作</span><kbd>{appleKeys?'⌘ K':'Ctrl K'}</kbd>
        </button>
        {section==='all'&&<button className="hub-works-link" type="button" title="分享作品集" aria-label="分享作品集" onClick={()=>void shareCollection()}><Share2 size={17}/><span>分享作品集</span></button>}
        <HubThemeSwitcher theme={theme} disabled={controlsDisabled||readingBackup} onSelect={item=>changeTheme(item.id)}/>
        <button type="button" className="hub-motion-trigger" title="动效开关" aria-label="场景动效开关" aria-pressed={appearance.motion&&!reducedMotion}
          disabled={controlsDisabled||reducedMotion} onClick={toggleMotion}>{moving?<Pause size={16}/>:<Sparkles size={16}/>}</button>
        <button type="button" className="hub-account-trigger" disabled={!ready} aria-label={'外观与账号，'+status} title={status+' · 外观与账号'} onClick={()=>settingsRef.current?.showModal()}>
          <span className="hub-health-dot" data-state={hasIssue?'unavailable':saving?'checking':health} role="status" aria-label={status}/>
          <span className="hub-account-label">{session?.displayName||'账号'}</span><SlidersHorizontal size={17}/>
        </button>
        <button type="button" className="hub-mobile-menu-trigger" popoverTarget="hub-mobile-nav" aria-label="导航与账号"><Menu size={17}/>
          <span className="hub-health-dot" data-state={hasIssue?'unavailable':saving?'checking':health} aria-label={status}/></button>
      </div>
      <nav id="hub-mobile-nav" className="hub-mobile-nav" popover="auto" aria-label="移动导航">
        {[{id:'all',name:'工作台'},{id:'favorites',name:'我的收藏'},{id:'data',name:'数据中心'}].map(item=>
          <button type="button" key={item.id} popoverTarget="hub-mobile-nav" popoverTargetAction="hide" onClick={()=>selectSection(item.id)}>{item.name}</button>)}
        <button type="button" popoverTarget="hub-mobile-nav" popoverTargetAction="hide" onClick={()=>void shareCollection()}>分享作品集</button>
        <button type="button" popoverTarget="hub-mobile-nav" popoverTargetAction="hide" disabled={!ready} onClick={()=>settingsRef.current?.showModal()}>外观与账号</button>
        <FeedbackTrigger/>
      </nav>
    </header>}
    {!open&&!inExhibition&&commandsOpen&&<HubCommandPalette disabled={controlsDisabled} recentIds={recents} currentTheme={theme.id} onTheme={changeTheme}
      calendarShortcut={calendarShortcut} onToday={()=>void openToday()} onMotion={toggleMotion} motionDisabled={reducedMotion} onClose={()=>setCommandsOpen(false)} onLaunch={launch} onSection={selectSection}/>}
    {!open&&!inExhibition&&(error||healthError)&&<div className="hub-error" role="alert"><AlertCircle size={21}/><p>{error||healthError}</p><button onClick={()=>void initialize()} disabled={!ready}><RefreshCw size={16}/>重新连接</button>{error&&<button className="hub-icon-button" onClick={()=>setError('')} aria-label="关闭提示"><X size={18}/></button>}</div>}

    <main id="hub-main">
      {open?<div className="hub-app-stage" data-game={gameOpen||undefined}>
        {gameOpen?<nav className="hub-game-bar" aria-label="游戏操作" aria-busy={gameStarting}>
          <button type="button" className="hub-game-back" onClick={()=>void navigateTo(null)} disabled={gameStarting||navigating} aria-label="返回" title="返回">
            {gameStarting||navigating?<LoaderCircle size={19} className="hub-spin"/>:<ChevronLeft size={20}/>}<span>{gameStarting?'加载中':'返回'}</span>
          </button>
          <strong aria-live="polite">{shareConfirmation??open.name}</strong>
          <button type="button" disabled={gameStarting} onClick={()=>void share(open)} title={shareConfirmation??'分享游戏'} aria-label="分享游戏">
            {shareConfirmation?<Check size={18}/>:<Share2 size={18}/>}
          </button>
          {moduleMenu}
        </nav>:moduleMenu}
        <section ref={moduleToolsRef} id="hub-module-tools" className="hub-module-tools" hidden={!moduleToolsOpen} aria-label="工作台菜单" onKeyDown={event=>{if(event.key==='Escape'&&!(event.target as HTMLElement).closest('dialog[open]')){event.preventDefault();event.stopPropagation();closeModuleTools();}}}>
          <div className="hub-module-tools-heading"><div><h1>{open.id==='novel-studio'?'工作空间':open.name}</h1></div><button className="hub-icon-button" onClick={closeModuleTools} aria-label="收起工作台菜单"><X size={21}/></button></div>
          <button ref={moduleBackRef} className="hub-module-return" onClick={()=>void navigateTo(null)} disabled={navigating}>{navigating?<LoaderCircle size={20} className="hub-spin"/>:<ChevronLeft size={21}/>}<span>{theme.id==='cozy'&&section==='all'?(cozyRoom.current?'返回房间':'返回基地'):'返回'+sectionLabel}</span></button>
          <div className="hub-module-controls">
            <button onClick={()=>settingsRef.current?.showModal()}><SlidersHorizontal size={19}/>外观与账号</button>
            <FeedbackTrigger/>
            {canFullscreen&&<button onClick={()=>void toggleFullscreen()}>{fullscreen?<Minimize2 size={19}/>:<Maximize2 size={19}/>}<span>{fullscreen?'退出浏览器全屏':'浏览器全屏'}</span></button>}
            <a href={moduleUrl(open,appearance.theme,routeSearch.current)} target="_blank" rel="noopener noreferrer"><ExternalLink size={19}/>新窗口打开</a>
            <button onClick={()=>void navigateTo(null,'data')} disabled={navigating}><FolderOpen size={19}/>文件与存档</button>
          </div>
          <div className="hub-module-preferences"><span className={'hub-connection '+(hasIssue?'warning':'')} role="status">{!ready||saving||health==='checking'?<LoaderCircle size={17} className="hub-spin"/>:health==='ready'&&!hasIssue?<CloudCheck size={17}/>:<CloudOff size={17}/>}<span>{status}</span></span></div>
          {(error||healthError)&&<div className="hub-error hub-module-error" role="alert"><AlertCircle size={20}/><p>{error||healthError}</p><button onClick={()=>void initialize()} disabled={!ready}><RefreshCw size={16}/>重新连接</button>{error&&<button className="hub-icon-button" onClick={()=>setError('')} aria-label="关闭提示"><X size={18}/></button>}</div>}
          {!inShortGame&&<HubStoragePanel key={open.id} moduleId={open.id} iframeRef={frameRef} className="hub-module-storage" signInLabel={signInLabel}/>}
        </section>
        <div className="hub-frame-wrap">
          {inShortGame?<ShortGame key={open.id} moduleId={open.id} paused={moduleToolsOpen||!pageVisible}
            reducedMotion={reducedMotion||!appearance.motion} onClassic={()=>{
              shortGameRef.current=null;
              setFrameLoading(true);
              setClassicGame(true);
            }}/>:
          <>{frameLoading&&<FrameLoading module={open} place={mapPlace}/>}<ModuleFrame key={open.id} module={open} place={mapPlace} visitor={session?.authenticated===false} teaching={(section==='portfolio'||section==='show')&&selectedWork==='agent'} frameRef={frameRef} onLoad={frameLoaded}/></>}
        </div>
      </div>:<>
        {cozyHome&&<div className="hub-cozy-space"><CozyBaseScene {...sceneProps} initialRoom={cozyRoom.current} onRoomChange={rememberCozyRoom} onQuickLaunch={()=>setCommandsOpen(true)} onOpenCalendar={()=>selectSection('personal')} onOpenGameHall={()=>selectSection('games')}/></div>}

        {section==='data'?<div className="hub-content hub-data-content">
          {!ready?<p role="status">正在确认账号…</p>:!session?<p role="status">核实账号后即可查看文件和存档。</p>:!session.authenticated||!session.userId?
            <GuestFiles ownerOnly={ownerOnly} login={signInLabel} onSignIn={()=>void leaveFor(accountPath())} onCalendar={()=>void openToday()}/>
          :<>
          <WorkspaceFiles key={session.userId} owner={session.userId} limitMiB={session.login?4:25}
            onRefresh={()=>void checkHealth()} onExpired={expireFileSession} onSaved={()=>notify('文件已保存。')}/>
          <section className="hub-backup" aria-labelledby="backup-section-title">
            <div className="hub-backup-intro"><div><h2 id="backup-section-title">应用存档</h2><p>导出已同步的应用存档和工作空间偏好。导入前，先核对内容。</p><p className="hub-scope-note">不包含应用内业务记录、附件或历史版本。论文、账单和对话等记录，在对应应用内管理。</p></div>
              <button className="hub-button" disabled={exporting||importing||readingBackup} onClick={()=>void exportBackup()}>
                {exporting?<LoaderCircle className="hub-spin" size={18}/>:<Download size={18}/>}
                {exporting?'正在导出':backupIssue?.action==='export'?'重试导出':'导出云端存档'}
              </button>
            </div>
            {backupIssue&&<div ref={backupAlert} role="alert" className="hub-error" style={{marginTop:18}}>
              <AlertCircle size={20}/><p style={{color:'inherit'}}>{backupIssue.text}</p>
              {backupIssue.action==='review'&&<button disabled={importing||exporting} onClick={()=>void previewBackupRaw(backupIssue.items)}><RefreshCw size={16}/>重新核对</button>}
              <button className="hub-icon-button" onClick={()=>setBackupIssue(null)} aria-label="关闭存档提示"><X size={18}/></button>
            </div>}
            <div className="hub-import-toolbar"><label>旧游戏存档来源<select value={legacyGame} onChange={event=>setLegacyGame(event.target.value)} disabled={readingBackup||importing}><option value="auto">自动识别</option>{GAME_IMPORT_METADATA.map(game=><option key={game.moduleId} value={game.moduleId}>{game.title}</option>)}</select></label><button className="hub-button primary" disabled={readingBackup||importing||exporting} onClick={()=>importRef.current?.click()}>{readingBackup?<LoaderCircle size={18} className="hub-spin"/>:<Upload size={18}/>} {readingBackup?'正在读取':'选择备份文件'}</button><input ref={importRef} type="file" accept=".json,application/json" hidden onChange={readBackup}/></div>
            <details className="hub-paste-disclosure"><summary>或粘贴 JSON 存档</summary><BackupPasteInput key={session.userId} onSubmitRaw={previewBackupRaw} disabled={!preferencesReady.current||importing||exporting} busy={readingBackup}/></details>
          </section>
          </>}
        </div>:<>
          <HubLaunchpad theme={theme} studioRequest={studioRequest} entrySearch={routeSearch.current} motion={isShowcase(section)?appearance.motion&&!reducedMotion:moving} section={section} search={search} searchRef={searchRef} favorites={favorites.filter(id=>!moduleById(id)?.archived)} recents={recents}
            disabled={controlsDisabled} allowPublicStudios={!ready&&!busy} hidden={cozyHome&&!cozyDirectoryOpen} onCloseDirectory={()=>setCozyDirectoryOpen(false)} onExplore={exploreCatalog}
            selectedWork={selectedWork} onSelectWork={chooseWork} onShareWorks={shareCollection}
            onEditArtwork={keepArtwork} onInstrument={tryInstrument} instrumentReturn={instrumentReturn}
            calendarShortcut={calendarShortcut} onSearch={setSearch} onSection={selectSection} onLaunch={launch} onFavorite={toggleFavorite} onShare={share} authenticated={!!session?.authenticated}/>
          {section==='personal'&&!search.trim()&&session&&<div id="hub-workspace-calendar" data-kinetic-section="true"><WorkspaceCalendar calendar={calendar} theme={theme.id} signInLabel={signInLabel} authenticated={session.authenticated} onSignIn={()=>void leaveFor(accountPath())}/></div>}
          {(section==='all'||section==='portfolio')&&!search.trim()&&(!cozyHome||cozyDirectoryOpen)&&<div className="hub-content"><HubArchive disabled={controlsDisabled} onLaunch={launch}/></div>}
        </>}
        {!inExhibition&&<footer className="hub-footer"><span className="hub-footer-name">丁康 · {theme.identity}</span><FeedbackTrigger/><button onClick={()=>selectSection('data')}>管理文件与存档<ArrowUpRight size={18}/></button></footer>}
      </>}
    </main>

    {toast&&toast.sharedPlace===undefined&&<div className="hub-toast" role="status"><Check size={20}/>{toast.message}</div>}

    <dialog ref={settingsRef} className="hub-dialog hub-settings" aria-labelledby="appearance-title">
      <div className="hub-dialog-heading"><h2 id="appearance-title">外观与账号</h2><button className="hub-icon-button" onClick={()=>settingsRef.current?.close()} aria-label="关闭外观设置"><X size={22}/></button></div>
      <div className="hub-theme-options" role="group" aria-label="工作空间外观">{hubThemes.map(item=><div className="hub-theme-option" key={item.id}><button className={appearance.theme===item.id?'selected':''} aria-pressed={appearance.theme===item.id} disabled={!ready||importing||readingBackup||navigating} onClick={()=>changeTheme(item.id)}><span className={'hub-theme-preview preview-'+item.id}>{item.scene.src&&<img src={item.scene.src} alt="" loading="lazy"/>}<span/><span/></span><strong>{item.name}{appearance.theme===item.id&&<Check size={18}/>}</strong></button><a className="hub-style-link" href={buildHubUrl(null,item.id,routeSearch.current)} target="_blank" rel="noopener noreferrer">独立打开<ArrowUpRight size={15}/></a></div>)}</div>
      <div className="hub-motion-control"><div><h3>场景动效</h3>{reducedMotion&&<p>已遵循系统的减少动效设置。</p>}</div><button className="hub-switch" role="switch" aria-checked={appearance.motion&&!reducedMotion&&theme.motion.supported} aria-label="场景动效" disabled={!ready||reducedMotion||!theme.motion.supported||importing||navigating} onClick={()=>persist({appearance:{...appearanceRef.current,motion:!appearanceRef.current.motion}})}><span/></button></div>
      <div className="hub-settings-account"><div><ShieldCheck size={21}/><span><strong>{session?.displayName||(ownerOnly?'访客体验':'工作空间')}</strong><small>{session?.authenticated?'外观随账号保存':ownerOnly?'外观和收藏在本次浏览中有效':'登录后保存外观与应用偏好'}</small></span></div><button className="hub-button" disabled={navigating} onClick={()=>{settingsRef.current?.close();void leaveFor(accountPath(!!session?.authenticated));}}>{session?.authenticated?<LogOut size={18}/>:<ArrowUpRight size={18}/>} {session?.authenticated?'退出':signInLabel}</button></div>
    </dialog>

    <dialog ref={backupDialogRef} className="hub-dialog hub-import-dialog" aria-labelledby="backup-title" onCancel={event=>{if(importing)event.preventDefault();else setBackup(null);}}>
      {backup&&<><div className="hub-dialog-heading"><h2 id="backup-title">确认这份存档</h2><button className="hub-icon-button" disabled={importing} onClick={()=>setBackup(null)} aria-label="关闭"><X size={22}/></button></div><p>包含 {backup.length} 项应用数据。同名记录使用备份内容，其他记录会保留。</p><div className="hub-import-list">{backup.map(item=><div key={item.moduleId}><span>{item.moduleId==='hub-preferences'?'工作空间偏好':item.moduleId==='hub-workspace-calendar'?'工作台日历':moduleById(item.moduleId)?.name}</span><small>{Object.keys(item.values).length} 项记录</small></div>)}</div>{backupWarnings.map((warning,index)=><p className="hub-import-warning" key={index}>{warning}</p>)}{error&&<p className="hub-import-warning" role="alert">{error}</p>}<p className="hub-import-note">建议先导出当前存档。预览后若存档更新，对应应用会停止导入；此前已成功导入的应用会保留。</p><div className="hub-dialog-actions"><button className="hub-button" disabled={importing} onClick={()=>setBackup(null)}>取消</button><button className="hub-button primary" disabled={importing} onClick={()=>void importBackup()}>{importing&&<LoaderCircle size={18} className="hub-spin"/>}{importing?'正在导入':'确认导入'}</button></div></>}
    </dialog>
  </div>
  </PreviewSession>;
}
