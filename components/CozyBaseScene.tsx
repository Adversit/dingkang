'use client';

import {useCallback,useEffect,useRef,useState,type CSSProperties,type KeyboardEvent} from 'react';
import {ArrowLeft,ArrowUpRight,CalendarDays,ChevronRight,History,Gamepad2,House,List,Search,Volume2,VolumeX,X} from 'lucide-react';
import {modules,type HubModule,type ModuleCategory} from '@/lib/hub/catalog';
import {COZY_ART_ASPECT,cozyBuildings,cozyIslandArt} from '@/lib/hub/cozy-world';
import type {HubSceneProps} from '@/lib/hub/theme';
import type {CozySceneController} from '@/lib/hub/cozy-scene';
import {cozyRoomArt,cozyRoomTools} from '@/lib/hub/cozy-room-art';
import {createCozyAudio,type CozyAudioController} from '@/lib/hub/cozy-audio';
import styles from './CozyBaseScene.module.css';

const buildings=[
  {category:'research',name:'研习书屋',use:'论文、简报与智能体'},
  {category:'product',name:'造物工坊',use:'研发与小说创作'},
  {category:'life',name:'日常小屋',use:'晚灯手账'},
  {category:'games',name:'冒险收藏室',use:'短局与漫游'},
] as const;

function Lamp({lit}:{lit:boolean}){
  return <svg width="28" height="32" viewBox="0 0 32 38" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" aria-hidden="true">
    <path d="M10 11V9a6 6 0 0 1 12 0v2M6 16l-1 11 4 6m17-17 1 11-4 6"/>
    <path fill={lit?'#ffd470':'#fff4c4'} d="M9 15h14l1 11q0 6-8 6t-8-6z"/>
    <path stroke="none" fill={lit?'#fffbea':'#c06921'} d="M16 18c1 4 5 6 3 10-1 3-7 2-7-1 0-3 3-5 4-9Z"/>
    <path fill={lit?'#ba732c':'#ddaa66'} d="M5 15l6-5h10l6 5v2H5zm4 16h14l2 4H7z"/>
  </svg>;
}

function buildingPortrait(category:ModuleCategory){
  const [x,y]=cozyBuildings[category].center;
  // Center the painted building in a square crop spanning 1/3 of the image height.
  const width=COZY_ART_ASPECT*3;
  return {backgroundImage:`url("${cozyIslandArt}")`,backgroundPosition:`${(x*width-.5)/(width-1)*100}% ${(y*3-.5)/2*100}%`};
}
export type CozyBaseSceneProps=HubSceneProps&{initialRoom?:ModuleCategory|null;onRoomChange?:(room:ModuleCategory|null)=>void;onOpenCalendar?:()=>void;onOpenGameHall?:()=>void;onQuickLaunch?:()=>void};

