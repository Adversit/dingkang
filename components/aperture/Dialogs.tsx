import {useEffect, useRef, useState, type ReactNode, type RefObject} from 'react';
import {Copy,Download,Image as ImageIcon, X} from 'lucide-react';
import {aperturePath, engrave, finishes, parts, stops, subjects, type Recipe} from '@/lib/aperture/recipe';
import type {Mode,Showroom} from '@/lib/aperture/showroom';
import {downloadFile} from '@/lib/hub/tide-media';
import css from './Aperture.module.css';

type Close={dismiss():void};

function Sheet({title,dismiss,children}:{title:string; children:ReactNode} & Close) {
  const ref=useRef<HTMLDialogElement>(null);
  useEffect(()=>{ref.current?.showModal();},[]);
  return <dialog ref={ref} aria-label={title} onClose={dismiss} className={css.sheet}
    onClick={e=>{if(e.target===e.currentTarget) ref.current?.close();}}>
    <div>
      <header>
        <h2>{title}</h2>
        <button type="button" aria-label="关闭" onClick={()=>ref.current?.close()}><X size={21}/></button>
      </header>
      {children}
    </div>
  </dialog>;
}

const recipeText=[
  '为器材店做一个顾客可以亲手操作的 50 mm 定焦概念镜头。把前镜组、对焦环、九叶光圈、后镜组、卡口沿同一条光轴摆放。按从前到后的顺序拉开，反向归位。每一组单独取景，检查相邻零件是否穿插。',
  '从正面、斜侧和背面复核玻璃、滚花、刻字和金属倒角。给玻璃安排会随观察角度扫过的光箱反射。转到正面，收小光圈，确保叶片围出的孔也同步缩小。',
  '让客人点近处小船和远处灯塔切换焦点。同一光圈值同时控制叶片、刻度、焦外光斑和展签上的样片。说明样片是景深示意。做好触控与无 WebGL 时的结构图。',
  '只在浏览器内排印刻字。展签预留大幅二维码，地址只包含公开配色、档位、焦点和部件。用独立扫码器在手机尺寸下重新打开成品，切到后台检查动画是否停止。',
].join('\n\n');

export function Notes({dismiss}:Close) {
  const text=useRef<HTMLTextAreaElement>(null);
  const [message,say]=useState('');
  async function copy() {
    try {
      await navigator.clipboard.writeText(recipeText);
      say('已复制创作提示');
    } catch {
      text.current?.focus(); text.current?.select(); say('请手动复制选中的内容。');
    }
  }
  return <Sheet title="镜头制作手记" dismiss={dismiss}>
    <p>GPT-6.3 Astra 的案例里，<a href="https://developers.openai.com/showcase/strata" target="_blank" rel="noreferrer">Strata</a> 让镜头跟住一枚芯片，
      <a href="https://developers.openai.com/showcase/abyss" target="_blank" rel="noreferrer">Abyss</a> 把观察尺度从整片海缩到一片鱼鳞。
      <a href="https://www.reddit.com/r/ChatGPT/comments/1ypib7j/i_spent_the_last_week_trying_to_achieve/" target="_blank" rel="noreferrer">一位样板房作者</a>还用同机位对照来改进材质。</p>
    <p>这里把视线放在九片叶片上。AI 协助写建模、打光和交互代码。浏览器用 Three.js 绘制镜头，按光圈值改变两层插画的清晰度。现场不调用模型。</p>
    <p>迟日 50 为概念设计。样片固定亮度，演示<a href="https://www.nikonusa.com/learn-and-explore/c/tips-and-techniques/understanding-maximum-aperture" target="_blank" rel="noreferrer">光圈与景深的关系</a>。镜片形状、组数和成像供讲解使用。</p>
    <h3>试做你的展品</h3>
    <textarea ref={text} aria-label="创作提示" value={recipeText} rows={5} readOnly/>
    <button type="button" className={css.mainButton} onClick={copy}><Copy size={17}/>复制创作提示</button>
    <p role="status">{message}</p>
  </Sheet>;
}

