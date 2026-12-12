'use client';

import {use,useEffect,useRef,useState,type ChangeEvent,type CSSProperties} from 'react';
import {ArrowUpRight,ChevronLeft,CloudCheck,CloudOff,LoaderCircle,RefreshCw,Upload,Download,File,FileText,Image as ImageIcon,Music2,ShieldCheck,X,Sparkles,Pause,ExternalLink,Check,AlertCircle,FolderOpen,SlidersHorizontal,Maximize2,Minimize2,LogOut,Menu,Search,Share2} from 'lucide-react';
import {routeSection, sectionSearch, spaceFor} from '@/lib/hub/space-navigation';
import {hubSpaces,moduleById,type HubModule,type ModuleCategory} from '@/lib/hub/catalog';
import {hubThemes,defaultAppearance,parseAppearance,themeById,themeVariables,parseThemeId,appearanceForRoute,buildHubUrl,type HubThemeId,type HubAppearance} from '@/lib/hub/theme';
import {GAME_IMPORT_METADATA} from '@/lib/hub/legacy-import';
import {parseBackup,prepareBackupPreview,type BackupPreview} from '@/lib/hub/backup-preview';
import {useWorkspaceCalendar} from '@/lib/hub/use-workspace-calendar';
import {WORKSPACE_CALENDAR_MODULE_ID} from '@/lib/hub/workspace-calendar';
import WorkspaceCalendar from '@/components/WorkspaceCalendar';
import HubThemeSwitcher from '@/components/HubThemeSwitcher';
import HubCommandPalette from '@/components/HubCommandPalette';
import HubLaunchpad,{HubArchive} from '@/components/HubLaunchpad';
import ShortGame from '@/components/ShortGame';
import {shortGames} from '@/lib/short-games/registry';
import HubStoragePanel,{flushHubModule} from '@/components/HubStoragePanel';
import {findModuleStorage,hubStorageMode,cancelHubModuleLeave} from '@/lib/hub/storage-panel';
import {moduleNavigationAction} from '@/lib/hub/module-navigation';
import {applyFrameAppearance,canOpenHubCommands,installImmersiveViewport} from '@/components/hub-viewport';
import BackupPasteInput from '@/components/BackupPasteInput';
import {FeedbackTrigger} from '@/components/FeedbackEntry';
import KineticMotion from '@/components/KineticMotion';
import CozyBaseScene from '@/components/CozyBaseScene';
import {CalendarDays,PanelsTopLeft,Gamepad2,Star,ChevronRight} from 'lucide-react';

const spaceIcons={personal:CalendarDays,portfolio:PanelsTopLeft,play:Gamepad2};

type Session={authenticated:boolean;userId?:string;displayName?:string};
type Stored={values:Record<string,string>;revision:number;updatedAt?:string};
type FileItem={id:string;name:string;size:number;mimeType:string;createdAt:string};
type PreferencePatch={favorites?:string[];recents?:string[];appearance?:HubAppearance};
type Health='checking'|'ready'|'unavailable'|'signed-out';
type CatalogView={section:string;search:string;scrollY:number};
const parseList=(raw?:string):string[]=>{try{const value:unknown=JSON.parse(raw||'[]');return Array.isArray(value)?[...new Set(value.filter((item):item is string=>typeof item==='string'&&!!moduleById(item)))]:[];}catch{return [];}};
const sizeLabel=(size=0)=>size<1024?size+' B':size<1024*1024?(size/1024).toFixed(1)+' KB':(size/1024/1024).toFixed(1)+' MB';
const friendly=(error:unknown)=>error instanceof Error?error.message:'操作暂时没有完成，请重试。';
const moduleUrl=(module:HubModule|null,style:HubThemeId|null,search='')=>buildHubUrl(module?.id||null,style,search);
async function result<T=Stored>(response:Response):Promise<T>{
  const data=await response.json().catch(()=>({})) as {error?:string|{message?:string};message?:string};
  if(!response.ok)throw Error(response.status===401?'请先登录工作空间。':response.status===409?'另一处更新了这份数据，请重新连接后再试。':typeof data.error==='string'?data.error:data.error?.message||data.message||'操作暂时没有完成，请重试。');
  return data as T;
}
type RouteParams=Record<string,string|string[]|undefined>;
const firstRouteValue=(value:RouteParams[string])=>Array.isArray(value)?value[0]:value;

