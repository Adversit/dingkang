'use client';

import {useEffect,useRef,useState,type KeyboardEvent} from 'react';
import {ArrowLeft,Share2,Ticket} from 'lucide-react';
import {createGame} from '@/lib/lantern/game';
import {LANTERN_SAVE_KEY,type LanternGame as Game,type LanternHost,type LanternControl,type Sound} from '@/lib/lantern/host';
import {exportPostcard} from '@/lib/lantern/postcard';
import styles from './LanternGame.module.css';

type Sheet={mode:'enter'}|{mode:'copy';link:string};
const island=/^第(\d+)行第(\d+)列/;

function challengeLink(code:string){
  const link=new URL('/?space=play&demo=lantern',location.origin);
  link.searchParams.set('beacon',code);
  const style=new URLSearchParams(location.search).get('style');
  if(style&&['classic','kinetic','night-harbor','cozy'].includes(style))link.searchParams.set('style',style);
  return link.href;
}

export default function LanternGame({motion,onBack,onShare}:{motion:boolean;onBack():void;onShare():Promise<boolean>}){
  const gameRef=useRef<Game|null>(null);
  const modal=useRef<HTMLDialogElement>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  const field=useRef<HTMLInputElement>(null);
  const exit=useRef(onBack);
  const animate=useRef(motion);
  const updateMotion=useRef<(()=>void)|null>(null);
  const sheetOpen=useRef(false);
  const keyAction=useRef('');
  const [controls,setControls]=useState<LanternControl[]>([]);
  const [sheet,setSheet]=useState<Sheet|null>(null);
  const [invalid,setInvalid]=useState(false);
  const [audioUnavailable,setAudioUnavailable]=useState(false);
  const [shared,setShared]=useState(false);
  const activeCode=useRef('');
  const copyCode=useRef<((code:string)=>Promise<boolean>)|null>(null);
  const [announcement,announce]=useState('');
  useEffect(()=>{exit.current=onBack;},[onBack]);
  useEffect(()=>{animate.current=motion;updateMotion.current?.();},[motion]);
  useEffect(()=>{
    const dialog=modal.current!;dialog.showModal();
    const el=canvas.current!;
    const ctx=el.getContext('2d')!;
    const audio=new Map<Sound,HTMLAudioElement>(),errors=new Set<Sound>();
    let disposed=false;
    const media=matchMedia('(prefers-reduced-motion: reduce)');
    const previous=document.documentElement.style.overflow;
    document.documentElement.style.overflow='hidden';
    function size(){
      const {width,height}=el.getBoundingClientRect();
      const ratio=Math.min(2.5,devicePixelRatio);
      el.width=Math.round(width*ratio);el.height=Math.round(height*ratio);
      ctx.setTransform(ratio,0,0,ratio,0,0);
      return {width,height};
    }
    function sound(name:Sound,pitch=1){
      let track=audio.get(name);
      if(!track){
        track=new Audio('/assets/lantern/'+name+'.mp3');
        track.loop=name==='harbor';
        track.volume=track.loop?.35:.66;
        audio.set(name,track);
      }
      if(!track.loop){
        track.currentTime=0;
        track.preservesPitch=false;
        track.playbackRate=pitch;
      }
      void track.play().then(()=>{
        errors.delete(name);
        if(!disposed)setAudioUnavailable(errors.size>0);
      }).catch((error:DOMException)=>{
        if(!disposed&&error.name!=='AbortError'&&audio.get(name)===track){
          // A failed media element stays in error even after connectivity is restored.
          audio.delete(name);
          track.removeAttribute('src');
          track.load();
          errors.add(name);
          setAudioUnavailable(true);
        }
      });
    }
    function silence(){for(const track of audio.values())track.pause();}
    async function copyLink(code:string){
      const link=challengeLink(code);
      try{
        await navigator.clipboard.writeText(link);
        return true;
      }catch{
        if(!disposed)setSheet({mode:'copy',link});
        return false;
      }
    }
    copyCode.current=copyLink;
    const incoming=new URLSearchParams(location.search).getAll('beacon');
    const host:LanternHost={
      ctx,controls:setControls,announce,...size(),
      requestFrame:requestAnimationFrame.bind(window),cancelFrame:cancelAnimationFrame.bind(window),
      read:()=>localStorage.getItem(LANTERN_SAVE_KEY),write:(s:string)=>localStorage.setItem(LANTERN_SAVE_KEY,s),
      sound,silence,reducedMotion:media.matches||!animate.current,onExit:()=>exit.current(),
      beacon:incoming.length>1?'':incoming[0],
      startChallenge(code){
        activeCode.current=code;setShared(false);
        const link=challengeLink(code);
        if(location.href!==link)history.replaceState(history.state,'',link);
      },
      endChallenge(){
        activeCode.current='';setShared(false);
        const url=new URL(location.href);
        if(!url.searchParams.has('beacon'))return;
        url.searchParams.delete('beacon');
        history.replaceState(history.state,'',url);
      },
      async shareChallenge(code){
        return await copyLink(code)?'同题链接已复制，发给朋友试试':'请手动复制同题链接';
      },
      saveResult:result=>exportPostcard(result,challengeLink(result.beacon)),
    };
    const game=createGame(host);gameRef.current=game;
    const resize=new ResizeObserver(()=>{
      const {width,height}=size();host.width=width;host.height=height;
      game.resize(width,height);
    });
    resize.observe(el);
    const visibility=()=>game.visible(!document.hidden&&!sheetOpen.current);
    const leavePage=()=>game.visible(false);
    const preference=()=>{
      host.reducedMotion=media.matches||!animate.current;
      game.resize(host.width,host.height);
    };
    updateMotion.current=preference;
    const tap=(e:PointerEvent)=>{
      if(!e.isPrimary||e.button!==0)return;
      keyAction.current='';
      const box=el.getBoundingClientRect();
      game.tap(e.clientX-box.left,e.clientY-box.top);
    };
    el.addEventListener('pointerdown',tap);document.addEventListener('visibilitychange',visibility);
    window.addEventListener('pagehide',leavePage);window.addEventListener('pageshow',visibility);
    media.addEventListener('change',preference);visibility();
    el.focus({preventScroll:true});
    return ()=>{
      disposed=true;copyCode.current=null;updateMotion.current=null;dialog.close();gameRef.current=null;
      document.documentElement.style.overflow=previous;
      document.removeEventListener('visibilitychange',visibility);el.removeEventListener('pointerdown',tap);
      window.removeEventListener('pagehide',leavePage);window.removeEventListener('pageshow',visibility);
      media.removeEventListener('change',preference);resize.disconnect();game.dispose();
      audio.forEach(track=>{track.removeAttribute('src');track.load();});audio.clear();
    };
  },[]);

  useEffect(()=>{
    sheetOpen.current=!!sheet;
    gameRef.current?.visible(!document.hidden&&!sheet);
    if(sheet){
      field.current?.focus({preventScroll:true});
      if(sheet.mode==='copy')field.current?.select();
    }else canvas.current?.focus({preventScroll:true});
  },[sheet]);

  function focusControl(index:number){
    modal.current?.querySelector<HTMLButtonElement>('[data-control="'+index+'"]')?.focus({preventScroll:true});
  }
  useEffect(()=>{
    const action=keyAction.current;
    keyAction.current='';
    if(!action||!controls.length||sheetOpen.current)return;
    const first=controls[0].label;
    if(first!=='试转'&&first!=='取消试转'){
      if(action==='水路弹奏')focusControl(1);
      else if(island.test(action)||/暂停|选关|返回战绩|往期潮汐/.test(action))focusControl(0);
      return;
    }
    const target=controls.findIndex(item=>item.label.includes('提示位置')||item.label.includes('再点确认'));
    if(target>=0&&(action==='提示'||action==='跳潮双鲸'||action==='下一张海图'||island.test(action)))focusControl(target);
    else if(!island.test(action)&&!['声音','静音','试转','取消试转'].includes(action))
      focusControl(controls.findIndex(item=>island.test(item.label)&&!item.label.includes('固定')));
  },[controls]);

  function arrows(event:KeyboardEvent<HTMLDialogElement>){
    if(sheet||event.altKey||event.ctrlKey||event.metaKey||!/^Arrow/.test(event.key))return;
    const current=Number((event.target as HTMLElement).dataset.control);
    const from=controls[current]?.label.match(island);
    const indices=controls.map((item,i)=>({i,cell:item.label.match(island)})).filter(item=>item.cell);
    if(!indices.length)return;
    event.preventDefault();
    if(!from){
      const marked=indices.find(item=>controls[item.i].label.includes('提示位置'));
      focusControl((marked??indices[0]).i);return;
    }
    const axis=event.key==='ArrowLeft'||event.key==='ArrowRight'?2:1;
    const sign=event.key==='ArrowLeft'||event.key==='ArrowUp'?-1:1;
    const candidates=indices.map(({i,cell})=>{
      const distance=(Number(cell![axis])-Number(from[axis]))*sign;
      const offset=Math.abs(Number(cell![3-axis])-Number(from[3-axis]));
      return {i,distance,weight:offset*6+distance};
    }).filter(target=>target.distance>0).sort((a,b)=>a.weight-b.weight);
    if(candidates.length)focusControl(candidates[0].i);
  }

  return <dialog ref={modal} className={styles.stage} aria-label="潮汐灯港" onKeyDown={arrows}
    onCancel={e=>{e.preventDefault();if(sheet)setSheet(null);else onBack();}}>
    <div className={styles.frame} inert={!!sheet}>
      <div className={styles.bar}>
        <button onClick={onBack}><ArrowLeft size={18}/>返回</button>
        <button onClick={()=>{setInvalid(false);setSheet({mode:'enter'});}}><Ticket size={18}/>输入题号</button>
        <button onClick={async()=>{
          const code=activeCode.current;
          const copied=code&&copyCode.current?await copyCode.current(code):await onShare();
          if(code===activeCode.current)setShared(copied);
        }}><Share2 size={16}/>{shared?'已复制':'分享'}</button>
      </div>
      <div className={styles.board}>
        <canvas ref={canvas} aria-label="点按岛屿旋转水道，连接左右两岸并点亮所有菱形灯岛。方向键选岛，回车旋转" tabIndex={-1}
          onMouseMove={e=>{
            const {offsetX:x,offsetY:y}=e.nativeEvent;
            const hit=controls.some(item=>x>=item.x&&x<item.x+item.w&&y>=item.y&&y<item.y+item.h);
            e.currentTarget.style.cursor=hit?'pointer':'default';
          }}/>
        {controls.map(({x,y,w,h,label},i)=><button type="button" key={i} className={styles.key} data-control={i}
          aria-label={label} style={{left:x,top:y,width:w,height:h}} onClick={()=>{
            keyAction.current=label;
            gameRef.current?.tap(x+w/2,y+h/2,'keyboard');
          }}/>)}
      </div>
      {audioUnavailable&&<span className={styles.audioError} role="status">音频暂不可用，仍可继续解谜</span>}
      <span className={styles.live} role="status">{announcement}</span>
    </div>
    {sheet&&<div className={styles.shade}>
      <form className={styles.sheet} onSubmit={e=>{
        e.preventDefault();
        if(sheet.mode==='copy'){field.current?.select();return;}
        if(gameRef.current?.playCode(field.current!.value.trim().toLowerCase()))setSheet(null);
        else{setInvalid(true);field.current?.select();}
      }}>
        <label htmlFor="lantern-beacon">{sheet.mode==='copy'?'手动复制同题链接':'输入战绩图上的题号'}</label>
        <input id="lantern-beacon" ref={field} autoComplete="off" spellCheck="false" autoCapitalize="off" maxLength={18}
          readOnly={sheet.mode==='copy'} defaultValue={sheet.mode==='copy'?sheet.link:''} placeholder="c08、w0000 或 d20261219"
          aria-invalid={invalid&&sheet.mode==='enter'} onChange={()=>setInvalid(false)} onFocus={e=>e.currentTarget.select()}/>
        {sheet.mode==='copy'?<p>剪贴板不可用。长按或按 Ctrl / ⌘ + C 复制链接。</p>:
          invalid?<p role="alert">请输入 c01 到 c30、w 加四位数字，或 d 加八位有效日期。</p>:<p>练习不改变原局进度。</p>}
        <div>
          <button type="button" onClick={()=>setSheet(null)}>{sheet.mode==='enter'?'取消':'返回游戏'}</button>
          <button type="submit">{sheet.mode==='enter'?'开始挑战':'全选链接'}</button>
        </div>
      </form>
    </div>}
  </dialog>;
}
