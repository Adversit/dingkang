import {bookID} from '../sample-contract';
import {readClip,samples,palettes,safeName,type Clip} from '../project';
import {stock} from '../gift-art';
import {carton,ease,scaleInMetres} from '../gift-motion';
import {readImage} from '../image';
import {overhead} from '../gift';
import {lightTable,type View} from './camera';

const element=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T;
const notice=element('notice');
const preview=window.parent!==window&&location.href==='about:srcdoc';
function tell(type:'ink'|'exit'|'ready'|'error',ink?:string) {
  if(preview)window.parent.postMessage({book:bookID,type,ink},'*');
}
const extent=(carton.lid*scaleInMetres*100).toFixed(1);
const details=[
  ['鎏金盒面',extent+' cm 方盒','从上方看封面和金边，转到正面可以核对盒身上的品名。'],
  ['十六枚枣','四行 · 四列','提起上盖，十六枚红枣落在独立纸托中。拖动滑杆，查看开合过程。'],
  ['分层结构','四层拆解','从上往下依次是上盖、枣果、带分格的纸托和底盒。试试拖到侧面看间距。'],
];
const compact=matchMedia('(max-height:555px), (max-width:369px)');
const shortInfo=['金边环绕封面，品名印在盒身。','拖动滑杆，查看开合过程。','上盖、枣果、纸托和底盒。'];
const views=[[.04,1.24],[.39,.5],[.39,.31]];
const control=element<HTMLInputElement>('dial');
const modes=[...document.querySelectorAll<HTMLButtonElement>('[data-mode]')];
const rotate=element('rotate');
const turn=element('turn');
const marks=element('marks');
const motion=matchMedia('(prefers-reduced-motion: reduce)');