export default function Hub({searchParams}:{searchParams:Promise<RouteParams>}){
  const params=use(searchParams);
  const initialTheme=parseThemeId(firstRouteValue(params.style)),initialAppId=firstRouteValue(params.app);
  const initialModule=initialAppId?moduleById(initialAppId)||null:null;
  const [section,setSection]=useState(()=>routeSection(firstRouteValue(params.space)??initialModule?.space,firstRouteValue(params.demo),firstRouteValue(params.view))),[search,setSearch]=useState(''),[open,setOpen]=useState<HubModule|null>(initialModule);
  const [commandsOpen,setCommandsOpen]=useState(false);
  const [calendarFocusRequest,setCalendarFocusRequest]=useState(0);
  const [cozyDirectoryOpen,setCozyDirectoryOpen]=useState(false),[catalogRequest,setCatalogRequest]=useState(0);
  const [session,setSession]=useState<Session|null>(null),[favorites,setFavorites]=useState<string[]>([]),[recents,setRecents]=useState<string[]>([]);
  const [appearance,setAppearance]=useState<HubAppearance>(()=>appearanceForRoute(defaultAppearance,initialTheme)),[reducedMotion,setReducedMotion]=useState(true),[pageVisible,setPageVisible]=useState(true);
  const [saving,setSaving]=useState(false),[ready,setReady]=useState(false),[error,setError]=useState(''),[toast,setToast]=useState('');
  const appleKeys=ready&&/Mac|iPhone|iPad/.test(navigator.platform);
  const [health,setHealth]=useState<Health>('checking'),[healthError,setHealthError]=useState('');
  const [files,setFiles]=useState<FileItem[]|null>(null),[filesMore,setFilesMore]=useState(false),[fileError,setFileError]=useState(''),[fileRequest,setFileRequest]=useState(0),[uploading,setUploading]=useState(false);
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
  const explicitTheme=useRef<HubThemeId|null>(initialTheme),routeSearch=useRef('');
  const cozyRoom=useRef<ModuleCategory|null>(null),catalogFocusRequested=useRef(false);
  const catalogViewRef=useRef({section,search});catalogViewRef.current={section,search};
  const catalogReturn=useRef<CatalogView|null>(null),pendingCatalogScroll=useRef<number|null>(null);
  const stored=useRef<Stored>({values:{},revision:0}),sessionRef=useRef<Session|null>(null),preferencesReady=useRef(false);
  const preferenceSaveError=useRef<string|null>(null);
  const queue=useRef(Promise.resolve()),pendingSaves=useRef(0),favRef=useRef<string[]>([]),recentRef=useRef<string[]>([]),appearanceRef=useRef<HubAppearance>(defaultAppearance);
  const openRef=useRef<HubModule|null>(initialModule),navigationLock=useRef(false),acceptedUrl=useRef('/'),initializationId=useRef(0);
  const backupOwner=useRef<string|undefined>(undefined),previewLock=useRef(false),importLock=useRef(false);
  const frameRef=useRef<HTMLIFrameElement>(null),shellRef=useRef<HTMLDivElement>(null),searchRef=useRef<HTMLInputElement>(null);
  const moduleToolsRef=useRef<HTMLElement>(null),moduleToolsButtonRef=useRef<HTMLButtonElement>(null),moduleBackRef=useRef<HTMLButtonElement>(null);
  const uploadRef=useRef<HTMLInputElement>(null),importRef=useRef<HTMLInputElement>(null),settingsRef=useRef<HTMLDialogElement>(null),backupDialogRef=useRef<HTMLDialogElement>(null);
  const toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
  const calendarFocusHandled=useRef(0);

  function notify(message:string){setToast(message);if(toastTimer.current)clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setToast(''),4200);}
  function assertOwner(owner:string|undefined){if(!owner||owner!==sessionRef.current?.userId||!sessionRef.current?.authenticated)throw Error('账号已变化，请重新连接后再试。');}
  function clearAccountState(){
    stored.current={values:{},revision:0};preferenceSaveError.current=null;favRef.current=[];recentRef.current=[];appearanceRef.current={...defaultAppearance};
    setFavorites([]);setRecents([]);setAppearance(appearanceForRoute(defaultAppearance,explicitTheme.current));setFiles(null);setFilesMore(false);setFileError('');setBackup(null);
  }
  async function loadPreferences(){
    const owner=sessionRef.current?.userId;assertOwner(owner);
    const data=await result<Stored>(await fetch('/api/hub/state/hub-preferences',{cache:'no-store',headers:{'X-Hub-User-Id':owner!}}));assertOwner(owner);
    stored.current=data;const fav=parseList(data.values.favorites),recent=parseList(data.values.recents),look=parseAppearance(data.values.appearance);
    favRef.current=fav;recentRef.current=recent;appearanceRef.current=look;
    setFavorites(fav);setRecents(recent);setAppearance(appearanceForRoute(look,explicitTheme.current));preferencesReady.current=true;preferenceSaveError.current=null;
  }
  async function checkHealth(){
    const owner=sessionRef.current?.userId;setHealth('checking');setHealthError('');
    try{
      assertOwner(owner);const response=await fetch('/api/hub/health',{cache:'no-store',headers:{'X-Hub-User-Id':owner!}});
      const data=await response.json() as {ok?:boolean;database?:string;storage?:string};assertOwner(owner);
      if(!response.ok||!data.ok)throw Error(data.database==='unavailable'?'云端存档暂时无法连接，请稍后重试。':data.storage==='unavailable'?'文件空间暂时无法连接，请稍后重试。':'暂时无法确认保存服务，请重新连接。');
      setHealth('ready');
    }catch(cause){if(owner===sessionRef.current?.userId){setHealth('unavailable');setHealthError(friendly(cause));}}
  }
  async function initialize(){
    const attempt=++initializationId.current;setError('');setReady(false);setHealth('checking');setHealthError('');preferencesReady.current=false;
    await queue.current;
    try{
      const data=await result<Session>(await fetch('/api/hub/session',{cache:'no-store'}));
      if(attempt!==initializationId.current)return;
      if(data.userId!==sessionRef.current?.userId)clearAccountState();
      setSession(data);sessionRef.current=data;
      if(data.authenticated){const checks=await Promise.allSettled([loadPreferences(),checkHealth()]);if(checks[0].status==='rejected')throw checks[0].reason;}
      else{clearAccountState();setHealth('signed-out');}
      if(attempt===initializationId.current)setReady(true);
    }catch(cause){if(attempt===initializationId.current){setError(friendly(cause));setHealth('unavailable');setReady(true);}}
  }
  function persist(patch:PreferencePatch){
    if(!readyRef.current||importLock.current)return;
    if(sessionRef.current?.authenticated&&!preferencesReady.current){notify('尚未读取当前偏好，请重新连接后再试。');return;}
    if(patch.favorites){favRef.current=patch.favorites;setFavorites(patch.favorites);}
    if(patch.recents){recentRef.current=patch.recents;setRecents(patch.recents);}
    if(patch.appearance){appearanceRef.current=patch.appearance;setAppearance(appearanceForRoute(patch.appearance,explicitTheme.current));}
    const owner=sessionRef.current?.userId;
    if(!sessionRef.current?.authenticated){if(patch.favorites)notify('本次浏览已更新收藏，登录后可同步。');return;}
    pendingSaves.current++;setSaving(true);
    queue.current=queue.current.catch(()=>{}).then(async()=>{
      assertOwner(owner);
      const next={...stored.current.values,favorites:JSON.stringify(favRef.current),recents:JSON.stringify(recentRef.current),appearance:JSON.stringify(appearanceRef.current)};
      const data=await result<Stored>(await fetch('/api/hub/state/hub-preferences',{method:'PUT',headers:{'Content-Type':'application/json','X-Hub-User-Id':owner!},body:JSON.stringify({values:next,expectedRevision:stored.current.revision})}));
      assertOwner(owner);stored.current=data;preferenceSaveError.current=null;
    }).catch(cause=>{if(owner===sessionRef.current?.userId){preferenceSaveError.current=friendly(cause);setError(preferenceSaveError.current);}}).finally(()=>{pendingSaves.current--;if(!pendingSaves.current)setSaving(false);});
  }
  async function navigateTo(target:HubModule|null,nextSection?:string,mode:'push'|'pop'='push',nextTheme:HubThemeId|null=explicitTheme.current||appearanceRef.current.theme,nextSearch=routeSearch.current){
    if(navigationLock.current){if(mode==='pop')history.replaceState({},'',acceptedUrl.current);return false;}
    navigationLock.current=true;setNavigating(true);
    try{
      const previous=openRef.current;
      if(previous&&previous.id!==target?.id)await flushHubModule(frameRef.current?.contentWindow??null,previous.id,window.location.origin,shortGameRef.current===previous.id?'native':undefined);
      if(target&&!previous){catalogReturn.current={...catalogViewRef.current,scrollY:pendingCatalogScroll.current??Math.max(0,window.scrollY)};pendingCatalogScroll.current=null;}
      const returning=!target&&previous&&catalogReturn.current&&(!nextSection||(mode==='pop'&&nextSection===catalogReturn.current.section))?catalogReturn.current:null;
      openRef.current=target;setOpen(target);setFrameLoading(!!target&&target.id!==previous?.id);
      if(previous?.id!==target?.id){setModuleToolsOpen(false);setClassicGame(false);}
      if(returning){setSection(returning.section);setSearch(returning.search);pendingCatalogScroll.current=returning.scrollY;}
      else if(nextSection){setSection(nextSection);setSearch('');pendingCatalogScroll.current=null;}
      const destinationSection=returning?.section||nextSection||catalogViewRef.current.section;
      const url=moduleUrl(target,nextTheme,sectionSearch(destinationSection,nextSearch));
      if(!target&&!returning&&nextSection)window.scrollTo({top:0,behavior:'instant'});
      if(mode==='push')history.pushState({hubSection:destinationSection},'',url);
      else if(location.pathname+location.search!==url)history.replaceState({hubSection:destinationSection},'',url);
      acceptedUrl.current=url;routeSearch.current=new URL(url,location.origin).search;explicitTheme.current=nextTheme;
      setAppearance(appearanceForRoute(appearanceRef.current,nextTheme));
      if(target&&target.id!==previous?.id)persist({recents:[target.id,...recentRef.current.filter(id=>id!==target.id)].slice(0,8)});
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
    if(!readyRef.current||navigationLock.current||importLock.current)return;
    explicitTheme.current=id;
    const url=moduleUrl(openRef.current,id,routeSearch.current);
    history.replaceState({...history.state},'',url);acceptedUrl.current=url;routeSearch.current=new URL(url,location.origin).search;
    setAppearance(appearanceForRoute(appearanceRef.current,id));
    persist({appearance:{...appearanceRef.current,theme:id}});
  }
  function rememberCozyRoom(room:ModuleCategory|null){cozyRoom.current=room;}
  function exploreCatalog(){
    if((explicitTheme.current||appearanceRef.current.theme)==='cozy')setCozyDirectoryOpen(true);
    catalogFocusRequested.current=true;setCatalogRequest(current=>current+1);
  }
  function launch(module:HubModule){void navigateTo(module);}
  function selectSection(next:string){
    if(next==='all')setCozyDirectoryOpen(false);
    void navigateTo(null,next==='games'?'play':next);
  }
  async function share(module?:HubModule){
    const url=new URL(moduleUrl(module??null,appearance.theme,sectionSearch(module?.space??section,'')),location.origin).href;
    try {await navigator.clipboard.writeText(url);notify('分享链接已复制');return true;}
    catch {window.prompt('复制分享链接',url);return false;}
  }
  function accountPath(signOut=false){
    const path=location.pathname+location.search+location.hash;
    const base=process.env.WORKSPACE_TARGET==='vercel'
      ? '/auth/workspace?action='+(signOut?'signout':'signin')+'&'
      : (signOut?'/signout-with-chatgpt?':'/signin-with-chatgpt?');
    return base+'return_to='+encodeURIComponent(path);
  }
  function toggleFavorite(id:string){persist({favorites:favRef.current.includes(id)?favRef.current.filter(item=>item!==id):[...favRef.current,id]});}
  function frameLoaded(){
    setFrameLoading(false);
    setLegacyNovelPage(openRef.current?.id==='novel-studio'&&hubStorageMode('novel-studio',frameRef.current?.contentWindow)==='bridge');
    synchronizeFrameAppearance();
  }
  function synchronizeFrameAppearance(){
    applyFrameAppearance(frameRef.current,frameAppearanceRef.current);
  }
  useEffect(synchronizeFrameAppearance,[appearance.theme,appearance.motion,reducedMotion,open]);

  useEffect(()=>{
    const initialUrl=new URL(location.href),initial=initialUrl.searchParams.get('app'),selected=initial?moduleById(initial)||null:null;
    explicitTheme.current=parseThemeId(initialUrl.searchParams.get('style'));routeSearch.current=initialUrl.search;
    setAppearance(appearanceForRoute(appearanceRef.current,explicitTheme.current));
    openRef.current=selected;setOpen(selected);acceptedUrl.current=location.pathname+location.search;
    // A deep-linked iframe may have finished before React attached its load listener.
    const initialDocument=frameRef.current?.contentDocument;
    if(selected&&initialDocument?.readyState==='complete'&&initialDocument.URL!=='about:blank')frameLoaded();
    void initialize();
    const pop=(event:PopStateEvent)=>{const url=new URL(location.href),id=url.searchParams.get('app');void navigateTo(id?moduleById(id)||null:null,event.state?.hubSection||routeSection(url.searchParams.get('space')??(id?moduleById(id)?.space:null),url.searchParams.get('demo'),url.searchParams.get('view')),'pop',parseThemeId(url.searchParams.get('style')),url.search);};
    const unload=(event:BeforeUnloadEvent)=>{
      if(pendingSaves.current||preferenceSaveError.current){event.preventDefault();event.returnValue='';return;}
      const current=openRef.current;
      if(!current||shortGameRef.current===current.id||hubStorageMode(current.id,frameRef.current?.contentWindow)==='native')return;
      const bridge=findModuleStorage(frameRef.current?.contentWindow??null,current.id,location.origin)?.bridge;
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
    const shortcut=(event:KeyboardEvent)=>{
      if(!open && section!=='lantern' && canOpenHubCommands(event)){event.preventDefault();setCommandsOpen(true);}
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
      if(event.origin===location.origin&&event.source===frameRef.current?.contentWindow&&event.data?.type==='hub:presentation-ready'){
        synchronizeFrameAppearance();
        return;
      }
      const action=moduleNavigationAction(event,frameRef.current?.contentWindow??null,window.location.origin,openRef.current?.id??null);
      if(action==='hub:open-menu')setModuleToolsOpen(true);
      else if(action==='hub:return')void navigateTo(null);
    };
    addEventListener('message',message);return()=>removeEventListener('message',message);
  },[]);
  useEffect(()=>{
    if(open&&shellRef.current)return installImmersiveViewport(shellRef.current);
  },[open]);
  useEffect(()=>{
    if(!open&&document.fullscreenElement===shellRef.current)void document.exitFullscreen().catch(()=>{});
  },[open]);
  useEffect(()=>{if(backup&&!backupDialogRef.current?.open)backupDialogRef.current?.showModal();else if(!backup)backupDialogRef.current?.close();},[backup]);

  const fileLoading=!!session?.authenticated&&!files&&!fileError;
  function loadFiles(){
    setFiles(null);setFileError('');setFileRequest(n=>n+1);
  }
  function refreshData(){loadFiles();void checkHealth();}
  useEffect(()=>{
    const owner=session?.userId;
    if(section!=='data'||!session?.authenticated||!owner)return;
    const request=new AbortController();
    fetch('/api/hub/files',{cache:'no-store',headers:{'X-Hub-User-Id':owner},signal:request.signal})
      .then(result<{files:FileItem[];hasMore:boolean}>)
      .then(data=>{
        if(request.signal.aborted||owner!==sessionRef.current?.userId)return;
        setFiles(data.files);setFilesMore(data.hasMore);setFileError('');
      }).catch(cause=>{
        if(!request.signal.aborted&&owner===sessionRef.current?.userId)setFileError(friendly(cause));
      });
    return ()=>request.abort();
  },[section,session?.authenticated,session?.userId,fileRequest]);
  async function upload(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    if(file.size>25*1024*1024){setError('每个文件最多 25 MB，请选择较小的文件。');return;}
    if(!file.size){setError('这个文件是空的，请重新选择。');return;}
    setUploading(true);const owner=sessionRef.current?.userId;
    try{assertOwner(owner);const body=new FormData();body.append('file',file);body.append('moduleId','hub-preferences');await result(await fetch('/api/hub/files',{method:'POST',body,headers:{'X-Hub-User-Id':owner!}}));assertOwner(owner);loadFiles();notify('文件已保存。');}
    catch(cause){setError(friendly(cause));}finally{setUploading(false);}
  }
  async function exportBackup(){
    const owner=sessionRef.current?.userId;
    try{assertOwner(owner);const response=await fetch('/api/hub/export',{cache:'no-store',headers:{'X-Hub-User-Id':owner!}});if(!response.ok){await result(response);return;}const blob=await response.blob();assertOwner(owner);const url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='工作空间-存档备份-'+new Date().toISOString().slice(0,10)+'.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('存档备份已导出。');}
    catch(cause){setError(friendly(cause));}
  }
  async function previewBackupRaw(raw:string){
    if(previewLock.current||importLock.current)throw Error('正在处理另一份存档，请稍后再试。');
    previewLock.current=true;setReadingBackup(true);setBackup(null);
    try{
      if(new TextEncoder().encode(raw).byteLength>34*1024*1024)throw Error('备份文件超过 34 MiB，请分批导入。');
      let data:unknown;try{data=JSON.parse(raw);}catch{throw Error('备份不是有效的 JSON，请检查后重新选择。');}
      const parsed=parseBackup(data,legacyGame==='auto'?undefined:legacyGame),owner=sessionRef.current?.userId;assertOwner(owner);
      await queue.current;assertOwner(owner);if(preferenceSaveError.current)throw Error('工作空间偏好尚未保存，请重新连接后再导入。'+preferenceSaveError.current);
      const preview=await prepareBackupPreview(parsed.entries,async id=>{const value=await result<Stored>(await fetch('/api/hub/state/'+encodeURIComponent(id),{cache:'no-store',headers:{'X-Hub-User-Id':owner!}}));assertOwner(owner);return value;});
      assertOwner(owner);backupOwner.current=owner;setBackupWarnings(parsed.warnings);setBackup(preview);
    }finally{previewLock.current=false;setReadingBackup(false);}
  }
  async function readBackup(event:ChangeEvent<HTMLInputElement>){
    const file=event.target.files?.[0];event.target.value='';if(!file)return;
    try{if(file.size>34*1024*1024)throw Error('备份文件超过 34 MiB，请分批导入。');await previewBackupRaw(await file.text());}
    catch(cause){setError(friendly(cause));}
  }
  async function importBackup(){
    if(!backup||importLock.current)return;importLock.current=true;setImporting(true);
    let completed=0,importedPreferences=false,importedCalendar=false;
    const owner=backupOwner.current;
    try{
      assertOwner(owner);await queue.current;assertOwner(owner);if(preferenceSaveError.current)throw Error('工作空间偏好尚未保存，请重新连接后再导入。'+preferenceSaveError.current);
      for(const item of backup){
        assertOwner(owner);await result<Stored>(await fetch('/api/hub/import',{method:'POST',headers:{'Content-Type':'application/json','X-Hub-User-Id':owner!},body:JSON.stringify({moduleId:item.moduleId,values:item.mergedValues,expectedRevision:item.expectedRevision})}));assertOwner(owner);completed++;
        if(item.moduleId==='hub-preferences')importedPreferences=true;
        if(item.moduleId===WORKSPACE_CALENDAR_MODULE_ID)importedCalendar=true;
      }
      setBackup(null);if(importedPreferences)await loadPreferences();notify('已导入 '+completed+' 项存档。');
    }catch(cause){
      let recoveryNote='';
      if(importedPreferences){try{assertOwner(owner);await loadPreferences();}catch{preferencesReady.current=false;recoveryNote=' 工作空间偏好需要重新连接后才能继续保存。';}}
      setError('已完成 '+completed+' 项。'+friendly(cause)+' 请取消并重新选择备份以更新预览。'+recoveryNote);setBackup(current=>current?.slice(completed)||null);
    }
    finally{
      try{if(importedCalendar&&owner===sessionRef.current?.userId&&sessionRef.current?.authenticated)await calendar.reloadAfterImport();}
      catch(cause){if(owner===sessionRef.current?.userId)setError(message=>[message,'已导入的日历需要重新读取。'+friendly(cause)].filter(Boolean).join(' '));}
      finally{importLock.current=false;setImporting(false);}
    }
  }
  async function toggleFullscreen(){try{if(document.fullscreenElement)await document.exitFullscreen();else await shellRef.current?.requestFullscreen();}catch{setError('当前浏览器无法进入全屏，请使用新窗口打开。');setModuleToolsOpen(true);}}

  const theme=themeById(appearance.theme),moving=appearance.motion&&!reducedMotion&&pageVisible&&!open&&theme.motion.supported;
  const recentModules=recents.map(moduleById).filter((m):m is HubModule=>Boolean(m&&!m.archived));
  const calendar=useWorkspaceCalendar(session,ready);
  async function openToday(){
    if(section!=='personal'||search.trim())if(!await navigateTo(null,'personal'))return;
    calendar.goToday();
    setCalendarFocusRequest(value=>value+1);
  }
  function toggleMotion(){persist({appearance:{...appearanceRef.current,motion:!appearanceRef.current.motion}});}
  const hasIssue=!!(error||healthError||fileError);
  const status=!ready||health==='checking'?'正在连接':saving?'正在保存偏好':hasIssue?'连接需要留意':session?.authenticated&&health==='ready'?'工作空间已连接':session?.authenticated?'保存服务待确认':'尚未登录';
  const controlsDisabled=!ready||navigating||importing;
  const cozyHome=!open&&theme.id==='cozy'&&section==='all';
  const gameOpen=open?.category==='games';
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

  return <div ref={shellRef} className={'hub-shell theme-'+theme.id+(open?' module-open':'')+(open?.id==='novel-studio'&&!legacyNovelPage?' module-native-navigation':'')+(cozyHome?' cozy-space-open':'')+(cozyHome&&cozyDirectoryOpen?' cozy-directory-open':'')} style={themeVariables(theme) as CSSProperties} data-theme={theme.id} data-motion={moving?'on':'off'}>
    <a className="hub-skip" href="#hub-main">跳到主要内容</a>
    {theme.id==='kinetic'&&!open&&<KineticMotion motion={moving} viewKey={section+'|'+search+'|'+favorites.join(',')}/>}
    {!open&&<header className="hub-topbar">
      <button className="hub-wordmark" onClick={()=>{selectSection('all');window.scrollTo({top:0,behavior:moving?'smooth':'instant'});}} disabled={navigating} aria-label="丁康的工作空间，返回工作台">
        <span className="hub-monogram" aria-hidden="true">D</span><span>丁康<span className="hub-wordmark-long">工作空间</span></span>
      </button>
      <nav className="hub-topnav" aria-label="主导航">
        {hubSpaces.map(item=>{
          const selected=!(cozyHome&&!cozyDirectoryOpen)&&item.id===spaceFor(section);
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
        <span>{section==='favorites'?'我的收藏':section==='data'?'文件与存档':section==='all'?'工作台':hubSpaces.find(item=>item.id===spaceFor(section))?.name}</span>
      </div>}
      <div className="hub-top-actions">
        <button type="button" className="hub-command-trigger" aria-haspopup="dialog" aria-label="打开命令面板" title="搜索应用和操作" onClick={()=>setCommandsOpen(true)}>
          <Search size={17}/><span>搜索应用或操作</span><kbd>{appleKeys?'⌘ K':'Ctrl K'}</kbd>
        </button>
        <HubThemeSwitcher theme={theme} disabled={controlsDisabled||readingBackup} onSelect={item=>changeTheme(item.id)}/>
        <button type="button" className="hub-motion-trigger" title="动效开关" aria-label="场景动效开关" aria-pressed={appearance.motion&&!reducedMotion}
          disabled={controlsDisabled||reducedMotion} onClick={toggleMotion}>{moving?<Pause size={16}/>:<Sparkles size={16}/>}</button>
        <button type="button" className="hub-account-trigger" aria-label={'外观与账号，'+status} title={status+' · 外观与账号'} onClick={()=>settingsRef.current?.showModal()}>
          <span className="hub-health-dot" data-state={hasIssue?'unavailable':saving?'checking':health} role="status" aria-label={status}/>
          <span className="hub-account-label">{session?.displayName||'账号'}</span><SlidersHorizontal size={17}/>
        </button>
        <button type="button" className="hub-mobile-menu-trigger" popoverTarget="hub-mobile-nav" aria-label="导航与账号"><Menu size={17}/>
          <span className="hub-health-dot" data-state={hasIssue?'unavailable':saving?'checking':health} aria-label={status}/></button>
      </div>
      <nav id="hub-mobile-nav" className="hub-mobile-nav" popover="auto" aria-label="移动导航">
        {[{id:'all',name:'工作台'},{id:'favorites',name:'我的收藏'},{id:'data',name:'数据中心'}].map(item=>
          <button type="button" key={item.id} popoverTarget="hub-mobile-nav" popoverTargetAction="hide" onClick={()=>selectSection(item.id)}>{item.name}</button>)}
        <button type="button" popoverTarget="hub-mobile-nav" popoverTargetAction="hide" onClick={()=>settingsRef.current?.showModal()}>外观与账号</button>
        <FeedbackTrigger/>
      </nav>
    </header>}
    {!open&&commandsOpen&&<HubCommandPalette disabled={controlsDisabled} recentIds={recents} currentTheme={theme.id} onTheme={changeTheme}
      onToday={()=>void openToday()} onMotion={toggleMotion} motionDisabled={reducedMotion} onClose={()=>setCommandsOpen(false)} onLaunch={launch} onSection={selectSection}/>}
    {!open&&(error||healthError)&&<div className="hub-error" role="alert"><AlertCircle size={21}/><p>{error||healthError}</p><button onClick={()=>void initialize()} disabled={!ready}><RefreshCw size={16}/>重新连接</button>{error&&<button className="hub-icon-button" onClick={()=>setError('')} aria-label="关闭提示"><X size={18}/></button>}</div>}

    <main id="hub-main">
      {open?<div className="hub-app-stage" data-game={gameOpen||undefined}>
        {gameOpen?<nav className="hub-game-bar" aria-label="游戏操作" aria-busy={gameStarting}>
          <button type="button" className="hub-game-back" onClick={()=>void navigateTo(null)} disabled={gameStarting||navigating} aria-label="返回" title="返回">
            {gameStarting||navigating?<LoaderCircle size={19} className="hub-spin"/>:<ChevronLeft size={20}/>}<span>{gameStarting?'加载中':'返回'}</span>
          </button>
          <strong>{open.name}</strong>
          <button type="button" disabled={gameStarting} onClick={()=>void share(open)} title="分享游戏" aria-label="分享游戏"><Share2 size={18}/></button>
          {moduleMenu}
        </nav>:moduleMenu}
        <section ref={moduleToolsRef} id="hub-module-tools" className="hub-module-tools" hidden={!moduleToolsOpen} aria-label="工作台菜单" onKeyDown={event=>{if(event.key==='Escape'&&!(event.target as HTMLElement).closest('dialog[open]')){event.preventDefault();event.stopPropagation();closeModuleTools();}}}>
          <div className="hub-module-tools-heading"><div><h1>{open.id==='novel-studio'?'工作空间':open.name}</h1></div><button className="hub-icon-button" onClick={closeModuleTools} aria-label="收起工作台菜单"><X size={21}/></button></div>
          <button ref={moduleBackRef} className="hub-module-return" onClick={()=>void navigateTo(null)} disabled={navigating}>{navigating?<LoaderCircle size={20} className="hub-spin"/>:<ChevronLeft size={21}/>}<span>{cozyHome||theme.id==='cozy'&&section==='all'?(cozyRoom.current?'返回房间':'返回基地'):'返回'+hubSpaces.find(item=>item.id===spaceFor(section))?.name}</span></button>
          <div className="hub-module-controls">
            <button onClick={()=>settingsRef.current?.showModal()}><SlidersHorizontal size={19}/>外观与账号</button>
            <FeedbackTrigger/>
            {canFullscreen&&<button onClick={()=>void toggleFullscreen()}>{fullscreen?<Minimize2 size={19}/>:<Maximize2 size={19}/>}<span>{fullscreen?'退出浏览器全屏':'浏览器全屏'}</span></button>}
            <a href={moduleUrl(open,appearance.theme,routeSearch.current)} target="_blank" rel="noopener noreferrer"><ExternalLink size={19}/>新窗口打开</a>
            <button onClick={()=>void navigateTo(null,'data')} disabled={navigating}><FolderOpen size={19}/>文件与存档</button>
          </div>
          <div className="hub-module-preferences"><span className={'hub-connection '+(hasIssue?'warning':'')} role="status">{!ready||saving||health==='checking'?<LoaderCircle size={17} className="hub-spin"/>:health==='ready'&&!hasIssue?<CloudCheck size={17}/>:<CloudOff size={17}/>}<span>{status}</span></span></div>
          {(error||healthError)&&<div className="hub-error hub-module-error" role="alert"><AlertCircle size={20}/><p>{error||healthError}</p><button onClick={()=>void initialize()} disabled={!ready}><RefreshCw size={16}/>重新连接</button>{error&&<button className="hub-icon-button" onClick={()=>setError('')} aria-label="关闭提示"><X size={18}/></button>}</div>}
          {!inShortGame&&<HubStoragePanel key={open.id} moduleId={open.id} iframeRef={frameRef} className="hub-module-storage"/>}
        </section>
        <div className="hub-frame-wrap">
          {inShortGame?<ShortGame key={open.id} moduleId={open.id} paused={moduleToolsOpen||!pageVisible}
            reducedMotion={reducedMotion||!appearance.motion} onClassic={()=>{
              shortGameRef.current=null;
              setFrameLoading(true);
              setClassicGame(true);
            }}/>:
          <>{frameLoading&&<div className="hub-frame-loading" role="status"><LoaderCircle size={28} className="hub-spin"/><p>正在打开{open.name}…</p></div>}<iframe key={open.id} ref={frameRef} src={open.path} title={open.name} allow="fullscreen; clipboard-write; autoplay" onLoad={frameLoaded}/></>}
        </div>
      </div>:<>
        {cozyHome&&<div className="hub-cozy-space"><CozyBaseScene {...sceneProps} initialRoom={cozyRoom.current} onRoomChange={rememberCozyRoom} onQuickLaunch={()=>setCommandsOpen(true)} onOpenCalendar={()=>selectSection('personal')} onOpenGameHall={()=>selectSection('games')}/></div>}

        {section==='data'?<div className="hub-content hub-data-content">
          <div className="hub-page-heading"><div><h1>数据中心</h1></div><button className="hub-button" onClick={()=>void refreshData()} disabled={fileLoading||!session?.authenticated}><RefreshCw size={18} className={fileLoading?'hub-spin':''}/>刷新</button></div>
          {!session?.authenticated&&<div className="hub-signin-callout"><ShieldCheck size={26}/><div><h2>登录你的工作空间</h2><p>文件和应用存档会归属于你的账号。</p></div><button className="hub-button primary" onClick={()=>void leaveFor(accountPath())}>登录</button></div>}
          <section className="hub-files" aria-labelledby="files-title">
            <div className="hub-section-heading"><div><h2 id="files-title">我的文件 <span className="hub-count">{files?.length??0}{filesMore?'+':''}</span></h2><p>每个文件最多 25 MB。知证中的论文附件仍在知证内管理。</p></div><button className="hub-button primary" onClick={()=>uploadRef.current?.click()} disabled={!session?.authenticated||uploading}>{uploading?<LoaderCircle size={18} className="hub-spin"/>:<Upload size={18}/>} {uploading?'正在上传':'上传文件'}</button><input type="file" hidden ref={uploadRef} onChange={upload}/></div>
            {fileLoading?<div className="hub-empty"><LoaderCircle size={28} className="hub-spin"/><p>正在读取文件…</p></div>:fileError?<div className="hub-empty" role="alert"><CloudOff size={32}/><h3>暂时无法读取文件</h3><p>{fileError}</p><button className="hub-button" onClick={()=>void loadFiles()}>重试</button></div>:files?.length?<div className="hub-file-list"><div className="hub-file-header"><span>文件名称</span><span>大小</span><span>保存时间</span><span/></div>{files.map(file=>{const Icon=file.mimeType?.startsWith('image/')?ImageIcon:file.mimeType?.startsWith('audio/')?Music2:file.mimeType?.includes('pdf')?FileText:File;return <div className="hub-file-row" key={file.id}><span><Icon size={23}/><strong title={file.name}>{file.name}</strong></span><span>{sizeLabel(file.size)}</span><span>{file.createdAt?new Date(file.createdAt).toLocaleDateString('zh-CN'):'—'}</span><a className="hub-icon-button" href={'/api/hub/files/'+encodeURIComponent(file.id)} download={file.name} title={'下载'+file.name} aria-label={'下载'+file.name}><Download size={21}/></a></div>;})}</div>:<div className="hub-empty"><FolderOpen size={42} strokeWidth={1.3}/><h3>留一个位置，放重要的东西。</h3><p>文档、图片和其他资料，上传后可以在不同设备取用。</p></div>}
            {filesMore&&files&&!fileError&&<p className="hub-file-limit" role="status">当前显示最近 {files.length} 个文件，较早的文件仍保留在空间中。</p>}
          </section>
          <section className="hub-backup" aria-labelledby="backup-section-title">
            <div className="hub-backup-intro"><div><h2 id="backup-section-title">应用存档</h2><p>导出已同步的应用存档和工作空间偏好。导入前，先核对内容。</p><p className="hub-scope-note">不包含应用内业务记录、附件或历史版本。论文、账单和对话等记录，在对应应用内管理。</p></div><button className="hub-button" disabled={!session?.authenticated} onClick={()=>void exportBackup()}><Download size={18}/>导出云端存档</button></div>
            <div className="hub-import-toolbar"><label>旧游戏存档来源<select value={legacyGame} onChange={event=>setLegacyGame(event.target.value)} disabled={readingBackup||importing}><option value="auto">自动识别</option>{GAME_IMPORT_METADATA.map(game=><option key={game.moduleId} value={game.moduleId}>{game.title}</option>)}</select></label><button className="hub-button primary" disabled={!session?.authenticated||readingBackup||importing} onClick={()=>importRef.current?.click()}>{readingBackup?<LoaderCircle size={18} className="hub-spin"/>:<Upload size={18}/>} {readingBackup?'正在读取':'选择备份文件'}</button><input ref={importRef} type="file" accept=".json,application/json" hidden onChange={readBackup}/></div>
            <details className="hub-paste-disclosure"><summary>或粘贴 JSON 存档</summary><BackupPasteInput key={session?.userId||'signed-out'} onSubmitRaw={previewBackupRaw} disabled={!session?.authenticated||!ready||!preferencesReady.current||importing} busy={readingBackup} disabledReason={!session?.authenticated?'请先登录工作空间。':undefined}/></details>
          </section>
        </div>:<>
          <HubLaunchpad theme={theme} motion={section==='lantern'||section==='tide'||section==='bloom'?appearance.motion&&!reducedMotion:moving} section={section} search={search} searchRef={searchRef} favorites={favorites} recents={recents}
            disabled={controlsDisabled} hidden={cozyHome&&!cozyDirectoryOpen} onCloseDirectory={()=>setCozyDirectoryOpen(false)} onExplore={exploreCatalog}
            onSearch={setSearch} onSection={selectSection} onLaunch={launch} onFavorite={toggleFavorite} onShare={share} authenticated={!!session?.authenticated}/>
          {section==='personal'&&!search.trim()&&<div id="hub-workspace-calendar" data-kinetic-section="true"><WorkspaceCalendar calendar={calendar} authenticated={!!session?.authenticated} onSignIn={()=>void leaveFor(accountPath())}/></div>}
          {(section==='all'||section==='portfolio')&&!search.trim()&&(!cozyHome||cozyDirectoryOpen)&&<div className="hub-content"><HubArchive disabled={controlsDisabled} onLaunch={launch}/></div>}
        </>}
        <footer className="hub-footer"><span className="hub-footer-name">丁康 · {theme.identity}</span><FeedbackTrigger/><button onClick={()=>selectSection('data')}>管理文件与存档<ArrowUpRight size={18}/></button></footer>
      </>}
    </main>

    {toast&&<div className="hub-toast" role="status"><Check size={20}/>{toast}</div>}

    <dialog ref={settingsRef} className="hub-dialog hub-settings" aria-labelledby="appearance-title">
      <div className="hub-dialog-heading"><h2 id="appearance-title">外观与账号</h2><button className="hub-icon-button" onClick={()=>settingsRef.current?.close()} aria-label="关闭外观设置"><X size={22}/></button></div>
      <div className="hub-theme-options" role="group" aria-label="工作空间外观">{hubThemes.map(item=><div className="hub-theme-option" key={item.id}><button className={appearance.theme===item.id?'selected':''} aria-pressed={appearance.theme===item.id} disabled={!ready||importing||readingBackup||navigating} onClick={()=>changeTheme(item.id)}><span className={'hub-theme-preview preview-'+item.id}>{item.scene.src&&<img src={item.scene.src} alt=""/>}<span/><span/></span><strong>{item.name}{appearance.theme===item.id&&<Check size={18}/>}</strong></button><a className="hub-style-link" href={buildHubUrl(null,item.id,routeSearch.current)} target="_blank" rel="noopener noreferrer">独立打开<ArrowUpRight size={15}/></a></div>)}</div>
      <div className="hub-motion-control"><div><h3>场景动效</h3>{reducedMotion&&<p>已遵循系统的减少动效设置。</p>}</div><button className="hub-switch" role="switch" aria-checked={appearance.motion&&!reducedMotion&&theme.motion.supported} aria-label="场景动效" disabled={!ready||reducedMotion||!theme.motion.supported||importing||navigating} onClick={()=>persist({appearance:{...appearanceRef.current,motion:!appearanceRef.current.motion}})}><span/></button></div>
      <div className="hub-settings-account"><div><ShieldCheck size={21}/><span><strong>{session?.displayName||'工作空间'}</strong><small>{session?.authenticated?'外观随账号保存':'登录后保存外观与应用偏好'}</small></span></div><button className="hub-button" disabled={navigating} onClick={()=>{settingsRef.current?.close();void leaveFor(accountPath(!!session?.authenticated));}}>{session?.authenticated?<LogOut size={18}/>:<ArrowUpRight size={18}/>} {session?.authenticated?'退出':'登录'}</button></div>
    </dialog>

    <dialog ref={backupDialogRef} className="hub-dialog hub-import-dialog" aria-labelledby="backup-title" onCancel={event=>{if(importing)event.preventDefault();else setBackup(null);}}>
      {backup&&<><div className="hub-dialog-heading"><h2 id="backup-title">确认这份存档</h2><button className="hub-icon-button" disabled={importing} onClick={()=>setBackup(null)} aria-label="关闭"><X size={22}/></button></div><p>包含 {backup.length} 项应用数据。同名记录使用备份内容，其他记录会保留。</p><div className="hub-import-list">{backup.map(item=><div key={item.moduleId}><span>{item.moduleId==='hub-preferences'?'工作空间偏好':item.moduleId==='hub-workspace-calendar'?'工作台日历':moduleById(item.moduleId)?.name}</span><small>{Object.keys(item.values).length} 项记录</small></div>)}</div>{backupWarnings.map((warning,index)=><p className="hub-import-warning" key={index}>{warning}</p>)}{error&&<p className="hub-import-warning" role="alert">{error}</p>}<p className="hub-import-note">建议先导出当前存档。预览后若存档更新，对应应用会停止导入；此前已成功导入的应用会保留。</p><div className="hub-dialog-actions"><button className="hub-button" disabled={importing} onClick={()=>setBackup(null)}>取消</button><button className="hub-button primary" disabled={importing} onClick={()=>void importBackup()}>{importing&&<LoaderCircle size={18} className="hub-spin"/>}{importing?'正在导入':'确认导入'}</button></div></>}
    </dialog>
  </div>;
}
