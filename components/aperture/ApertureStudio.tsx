'use client';

import {useEffect, useEffectEvent, useRef, useState} from 'react';
import Link from 'next/link';
import {
  Aperture, ArrowLeft, BookOpen, Check, Layers, Minus, Pause, Pencil, Play, Plus,
  RotateCcw, Scan, Share2, X,
} from 'lucide-react';
import {FeedbackTrigger} from '@/components/FeedbackEntry';
import {useHydrated} from '@/components/use-hydrated';
import {harbor} from '@/lib/aperture/harbor';
import {atStop, finishes, parts, readAperture, sample, stops, subjects, tour, type Recipe} from '@/lib/aperture/recipe';
import {showroom, type Mode, type Showroom} from '@/lib/aperture/showroom';
import {Delivery, Notes, Sign} from './Dialogs';
import css from './Aperture.module.css';

type Overlay='story'|'name'|'delivery'|null;
type Control={recipe:Recipe; change(patch:Partial<Recipe>):void};

function Sample({recipe,change,playing}:Control & {playing:boolean}) {
  const ref=useRef<HTMLCanvasElement>(null);
  const image=useRef<ReturnType<typeof harbor>|null>(null);
  const {stop,focus}=recipe;
  useEffect(()=>{
    const ctx=ref.current?.getContext('2d');
    if(!ctx) return;
    image.current??=harbor();
    ctx.drawImage(image.current({stop,focus}),0,0);
  },[stop,focus]);
  return <section className={css.try}>
    <div className={css.title}>
      <h3>光圈</h3>
      <output aria-label="当前光圈">f/{stops[stop]}</output>
    </div>
    <div className={css.dial}>
      <input type="range" aria-label="调节光圈" aria-valuetext={'f/'+stops[stop]} min={0} max={7} step={1}
        value={stop} onChange={e=>change({stop:Number(e.target.value)})}/>
      <div aria-hidden="true">{stops.map((value,i)=><span key={value} data-active={i===stop}>{value}</span>)}</div>
    </div>
    <div className={css.photo} role="group" aria-label="切换样片焦点">
      <canvas ref={ref} width={800} height={400} role="img" aria-label={'景深示意，焦点在'+subjects[focus]}/>
      {subjects.map((name,i)=><button key={name} type="button" aria-pressed={focus===i}
        aria-label={'对焦'+name} onClick={()=>change({focus:i})}>
        <Scan aria-hidden="true" size={41} strokeWidth={1.2}/>
        <span>{name}</span>
      </button>)}
    </div>
    <p>{playing?'点船或灯塔自己对焦。':'点船或灯塔对焦。'}{stop<3?'光圈较大，焦点以外更模糊。':stop<6?'继续收小光圈，清晰的范围会变大。':'光圈较小，远近都更清晰。'}</p>
  </section>;
}

function Controls({recipe,change,sign,name}:Control & {name:string;sign():void}) {
  return <section className={css.finish}>
    <div className={css.title}>
      <h3>镜身<span> · {finishes[recipe.finish].name}</span></h3>
      <button type="button" onClick={sign} aria-haspopup="dialog" aria-label="镜圈刻字">
        <Pencil size={16}/><span>{name || '刻字'}</span>
      </button>
    </div>
    <div className={css.swatches} role="group" aria-label="镜身配色">
      {finishes.map((finish,i)=><button key={finish.name} type="button" aria-label={finish.name} aria-pressed={recipe.finish===i}
        onClick={()=>change({finish:i})}>
        <span style={{backgroundColor:finish.shell,color:finish.ink}}>
          {recipe.finish===i && <Check size={17} strokeWidth={2.5}/>}
        </span>
        <span>{finish.name}</span>
      </button>)}
    </div>
  </section>;
}

function initial() {
  const found=readAperture(location.hash);
  return {recipe:found??sample, invalid:!!location.hash&&!found};
}

