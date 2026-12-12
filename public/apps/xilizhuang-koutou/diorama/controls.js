(() => {
  'use strict';
  const $=id=>document.getElementById(id), model=window.VillageDiorama;
  const canvas=$('world'),stage=canvas.closest('section'),timeline=$('time'),light=$('light'),play=$('play');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(location.protocol==='file:'){
    const help=document.createElement('span');
    help.className='file-help';
    help.textContent='主游戏请从工作台或本地 HTTP 打开';
    document.querySelector('.back').replaceWith(help);
  }
  const overview={angle:.43,elevation:.54,zoom:1,target:[0,.74,0]};
  const shots=[
    {time:2.5,angle:.47,elevation:.45,zoom:1.65,target:[-1.5,.92,.70]},
    {time:6.5,angle:-.74,elevation:.37,zoom:2.48,target:[2.04,1.13,.34]},
    {time:11.5,angle:.74,elevation:.70,zoom:3.5,target:[1.61,1.02,1.58]},
  ];
  const state={...overview,time:0,hour:9,playing:false};
  const names=['走过村巷','递一个纸包','把一路收好'],ordinal=['第一幕','第二幕','第三幕'];
  let renderer,scheduled=0,lastTime=null,phase=-1,suspended=false;
  function reset(){Object.assign(state,overview);schedule();}
  function pause(){state.playing=false;lastTime=null;play.textContent=state.time>=12?'↺':'▶';play.setAttribute('aria-label',state.time>=12?'重播演出':'播放演出');}
  function toggle(){
    if(state.playing){pause();schedule();return;}
    if(state.time>=12)state.time=0;
    state.playing=true;lastTime=null;play.textContent='Ⅱ';play.setAttribute('aria-label','暂停演出');schedule();
  }
  function seek(t){state.time=model.clamp(t,0,12);pause();schedule();}
  function zoom(n){state.zoom=model.clamp(n,.72,4.6);schedule();}
  function rotate(x,y){state.angle+=x;state.elevation=model.clamp(state.elevation+y,.12,1.33);schedule();}
  function schedule(){if(renderer&&!suspended&&!document.hidden&&!scheduled)scheduled=requestAnimationFrame(draw);}
  function draw(now){
    scheduled=0;if(document.hidden)return;
    if(state.playing){
      if(lastTime!==null)state.time=Math.min(12,state.time+(now-lastTime)/1000);
      lastTime=now;if(state.time>=12)pause();
    }
    const pose=model.pose(state.time);
    const description='包裹：'+pose.parcel+'。纪念册：'+(pose.imprinted?'已落章。':'等待落章。');
    if($('action-state').textContent!==description)$('action-state').textContent=description;
    if(pose.phase!==phase){
      phase=pose.phase;$('phase').textContent=names[phase];$('counter').textContent=ordinal[phase];
      for(const b of document.querySelectorAll('[data-chapter]'))b.setAttribute('aria-current',String(Number(b.dataset.chapter)===phase));
    }
    const h=Math.floor(state.hour),m=Math.round((state.hour-h)*60);
    $('light-label').textContent=(h<8?'清晨 ':h<11?'上午 ':h<14?'午间 ':h<16?'午后 ':'傍晚 ')+String(h).padStart(2,'0')+':'+String(m).padStart(2,'0');
    $('clock').textContent=state.time.toFixed(1)+' / 12 秒';timeline.value=state.time;
    timeline.style.setProperty('--progress',(state.time/12*100)+'%');
    timeline.setAttribute('aria-valuetext',names[phase]+'，'+state.time.toFixed(1)+'秒');
    light.setAttribute('aria-valuetext',$('light-label').textContent);
    renderer.draw(state);
    if(state.playing)schedule();
  }
  timeline.addEventListener('input',()=>seek(Number(timeline.value)));
  light.addEventListener('input',()=>{state.hour=Number(light.value);schedule();});
  play.addEventListener('click',toggle);
  $('reset').addEventListener('click',reset);$('zoom-in').addEventListener('click',()=>zoom(state.zoom*1.25));$('zoom-out').addEventListener('click',()=>zoom(state.zoom/1.25));
  for(const b of document.querySelectorAll('[data-chapter]'))b.addEventListener('click',()=>{
    const shot=shots[Number(b.dataset.chapter)];
    Object.assign(state,shot);seek(shot.time);
  });
  const pointers=new Map();
  function distance(){const [a,b]=pointers.values();return Math.hypot(a.x-b.x,a.y-b.y);}
  canvas.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
  });
  canvas.addEventListener('pointermove',e=>{
    const old=pointers.get(e.pointerId);if(!old)return;
    const before=pointers.size===2?distance():0;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(before>0)zoom(state.zoom*distance()/before);
    else if(pointers.size===1)rotate(-(e.clientX-old.x)*.009,(e.clientY-old.y)*.007);
  });
  for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,e=>pointers.delete(e.pointerId));
  canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(state.zoom*Math.exp(-Math.sign(e.deltaY)*.13));},{passive:false});
  canvas.addEventListener('keydown',e=>{
    const actions={ArrowLeft:()=>rotate(-.15,0),ArrowRight:()=>rotate(.15,0),ArrowUp:()=>rotate(0,.1),ArrowDown:()=>rotate(0,-.1),
      '+':()=>zoom(state.zoom*1.2),'=':()=>zoom(state.zoom*1.2),'-':()=>zoom(state.zoom/1.2),' ':toggle,Home:reset};
    if(actions[e.key]){e.preventDefault();actions[e.key]();}
  });
  const resize=new ResizeObserver(schedule);resize.observe(stage);
  function suspend(){lastTime=null;cancelAnimationFrame(scheduled);scheduled=0;}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();else{lastTime=null;schedule();}});
  document.addEventListener('freeze',()=>{suspended=true;suspend();});
  document.addEventListener('resume',()=>{suspended=false;lastTime=null;schedule();});
  motion.addEventListener('change',e=>{if(e.matches){pause();schedule();}});
  (async()=>{
    if(location.protocol!=='file:'){
      try{renderer=await window.DioramaRenderers.makeThree(canvas);}catch(error){console.info('立体手记启用本地纸面投影',error.message);}
    }
    if(!renderer){
      // WebGL may own the initial canvas after a renderer initialization error.
      if(!canvas.getContext('2d')){
        $('engine').textContent='图形上下文初始化失败。请刷新，或从本地文件打开纸面投影。';return;
      }
      renderer=window.DioramaRenderers.makePaper(canvas);
    }
    $('engine').textContent=renderer.name==='WebGL'?'':'本地纸面投影';
    canvas.dataset.renderer=renderer.name;
    schedule();
  })();
})();
