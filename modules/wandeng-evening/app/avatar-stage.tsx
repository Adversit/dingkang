'use client';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,Hand,Smile,Pause,Play,Volume2,VolumeX,X,RotateCcw,Maximize2,Minimize2} from 'lucide-react';
import {useRain} from './rain';
import {EXPRESSION_LABELS,expressionFor,type AvatarMode} from '../lib/avatar';
import {CompanionPortrait, usePortrait, useSceneMotion} from './companion-portrait';

const visualKey = 'wandeng-visual-motion';
function initialMotion() {
  try { return localStorage.getItem(visualKey) !== 'off'; }
  catch { return true; } // Unavailable storage still allows a temporary setting.
}

type Props={busy:boolean;partial:boolean;typing:boolean;mode:AvatarMode;reply:string;quiet:boolean;onQuiet:()=>void};
export default function AvatarStage({busy,partial,typing,mode,reply,quiet,onQuiet}:Props){
 const {image, failed, retry} = usePortrait();
 const scene = useSceneMotion();
 const [motion, setMotion] = useState(initialMotion);
 const moving = motion && scene === 'live';
 const [gallery,setGallery] = useState(false);
 const [manual,setManual] = useState<number|null>(9);
 const action = busy ? 'responding' : typing ? 'typing' : 'idle';
 const [lastAction,setLastAction] = useState(action);
 const trigger = useRef<HTMLButtonElement>(null);
 const dismiss = useRef<HTMLButtonElement>(null);
 useEffect(() => {
   if (gallery) dismiss.current?.focus({preventScroll:true});
 }, [gallery]);
 const [warning,setWarning] = useState('');
 const {rain, toggleRain, soundError} = useRain();
 const gestureTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
 const frame = manual ?? expressionFor({busy,partial,typing,mode,reply});

 if (lastAction !== action) {
   setLastAction(action);
   if (busy || typing) setManual(null);
 }
 useEffect(() => {
   gestureTimer.current = setTimeout(() => setManual(null), 2200);
   return () => {if (gestureTimer.current) clearTimeout(gestureTimer.current);};
 }, []);

 function closeGallery() {
   setGallery(false);
   requestAnimationFrame(() => trigger.current?.focus({preventScroll:true}));
 }
 function react(next:number) {
   if (gestureTimer.current) clearTimeout(gestureTimer.current);
   setManual(next);
   gestureTimer.current = setTimeout(() => setManual(null), 5000);
 }
 function toggleMotion() {
   setMotion(!motion);
   try {
     localStorage.setItem(visualKey, motion ? 'off' : 'on');
     setWarning('');
   } catch { setWarning('动态设置仅在本次打开时有效。'); }
 }
 function follow(event:React.PointerEvent<HTMLElement>) {
   if (!moving || event.pointerType === 'touch') return;
   const stage = event.currentTarget;
   const rect = stage.getBoundingClientRect();
   stage.style.setProperty('--look-x', ((event.clientX-rect.left)/rect.width-.5)*9+'px');
   stage.style.setProperty('--look-y', ((event.clientY-rect.top)/rect.height-.5)*5+'px');
 }
 return <section className={'avatar-stage '+(quiet?'quiet':'')} aria-label="晚灯数字角色" data-expression={EXPRESSION_LABELS[frame]}
   data-motion={moving?'on':'off'} onPointerMove={follow} onKeyDown={event=>{
     if (gallery && event.key==='Escape') {
       event.stopPropagation();
       closeGallery();
     }
   }} onPointerLeave={event => {
     event.currentTarget.style.removeProperty('--look-x');
     event.currentTarget.style.removeProperty('--look-y');
   }}>
  <div className="room-art"/>
  <div className="room-shade"/>

  <button className="stage-expand" onClick={onQuiet} aria-label={quiet?'展开对话':'收起对话，专注陪伴'} title={quiet?'展开对话':'收起对话'}>{quiet?<Minimize2 size={17}/>:<Maximize2 size={17}/>}</button>
  <button className="character-touch" aria-label="向晚灯打招呼" onClick={()=>react(9)} disabled={!image||busy}>
   <CompanionPortrait image={image} moving={moving} speaking={busy && partial && manual===null} frame={frame}/>
   {!image&&!failed&&<span className="art-loading">正在点亮房间…</span>}
  </button>
  {failed&&<div className="art-failure">角色素材暂未载入<button onClick={retry}><RotateCcw size={14}/>重新加载</button></div>}
  <div className="character-caption"><span className="character-name">晚灯</span><span className="expression-status"><i/>{manual!==null?'表情互动 · '+EXPRESSION_LABELS[frame]:busy?(partial?'正在回应':'想一想…'):typing?'在听你说':mode==='solve'?'一起慢慢理清':mode==='light'?'随意聊聊':'在这里，听你说'}</span></div>
  {gallery&&<div className="expression-drawer" role="group" aria-label="表情预览"><div className="expression-heading"><div><h2>预览表情</h2><p>不会发送消息</p></div><button ref={dismiss} aria-label="关闭表情面板" onClick={closeGallery}><X size={18}/></button></div><div className="expression-grid">{EXPRESSION_LABELS.map((label,i)=><button key={label} disabled={busy} onClick={()=>react(i)} aria-pressed={manual===i} aria-label={'预览表情：'+label} className={manual===i?'selected':''}><span className="expression-thumb" style={{backgroundPosition:`${i%4*100/3}% ${Math.floor(i/4)*50}%`}}/><span>{label}</span></button>)}</div><button className="expression-auto" onClick={()=>{if(gestureTimer.current)clearTimeout(gestureTimer.current);setManual(null);}}><RotateCcw size={13}/>回到自然状态</button></div>}
  <div className="stage-bottom"><div className="stage-controls"><button ref={trigger} className={gallery?'selected':''} aria-expanded={gallery} onClick={()=>setGallery(v=>!v)}><Smile size={17}/><span>表情</span></button><button aria-label="打个招呼" onClick={()=>react(9)} disabled={busy}><Hand size={17}/><span>打个招呼</span></button><span className="control-divider"/><button aria-pressed={moving} disabled={scene==='still'} onClick={toggleMotion} title={scene==='still'?'已遵循工作空间或系统的减少动效设置':''}>{moving?<Pause size={16}/>:<Play size={16}/>}<span>{moving?'暂停动态':'开启动态'}</span></button><button onClick={toggleRain} aria-pressed={rain}>{rain?<Volume2 size={17}/>:<VolumeX size={17}/>}<span>{rain?'雨声 · 开':'雨声 · 关'}</span></button></div><span className="stage-smallprint">原创 2D 角色{quiet&&<button onClick={onQuiet}>继续聊聊 <ArrowUpRight size={12}/></button>}</span></div>
  {(soundError||warning)&&<div className="sound-error" role="status">{soundError||warning}</div>}
 </section>;
}