export function Sign({dismiss,name,confirm}:Close & {name:string;confirm(value:string):void}) {
  const [text,setText]=useState(name);
  const value=engrave(text);
  const tooLong=Array.from(text.trim()).length>10;
  return <Sheet title="镜圈刻字" dismiss={dismiss}>
    <form onSubmit={e=>{
      e.preventDefault();
      if(!tooLong) {confirm(value);e.currentTarget.closest('dialog')?.close();}
    }}>
      <label>印在镜头正面，最多 10 个字
        <input value={text} aria-label="刻字" maxLength={32} placeholder="迟日" autoComplete="off"
          onChange={e=>setText(e.target.value)} />
      </label>
      <p>{tooLong?'请缩短到 10 个字以内。':'刻字只保留在本页和下载的图片里。清空可恢复原刻字。'}</p>
      <button type="submit" className={css.mainButton} disabled={tooLong}>确认刻字</button>
    </form>
  </Sheet>;
}

type Delivery=Close & {recipe:Recipe;name:string; mode:Mode; stage:RefObject<Showroom|null>};

export function Delivery({dismiss,recipe,name,stage,mode}:Delivery) {
  const canvas=useRef<HTMLCanvasElement>(null);
  const link=useRef<HTMLInputElement>(null);
  const [ready,show]=useState<boolean|null>(null);
  const [busy,wait]=useState('');
  const [message,say]=useState('');
  const alive=useRef(true);
  const url=location.origin+aperturePath(recipe);
  useEffect(()=>{
    alive.current=true;
    const target=canvas.current;
    if(target) void import('@/lib/aperture/placard').then(({shareCode})=>{
      if(alive.current) show(shareCode(target,recipe));
    }).catch(()=>{if(alive.current)show(false);});
    return ()=>{alive.current=false;};
  },[recipe]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      say('已复制展台链接');
    } catch {
      link.current?.focus(); link.current?.select(); say('请手动复制选中的链接。');
    }
  }
  async function save(print:boolean) {
    const label=print?'展签':'透明图';
    say(''); wait(label);
    try {
      const {placard,png}=await import('@/lib/aperture/placard');
      if(!alive.current || !stage.current) return;
      const source=print
        ? placard(stage.current,recipe,name,mode==='diagram')
        : stage.current.capture(1920,1600,false);
      const file=await png(source);
      if(!alive.current) return;
      downloadFile(file,'迟日50-'+finishes[recipe.finish].name+'-f'+stops[recipe.stop]+'-'+label+'.png');
      say('已生成 '+source.width+' × '+source.height+' 的'+label+'。');
    } catch {
      if(alive.current) say(label+'未能生成，请检查下载权限或重新打开后再试。');
    } finally {
      if(alive.current) wait('');
    }
  }
  const unavailable=!!busy || mode==='loading' || mode==='unavailable';
  return <Sheet title="分享与下载" dismiss={dismiss}>
    <div className={css.shareBody}>
      <canvas ref={canvas} width={410} height={410} hidden={!ready} role="img" aria-label="展台二维码"/>
      <div>
        <h3>迟日 50 · {finishes[recipe.finish].name}</h3>
        <p>f/{stops[recipe.stop]} · {subjects[recipe.focus]} · {parts[recipe.part-1]?.name || '完整镜头'}</p>
        <p>{ready?'扫码继续体验。链接和二维码都不含刻字。':'分享链接不含刻字。'}</p>
      </div>
    </div>
    <div className={css.linkRow}>
      <input ref={link} readOnly aria-label="展台链接" value={url} onFocus={e=>e.currentTarget.select()}/>
      <button type="button" onClick={copy}><Copy size={17}/>复制链接</button>
    </div>
    {mode==='unavailable' ? <p role="alert">画布不可用。可以先复制链接，恢复画布后再下载。</p>
      : ready===false && <p role="alert">当前无法生成展签二维码。可以复制链接或先保存透明图。</p>}
    <p>展签含镜头、两张景深对照图和体验码。透明图使用当前角度，适合放进产品介绍。{name?'图片会印上「'+name+'」。':''}</p>
    <div className={css.downloads}>
      <button type="button" className={css.mainButton} onClick={()=>save(true)} disabled={unavailable||!ready}>
        <Download size={17}/>下载展签
      </button>
      <button type="button" onClick={()=>save(false)} disabled={unavailable}><ImageIcon size={17}/>保存透明图</button>
    </div>
    <p role="status">{busy?'正在生成'+busy+'…':message}</p>
  </Sheet>;
}