async function start(){
  const data=element(bookID).textContent?.trim();
  const clip:Clip=data?readClip(data):{...samples.gift};
  if(clip.template!=='gift')throw Error('Expected a gift');
  document.title=clip.title+' · 互动样册';
  document.querySelector('h1')!.textContent=clip.title;
  element('maker').textContent=clip.signature;
  element('studio').hidden=preview;
  const image=clip.image?await readImage(clip.image):undefined;
  const canvas=element<HTMLCanvasElement>('product');
  const paper=element<HTMLCanvasElement>('paper');
  const ctx=paper.getContext('2d');
  const still=overhead(image,true);
  let stage:ReturnType<typeof lightTable>|undefined;
  let selected=1;
  const view:View={spin:views[1][0],pitch:views[1][1],progress:1};
  let tween:{from:View,to:View,elapsed:number,seconds:number}|undefined;
  let rotateOn=false;
  let frame=0,last=0,dirty=true,visible=true;
  let drag:{id:number,x:number,y:number,spin:number,pitch:number}|undefined;
  const swatches=palettes.map(([name,color])=>{
    const button=document.createElement('button');
    button.setAttribute('aria-label',name);
    button.title=name;
    button.style.setProperty('--tone',stock({...clip,accent:color}).paper);
    button.onclick=()=>{setInk(color);tell('ink',color);};
    element('colors').appendChild(button);
    return button;
  });
  function setInk(accent:string){
    clip.accent=accent;
    document.documentElement.style.setProperty('--ink',stock(clip).paper);
    swatches.forEach((button,i)=>{
      const active=accent===palettes[i][1];
      button.setAttribute('aria-pressed',String(active));
      if(active)element('ink').textContent=palettes[i][0];
    });
    invalidate();
  }
  function describe(i:number){
    selected=i;
    for(const [n,button] of modes.entries())button.setAttribute('aria-pressed',String(i===n));
    const [heading,detail,info]=details[i];
    element('caption').textContent=heading;
    element('detail').textContent=detail;
    element('info').textContent=compact.matches?shortInfo[i]:!stage&&i===0?'封面按比例居中印制，四周保留细金边。':info;
  }
  function draw(){
    if(stage)stage.paint(clip,view);
    else if(ctx)still(ctx,1.9+3.1*view.progress,clip);
    control.value=String(Math.round(view.progress*100));
    control.style.setProperty('--done',String(control.valueAsNumber/Number(control.max)*100)+'%');
    const step=Math.round(view.progress);
    control.setAttribute('aria-valuetext',view.progress===step?modes[step].innerText:
      (view.progress<1?'开盒 ':'拆解 ')+Math.round((view.progress%1)*100)+'%');
    dirty=false;
  }
  function request(){
    if(!frame&&visible&&!document.hidden)frame=requestAnimationFrame(update);
  }
  function invalidate(){dirty=true;request();}
  function update(t:number){
    frame=0;
    if(!visible||document.hidden)return;
    const delta=last?Math.min(.085,(t-last)*.001):0;
    last=t;
    if(tween){
      tween.elapsed+=delta;
      const a=motion.matches?1:ease(0,tween.seconds,tween.elapsed);
      for(const key of ['spin','pitch','progress'] as const){
        view[key]=tween.from[key]+(tween.to[key]-tween.from[key])*a;
      }
      if(a===1){Object.assign(view,tween.to);tween=undefined;}
      dirty=true;
    }else if(rotateOn){
      view.spin+=delta*.42;
      dirty=true;
    }
    if(dirty)draw();
    if(tween||rotateOn)request();
    else last=0;
  }
  function spin(value:boolean){
    rotateOn=!!stage&&value;
    rotate.title=rotateOn?'暂停转动':'自动转动';
    rotate.setAttribute('aria-pressed',String(rotateOn));
    element('hint').textContent=rotateOn?'点击暂停':stage?'拖动旋转':'平面预览 · 滑动开盒';
    if(rotateOn)request();
  }
  function go(i:number){
    describe(i);
    spin(false);
    const [spinTo,pitch]=views[i];
    const dest=spinTo+Math.round((view.spin-spinTo)/(Math.PI*2))*Math.PI*2;
    const to={progress:i,spin:dest,pitch};
    const seconds=.46+Math.abs(i-view.progress)*.75;
    tween={from:{...view},to,elapsed:0,seconds};
    invalidate();
  }
  function resize(){
    const w=turn.clientWidth,h=turn.clientHeight;
    if(!w||!h)return;
    const ratio=Math.min(2,Math.max(1.6,devicePixelRatio),Math.sqrt(2250000/(w*h)));
    if(stage)stage.resize(w,h,ratio);
    else {paper.width=Math.round(w*ratio);paper.height=Math.round(h*ratio);}
    invalidate();
  }
  function flatten(){
    const old=stage;
    stage=undefined;
    old?.dispose();
    if(!ctx)throw Error('Canvas unavailable');
    tween=undefined;drag=undefined;
    view.progress=Math.min(1,view.progress);
    canvas.hidden=marks.hidden=rotate.hidden=element('reset').hidden=modes[2].hidden=true;
    paper.hidden=false;
    turn.tabIndex=-1;turn.removeAttribute('aria-label');turn.style.touchAction='auto';
    control.max='100';
    document.body.dataset.renderer='flat';
    spin(false);describe(Math.round(view.progress));resize();
  }

  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(gl)stage=lightTable(canvas,gl,image,[...marks.querySelectorAll('span')],flatten);
  if(!stage)flatten();
  else{
    document.body.dataset.renderer='three';
    if(!motion.matches){
      view.spin=-.18;view.pitch=.66;view.progress=.73;
      go(1);
    }
  }
  setInk(clip.accent);describe(1);resize();
  compact.addEventListener('change',()=>describe(selected));
  const observer=new ResizeObserver(resize);
  observer.observe(turn);
  modes.forEach((btn,i)=>btn.onclick=()=>go(i));
  rotate.onclick=()=>{
    if(!rotateOn&&tween){Object.assign(view,tween.to);tween=undefined;}
    spin(!rotateOn);
  };
  element('reset').onclick=()=>go(selected);

  const shot=element<HTMLButtonElement>('shot');
  let pendingLink='';
  function clearLink(){
    if(pendingLink)URL.revokeObjectURL(pendingLink);
    pendingLink='';
  }
  shot.onclick=()=>{
    spin(false);
    tween=undefined;
    shot.disabled=true;
    const source=stage?canvas:paper;
    // Capture the drawn frame before the browser composites the page background.
    const w=turn.clientWidth,h=turn.clientHeight;
    const ratio=1920/Math.max(w,h);
    const filename=safeName(clip).replace(/-(横版|竖版)$/,'')+'-'+modes[Math.round(view.progress)].innerText+'.png';
    try{
      if(stage){
        stage.resize(w,h,ratio);
        stage.paint(clip,view,true);
      }else{
        paper.width=Math.round(w*ratio);
        paper.height=Math.round(h*ratio);
        draw();
      }
      source.toBlob(blob=>{
        shot.disabled=false;
        if(!visible)return;
        if(!blob){
          element('hint').textContent='请重试';
          return;
        }
        clearLink();
        pendingLink=URL.createObjectURL(blob);
        const link=document.createElement('a');
        link.download=filename;
        link.href=pendingLink;
        link.click();
        const here=pendingLink;
        window.setTimeout(()=>{if(here===pendingLink)clearLink();},10000);
      },'image/png');
    }catch{
      shot.disabled=false;
      element('hint').textContent='请重试';
    }finally{
      resize();
      draw();
    }
  };

  control.oninput=()=>{
    tween=undefined;
    spin(false);
    view.progress=control.valueAsNumber/100;
    const a=Math.min(1,Math.floor(view.progress));
    const n=Math.round(view.progress);
    const u=ease(a,a+1,view.progress);
    view.pitch=(1-u)*views[a][1]+u*views[a+1][1];
    if(n!==selected)describe(n);
    invalidate();
  };
  function controlCamera(){
    if(!tween)return;
    // Keep the lid moving when a gesture takes over the camera.
    tween.from.spin=tween.to.spin=view.spin;
    tween.from.pitch=tween.to.pitch=view.pitch;
  }
  function setAngle(x:number,y:number){
    view.spin=x;
    view.pitch=Math.max(.09,Math.min(1.52,y));
    invalidate();
  }
  // A native momentum gesture would consume the tap immediately after a spin.
  turn.addEventListener('touchstart',e=>{if(stage&&e.cancelable)e.preventDefault();},{passive:false});
  turn.onpointerdown=e=>{
    if(!stage||drag||e.button!==0||!e.isPrimary)return;
    e.preventDefault();
    turn.focus({preventScroll:true});
    turn.setPointerCapture(e.pointerId);
    controlCamera();
    spin(false);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,spin:view.spin,pitch:view.pitch};
  };
  turn.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const unit=Math.min(turn.clientWidth,turn.clientHeight);
    setAngle(drag.spin-(e.clientX-drag.x)*5/unit,drag.pitch+(e.clientY-drag.y)*2.65/unit);
    controlCamera();
  };
  turn.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=undefined;};
  turn.onkeydown=e=>{
    if(!stage||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==='0'||e.key==='Home'){e.preventDefault();go(selected);return;}
    const d:Record<string,number[]>={ArrowLeft:[.18,0],ArrowRight:[-.18,0],ArrowUp:[0,.14],ArrowDown:[0,-.14]};
    const change=d[e.key];
    if(!change)return;
    e.preventDefault();
    tween=undefined;spin(false);
    setAngle(view.spin+change[0],view.pitch+change[1]);
  };
  document.addEventListener('keydown',e=>{if(e.key==='Escape')tell('exit');});
  function suspend(){
    cancelAnimationFrame(frame);
    frame=last=0;
    drag=undefined;
  }
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():invalidate());
  motion.addEventListener('change',()=>{if(motion.matches){spin(false);invalidate();}});
  window.addEventListener('pagehide',e=>{
    visible=false;suspend();clearLink();
    if(!e.persisted){
      observer.disconnect();
      stage?.dispose();
    }
  });
  window.addEventListener('pageshow',()=>{visible=true;invalidate();});
  draw();
  notice.hidden=true;
  tell('ready');
}

start().catch(()=>{
  notice.textContent='样册未能展开，请重新打开文件或回工坊重试。';
  tell('error');
});