function Cabinet() {
  const host=useRef<HTMLDivElement>(null);
  const stage=useRef<Showroom|null>(null);
  const [mode,setMode]=useState<Mode>('loading');
  const [active,setActive]=useState(false);
  const [draft,setDraft]=useState(initial);
  const [name,setName]=useState('');
  const [sheet,setSheet]=useState<Overlay>(null);
  const [step,setStep]=useState<number|null>(null);
  const [paused,pause]=useState(false);
  const playing=step!==null;
  const cue=step===null?null:tour[step];
  const recipe=step===null?draft.recipe:atStop(draft.recipe,step);
  const {finish,focus,stop,part}=recipe;
  const selected=parts[part-1];

  function change(patch:Partial<Recipe>) {
    setDraft({recipe:{...recipe,...patch},invalid:false});
    setStep(null);
  }
  const pick=useEffectEvent((part:number)=>change({part}));
  const manual=useEffectEvent(()=>{if(playing) change({});});

  useEffect(()=>{
    const scene=showroom(host.current!,{
      mode:setMode, visible:setActive, pick:index=>pick(index), manual:()=>manual(),
    });
    stage.current=scene;
    function restore() {
      setDraft(initial());
      setStep(null);
      setSheet(null);
    }
    window.addEventListener('hashchange',restore);
    return ()=>{
      scene.dispose();stage.current=null;
      window.removeEventListener('hashchange',restore);
    };
  },[]);
  useEffect(()=>{
    stage.current?.set({finish,focus,stop,part},name,cue?.view);
  },[finish,focus,stop,part,name,cue]);
  useEffect(()=>stage.current?.block(!!sheet,playing && paused),[sheet,playing,paused]);
  useEffect(()=>{
    if(!active || paused || !cue || step===null) return;
    const timer=window.setTimeout(()=>setStep((step+1)%tour.length),cue.ms);
    return ()=>clearTimeout(timer);
  },[active,step,cue,paused]);
  useEffect(()=>{
    if(!playing) return;
    function exit(e:KeyboardEvent) {
      if(e.key==='Escape') setStep(null);
    }
    window.addEventListener('keydown',exit);
    return ()=>window.removeEventListener('keydown',exit);
  },[playing]);

  function revealModel() {
    host.current?.closest('section')?.scrollIntoView({block:'nearest'});
  }

  function present() {
    pause(false);
    setStep(0);
    window.scrollTo(0,0);
  }
  const missing=mode==='unavailable';

  return <main className={css.work} data-playing={playing} data-inline-feedback="">
    <header className={css.bar}>
      {playing ? <>
        <h1>镜头展台</h1>
        <button type="button" onClick={()=>pause(!paused)}>
          {paused?<Play size={17}/>:<Pause size={17}/>}{paused?'继续':'暂停'}
        </button>
        <button type="button" onClick={()=>setStep(null)}><X size={18}/>退出演示</button>
      </> : <>
        <Link href="/?space=portfolio" prefetch={false} aria-label="返回工作台"><ArrowLeft size={18}/><span>工作台</span></Link>
        <h1><Aperture size={25} strokeWidth={1.65}/>镜头展台</h1>
        <button type="button" className={css.story} onClick={()=>setSheet('story')} aria-haspopup="dialog" aria-label="创作手记">
          <BookOpen size={18}/><span>创作手记</span>
        </button>
        <button type="button" className={css.present} onClick={present} disabled={missing}><Play size={16}/>演示</button>
        <button type="button" className={css.share} onClick={()=>setSheet('delivery')} aria-haspopup="dialog" aria-label="分享与下载">
          <Share2 size={16}/>分享<span>与下载</span>
        </button>
      </>}
    </header>

    <div className={css.layout}>
      <section className={css.stage} data-split={!!selected} aria-label="迟日 50 镜头">
        <div className={css.label}>
          <div aria-live={playing?'off':'polite'}>
            <h2>{cue?.title || selected?.name || '迟日 50'}</h2>
            <p>{selected?.text || (playing?'50 mm · f/1.4 · 九叶光圈':'50 mm 定焦镜头 · 九叶光圈')}</p>
          </div>
          {!playing && <div className={css.zoom} onClickCapture={revealModel}>
            {!!part && <button type="button" aria-label="复位" onClick={()=>stage.current?.steer('reset')}><RotateCcw size={17}/></button>}
            <button type="button" aria-label="缩小" onClick={()=>stage.current?.steer('wider')}><Minus size={19}/></button>
            <button type="button" aria-label="放大" onClick={()=>stage.current?.steer('closer')}><Plus size={19}/></button>
          </div>}
        </div>
        <div className={css.mount}>
          <div ref={host} className={css.surface} data-mode={mode} data-pin={part||undefined}
            role="group" tabIndex={0} aria-label="镜头模型，拖动或用方向键旋转，加减键缩放，Home 复位"/>
          {missing && <div className={css.fault} role="alert">
            画布不可用。请检查浏览器设置。
            <button type="button" onClick={()=>stage.current?.retry()}>重新加载</button>
          </div>}
        </div>
        <div className={css.help}>
          <span>{selected?'点选部件查看讲解':'拖动旋转，轻触看正面'}</span>
          {mode==='diagram' && <button type="button" onClick={()=>stage.current?.retry()}>二维示意 · 重试 3D</button>}
          {mode==='loading' && <span role="status">正在装镜…</span>}
        </div>
        {playing ? <div className={css.timeline} role="group" aria-label="演示进度">
          {tour.map((item,i)=><button key={item.title} type="button" onClick={()=>{setStep(i);pause(false);}}
            aria-pressed={step===i} aria-label={item.title}><span/></button>)}
        </div> :
          <div className={css.toolbar} onClickCapture={revealModel}>
            <button type="button" className={css.mainButton} onClick={()=>change({part:part?0:3})}
              aria-label={part?'装回镜头':'拆开镜头'}>
              <Layers size={19}/>{part?'装回':'拆开'}<span>镜头</span>
            </button>
            {part ? <div className={css.parts} role="group" aria-label="查看部件">
              {parts.map((piece,i)=><button key={piece.name} type="button" aria-pressed={part===i+1}
                aria-label={'查看'+piece.name} title={piece.name} onClick={()=>change({part:i+1})}>{i+1}</button>)}
            </div> : <div className={css.views} role="group" aria-label="观察角度">
              <button type="button" onClick={()=>stage.current?.steer('front')}>正面</button>
              <button type="button" onClick={()=>stage.current?.steer('rear')}>背面</button>
              <button type="button" aria-label="复位" onClick={()=>stage.current?.steer('reset')}><RotateCcw size={17}/><span>复位</span></button>
            </div>}
          </div>}
      </section>
      <aside className={css.console} aria-label="体验设置">
        {draft.invalid && <p className={css.warning} role="status">这个展台链接参数不完整，已打开默认镜头。</p>}
        {!playing && <Controls recipe={recipe} name={name} sign={()=>setSheet('name')} change={change}/>}
        {!missing && <Sample recipe={recipe} change={change} playing={playing}/>}
        <div className={css.disclosure}>
          <p>概念镜头，样片为等亮度景深示意。</p>
          {!playing && <FeedbackTrigger/>}
        </div>
      </aside>
    </div>

    {sheet==='story' && <Notes dismiss={()=>setSheet(null)}/>}
    {sheet==='name' && <Sign dismiss={()=>setSheet(null)} name={name} confirm={value=>{
      revealModel();
      setName(value);
      change({part:0});
      if(!part) stage.current?.steer('front');
    }}/>}
    {sheet==='delivery' && <Delivery dismiss={()=>setSheet(null)} stage={stage} mode={mode} name={name} recipe={recipe}/>}
  </main>;
}

export default function ApertureStudio() {
  const ready=useHydrated();
  return ready?<Cabinet/>:<main className={css.preparing}>正在准备镜头展台…</main>;
}