/** The island owns view state only; the shared portal owns navigation and saved data. */
export default function CozyBaseScene(props:CozyBaseSceneProps) {
  const {motion,onExplore,disabled}=props;
  const host=useRef<HTMLDivElement>(null),heading=useRef<HTMLHeadingElement>(null),roomButtons=useRef<(HTMLButtonElement|null)[]>([]);
  const landmarks=useRef<HTMLDivElement>(null);
  const [lamplit,setLamplit]=useState(false);
  const latest=useRef({...props,lamplit}),roomRef=useRef<ModuleCategory|null>(props.initialRoom??null),selectedRef=useRef<ModuleCategory|null>(props.initialRoom??null);
  const selectedModuleRef=useRef<HubModule|null>(null),transitionRef=useRef(false),launchGate=useRef(false);
  const controller=useRef<CozySceneController|null>(null),audio=useRef<CozyAudioController|null>(null),soundRequested=useRef(false),soundStarting=useRef(false),soundAttempt=useRef(0);
  const [status,setStatus]=useState<'loading'|'ready'|'fallback'>('loading');
  const [room,setRoom]=useState<ModuleCategory|null>(props.initialRoom??null),[selectedRoom,setSelectedRoom]=useState<ModuleCategory|null>(props.initialRoom??null);
  const [hovered,setHovered]=useState<ModuleCategory|null>(null),[hoveredModule,setHoveredModule]=useState<HubModule|null>(null),[selectedModule,setSelectedModule]=useState<HubModule|null>(null);
  const [transitioning,setTransitioning]=useState(false),[listOpen,setListOpen]=useState(false),[soundOn,setSoundOn]=useState(false),[soundPending,setSoundPending]=useState(false),[soundError,setSoundError]=useState('');
  const [roomsOpen,setRoomsOpen]=useState(false);
  const itemsToggle=useRef<HTMLButtonElement>(null),itemList=useRef<HTMLElement>(null);
  useEffect(()=>{latest.current={...props,lamplit};if(!props.disabled)launchGate.current=false;},[props,lamplit]);
  useEffect(()=>{
    let mounted=true;
    audio.current=createCozyAudio(playing=>{if(mounted){
      setSoundOn(playing);
      if(playing||!soundStarting.current||document.hidden){soundRequested.current=playing;soundStarting.current=false;setSoundPending(false);}
    }});
    audio.current.setRoom(Boolean(roomRef.current));
    return()=>{mounted=false;soundRequested.current=false;soundStarting.current=false;audio.current?.dispose();audio.current=null;};
  },[]);
  const stopSound=useCallback(()=>{soundAttempt.current++;soundRequested.current=false;soundStarting.current=false;audio.current?.stop();setSoundPending(false);},[]);
  const previewRoom=useCallback((category:ModuleCategory)=>{
    if(latest.current.disabled||transitionRef.current||roomRef.current)return;
    selectedRef.current=category;setSelectedRoom(category);setHovered(null);controller.current?.setSelected(category);
  },[]);
  const chooseRoom=useCallback((category:ModuleCategory|null)=>{
    if(latest.current.disabled||(category&&transitionRef.current)||category===roomRef.current)return;
    const previous=roomRef.current;
    selectedRef.current=category??previous??selectedRef.current;setSelectedRoom(selectedRef.current);
    roomRef.current=category;setRoom(category);setHovered(null);setHoveredModule(null);setSelectedModule(null);selectedModuleRef.current=null;setListOpen(false);setRoomsOpen(false);launchGate.current=false;
    controller.current?.setSelected(selectedRef.current);controller.current?.enter(category);
    audio.current?.setRoom(Boolean(category));if(category)audio.current?.door();
    latest.current.onRoomChange?.(category);
  },[]);
  const launchModule=useCallback((module:HubModule)=>{
    if(latest.current.disabled||transitionRef.current||launchGate.current)return;
    if(roomRef.current&&module.category!==roomRef.current)return;
    launchGate.current=true;
    stopSound();
    try{latest.current.onLaunch(module);}catch(error){launchGate.current=false;throw error;}
  },[stopSound]);
  useEffect(()=>{
    let cancelled=false;
    const element=host.current;if(!element)return;
    import('@/lib/hub/cozy-scene').then(({createCozyScene})=>{
      if(cancelled)return;
      return createCozyScene(element,{
        state:()=>latest.current,
        project:(x,y,scale,pinLimit)=>{
          const frame=landmarks.current;
          if(!frame)return;
          frame.style.height=`${scale*100}%`;
          frame.style.setProperty('--view-x',String(x));
          frame.style.setProperty('--pin-limit',String(pinLimit));
          frame.style.transform=`translate3d(${-x*100}%,${-y*100}%,0)`;
        },
        select:chooseRoom,preview:previewRoom,
        hover:category=>{if(!cancelled)setHovered(category);},
        hoverModule:module=>{if(!cancelled)setHoveredModule(module);},
        launch:launchModule,
        transition:busy=>{if(!cancelled){transitionRef.current=busy;setTransitioning(busy);}},
        context:available=>{if(!cancelled)setStatus(available?'ready':'fallback');},
        fail:()=>{if(!cancelled){controller.current?.dispose();controller.current=null;transitionRef.current=false;setTransitioning(false);setStatus('fallback');}},
      });
    }).then(scene=>{
      if(!scene)return;if(cancelled){scene.dispose();return;}
      controller.current=scene;scene.setSelected(selectedRef.current);if(roomRef.current)scene.enter(roomRef.current,true);setStatus(scene.contextAvailable?'ready':'fallback');
    }).catch(()=>{if(!cancelled){transitionRef.current=false;setTransitioning(false);setStatus('fallback');}});
    return()=>{cancelled=true;controller.current?.dispose();controller.current=null;};
  },[chooseRoom,previewRoom,launchModule]);
  useEffect(()=>{controller.current?.update();},[motion,disabled,lamplit]);
  useEffect(()=>{
    if(roomsOpen)roomButtons.current[Math.max(0,buildings.findIndex(item=>item.category===selectedRef.current))]?.focus({preventScroll:true});
  },[roomsOpen]);
  useEffect(()=>{
    if(room)heading.current?.focus({preventScroll:true});
    else if(selectedRef.current)host.current?.focus({preventScroll:true});
  },[room]);
  useEffect(()=>{if(listOpen)itemList.current?.focus({preventScroll:true});},[listOpen]);
  const current=buildings.find(b=>b.category===room),selected=buildings.find(b=>b.category===selectedRoom),hoveredBuilding=buildings.find(b=>b.category===hovered);
  const roomModules=room?modules.filter(m=>m.category===room&&cozyRoomArt[room].hotspots[m.id]):[];
  const destination=room||selectedRoom;
  const tools=destination?cozyRoomTools(destination,modules):[];
  const recent=props.recentModules[0];
  const activeTool=hoveredModule||selectedModule;
  const showList=Boolean(room&&(listOpen||status==='fallback')),blocked=disabled||transitioning;
  function closeItems(){
    setListOpen(false);
    itemsToggle.current?.focus({preventScroll:true});
  }
  function highlightModule(module:HubModule|null,commit=false){
    if(blocked)return;setHoveredModule(module);
    if(commit){selectedModuleRef.current=module;setSelectedModule(module);}
    controller.current?.highlightModule(module?.id??selectedModuleRef.current?.id??null);
  }
  function moveSelection(delta:number){
    if(blocked)return;
    if(room){
      const found=tools.findIndex(tool=>tool.entry.id===selectedModuleRef.current?.id);
      const index=found<0&&delta<0?0:found;
      highlightModule(tools[(index+delta+tools.length)%tools.length].entry,true);
    }
    else{const found=buildings.findIndex(building=>building.category===selectedRef.current),index=found<0&&delta<0?0:found;previewRoom(buildings[(index+delta+buildings.length)%buildings.length].category);}
  }
  function canvasKey(event:KeyboardEvent<HTMLElement>){
    if(event.altKey||event.ctrlKey||event.metaKey||disabled)return;
    if(event.key==='ArrowLeft'||event.key==='ArrowRight'){event.preventDefault();moveSelection(event.key==='ArrowLeft'?-1:1);}
    else if(event.key==='Enter'){event.preventDefault();if(room&&selectedModuleRef.current)launchModule(selectedModuleRef.current);else if(!room&&selectedRef.current)chooseRoom(selectedRef.current);}
    else if(event.key==='Escape'&&!room){event.preventDefault();selectedRef.current=null;setSelectedRoom(null);controller.current?.setSelected(null);}
  }
  function roomKey(event:KeyboardEvent<HTMLButtonElement>,index:number){
    if(blocked)return;
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(event.key)){
      event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?buildings.length-1:(index+(['ArrowLeft','ArrowUp'].includes(event.key)?-1:1)+buildings.length)%buildings.length;
      previewRoom(buildings[next].category);roomButtons.current[next]?.focus();
    }else if(event.key==='Escape'){event.preventDefault();setRoomsOpen(false);host.current?.focus({preventScroll:true});}
  }
  async function toggleSound(){
    setSoundError('');
    if(soundRequested.current||soundOn||soundPending){stopSound();return;}
    if(disabled)return;
    const attempt=++soundAttempt.current;soundRequested.current=true;soundStarting.current=true;setSoundPending(true);
    const engine=audio.current;if(!engine)return;
    const playing=await engine.enable();
    if(audio.current!==engine||soundAttempt.current!==attempt)return;
    soundRequested.current=playing;soundStarting.current=false;setSoundPending(false);if(!playing&&!document.hidden)setSoundError('声音未开启，可再次尝试。');
  }
  const fallbackSrc=room?cozyRoomArt[room].src:cozyIslandArt;
  return <section className={styles.scene} data-motion={motion?'on':'off'} data-lamplit={lamplit} data-renderer={status} data-room={room||'island'} aria-labelledby="cozy-base-title"
    onKeyDown={event=>{
      if(event.defaultPrevented||disabled)return;
      if(event.key==='Escape'&&room){
        event.preventDefault();
        if(listOpen&&status!=='fallback')closeItems();else chooseRoom(null);
      }else if(event.target===heading.current)canvasKey(event);
    }}>
    <div className={styles.stage}>
      <div className={styles.sceneBackdrop} style={{backgroundImage:`url("${fallbackSrc}")`}} aria-hidden="true"/>
      {/* eslint-disable-next-line @next/next/no-img-element -- Pre-optimized local WebP remains visible until the WebGL texture is ready. */}
      {status!=='ready'&&<img className={styles.fallback} src={fallbackSrc} alt={room?`${current?.name}的室内场景`:'海风与暖灯环绕的小岛'}/>}
      <div ref={host} className={styles.canvas} role="region" tabIndex={0} aria-busy={transitioning||status==='loading'} aria-label={room?`${current?.name}。方向键选择物件，Enter打开，Escape返回海岛。`:'海岛场景。方向键选择小屋，Enter进入，Escape取消选择。'} onKeyDown={canvasKey}>
        <div ref={landmarks} aria-hidden="true" className={styles.landmarks} hidden={status!=='ready'||transitioning||showList}>
          {room?tools.map(({entry,number,point:[x,y]})=><span key={entry.id} className={styles.number}
            data-pin={entry.id} data-active={activeTool===entry} style={{'--pin-x':x,left:x*100+'%',top:y*100+'%'} as CSSProperties}>{number}</span>):
            buildings.map(({category})=>{
              const [x,y]=cozyBuildings[category].ground;
              return <i key={category} className={styles.doorLight} data-active={hovered===category||selectedRoom===category}
                style={{left:x*100+'%',top:y*100+'%'}}/>;
            })}
        </div>
      </div>
      <div className={styles.edgeShade} aria-hidden="true"/>
      {motion&&<div className={styles.air} aria-hidden="true">
        {!room&&!lamplit&&<svg viewBox="0 0 124 66" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          <path d="M2 27q12 -4 23 6q8 -14 20 -15"/>
          <path d="M62 9q8 -4 17 3q8 -9 16 -10"/>
          <path d="M96 54q8 -3 13 3q6 -8 13 -8"/>
        </svg>}
        {Array.from({length:12},(_,i)=><i key={i} style={{left:(13+i*31)%96+'%',top:(21+i*53)%94+'%',animationDelay:-(i*.83)+'s'}}/>)}
      </div>}
    </div>
    <header className={styles.header}>
      <div className={styles.heading}>
        {room&&<button className={styles.iconButton} type="button" disabled={disabled} onClick={()=>chooseRoom(null)} aria-label="返回海岛"><ArrowLeft size={20}/></button>}
        <h1 ref={heading} tabIndex={-1} id="cozy-base-title">{current?.name||'暖居海岛'}</h1>
      </div>
      <div className={styles.toolbar}>
        {!room&&<button className={`${styles.toolButton} ${styles.guideToggle}`} type="button" aria-expanded={roomsOpen} aria-controls="cozy-room-choices" disabled={blocked} onClick={()=>setRoomsOpen(open=>!open)}>{roomsOpen?<X size={18}/>:<House size={18}/>}<span>选择小屋</span></button>}
        {room&&status!=='fallback'&&<button ref={itemsToggle} className={styles.toolButton} type="button" aria-label="房间物件" aria-expanded={showList} aria-controls="cozy-room-items" disabled={blocked} onClick={()=>setListOpen(!showList)}><List size={19}/><span>物件</span></button>}
        <button className={styles.lightSwitch} type="button" disabled={disabled} aria-pressed={lamplit}
          aria-label={lamplit?'恢复日光':'点亮小镇'} title={lamplit?'恢复日光':'点亮小镇'}
          onClick={()=>{audio.current?.setNight(!lamplit);setLamplit(!lamplit);}}>
          <Lamp lit={lamplit}/><span>{lamplit?'日光':'点灯'}</span>
        </button>
        <button className={styles.iconButton} type="button" disabled={disabled&&!soundOn&&!soundPending} aria-pressed={soundOn} aria-busy={soundPending} aria-label={soundOn||soundPending?'关闭环境音':'开启环境音'} title={soundOn||soundPending?'关闭环境音':'开启环境音'} onClick={()=>void toggleSound()}>{soundOn?<Volume2 size={19}/>:<VolumeX size={19}/>}</button>
      </div>
    </header>
    {soundError&&<p className={styles.soundNote} role="status">{soundError}</p>}
    {!room&&<nav id="cozy-room-choices" className={styles.rooms} data-open={roomsOpen} aria-label="选择小屋，方向键移动，Enter进入">
      {buildings.map(({category,name,use},index)=><button key={category} ref={element=>{roomButtons.current[index]=element;}}
        type="button" className={styles.roomTab} data-lit={hovered===category||selectedRoom===category}
        aria-label={name} aria-pressed={selectedRoom===category} disabled={blocked}
        onClick={()=>chooseRoom(category)} onKeyDown={event=>roomKey(event,index)}
        onMouseEnter={()=>{controller.current?.highlight(category);setHovered(category);}}
        onMouseLeave={()=>{controller.current?.highlight(null);setHovered(null);}}
        onFocus={()=>controller.current?.highlight(category)} onBlur={()=>controller.current?.highlight(null)}>
        <span aria-hidden="true" className={styles.portrait} style={buildingPortrait(category)}/>
        <span>{name}<small>{use}</small></span>
        <ChevronRight size={17} aria-hidden="true"/>
      </button>)}
    </nav>}
    <div className={styles.bottomHud}>
      {destination&&!showList?<div className={styles.toolTray} data-room-tools={destination}>
        {!room&&selected&&<div className={styles.preview}>
          <strong>{selected.name}</strong>
          <button className={styles.enterButton} type="button" disabled={blocked} onClick={()=>chooseRoom(selected.category)}>进入小屋<ChevronRight size={16}/></button>
          <button className={styles.iconButton} type="button" aria-label="取消选中小屋" disabled={blocked} onClick={()=>{
            selectedRef.current=null;setSelectedRoom(null);controller.current?.setSelected(null);host.current?.focus({preventScroll:true});
          }}><X size={18}/></button>
        </div>}
        <div className={styles.toolStrip} role="group" aria-label={room?'浏览房间物件':'直接打开应用'}>
          {tools.map(({entry,number,spot})=><button key={entry.id} type="button" data-tool={entry.id} data-active={room&&activeTool===entry}
            title={spot.label} disabled={blocked} aria-label={`${spot.action}，打开${entry.name}`}
            onPointerEnter={event=>{if(room&&event.pointerType==='mouse')highlightModule(entry);}}
            onPointerLeave={()=>{if(room)highlightModule(null);}} onFocus={()=>{if(room)highlightModule(entry,true);}}
            onClick={()=>launchModule(entry)}>
            {room&&<span className={styles.number} aria-hidden="true">{number}</span>}
            <span>{spot.action}<small>{entry.name}</small></span>
          </button>)}
        </div>
      </div>:!room&&(recent&&!hoveredBuilding?
        <button type="button" className={styles.resume} disabled={blocked} onClick={()=>launchModule(recent)}><History size={17}/>继续{recent.name}<ArrowUpRight size={16}/></button>:
        <div className={styles.hint} role="status">{status==='fallback'?'场景暂未加载，请选择小屋':hoveredBuilding?`${hoveredBuilding.name} · ${hoveredBuilding.use}`:'点建筑找工具，选屋名进屋'}</div>)}
      <nav className={styles.dock} aria-label="暖居快捷入口">
        {props.onQuickLaunch&&<button type="button" disabled={disabled} onClick={()=>{stopSound();props.onQuickLaunch?.();}}><Search size={19}/><span>命令搜索</span></button>}
        {props.onOpenCalendar&&<button type="button" disabled={disabled} onClick={()=>{stopSound();props.onOpenCalendar?.();}}><CalendarDays size={19}/><span>今日日历</span></button>}
        {props.onOpenGameHall&&<button type="button" disabled={disabled} onClick={()=>{stopSound();props.onOpenGameHall?.();}}><Gamepad2 size={19}/><span>游戏大厅</span></button>}
        <button type="button" disabled={disabled} onClick={()=>{stopSound();onExplore();}}><List size={19}/><span>全部应用</span></button>
      </nav>
    </div>
    {showList&&room&&<aside ref={itemList} tabIndex={-1} id="cozy-room-items" className={styles.objectList} aria-label={`${current?.name}里的物件`}>
      <div className={styles.listHeading}><h2>房间里的物件</h2>{status!=='fallback'&&<button className={styles.iconButton} type="button" disabled={disabled} aria-label="收起物件清单" onClick={closeItems}><X size={19}/></button>}</div>
      {status==='fallback'&&<p role="status" className={styles.fallbackNote}>场景暂未加载，可从清单打开应用。</p>}
      <div className={styles.objectItems}>{roomModules.map(module=><button key={module.id} type="button" className={styles.objectButton} data-selected={selectedModule?.id===module.id?'true':'false'} disabled={blocked} onMouseEnter={()=>highlightModule(module)} onMouseLeave={()=>highlightModule(null)} onFocus={()=>highlightModule(module,true)} onBlur={()=>highlightModule(null)} onClick={()=>launchModule(module)}><span><strong>{module.name}</strong><small>{cozyRoomArt[room].hotspots[module.id].label}{module.archived?' · 已归档':''}</small></span><ArrowUpRight size={18}/></button>)}</div>
    </aside>}
    <span className={styles.srOnly} role="status">{room?selectedModule?`已选中${selectedModule.name}，按回车打开。`:`位于${current?.name}`:selected?`已选中${selected.name}，可进入小屋。`:'可选择四座小屋。'}</span>
  </section>;
}
