import { makeScene } from './plates.mjs';

export function picture(view, pause) {
  const canvas=view.querySelector('canvas');
  const c=canvas.getContext('2d',{alpha:false});
  const quiet=matchMedia('(prefers-reduced-motion: reduce)');
  let animate=!quiet.matches,visible=true,last=0,draw,chapter=0,request=null;
  let t=0,x=0,y=0,px=0,py=0,hit=-3;
  const active=()=>animate && visible && !document.hidden;
  function paint() {
    if (!draw || document.hidden) return;
    const pulse=Math.max(0,1-(t-hit)/1.75);
    draw(c,canvas.width,canvas.height,{t,x,y,pulse,chapter,zoom:1+.035*pulse});
  }
  function tick(now) {
    request=null;
    if(!active()) return;
    if(!last || now-last>=32) {
      t+=last ? Math.min(.083,(now-last)*.001) : 0;
      last=now;
      x+=(px-x)*.114;
      y+=(py-y)*.114;
      paint();
    }
    request=requestAnimationFrame(tick);
  }
  function sync() {
    if(request!==null) cancelAnimationFrame(request);
    request=null;
    const label=animate?'暂停插画':'播放插画';
    pause.setAttribute('aria-label',label);
    pause.title=label;
    pause.querySelector('path').setAttribute('d',animate?'M8 5v14M16 5v14':'M7 5l11 7-11 7Z');
    view.disabled=!animate;
    last=0;
    if(active()) request=requestAnimationFrame(tick);
    else if (visible) paint();
  }
  const resize=()=>{
    const density=Math.min(devicePixelRatio,2,1750/Math.max(1,view.clientHeight));
    canvas.width=Math.round(view.clientWidth*density);
    canvas.height=Math.round(view.clientHeight*density);
    paint();
  };
  new ResizeObserver(resize).observe(view);
  new IntersectionObserver(entries=>{
    visible=entries.at(-1).isIntersecting;
    sync();
  }).observe(view);
  view.addEventListener('pointermove',event=>{
    if(!active()) return;
    const bounds=view.getBoundingClientRect();
    px=(event.clientX-bounds.left)/bounds.width*2-1;
    py=(event.clientY-bounds.top)/bounds.height*2-1;
  });
  view.addEventListener('pointerleave',()=>{px=py=0;});
  view.addEventListener('click',()=>{if (active()) hit=t;});
  pause.addEventListener('click',()=>{ animate=!animate; sync(); });
  document.addEventListener('visibilitychange',sync);
  quiet.addEventListener('change',()=>{animate=!quiet.matches;sync();});
  sync();
  return {
    book(id) {
      draw=makeScene(id,Math.max(1,Math.min(1.45,view.clientHeight*devicePixelRatio/1300)));
      chapter=0;
      t=x=y=px=py=0;
      hit=-3;
      resize();
    },
    page(index) {
      chapter=index;
      if(active()) hit=t;
      else paint();
    },
  };
}
