import {useEffect,useRef,useState} from 'react';
import {ArrowDownToLine,ArrowLeft,Check} from 'lucide-react';
import {downloadFile} from '@/lib/hub/tide-media';
import {fillSample,sampleEvent,samplePath} from './sample-contract';
import {palettes,safeName,stamp,type Clip} from './project';
import css from './MotionStudio.module.css';

export function GiftSample({clip,onClose}:{clip:Clip;onClose:(color?:string)=>void}){
  const popup=useRef<HTMLDialogElement>(null);
  const screen=useRef<HTMLIFrameElement>(null);
  const [paper,setPaper]=useState(clip.accent);
  const [attempt,setAttempt]=useState(0);
  const [file,setFile]=useState<{template:string;preview:string}>();
  const [state,setState]=useState<'loading'|'ready'|'failed'>('loading');
  const [draft]=useState(()=>stamp(clip));
  const [saved,setSaved]=useState(false);
  const active=state==='ready';

  useEffect(()=>{
    const dialog=popup.current!;
    if(!dialog.open)dialog.showModal();
    const controller=new AbortController();
    const fail=()=>{
      setState('failed');
      controller.abort();
    };
    const timer=window.setTimeout(fail,30000);
    function receive(event:MessageEvent){
      const info=sampleEvent(event,screen.current?.contentWindow??null,palettes);
      if(!info)return;
      switch(info.type){
        case 'ready': window.clearTimeout(timer);setState('ready');break;
        case 'exit': dialog.close();break;
        case 'ink': setPaper(info.ink);setSaved(false);break;
        case 'error': fail();break;
      }
    }
    window.addEventListener('message',receive,{signal:controller.signal});
    async function load(){
      const response=await fetch(samplePath,{credentials:'omit',redirect:'error',signal:controller.signal});
      if(!response.ok)throw Error('Sample unavailable');
      const template=await response.text();
      if(!controller.signal.aborted)setFile({template,preview:fillSample(template,draft)});
    }
    void load().catch(()=>{if(!controller.signal.aborted)fail();});
    return ()=>{controller.abort();window.clearTimeout(timer);};
  },[attempt,draft]);

  function save(){
    if(!file||!active)return;
    const selected=paper===clip.accent?file.preview:fillSample(file.template,stamp({...clip,accent:paper}));
    downloadFile(new Blob([selected],{type:'text/html;charset=utf-8'}),safeName(clip)+'-互动样册.html');
    setSaved(true);
  }
  return <dialog ref={popup} className={css.book} aria-label="互动样册"
    onClose={e=>onClose(e.currentTarget.returnValue==='apply'?paper:undefined)}>
    <div className={css.bind}>
      <button type="button" onClick={()=>popup.current?.close()}><ArrowLeft size={18}/>返回</button>
      <span role="status">{saved?'请用浏览器打开下载的 HTML 文件':clip.image?'样册含你的图片，可离线打开':'HTML 文件可离线打开'}</span>
      {active&&paper!==clip.accent&&<button type="button" className={css.applyInk}
        onClick={()=>popup.current?.close('apply')}><Check size={17}/>用此配色</button>}
      <button type="button" className={css.getBook} onClick={save} disabled={!active}>
        <ArrowDownToLine size={18}/>下载样册</button>
    </div>
    {state==='failed'?<div className={css.bookStatus} role="alert">未能载入样册，作品已保留。
      <button type="button" onClick={()=>{setFile(undefined);setState('loading');setAttempt(n=>n+1);}}>重试</button>
    </div>:<>
      {!active&&<p className={css.bookStatus} role="status">正在布置样册…</p>}
      {file&&<iframe title="礼盒试色与拆解" ref={screen} srcDoc={file.preview}
        referrerPolicy="no-referrer" sandbox="allow-scripts allow-downloads"/>}
    </>}
  </dialog>;
}
